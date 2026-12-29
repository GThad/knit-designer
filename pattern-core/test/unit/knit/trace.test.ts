import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type ExpandedPattern,
	type Knitted,
	knit,
	type Side,
	type Stitch,
} from "../../../src/index.ts";
import { EXPANDED_PATTERNS } from "../data/arbitraries/expanded.ts";
import {
	type Count,
	loopCount,
	workOperation,
} from "../data/arbitraries/knitting.ts";
import { EXPANDED_EXAMPLES } from "../data/expanded.ts";
import {
	type RowWorked,
	rowsWorked,
	type StitchWorked,
	stitchesWorked,
} from "../data/worked.ts";

/** The example files, for properties to try first. */
const EXAMPLES = EXPANDED_EXAMPLES.map((pattern): [ExpandedPattern] => [
	pattern,
]);

/** Properties that try the example files try 50 generated patterns too. */
const WITH_EXAMPLES = { examples: EXAMPLES, numRuns: 50 + EXAMPLES.length };

/** Where each stitch that slips a loop holds the yarn across it, as the knitter sees it: `null` when it leaves no strand. */
const HELD: { readonly [S in Stitch]: "front" | "back" | null } = {
	k: null,
	p: null,
	k2tog: null,
	// Slipped knitwise, with no strand left across them: they are knit at once.
	ssk: null,
	m1l: null,
	m1r: null,
	"sl1p-wyib": "back",
	"sl1p-wyif": "front",
	"double-stitch": "front",
	"slip-knot": null,
	"long-tail-cast-on": null,
	"pick-up-and-knit": null,
	"bo-kwise": null,
	"bo-pwise": null,
	"fasten-off": null,
};

/** Which way loop ids run along the needle, left to right, by the side the row was worked from. */
const ORDER: { readonly [S in Side]: number } = { rs: -1, ws: 1 };

/** The row each loop was taken off the needles in, by id: pulled through, passed over or fastened off. */
function closedIn({ fabric }: Knitted): ReadonlyMap<number, number> {
	return new Map(
		fabric.connections.flatMap((connection): (readonly [number, number])[] => {
			const row = fabric.loops[connection.loop]?.row ?? -1;
			if (connection.kind === "pulled-through") {
				return connection.through.flatMap((through) => {
					if (through.kind === "loop") {
						return [[through.loop, row] as const];
					}
					return [];
				});
			}
			if (connection.kind === "passed-over") {
				return [[connection.loop, fabric.loops[connection.over]?.row ?? -1]];
			}
			if (connection.kind === "fastened") {
				return [[connection.loop, connection.row]];
			}
			return [];
		}),
	);
}

/** A row's events, as its operations say, without the loops its slips slip. */
function eventsIn(row: RowWorked, stitches: readonly StitchWorked[]) {
	return row.row.operations.flatMap((entry, operation) => {
		const worked = stitches.filter((stitch) => stitch.operation === operation);
		const traced = worked.flatMap(stitchEvents);
		if ("pickUp" in entry) {
			const loops = worked.flatMap((stitch) => stitch.loops);
			return [
				...traced,
				{ kind: "pick-up", operation, stretch: entry.pickUp, loops },
			];
		}
		if ("catch" in entry) {
			const at = stitches
				.filter((stitch) => stitch.operation < operation)
				.flatMap((stitch) => stitch.loops).length;
			return [{ kind: "catch", operation, yarn: entry.catch, at }];
		}
		return traced;
	});
}

/** A stitch's events: the stitch, after the slip that holds the yarn across its loop, if it has one. */
function stitchEvents({
	operation,
	stitch,
	loops,
}: StitchWorked): readonly object[] {
	const held = HELD[stitch.stitch];
	const event = { kind: "stitch", operation, ...stitch, made: loops };
	if (held === null) {
		return [event];
	}
	return [{ kind: "slip", operation, yarn: stitch.yarn, held }, event];
}

/** How many loops a hold op moves, in all, in a row. */
function heldIn(row: RowWorked): number {
	let held = 0;
	for (const entry of row.row.operations) {
		if ("hold" in entry) {
			held += entry.stitches;
		}
	}
	return held;
}

/**
 * A knitter's count of the needles after each row, in turn: what they count
 * on the needle the row is worked onto, and where the markers are among its
 * loops. Holders are kept from piece to piece, and each piece starts on bare
 * needles.
 */
function knitterCount(): (row: RowWorked) => object {
	let count: Count = { left: [], right: [], holders: new Map() };
	let piece = 0;
	return (row) => {
		if (row.piece !== piece) {
			({ piece } = row);
			count = { left: [], right: [], holders: count.holders };
		}
		for (const entry of row.row.operations) {
			const after = workOperation(count, entry);
			if (after === undefined) {
				throw new Error("Test data a knitter can't work");
			}
			count = after;
		}
		// The right needle is counted tip first, so a right-side row's left
		// end is first, and a wrong-side row's right end.
		let needle = count.right;
		if (row.row.side === "ws") {
			needle = needle.toReversed();
		}
		const markers = needle.flatMap((item, at) => {
			if (item === "loop") {
				return [];
			}
			return [loopCount(needle.slice(0, at))];
		});
		count = { ...count, left: count.right, right: count.left };
		return { needle: loopCount(needle), markers, held: heldIn(row) };
	};
}

/**
 * The loops each row resumes from holders, in the order a knitter works
 * them: the order held, when resumed on the side they were last held from,
 * and reversed on the other side. Each holder's loops are read from the
 * trace, as many from each row as its holds move.
 */
