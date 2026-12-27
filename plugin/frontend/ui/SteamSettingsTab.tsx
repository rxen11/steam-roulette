import { useEffect, useState } from 'react';
import {
	DEFAULT_HOTKEY,
	captureHotkeyFromEvent,
	formatHotkeyLabel,
	isModifierCode,
} from '../core/hotkey.ts';
import { getReviewTierLabel, getStrings, resolveLanguage } from '../core/i18n.ts';
import { clearExcludedAppIds, getSettings, subscribeSettings, updateSetting } from '../core/settings.ts';
import { getSteamLanguage, mountReactIntoHost, type ReactRoot } from '../core/steam.ts';
import type { LanguagePref, ReviewTier, RouletteSettings } from '../core/types.ts';
import { RefreshIcon, RouletteIcon } from './icons.tsx';
import { openRouletteInMainWindow, setHotkeyRecordingSuspended } from './LibraryButton.tsx';

const SETTINGS_STYLE_ID = 'steam-roulette-settings-page-styles';
const TAB_ID = 'steam-roulette-settings-tab';
const SEP_ID = 'steam-roulette-settings-sep';
const PANEL_ID = 'steam-roulette-settings-panel';

const LANG_ORDER: LanguagePref[] = ['auto', 'ru', 'en'];
const REVIEW_ORDER: ReviewTier[] = ['any', 'positive', 'very_positive'];

const SETTINGS_PAGE_CSS = `
.sr-sp-root {
	width: 100%;
	height: 100%;
	overflow-y: auto;
	padding: 24px 32px 36px;
	box-sizing: border-box;
	font-family: "Motiva Sans", "Segoe UI", Arial, sans-serif;
	color: #dfe3e6;
	user-select: none;
}

.sr-sp-root *,
.sr-sp-root *::before,
.sr-sp-root *::after {
	box-sizing: border-box;
}

.sr-sp-header {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-bottom: 6px;
}

.sr-sp-header-icon {
	width: 24px;
	height: 24px;
	color: #66c0f4;
	flex-shrink: 0;
}

.sr-sp-title {
	margin: 0;
	font-size: 22px;
	font-weight: 700;
	color: #ffffff;
	letter-spacing: 0.01em;
}

.sr-sp-subtitle {
	margin: 0 0 20px;
	font-size: 13px;
	color: #8b929a;
	line-height: 1.45;
}

.sr-sp-list {
	display: flex;
	flex-direction: column;
}

.sr-sp-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20px;
	padding: 14px 0;
	border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.sr-sp-row-info {
	min-width: 0;
	flex: 1;
}

.sr-sp-row-label {
	font-size: 14px;
	font-weight: 500;
	color: #e5e9ee;
	line-height: 1.3;
}

.sr-sp-row-desc {
	margin-top: 3px;
	font-size: 12.5px;
	color: #8b929a;
	line-height: 1.35;
}

.sr-sp-row-ctrl {
	flex-shrink: 0;
	display: flex;
	align-items: center;
}

/* Native Steam Settings toggle switch */
.sr-sp-toggle {
	appearance: none;
	border: none;
	padding: 0;
	width: 44px;
	height: 22px;
	border-radius: 11px;
	background: #23262e;
	box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.55);
	position: relative;
	cursor: pointer;
	transition: background-color 160ms ease;
}

.sr-sp-toggle--on {
	background: #1a9fff;
}

.sr-sp-toggle::after {
	content: "";
	position: absolute;
	top: 2px;
	left: 2px;
	width: 18px;
	height: 18px;
	border-radius: 50%;
	background: #dfe3e6;
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
	transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease;
}

.sr-sp-toggle--on::after {
	transform: translateX(22px);
	background: #ffffff;
}

/* Native Steam Settings buttons */
.sr-sp-btn {
	appearance: none;
	border: none;
	border-radius: 2px;
	background: #3d4450;
	color: #dfe3e6;
	font-family: inherit;
	font-size: 13px;
	font-weight: 500;
	padding: 8px 16px;
	min-width: 148px;
	cursor: pointer;
	transition: background-color 140ms ease, color 140ms ease, filter 140ms ease;
	text-align: center;
}

.sr-sp-btn:hover:not(:disabled) {
	background: #4f5766;
	color: #ffffff;
}

.sr-sp-btn:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

.sr-sp-btn--primary {
	background: linear-gradient(90deg, #06bfff 0%, #2d73ff 100%);
	color: #ffffff;
	font-weight: 600;
}

.sr-sp-btn--primary:hover:not(:disabled) {
	background: linear-gradient(90deg, #06bfff 0%, #2d73ff 100%);
	filter: brightness(1.1);
}

.sr-sp-hotkey-wrap {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.sr-sp-hotkey-btn {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.16);
	border-radius: 2px;
	background: #141820;
	color: #e5e9ee;
	font-family: Consolas, "Segoe UI", monospace;
	font-size: 12.5px;
	font-weight: 600;
	padding: 6px 12px;
	min-width: 112px;
	cursor: pointer;
	text-align: center;
	transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.sr-sp-hotkey-btn:hover {
	background: #1f2633;
	border-color: rgba(102, 192, 244, 0.45);
	color: #ffffff;
}

.sr-sp-hotkey-btn--recording {
	background: rgba(26, 159, 255, 0.2);
	border-color: #1a9fff;
	color: #9ed8ff;
}

.sr-sp-hotkey-reset {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.12);
	border-radius: 2px;
	background: rgba(255, 255, 255, 0.05);
	color: #9aa4b0;
	width: 28px;
	height: 28px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
	transition: background-color 140ms ease, color 140ms ease;
}

.sr-sp-hotkey-reset:hover {
	background: rgba(255, 255, 255, 0.14);
	color: #ffffff;
}

.sr-sp-hotkey-reset svg {
	width: 13px;
	height: 13px;
}
`;

