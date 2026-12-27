import { useEffect, useState } from 'react';
import {
	DEFAULT_HOTKEY,
	captureHotkeyFromEvent,
	formatHotkeyLabel,
	isModifierCode,
} from '../core/hotkey.ts';
import { getReviewTierLabel, getStrings, resolveLanguage } from '../core/i18n.ts';
import { clearExcludedAppIds, getSettings, subscribeSettings, updateSetting } from '../core/settings.ts';
import {
	getSteamLanguage,
	measureSteamWindowControlsCutout,
	type WindowControlsCutout,
} from '../core/steam.ts';
import type { LanguagePref, ReviewTier, RouletteSettings } from '../core/types.ts';
import { CloseIcon, RefreshIcon, RouletteIcon } from './icons.tsx';
import { setHotkeyRecordingSuspended } from './LibraryButton.tsx';

interface SettingsModalProps {
	ownerWindow: Window;
	onClose: () => void;
	onOpenRoulette: () => void;
}

const LANG_ORDER: LanguagePref[] = ['auto', 'ru', 'en'];
const REVIEW_ORDER: ReviewTier[] = ['any', 'positive', 'very_positive'];

function ModalToggle({ checked, onChange }: { checked: boolean; onChange: (val: boolean) => void }) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			className={`sr-sm-toggle ${checked ? 'sr-sm-toggle--on' : ''}`}
			onClick={() => onChange(!checked)}
		/>
	);
}

