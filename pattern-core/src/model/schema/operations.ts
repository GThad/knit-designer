import Type from "typebox";
import { closed, label, slug } from "./common.ts";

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
export const operationDefinitions = {
	workMotion: Type.Object(
		{
			do: Type.Enum(["knit", "purl"]),
			loops: Type.Integer({ minimum: 1 }),
			through: Type.Enum(["front", "back"]),
		},
		closed,
	),
	slipMotion: Type.Object(
		{
			do: Type.Literal("slip"),
			as: Type.Enum(["knitwise", "purlwise"]),
			yarn_held: Type.Optional(Type.Enum(["front", "back"])),
		},
		closed,
	),
	returnToLeftMotion: Type.Object(
		{ do: Type.Literal("return_to_left"), loops: Type.Integer({ minimum: 1 }) },
		closed,
	),
	liftStrandMotion: Type.Object(
		{ do: Type.Literal("lift_strand"), from: Type.Enum(["front", "back"]) },
		closed,
	),
	formLoopMotion: Type.Object(
		{
			do: Type.Literal("form_loop"),
			yarn: Type.Literal("tail"),
			on: Type.Literal("thumb"),
		},
		closed,
	),
	knitHeldMotion: Type.Object(
		{ do: Type.Literal("knit_held"), yarn: Type.Literal("working") },
		closed,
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
		closed,
	),
	operation: Type.Object(
		{ slug: slug(), label: label(), motions: Type.Array(motion()) },
		closed,
	),
};
