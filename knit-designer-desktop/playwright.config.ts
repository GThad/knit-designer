import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "test/e2e",
	forbidOnly: true,
	// List the tests as they run, and write an HTML report to
	// playwright-report/, which opens when a test fails. CI passes
	// --reporter=github instead (.github/workflows/e2e-tests.yml).
	reporter: [["list"], ["html"]],
});
