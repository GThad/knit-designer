import process from "node:process";
import {
	app,
	type BrowserWindow,
	Menu,
	type MenuItemConstructorOptions,
} from "electron";
import { type KeyPress, matchesAccelerator } from "../shared/accelerator.ts";
import { ipcChannels, type WindowCommand } from "../shared/ipc.ts";
import {
	type MenuAction,
	type MenuItemModel,
	type MenuRole,
	menuItems,
} from "../shared/menu.ts";

const sendCommand = (window: BrowserWindow, command: WindowCommand): void => {
	window.webContents.send(ipcChannels.command, command);
};

/**
 * Carries out a role for a menu drawn by the renderer. Roles that only exist
 * in macOS's native menu (Services, Hide Others, Show All, Bring All to
 * Front) are never drawn, so they do nothing here.
 */
const performRole = (window: BrowserWindow, role: MenuRole): void => {
	const { webContents } = window;
	const actions: Partial<Record<MenuRole, () => void>> = {
		about: () => app.showAboutPanel(),
		quit: () => app.quit(),
		hide: () => app.hide(),
		close: () => window.close(),
		minimize: () => window.minimize(),
		cut: () => webContents.cut(),
		copy: () => webContents.copy(),
		paste: () => webContents.paste(),
		selectAll: () => webContents.selectAll(),
		toggleDevTools: () => webContents.toggleDevTools(),
	};
	actions[role]?.();
};

const performAction = (window: BrowserWindow, action: MenuAction): void => {
	if (action.kind === "role") {
		performRole(window, action.role);
	} else if (action.kind === "command") {
		sendCommand(window, action.command);
	}
};

/** Chooses a menu item by id, for a menu the renderer drew. */
const activateMenuItem = (
	window: BrowserWindow,
	menu: readonly MenuItemModel[],
	id: string,
): void => {
	const item = menuItems(menu).find((candidate) => candidate.id === id);
	if (item?.enabled === true) {
		performAction(window, item.action);
	}
};

const toTemplate = (
	window: BrowserWindow,
	entry: MenuItemModel,
): MenuItemConstructorOptions => {
	if (entry.kind === "separator") {
		return { type: "separator" };
	}
	if (entry.kind === "submenu") {
		return {
			label: entry.label,
			submenu: entry.items.map((item) => toTemplate(window, item)),
		};
	}
	const { action } = entry;
	const options: MenuItemConstructorOptions = {
		label: entry.label,
		enabled: entry.enabled,
	};
	if (entry.accelerator !== undefined) {
		options.accelerator = entry.accelerator;
	}
	if (action.kind === "role") {
		return { ...options, role: action.role };
	}
	if (entry.checked !== undefined) {
		options.type = "radio";
		options.checked = entry.checked;
	}
	return { ...options, click: () => performAction(window, action) };
};

/**
 * Makes a menu the app's native menu, acting on the given window. Only macOS
 * shows it: on Windows and Linux the renderer draws it in the title bar, and
 * `handleShortcut` stands in for its accelerators.
 */
const installMenu = (
	window: BrowserWindow,
	menu: readonly MenuItemModel[],
): void => {
	if (process.platform !== "darwin") {
		Menu.setApplicationMenu(null);
		return;
	}
	Menu.setApplicationMenu(
		Menu.buildFromTemplate(menu.map((entry) => toTemplate(window, entry))),
	);
};

/**
 * Chooses the menu item whose accelerator a key press is, for a window
 * without a native menu. Returns whether there was one.
 */
const handleShortcut = (
	window: BrowserWindow,
	menu: readonly MenuItemModel[],
	press: KeyPress,
): boolean => {
	const item = menuItems(menu).find(
		(candidate) =>
			candidate.enabled &&
			candidate.accelerator !== undefined &&
			matchesAccelerator(candidate.accelerator, press, process.platform),
	);
	if (item === undefined) {
		return false;
	}
	performAction(window, item.action);
	return true;
};

export { activateMenuItem, handleShortcut, installMenu };
