import type { WindowCommand } from "./ipc.ts";
import { WORKSPACES, type WorkspaceId } from "./workspaces.ts";

const APP_NAME = "Knit Designer";

/** Electron menu roles the app uses. The main process carries them out. */
type MenuRole =
	| "about"
	| "services"
	| "hide"
	| "hideOthers"
	| "unhide"
	| "quit"
	| "close"
	| "minimize"
	| "zoom"
	| "front"
	| "cut"
	| "copy"
	| "paste"
	| "selectAll"
	| "toggleDevTools";

/** What a menu item does when chosen. */
type MenuAction =
	| { readonly kind: "role"; readonly role: MenuRole }
	| { readonly kind: "command"; readonly command: WindowCommand }
	/** Not built yet: shown, but disabled. */
	| { readonly kind: "none" };

interface MenuItem {
	readonly kind: "item";
	/** Unique in the menu: a click on a drawn menu reports it. */
	readonly id: string;
	readonly label: string;
	readonly accelerator?: string;
	readonly enabled: boolean;
	/** Set for an item that is one of a set of choices. */
	readonly checked?: boolean;
	readonly action: MenuAction;
}

/**
 * One entry of the menu, as plain data: the main process turns it into the
 * native menu, and on Windows and Linux the renderer draws it in the title bar.
 */
type MenuItemModel =
	| { readonly kind: "separator" }
	| MenuItem
	| {
			readonly kind: "submenu";
			readonly label: string;
			readonly items: readonly MenuItemModel[];
	  };

interface MenuOptions {
	readonly platform: string;
	readonly workspace: WorkspaceId;
	/** Adds developer tools, for unpackaged builds. */
	readonly developer: boolean;
}

/** An entry, or `false` for one the platform leaves out. */
type Entry = MenuItemModel | false;

const SEPARATOR: MenuItemModel = { kind: "separator" };

function withAccelerator(accelerator: string | undefined) {
	if (accelerator === undefined) {
		return {};
	}
	return { accelerator };
}

function role(
	id: MenuRole,
	label: string,
	accelerator?: string,
): MenuItemModel {
	return {
		kind: "item",
		id: `role:${id}`,
		label,
		...withAccelerator(accelerator),
		enabled: true,
		action: { kind: "role", role: id },
	};
}

/** An item for something not built yet. */
function later(id: string, label: string, accelerator?: string): MenuItemModel {
	return {
		kind: "item",
		id: `later:${id}`,
		label,
		...withAccelerator(accelerator),
		enabled: false,
		action: { kind: "none" },
	};
}

function command(
	id: string,
	label: string,
	windowCommand: WindowCommand,
	extra: { readonly accelerator?: string; readonly checked?: boolean } = {},
): MenuItemModel {
	return {
		kind: "item",
		id: `command:${id}`,
		label,
		...extra,
		enabled: true,
		action: { kind: "command", command: windowCommand },
	};
}

function submenu(label: string, items: readonly Entry[]): MenuItemModel {
	return {
		kind: "submenu",
		label,
		items: items.filter((item) => item !== false),
	};
}

function appMenu(): MenuItemModel {
	return submenu(APP_NAME, [
		role("about", `About ${APP_NAME}`),
		SEPARATOR,
		later("settings", "Settings…", "Cmd+,"),
		SEPARATOR,
		role("services", "Services"),
		SEPARATOR,
		role("hide", `Hide ${APP_NAME}`),
		role("hideOthers", "Hide Others"),
		role("unhide", "Show All"),
		SEPARATOR,
		role("quit", `Quit ${APP_NAME}`),
	]);
}

function fileMenu(mac: boolean): MenuItemModel {
	return submenu("File", [
		later("new", "New Project…", "CmdOrCtrl+N"),
		later("open", "Open Project…", "CmdOrCtrl+O"),
		submenu("Import/Export", [
			later("import", "Import…"),
			later("export", "Export…"),
		]),
		SEPARATOR,
		later("save", "Save", "CmdOrCtrl+S"),
		role("close", "Close", "CmdOrCtrl+W"),
		!mac && SEPARATOR,
		!mac && role("quit", "Quit", "Ctrl+Q"),
	]);
}

