import type { WindowCommand } from "./ipc.ts";
import { type WorkspaceId, workspaces } from "./workspaces.ts";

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

const separator: MenuItemModel = { kind: "separator" };

const withAccelerator = (accelerator: string | undefined) => {
	if (accelerator === undefined) {
		return {};
	}
	return { accelerator };
};

const role = (
	id: MenuRole,
	label: string,
	accelerator?: string,
): MenuItemModel => ({
	kind: "item",
	id: `role:${id}`,
	label,
	...withAccelerator(accelerator),
	enabled: true,
	action: { kind: "role", role: id },
});

/** An item for something not built yet. */
const later = (
	id: string,
	label: string,
	accelerator?: string,
): MenuItemModel => ({
	kind: "item",
	id: `later:${id}`,
	label,
	...withAccelerator(accelerator),
	enabled: false,
	action: { kind: "none" },
});

const command = (
	id: string,
	label: string,
	windowCommand: WindowCommand,
	extra: { readonly accelerator?: string; readonly checked?: boolean } = {},
): MenuItemModel => ({
	kind: "item",
	id: `command:${id}`,
	label,
	...extra,
	enabled: true,
	action: { kind: "command", command: windowCommand },
});

const submenu = (label: string, items: readonly Entry[]): MenuItemModel => ({
	kind: "submenu",
	label,
	items: items.filter((item) => item !== false),
});

const appMenu = (): MenuItemModel =>
	submenu(APP_NAME, [
		role("about", `About ${APP_NAME}`),
		separator,
		later("settings", "Settings…", "Cmd+,"),
		separator,
		role("services", "Services"),
		separator,
		role("hide", `Hide ${APP_NAME}`),
		role("hideOthers", "Hide Others"),
		role("unhide", "Show All"),
		separator,
		role("quit", `Quit ${APP_NAME}`),
	]);

const fileMenu = (mac: boolean): MenuItemModel =>
	submenu("File", [
		later("new", "New Project…", "CmdOrCtrl+N"),
		later("open", "Open Project…", "CmdOrCtrl+O"),
		submenu("Import/Export", [
			later("import", "Import…"),
			later("export", "Export…"),
		]),
		separator,
		later("save", "Save", "CmdOrCtrl+S"),
		role("close", "Close", "CmdOrCtrl+W"),
		!mac && separator,
		!mac && role("quit", "Quit", "Ctrl+Q"),
	]);

const editMenu = (mac: boolean): MenuItemModel =>
	submenu("Edit", [
		later("undo", "Undo", "CmdOrCtrl+Z"),
		mac && later("redo", "Redo", "Shift+Cmd+Z"),
		!mac && later("redo", "Redo", "Ctrl+Y"),
		separator,
		role("cut", "Cut", "CmdOrCtrl+X"),
		role("copy", "Copy", "CmdOrCtrl+C"),
		role("paste", "Paste", "CmdOrCtrl+V"),
		role("selectAll", "Select All", "CmdOrCtrl+A"),
		!mac && separator,
		!mac && later("settings", "Settings…", "Ctrl+,"),
	]);

/** View holds the focused panel's options; the chart is the only panel. */
const viewMenu = (developer: boolean): MenuItemModel =>
	submenu("View", [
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
		developer && separator,
		// The role brings the platform's own shortcut.
		developer && role("toggleDevTools", "Toggle Developer Tools"),
	]);

const windowMenu = (mac: boolean, workspace: WorkspaceId): MenuItemModel =>
	submenu("Window", [
		...workspaces.map((entry) =>
			command(
				`workspace-${entry.id}`,
				entry.label,
				{ kind: "select-workspace", workspace: entry.id },
				{ checked: entry.id === workspace },
			),
		),
		separator,
		role("minimize", "Minimize", "CmdOrCtrl+M"),
		mac && role("zoom", "Zoom"),
		mac && separator,
		mac && role("front", "Bring All to Front"),
	]);

const helpMenu = (mac: boolean): MenuItemModel =>
	submenu("Help", [
		later("manual", `${APP_NAME} Manual`),
		later("diagnostics", "Diagnostics"),
		!mac && separator,
		!mac && role("about", `About ${APP_NAME}`),
	]);

/**
 * The menu for a pattern window, following the platform's conventions: on
 * macOS an app menu holds About, Settings and Quit; elsewhere they are in
 * Help, Edit and File. Menus are kept small, and there is no menu for
 * editing the pattern: that is done with tools.
 */
const buildMenu = ({
	platform,
	workspace,
	developer,
}: MenuOptions): readonly MenuItemModel[] => {
	const mac = platform === "darwin";
	const menus: readonly Entry[] = [
		mac && appMenu(),
		fileMenu(mac),
		editMenu(mac),
		viewMenu(developer),
		windowMenu(mac, workspace),
		helpMenu(mac),
	];
	return menus.filter((menu) => menu !== false);
};

/** Every item in a menu, depth first. */
const menuItems = (menu: readonly MenuItemModel[]): MenuItem[] =>
	menu.flatMap((entry) => {
		if (entry.kind === "submenu") {
			return menuItems(entry.items);
		}
		if (entry.kind === "item") {
			return [entry];
		}
		return [];
	});

export type { MenuAction, MenuItem, MenuItemModel, MenuRole };
export { buildMenu, menuItems };
