// Implementation Details: Electron main process for Dev Electricals desktop application.
// Manages application lifecycle, frameless BrowserWindow chrome, splash screen, and dynamic port rotation.
// Boots the embedded SQLite API server in-process and orchestrates the Vite dev server during development.

"use strict";

const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const http = require("http");
const net = require("net");
const { pathToFileURL } = require("url");

const isDev = !app.isPackaged;
const VITE_PORT = 3000;
const API_PORT = 3001;
const API_HOST = "127.0.0.1";

let splashWindow = null;
let mainWindow = null;
let apiServer = null;
let apiDb = null;
let assignedApiPort = API_PORT;

function writeStartupLog(message) {
  try {
    const logPath = path.join(app.getPath("userData"), "startup.log");
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${message}\n`);
  } catch (_) {}
}

function probeSocketConnect(port, host, timeoutMs = 150) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const cleanup = (connected) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.destroy();
      resolve(connected);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => cleanup(true));
    socket.once("timeout", () => cleanup(false));
    socket.once("error", () => cleanup(false));

    try {
      socket.connect(port, host);
    } catch (_) {
      cleanup(false);
    }
  });
}

function probePortHost(port, host) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();

    probe.once("error", () => {
      resolve(false);
    });

    const onListen = () => {
      probe.close(() => {
        resolve(true);
      });
    };

    try {
      if (host) {
        probe.listen(port, host, onListen);
      } else {
        probe.listen(port, onListen);
      }
    } catch (_) {
      resolve(false);
    }
  });
}

/**
 * Checks whether a candidate TCP port is genuinely available.
 * Probes active connections on localhost, 127.0.0.1, and ::1 to detect running listeners.
 * Probes server binding across 127.0.0.1, ::1, 0.0.0.0, and wildcard to guard against Windows socket overlap.
 */
async function isPortAvailable(port) {
  // If an active listener responds on loopback interfaces, the port is occupied.
  if (await probeSocketConnect(port, "127.0.0.1")) return false;
  if (await probeSocketConnect(port, "::1")) return false;
  if (await probeSocketConnect(port, "localhost")) return false;

  // Verify server can bind across IPv4 loopback, IPv6 loopback, IPv4 wildcard, and dual-stack wildcard.
  const freeV4 = await probePortHost(port, API_HOST);
  if (!freeV4) return false;

  const freeV6 = await probePortHost(port, "::1");
  if (!freeV6) return false;

  const freeAllV4 = await probePortHost(port, "0.0.0.0");
  if (!freeAllV4) return false;

  const freeWildcard = await probePortHost(port);
  return freeWildcard;
}

/**
 * Probes candidate ports starting at startPort and increments until an open port is found.
 */
async function findAvailablePort(startPort, excludePorts = []) {
  let candidate = Number(startPort);
  while (excludePorts.includes(candidate) || !(await isPortAvailable(candidate))) {
    console.log(`[Electron] Port ${candidate} is in use, rotating to ${candidate + 1}...`);
    writeStartupLog(`Port ${candidate} in use, rotating to ${candidate + 1}`);
    candidate += 1;
  }
  return candidate;
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function waitForUrl(url, { intervalMs = 300, timeoutMs = 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;

    function attempt() {
      http
        .get(url, (res) => {
          res.resume();
          // FIX 1: previously resolved on any HTTP response including 5xx/4xx.
          // A crashing server returning an error page would be treated as
          // "ready". Only resolve on 2xx so the health check is meaningful.
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve();
          } else if (Date.now() > deadline) {
            reject(
              new Error(
                `Timed out waiting for ${url} (last status: ${res.statusCode})`
              )
            );
          } else {
            setTimeout(attempt, intervalMs);
          }
        })
        .on("error", () => {
          if (Date.now() > deadline) {
            reject(new Error(`Timed out waiting for ${url}`));
          } else {
            setTimeout(attempt, intervalMs);
          }
        });
    }

    attempt();
  });
}

// ─────────────────────────────────────────────────────────────
// Shutdown
// ─────────────────────────────────────────────────────────────

let shuttingDown = false;

function shutdownAll() {
  if (shuttingDown) return;
  shuttingDown = true;

  if (apiServer) {
    try {
      apiServer.close();
    } catch (_) {}
  }

  if (apiDb) {
    try {
      apiDb.close();
    } catch (_) {}
  }
}

// ─────────────────────────────────────────────────────────────
// Splash Screen
// ─────────────────────────────────────────────────────────────

function createSplashWindow(projectRoot) {
  splashWindow = new BrowserWindow({
    width: 500,
    height: 320,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    center: true,
    show: true,
    backgroundColor: "#0f172a",
    icon: app.isPackaged
      ? path.join(projectRoot, "dist", "assets", "logoXl.ico")
      : path.join(projectRoot, "public", "assets", "logoXl.ico"),
  });

  splashWindow.loadFile(path.join(projectRoot, "electron", "splash.html"));
}

// ─────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────

async function bootstrap() {
  writeStartupLog("Bootstrap started");

  const projectRoot = path.join(__dirname, "..");

  createSplashWindow(projectRoot);

  console.log("[Electron] Starting SQLite API server...");

  const sqlitePath = path.join(app.getPath("userData"), "shop.sqlite");

  // FIX: In dev, the server was previously spawned as a separate node.exe
  // process. better-sqlite3 is a native module compiled against a specific
  // Node ABI, but Electron uses its own ABI — so the spawned node.exe would
  // load a binary built for the wrong runtime and crash.
  // Solution: import server/index.mjs directly into the Electron process in
  // both dev and production so better-sqlite3 always runs against Electron's
  // ABI, which is what it was compiled for via electron-rebuild.
  const serverScript = app.isPackaged
    ? path.join(
        process.resourcesPath,
        "app.asar.unpacked",
        "server",
        "index.mjs"
      )
    : path.join(projectRoot, "server", "index.mjs");

  console.log("[Electron] Resolving available port for SQLite API server...");
  assignedApiPort = await findAvailablePort(API_PORT, [], API_HOST);
  process.env.API_PORT = String(assignedApiPort);
  process.env.SQLITE_PATH = sqlitePath;

  writeStartupLog(`Importing API from ${serverScript}`);
  const apiModule = await import(pathToFileURL(serverScript).href);
  writeStartupLog(`Starting API on port ${assignedApiPort}`);
  const startedApi = await apiModule.startServer({ port: assignedApiPort, host: API_HOST });
  assignedApiPort = startedApi.port;
  process.env.API_PORT = String(assignedApiPort);
  apiServer = startedApi.server;
  apiDb = startedApi.db;
  writeStartupLog(`API started on port ${assignedApiPort}`);

  console.log(`[Electron] API server ready on port ${assignedApiPort}`);

  let rendererUrl;

  if (isDev) {
    const vitePort = await findAvailablePort(VITE_PORT, [assignedApiPort]);
    console.log(`[Electron] Spawning Vite dev server on port ${vitePort}...`);

    const { spawn } = require("child_process");
    const viteProcess = spawn(
      process.platform === "win32" ? "node.exe" : "node",
      [
        path.join(projectRoot, "node_modules", "vite", "bin", "vite.js"),
        "--port",
        String(vitePort),
        "--strictPort",
      ],
      {
        stdio: "inherit",
        env: { ...process.env, API_PORT: String(assignedApiPort) },
        windowsHide: true,
      }
    );

    viteProcess.on("exit", (code, signal) => {
      if (!shuttingDown && code !== 0) {
        console.error(
          `[Electron] Vite exited unexpectedly (code=${code}, signal=${signal})`
        );
      }
    });

    rendererUrl = `http://${API_HOST}:${vitePort}`;

    console.log(`[Electron] Waiting for Vite at ${rendererUrl}...`);
    await waitForUrl(rendererUrl);
    console.log("[Electron] Vite ready!");
  }

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    frame: false,
    titleBarStyle: "hidden",
    autoHideMenuBar: true,
    icon: app.isPackaged
      ? path.join(projectRoot, "dist", "assets", "logoXl.ico")
      : path.join(projectRoot, "public", "assets", "logoXl.ico"),
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  mainWindow.webContents.on("did-fail-load", (_, code, desc) => {
    console.error("[Electron] Renderer failed:", code, desc);
  });

  // FIX 3: did-finish-load was registered twice — once with .on (fires on
  // every navigation/reload) and once with .once (fires only on first load).
  // The .on handler just logged, but having two listeners for the same event
  // is a latent source of confusion and double-firing bugs if logic is ever
  // added to the persistent handler. Merged into a single .once for the
  // startup sequence; subsequent load events are handled by did-fail-load above.
  mainWindow.webContents.once("did-finish-load", () => {
    console.log("[Electron] Renderer finished loading");

    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.destroy();
      splashWindow = null;
    }

    mainWindow.maximize();
    mainWindow.show();
    mainWindow.focus();
  });

  if (rendererUrl) {
    await mainWindow.loadURL(rendererUrl).catch((err) => {
      console.error("[Electron] Failed to load Vite dev server:", err);
      writeStartupLog(`Failed to load renderer URL: ${err?.message}`);
      throw err;
    });
  } else {
    const indexPath = path.join(projectRoot, "dist", "index.html");

    console.log("[Electron] Loading file:", indexPath);
    await mainWindow.loadFile(indexPath).catch((err) => {
      console.error("[Electron] Failed to load file:", err);
      writeStartupLog(`Failed to load renderer file: ${err?.message}`);
      throw err;
    });
  }

  writeStartupLog("Renderer loaded");
}

