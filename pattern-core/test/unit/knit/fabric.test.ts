import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type Connection,
	type ExpandedPattern,
	type Face,
	type Knitted,
	knit,
	type LoopKind,
	type Side,
	type Stitch,
	type Through,
} from "../../../src/index.ts";
import { EXPANDED_PATTERNS } from "../data/arbitraries/expanded.ts";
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

/** The kind of loop each stitch makes. */
const LOOP_KINDS: { readonly [S in Stitch]: LoopKind } = {
	k: "stitch",
	p: "stitch",
	k2tog: "stitch",
	ssk: "stitch",
	m1l: "stitch",
	m1r: "stitch",
	"sl1p-wyib": "stitch",
	"sl1p-wyif": "stitch",
	"double-stitch": "yarn-over",
	"slip-knot": "slip-knot",
	"long-tail-cast-on": "long-tail",
	"pick-up-and-knit": "pick-up",
	"bo-kwise": "stitch",
	"bo-pwise": "stitch",
	"fasten-off": "stitch",
};

/** A knit stitch shows a knit on the side it's worked from, and a purl on the other. */
const KNIT: { readonly [S in Side]: Face } = { rs: "knit", ws: "purl" };

/** A purl stitch shows a purl on the side it's worked from, and a knit on the other. */
const PURL: { readonly [S in Side]: Face } = { rs: "purl", ws: "knit" };

/** A loop of an earlier row, worked as it sits. */
const LOOP = { kind: "loop", twisted: false } as const;

/**
 * What each stitch pulls its loop through, without which loops, and the
 * face it shows: `null` when it pulls its loop through nothing. A loop
 * picked up along an edge is pulled through the edge.
 */
const PULLED: {
	readonly [S in Stitch]: (pickUp: StitchWorked["pickUp"]) => {
		readonly face: typeof KNIT;
		readonly through: readonly object[];
	} | null;
} = {
	k: () => ({ face: KNIT, through: [LOOP] }),
	p: () => ({ face: PURL, through: [LOOP] }),
	k2tog: () => ({ face: KNIT, through: [LOOP, LOOP] }),
	ssk: () => ({ face: KNIT, through: [LOOP, LOOP] }),
	m1l: () => ({ face: KNIT, through: [{ kind: "strand", mount: "right" }] }),
	m1r: () => ({ face: KNIT, through: [{ kind: "strand", mount: "left" }] }),
	"sl1p-wyib": () => null,
	"sl1p-wyif": () => null,
	"double-stitch": () => null,
	"slip-knot": () => null,
	"long-tail-cast-on": () => ({ face: KNIT, through: [{ kind: "tail" }] }),
	"pick-up-and-knit": (pickUp) =>
		pickUp && { face: KNIT, through: [{ kind: "edge", ...pickUp }] },
	"bo-kwise": () => ({ face: KNIT, through: [LOOP] }),
	"bo-pwise": () => ({ face: PURL, through: [LOOP] }),
	"fasten-off": () => null,
};

/**
 * Where each slipping stitch holds the yarn, as the knitter sees it, and
 * the side of the fabric that leaves its strand on, by the side facing them.
 */
const SLIPS: { readonly [S in Stitch]: { readonly [F in Side]: Side } | null } =
	{
		k: null,
		p: null,
		k2tog: null,
		// Slipped knitwise, with no strand left across them: they are knit at once.
		ssk: null,
		m1l: null,
		m1r: null,
		"sl1p-wyib": { rs: "ws", ws: "rs" },
		"sl1p-wyif": { rs: "rs", ws: "ws" },
		"double-stitch": { rs: "rs", ws: "ws" },
		"slip-knot": null,
		"long-tail-cast-on": null,
		"pick-up-and-knit": null,
		"bo-kwise": null,
		"bo-pwise": null,
		"fasten-off": null,
	};

/** A connection's loop ids left out of what it was pulled through: which loops, not how. */
function withoutIds(through: Through): object {
	if (through.kind === "loop") {
		return { kind: "loop", twisted: through.twisted };
	}
	if (through.kind === "strand") {
		return { kind: "strand", mount: through.mount };
	}
	return through;
}

/** The connections of one kind. */
function connectionsOf<Kind extends Connection["kind"]>(
	{ fabric }: Knitted,
	kind: Kind,
): readonly Extract<Connection, { kind: Kind }>[] {
	return fabric.connections.filter(
		(connection): connection is Extract<Connection, { kind: Kind }> =>
			connection.kind === kind,
	);
}

/** The loops each loop was pulled through, by the id of the loop pulled through them. */
function loopsThrough(
	knitted: Knitted,
): readonly (readonly [number, number])[] {
	return connectionsOf(knitted, "pulled-through").flatMap(({ loop, through }) =>
		through.flatMap((each) => {
			if (each.kind === "loop") {
				return [[loop, each.loop] as const];
			}
			return [];
		}),
	);
}

