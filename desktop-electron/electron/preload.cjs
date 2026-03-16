const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kambarDesktop", {
  appInfo: {
    platform: process.platform,
  },
  window: {
    minimize: () => ipcRenderer.send("window:minimize"),
    maximize: () => ipcRenderer.send("window:maximize"),
    close: () => ipcRenderer.send("window:close"),
  },
});
