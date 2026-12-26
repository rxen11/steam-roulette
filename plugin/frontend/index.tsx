import { definePlugin, Millennium } from 'millennium';
import { disposeSettings, initSettings } from './core/settings.ts';
import { getAllExistingPopups, getExistingMainWindow, type PopupContext } from './core/steam.ts';
import { RouletteIcon } from './ui/icons.tsx';
import { attachToLibraryWindow } from './ui/LibraryButton.tsx';
import { SettingsPanel } from './ui/SettingsPanel.tsx';
import { attachToSteamRootMenu } from './ui/SteamMenuHook.tsx';
import { attachToSteamSettingsWindow } from './ui/SteamSettingsTab.tsx';

const MAIN_WINDOW_PREFIX = 'SP Desktop_';
const STEAM_ROOT_MENU_TITLE = 'Steam Root Menu';

const teardowns = new Map<Document, () => void>();

function isSteamRootMenu(context: PopupContext, doc: Document): boolean {
	const title = context.m_strTitle ?? doc.title ?? '';
	const name = context.m_strName ?? '';
	return title === STEAM_ROOT_MENU_TITLE || name.includes(STEAM_ROOT_MENU_TITLE);
}

function attachNonMainPopup(context: PopupContext, doc: Document): () => void {
	if (isSteamRootMenu(context, doc)) {
		return attachToSteamRootMenu(doc);
	}

	let innerStop: (() => void) | null = null;
	const stopSettings = attachToSteamSettingsWindow(doc);

	// In case Steam sets document.title = "Steam Root Menu" shortly after window creation
	const titleTimer = setInterval(() => {
		if (isSteamRootMenu(context, doc)) {
			clearInterval(titleTimer);
			stopSettings();
			innerStop = attachToSteamRootMenu(doc);
		}
	}, 100);
	const stopWatchingTimer = setTimeout(() => clearInterval(titleTimer), 2500);

	return () => {
		clearInterval(titleTimer);
		clearTimeout(stopWatchingTimer);
		stopSettings();
		innerStop?.();
	};
}

function attachContext(context: PopupContext | undefined): void {
	if (!context) return;
	const name = context.m_strName ?? '';
	const win = context.m_popup;
	const doc = win?.document;
	if (!doc?.body || teardowns.has(doc)) return;

	try {
		const stop = name.startsWith(MAIN_WINDOW_PREFIX)
			? attachToLibraryWindow(doc)
			: attachNonMainPopup(context, doc);

		const wrappedStop = () => {
			teardowns.delete(doc);
			stop();
		};
		teardowns.set(doc, wrappedStop);
		win?.addEventListener('unload', wrappedStop, { once: true });
	} catch (err) {
		console.error('[steam-roulette] Failed to attach to popup window:', err);
	}
}

function detachAll(): void {
	for (const stop of Array.from(teardowns.values())) {
		try {
			stop();
		} catch {
			// Ignore teardown errors
		}
	}
	teardowns.clear();
	disposeSettings();
}

export default definePlugin(() => {
	void initSettings();

	Millennium.AddWindowCreateHook?.((ctx: PopupContext) => attachContext(ctx));
	attachContext(getExistingMainWindow());
	for (const popup of getAllExistingPopups()) {
		attachContext(popup);
	}

	return {
		title: 'Steam Roulette',
		icon: <RouletteIcon style={{ width: '16px', height: '16px' }} />,
		content: <SettingsPanel />,
		onDismount: detachAll,
	};
});
