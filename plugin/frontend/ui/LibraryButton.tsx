import { findClassModule } from 'millennium';
import { useEffect, useState } from 'react';
import { formatHotkeyLabel, matchesHotkeyEvent } from '../core/hotkey.ts';
import { getStrings, resolveLanguage } from '../core/i18n.ts';
import { getSettings, subscribeSettings } from '../core/settings.ts';
import { getSteamLanguage, mountReactIntoHost, type ReactRoot } from '../core/steam.ts';
import type { RouletteSettings } from '../core/types.ts';
import { RouletteIcon } from './icons.tsx';
import { RouletteModal } from './RouletteModal.tsx';
import { SettingsModal } from './SettingsModal.tsx';
import { injectRouletteStyles, removeRouletteStyles } from './styles.ts';

const BUTTON_HOST_ID = 'steam-roulette-library-btn';
const MODAL_HOST_ID = 'steam-roulette-modal-root';
const SETTINGS_MODAL_HOST_ID = 'steam-roulette-settings-modal-root';

let activeMainWindowOpener: (() => void) | null = null;
let activeMainSettingsOpener: (() => void) | null = null;
let hotkeyRecordingSuspended = false;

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
		if (headerCls) {
			targetContainer = doc.querySelector<HTMLElement>(`.${headerCls.GameListHomeAndSearch}`);
		}

		if (!targetContainer) {
			const filterCls = findFilterBarClasses();
			if (filterCls) {
				targetContainer = doc.querySelector<HTMLElement>(`.${filterCls.ViewFiltersBar} > .${filterCls.Filters}`);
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

	return () => {
		if (activeMainWindowOpener) activeMainWindowOpener = null;
		if (activeMainSettingsOpener) activeMainSettingsOpener = null;
		win.removeEventListener('keydown', onGlobalKeyDown, true);
		unsubSettings();
		observer.disconnect();
		if (timer !== null) clearTimeout(timer);
		closeModal();
		closeSettingsModal();
		unmountButton();
		removeRouletteStyles(doc);
	};
}
