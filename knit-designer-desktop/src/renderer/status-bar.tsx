import { useWindowStore } from "./store.ts";

const PERCENT = 100;

const HINTS = {
	mac: "Scroll to pan · ⌘ + scroll or pinch to zoom · Drag to pan",
	other: "Scroll to pan · Ctrl + scroll or pinch to zoom · Drag to pan",
};

const TEXT = {
	readOnly: "Read-only",
	readOnlyTitle: "The built-in example can't be changed",
};

/** The bar along the window's bottom: how to move around, and the document's state. */
export function StatusBar() {
	const zoom = useWindowStore((state) => state.zoom);
	const readOnly = useWindowStore((state) => state.document?.readOnly === true);
	let hint = HINTS.other;
	if (globalThis.knit.platform === "darwin") {
		hint = HINTS.mac;
	}
	return (
		<footer className="status-bar">
			<span className="status-hint">{hint}</span>
			<span className="status-right">
				{zoom !== undefined && (
					<span className="status-zoom">{`${Math.round(zoom * PERCENT)}%`}</span>
				)}
				{readOnly && (
					<span className="status-badge" title={TEXT.readOnlyTitle}>
						{TEXT.readOnly}
					</span>
				)}
			</span>
		</footer>
	);
}
