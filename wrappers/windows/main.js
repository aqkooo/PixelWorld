// A window around the standalone page. The game needs no network and no Node access.
"use strict";
const { app, BrowserWindow, Menu, session } = require("electron");
const path = require("path");

app.setAppUserModelId("dev.pixelworld.desktop");
if (!app.requestSingleInstanceLock()) app.exit(0);
let win;
app.on("second-instance", () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.on("window-all-closed", () => app.quit());
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.webRequest.onBeforeRequest((d, done) =>
    done({ cancel: !/^(file|blob|data|devtools):/.test(d.url) }),
  );
  session.defaultSession.setPermissionRequestHandler((_, __, done) => done(false));
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 480,
    minHeight: 420,
    show: false,
    title: "PixelWorld",
    backgroundColor: "#22272a",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.once("ready-to-show", () => {
    win.maximize();
    win.show();
  });
  // Closing waits for the automatic save, but never longer than four seconds.
  let leaving = false;
  win.on("close", (e) => {
    if (leaving) return;
    e.preventDefault();
    leaving = true;
    Promise.race([
      win.webContents.executeJavaScript("window.pixelLeave ? pixelLeave() : undefined"),
      new Promise((go) => setTimeout(go, 4000)),
    ]).catch(() => {}).then(() => win.destroy());
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  // F11 toggles full screen. The page keeps every other key.
  win.webContents.on("before-input-event", (e, k) => {
    if (k.type !== "keyDown" || k.key !== "F11") return;
    e.preventDefault();
    win.setFullScreen(!win.isFullScreen());
  });
  win.loadFile("PixelWorld.html");
});