function resumedIn(
	pattern: ExpandedPattern,
	{ trace }: Knitted,
): readonly (readonly number[])[] {
	const holders = new Map<string, { loops: readonly number[]; side: Side }>();
	return rowsWorked(pattern).map(({ row, index }) => {
		const held = [...(trace.rows[index]?.held ?? [])];
		return row.operations.flatMap((entry) => {
			if ("hold" in entry) {
				const loops = held.splice(0, entry.stitches);
				const before = holders.get(entry.hold.slug)?.loops ?? [];
				holders.set(entry.hold.slug, {
					loops: [...before, ...loops],
					side: row.side,
				});
				return [];
			}
			if (!("resume" in entry)) {
				return [];
			}
			const holder = holders.get(entry.resume);
			holders.delete(entry.resume);
			if (holder === undefined) {
				return [];
			}
			if (holder.side === row.side) {
				return holder.loops;
			}
			return holder.loops.toReversed();
		});
	});
}

describe("knit", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces each row's stitches, slips, pick-ups and catches at the operation that works each, and the row's place in its segment",
			(pattern) => {
				const byRow = Map.groupBy(
					stitchesWorked(pattern),
					({ row }) => row.index,
				);

				const { trace } = knit(pattern);

				expect(
					trace.rows.map(({ segmentRow, events }) => ({
						segmentRow,
						events: events.map((event) => {
							if (event.kind !== "slip") {
								return event;
							}
							const { loop: _, ...slip } = event;
							return slip;
						}),
					})),
				).toEqual(
					rowsWorked(pattern).map((row) => ({
						segmentRow: row.segmentRow,
						events: eventsIn(row, byRow.get(row.index) ?? []),
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces each slip's loop as the loop its strand is across",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const traced = trace.rows.flatMap((row) =>
					row.events.flatMap((event) => {
						if (event.kind === "slip") {
							return [event.loop];
						}
						return [];
					}),
				);

				expect(traced).toEqual(
					fabric.connections.flatMap((connection) => {
						if (connection.kind === "slipped") {
							return [connection.loop];
						}
						return [];
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"leaves as many loops on the needle after each row as a knitter counts, with ring markers where they count them, and holds as many loops as its holds say",
			(pattern) => {
				const { trace } = knit(pattern);

				const counted = rowsWorked(pattern).map(knitterCount());

				expect(
					trace.rows.map(({ needle, markers, held }) => ({
						needle: needle.length,
						markers,
						held: held.length,
					})),
				).toEqual(counted);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"leaves on the needle after each row every loop the row made and didn't take off, each once, and no loop taken off by then",
			(pattern) => {
				const knitted = knit(pattern);
				const closed = closedIn(knitted);

				const rows = knitted.trace.rows.map(({ needle }, index) => {
					const on = new Set(needle);
					const made = knitted.fabric.rows[index]?.loops ?? [];
					return {
						duplicated: needle.length - on.size,
						missing: made.filter(
							(loop) =>
								(closed.get(loop) ?? Number.POSITIVE_INFINITY) > index &&
								!on.has(loop),
						),
						taken: needle.filter(
							(loop) => (closed.get(loop) ?? Number.POSITIVE_INFINITY) <= index,
						),
					};
				});

				expect(rows).toEqual(
					rows.map(() => ({ duplicated: 0, missing: [], taken: [] })),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lists the needle left to right as seen from the right side: a right-side row's loops right to left, and a wrong-side row's left to right",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const orders = trace.rows.map(({ needle }, index) => {
					const row = fabric.rows[index];
					const made = new Set(row?.loops);
					return {
						side: row?.side,
						loops: needle.filter((loop) => made.has(loop)),
					};
				});

				expect(orders).toEqual(
					orders.map(({ side, loops }) => ({
						side,
						// Made later is further left on a right-side row.
						loops: loops.toSorted((a, b) => ORDER[side ?? "rs"] * (a - b)),
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"works loops resumed from a holder in the order held from the side they were held from, and reversed from the other",
			(pattern) => {
				const knitted = knit(pattern);

				const resumed = resumedIn(pattern, knitted);

				expect(
					knitted.trace.rows.map(({ consumed }, index) => {
						const loops = new Set(resumed[index]);
						return consumed.filter((loop) => loops.has(loop));
					}),
				).toEqual(
					resumed.map((loops, index) => {
						const consumed = new Set(knitted.trace.rows[index]?.consumed);
						return loops.filter((loop) => consumed.has(loop));
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces the loops of earlier rows each row worked or slipped, each once",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const taken = Map.groupBy(
					fabric.connections.flatMap((connection) => {
						if (connection.kind === "slipped") {
							return [{ row: connection.row, loop: connection.loop }];
						}
						if (connection.kind !== "pulled-through") {
							return [];
						}
						const row = fabric.loops[connection.loop]?.row ?? -1;
						return connection.through.flatMap((through) => {
							if (through.kind === "loop") {
								return [{ row, loop: through.loop }];
							}
							return [];
						});
					}),
					({ row }) => row,
				);

				expect(
					trace.rows.map(({ consumed }) => ({
						loops: consumed.toSorted((a, b) => a - b),
						once: new Set(consumed).size === consumed.length,
					})),
				).toEqual(
					trace.rows.map((_, index) => ({
						loops: [
							...new Set(
								(taken.get(index) ?? [])
									.map(({ loop }) => loop)
									.filter((loop) => (fabric.loops[loop]?.row ?? index) < index),
							),
						].toSorted((a, b) => a - b),
						once: true,
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"shows on the right side what a row leaves on the needle or, when it leaves nothing live, the loops it made, left to right",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				expect(fabric.rows.map((row) => row.rightSideOrder)).toEqual(
					fabric.rows.map((row, index) => {
						const needle = trace.rows[index]?.needle ?? [];
						if (needle.length > 0) {
							return needle;
						}
						if (row.side === "rs") {
							return row.loops.toReversed();
						}
						return row.loops;
					}),
				);
			},
		);
	});
});
