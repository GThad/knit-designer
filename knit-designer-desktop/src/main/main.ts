import { join } from "node:path";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { ipcChannels } from "../shared/ipc.ts";

const windowSize = { width: 1024, height: 768 };

const createWindow = async (): Promise<void> => {
	const window = new BrowserWindow({
		...windowSize,
		webPreferences: {
			preload: join(app.getAppPath(), ".vite/build/preload.cjs"),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
		},
	});

	// The app never navigates or opens other windows on its own.
	window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
	window.webContents.on("will-navigate", (event) => {
		event.preventDefault();
	});

	if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
		await window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
		return;
	}
	await window.loadFile(
		join(
			app.getAppPath(),
			`.vite/renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
		),
	);
};

ipcMain.handle(ipcChannels.getAppVersion, () => app.getVersion());

app.on("window-all-closed", () => {
	app.quit();
});

// The main process is bundled as CommonJS, which has no top-level await.
app
	.whenReady()
	.then(createWindow)
	.catch((error: unknown) => {
		dialog.showErrorBox("Knit Designer couldn't start", String(error));
		app.exit(1);
	});
