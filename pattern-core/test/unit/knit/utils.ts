import type {
	Connection,
	ExpandedPattern,
	ExpandedRow,
	Fabric,
	Knitted,
	Stitch,
	TraceEvent,
} from "../../../src/index.ts";
import { EXPANDED_EXAMPLES } from "../data/expanded.ts";

// What knit's tests share: the example files to try first, and ways of
// reading parts of what knit makes. None of them works anything out the way
// knit does.

/** The example files, for properties to try first. */
const EXAMPLES = EXPANDED_EXAMPLES.map((pattern): [ExpandedPattern] => [
	pattern,
]);

/** Properties that try the example files try 50 generated patterns too. */
export const WITH_EXAMPLES = {
	examples: EXAMPLES,
	numRuns: 50 + EXAMPLES.length,
};

/** The other face a loop can show. */
export const OTHER_FACE = { knit: "purl", purl: "knit" } as const;

/** The other way a strand can be mounted. */
export const OTHER_MOUNT = { left: "right", right: "left" } as const;

/** The other side of the work the yarn can be held on. */
export const OTHER_HELD = { front: "back", back: "front" } as const;

/** The pulled-through connection of a loop. */
export type PulledThrough = Extract<Connection, { kind: "pulled-through" }>;

/**
 * The connections of one kind, in the order made.
 *
 * @param fabric - The fabric.
 * @param kind - The kind.
 * @returns Its connections of that kind.
 */
export function connectionsOf<Kind extends Connection["kind"]>(
	fabric: Fabric,
	kind: Kind,
): readonly Extract<Connection, { kind: Kind }>[] {
	return fabric.connections.filter(
		(connection): connection is Extract<Connection, { kind: Kind }> =>
			connection.kind === kind,
	);
}

/**
 * The ids of the loops a connection's loop was pulled through, front to
 * back: `-1` for what isn't a loop.
 *
 * @param connection - The connection.
 * @returns The loops' ids.
 */
export function loopIds(connection: PulledThrough): readonly number[] {
	return connection.through.map((each) => {
		if (each.kind === "loop") {
			return each.loop;
		}
		return -1;
	});
}

/**
 * Each loop pulled through another, with the loop it was pulled through.
 *
 * @param fabric - The fabric.
 * @returns The pairs, as `[loop, through]`.
 */
export function loopsThrough(
	fabric: Fabric,
): readonly (readonly [number, number])[] {
	return connectionsOf(fabric, "pulled-through").flatMap((connection) =>
		loopIds(connection)
			.filter((through) => through !== -1)
			.map((through) => [connection.loop, through] as const),
	);
}

/**
 * Every row of a pattern, in the order worked.
 *
 * @param pattern - The pattern.
 * @returns Its rows, piece by piece and segment by segment.
 */
export function rowsOf(pattern: ExpandedPattern): readonly ExpandedRow[] {
	return pattern.pieces.flatMap((piece) =>
		piece.segments.flatMap((segment) => segment.rows),
	);
}

/**
 * The loops the stitch events among some events made.
 *
 * @param events - The events.
 * @returns The loops, in order.
 */
export function madeBy(events: readonly TraceEvent[]): readonly number[] {
	return events.flatMap((event) => {
		if (event.kind === "stitch") {
			return event.made;
		}
		return [];
	});
}

/**
 * The stitch that slipped a loop in a row: the stitch event its slip comes
 * just before.
 *
 * @param knitted - What knit made.
 * @param row - The row's index.
 * @param loop - The loop's id.
 * @returns The stitch, or `undefined` when the row didn't slip the loop.
 */
export function slippedBy(
	{ trace }: Knitted,
	row: number,
	loop: number,
): Stitch | undefined {
	const events = trace.rows[row]?.events ?? [];
	const at = events.findIndex(
		(event) => event.kind === "slip" && event.loop === loop,
	);
	const next = events[at + 1];
	if (at === -1 || next?.kind !== "stitch") {
		return undefined;
	}
	return next.stitch;
}
