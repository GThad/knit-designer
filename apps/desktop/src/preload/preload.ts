import { contextBridge, ipcRenderer } from "electron";
import { ipcChannels, type KnitApi } from "../shared/ipc.ts";

const api: KnitApi = {
	getAppVersion: async () => {
		const version: unknown = await ipcRenderer.invoke(
			ipcChannels.getAppVersion,
		);
		return String(version);
	},
};

contextBridge.exposeInMainWorld("knit", api);
