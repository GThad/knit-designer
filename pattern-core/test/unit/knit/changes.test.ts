import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type Connection,
	type Knitted,
	knit,
	type Stitch,
	type TracedRow,
} from "../../../src/index.ts";
import { EXPANDED_PATTERNS } from "../data/arbitraries/expanded.ts";
import {
	OTHER_SIDE,
	withSidesFlipped,
	withStitchesSwapped,
} from "../data/expanded.ts";
import {
	connectionsOf,
	loopIds,
	OTHER_FACE,
	OTHER_HELD,
	OTHER_MOUNT,
	type PulledThrough,
	slippedBy,
	WITH_EXAMPLES,
} from "./utils.ts";

// How what knit makes changes when the pattern changes in a known way:
// worked from the other side, or with one stitch for its mirror image. Each
// change is checked against what knit makes of the pattern unchanged, so
// nothing is worked out the way knit works it. A few facts of hand knitting,
// seen from the right side, pin down what the changes carry to every case.

/**
 * How long a property that knits each pattern twice may take: knitting the
 * example files twice and comparing the results takes about 2 s, and 6 to
 * 8 s with coverage, past the default 5 s timeout.
 */
const KNITS_TWICE = 30_000;

type Swaps = readonly (readonly [Stitch, Stitch])[];

/** What knit made, with the stitches of its loops and stitch events swapped, and nothing else. */
function renamed({ fabric, trace }: Knitted, swaps: Swaps): Knitted {
	const swapped = new Map<Stitch, Stitch>(
		swaps.flatMap(([a, b]) => [
			[a, b],
			[b, a],
		]),
	);
	function rename(stitch: Stitch): Stitch {
		return swapped.get(stitch) ?? stitch;
	}
	function renameEvents(row: TracedRow): TracedRow {
		return {
			...row,
			events: row.events.map((event) => {
				if (event.kind !== "stitch") {
					return event;
				}
				return { ...event, stitch: rename(event.stitch) };
			}),
		};
	}
	return {
		fabric: {
			...fabric,
			loops: fabric.loops.map((loop) => ({
				...loop,
				stitch: rename(loop.stitch),
			})),
		},
		trace: { rows: trace.rows.map(renameEvents) },
	};
}

/** What knit made, with the connections in it changed by `change`. */
function withConnections(
	knitted: Knitted,
	change: (connection: Connection) => Connection,
): Knitted {
	const { fabric } = knitted;
	return {
		...knitted,
		fabric: { ...fabric, connections: fabric.connections.map(change) },
	};
}

/** What knit made, with the pulled-through connection of each loop made by one of `stitches` changed by `change`. */
function withPulledThrough(
	knitted: Knitted,
	stitches: readonly Stitch[],
	change: (connection: PulledThrough) => Connection,
): Knitted {
	return withConnections(knitted, (connection) => {
		const stitch = knitted.fabric.loops[connection.loop]?.stitch ?? "k";
		if (connection.kind !== "pulled-through" || !stitches.includes(stitch)) {
			return connection;
		}
		return change(connection);
	});
}

/** What knit made, with each slip by one of `stitches` holding the yarn on the other side, and so leaving its strand on the other side. */
function withSlipsHeldOtherwise(
	knitted: Knitted,
	stitches: readonly Stitch[],
): Knitted {
	function swapped(row: number, loop: number): boolean {
		return stitches.includes(slippedBy(knitted, row, loop) ?? "k");
	}
	const changed = withConnections(knitted, (connection) => {
		if (
			connection.kind !== "slipped" ||
			!swapped(connection.row, connection.loop)
		) {
			return connection;
		}
		return { ...connection, side: OTHER_SIDE[connection.side] };
	});
	return {
		...changed,
		trace: {
			rows: knitted.trace.rows.map((row, index) => ({
				...row,
				events: row.events.map((event) => {
					if (event.kind !== "slip" || !swapped(index, event.loop)) {
						return event;
					}
					return { ...event, held: OTHER_HELD[event.held] };
				}),
			})),
		},
	};
}

/** What knit made, seen from the other side: each loop's face and the order of what it's pulled through, each strand's side, and each needle's order. */
function seenFromTheOtherSide({ fabric, trace }: Knitted): Knitted {
	const flipped = withConnections({ fabric, trace }, (connection) => {
		if (connection.kind === "pulled-through") {
			return {
				...connection,
				face: OTHER_FACE[connection.face],
				through: connection.through.toReversed(),
			};
		}
		if (connection.kind === "slipped") {
			return { ...connection, side: OTHER_SIDE[connection.side] };
		}
		return connection;
	});
	return {
		fabric: {
			...flipped.fabric,
			pieces: fabric.pieces.map((piece) => ({
				...piece,
				firstRow: OTHER_SIDE[piece.firstRow],
			})),
			rows: fabric.rows.map((row) => ({
				...row,
				side: OTHER_SIDE[row.side],
				rightSideOrder: row.rightSideOrder.toReversed(),
			})),
		},
		trace: {
			rows: trace.rows.map((row) => ({
				...row,
				needle: row.needle.toReversed(),
				markers: row.markers.map((at) => row.needle.length - at).toReversed(),
			})),
		},
	};
}

