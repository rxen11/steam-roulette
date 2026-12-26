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
			// Hide/blur the menu popup before opening the settings modal in the main Steam window
			try {
				doc.defaultView?.blur();
			} catch {
				// Ignore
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
