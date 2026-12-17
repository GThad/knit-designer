import { VitePlugin } from "@electron-forge/plugin-vite";
import type { ForgeConfig } from "@electron-forge/shared-types";

const config: ForgeConfig = {
	packagerConfig: {
		asar: true,
	},
	// Installers are deferred until there is something to distribute.
	makers: [],
	plugins: [
		new VitePlugin({
			build: [
				{
					entry: "src/main/main.ts",
					config: "vite.forge.config.ts",
					target: "main",
				},
				{
					entry: "src/preload/preload.ts",
					config: "vite.forge.config.ts",
					target: "preload",
				},
			],
			renderer: [{ name: "main_window", config: "vite.forge.config.ts" }],
		}),
	],
};

export default config;