function injectSettingsPageStyles(doc: Document): void {
	if (doc.getElementById(SETTINGS_STYLE_ID)) return;
	const style = doc.createElement('style');
	style.id = SETTINGS_STYLE_ID;
	style.textContent = SETTINGS_PAGE_CSS;
	doc.head.appendChild(style);
}

function SteamSettingsToggle({ checked, onChange }: { checked: boolean; onChange: (val: boolean) => void }) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			className={`sr-sp-toggle ${checked ? 'sr-sp-toggle--on' : ''}`}
			onClick={() => onChange(!checked)}
		/>
	);
}

function SteamSettingsPage({ ownerWindow }: { ownerWindow: Window }) {
	const [settings, setSettings] = useState<RouletteSettings>(() => getSettings());
	const [steamLang, setSteamLang] = useState<string>('english');
	const [recordingHotkey, setRecordingHotkey] = useState(false);

	useEffect(() => {
		const unsub = subscribeSettings(setSettings);
		void getSteamLanguage().then(setSteamLang);
		return unsub;
	}, []);

	useEffect(() => {
		setHotkeyRecordingSuspended(recordingHotkey);
		if (!recordingHotkey) return;
		const onKeyDown = (ev: KeyboardEvent) => {
			ev.preventDefault();
			ev.stopPropagation();
			if (ev.key === 'Escape') {
				setRecordingHotkey(false);
				return;
			}
			if (isModifierCode(ev.code)) return;
			const captured = captureHotkeyFromEvent(ev);
			if (captured) {
				updateSetting('hotkey', captured);
				if (!getSettings().hotkeyEnabled) {
					updateSetting('hotkeyEnabled', true);
				}
				setRecordingHotkey(false);
			}
		};
		ownerWindow.addEventListener('keydown', onKeyDown, true);
		return () => {
			setHotkeyRecordingSuspended(false);
			ownerWindow.removeEventListener('keydown', onKeyDown, true);
		};
	}, [ownerWindow, recordingHotkey]);

	const lang = resolveLanguage(settings.language, steamLang);
	const s = getStrings(lang);

	const langLabel =
		settings.language === 'auto' ? s.langAuto : settings.language === 'ru' ? s.langRu : s.langEn;

	const cycleLanguage = () => {
		const nextIdx = (LANG_ORDER.indexOf(settings.language) + 1) % LANG_ORDER.length;
		updateSetting('language', LANG_ORDER[nextIdx]);
	};

	const cycleReviewTier = () => {
		const nextIdx = (REVIEW_ORDER.indexOf(settings.minReviewTier) + 1) % REVIEW_ORDER.length;
		updateSetting('minReviewTier', REVIEW_ORDER[nextIdx]);
	};

	return (
		<div className="sr-sp-root">
			<div className="sr-sp-header">
				<RouletteIcon className="sr-sp-header-icon" />
				<h2 className="sr-sp-title">{s.settingsTitle}</h2>
			</div>
			<p className="sr-sp-subtitle">{s.settingsSubtitle}</p>

			<div className="sr-sp-list">
				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingShowButtonLabel}</div>
						<div className="sr-sp-row-desc">{s.settingShowButtonDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={!settings.hideLibraryButton}
							onChange={(val) => updateSetting('hideLibraryButton', !val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingHotkeyLabel}</div>
						<div className="sr-sp-row-desc">{s.settingHotkeyDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl sr-sp-hotkey-wrap">
						<button
							type="button"
							className={`sr-sp-hotkey-btn ${recordingHotkey ? 'sr-sp-hotkey-btn--recording' : ''}`}
							title={s.settingHotkeyChangeTooltip}
							onClick={() => setRecordingHotkey((v) => !v)}
						>
							{recordingHotkey ? s.settingHotkeyPressPrompt : formatHotkeyLabel(settings.hotkey)}
						</button>
						{settings.hotkey !== DEFAULT_HOTKEY && !recordingHotkey && (
							<button
								type="button"
								className="sr-sp-hotkey-reset"
								title={s.settingHotkeyResetTooltip}
								aria-label={s.settingHotkeyResetTooltip}
								onClick={() => updateSetting('hotkey', DEFAULT_HOTKEY)}
							>
								<RefreshIcon />
							</button>
						)}
						<SteamSettingsToggle
							checked={settings.hotkeyEnabled}
							onChange={(val) => {
								setRecordingHotkey(false);
								updateSetting('hotkeyEnabled', val);
							}}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingInstalledOnlyLabel}</div>
						<div className="sr-sp-row-desc">{s.settingInstalledOnlyDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={settings.installedOnly}
							onChange={(val) => updateSetting('installedOnly', val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingOpenNowLabel}</div>
						<div className="sr-sp-row-desc">{s.settingOpenNowDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<button
							type="button"
							className="sr-sp-btn sr-sp-btn--primary"
							onClick={openRouletteInMainWindow}
						>
							{s.settingOpenNowBtn}
						</button>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingReviewLabel}</div>
						<div className="sr-sp-row-desc">{s.settingReviewDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<button type="button" className="sr-sp-btn" onClick={cycleReviewTier}>
							{getReviewTierLabel(settings.minReviewTier, s)}
						</button>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingHideF2pLabel}</div>
						<div className="sr-sp-row-desc">{s.settingHideF2pDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={settings.hideFreeToPlay}
							onChange={(val) => updateSetting('hideFreeToPlay', val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingFamilyLabel}</div>
						<div className="sr-sp-row-desc">{s.settingFamilyDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={settings.includeFamilySharing}
							onChange={(val) => updateSetting('includeFamilySharing', val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingHiddenLabel}</div>
						<div className="sr-sp-row-desc">{s.settingHiddenDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={settings.includeHidden}
							onChange={(val) => updateSetting('includeHidden', val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingExcludedLabel}</div>
						<div className="sr-sp-row-desc">
							{settings.excludedAppIds.length > 0
								? s.settingExcludedDesc(settings.excludedAppIds.length)
								: s.settingExcludedEmpty}
						</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<button
							type="button"
							className="sr-sp-btn"
							disabled={settings.excludedAppIds.length === 0}
							onClick={clearExcludedAppIds}
						>
							{s.excludedReset}
						</button>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingSoundLabel}</div>
						<div className="sr-sp-row-desc">{s.settingSoundDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<SteamSettingsToggle
							checked={settings.soundEnabled}
							onChange={(val) => updateSetting('soundEnabled', val)}
						/>
					</div>
				</div>

				<div className="sr-sp-row">
					<div className="sr-sp-row-info">
						<div className="sr-sp-row-label">{s.settingLangLabel}</div>
						<div className="sr-sp-row-desc">{s.settingLangDesc}</div>
					</div>
					<div className="sr-sp-row-ctrl">
						<button type="button" className="sr-sp-btn" onClick={cycleLanguage}>
							{langLabel}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

const ROULETTE_SVG_MARKUP = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="3" x2="12" y2="9"/><line x1="12" y1="15" x2="12" y2="21"/><line x1="3" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="21" y2="12"/><line x1="5.64" y1="5.64" x2="9.88" y2="9.88"/><line x1="14.12" y1="14.12" x2="18.36" y2="18.36"/><line x1="18.36" y1="5.64" x2="14.12" y2="9.88"/><line x1="9.88" y1="14.12" x2="5.64" y2="18.36"/></svg>`;

/**
 * Watches a popup window; if it is Steam's native Settings dialog (identified across all languages
 * by the vertical sidebar tablist containing `/settings/library`), injects a native-looking
 * "Steam Roulette" category tab and settings page without touching Millennium or other Steam tabs.
 */
export function attachToSteamSettingsWindow(doc: Document): () => void {
	let mountedPanel: { host: HTMLElement; root: ReactRoot } | null = null;
	let tabEl: HTMLElement | null = null;
	let sepEl: HTMLElement | null = null;
	let tablistEl: HTMLElement | null = null;
	let activeClassNames: string[] = [];
	let hiddenSteamTab: HTMLElement | null = null;
	let isActive = false;
	let isDisposed = false;

	const restoreSteamPanels = () => {
		const hiddenPanels = doc.querySelectorAll<HTMLElement>('[data-sr-hidden="1"]');
		for (const el of hiddenPanels) {
			el.style.display = '';
			el.removeAttribute('data-sr-hidden');
		}
		if (hiddenSteamTab && activeClassNames.length > 0) {
			for (const cls of activeClassNames) hiddenSteamTab.classList.add(cls);
			hiddenSteamTab.setAttribute('aria-selected', 'true');
		}
		hiddenSteamTab = null;
	};

	const deactivateOurTab = () => {
		if (!isActive) return;
		isActive = false;
		if (tabEl) {
			for (const cls of activeClassNames) tabEl.classList.remove(cls);
			tabEl.setAttribute('aria-selected', 'false');
		}
		if (mountedPanel) {
			mountedPanel.host.style.display = 'none';
		}
		restoreSteamPanels();
	};

	const activateOurTab = () => {
		if (!tablistEl || !tabEl) return;

		// Detect active class dynamically from whichever Steam tab is currently selected
		const currentActive = tablistEl.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
		const sampleInactive = Array.from(tablistEl.querySelectorAll<HTMLElement>('[role="tab"]')).find(
			(el) => el !== tabEl && el !== currentActive,
		);
		if (currentActive && currentActive !== tabEl && sampleInactive) {
			const inactiveSet = new Set(Array.from(sampleInactive.classList));
			const diff = Array.from(currentActive.classList).filter((c) => !inactiveSet.has(c));
			if (diff.length > 0) activeClassNames = diff;
		}

		// Remember and visually deselect Steam's active tab
		if (currentActive && currentActive !== tabEl) {
			hiddenSteamTab = currentActive;
			for (const cls of activeClassNames) currentActive.classList.remove(cls);
			currentActive.setAttribute('aria-selected', 'false');
		}

		for (const cls of activeClassNames) tabEl.classList.add(cls);
		tabEl.setAttribute('aria-selected', 'true');

		// Hide Steam's active tabpanel and show our native-styled page inside the same column
		const steamPanel = doc.querySelector<HTMLElement>('[role="tabpanel"]');
		const contentColumn = steamPanel?.parentElement;
		if (steamPanel && contentColumn) {
			steamPanel.style.display = 'none';
			steamPanel.setAttribute('data-sr-hidden', '1');

			if (!mountedPanel || !contentColumn.contains(mountedPanel.host)) {
				if (mountedPanel) {
					try {
						mountedPanel.root.unmount();
					} catch {
						// Ignore
					}
					mountedPanel.host.remove();
				}
				injectSettingsPageStyles(doc);
				const host = doc.createElement('div');
				host.id = PANEL_ID;
				host.style.width = '100%';
				host.style.height = '100%';
				host.style.flex = '1';
				host.style.minHeight = '0';
				host.style.overflow = 'hidden';
				contentColumn.appendChild(host);
				mountedPanel = {
					host,
					root: mountReactIntoHost(host, <SteamSettingsPage ownerWindow={doc.defaultView ?? window} />),
				};
			} else {
				mountedPanel.host.style.display = 'block';
			}
		}

		isActive = true;
	};

	const onTablistClick = (ev: MouseEvent) => {
		const target = ev.target as HTMLElement | null;
		const clickedTab = target?.closest?.('[role="tab"]') as HTMLElement | null;
		if (!clickedTab || clickedTab === tabEl) return;
		deactivateOurTab();
	};

	const tryInject = (): boolean => {
		if (isDisposed) return true;
		const list = doc.querySelector<HTMLElement>('[role="tablist"][aria-orientation="vertical"]');
		if (!list) return false;

		// Confirm this is Steam's official Settings window (language-independent route suffix check)
		const libTab = list.querySelector<HTMLElement>('[role="tab"][id$="/settings/library"]');
		if (!libTab) return false;

		if (doc.getElementById(TAB_ID)) return true;

		const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
		const inactiveTab = tabs.find((el) => el.getAttribute('aria-selected') !== 'true') ?? libTab;
		const activeTab = tabs.find((el) => el.getAttribute('aria-selected') === 'true');
		if (activeTab && inactiveTab && activeTab !== inactiveTab) {
			const baseSet = new Set(Array.from(inactiveTab.classList));
			activeClassNames = Array.from(activeTab.classList).filter((c) => !baseSet.has(c));
		}

		// Clone native separator styling if present
		const existingSep = list.querySelector<HTMLElement>('[role="separator"]');
		if (existingSep) {
			const sep = doc.createElement('div');
			sep.id = SEP_ID;
			sep.setAttribute('role', 'separator');
			sep.className = existingSep.className;
			list.appendChild(sep);
			sepEl = sep;
		}

		// Clone native sidebar tab styling (Icon + Title structure from chunk~1fa4b8f2ff.js)
		const item = doc.createElement('div');
		item.id = TAB_ID;
		item.setAttribute('role', 'tab');
		item.setAttribute('aria-selected', 'false');
		item.className = inactiveTab.className;
		item.style.cursor = 'pointer';

		const iconDiv = doc.createElement('div');
		if (inactiveTab.children[0]) {
			iconDiv.className = (inactiveTab.children[0] as HTMLElement).className;
		}
		iconDiv.innerHTML = ROULETTE_SVG_MARKUP;

		const titleDiv = doc.createElement('div');
		if (inactiveTab.children[1]) {
			titleDiv.className = (inactiveTab.children[1] as HTMLElement).className;
		}
		titleDiv.textContent = 'Steam Roulette';

		item.appendChild(iconDiv);
		item.appendChild(titleDiv);
		item.addEventListener('click', (e) => {
			e.stopPropagation();
			activateOurTab();
		});

		list.appendChild(item);
		list.addEventListener('click', onTablistClick, true);

		tablistEl = list;
		tabEl = item;
		return true;
	};

	const observer = new MutationObserver(() => {
		if (tryInject()) {
			observer.disconnect();
		}
	});

	if (!tryInject()) {
		observer.observe(doc.body, { childList: true, subtree: true });
		// Stop watching non-settings popups (chat, dialogs, etc.) after 3 seconds
		setTimeout(() => observer.disconnect(), 3000);
	}

	return () => {
		isDisposed = true;
		observer.disconnect();
		deactivateOurTab();
		if (tablistEl) {
			tablistEl.removeEventListener('click', onTablistClick, true);
			tablistEl = null;
		}
		if (mountedPanel) {
			try {
				mountedPanel.root.unmount();
			} catch {
				// Ignore
			}
			mountedPanel.host.remove();
			mountedPanel = null;
		}
		tabEl?.remove();
		tabEl = null;
		sepEl?.remove();
		sepEl = null;
		doc.getElementById(SETTINGS_STYLE_ID)?.remove();
	};
}
