import { describe, expect, it } from "vitest";
import {
	formatAccelerator,
	matchesAccelerator,
} from "../../src/shared/accelerator.ts";

const NO_MODIFIERS = {
	control: false,
	meta: false,
	shift: false,
	alt: false,
} as const;

describe("matchesAccelerator", () => {
	describe("CmdOrCtrl", () => {
		it.each([
			["linux", "Ctrl", { ...NO_MODIFIERS, key: "0", control: true }, true],
			["linux", "Cmd", { ...NO_MODIFIERS, key: "0", meta: true }, false],
			["darwin", "Cmd", { ...NO_MODIFIERS, key: "0", meta: true }, true],
			["darwin", "Ctrl", { ...NO_MODIFIERS, key: "0", control: true }, false],
		])("on %s, matched by %s+0: %s", (platform, _, press, matches) => {
			const matched = matchesAccelerator("CmdOrCtrl+0", press, platform);

			expect(matched).toBe(matches);
		});
	});

	describe("Ctrl+Y", () => {
		it.each([
			["Ctrl and Y", { ...NO_MODIFIERS, key: "y", control: true }, true],
			[
				"Ctrl, Shift and Y",
				{ ...NO_MODIFIERS, key: "Y", control: true, shift: true },
				false,
			],
			["Y alone", { ...NO_MODIFIERS, key: "y" }, false],
		])(
			"is matched by exactly its modifiers: %s gives %s",
			(_, press, matches) => {
				const matched = matchesAccelerator("Ctrl+Y", press, "win32");

				expect(matched).toBe(matches);
			},
		);
	});

	describe("a press of the key in the other case", () => {
		it("matches", () => {
			const press = { ...NO_MODIFIERS, key: "Z", meta: true, shift: true };

			const matched = matchesAccelerator("Shift+Cmd+Z", press, "darwin");

			expect(matched).toBe(true);
		});
	});
});

describe("formatAccelerator", () => {
	describe("an accelerator with CmdOrCtrl", () => {
		it("writes it as Ctrl", () => {
			const formatted = formatAccelerator("CmdOrCtrl+S");

			expect(formatted).toBe("Ctrl+S");
		});
	});

	describe("an accelerator without CmdOrCtrl", () => {
		it("leaves it as it is", () => {
			const formatted = formatAccelerator("Ctrl+Q");

			expect(formatted).toBe("Ctrl+Q");
		});
	});
});
