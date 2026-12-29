import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type ExpandedOperation,
	type ExpandedPattern,
	type Knitted,
	knit,
	type Side,
	type Stitch,
	type TracedRow,
	type TraceEvent,
} from "../../../src/index.ts";
import { EXPANDED_PATTERNS } from "../data/arbitraries/expanded.ts";
import { OTHER_SIDE } from "../data/expanded.ts";
import { loopIds, madeBy, rowsOf, WITH_EXAMPLES } from "./utils.ts";

// Properties of the trace knit makes: that it points at the pattern's
// operations, agrees with the fabric, and keeps the needles as a knitter
// would. None works the trace out: that would knit the pattern a second
// time.

/** Which way loop ids run along the needle, left to right, by the side the row was worked from: made later, further left on a right-side row. */
const ORDER: { readonly [S in Side]: number } = { rs: -1, ws: 1 };

function byId(a: number, b: number): number {
	return a - b;
}

/** Whether a stitch event is of the stitch an operation works, as a stitch or as each stitch of a pick-up. */
function stitchOf(
	event: Extract<TraceEvent, { kind: "stitch" }>,
	entry: ExpandedOperation,
): boolean {
	let stitch: ExpandedOperation | undefined;
	if ("stitch" in entry) {
		stitch = entry;
	} else if ("pickUp" in entry) {
		stitch = entry.with;
	}
	return (
		stitch !== undefined &&
		"stitch" in stitch &&
		stitch.stitch === event.stitch &&
		stitch.yarn === event.yarn
	);
}

/**
 * Whether an event is one the operation it points at works: a stitch event
 * of its stitch, a slip just before a stitch event of its stitch, a pick-up
 * event listing its stitches' loops, or a catch of its yarn, after the loops
 * made before it.
 */
function worksIt(
	event: TraceEvent,
	at: number,
	row: TracedRow,
	entry: ExpandedOperation | undefined,
): boolean {
	const { events } = row;
	if (entry === undefined) {
		return false;
	}
	switch (event.kind) {
		case "stitch":
			return stitchOf(event, entry);
		case "slip": {
			const next = events[at + 1];
			return (
				next?.kind === "stitch" &&
				next.operation === event.operation &&
				stitchOf(next, entry)
			);
		}
		case "pick-up": {
			const ofOperation = events.filter(
				(each) => each.operation === event.operation,
			);
			return (
				"pickUp" in entry &&
				entry.pickUp === event.stretch &&
				madeBy(ofOperation).join() === event.loops.join()
			);
		}
		case "catch":
			return (
				"catch" in entry &&
				entry.catch === event.yarn &&
				madeBy(events.slice(0, at)).length === event.at
			);
		default:
			return event satisfies never;
	}
}

/** How many stitches an operation works: one for a stitch, each one picked up for a pick-up, and none for anything else. */
function stitchesOf(entry: ExpandedOperation): number {
	if ("stitch" in entry) {
		return 1;
	}
	if ("pickUp" in entry) {
		return entry.stitches;
	}
	return 0;
}

/** How many stitch events point at each of a row's operations. */
function stitchEventsAt(
	row: TracedRow,
	operations: readonly ExpandedOperation[],
): readonly number[] {
	const counts = operations.map(() => 0);
	for (const event of row.events) {
		if (event.kind === "stitch") {
			counts[event.operation] = (counts[event.operation] ?? 0) + 1;
		}
	}
	return counts;
}

