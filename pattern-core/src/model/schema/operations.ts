import Type from "typebox";
import { STITCHES } from "../stitches.ts";
import { CLOSED, INSTRUCTION_LIST, SLUG } from "./common.ts";
import {
	HELD_STITCHES,
	OPERATION_TIMES,
	POSITIVE_COUNT,
} from "./expressions.ts";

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
		{
			/** The stitch. */
			stitch: Type.Enum(STITCHES),
			/** The slug of the yarn it is worked in. */
			yarn: SLUG,
		},
		CLOSED,
	),
	operationRepeat: Type.Object(
		{
			/** The operations repeated, in order. */
			repeat: Type.Array(OPERATION, INSTRUCTION_LIST),
			/** How many times they're repeated, or what stops them. */
			times: OPERATION_TIMES,
		},
		CLOSED,
	),
	placeMarker: Type.Object(
		{
			/** The ring marker placed on the right needle. */
			pm: Type.Ref("definition"),
		},
		CLOSED,
	),
	slipMarker: Type.Object(
		{
			/** The slug of the ring marker moved from the left needle to the right. */
			sm: SLUG,
		},
		CLOSED,
	),
	removeMarker: Type.Object(
		{
			/** The slug of the ring marker taken off the left needle. */
			rm: SLUG,
		},
		CLOSED,
	),
	clip: Type.Object(
		{
			/** The removable marker clipped into the stitch just made. */
			clip: Type.Ref("definition"),
		},
		CLOSED,
	),
	hold: Type.Object(
		{
			/** The stitch holder the stitches are moved to. */
			hold: Type.Ref("definition"),
			/** How many stitches are moved, or what stops the moving. */
			stitches: HELD_STITCHES,
		},
		CLOSED,
	),
	resume: Type.Object(
		{
			/** The slug of the stitch holder whose stitches go back on the left needle. */
			resume: SLUG,
		},
		CLOSED,
	),
	pickUp: Type.Object(
		{
			/** The stretch of edge picked up along. */
			pickUp: Type.Ref("edgeStretch"),
			/** The stitch each stitch is picked up with, and its yarn. */
			with: Type.Ref("workStitch"),
			/** How many stitches are picked up. */
			stitches: POSITIVE_COUNT,
		},
		CLOSED,
	),
	catch: Type.Object(
		{
			/** The slug of the carried yarn caught, trapping its float. */
			catch: SLUG,
		},
		CLOSED,
	),
};
