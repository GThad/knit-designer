import type { KnitApi } from "../shared/ipc.ts";

declare global {
	/** The API the preload script exposes to the renderer. */
	// biome-ignore lint/style/useVarsOnTop: a global declaration has to be a `var` inside `declare global`.
	var knit: KnitApi;
}
