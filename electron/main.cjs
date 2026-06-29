"use strict";

const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const http = require("http");
const { pathToFileURL } = require("url");

const isDev = !app.isPackaged;
const VITE_PORT = 3000;
const API_PORT = 3001;
const API_HOST = "127.0.0.1";

let splashWindow = null;
let mainWindow = null;
let apiServer = null;
let apiDb = null;

function writeStartupLog(message) {
  try {
    const logPath = path.join(app.getPath("userData"), "startup.log");
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${message}\n`);
  } catch (_) {}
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

  process.env.API_PORT = String(API_PORT);
  process.env.SQLITE_PATH = sqlitePath;

  writeStartupLog(`Importing API from ${serverScript}`);
  const apiModule = await import(pathToFileURL(serverScript).href);
  writeStartupLog("Starting API");
  // startServer resolves once server.listen() fires, so the server is already
  // bound before we proceed — no need for a waitForUrl health poll afterward.
  // server/index.mjs resolves { port, server, db } so we capture all three.
  const startedApi = await apiModule.startServer({ port: API_PORT });
  apiServer = startedApi.server;
  apiDb = startedApi.db;
  writeStartupLog("API started");

  console.log(`[Electron] API server ready on port ${API_PORT}`);

  let rendererUrl;

  if (isDev) {
    console.log("[Electron] Spawning Vite dev server...");

    const { spawn } = require("child_process");
    const viteProcess = spawn(
      process.platform === "win32" ? "node.exe" : "node",
      [
        path.join(projectRoot, "node_modules", "vite", "bin", "vite.js"),
        "--port",
        String(VITE_PORT),
        "--strictPort",
      ],
      {
        stdio: "inherit",
        env: { ...process.env },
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

    rendererUrl = `http://127.0.0.1:${VITE_PORT}`;

    // waitForUrl is still needed here — unlike the API server (which resolves
    // its promise only after listen() fires), Vite is a spawned child process
    // and we have no callback for when it's ready. Poll until it responds.
    console.log("[Electron] Waiting for Vite...");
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

// ─────────────────────────────────────────────────────────────
// Lifecycle
// ─────────────────────────────────────────────────────────────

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
