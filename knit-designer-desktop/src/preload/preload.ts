import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron";
import {
	ipcChannels,
	type KnitApi,
	type OpenDocument,
	type WindowCommand,
} from "../shared/ipc.ts";
import type { MenuItemModel } from "../shared/menu.ts";

/** Listens on a channel; returns a function that stops listening. */
const subscribe = <Message>(
	channel: string,
	listener: (message: Message) => void,
): (() => void) => {
	const handler = (_event: IpcRendererEvent, message: Message): void => {
		listener(message);
	};
	ipcRenderer.on(channel, handler);
	return () => {
		ipcRenderer.off(channel, handler);
	};
};

// The main process is trusted: what it sends has the shared types.
const api: KnitApi = {
	// biome-ignore lint/correctness/noProcessGlobal: a sandboxed preload can't import node:process; Electron gives it this global.
	platform: process.platform,
	getDocument: () =>
		ipcRenderer.invoke(ipcChannels.getDocument) as Promise<OpenDocument>,
	getMenu: () =>
		ipcRenderer.invoke(ipcChannels.getMenu) as Promise<
			readonly MenuItemModel[]
		>,
	activateMenuItem: (id) => {
		ipcRenderer.send(ipcChannels.activateMenuItem, id);
	},
	setWindowState: (state) => {
		ipcRenderer.send(ipcChannels.setWindowState, state);
	},
	onMenuChanged: (listener) =>
		subscribe<readonly MenuItemModel[]>(ipcChannels.menuChanged, listener),
	onCommand: (listener) =>
		subscribe<WindowCommand>(ipcChannels.command, listener),
};

contextBridge.exposeInMainWorld("knit", api);
