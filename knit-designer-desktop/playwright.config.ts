import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "test/e2e",
	forbidOnly: true,
	reporter: "list",
});
