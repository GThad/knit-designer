import { describe, expect, it } from "vitest";
import { IPC_CHANNELS } from "../../src/shared/ipc.ts";

const NAMESPACED_CHANNEL = /^[a-z]+:[a-z-]+$/u;

describe("IPC_CHANNELS", () => {
	it("uses unique, namespaced channel names", () => {
		const names = Object.values(IPC_CHANNELS);
		expect(new Set(names).size).toBe(names.length);
		for (const name of names) {
			expect(name).toMatch(NAMESPACED_CHANNEL);
		}
	});
});
