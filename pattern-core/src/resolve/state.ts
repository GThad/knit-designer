import type { Side } from "../model/schema/types.ts";
import type { LoopState, NeedleItem, Strand } from "./model/state.ts";

// Helpers for reading the simulation's state.

const OPPOSITE: Readonly<Record<Side, Side>> = { rs: "ws", ws: "rs" };

export const isLoop = (item: NeedleItem | undefined): item is LoopState =>
	item !== undefined && item.kind !== "marker" && item.kind !== "strand";

/** Whether an item counts as a loop to work: a loop, or a lifted strand. */
export const isWorkable = (
	item: NeedleItem | undefined,
): item is LoopState | Strand => item !== undefined && item.kind !== "marker";

/** How many loops (and strands) a needle holds. */
export const countLoops = (items: readonly NeedleItem[]): number =>
	items.reduce((total, item) => total + Number(isWorkable(item)), 0);

export const opposite = (side: Side): Side => OPPOSITE[side];

/** The edge a row starts at: right-side rows are worked from right to left. */
export const START_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "right",
	ws: "left",
};

/** The edge a row ends at. */
export const END_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "left",
	ws: "right",
};
