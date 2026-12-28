import type { Side } from "../model/schema/types.ts";
import type { LoopState, NeedleItem, Strand } from "./model/state.ts";

// Helpers for reading the simulation's state.

const OPPOSITE: Readonly<Record<Side, Side>> = { rs: "ws", ws: "rs" };

/**
 * Whether a needle item is a loop.
 *
 * @param item - The item, or `undefined` past the needle's end.
 * @returns `true` for a loop, `false` for a marker, a lifted strand or nothing.
 */
export function isLoop(item: NeedleItem | undefined): item is LoopState {
	return item !== undefined && item.kind !== "marker" && item.kind !== "strand";
}

/**
 * Whether a needle item counts as a loop to work: a loop, or a lifted strand.
 *
 * @param item - The item, or `undefined` past the needle's end.
 * @returns `true` for a loop or a lifted strand.
 */
export function isWorkable(
	item: NeedleItem | undefined,
): item is LoopState | Strand {
	return item !== undefined && item.kind !== "marker";
}

/**
 * Counts the loops on a needle, lifted strands included.
 *
 * @param items - The needle's items.
 * @returns How many of them are loops or lifted strands.
 */
export function countLoops(items: readonly NeedleItem[]): number {
	return items.reduce((total, item) => total + Number(isWorkable(item)), 0);
}

/**
 * The other side of the fabric.
 *
 * @param side - A side.
 * @returns The opposite side.
 */
export function opposite(side: Side): Side {
	return OPPOSITE[side];
}

/** The edge a row on each side starts at: right-side rows are worked from right to left. */
export const START_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "right",
	ws: "left",
};

/** The edge a row on each side ends at. */
export const END_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "left",
	ws: "right",
};
