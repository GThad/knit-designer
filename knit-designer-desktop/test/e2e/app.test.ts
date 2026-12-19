import { join } from "node:path";
import { _electron as electron, expect, test as it } from "@playwright/test";

const appVersionPattern = /^App version \d/u;
const appDir = join(import.meta.dirname, "../..");

// Tests tagged @smoke make up the smoke suite (`pnpm test:smoke`), which runs on
// every pull request: tag only fast checks that the app's core paths work.
it("opens a window showing the pattern format version", {
	tag: "@smoke",
}, async () => {
	const app = await electron.launch({ args: [appDir] });
	try {
		const window = await app.firstWindow();
		await expect(window.getByText("Pattern format version 11")).toBeVisible();
		await expect(window.getByText(appVersionPattern)).toBeVisible();
	} finally {
		await app.close();
	}
});
