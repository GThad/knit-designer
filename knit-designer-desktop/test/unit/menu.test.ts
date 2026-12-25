import { describe, expect, it } from "vitest";
import {
	buildMenu,
	type MenuItemModel,
	menuItems,
} from "../../src/shared/menu.ts";

const options = { workspace: "example", developer: false } as const;

const titles = (menu: readonly MenuItemModel[]) =>
	menu.flatMap((entry) => {
		if (entry.kind === "submenu") {
			return [entry.label];
		}
		return [];
	});

const labelsIn = (menu: readonly MenuItemModel[], title: string) => {
	const found = menu.find(
		(entry) => entry.kind === "submenu" && entry.label === title,
	);
	if (found?.kind !== "submenu") {
		return [];
	}
	return menuItems(found.items).map((item) => item.label);
};

describe("buildMenu", () => {
	it("puts About, Settings and Quit in the app menu on macOS", () => {
		const menu = buildMenu({ ...options, platform: "darwin" });
		expect(titles(menu)).toEqual([
			"Knit Designer",
			"File",
			"Edit",
			"View",
			"Window",
			"Help",
		]);
		expect(labelsIn(menu, "Knit Designer")).toEqual(
			expect.arrayContaining([
				"About Knit Designer",
				"Settings…",
				"Quit Knit Designer",
			]),
		);
		expect(labelsIn(menu, "File")).not.toContain("Quit");
	});

	it.each(["win32", "linux"])(
		"puts About in Help, Settings in Edit and Quit in File on %s",
		(platform) => {
			const menu = buildMenu({ ...options, platform });
			expect(titles(menu)).toEqual(["File", "Edit", "View", "Window", "Help"]);
			expect(labelsIn(menu, "File")).toContain("Quit");
			expect(labelsIn(menu, "Edit")).toContain("Settings…");
			expect(labelsIn(menu, "Help")).toContain("About Knit Designer");
		},
	);

	it.each(["darwin", "linux"])(
		"gives every item its own id on %s",
		(platform) => {
			const ids = menuItems(
				buildMenu({ ...options, platform, developer: true }),
			).map((item) => item.id);
			expect(new Set(ids).size).toBe(ids.length);
		},
	);

	it.each(["darwin", "linux"])(
		"gives no two items one accelerator on %s",
		(platform) => {
			const accelerators = menuItems(
				buildMenu({ ...options, platform }),
			).flatMap((item) => item.accelerator ?? []);
			expect(new Set(accelerators).size).toBe(accelerators.length);
		},
	);

	it("checks the current workspace", () => {
		const items = menuItems(buildMenu({ ...options, platform: "linux" }));
		expect(items.find((item) => item.label === "Example")).toMatchObject({
			checked: true,
			action: {
				kind: "command",
				command: { kind: "select-workspace", workspace: "example" },
			},
		});
	});

	it("disables what isn't built yet", () => {
		const items = menuItems(buildMenu({ ...options, platform: "linux" }));
		const disabled = items
			.filter((item) => !item.enabled)
			.map((item) => item.label);
		expect(disabled).toEqual(
			expect.arrayContaining(["New Project…", "Save", "Undo", "Settings…"]),
		);
		for (const item of items) {
			expect(item.enabled).toBe(item.action.kind !== "none");
		}
	});

	it("adds developer tools only for developers", () => {
		const labels = (developer: boolean) =>
			menuItems(buildMenu({ ...options, platform: "linux", developer })).map(
				(item) => item.label,
			);
		expect(labels(true)).toContain("Toggle Developer Tools");
		expect(labels(false)).not.toContain("Toggle Developer Tools");
	});
});
