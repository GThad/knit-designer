import {
	type Dispatch,
	type PointerEvent,
	type RefObject,
	type SetStateAction,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWindowStore } from "../store.ts";
import type { Scene } from "./scene.ts";
import {
	actualSize,
	applyWheel,
	fitViewport,
	type Point,
	panBy,
	type Size,
	type Viewport,
} from "./viewport.ts";

type SetViewport = Dispatch<SetStateAction<Viewport | undefined>>;

/** Mouse buttons that drag the chart: the primary and the middle button. */
const DRAG_BUTTONS = new Set([0, 1]);

/** An element's size in CSS pixels, kept up to date. */
function useSize(element: RefObject<HTMLElement | null>): Size | undefined {
	const [size, setSize] = useState<Size | undefined>(undefined);
	useLayoutEffect(() => {
		const target = element.current;
		if (target === null) {
			return;
		}
		const observer = new ResizeObserver(([entry]) => {
			if (entry !== undefined) {
				const { width, height } = entry.contentRect;
				setSize({ width, height });
			}
		});
		observer.observe(target);
		return () => {
			observer.disconnect();
		};
	}, [element]);
	return size;
}

/** Zoom to Fit and Actual Size, from the menu. */
function useViewCommands(
	scene: Scene,
	view: Size | undefined,
	setViewport: SetViewport,
): void {
	const viewCommand = useWindowStore((state) => state.viewCommand);
	const handled = useRef(viewCommand?.serial);
	useEffect(() => {
		if (viewCommand === undefined || viewCommand.serial === handled.current) {
			return;
		}
		handled.current = viewCommand.serial;
		if (view === undefined) {
			return;
		}
		if (viewCommand.kind === "zoom-to-fit") {
			setViewport(fitViewport(scene, view));
		} else {
			setViewport((current) => current && actualSize(current, view));
		}
	}, [viewCommand, scene, view, setViewport]);
}

/** Shows the zoom in the status bar while the chart is open. */
function useReportZoom(viewport: Viewport | undefined): void {
	const setZoom = useWindowStore((state) => state.setZoom);
	useEffect(() => {
		setZoom(viewport?.scale);
	}, [viewport, setZoom]);
	useEffect(
		() => () => {
			setZoom(undefined);
		},
		[setZoom],
	);
}

/** Pans or zooms an element's viewport by each wheel event over it. */
function wheelListener(
	target: HTMLElement,
	setViewport: SetViewport,
): (event: WheelEvent) => void {
	return (event) => {
		event.preventDefault();
		const bounds = target.getBoundingClientRect();
		const wheel = {
			deltaX: event.deltaX,
			deltaY: event.deltaY,
			shiftKey: event.shiftKey,
			zoom: event.ctrlKey || event.metaKey,
			at: { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
		};
		setViewport((current) => current && applyWheel(current, wheel));
	};
}

/** Wheel and pinch. React's wheel listeners are passive and can't stop the page zooming. */
function useWheel(
	element: RefObject<HTMLElement | null>,
	setViewport: SetViewport,
): void {
	useEffect(() => {
		const target = element.current;
		if (target === null) {
			return;
		}
		const onWheel = wheelListener(target, setViewport);
		target.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			target.removeEventListener("wheel", onWheel);
		};
	}, [element, setViewport]);
}

/** Dragging with the primary or middle button pans. */
function useDrag(setViewport: SetViewport) {
	const from = useRef<Point | undefined>(undefined);
	const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
		if (!DRAG_BUTTONS.has(event.button)) {
			return;
		}
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		from.current = { x: event.clientX, y: event.clientY };
	}, []);
	const onPointerMove = useCallback(
		(event: PointerEvent<HTMLElement>) => {
			const start = from.current;
			if (start === undefined) {
				return;
			}
			from.current = { x: event.clientX, y: event.clientY };
			const dx = event.clientX - start.x;
			const dy = event.clientY - start.y;
			setViewport((current) => current && panBy(current, dx, dy));
		},
		[setViewport],
	);
	const onPointerUp = useCallback(() => {
		from.current = undefined;
	}, []);
	return {
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onLostPointerCapture: onPointerUp,
	};
}

/**
 * The viewport of a chart drawn on an element: fitted to each new scene,
 * then moved with the wheel, a pinch, a drag and the menu's view commands.
 */
function useViewport(element: RefObject<HTMLElement | null>, scene: Scene) {
	const view = useSize(element);
	const [viewport, setViewport] = useState<Viewport | undefined>(undefined);
	const [fitted, setFitted] = useState<Scene | undefined>(undefined);
	if (view !== undefined && fitted !== scene) {
		setFitted(scene);
		setViewport(fitViewport(scene, view));
	}
	useViewCommands(scene, view, setViewport);
	useReportZoom(viewport);
	useWheel(element, setViewport);
	return { view, viewport, handlers: useDrag(setViewport) };
}

export { useViewport };