describe("knit", () => {
	describe("a pattern whose every row can be worked, from the right side", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"shows a knit for each loop a k makes, and lays the loop each k2tog takes second in front",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const onRightSide = connectionsOf(fabric, "pulled-through").filter(
					({ loop }) =>
						fabric.rows[fabric.loops[loop]?.row ?? -1]?.side === "rs",
				);
				function stitchOf({ loop }: PulledThrough): Stitch | undefined {
					return fabric.loops[loop]?.stitch;
				}
				function takenFirstInFront(connection: PulledThrough): boolean {
					const row = fabric.loops[connection.loop]?.row ?? -1;
					const taken = trace.rows[row]?.consumed ?? [];
					const [front = -1, back = -1] = loopIds(connection);
					return taken.indexOf(front) < taken.indexOf(back);
				}

				expect({
					k: onRightSide.filter(
						(each) => stitchOf(each) === "k" && each.face !== "knit",
					),
					k2tog: onRightSide.filter(
						(each) => stitchOf(each) === "k2tog" && takenFirstInFront(each),
					),
				}).toEqual({ k: [], k2tog: [] });
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"mounts an m1l's strand with its right leg in front, and leaves a sl1p-wyif's strand on the right side",
			(pattern) => {
				const knitted = knit(pattern);

				const { fabric } = knitted;

				expect({
					m1l: connectionsOf(fabric, "pulled-through")
						.filter(({ loop }) => fabric.loops[loop]?.stitch === "m1l")
						.flatMap(({ through }) => through)
						.filter((each) => each.kind !== "strand" || each.mount !== "right"),
					wyif: connectionsOf(fabric, "slipped").filter(
						({ loop, row, side }) =>
							fabric.rows[row]?.side === "rs" &&
							slippedBy(knitted, row, loop) === "sl1p-wyif" &&
							side !== "rs",
					),
				}).toEqual({ m1l: [], wyif: [] });
			},
		);
	});

	describe("a pattern whose every row is worked from the other side", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"knits the same loops, seen from the other side: each showing the other face, pulled through what it was in the other order, each strand on the other side and each needle the other way",
			(pattern) => {
				const knitted = knit(pattern);

				const flipped = knit(withSidesFlipped(pattern));

				expect(flipped).toEqual(seenFromTheOtherSide(knitted));
			},
			KNITS_TWICE,
		);
	});

	describe.each<{
		readonly swaps: Swaps;
		readonly changes: string;
		readonly change: (knitted: Knitted, stitches: readonly Stitch[]) => Knitted;
	}>([
		{
			swaps: [
				["k", "p"],
				["bo-kwise", "bo-pwise"],
			],
			changes: "shows the other face for each loop they make",
			change: (knitted, stitches) =>
				withPulledThrough(knitted, stitches, (connection) => ({
					...connection,
					face: OTHER_FACE[connection.face],
				})),
		},
		{
			swaps: [["k2tog", "ssk"]],
			changes: "lays the other of the two loops in front",
			change: (knitted, stitches) =>
				withPulledThrough(knitted, stitches, (connection) => ({
					...connection,
					through: connection.through.toReversed(),
				})),
		},
		{
			swaps: [["m1l", "m1r"]],
			changes: "mounts each strand the other way",
			change: (knitted, stitches) =>
				withPulledThrough(knitted, stitches, (connection) => ({
					...connection,
					through: connection.through.map((each) => {
						if (each.kind !== "strand") {
							return each;
						}
						return { ...each, mount: OTHER_MOUNT[each.mount] };
					}),
				})),
		},
		{
			swaps: [["sl1p-wyif", "sl1p-wyib"]],
			changes:
				"holds the yarn on the other side, leaving each strand on the other side",
			change: withSlipsHeldOtherwise,
		},
	])("a pattern with $swaps swapped", ({ swaps, changes, change }) => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			`knits the same fabric, but ${changes}`,
			(pattern) => {
				const knitted = knit(pattern);

				const swapped = knit(withStitchesSwapped(pattern, swaps));

				expect(swapped).toEqual(change(renamed(knitted, swaps), swaps.flat()));
			},
			KNITS_TWICE,
		);
	});
});