/** Each loop taken off the needles, and the row it was taken off in: pulled through, passed over or fastened off. */
function closedIn({ fabric }: Knitted): ReadonlyMap<number, number> {
	return new Map(
		fabric.connections.flatMap((connection): (readonly [number, number])[] => {
			if (connection.kind === "pulled-through") {
				const row = fabric.loops[connection.loop]?.row ?? -1;
				return loopIds(connection)
					.filter((loop) => loop !== -1)
					.map((loop) => [loop, row] as const);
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

/** The loops each row worked or slipped, by row: pulled through by its loops, or slipped in it. */
function takenIn({ fabric }: Knitted): ReadonlyMap<number, readonly number[]> {
	const taken = fabric.connections.flatMap((connection) => {
		if (connection.kind === "slipped") {
			return [{ row: connection.row, loop: connection.loop }];
		}
		if (connection.kind !== "pulled-through") {
			return [];
		}
		const row = fabric.loops[connection.loop]?.row ?? -1;
		return loopIds(connection)
			.filter((loop) => loop !== -1)
			.map((loop) => ({ row, loop }));
	});
	const byRow = Map.groupBy(taken, ({ row }) => row);
	return new Map(
		[...byRow].map(([row, loops]) => [row, loops.map(({ loop }) => loop)]),
	);
}

/** A resume, and the loops the trace says were moved to its holder, each with the side of the row it was held from. */
interface Resumed {
	readonly row: number;
	readonly side: Side;
	readonly held: readonly { readonly loop: number; readonly side: Side }[];
}

/**
 * Each resume, with the loops held to its holder since it was last
 * resumed: each hold's loops are the next of its row's held loops, as many
 * as it holds.
 */
function resumesOf(
	pattern: ExpandedPattern,
	{ trace }: Knitted,
): readonly Resumed[] {
	const holders = new Map<string, Resumed["held"]>();
	const resumes: Resumed[] = [];
	rowsOf(pattern).forEach((row, index) => {
		const held = [...(trace.rows[index]?.held ?? [])];
		for (const entry of row.operations) {
			if ("hold" in entry) {
				const loops = held
					.splice(0, entry.stitches)
					.map((loop) => ({ loop, side: row.side }));
				holders.set(entry.hold.slug, [
					...(holders.get(entry.hold.slug) ?? []),
					...loops,
				]);
			} else if ("resume" in entry) {
				resumes.push({
					row: index,
					side: row.side,
					held: holders.get(entry.resume) ?? [],
				});
				holders.delete(entry.resume);
			}
		}
	});
	return resumes;
}

/** The loops of `loops` that are among `others`, in the order of `loops`. */
function among(
	loops: readonly number[],
	others: readonly number[],
): readonly number[] {
	const set = new Set(others);
	return loops.filter((loop) => set.has(loop));
}

describe("knit", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces each row's events in order, each at an operation of the row that works it, and each stitch worked once",
			(pattern) => {
				const rows = rowsOf(pattern);

				const { trace } = knit(pattern);

				expect(
					trace.rows.map((row, index) => {
						const operations = rows[index]?.operations ?? [];
						const { events } = row;
						return {
							wrong: events.filter(
								(event, at) =>
									!worksIt(event, at, row, operations[event.operation]),
							),
							unordered: events.filter(
								(event, at) =>
									(events[at - 1]?.operation ?? 0) > event.operation,
							),
							stitches: stitchEventsAt(row, operations),
						};
					}),
				).toEqual(
					rows.map((row) => ({
						wrong: [],
						unordered: [],
						stitches: row.operations.map(stitchesOf),
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces each row at its place in its segment",
			(pattern) => {
				const { trace } = knit(pattern);

				expect(trace.rows.map((row) => row.segmentRow)).toEqual(
					pattern.pieces.flatMap((piece) =>
						piece.segments.flatMap((segment) => [...segment.rows.keys()]),
					),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"makes each loop in the row and stitch its trace says, of that stitch and yarn",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const made = trace.rows.flatMap((row, index) =>
					row.events.flatMap((event) => {
						if (event.kind !== "stitch") {
							return [];
						}
						const { stitch, yarn } = event;
						const loops: {
							id: number;
							stitch: Stitch;
							yarn: string;
							row: number;
						}[] = [];
						for (const id of event.made) {
							loops.push({ id, stitch, yarn, row: index });
						}
						return loops;
					}),
				);

				expect(made).toEqual(
					fabric.loops.map(({ id, stitch, yarn, row }) => ({
						id,
						stitch,
						yarn,
						row,
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"leaves a strand in the fabric across each loop it traces as slipped, on the side facing the knitter when the yarn is held in front",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const slips = trace.rows.flatMap((row, index) =>
					row.events.flatMap((event) => {
						if (event.kind !== "slip") {
							return [];
						}
						let side = fabric.rows[index]?.side ?? "rs";
						if (event.held === "back") {
							side = OTHER_SIDE[side];
						}
						return [
							{
								kind: "slipped",
								loop: event.loop,
								row: index,
								yarn: event.yarn,
								side,
							},
						];
					}),
				);

				expect(
					fabric.connections.filter(
						(connection) => connection.kind === "slipped",
					),
				).toEqual(slips);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"leaves on the needle after each row every loop the row made and didn't take off, each once, and no loop taken off by then or made later",
			(pattern) => {
				const knitted = knit(pattern);
				const closed = closedIn(knitted);
				function open(loop: number, row: number): boolean {
					return (closed.get(loop) ?? Number.POSITIVE_INFINITY) > row;
				}

				const rows = knitted.trace.rows.map(({ needle }, index) => {
					const made = knitted.fabric.rows[index]?.loops ?? [];
					return {
						duplicated: needle.length - new Set(needle).size,
						missing: made.filter(
							(loop) => open(loop, index) && !needle.includes(loop),
						),
						taken: needle.filter((loop) => !open(loop, index)),
						later: needle.filter(
							(loop) => (knitted.fabric.loops[loop]?.row ?? index) > index,
						),
					};
				});

				expect(rows).toEqual(
					rows.map(() => ({
						duplicated: 0,
						missing: [],
						taken: [],
						later: [],
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lists each row's needle and right side left to right as seen from the right side: a right-side row's loops right to left, a wrong-side row's left to right",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const orders = fabric.rows.flatMap((row, index) =>
					[trace.rows[index]?.needle ?? [], row.rightSideOrder].map(
						(loops) => ({
							side: row.side,
							loops: among(loops, row.loops),
						}),
					),
				);

				expect(orders).toEqual(
					orders.map(({ side, loops }) => ({
						side,
						loops: loops.toSorted((a, b) => ORDER[side] * (a - b)),
					})),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"shows on the right side what a row leaves on the needle or, when it leaves nothing live, every loop it made",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				expect(
					fabric.rows.map((row) => row.rightSideOrder.toSorted(byId)),
				).toEqual(
					fabric.rows.map((row, index) => {
						const needle = trace.rows[index]?.needle ?? [];
						if (needle.length === 0) {
							return row.loops.toSorted(byId);
						}
						return needle.toSorted(byId);
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"places each ring marker between the needle's loops, in order",
			(pattern) => {
				const { trace } = knit(pattern);

				expect(
					trace.rows.filter(({ needle, markers }) =>
						markers.some(
							(at, index) =>
								at < 0 || at > needle.length || (markers[index - 1] ?? 0) > at,
						),
					),
				).toEqual([]);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"traces the loops of earlier rows each row worked or slipped, each once",
			(pattern) => {
				const knitted = knit(pattern);
				const { fabric, trace } = knitted;

				const taken = takenIn(knitted);

				expect(
					trace.rows.map(({ consumed }) => ({
						loops: consumed.toSorted(byId),
						once: new Set(consumed).size === consumed.length,
					})),
				).toEqual(
					trace.rows.map((_, index) => {
						const earlier = (taken.get(index) ?? []).filter(
							(loop) => (fabric.loops[loop]?.row ?? index) < index,
						);
						return { loops: [...new Set(earlier)].toSorted(byId), once: true };
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"holds as many loops as each row's holds say, each a live loop of an earlier row, off the row's needle",
			(pattern) => {
				const knitted = knit(pattern);
				const closed = closedIn(knitted);

				expect(
					knitted.trace.rows.map(({ held, needle }, index) => ({
						held: held.length,
						wrong: held.filter(
							(loop) =>
								needle.includes(loop) ||
								(knitted.fabric.loops[loop]?.row ?? index) >= index ||
								(closed.get(loop) ?? Number.POSITIVE_INFINITY) < index,
						),
					})),
				).toEqual(
					rowsOf(pattern).map((row) => {
						let held = 0;
						for (const entry of row.operations) {
							if ("hold" in entry) {
								held += entry.stitches;
							}
						}
						return { held, wrong: [] };
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"works loops resumed from a holder in the order held when resumed on the side they were held from, and reversed from the other side",
			(pattern) => {
				const knitted = knit(pattern);

				// Holders whose loops were all held from one side.
				const resumed = resumesOf(pattern, knitted).filter(({ held }) =>
					held.every(({ side }) => side === held[0]?.side),
				);

				expect(
					resumed.map(({ row, held }) =>
						among(
							knitted.trace.rows[row]?.consumed ?? [],
							held.map(({ loop }) => loop),
						),
					),
				).toEqual(
					resumed.map(({ row, side, held }) => {
						const loops = among(
							held.map(({ loop }) => loop),
							knitted.trace.rows[row]?.consumed ?? [],
						);
						if (held[0]?.side !== side) {
							return loops.toReversed();
						}
						return loops;
					}),
				);
			},
		);
	});
});
