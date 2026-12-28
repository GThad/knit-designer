import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS, type KnitApi } from "../shared/ipc.ts";

const API: KnitApi = {
	getAppVersion: async () => {
		const version: unknown = await ipcRenderer.invoke(
			IPC_CHANNELS.getAppVersion,
		);
		return String(version);
	},
};

contextBridge.exposeInMainWorld("knit", API);
