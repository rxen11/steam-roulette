import { DialogButton, Field, Toggle } from 'millennium';
import { useEffect, useState } from 'react';
import {
	DEFAULT_HOTKEY,
	captureHotkeyFromEvent,
	formatHotkeyLabel,
	isModifierCode,
} from '../core/hotkey.ts';
import { getReviewTierLabel, getStrings, resolveLanguage } from '../core/i18n.ts';
import { clearExcludedAppIds, getSettings, subscribeSettings, updateSetting } from '../core/settings.ts';
import { getSteamLanguage } from '../core/steam.ts';
import type { LanguagePref, ReviewTier, RouletteSettings } from '../core/types.ts';
import { setHotkeyRecordingSuspended } from './LibraryButton.tsx';

const LANG_ORDER: LanguagePref[] = ['auto', 'ru', 'en'];
const REVIEW_ORDER: ReviewTier[] = ['any', 'positive', 'very_positive'];

export function SettingsPanel() {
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
		window.addEventListener('keydown', onKeyDown, true);
		return () => {
			setHotkeyRecordingSuspended(false);
			window.removeEventListener('keydown', onKeyDown, true);
		};
	}, [recordingHotkey]);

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
		<>
			<Field label={s.settingShowButtonLabel} description={s.settingShowButtonDesc} bottomSeparator="standard">
				<Toggle
					value={!settings.hideLibraryButton}
					onChange={(val) => updateSetting('hideLibraryButton', !Boolean(val))}
				/>
			</Field>

			<Field label={s.settingHotkeyLabel} description={s.settingHotkeyDesc} bottomSeparator="standard">
				<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
					<DialogButton
						onClick={() => setRecordingHotkey((v) => !v)}
						style={{ minWidth: '124px' }}
					>
						{recordingHotkey ? s.settingHotkeyPressPrompt : formatHotkeyLabel(settings.hotkey)}
					</DialogButton>
					{settings.hotkey !== DEFAULT_HOTKEY && !recordingHotkey && (
						<DialogButton
							onClick={() => updateSetting('hotkey', DEFAULT_HOTKEY)}
							style={{ minWidth: '64px' }}
						>
							{s.excludedReset}
						</DialogButton>
					)}
					<Toggle
						value={settings.hotkeyEnabled}
						onChange={(val) => {
							setRecordingHotkey(false);
							updateSetting('hotkeyEnabled', Boolean(val));
						}}
					/>
				</div>
			</Field>

			<Field
				label={s.settingInstalledOnlyLabel}
				description={s.settingInstalledOnlyDesc}
				bottomSeparator="standard"
			>
				<Toggle
					value={settings.installedOnly}
					onChange={(val) => updateSetting('installedOnly', Boolean(val))}
				/>
			</Field>

			<Field label={s.settingReviewLabel} description={s.settingReviewDesc} bottomSeparator="standard">
				<DialogButton onClick={cycleReviewTier} style={{ minWidth: '156px' }}>
					{getReviewTierLabel(settings.minReviewTier, s)}
				</DialogButton>
			</Field>

			<Field label={s.settingHideF2pLabel} description={s.settingHideF2pDesc} bottomSeparator="standard">
				<Toggle
					value={settings.hideFreeToPlay}
					onChange={(val) => updateSetting('hideFreeToPlay', Boolean(val))}
				/>
			</Field>

			<Field label={s.settingFamilyLabel} description={s.settingFamilyDesc} bottomSeparator="standard">
				<Toggle
					value={settings.includeFamilySharing}
					onChange={(val) => updateSetting('includeFamilySharing', Boolean(val))}
				/>
			</Field>

			<Field label={s.settingHiddenLabel} description={s.settingHiddenDesc} bottomSeparator="standard">
				<Toggle
					value={settings.includeHidden}
					onChange={(val) => updateSetting('includeHidden', Boolean(val))}
				/>
			</Field>

			<Field
				label={s.settingExcludedLabel}
				description={
					settings.excludedAppIds.length > 0
						? s.settingExcludedDesc(settings.excludedAppIds.length)
						: s.settingExcludedEmpty
				}
				bottomSeparator="standard"
			>
				<DialogButton
					disabled={settings.excludedAppIds.length === 0}
					onClick={clearExcludedAppIds}
					style={{ minWidth: '140px' }}
				>
					{s.excludedReset}
				</DialogButton>
			</Field>

			<Field label={s.settingSoundLabel} description={s.settingSoundDesc} bottomSeparator="standard">
				<Toggle
					value={settings.soundEnabled}
					onChange={(val) => updateSetting('soundEnabled', Boolean(val))}
				/>
			</Field>

			<Field label={s.settingLangLabel} description={s.settingLangDesc} bottomSeparator="none">
				<DialogButton onClick={cycleLanguage} style={{ minWidth: '140px' }}>
					{langLabel}
				</DialogButton>
			</Field>
		</>
	);
}
