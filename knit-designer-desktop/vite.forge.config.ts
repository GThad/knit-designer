import { defineConfig } from "vite";

// Forge merges this with its own defaults for each target (main, preload,
// renderer).
export default defineConfig({
	resolve: {
		// Forge's renderer default (true) assumes a flat node_modules. With
		// pnpm's isolated layout, packages must resolve from their real paths
		// so each finds its own dependencies (react-dom needs scheduler).
		preserveSymlinks: false,
	},
});
