import {
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { formatAccelerator } from "../../shared/accelerator.ts";
import type { MenuItem, MenuItemModel } from "../../shared/menu.ts";

const SYMBOLS = { submenu: "›" };

/** Calls back with the `data-id` of the element clicked. */
type ChooseHandler = (event: MouseEvent<HTMLButtonElement>) => void;

function Shortcut({ item }: { readonly item: MenuItem }) {
	if (item.accelerator === undefined) {
		return null;
	}
	return (
		<span className="menu-shortcut">{formatAccelerator(item.accelerator)}</span>
	);
}

function ItemButton({
	item,
	onChoose,
}: {
	readonly item: MenuItem;
	readonly onChoose: ChooseHandler;
}) {
	if (item.checked !== undefined) {
		return (
			<button
				aria-checked={item.checked}
				className="menu-entry"
				data-id={item.id}
				disabled={!item.enabled}
				onClick={onChoose}
				role="menuitemradio"
				type="button"
			>
				{/* The stylesheet draws the check of a checked item. */}
				<span className="menu-check" />
				{item.label}
				<Shortcut item={item} />
			</button>
		);
	}
	return (
		<button
			className="menu-entry"
			data-id={item.id}
			disabled={!item.enabled}
			onClick={onChoose}
			role="menuitem"
			type="button"
		>
			<span className="menu-check" />
			{item.label}
			<Shortcut item={item} />
		</button>
	);
}

/** The items of one menu, drawn as a dropdown; submenus open on hover. */
function MenuList({
	items,
	onChoose,
}: {
	readonly items: readonly MenuItemModel[];
	readonly onChoose: ChooseHandler;
}) {
	return (
		<div className="menu-list" role="menu">
			{items.map((entry, index) => {
				if (entry.kind === "separator") {
					// biome-ignore lint/suspicious/noArrayIndexKey: a separator has no identity but its place.
					return <hr className="menu-separator" key={index} />;
				}
				if (entry.kind === "item") {
					return <ItemButton item={entry} key={entry.id} onChoose={onChoose} />;
				}
				return (
					<div className="menu-submenu" key={entry.label}>
						<button
							aria-haspopup="menu"
							className="menu-entry"
							role="menuitem"
							type="button"
						>
							<span className="menu-check" />
							{entry.label}
							<span className="menu-shortcut">{SYMBOLS.submenu}</span>
						</button>
						<MenuList items={entry.items} onChoose={onChoose} />
					</div>
				);
			})}
		</div>
	);
}

/** Closes an open menu on a click outside it, Escape, or the window losing focus. */
function useDismiss(
	open: boolean,
	bar: React.RefObject<HTMLElement | null>,
	close: () => void,
): void {
	useEffect(() => {
		if (!open) {
			return;
		}
		function closeOutside(event: PointerEvent): void {
			const inside =
				event.target instanceof Node && bar.current?.contains(event.target);
			if (inside !== true) {
				close();
			}
		}
		function closeOnEscape(event: KeyboardEvent): void {
			if (event.key === "Escape") {
				close();
			}
		}
		globalThis.addEventListener("pointerdown", closeOutside);
		globalThis.addEventListener("keydown", closeOnEscape);
		globalThis.addEventListener("blur", close);
		return () => {
			globalThis.removeEventListener("pointerdown", closeOutside);
			globalThis.removeEventListener("keydown", closeOnEscape);
			globalThis.removeEventListener("blur", close);
		};
	}, [open, bar, close]);
}

/** The menu as the main process last sent it. */
function useMenu(): readonly MenuItemModel[] {
	const [menu, setMenu] = useState<readonly MenuItemModel[]>([]);
	useEffect(() => {
		globalThis.knit.getMenu().then(setMenu, () => {
			// The menu comes from this app's main process, so this can't fail.
		});
		return globalThis.knit.onMenuChanged(setMenu);
	}, []);
	return menu;
}

/**
 * The menu, drawn in the title bar on Windows and Linux, where the window has
 * no native menu bar. The main process defines it and carries out choices.
 */
export function MenuBar() {
	const menu = useMenu();
	const [open, setOpen] = useState<string | undefined>(undefined);
	const bar = useRef<HTMLDivElement>(null);
	const close = useCallback(() => {
		setOpen(undefined);
	}, []);
	useDismiss(open !== undefined, bar, close);

	const choose = useCallback<ChooseHandler>((event) => {
		const { id } = event.currentTarget.dataset;
		setOpen(undefined);
		if (id !== undefined) {
			globalThis.knit.activateMenuItem(id);
		}
	}, []);
	const toggle = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const { menu: label } = event.currentTarget.dataset;
		setOpen((current) => {
			if (current === label) {
				return;
			}
			return label;
		});
	}, []);
	// Once a menu is open, pointing at another title opens that one.
	const follow = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const { menu: label } = event.currentTarget.dataset;
		setOpen((current) => {
			if (current === undefined) {
				return;
			}
			return label;
		});
	}, []);

	return (
		<div className="menu-bar" ref={bar} role="menubar">
			{menu.map((entry) => {
				if (entry.kind !== "submenu") {
					return null;
				}
				const isOpen = open === entry.label;
				return (
					<div className="menu" key={entry.label}>
						<button
							aria-expanded={isOpen}
							aria-haspopup="menu"
							className="menu-title"
							data-menu={entry.label}
							onClick={toggle}
							onPointerEnter={follow}
							role="menuitem"
							type="button"
						>
							{entry.label}
						</button>
						{isOpen && <MenuList items={entry.items} onChoose={choose} />}
					</div>
				);
			})}
		</div>
	);
}
