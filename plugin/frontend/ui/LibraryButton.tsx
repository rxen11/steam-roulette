import { findClassModule } from 'millennium';
import { useEffect, useState } from 'react';
import { formatHotkeyLabel, matchesHotkeyEvent } from '../core/hotkey.ts';
import { getStrings, resolveLanguage } from '../core/i18n.ts';
import { getSettings, subscribeSettings, updateSetting } from '../core/settings.ts';
import {
	getSteamLanguage,
	mountReactIntoHost,
	openExternalReleaseUrl,
	type ReactRoot,
} from '../core/steam.ts';
import type { RouletteSettings } from '../core/types.ts';
import {
	CURRENT_VERSION,
	checkForAvailableUpdate,
	shouldShowUpdatePrompt,
	type AvailableUpdate,
} from '../core/updates.ts';
import { RouletteIcon } from './icons.tsx';
import { RouletteModal } from './RouletteModal.tsx';
import { SettingsModal } from './SettingsModal.tsx';
import { UpdateModal } from './UpdateModal.tsx';
import { injectRouletteStyles, removeRouletteStyles } from './styles.ts';

const BUTTON_HOST_ID = 'steam-roulette-library-btn';
const MODAL_HOST_ID = 'steam-roulette-modal-root';
const SETTINGS_MODAL_HOST_ID = 'steam-roulette-settings-modal-root';
const UPDATE_MODAL_HOST_ID = 'steam-roulette-update-modal-root';
const UPDATE_CHECK_DELAY_MS = 5000;

let activeMainWindowOpener: (() => void) | null = null;
let activeMainSettingsOpener: (() => void) | null = null;
let hotkeyRecordingSuspended = false;
let updateCheckStartedThisSession = false;

export function setHotkeyRecordingSuspended(suspended: boolean): void {
	hotkeyRecordingSuspended = suspended;
}

export function openRouletteInMainWindow(): void {
	activeMainWindowOpener?.();
}

export function openSettingsInMainWindow(): void {
	activeMainSettingsOpener?.();
}

function findHeaderClasses(): Record<'GameListHomeAndSearch' | 'CollectionsButton', string> | null {
	const mod = findClassModule(
		(m: Record<string, unknown>) =>
			typeof m.GameListHomeAndSearch === 'string' && typeof m.CollectionsButton === 'string',
	);
	return (mod as Record<'GameListHomeAndSearch' | 'CollectionsButton', string> | undefined) ?? null;
}

function findSidebarHeaderStructurally(doc: Document): HTMLElement | null {
	// Hash-independent fallback resilient to future Steam CSS module hash changes:
	// Steam's Collections button renders a 2x2 grid of 4 empty child <div> squares inside a 32x32 tile,
	// sitting as the trailing child of the left-sidebar flex row (GameListHomeAndSearch: ~36px tall).
	const win = doc.defaultView;
	const divs = doc.querySelectorAll<HTMLDivElement>('div');
	for (const el of divs) {
		if (el.children.length !== 4) continue;
		let allEmptySquares = true;
		for (let i = 0; i < 4; i++) {
			const ch = el.children[i] as HTMLElement;
			if (ch.tagName !== 'DIV' || ch.childElementCount !== 0 || (ch.textContent?.length ?? 0) !== 0) {
				allEmptySquares = false;
				break;
			}
			const r = ch.getBoundingClientRect();
			if (r.width < 3 || r.width > 12 || r.height < 3 || r.height > 12 || Math.abs(r.width - r.height) > 2) {
				allEmptySquares = false;
				break;
			}
		}
		if (!allEmptySquares) continue;

		// Walk up 2..5 levels to locate the horizontal flex header row (HomeBox + CollectionsButton)
		let cur: HTMLElement | null = el.parentElement;
		for (let depth = 0; depth < 5 && cur; depth++, cur = cur.parentElement) {
			if (cur.children.length < 2) continue;
			const rect = cur.getBoundingClientRect();
			if (
				rect.left >= 0 &&
				rect.left < 120 &&
				rect.top >= 20 &&
				rect.top < 200 &&
				rect.width >= 160 &&
				rect.width <= 460 &&
				rect.height >= 30 &&
				rect.height <= 46
			) {
				const display = win?.getComputedStyle?.(cur)?.display ?? '';
				if (display === 'flex' || display === 'inline-flex') {
					return cur;
				}
			}
		}
	}
	return null;
}

