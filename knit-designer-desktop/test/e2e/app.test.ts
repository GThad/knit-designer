import { join } from "node:path";
import process from "node:process";
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	test as it,
	type Page,
} from "@playwright/test";

const appDir = join(import.meta.dirname, "../..");
const percent = /^\d+%$/u;
const actualSize = /^Actual Size/u;

let app: ElectronApplication;
let window: Page;

it.beforeEach(async () => {
	app = await electron.launch({ args: [appDir] });
	window = await app.firstWindow();
});

it.afterEach(async () => {
	await app.close();
});

/**
 * Presses a key through Electron's input path, which shortcuts handled by the
 * main process see. Playwright's own key presses go straight to the page.
 */
const pressShortcut = (keyCode: string) =>
	app.evaluate(({ BrowserWindow }, key) => {
		const [first] = BrowserWindow.getAllWindows();
		const modifiers: ["control"] = ["control"];
		first?.webContents.sendInputEvent({
			type: "keyDown",
			keyCode: key,
			modifiers,
		});
		first?.webContents.sendInputEvent({
			type: "keyUp",
			keyCode: key,
			modifiers,
		});
	}, keyCode);

// Tests tagged @smoke make up the smoke suite (`pnpm test:smoke`), which runs on
// every pull request: tag only fast checks that the app's core paths work.
it("opens the example pattern, titled by its file", {
	tag: "@smoke",
}, async () => {
	const title = await app.evaluate(
		({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getTitle() ?? "",
	);
	expect(title).toBe("vest.json");
	await expect(window.locator(".file-name")).toHaveText("vest.json");
	await expect(window.getByRole("tab", { name: "Example" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
});

it("shows the chart and the status bar", { tag: "@smoke" }, async () => {
	await expect(
		window.getByRole("img", { name: "Knitting chart" }),
	).toBeVisible();
	await expect(window.getByLabel("Size")).toHaveValue("s");
	await expect(window.locator(".status-bar")).toContainText("Read-only");
	await expect(window.locator(".status-zoom")).toHaveText(percent);
});

it("carries out view commands from the menu and their shortcuts", async () => {
	// biome-ignore lint/suspicious/noSkippedTests: macOS has no menu in the page, and its shortcuts use Cmd.
	it.skip(process.platform === "darwin", "macOS uses the native menu bar");
	const zoom = window.locator(".status-zoom");
	await expect(zoom).toHaveText(percent);
	const fitted = await zoom.innerText();

	await window.getByRole("menuitem", { name: "View", exact: true }).click();
	await window.getByRole("menuitem", { name: actualSize }).click();
	await expect(zoom).toHaveText("100%");

	await pressShortcut("0");
	await expect(zoom).toHaveText(fitted);
});
