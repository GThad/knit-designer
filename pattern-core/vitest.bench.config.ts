import { defineConfig, mergeConfig } from "vitest/config";
import config from "./vitest.config.ts";

// The unit tests' config, for the benchmarks in test/bench/.
export default mergeConfig(
	config,
	defineConfig({
		test: {
			benchmark: {
				include: ["test/bench/**/*.bench.ts"],
			},
			// The default reporter leaves out each benchmark's table of results.
			reporters: ["verbose"],
			// Vite's module runner turns every import into a getter, which adds
			// to each call one module makes to another: about 30% of write's time
			// on the example files. Without it, Node imports pattern-core's
			// TypeScript itself, and those calls are plain calls, as in the app's
			// bundle.
			experimental: { viteModuleRunner: false },
		},
	}),
);
