const { app, BrowserWindow, dialog } = require("electron");
const path = require("node:path");

const smokeTest = process.argv.includes("--smoke-test");
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 760,
    minHeight: 600,
    backgroundColor: "#121815",
    autoHideMenuBar: true,
    show: !smokeTest,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event) => event.preventDefault());
  mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  mainWindow.on("closed", () => { mainWindow = undefined; });
  return mainWindow;
}

app.whenReady().then(async () => {
  const window = createWindow();
  if (smokeTest) {
    const timeout = setTimeout(() => app.exit(1), 45000);
    try {
      await new Promise((resolve, reject) => {
        window.webContents.once("did-finish-load", resolve);
        window.webContents.once("did-fail-load", (_event, code, message) => reject(Error(code + " " + message)));
      });
      const result = await window.webContents.executeJavaScript(`
        new Promise((resolve, reject) => {
          const started = Date.now();
          const check = setInterval(() => {
            const canvas = document.querySelector("#scene canvas");
            const ready = canvas && !document.getElementById("loading");
            if (ready) {
              clearInterval(check);
              resolve({
                title: document.title,
                width: canvas.width,
                height: canvas.height,
                secureContext: window.isSecureContext,
                storage: typeof indexedDB.open === "function",
                uuid: typeof crypto.randomUUID === "function"
              });
            } else if (Date.now() - started > 30000) {
              clearInterval(check);
              reject(Error(document.getElementById("loading")?.textContent || "Scene did not load"));
            }
          }, 100);
        })
      `);
      console.log(JSON.stringify(result));
      if (!result.width || !result.height || !result.secureContext || !result.storage || !result.uuid) throw Error("Desktop smoke test failed");
      clearTimeout(timeout);
      app.exit(0);
    } catch (error) {
      console.error(error);
      clearTimeout(timeout);
      app.exit(1);
    }
  }
}).catch((error) => {
  if (!smokeTest) dialog.showErrorBox("TORPEDO 3D", error.message);
  app.exit(1);
});

app.on("window-all-closed", () => app.quit());
