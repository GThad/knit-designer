import Type from "typebox";
import { CLOSED, label, slug } from "./common.ts";

const motion = () =>
	Type.Union([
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
			yarnHeld: Type.Optional(Type.Enum(["front", "back"])),
		},
		CLOSED,
	),
	returnToLeftMotion: Type.Object(
		{ do: Type.Literal("return_to_left"), loops: Type.Integer({ minimum: 1 }) },
		CLOSED,
	),
	liftStrandMotion: Type.Object(
		{ do: Type.Literal("lift_strand"), from: Type.Enum(["front", "back"]) },
		CLOSED,
	),
	formLoopMotion: Type.Object(
		{
			do: Type.Literal("form_loop"),
			yarn: Type.Literal("tail"),
			on: Type.Literal("thumb"),
		},
		CLOSED,
	),
	knitHeldMotion: Type.Object(
		{ do: Type.Literal("knit_held"), yarn: Type.Literal("working") },
		CLOSED,
	),
	plainMotion: Type.Object(
		{
			do: Type.Enum([
				"yarn_over",
				"slip_knot",
				"pass_over",
				"cut_yarn",
				"pull_through",
				"pick_up",
			]),
		},
		CLOSED,
	),
	operation: Type.Object(
		{ slug: slug(), label: label(), motions: Type.Array(motion()) },
		CLOSED,
	),
};
