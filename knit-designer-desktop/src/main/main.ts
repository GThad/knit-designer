import { join } from "node:path";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { IPC_CHANNELS } from "../shared/ipc.ts";

const WINDOW_SIZE = { width: 1024, height: 768 };

async function createWindow(): Promise<void> {
	const window = new BrowserWindow({
		...WINDOW_SIZE,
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
}

ipcMain.handle(IPC_CHANNELS.getAppVersion, () => app.getVersion());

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