function findFilterBarClasses(): Record<'ViewFiltersBar' | 'Filters', string> | null {
	const mod = findClassModule(
		(m: Record<string, unknown>) =>
			typeof m.ViewFiltersBar === 'string' && typeof m.Filters === 'string',
	);
	return (mod as Record<'ViewFiltersBar' | 'Filters', string> | undefined) ?? null;
}

function LibraryTriggerButton({ compact, onClick }: { compact: boolean; onClick: () => void }) {
	const [settings, setSettings] = useState<RouletteSettings>(() => getSettings());
	const [steamLang, setSteamLang] = useState<string>('english');

	useEffect(() => {
		const unsub = subscribeSettings(setSettings);
		void getSteamLanguage().then(setSteamLang);
		return unsub;
	}, []);

	const lang = resolveLanguage(settings.language, steamLang);
	const s = getStrings(lang);

	const tooltip = settings.hotkeyEnabled
		? `${s.pluginTitle} (${formatHotkeyLabel(settings.hotkey)})`
		: s.pluginTitle;

	return (
		<button
			type="button"
			className={`sr-lib-btn ${compact ? 'sr-lib-btn--compact' : ''}`}
			title={tooltip}
			aria-label={tooltip}
			onClick={onClick}
		>
			<RouletteIcon />
		</button>
	);
}

/**
 * Mounts the Valve-style Steam Roulette button into the Steam Library sidebar header
 * and manages opening/closing the in-window Roulette and Settings modals.
 */
