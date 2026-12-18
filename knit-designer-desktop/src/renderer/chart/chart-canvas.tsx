import { useLayoutEffect, useRef } from "react";
import { drawScene } from "./draw.ts";
import type { Scene } from "./scene.ts";
import { useViewport } from "./use-viewport.ts";

const text = { label: "Knitting chart" };

/** Draws a chart scene, panned and zoomed with the wheel, a pinch or a drag. */
export const ChartCanvas = ({ scene }: { readonly scene: Scene }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { view, viewport, handlers } = useViewport(canvas, scene);

	useLayoutEffect(() => {
		const element = canvas.current;
		const context = element?.getContext("2d");
		if (!(element && context) || view === undefined || viewport === undefined) {
			return;
		}
		const pixelRatio = globalThis.devicePixelRatio;
		element.width = Math.round(view.width * pixelRatio);
		element.height = Math.round(view.height * pixelRatio);
		drawScene(context, scene, { viewport, view, pixelRatio });
	}, [scene, view, viewport]);

	return (
		<canvas
			aria-label={text.label}
			className="chart-canvas"
			ref={canvas}
			role="img"
			{...handlers}
		/>
	);
};
