/**
 * The window's title bar, drawn by the renderer. On Windows and Linux the
 * native window controls are overlaid on it, in these colours; on macOS the
 * traffic lights sit at its left.
 */
export const TITLE_BAR = {
	height: 36,
	color: "#e8e8e8",
	symbolColor: "#333333",
	/** Where the macOS traffic lights go, centred in the bar's height. */
	trafficLights: { x: 14, y: 11 },
} as const;