export function attachToLibraryWindow(doc: Document): () => void {
	const win = doc.defaultView ?? window;
	injectRouletteStyles(doc);

	let btnMounted: { host: HTMLElement; root: ReactRoot } | null = null;
	let modalMounted: { host: HTMLElement; root: ReactRoot } | null = null;
	let settingsModalMounted: { host: HTMLElement; root: ReactRoot } | null = null;
	let updateModalMounted: { host: HTMLElement; root: ReactRoot } | null = null;
	let disposed = false;

	const closeUpdateModal = () => {
		if (!updateModalMounted) return;
		try {
			updateModalMounted.root.unmount();
		} catch {
			// Ignore unmount error
		}
		updateModalMounted.host.remove();
		updateModalMounted = null;
	};

	const openUpdateModal = (update: AvailableUpdate) => {
		if (disposed || updateModalMounted || modalMounted || settingsModalMounted) return;
		const host = doc.createElement('div');
		host.id = UPDATE_MODAL_HOST_ID;
		doc.body.appendChild(host);
		updateModalMounted = {
			host,
			root: mountReactIntoHost(
				host,
				<UpdateModal
					ownerWindow={win}
					update={update}
					onUpdate={() => {
						openExternalReleaseUrl(update.url, win);
						closeUpdateModal();
					}}
					onLater={() => {
						updateSetting('dismissedUpdateVersion', update.version);
						closeUpdateModal();
					}}
					onDismissSession={closeUpdateModal}
				/>,
			),
		};
	};

	const closeModal = () => {
		if (!modalMounted) return;
		try {
			modalMounted.root.unmount();
		} catch {
			// Ignore unmount error on window close
		}
		modalMounted.host.remove();
		modalMounted = null;
	};

	const closeSettingsModal = () => {
		if (!settingsModalMounted) return;
		try {
			settingsModalMounted.root.unmount();
		} catch {
			// Ignore unmount error
		}
		settingsModalMounted.host.remove();
		settingsModalMounted = null;
	};

	const openModal = (forceOpen = false) => {
		closeUpdateModal();
		closeSettingsModal();
		if (modalMounted) {
			if (!forceOpen) closeModal();
			return;
		}
		const host = doc.createElement('div');
		host.id = MODAL_HOST_ID;
		doc.body.appendChild(host);
		modalMounted = {
			host,
			root: mountReactIntoHost(host, <RouletteModal ownerWindow={win} onClose={closeModal} />),
		};
		try {
			win.focus();
		} catch {
			// Ignore focus restrictions
		}
	};

	const openSettingsModal = () => {
		closeUpdateModal();
		closeModal();
		if (settingsModalMounted) return;
		const host = doc.createElement('div');
		host.id = SETTINGS_MODAL_HOST_ID;
		doc.body.appendChild(host);
		settingsModalMounted = {
			host,
			root: mountReactIntoHost(
				host,
				<SettingsModal
					ownerWindow={win}
					onClose={closeSettingsModal}
					onOpenRoulette={() => openModal(true)}
				/>,
			),
		};
		try {
			win.focus();
		} catch {
			// Ignore focus restrictions
		}
	};

	activeMainWindowOpener = () => openModal(true);
	activeMainSettingsOpener = openSettingsModal;

	const unmountButton = () => {
		if (!btnMounted) return;
		try {
			btnMounted.root.unmount();
		} catch {
			// Ignore unmount error
		}
		btnMounted.host.remove();
		btnMounted = null;
	};

	const scanAndMount = () => {
		if (getSettings().hideLibraryButton) {
			unmountButton();
			return;
		}

		let targetContainer: HTMLElement | null = null;
		let compact = false;

		const headerCls = findHeaderClasses();
		if (headerCls && headerCls.GameListHomeAndSearch) {
			targetContainer = (doc.getElementsByClassName(headerCls.GameListHomeAndSearch)[0] as HTMLElement | undefined) ?? null;
		}

		if (!targetContainer) {
			targetContainer = findSidebarHeaderStructurally(doc);
		}

		if (!targetContainer) {
			const filterCls = findFilterBarClasses();
			if (filterCls && filterCls.ViewFiltersBar && filterCls.Filters) {
				const bar = doc.getElementsByClassName(filterCls.ViewFiltersBar)[0] as HTMLElement | undefined;
				targetContainer = (bar?.getElementsByClassName(filterCls.Filters)[0] as HTMLElement | undefined) ?? null;
				compact = true;
			}
		}

		if (!targetContainer) {
			unmountButton();
			return;
		}

		if (btnMounted && targetContainer.contains(btnMounted.host)) {
			return;
		}

		unmountButton();
		const host = doc.createElement('div');
		host.id = BUTTON_HOST_ID;
		host.className = 'sr-lib-btn-host';
		targetContainer.appendChild(host);
		btnMounted = {
			host,
			root: mountReactIntoHost(host, <LibraryTriggerButton compact={compact} onClick={() => openModal(false)} />),
		};
	};

	let timer: ReturnType<typeof setTimeout> | null = null;
	const scheduleScan = () => {
		if (timer !== null) return;
		timer = setTimeout(() => {
			timer = null;
			scanAndMount();
		}, 200);
	};

	const unsubSettings = subscribeSettings(() => {
		scanAndMount();
	});

	// Global Steam desktop hotkey (customizable in settings, matches physical key code on RU/EN layouts)
	const onGlobalKeyDown = (ev: KeyboardEvent) => {
		if (hotkeyRecordingSuspended) return;
		const cur = getSettings();
		if (!cur.hotkeyEnabled || ev.repeat) return;
		if (!matchesHotkeyEvent(ev, cur.hotkey)) return;
		const target = ev.target as HTMLElement | null;
		const tag = target?.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
			return;
		}
		ev.preventDefault();
		ev.stopPropagation();
		openModal(false);
	};
	win.addEventListener('keydown', onGlobalKeyDown, true);

	const observer = new MutationObserver(scheduleScan);
	observer.observe(doc.body, { childList: true, subtree: true });
	scanAndMount();

	// Once per Steam session, check anonymously whether a newer stable release exists
	let updateTimer: ReturnType<typeof setTimeout> | null = null;
	if (!updateCheckStartedThisSession) {
		updateCheckStartedThisSession = true;
		updateTimer = setTimeout(() => {
			updateTimer = null;
			if (disposed || !getSettings().checkUpdates) return;
			void checkForAvailableUpdate(CURRENT_VERSION).then((update) => {
				if (disposed || !update) return;
				if (!shouldShowUpdatePrompt(update, getSettings())) return;
				openUpdateModal(update);
			});
		}, UPDATE_CHECK_DELAY_MS);
	}

	return () => {
		disposed = true;
		if (updateTimer !== null) clearTimeout(updateTimer);
		if (activeMainWindowOpener) activeMainWindowOpener = null;
		if (activeMainSettingsOpener) activeMainSettingsOpener = null;
		win.removeEventListener('keydown', onGlobalKeyDown, true);
		unsubSettings();
		observer.disconnect();
		if (timer !== null) clearTimeout(timer);
		closeUpdateModal();
		closeModal();
		closeSettingsModal();
		unmountButton();
		removeRouletteStyles(doc);
	};
}
