import { describe, expect, it } from "vitest";
import {
	formatAccelerator,
	type KeyPress,
	matchesAccelerator,
} from "../../src/shared/accelerator.ts";

function press(key: string, modifiers: Partial<KeyPress> = {}): KeyPress {
	return {
		key,
		control: false,
		meta: false,
		shift: false,
		alt: false,
		...modifiers,
	};
}

describe("matchesAccelerator", () => {
	it("reads CmdOrCtrl as Ctrl on Windows and Linux, Cmd on macOS", () => {
		const ctrl0 = press("0", { control: true });
		const cmd0 = press("0", { meta: true });
		expect(matchesAccelerator("CmdOrCtrl+0", ctrl0, "linux")).toBe(true);
		expect(matchesAccelerator("CmdOrCtrl+0", cmd0, "linux")).toBe(false);
		expect(matchesAccelerator("CmdOrCtrl+0", cmd0, "darwin")).toBe(true);
		expect(matchesAccelerator("CmdOrCtrl+0", ctrl0, "darwin")).toBe(false);
	});

	it("needs exactly the accelerator's modifiers", () => {
		expect(
			matchesAccelerator("Ctrl+Y", press("y", { control: true }), "win32"),
		).toBe(true);
		expect(
			matchesAccelerator(
				"Ctrl+Y",
				press("Y", { control: true, shift: true }),
				"win32",
			),
		).toBe(false);
		expect(matchesAccelerator("Ctrl+Y", press("y"), "win32")).toBe(false);
	});

	it("ignores the key's case", () => {
		expect(
			matchesAccelerator(
				"Shift+Cmd+Z",
				press("Z", { meta: true, shift: true }),
				"darwin",
			),
		).toBe(true);
	});
});

describe("formatAccelerator", () => {
	it("writes CmdOrCtrl as Ctrl", () => {
		expect(formatAccelerator("CmdOrCtrl+S")).toBe("Ctrl+S");
		expect(formatAccelerator("Ctrl+Q")).toBe("Ctrl+Q");
	});
});
