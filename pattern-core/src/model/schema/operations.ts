import Type from "typebox";
import { CLOSED, LABEL, SLUG } from "./common.ts";

const MOTION = Type.Union([
	Type.Ref("workMotion"),
	Type.Ref("slipMotion"),
	Type.Ref("returnToLeftMotion"),
	Type.Ref("liftStrandMotion"),
	Type.Ref("formLoopMotion"),
	Type.Ref("knitHeldMotion"),
	Type.Ref("plainMotion"),
]);

/** The definitions of operations and the hand motions they are made of. */
export const OPERATION_DEFINITIONS = {
	workMotion: Type.Object(
		{
			do: Type.Enum(["knit", "purl"]),
			loops: Type.Integer({ minimum: 1 }),
			through: Type.Enum(["front", "back"]),
		},
		CLOSED,
	),
	slipMotion: Type.Object(
		{
			do: Type.Literal("slip"),
			as: Type.Enum(["knitwise", "purlwise"]),
			// The face a strand is carried across the slipped loop on; null when no
			// strand is left across it.
			yarnHeld: Type.Union([Type.Enum(["front", "back"]), Type.Null()]),
		},
		CLOSED,
	),
	returnToLeftMotion: Type.Object(
		{ do: Type.Literal("returnToLeft"), loops: Type.Integer({ minimum: 1 }) },
		CLOSED,
	),
	liftStrandMotion: Type.Object(
		{ do: Type.Literal("liftStrand"), from: Type.Enum(["front", "back"]) },
		CLOSED,
	),
	formLoopMotion: Type.Object(
		{
			do: Type.Literal("formLoop"),
			yarn: Type.Literal("tail"),
			on: Type.Literal("thumb"),
		},
		CLOSED,
	),
	knitHeldMotion: Type.Object(
		{ do: Type.Literal("knitHeld"), yarn: Type.Literal("working") },
		CLOSED,
	),
	plainMotion: Type.Object(
		{
			do: Type.Enum([
				"yarnOver",
				"slipKnot",
				"passOver",
				"cutYarn",
				"pullThrough",
				"pickUp",
			]),
		},
		CLOSED,
	),
	operation: Type.Object(
		{ slug: SLUG, label: LABEL, motions: Type.Array(MOTION) },
		CLOSED,
	),
};
