"use strict";

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const isDev = !app.isPackaged;
const VITE_PORT = 3000;
const API_PORT = 3001;

let splashWindow = null;
let mainWindow = null;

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
    stdio: "inherit",
    ...opts,
  });

  children.push(child);

  child.on("exit", (code, signal) => {
    if (!shuttingDown && code !== 0) {
      console.error(
        `[Electron] Child process exited unexpectedly (code=${code}, signal=${signal})`
      );
    }
  });

  return child;
}

function shutdownAll() {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    try {
      child.kill();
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
    icon: path.join(projectRoot, "public", "assets", "logo.ico"),
  });

  splashWindow.loadFile(path.join(projectRoot, "electron", "splash.html"));
}

// ─────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────

async function bootstrap() {
  const nodeBin = process.platform === "win32" ? "node.exe" : "node";
  const projectRoot = path.join(__dirname, "..");

  createSplashWindow(projectRoot);

  console.log("[Electron] Starting SQLite API server...");

  const sqlitePath = path.join(app.getPath("userData"), "shop.sqlite");

  spawnChild(nodeBin, [path.join(projectRoot, "server", "index.mjs")], {
    env: {
      ...process.env,
      API_PORT: String(API_PORT),
      SQLITE_PATH: sqlitePath,
    },
  });

  await waitForUrl(`http://localhost:${API_PORT}/api/health`);

  console.log(`[Electron] API server ready on port ${API_PORT}`);

  let rendererUrl;

  if (isDev) {
    console.log("[Electron] Spawning Vite dev server...");

    spawnChild(nodeBin, [
      path.join(projectRoot, "node_modules", "vite", "bin", "vite.js"),
      "--port",
      String(VITE_PORT),
      "--strictPort",
    ]);

    rendererUrl = `http://localhost:${VITE_PORT}`;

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

    icon: path.join(projectRoot, "public", "assets", "logo.ico"),

    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
    },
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
    await mainWindow.loadURL(rendererUrl);
  } else {
    await mainWindow.loadFile(path.join(projectRoot, "dist", "index.html"));
  }

  mainWindow.maximize();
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
