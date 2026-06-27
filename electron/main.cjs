"use strict";

const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const http = require("http");
const { pathToFileURL } = require("url");
const { spawn } = require("child_process");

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
  } catch (_) { }
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function waitForUrl(url, { intervalMs = 300, timeoutMs = 30_000 } = {}) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;

    function attempt() {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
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
// Child Processes
// ─────────────────────────────────────────────────────────────

const children = [];
let shuttingDown = false;

function spawnChild(bin, args, opts = {}) {
  const child = spawn(bin, args, {
    stdio: ["ignore", "pipe", "pipe"],
    ...opts,
  });

  children.push(child);

  let errorOutput = "";
  if (child.stderr) {
    child.stderr.on("data", (data) => {
      errorOutput += data.toString();
      console.error(`[Child stderr] ${data}`);
    });
  }
  if (child.stdout) {
    child.stdout.on("data", (data) => {
      console.log(`[Child stdout] ${data}`);
    });
  }

  child.on("exit", (code, signal) => {
    if (!shuttingDown && code !== 0) {
      console.error(
        `[Electron] Child process exited unexpectedly (code=${code}, signal=${signal})`
      );
      if (app.isPackaged) {
        dialog.showErrorBox(
          "Background Server Crashed",
          `The background API server exited unexpectedly.\nCode: ${code}\nSignal: ${signal}\n\nError Output:\n${errorOutput.slice(-1000)}`
        );
      }
    }
  });

  return child;
}

function shutdownAll() {
  if (shuttingDown) return;
  shuttingDown = true;

  if (apiServer) {
    try {
      apiServer.close();
    } catch (_) { }
  }

  if (apiDb) {
    try {
      apiDb.close();
    } catch (_) { }
  }

  for (const child of children) {
    try {
      child.kill();
    } catch (_) { }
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

  const nodeBin = app.isPackaged
    ? process.execPath
    : process.platform === "win32"
      ? "node.exe"
      : "node";
  const projectRoot = path.join(__dirname, "..");

  createSplashWindow(projectRoot);

  console.log("[Electron] Starting SQLite API server...");

  const sqlitePath = path.join(app.getPath("userData"), "shop.sqlite");

  const serverScript = app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked", "server", "index.mjs")
    : path.join(projectRoot, "server", "index.mjs");

  if (app.isPackaged) {
    process.env.API_PORT = String(API_PORT);
    process.env.SQLITE_PATH = sqlitePath;

    writeStartupLog(`Importing packaged API from ${serverScript}`);
    const apiModule = await import(pathToFileURL(serverScript).href);
    writeStartupLog("Starting packaged API");
    const startedApi = await apiModule.startServer({ port: API_PORT });
    apiServer = startedApi.server;
    apiDb = startedApi.db;
    writeStartupLog("Packaged API started");
  } else {
    spawnChild(nodeBin, [serverScript], {
      env: {
        ...process.env,
        API_PORT: String(API_PORT),
        SQLITE_PATH: sqlitePath,
      },
      windowsHide: true,
    });
  }

  writeStartupLog(`Waiting for API health on ${API_HOST}:${API_PORT}`);
  await waitForUrl(`http://${API_HOST}:${API_PORT}/api/health`);
  writeStartupLog("API health check passed");

  console.log(`[Electron] API server ready on port ${API_PORT}`);

  let rendererUrl;

  if (isDev) {
    console.log("[Electron] Spawning Vite dev server...");

    spawnChild(
      nodeBin,
      [
        path.join(projectRoot, "node_modules", "vite", "bin", "vite.js"),
        "--port",
        String(VITE_PORT),
        "--strictPort",
      ],
      {
        env: {
          ...process.env,
          ...(app.isPackaged ? { ELECTRON_RUN_AS_NODE: "1" } : {}),
        },
        windowsHide: true,
      }
    );

    rendererUrl = `http://127.0.0.1:${VITE_PORT}`;

    console.log("[Electron] Waiting for Vite...");

    await waitForUrl(rendererUrl);

    console.log("[Electron] Vite ready!");
  }

  console.log("__dirname =", __dirname);
  console.log("projectRoot =", projectRoot);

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

  mainWindow.webContents.on("did-finish-load", () => {
    console.log("[Electron] Renderer finished loading");
  });

  mainWindow.webContents.once("did-finish-load", () => {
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

    console.log("[Electron] isDev =", isDev);
    console.log("[Electron] __dirname =", __dirname);
    console.log("[Electron] projectRoot =", projectRoot);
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
    writeStartupLog(`Fatal startup error: ${err?.stack || err?.message || String(err)}`);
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

app.on("before-quit", () => {
  shutdownAll();
});
