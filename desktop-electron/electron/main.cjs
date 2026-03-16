const path = require("path");
const fs = require("fs");
const { app, BrowserWindow, shell, ipcMain, nativeTheme } = require("electron");
const { createWindowStateStore } = require("./window-state.cjs");
const { startLocalServer } = require("./local-server.cjs");
const { buildShellScript } = require("./inject-desktop-shell.cjs");

const isDev = !app.isPackaged;
const configPath = path.join(__dirname, "..", "config", "app-config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

let splashWindow = null;
let mainWindow = null;
let localServer = null;

nativeTheme.themeSource = "dark";
app.commandLine.appendSwitch("enable-features", "Windows11MicaTitlebar");

app.on("certificate-error", (event, webContents, url, error, certificate, callback) => {
  const trustedOrigin = String(config.backendOrigin || "").replace(/\/+$/, "");

  if (trustedOrigin && url.startsWith(trustedOrigin)) {
    event.preventDefault();
    callback(true);
    return;
  }

  callback(false);
});

async function resolveStartUrl() {
  if (process.env.KAMBAR_DESKTOP_URL) return process.env.KAMBAR_DESKTOP_URL;

  if (isDev) {
    return config.urls.development;
  }

  if (localServer?.origin) {
    return localServer.origin;
  }

  const distDir = path.join(__dirname, "..", "renderer-dist");
  localServer = await startLocalServer({
    distDir,
    backendOrigin: config.backendOrigin,
  });

  return localServer.origin;
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 360,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: true,
    center: true,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    alwaysOnTop: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
    },
  });

  splashWindow.loadFile(path.join(__dirname, "splash.html"));
}

function attachNavigationGuards(window, startUrl) {
  const allowedOrigin = new URL(startUrl).origin;

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(allowedOrigin)) {
      return { action: "allow" };
    }

    shell.openExternal(url);
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(allowedOrigin)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
}

async function createMainWindow() {
  const defaults = {
    width: config.window.width,
    height: config.window.height,
    minWidth: config.window.minWidth,
    minHeight: config.window.minHeight,
  };
  const state = createWindowStateStore(app.getPath("userData"), defaults);
  const saved = state.read();
  const startUrl = await resolveStartUrl();

  mainWindow = new BrowserWindow({
    width: saved.width || defaults.width,
    height: saved.height || defaults.height,
    x: saved.x,
    y: saved.y,
    minWidth: defaults.minWidth,
    minHeight: defaults.minHeight,
    show: false,
    backgroundColor: "#101014",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    autoHideMenuBar: true,
    title: config.appName || "Kambar",
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true,
    },
  });

  if (saved.isMaximized) {
    mainWindow.maximize();
  }

  try {
    mainWindow.setBackgroundMaterial("mica");
  } catch {
    // Older Electron/OS versions may not support Mica.
  }

  attachNavigationGuards(mainWindow, startUrl);
  mainWindow.webContents.on("dom-ready", async () => {
    if (!config.desktopChrome?.enabled) return;
    try {
      await mainWindow.webContents.executeJavaScript(buildShellScript(config.appName || "Kambar"));
    } catch {
      // Ignore chrome injection failures so the app still loads.
    }
  });

  mainWindow.webContents.on("before-input-event", (event, input) => {
    const key = input.key.toLowerCase();

    if ((input.control || input.meta) && key === "r") {
      event.preventDefault();
      mainWindow.webContents.reload();
    }

    if (input.key === "F5") {
      event.preventDefault();
      mainWindow.webContents.reload();
    }

    if (isDev && (input.control || input.meta) && input.shift && key === "i") {
      event.preventDefault();
      mainWindow.webContents.openDevTools({ mode: "detach" });
    }
  });

  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow.show();
  });

  mainWindow.on("close", () => state.write(mainWindow));
  mainWindow.on("resize", () => state.write(mainWindow));
  mainWindow.on("move", () => state.write(mainWindow));

  await mainWindow.loadURL(startUrl);
}

app.whenReady().then(() => {
  createSplashWindow();
  createMainWindow().catch((error) => {
    console.error("Failed to start Kambar desktop:", error);
    app.quit();
  });

  ipcMain.on("window:minimize", () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on("window:maximize", () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });

  ipcMain.on("window:close", () => {
    if (mainWindow) mainWindow.close();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow().catch((error) => {
        console.error("Failed to recreate Kambar desktop window:", error);
      });
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (localServer?.server) {
    localServer.server.close();
  }
});
