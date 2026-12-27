import { openSettingsInMainWindow } from './LibraryButton.tsx';

const MENU_ITEM_ID = 'steam-roulette-root-menu-item';

/**
 * Injects a native-styled "Steam Roulette" entry into the top-left "Steam" dropdown menu
 * ("Steam Root Menu") right above the separator before Exit, without modifying Millennium
 * or any other Steam menu items.
 */
export function attachToSteamRootMenu(doc: Document): () => void {
	let itemEl: HTMLElement | null = null;
	let isDisposed = false;

	const tryInject = () => {
		if (isDisposed) return;

		// Locate the menu container that holds the <hr> separators and menu item divs
		const hrs = Array.from(doc.querySelectorAll<HTMLHRElement>('hr'));
		if (hrs.length < 2) return;

		const lastHr = hrs[hrs.length - 1];
		const menuContainer = lastHr.parentElement;
		if (!menuContainer) return;

		// Find a real sibling menu item div to clone Valve's exact CSS class list
		const siblingItem = Array.from(menuContainer.children).find(
			(el): el is HTMLElement =>
				el.tagName === 'DIV' &&
				el.id !== MENU_ITEM_ID &&
				(el.textContent?.trim().length ?? 0) > 0,
		);
		if (!siblingItem) return;

		const existing = doc.getElementById(MENU_ITEM_ID);
		if (existing) {
			// Ensure it stays right before the final separator above Exit
			if (existing.nextElementSibling !== lastHr && menuContainer.contains(lastHr)) {
				menuContainer.insertBefore(existing, lastHr);
			}
			return;
		}

		const item = doc.createElement('div');
		item.id = MENU_ITEM_ID;
		item.className = siblingItem.className;
		item.textContent = 'Steam Roulette';
		item.setAttribute('role', 'menuitem');
		item.tabIndex = -1;

		item.addEventListener('click', (ev) => {
			ev.preventDefault();
			ev.stopPropagation();

			// Properly dismiss Valve's Steam Root Menu ContextMenu via its own Escape handler
			// (`chunk~6780060d19.js`: OnKeyDown checks e.keyCode == 27 -> this.props.instance.Hide()),
			// keeping Steam's internal ContextMenuManager state clean for subsequent clicks.
			const popupWin = doc.defaultView;
			try {
				const KeyEventCtor = popupWin?.KeyboardEvent ?? KeyboardEvent;
				const escEvent = new KeyEventCtor('keydown', {
					key: 'Escape',
					code: 'Escape',
					keyCode: 27,
					which: 27,
					bubbles: true,
					cancelable: true,
				});
				item.dispatchEvent(escEvent);
			} catch {
				// Ignore synthetic event failures
			}
			try {
				(doc.activeElement as HTMLElement | null)?.blur?.();
				popupWin?.blur?.();
			} catch {
				// Ignore
			}
			// Fallback: if Valve's popup window is still visible after a tick, hide it via SteamClient
			if (popupWin) {
				popupWin.setTimeout(() => {
					try {
						if (!doc.hidden && doc.body && doc.contains(item)) {
							const sc = (
								popupWin as unknown as {
									SteamClient?: { Window?: { HideWindow?: () => void } };
								}
							).SteamClient;
							sc?.Window?.HideWindow?.();
						}
					} catch {
						// Ignore
					}
				}, 30);
			}

			openSettingsInMainWindow();
		});

		menuContainer.insertBefore(item, lastHr);
		itemEl = item;
	};

	const observer = new MutationObserver(() => {
		tryInject();
	});

	if (doc.body) {
		observer.observe(doc.body, { childList: true, subtree: true });
		tryInject();
	}

	return () => {
		isDisposed = true;
		observer.disconnect();
		itemEl?.remove();
		itemEl = null;
	};
}
