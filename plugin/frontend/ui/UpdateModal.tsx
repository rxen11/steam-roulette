import { useEffect, useState } from 'react';
import { getStrings, resolveLanguage } from '../core/i18n.ts';
import { getSettings, subscribeSettings } from '../core/settings.ts';
import {
	getSteamLanguage,
	measureSteamWindowControlsCutout,
	type WindowControlsCutout,
} from '../core/steam.ts';
import type { RouletteSettings } from '../core/types.ts';
import { CURRENT_VERSION, type AvailableUpdate } from '../core/updates.ts';
import { CloseIcon, InstallIcon, RouletteIcon } from './icons.tsx';

interface UpdateModalProps {
	ownerWindow: Window;
	update: AvailableUpdate;
	onUpdate: () => void;
	onLater: () => void;
	onDismissSession: () => void;
}

export function UpdateModal({
	ownerWindow,
	update,
	onUpdate,
	onLater,
	onDismissSession,
}: UpdateModalProps) {
	const [settings, setSettings] = useState<RouletteSettings>(() => getSettings());
	const [steamLang, setSteamLang] = useState<string>('english');
	const [controlsCutout, setControlsCutout] = useState<WindowControlsCutout>(() =>
		measureSteamWindowControlsCutout(ownerWindow.document),
	);

	useEffect(() => {
		const unsub = subscribeSettings(setSettings);
		void getSteamLanguage().then(setSteamLang);
		const updateCutout = () =>
			setControlsCutout(measureSteamWindowControlsCutout(ownerWindow.document));
		updateCutout();
		ownerWindow.addEventListener('resize', updateCutout);
		return () => {
			ownerWindow.removeEventListener('resize', updateCutout);
			unsub();
		};
	}, [ownerWindow]);

	useEffect(() => {
		const onKeyDown = (ev: KeyboardEvent) => {
			if (ev.key === 'Escape') {
				ev.preventDefault();
				ev.stopPropagation();
				onDismissSession();
			}
		};
		ownerWindow.addEventListener('keydown', onKeyDown, true);
		return () => ownerWindow.removeEventListener('keydown', onKeyDown, true);
	}, [onDismissSession, ownerWindow]);

	const lang = resolveLanguage(settings.language, steamLang);
	const s = getStrings(lang);

	return (
		<div
			className="sr-backdrop"
			style={{
				['--sr-ctrl-w' as string]: `${controlsCutout.width}px`,
				['--sr-ctrl-h' as string]: `${controlsCutout.height}px`,
			}}
			role="dialog"
			aria-modal="true"
			aria-label={s.updateAvailableTitle}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onDismissSession();
			}}
		>
			<div className="sr-modal sr-modal--update">
				<div className="sr-header">
					<div className="sr-title-group">
						<div className="sr-logo-badge">
							<RouletteIcon />
						</div>
						<div className="sr-title-text">
							<h2 className="sr-title">{s.updateAvailableTitle}</h2>
							<p className="sr-stats">
								{s.updateAvailableVersions(CURRENT_VERSION, update.version)}
							</p>
						</div>
					</div>
					<div className="sr-header-actions">
						<button
							type="button"
							className="sr-icon-btn"
							title={s.closeTooltip}
							onClick={onDismissSession}
						>
							<CloseIcon />
						</button>
					</div>
				</div>

				<div className="sr-update-body">
					<p className="sr-update-desc">{s.updateAvailableDesc}</p>
					<div className="sr-update-actions">
						<button type="button" className="sr-btn sr-btn--secondary" onClick={onLater}>
							{s.updateLaterButton}
						</button>
						<button type="button" className="sr-btn sr-btn--install" onClick={onUpdate}>
							<InstallIcon />
							<span>{s.updateNowButton}</span>
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
