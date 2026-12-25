import { join } from "node:path";
import process from "node:process";
import {
	app,
	BrowserWindow,
	type BrowserWindowConstructorOptions,
	dialog,
	ipcMain,
} from "electron";
import { ipcChannels, type WindowState } from "../shared/ipc.ts";
import { buildMenu, type MenuItemModel } from "../shared/menu.ts";
import { titleBar } from "../shared/title-bar.ts";
import { isWorkspaceId } from "../shared/workspaces.ts";
import { exampleDocument } from "./example-document.ts";
import { activateMenuItem, handleShortcut, installMenu } from "./menu.ts";

const windowSize = { width: 1280, height: 800, minWidth: 720, minHeight: 480 };

/**
 * The renderer draws the title bar. macOS keeps its traffic lights; Windows
 * and Linux overlay their window controls on the bar's right.
 */
const titleBarOptions = (): BrowserWindowConstructorOptions => {
	if (process.platform === "darwin") {
		return {
			titleBarStyle: "hidden",
			trafficLightPosition: titleBar.trafficLights,
		};
	}
	return {
		titleBarStyle: "hidden",
		titleBarOverlay: {
			color: titleBar.color,
			symbolColor: titleBar.symbolColor,
			height: titleBar.height,
		},
	};
};

const isWindowState = (value: unknown): value is WindowState =>
	typeof value === "object" &&
	value !== null &&
	"workspace" in value &&
	isWorkspaceId(value.workspace);

const createWindow = (): BrowserWindow => {
	const window = new BrowserWindow({
		...windowSize,
		title: exampleDocument.fileName,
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
};

/** Keeps the window's menu in step with what the renderer shows. */
const serveMenu = (window: BrowserWindow): void => {
	const developer = !app.isPackaged;
	const menuFor = (state: WindowState): readonly MenuItemModel[] =>
		buildMenu({
			platform: process.platform,
			workspace: state.workspace,
			developer,
		});
	let menu = menuFor({ workspace: "example" });
	installMenu(window, menu);

	ipcMain.handle(ipcChannels.getMenu, () => menu);
	window.webContents.on("before-input-event", (event, input) => {
		if (
			process.platform !== "darwin" &&
			input.type === "keyDown" &&
			handleShortcut(window, menu, input)
		) {
			event.preventDefault();
		}
	});
	ipcMain.on(ipcChannels.activateMenuItem, (_event, id: unknown) => {
		if (typeof id === "string") {
			activateMenuItem(window, menu, id);
		}
	});
	ipcMain.on(ipcChannels.setWindowState, (_event, state: unknown) => {
		if (isWindowState(state)) {
			menu = menuFor(state);
			installMenu(window, menu);
			window.webContents.send(ipcChannels.menuChanged, menu);
		}
	});
};

/** A window showing one pattern, with the menu that acts on it. */
const openPatternWindow = async (): Promise<void> => {
	const window = createWindow();
	ipcMain.handle(ipcChannels.getDocument, () => exampleDocument);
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
};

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
