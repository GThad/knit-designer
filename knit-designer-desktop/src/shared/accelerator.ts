// Electron accelerators, such as "CmdOrCtrl+Shift+Z": matched against key
// presses, and written out as Windows and Linux menus show them.

/** A key press, as Electron's `before-input-event` reports it. */
interface KeyPress {
	readonly key: string;
	readonly control: boolean;
	readonly meta: boolean;
	readonly shift: boolean;
	readonly alt: boolean;
}

type Modifier = "control" | "meta" | "shift" | "alt";

const modifierNames = (mac: boolean): Readonly<Record<string, Modifier>> => {
	let commandOrControl: Modifier = "control";
	if (mac) {
		commandOrControl = "meta";
	}
	return {
		cmdorctrl: commandOrControl,
		commandorcontrol: commandOrControl,
		cmd: "meta",
		command: "meta",
		ctrl: "control",
		control: "control",
		shift: "shift",
		alt: "alt",
		option: "alt",
	};
};

/** Whether a key press is an accelerator's, on a platform. */
const matchesAccelerator = (
	accelerator: string,
	press: KeyPress,
	platform: string,
): boolean => {
	const parts = accelerator.toLowerCase().split("+");
	const key = parts.pop();
	const names = modifierNames(platform === "darwin");
	const wanted = new Set(parts.map((part) => names[part]));
	const modifiers: readonly Modifier[] = ["control", "meta", "shift", "alt"];
	return (
		press.key.toLowerCase() === key &&
		modifiers.every((modifier) => wanted.has(modifier) === press[modifier])
	);
};

/** An accelerator, as Windows and Linux menus show it. */
const formatAccelerator = (accelerator: string): string =>
	accelerator.replace("CmdOrCtrl", "Ctrl");

export type { KeyPress };
export { formatAccelerator, matchesAccelerator };
