import { describe, expect, it } from "vitest";
import {
	buildMenu,
	type MenuItemModel,
	menuItems,
} from "../../src/shared/menu.ts";

const OPTIONS = { workspace: "example", developer: false } as const;

/** The titles of a menu bar's menus. */
function titles(menu: readonly MenuItemModel[]): string[] {
	return menu.flatMap((entry) => {
		if (entry.kind === "submenu") {
			return [entry.label];
		}
		return [];
	});
}

/** The labels of the items in one of a menu bar's menus, submenus' included. */
function labelsIn(menu: readonly MenuItemModel[], title: string): string[] {
	const found = menu.find(
		(entry) => entry.kind === "submenu" && entry.label === title,
	);
	if (found?.kind !== "submenu") {
		return [];
	}
	return menuItems(found.items).map((item) => item.label);
}

/** The values that appear more than once in a list. */
function repeated(values: readonly string[]): string[] {
	return values.filter((value, index) => values.indexOf(value) !== index);
}

describe("buildMenu", () => {
	describe("on macOS", () => {
		it("has the app menu first", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "darwin" });

			expect(titles(menu)).toEqual([
				"Knit Designer",
				"File",
				"Edit",
				"View",
				"Window",
				"Help",
			]);
		});

		it("puts About, Settings and Quit in the app menu", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "darwin" });

			expect(labelsIn(menu, "Knit Designer")).toEqual([
				"About Knit Designer",
				"Settings…",
				"Services",
				"Hide Knit Designer",
				"Hide Others",
				"Show All",
				"Quit Knit Designer",
			]);
		});

		it("leaves Quit out of File", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "darwin" });

			expect(labelsIn(menu, "File")).toEqual([
				"New Project…",
				"Open Project…",
				"Import…",
				"Export…",
				"Save",
				"Close",
			]);
		});
	});

	describe.each(["win32", "linux"])("on %s", (platform) => {
		it("has no app menu", () => {
			const menu = buildMenu({ ...OPTIONS, platform });

			expect(titles(menu)).toEqual(["File", "Edit", "View", "Window", "Help"]);
		});

		it.each([
			[
				"Quit in File",
				"File",
				[
					"New Project…",
					"Open Project…",
					"Import…",
					"Export…",
					"Save",
					"Close",
					"Quit",
				],
			],
			[
				"Settings in Edit",
				"Edit",
				["Undo", "Redo", "Cut", "Copy", "Paste", "Select All", "Settings…"],
			],
			[
				"About in Help",
				"Help",
				["Knit Designer Manual", "Diagnostics", "About Knit Designer"],
			],
		])("puts %s", (_, title, labels) => {
			const menu = buildMenu({ ...OPTIONS, platform });

			expect(labelsIn(menu, title)).toEqual(labels);
		});
	});

	describe.each(["darwin", "linux"])("for a developer on %s", (platform) => {
		it("gives every item its own id", () => {
			const menu = buildMenu({ ...OPTIONS, platform, developer: true });

			expect(repeated(menuItems(menu).map((item) => item.id))).toEqual([]);
		});

		it("gives no two items one accelerator", () => {
			const menu = buildMenu({ ...OPTIONS, platform, developer: true });

			expect(
				repeated(menuItems(menu).flatMap((item) => item.accelerator ?? [])),
			).toEqual([]);
		});
	});

	describe("with the Example workspace showing", () => {
		it("checks Example in Window", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "linux" });

			expect(menuItems(menu).find((item) => item.label === "Example")).toEqual({
				kind: "item",
				id: "command:workspace-example",
				label: "Example",
				checked: true,
				enabled: true,
				action: {
					kind: "command",
					command: { kind: "select-workspace", workspace: "example" },
				},
			});
		});
	});

	describe("before most features are built", () => {
		const unbuilt = [
			"New Project…",
			"Open Project…",
			"Import…",
			"Export…",
			"Save",
			"Undo",
			"Redo",
			"Settings…",
			"Knit Designer Manual",
			"Diagnostics",
		];

		it("disables what isn't built yet", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "linux" });

			expect(
				menuItems(menu)
					.filter((item) => !item.enabled)
					.map((item) => item.label),
			).toEqual(unbuilt);
		});

		it("gives only what isn't built yet no action", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "linux" });

			expect(
				menuItems(menu)
					.filter((item) => item.action.kind === "none")
					.map((item) => item.label),
			).toEqual(unbuilt);
		});
	});

	describe.each([
		[
			"for a developer",
			true,
			["Zoom to Fit", "Actual Size", "Toggle Developer Tools"],
		],
		["for anyone else", false, ["Zoom to Fit", "Actual Size"]],
	])("%s", (_, developer, labels) => {
		it("shows developer tools in View only to developers", () => {
			const menu = buildMenu({ ...OPTIONS, platform: "linux", developer });

			expect(labelsIn(menu, "View")).toEqual(labels);
		});
	});

	describe.each([
		["macOS", "darwin", "Alt+Cmd+I"],
		// biome-ignore lint/security/noSecrets: an accelerator, not a secret.
		["Windows", "win32", "Ctrl+Shift+I"],
		// biome-ignore lint/security/noSecrets: an accelerator, not a secret.
		["Linux", "linux", "Ctrl+Shift+I"],
	])("for a developer on %s", (_, platform, accelerator) => {
		it(`toggles developer tools with ${accelerator}`, () => {
			const menu = buildMenu({ ...OPTIONS, platform, developer: true });

			expect(
				menuItems(menu).find((item) => item.label === "Toggle Developer Tools")
					?.accelerator,
			).toBe(accelerator);
		});
	});
});