/** A row's removable markers, each with the last loop the row made before it: none when it has made none. */
function clipsInRow(row: RowWorked, stitches: readonly StitchWorked[]) {
	return row.row.operations.flatMap((entry, operation) => {
		const loop = stitches
			.filter((stitch) => stitch.operation < operation)
			.flatMap(({ loops }) => loops)
			.at(-1);
		if (!("clip" in entry) || loop === undefined) {
			return [];
		}
		return [{ piece: row.piece, slug: entry.clip.slug, loop }];
	});
}

/** Each removable marker of the pattern, in order, with its piece and the loop it's clipped into. */
function clipsIn(pattern: ExpandedPattern) {
	const byRow = Map.groupBy(stitchesWorked(pattern), ({ row }) => row.index);
	return rowsWorked(pattern).flatMap((row) =>
		clipsInRow(row, byRow.get(row.index) ?? []),
	);
}

/**
 * Whether each decrease lays the loop it takes first in front of the other,
 * as seen from the right side, by the side worked. A k2tog leans right, so
 * worked from the right side, right to left, the loop it takes second lies
 * in front; an ssk leans left, the first in front. Worked from the wrong
 * side, the knitter's front is the fabric's back.
 */
const FIRST_IN_FRONT = {
	k2tog: { rs: false, ws: true },
	ssk: { rs: true, ws: false },
} as const;

/** The ids of the loops a loop was pulled through, front to back: `null` for anything but a loop. */
function idsThrough(
	knitted: Knitted,
	loop: number,
): readonly (number | null)[] {
	const pulled = connectionsOf(knitted, "pulled-through").find(
		(connection) => connection.loop === loop,
	);
	return (pulled?.through ?? []).map((through) => {
		if (through.kind === "loop") {
			return through.loop;
		}
		return null;
	});
}

