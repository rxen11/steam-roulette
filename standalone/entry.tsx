import { createRoot } from 'react-dom/client';
import { setReactRootFactory } from '../plugin/frontend/core/steam.ts';
import { CURRENT_VERSION } from '../plugin/frontend/core/updates.ts';
import initPlugin from '../plugin/frontend/index.tsx';

declare global {
	interface Window {
		__STEAM_ROULETTE_STANDALONE__?: boolean;
		appStore?: { allApps?: unknown[] };
		g_PopupManager?: {
			GetExistingPopup?: (name: string) => unknown;
			AddPopupCreatedCallback?: (cb: (ctx: unknown) => void) => unknown;
		};
	}
}

function bootstrap(): void {
	if (window.__STEAM_ROULETTE_STANDALONE__) return;
	window.__STEAM_ROULETTE_STANDALONE__ = true;

	// Use our bundled React 19 createRoot whenever SP_REACTDOM is absent (no Millennium)
	setReactRootFactory((container) => createRoot(container));

	let attempts = 0;
	const maxAttempts = 240; // wait up to 60s for Steam SharedJSContext hydration

	const tryMount = () => {
		attempts += 1;
		const ready =
			Boolean(window.appStore && Array.isArray(window.appStore.allApps)) &&
			Boolean(window.g_PopupManager && typeof window.g_PopupManager.GetExistingPopup === 'function');

		if (!ready) {
			if (attempts < maxAttempts) {
				window.setTimeout(tryMount, 250);
			}
			return;
		}

		// Coexistence guard: if Millennium already mounted Steam Roulette, stay dormant
		const mainPopup = window.g_PopupManager?.GetExistingPopup?.('SP Desktop_uid0') as
			| { m_popup?: Window }
			| undefined;
		if (mainPopup?.m_popup?.document?.getElementById('steam-roulette-library-btn')) {
			console.info('[Steam Roulette] Existing plugin instance detected; standalone loader standing by.');
			return;
		}

		try {
			initPlugin();
			console.info(`[Steam Roulette] v${CURRENT_VERSION} active.`);
		} catch (err) {
			console.error('[Steam Roulette] Init failed:', err);
		}
	};

	tryMount();
}

bootstrap();
