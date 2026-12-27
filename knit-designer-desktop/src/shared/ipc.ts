/** IPC channel names, shared by the main process, preload and renderer. */
export const IPC_CHANNELS = {
	getAppVersion: "app:get-version",
} as const;

/** What the preload script exposes to the renderer as `window.knit`. */
export interface KnitApi {
	getAppVersion: () => Promise<string>;
}
