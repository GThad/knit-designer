import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron";
import {
	IPC_CHANNELS,
	type KnitApi,
	type OpenDocument,
	type WindowCommand,
} from "../shared/ipc.ts";
import type { MenuItemModel } from "../shared/menu.ts";

/** Listens on a channel; returns a function that stops listening. */
function subscribe<Message>(
	channel: string,
	listener: (message: Message) => void,
): () => void {
	function handler(_event: IpcRendererEvent, message: Message): void {
		listener(message);
	}
	ipcRenderer.on(channel, handler);
	return () => {
		ipcRenderer.off(channel, handler);
	};
}

// The main process is trusted: what it sends has the shared types.
const API: KnitApi = {
	// biome-ignore lint/correctness/noProcessGlobal: a sandboxed preload can't import node:process; Electron gives it this global.
	platform: process.platform,
	getDocument: () =>
		ipcRenderer.invoke(IPC_CHANNELS.getDocument) as Promise<OpenDocument>,
	getMenu: () =>
		ipcRenderer.invoke(IPC_CHANNELS.getMenu) as Promise<
			readonly MenuItemModel[]
		>,
	activateMenuItem: (id) => {
		ipcRenderer.send(IPC_CHANNELS.activateMenuItem, id);
	},
	setWindowState: (state) => {
		ipcRenderer.send(IPC_CHANNELS.setWindowState, state);
	},
	onMenuChanged: (listener) =>
		subscribe<readonly MenuItemModel[]>(IPC_CHANNELS.menuChanged, listener),
	onCommand: (listener) =>
		subscribe<WindowCommand>(IPC_CHANNELS.command, listener),
};

contextBridge.exposeInMainWorld("knit", API);
