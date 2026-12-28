import { join } from "node:path";
import { _electron as electron, expect, test as it } from "@playwright/test";

const APP_VERSION_PATTERN = /^App version \d/u;
const APP_DIR = join(import.meta.dirname, "../..");

// Tests tagged @smoke make up the smoke suite (`pnpm test:smoke`), which runs on
// every pull request: tag only fast checks that the app's core paths work.
it("opens a window showing the pattern format version", {
	tag: "@smoke",
}, async () => {
	const app = await electron.launch({ args: [APP_DIR] });
	try {
		const window = await app.firstWindow();
		await expect(window.getByText("Pattern format version 1")).toBeVisible();
		await expect(window.getByText(APP_VERSION_PATTERN)).toBeVisible();
	} finally {
		await app.close();
	}
});
