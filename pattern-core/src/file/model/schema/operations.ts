import Type from "typebox";
import { STITCHES } from "../stitches.ts";
import { CLOSED, INSTRUCTION_LIST, SLUG } from "./common.ts";
import {
	HELD_STITCHES,
	OPERATION_TIMES,
	POSITIVE_COUNT,
} from "./expressions.ts";

/**
 * A stitch and the yarn it is worked in: what working a stitch works, and
 * what a pick-up picks up with.
 */
const STITCH_IN_YARN = {
	/** The stitch. */
	stitch: Type.Enum(STITCHES),
	/** The slug of the yarn it is worked in. */
	yarn: SLUG,
};

/**
 * An operation: one action in a row, worked in order. Working a stitch is
 * one kind; the others place or move markers, hold or resume stitches, pick
 * up stitches, catch a float, or repeat other operations.
 */
export const OPERATION = Type.Union([
	Type.Ref("workStitch"),
	Type.Ref("operationRepeat"),
	Type.Ref("placeMarker"),
	Type.Ref("slipMarker"),
	Type.Ref("removeMarker"),
	Type.Ref("clip"),
	Type.Ref("hold"),
	Type.Ref("resume"),
	Type.Ref("pickUp"),
	Type.Ref("catch"),
]);

/** The definitions of the operations a row is made of. */
export const OPERATION_DEFINITIONS = {
	workStitch: Type.Object(
		{ type: Type.Literal("work"), ...STITCH_IN_YARN },
		CLOSED,
	),
	stitchInYarn: Type.Object(STITCH_IN_YARN, CLOSED),
	operationRepeat: Type.Object(
		{
			type: Type.Literal("repeat"),
			/** The operations repeated, in order. */
			operations: Type.Array(OPERATION, INSTRUCTION_LIST),
			/** How many times they're repeated, or what stops them. */
			times: OPERATION_TIMES,
		},
		CLOSED,
	),
	placeMarker: Type.Object(
		{
			type: Type.Literal("pm"),
			/** The ring marker placed on the right needle. */
			marker: Type.Ref("definition"),
		},
		CLOSED,
	),
	slipMarker: Type.Object(
		{
			type: Type.Literal("sm"),
			/** The slug of the ring marker moved from the left needle to the right. */
			marker: SLUG,
		},
		CLOSED,
	),
	removeMarker: Type.Object(
		{
			type: Type.Literal("rm"),
			/** The slug of the ring marker taken off the left needle. */
			marker: SLUG,
		},
		CLOSED,
	),
	clip: Type.Object(
		{
			type: Type.Literal("clip"),
			/** The removable marker clipped into the stitch just made. */
			marker: Type.Ref("definition"),
		},
		CLOSED,
	),
	hold: Type.Object(
		{
			type: Type.Literal("hold"),
			/** The stitch holder the stitches are moved to. */
			holder: Type.Ref("definition"),
			/** How many stitches are moved, or what stops the moving. */
			stitches: HELD_STITCHES,
		},
		CLOSED,
	),
	resume: Type.Object(
		{
			type: Type.Literal("resume"),
			/** The slug of the stitch holder whose stitches go back on the left needle. */
			holder: SLUG,
		},
		CLOSED,
	),
	pickUp: Type.Object(
		{
			type: Type.Literal("pickUp"),
			/** The stretch of edge picked up along. */
			along: Type.Ref("edgeStretch"),
			/** The stitch each stitch is picked up with, and its yarn. */
			with: Type.Ref("stitchInYarn"),
			/** How many stitches are picked up. */
			stitches: POSITIVE_COUNT,
		},
		CLOSED,
	),
	catch: Type.Object(
		{
			type: Type.Literal("catch"),
			/** The slug of the carried yarn caught, trapping its float. */
			yarn: SLUG,
		},
		CLOSED,
	),
};
