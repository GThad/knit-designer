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
			// Node imports pattern-core's TypeScript itself, not through Vite's
			// module runner, so calls between modules are plain calls.
			experimental: { viteModuleRunner: false },
		},
	}),
);
