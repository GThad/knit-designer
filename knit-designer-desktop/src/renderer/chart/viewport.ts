// Panning and zooming: a viewport maps chart units to the panel's pixels,
// screen = chart × scale + offset.

interface Viewport {
	readonly scale: number;
	readonly x: number;
	readonly y: number;
}

interface Size {
	readonly width: number;
	readonly height: number;
}

interface Point {
	readonly x: number;
	readonly y: number;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 8;
/** Zoom to Fit never enlarges past this. */
const MAX_FIT_SCALE = 2;
const FIT_PADDING = 24;
/** How strongly a wheel or pinch zooms, per pixel of delta. */
const WHEEL_ZOOM = 0.002;

function clampScale(scale: number): number {
	return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** The whole content centred in the view, as large as fits. */
function fitViewport(content: Size, view: Size): Viewport {
	const room = {
		width: Math.max(1, view.width - FIT_PADDING * 2),
		height: Math.max(1, view.height - FIT_PADDING * 2),
	};
	const scale = clampScale(
		Math.min(
			MAX_FIT_SCALE,
			room.width / Math.max(1, content.width),
			room.height / Math.max(1, content.height),
		),
	);
	return {
		scale,
		x: (view.width - content.width * scale) / 2,
		y: (view.height - content.height * scale) / 2,
	};
}

/** Zooms by a factor, keeping the chart point under `at` in place. */
function zoomAt(viewport: Viewport, factor: number, at: Point): Viewport {
	const scale = clampScale(viewport.scale * factor);
	const ratio = scale / viewport.scale;
	return {
		scale,
		x: at.x - (at.x - viewport.x) * ratio,
		y: at.y - (at.y - viewport.y) * ratio,
	};
}

/** 100%, keeping the view's centre in place. */
function actualSize(viewport: Viewport, view: Size): Viewport {
	return zoomAt(viewport, 1 / viewport.scale, {
		x: view.width / 2,
		y: view.height / 2,
	});
}

function panBy(viewport: Viewport, dx: number, dy: number): Viewport {
	return {
		...viewport,
		x: viewport.x + dx,
		y: viewport.y + dy,
	};
}

interface Wheel {
	readonly deltaX: number;
	readonly deltaY: number;
	readonly shiftKey: boolean;
	/** Ctrl or Cmd held; trackpad pinches also arrive as wheels with Ctrl. */
	readonly zoom: boolean;
	readonly at: Point;
}

/**
 * A wheel pans, sideways with Shift, and zooms at the pointer with Ctrl or
 * Cmd or a pinch.
 */
function applyWheel(viewport: Viewport, wheel: Wheel): Viewport {
	if (wheel.zoom) {
		return zoomAt(viewport, Math.exp(-wheel.deltaY * WHEEL_ZOOM), wheel.at);
	}
	if (wheel.shiftKey && wheel.deltaX === 0) {
		return panBy(viewport, -wheel.deltaY, 0);
	}
	return panBy(viewport, -wheel.deltaX, -wheel.deltaY);
}

/** The part of the chart in view, in chart units. */
function visibleArea(
	viewport: Viewport,
	view: Size,
): {
	readonly left: number;
	readonly top: number;
	readonly right: number;
	readonly bottom: number;
} {
	return {
		left: -viewport.x / viewport.scale,
		top: -viewport.y / viewport.scale,
		right: (view.width - viewport.x) / viewport.scale,
		bottom: (view.height - viewport.y) / viewport.scale,
	};
}

export type { Point, Size, Viewport };
export { actualSize, applyWheel, fitViewport, panBy, visibleArea, zoomAt };