function editMenu(mac: boolean): MenuItemModel {
	return submenu("Edit", [
		later("undo", "Undo", "CmdOrCtrl+Z"),
		mac && later("redo", "Redo", "Shift+Cmd+Z"),
		!mac && later("redo", "Redo", "Ctrl+Y"),
		SEPARATOR,
		role("cut", "Cut", "CmdOrCtrl+X"),
		role("copy", "Copy", "CmdOrCtrl+C"),
		role("paste", "Paste", "CmdOrCtrl+V"),
		role("selectAll", "Select All", "CmdOrCtrl+A"),
		!mac && SEPARATOR,
		!mac && later("settings", "Settings…", "Ctrl+,"),
	]);
}

/** View holds the focused panel's options; the chart is the only panel. */
function viewMenu(mac: boolean, developer: boolean): MenuItemModel {
	return submenu("View", [
		command(
			"zoom-to-fit",
			"Zoom to Fit",
			{ kind: "zoom-to-fit" },
			{ accelerator: "CmdOrCtrl+0" },
		),
		command(
			"actual-size",
			"Actual Size",
			{ kind: "actual-size" },
			{ accelerator: "CmdOrCtrl+1" },
		),
		developer && SEPARATOR,
		// Each platform's own shortcut. The role brings it only in a native
		// menu, and Windows and Linux draw theirs in the page.
		developer &&
			mac &&
			role("toggleDevTools", "Toggle Developer Tools", "Alt+Cmd+I"),
		developer &&
			!mac &&
			// biome-ignore lint/security/noSecrets: an accelerator, not a secret.
			role("toggleDevTools", "Toggle Developer Tools", "Ctrl+Shift+I"),
	]);
}

function windowMenu(mac: boolean, workspace: WorkspaceId): MenuItemModel {
	return submenu("Window", [
		...WORKSPACES.map((entry) =>
			command(
				`workspace-${entry.id}`,
				entry.label,
				{ kind: "select-workspace", workspace: entry.id },
				{ checked: entry.id === workspace },
			),
		),
		SEPARATOR,
		role("minimize", "Minimize", "CmdOrCtrl+M"),
		mac && role("zoom", "Zoom"),
		mac && SEPARATOR,
		mac && role("front", "Bring All to Front"),
	]);
}

function helpMenu(mac: boolean): MenuItemModel {
	return submenu("Help", [
		later("manual", `${APP_NAME} Manual`),
		later("diagnostics", "Diagnostics"),
		!mac && SEPARATOR,
		!mac && role("about", `About ${APP_NAME}`),
	]);
}

/**
 * The menu for a pattern window, following the platform's conventions: on
 * macOS an app menu holds About, Settings and Quit; elsewhere they are in
 * Help, Edit and File. Menus are kept small, and there is no menu for
 * editing the pattern: that is done with tools.
 */
function buildMenu({
	platform,
	workspace,
	developer,
}: MenuOptions): readonly MenuItemModel[] {
	const mac = platform === "darwin";
	const menus: readonly Entry[] = [
		mac && appMenu(),
		fileMenu(mac),
		editMenu(mac),
		viewMenu(mac, developer),
		windowMenu(mac, workspace),
		helpMenu(mac),
	];
	return menus.filter((menu) => menu !== false);
}

/** Every item in a menu, depth first. */
function menuItems(menu: readonly MenuItemModel[]): MenuItem[] {
	return menu.flatMap((entry) => {
		if (entry.kind === "submenu") {
			return menuItems(entry.items);
		}
		if (entry.kind === "item") {
			return [entry];
		}
		return [];
	});
}

export type { MenuAction, MenuItem, MenuItemModel, MenuRole };
export { buildMenu, menuItems };
