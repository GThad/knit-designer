import { join } from "node:path";
import process from "node:process";
import {
	app,
	BrowserWindow,
	type BrowserWindowConstructorOptions,
	dialog,
	ipcMain,
} from "electron";
import { IPC_CHANNELS, type WindowState } from "../shared/ipc.ts";
import { buildMenu, type MenuItemModel } from "../shared/menu.ts";
import { TITLE_BAR } from "../shared/title-bar.ts";
import { isWorkspaceId } from "../shared/workspaces.ts";
import { EXAMPLE_DOCUMENT } from "./example-document.ts";
import { activateMenuItem, handleShortcut, installMenu } from "./menu.ts";

const WINDOW_SIZE = { width: 1280, height: 800, minWidth: 720, minHeight: 480 };

/**
 * The renderer draws the title bar. macOS keeps its traffic lights; Windows
 * and Linux overlay their window controls on the bar's right.
 */
function titleBarOptions(): BrowserWindowConstructorOptions {
	if (process.platform === "darwin") {
		return {
			titleBarStyle: "hidden",
			trafficLightPosition: TITLE_BAR.trafficLights,
		};
	}
	return {
		titleBarStyle: "hidden",
		titleBarOverlay: {
			color: TITLE_BAR.color,
			symbolColor: TITLE_BAR.symbolColor,
			height: TITLE_BAR.height,
		},
	};
}

function isWindowState(value: unknown): value is WindowState {
	return (
		typeof value === "object" &&
		value !== null &&
		"workspace" in value &&
		isWorkspaceId(value.workspace)
	);
}

function createWindow(): BrowserWindow {
	const window = new BrowserWindow({
		...WINDOW_SIZE,
		title: EXAMPLE_DOCUMENT.fileName,
		show: false,
		...titleBarOptions(),
		webPreferences: {
			preload: join(app.getAppPath(), ".vite/build/preload.cjs"),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
		},
	});
	// The window is titled by its file, not by the page.
	window.on("page-title-updated", (event) => {
		event.preventDefault();
	});
	window.once("ready-to-show", () => {
		window.show();
	});
	// The app never navigates or opens other windows on its own.
	window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
	window.webContents.on("will-navigate", (event) => {
		event.preventDefault();
	});
	return window;
}

/** Keeps the window's menu in step with what the renderer shows. */
function serveMenu(window: BrowserWindow): void {
	const developer = !app.isPackaged;
	function menuFor(state: WindowState): readonly MenuItemModel[] {
		return buildMenu({
			platform: process.platform,
			workspace: state.workspace,
			developer,
		});
	}
	let menu = menuFor({ workspace: "example" });
	installMenu(window, menu);

	ipcMain.handle(IPC_CHANNELS.getMenu, () => menu);
	window.webContents.on("before-input-event", (event, input) => {
		if (
			process.platform !== "darwin" &&
			input.type === "keyDown" &&
			handleShortcut(window, menu, input)
		) {
			event.preventDefault();
		}
	});
	ipcMain.on(IPC_CHANNELS.activateMenuItem, (_event, id: unknown) => {
		if (typeof id === "string") {
			activateMenuItem(window, menu, id);
		}
	});
	ipcMain.on(IPC_CHANNELS.setWindowState, (_event, state: unknown) => {
		if (isWindowState(state)) {
			menu = menuFor(state);
			installMenu(window, menu);
			window.webContents.send(IPC_CHANNELS.menuChanged, menu);
		}
	});
}

/** A window showing one pattern, with the menu that acts on it. */
async function openPatternWindow(): Promise<void> {
	const window = createWindow();
	ipcMain.handle(IPC_CHANNELS.getDocument, () => EXAMPLE_DOCUMENT);
	serveMenu(window);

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

app.on("window-all-closed", () => {
	app.quit();
});

// The main process is bundled as CommonJS, which has no top-level await.
app
	.whenReady()
	.then(openPatternWindow)
	.catch((error: unknown) => {
		dialog.showErrorBox("Knit Designer couldn't start", String(error));
		app.exit(1);
	});
