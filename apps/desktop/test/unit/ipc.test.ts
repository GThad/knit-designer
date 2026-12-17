import { describe, expect, it } from "vitest";
import { ipcChannels } from "../../src/shared/ipc.ts";

const namespacedChannel = /^[a-z]+:[a-z-]+$/u;

describe("ipcChannels", () => {
	it("uses unique, namespaced channel names", () => {
		const names = Object.values(ipcChannels);
		expect(new Set(names).size).toBe(names.length);
		for (const name of names) {
			expect(name).toMatch(namespacedChannel);
		}
	});
});
