import type { MenuItemModel } from "./menu.ts";
import type { WorkspaceId } from "./workspaces.ts";

/** IPC channel names, shared by the main process, preload and renderer. */
export const IPC_CHANNELS = {
	/** Renderer asks for the document its window shows. */
	getDocument: "document:get",
	/** Renderer asks for the menu, to draw it in the title bar. */
	getMenu: "menu:get",
	/** Main sends the menu again whenever it changes. */
	menuChanged: "menu:changed",
	/** Renderer reports a click on a menu item it drew. */
	activateMenuItem: "menu:activate",
	/** Main sends a command chosen from the menu to the renderer. */
	command: "window:command",
	/** Renderer reports the state the menu reflects, such as the workspace. */
	setWindowState: "window:set-state",
} as const;

/** A pattern file, as the main process read it. */
export interface OpenDocument {
	readonly fileName: string;
	readonly text: string;
	readonly readOnly: boolean;
}

/** What the renderer is showing, as far as the menu needs to know. */
export interface WindowState {
	readonly workspace: WorkspaceId;
}

/** A menu command the renderer carries out. */
export type WindowCommand =
	| { readonly kind: "select-workspace"; readonly workspace: WorkspaceId }
	| { readonly kind: "zoom-to-fit" }
	| { readonly kind: "actual-size" };

/** What the preload script exposes to the renderer as `window.knit`. */
export interface KnitApi {
	/** The operating system: menus and the title bar follow its conventions. */
	readonly platform: string;
	readonly getDocument: () => Promise<OpenDocument>;
	readonly getMenu: () => Promise<readonly MenuItemModel[]>;
	readonly activateMenuItem: (id: string) => void;
	readonly setWindowState: (state: WindowState) => void;
	/** Calls back with each new menu; returns a function that stops it. */
	readonly onMenuChanged: (
		listener: (menu: readonly MenuItemModel[]) => void,
	) => () => void;
	/** Calls back with each command from the menu; returns a function that stops it. */
	readonly onCommand: (
		listener: (command: WindowCommand) => void,
	) => () => void;
}
