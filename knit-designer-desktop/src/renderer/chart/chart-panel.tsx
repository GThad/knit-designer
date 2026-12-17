import { type Pattern, resolve } from "@knit-designer/pattern-core";
import { type ChangeEvent, useCallback, useId, useMemo, useState } from "react";
import { useWindowStore } from "../store.ts";
import { ChartCanvas } from "./chart-canvas.tsx";
import { chartPiece } from "./layout.ts";
import { layOutScene, type Scene } from "./scene.ts";

const text = { size: "Size" };

/** The chart of every piece of a pattern, in one size. */
const sceneOf = (pattern: Pattern, size: string | undefined): Scene => {
	const resolved = resolve(pattern, size);
	return layOutScene(
		resolved.pieces.map((piece) => {
			const segments = pattern.pieces[piece.index]?.segments ?? [];
			return {
				chart: chartPiece(piece),
				title: piece.label ?? piece.slug,
				segmentNames: segments.map(
					(segment) => segment.label ?? segment.slug ?? segment.type,
				),
			};
		}),
	);
};

/** A read-only knitting chart of the open pattern. */
export const ChartPanel = () => {
	const pattern = useWindowStore((state) => state.pattern);
	const sizes = pattern?.sizes ?? [];
	const [size, setSize] = useState(sizes[0]?.slug);
	const sizeId = useId();
	const chooseSize = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
		setSize(event.target.value);
	}, []);
	const scene = useMemo(() => {
		if (pattern === undefined) {
			return;
		}
		return sceneOf(pattern, size);
	}, [pattern, size]);

	return (
		<div className="chart-panel">
			{sizes.length > 0 && (
				<div className="panel-toolbar">
					<label htmlFor={sizeId}>{text.size}</label>
					<select id={sizeId} onChange={chooseSize} value={size}>
						{sizes.map((entry) => (
							<option key={entry.slug} value={entry.slug}>
								{entry.label ?? entry.slug}
							</option>
						))}
					</select>
				</div>
			)}
			{scene !== undefined && <ChartCanvas scene={scene} />}
		</div>
	);
};