export function SettingsModal({ ownerWindow, onClose, onOpenRoulette }: SettingsModalProps) {
	const [settings, setSettings] = useState<RouletteSettings>(() => getSettings());
	const [steamLang, setSteamLang] = useState<string>('english');
	const [recordingHotkey, setRecordingHotkey] = useState(false);
	const [controlsCutout, setControlsCutout] = useState<WindowControlsCutout>(() =>
		measureSteamWindowControlsCutout(ownerWindow.document),
	);

	useEffect(() => {
		const updateCutout = () =>
			setControlsCutout(measureSteamWindowControlsCutout(ownerWindow.document));
		updateCutout();
		ownerWindow.addEventListener('resize', updateCutout);
		return () => ownerWindow.removeEventListener('resize', updateCutout);
	}, [ownerWindow]);

	useEffect(() => {
		const unsub = subscribeSettings(setSettings);
		void getSteamLanguage().then(setSteamLang);
		return unsub;
	}, []);

	useEffect(() => {
		setHotkeyRecordingSuspended(recordingHotkey);
		return () => setHotkeyRecordingSuspended(false);
	}, [recordingHotkey]);

	useEffect(() => {
		const onKeyDown = (ev: KeyboardEvent) => {
			if (recordingHotkey) {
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
				return;
			}
			if (ev.key === 'Escape') {
				ev.preventDefault();
				ev.stopPropagation();
				onClose();
			}
		};
		ownerWindow.addEventListener('keydown', onKeyDown, true);
		return () => ownerWindow.removeEventListener('keydown', onKeyDown, true);
	}, [onClose, ownerWindow, recordingHotkey]);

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
		<div
			className="sr-backdrop"
			style={{
				['--sr-ctrl-w' as string]: `${controlsCutout.width}px`,
				['--sr-ctrl-h' as string]: `${controlsCutout.height}px`,
			}}
			role="dialog"
			aria-modal="true"
			aria-label={s.settingsTitle}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div className="sr-modal sr-modal--settings">
				<div className="sr-header">
					<div className="sr-title-group">
						<div className="sr-logo-badge">
							<RouletteIcon />
						</div>
						<div className="sr-title-text">
							<h2 className="sr-title">{s.settingsTitle}</h2>
							<p className="sr-stats">{s.settingsSubtitle}</p>
						</div>
					</div>
					<div className="sr-header-actions">
						<button type="button" className="sr-icon-btn" title={s.closeTooltip} onClick={onClose}>
							<CloseIcon />
						</button>
					</div>
				</div>

				<div className="sr-sm-body">
					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingShowButtonLabel}</div>
							<div className="sr-sm-desc">{s.settingShowButtonDesc}</div>
						</div>
						<ModalToggle
							checked={!settings.hideLibraryButton}
							onChange={(val) => updateSetting('hideLibraryButton', !val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingHotkeyLabel}</div>
							<div className="sr-sm-desc">{s.settingHotkeyDesc}</div>
						</div>
						<div className="sr-hotkey-controls">
							<button
								type="button"
								className={`sr-hotkey-btn ${recordingHotkey ? 'sr-hotkey-btn--recording' : ''}`}
								title={s.settingHotkeyChangeTooltip}
								onClick={() => setRecordingHotkey((v) => !v)}
							>
								{recordingHotkey ? s.settingHotkeyPressPrompt : formatHotkeyLabel(settings.hotkey)}
							</button>
							{settings.hotkey !== DEFAULT_HOTKEY && !recordingHotkey && (
								<button
									type="button"
									className="sr-hotkey-reset"
									title={s.settingHotkeyResetTooltip}
									aria-label={s.settingHotkeyResetTooltip}
									onClick={() => updateSetting('hotkey', DEFAULT_HOTKEY)}
								>
									<RefreshIcon />
								</button>
							)}
							<ModalToggle
								checked={settings.hotkeyEnabled}
								onChange={(val) => {
									setRecordingHotkey(false);
									updateSetting('hotkeyEnabled', val);
								}}
							/>
						</div>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingInstalledOnlyLabel}</div>
							<div className="sr-sm-desc">{s.settingInstalledOnlyDesc}</div>
						</div>
						<ModalToggle
							checked={settings.installedOnly}
							onChange={(val) => updateSetting('installedOnly', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingOpenNowLabel}</div>
							<div className="sr-sm-desc">{s.settingOpenNowDesc}</div>
						</div>
						<button
							type="button"
							className="sr-btn sr-btn--spin"
							onClick={() => {
								onClose();
								onOpenRoulette();
							}}
						>
							<RouletteIcon />
							<span>{s.settingOpenNowBtn}</span>
						</button>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingReviewLabel}</div>
							<div className="sr-sm-desc">{s.settingReviewDesc}</div>
						</div>
						<button type="button" className="sr-btn sr-btn--secondary" onClick={cycleReviewTier}>
							{getReviewTierLabel(settings.minReviewTier, s)}
						</button>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingHideF2pLabel}</div>
							<div className="sr-sm-desc">{s.settingHideF2pDesc}</div>
						</div>
						<ModalToggle
							checked={settings.hideFreeToPlay}
							onChange={(val) => updateSetting('hideFreeToPlay', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingFamilyLabel}</div>
							<div className="sr-sm-desc">{s.settingFamilyDesc}</div>
						</div>
						<ModalToggle
							checked={settings.includeFamilySharing}
							onChange={(val) => updateSetting('includeFamilySharing', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingHiddenLabel}</div>
							<div className="sr-sm-desc">{s.settingHiddenDesc}</div>
						</div>
						<ModalToggle
							checked={settings.includeHidden}
							onChange={(val) => updateSetting('includeHidden', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingExcludedLabel}</div>
							<div className="sr-sm-desc">
								{settings.excludedAppIds.length > 0
									? s.settingExcludedDesc(settings.excludedAppIds.length)
									: s.settingExcludedEmpty}
							</div>
						</div>
						<button
							type="button"
							className="sr-btn sr-btn--secondary"
							disabled={settings.excludedAppIds.length === 0}
							onClick={clearExcludedAppIds}
						>
							{s.excludedReset}
						</button>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingSoundLabel}</div>
							<div className="sr-sm-desc">{s.settingSoundDesc}</div>
						</div>
						<ModalToggle
							checked={settings.soundEnabled}
							onChange={(val) => updateSetting('soundEnabled', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingCheckUpdatesLabel}</div>
							<div className="sr-sm-desc">{s.settingCheckUpdatesDesc}</div>
						</div>
						<ModalToggle
							checked={settings.checkUpdates}
							onChange={(val) => updateSetting('checkUpdates', val)}
						/>
					</div>

					<div className="sr-sm-row">
						<div className="sr-sm-info">
							<div className="sr-sm-label">{s.settingLangLabel}</div>
							<div className="sr-sm-desc">{s.settingLangDesc}</div>
						</div>
						<button type="button" className="sr-btn sr-btn--secondary" onClick={cycleLanguage}>
							{langLabel}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