// ─────────────────────────────────────────────────────────────
// Window Controls
// ─────────────────────────────────────────────────────────────

ipcMain.handle("window:minimize", () => {
  BrowserWindow.getFocusedWindow()?.minimize();
});

ipcMain.handle("window:maximize", () => {
  const win = BrowserWindow.getFocusedWindow();

  if (!win) return;

  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

ipcMain.handle("window:close", () => {
  BrowserWindow.getFocusedWindow()?.close();
});

// IPC handlers to share the dynamically resolved API port with renderer processes
ipcMain.on("api:get-config-sync", (event) => {
  event.returnValue = {
    port: assignedApiPort,
    host: API_HOST,
    url: `http://${API_HOST}:${assignedApiPort}`,
  };
});

ipcMain.handle("api:get-config", () => {
  return {
    port: assignedApiPort,
    host: API_HOST,
    url: `http://${API_HOST}:${assignedApiPort}`,
  };
});

// ─────────────────────────────────────────────────────────────
// Lifecycle
// ─────────────────────────────────────────────────────────────

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  console.log("[Electron] Another instance is already running. Focusing existing window and exiting.");
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setName("Dev Electricals");

    bootstrap().catch((err) => {
      console.error("[Electron] Fatal startup error:", err);
      writeStartupLog(
        `Fatal startup error: ${err?.stack || err?.message || String(err)}`
      );
      if (app.isPackaged) {
        dialog.showErrorBox(
          "Startup Failed",
          `The app could not finish starting.\n\n${err?.stack || err?.message || String(err)}`
        );
      }
      shutdownAll();
      app.quit();
    });
  });

  app.on("window-all-closed", () => {
    shutdownAll();
    app.quit();
  });
}