describe("knit", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"makes the loops its stitches make, in the order made, each with its stitch, yarn, piece and row",
			(pattern) => {
				const worked = stitchesWorked(pattern);

				const { fabric } = knit(pattern);

				expect(fabric.loops).toEqual(
					worked.flatMap(({ row, stitch, loops }) =>
						loops.map((id) => ({
							id,
							kind: LOOP_KINDS[stitch.stitch],
							stitch: stitch.stitch,
							yarn: stitch.yarn,
							piece: row.piece,
							row: row.index,
						})),
					),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"records each piece and row in the order worked, each row with its pattern row number and the loops it made",
			(pattern) => {
				const rows = rowsWorked(pattern);
				const byRow = Map.groupBy(
					stitchesWorked(pattern),
					({ row }) => row.index,
				);
				// Each piece's pattern rows numbered from 1.
				const numbers = new Map<number, number>();
				function numbered(piece: number): number {
					numbers.set(piece, (numbers.get(piece) ?? 0) + 1);
					return numbers.get(piece) ?? 0;
				}

				const { fabric } = knit(pattern);

				expect({
					pieces: fabric.pieces.map(({ clips: _, ...piece }) => piece),
					rows: fabric.rows.map(({ rightSideOrder: _, ...row }) => row),
				}).toEqual({
					pieces: pattern.pieces.map((piece, index) => ({
						index,
						slug: piece.slug,
						label: piece.label,
						firstRow: piece.firstRow,
						rows: rows
							.filter((row) => row.piece === index)
							.map((row) => row.index),
					})),
					rows: rows.map((row) => {
						let number: number | null = null;
						if (row.segmentType === "pattern") {
							number = numbered(row.piece);
						}
						return {
							index: row.index,
							piece: row.piece,
							segment: row.segment,
							segmentType: row.segmentType,
							number,
							side: row.row.side,
							short: row.row.short,
							loops: (byRow.get(row.index) ?? []).flatMap(({ loops }) => loops),
						};
					}),
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"clips each removable marker into the loop its row made last before it, and none into a row that hasn't made one",
			(pattern) => {
				const clips = clipsIn(pattern);

				const { fabric } = knit(pattern);

				expect(fabric.pieces.map((piece) => piece.clips)).toEqual(
					pattern.pieces.map((_, piece) =>
						clips
							.filter((clip) => clip.piece === piece)
							.map(({ slug, loop }) => ({ slug, loop })),
					),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"pulls each loop through what its stitch works, and shows the face its stitch shows from the side worked",
			(pattern) => {
				const worked = stitchesWorked(pattern);

				const knitted = knit(pattern);

				expect(
					connectionsOf(knitted, "pulled-through").map(
						({ loop, face, through }) => ({
							loop,
							face,
							through: through.map(withoutIds),
						}),
					),
				).toEqual(
					worked.flatMap(({ row, stitch, pickUp, loops }) => {
						const pulled = PULLED[stitch.stitch](pickUp);
						if (pulled === null) {
							return [];
						}
						return loops.map((loop) => ({
							loop,
							face: pulled.face[row.row.side],
							through: pulled.through,
						}));
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"pulls each loop only through loops made before it, and pulls a loop through each loop at most once",
			(pattern) => {
				const knitted = knit(pattern);

				const pairs = loopsThrough(knitted);

				expect({
					later: pairs.every(([loop, through]) => through < loop),
					once: new Set(pairs.map(([, through]) => through)).size,
				}).toEqual({ later: true, once: pairs.length });
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"takes each loop off the needles at most once: pulled through, passed over or fastened off",
			(pattern) => {
				const knitted = knit(pattern);

				const closed = [
					...loopsThrough(knitted).map(([, through]) => through),
					...connectionsOf(knitted, "passed-over").map(({ loop }) => loop),
					...connectionsOf(knitted, "fastened").map(({ loop }) => loop),
				];

				expect(new Set(closed).size).toBe(closed.length);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"passes an earlier loop over the loop each bind off makes, and fastens off a loop in each row for each fasten off",
			(pattern) => {
				const worked = stitchesWorked(pattern);

				const knitted = knit(pattern);

				expect({
					passed: connectionsOf(knitted, "passed-over").map(
						({ loop, over }) => ({
							over,
							earlier: loop < over,
						}),
					),
					fastened: connectionsOf(knitted, "fastened").map(({ row }) => row),
				}).toEqual({
					passed: worked
						.filter(({ stitch }) => stitch.stitch.startsWith("bo-"))
						.flatMap(({ loops }) =>
							loops.map((over) => ({ over, earlier: true })),
						),
					fastened: worked
						.filter(({ stitch }) => stitch.stitch === "fasten-off")
						.map(({ row }) => row.index),
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"leaves a strand of the stitch's yarn across each loop slipped with the yarn held, on the side it was held",
			(pattern) => {
				const worked = stitchesWorked(pattern);

				const knitted = knit(pattern);

				expect(
					connectionsOf(knitted, "slipped").map(
						({ loop: _, ...slipped }) => slipped,
					),
				).toEqual(
					worked.flatMap(({ row, stitch }) => {
						const strand = SLIPS[stitch.stitch];
						if (strand === null) {
							return [];
						}
						return [
							{
								kind: "slipped",
								row: row.index,
								yarn: stitch.yarn,
								side: strand[row.row.side],
							},
						];
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lays the loop each decrease takes second in front for a k2tog, and the first for an ssk, as seen from the right side",
			(pattern) => {
				const decreases = stitchesWorked(pattern).flatMap((worked) => {
					const { stitch } = worked.stitch;
					if (stitch !== "k2tog" && stitch !== "ssk") {
						return [];
					}
					return [{ ...worked, stitch }];
				});

				const knitted = knit(pattern);

				expect(
					decreases.map(({ row, loops: [loop] }) => {
						const [front, back] = idsThrough(knitted, loop ?? -1);
						const taken = knitted.trace.rows[row.index]?.consumed ?? [];
						return taken.indexOf(front ?? -1) < taken.indexOf(back ?? -1);
					}),
				).toEqual(
					decreases.map(
						({ row, stitch }) => FIRST_IN_FRONT[stitch][row.row.side],
					),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lifts each increase's strand from after the loop its row took last, toward a loop the row takes after it",
			(pattern) => {
				const increases = stitchesWorked(pattern).filter(({ stitch }) =>
					stitch.stitch.startsWith("m1"),
				);

				const knitted = knit(pattern);

				expect(
					increases.flatMap(({ row, loops }) =>
						connectionsOf(knitted, "pulled-through")
							.filter((connection) => loops.includes(connection.loop))
							.flatMap(({ through }) => through)
							.map((through) => {
								const taken = knitted.trace.rows[row.index]?.consumed ?? [];
								const [after, toward] =
									(through.kind === "strand" && through.between) || [];
								// Taken before the next loop, when the row takes the next loop.
								const before =
									taken.indexOf(toward ?? -1) === -1 ||
									taken.indexOf(after ?? -1) < taken.indexOf(toward ?? -1);
								return {
									taken: after === null || taken.includes(after ?? -1),
									before,
								};
							}),
					),
				).toEqual(increases.map(() => ({ taken: true, before: true })));
			},
		);

		it.prop([EXPANDED_PATTERNS])(
			"makes plain data, which JSON keeps as it is",
			(pattern) => {
				const knitted = knit(pattern);

				const json = JSON.parse(JSON.stringify(knitted));

				expect(json).toStrictEqual(knitted);
			},
		);
	});
});
