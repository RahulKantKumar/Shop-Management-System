// Implementation Details: Electron preload bridge for Dev Electricals.
// Securely exposes window control methods and resolved API server connection details to the renderer process.

const { contextBridge, ipcRenderer } = require("electron");

let apiConfig = { port: 3001, url: "http://127.0.0.1:3001" };
try {
  const syncConfig = ipcRenderer.sendSync("api:get-config-sync");
  if (syncConfig && typeof syncConfig === "object" && syncConfig.url) {
    apiConfig = syncConfig;
  }
} catch (_) {}

contextBridge.exposeInMainWorld("electronAPI", {
  apiUrl: apiConfig.url,
  apiPort: apiConfig.port,
  minimize: () => ipcRenderer.invoke("window:minimize"),
  maximize: () => ipcRenderer.invoke("window:maximize"),
  close: () => ipcRenderer.invoke("window:close"),
});