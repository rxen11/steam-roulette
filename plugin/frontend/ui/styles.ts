const STYLE_ID = 'steam-roulette-styles';

export const CARD_WIDTH = 152;
export const CARD_HEIGHT = 228;
export const CARD_GAP = 12;

export const REEL_CARD_WIDTH = 140;
export const REEL_CARD_HEIGHT = 210;
export const REEL_CARD_GAP = 10;

export const STEAM_ROULETTE_CSS = `
/* Native Valve-style sidebar button — matched pixel-for-pixel to Steam's 32x32 CollectionsButton */
.sr-lib-btn-host {
	flex: 0 0 auto;
	display: flex;
	align-items: flex-start;
	margin-inline-start: 4px;
}

.sr-lib-btn {
	appearance: none;
	border: 1px solid transparent;
	outline: none;
	box-sizing: border-box;
	width: 32px;
	height: 32px;
	padding: 0;
	border-radius: 2px;
	background-color: #25272d;
	color: #7c828c;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	transition: background-color 160ms ease-in-out, color 160ms ease-in-out, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
	user-select: none;
}

.sr-lib-btn:hover {
	background-color: #3e4047;
	color: #ffffff;
}

.sr-lib-btn:active {
	background-color: #4c505b;
	color: #ffffff;
	transform: scale(0.94);
}

.sr-lib-btn svg {
	width: 25px;
	height: 25px;
	flex-shrink: 0;
	transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-lib-btn:hover svg {
	transform: rotate(90deg);
}

.sr-lib-btn--compact {
	width: 22px;
	height: 22px;
	background: transparent;
}

.sr-lib-btn--compact:hover {
	background: rgba(255, 255, 255, 0.1);
}

.sr-lib-btn--compact svg {
	width: 18px;
	height: 18px;
}

/* Keyframe animations */
@keyframes sr-fade-in {
	from { opacity: 0; }
	to { opacity: 1; }
}

@keyframes sr-pop-in {
	from { opacity: 0; transform: translate3d(0, 12px, 0) scale(0.98); }
	to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes sr-menu-in {
	from { opacity: 0; transform: translate3d(0, -6px, 0) scale(0.98); }
	to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes sr-card-reveal {
	from { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.985); }
	to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes sr-drawer-in {
	from { opacity: 0; transform: translate3d(0, -4px, 0); }
	to { opacity: 1; transform: translate3d(0, 0, 0); }
}

@keyframes sr-winner-pulse {
	0% { box-shadow: 0 0 0 1px #1a9fff, 0 0 14px rgba(26, 159, 255, 0.45); }
	50% { box-shadow: 0 0 0 2px #66c0f4, 0 0 32px rgba(26, 159, 255, 0.72); }
	100% { box-shadow: 0 0 0 1px #1a9fff, 0 0 22px rgba(26, 159, 255, 0.52); }
}

/* Modal overlay (covers and dims the whole window including Steam's menu bar,
   with a top-right cutout over Minimize / Maximize / Close so those 3 buttons stay clickable;
   no backdrop-filter blur -> keeps Chromium CEF locked at 60/144fps) */
.sr-backdrop {
	position: fixed;
	inset: 0;
	z-index: 9990;
	background: rgba(8, 11, 16, 0.85);
	clip-path: polygon(
		0 0,
		calc(100% - var(--sr-ctrl-w, 96px)) 0,
		calc(100% - var(--sr-ctrl-w, 96px)) var(--sr-ctrl-h, 32px),
		100% var(--sr-ctrl-h, 32px),
		100% 100%,
		0 100%
	);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 24px;
	box-sizing: border-box;
	font-family: "Motiva Sans", "Segoe UI", Arial, sans-serif;
	color: #dfe3e6;
	animation: sr-fade-in 140ms ease-out;
}

.sr-backdrop *,
.sr-backdrop *::before,
.sr-backdrop *::after {
	box-sizing: border-box;
}

.sr-modal {
	width: min(880px, 95vw);
	max-height: 92vh;
	overflow: visible;
	display: flex;
	flex-direction: column;
	background: linear-gradient(180deg, #252932 0%, #1b2029 28%, #151921 100%);
	border: 1px solid rgba(255, 255, 255, 0.09);
	border-top: 2px solid #1a9fff;
	border-radius: 3px;
	box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(0, 0, 0, 0.45);
	animation: sr-pop-in 180ms cubic-bezier(0.22, 1, 0.36, 1);
	user-select: none;
}

.sr-modal--settings {
	width: min(620px, 92vw);
	overflow: hidden;
}

.sr-modal--update {
	width: min(470px, 92vw);
	overflow: hidden;
}

.sr-update-body {
	padding: 18px 22px 20px;
	display: flex;
	flex-direction: column;
	gap: 18px;
}

.sr-update-desc {
	margin: 0;
	font-size: 13.5px;
	line-height: 1.5;
	color: #c5ced8;
}

.sr-update-actions {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 10px;
}

/* Header */
.sr-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 15px 22px 13px;
	background: linear-gradient(180deg, rgba(26, 159, 255, 0.08) 0%, rgba(26, 159, 255, 0) 100%);
	border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.sr-title-group {
	display: flex;
	align-items: center;
	gap: 12px;
	min-width: 0;
}

.sr-logo-badge {
	width: 34px;
	height: 34px;
	border-radius: 2px;
	background: linear-gradient(135deg, rgba(26, 159, 255, 0.22) 0%, rgba(26, 159, 255, 0.05) 100%);
	border: 1px solid rgba(26, 159, 255, 0.35);
	color: #66c0f4;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.sr-logo-wheel {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	will-change: transform;
	transform-origin: center center;
}

.sr-logo-badge svg {
	width: 20px;
	height: 20px;
	display: block;
}

.sr-title-text {
	min-width: 0;
}

.sr-title {
	margin: 0;
	font-size: 17px;
	font-weight: 600;
	letter-spacing: 0.02em;
	color: #ffffff;
	line-height: 1.2;
}

.sr-stats {
	margin: 2px 0 0;
	font-size: 12.5px;
	color: #9aa4b0;
	line-height: 1.3;
}

.sr-header-actions {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-shrink: 0;
}

.sr-icon-btn {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.07);
	background: rgba(255, 255, 255, 0.04);
	color: #9aa4b0;
	height: 30px;
	min-width: 30px;
	padding: 0 8px;
	border-radius: 2px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.04em;
	transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease, transform 100ms ease;
}

.sr-icon-btn:hover {
	background: rgba(255, 255, 255, 0.12);
	color: #ffffff;
	border-color: rgba(255, 255, 255, 0.18);
	transform: translateY(-1px);
}

.sr-icon-btn:active {
	transform: translateY(0) scale(0.94);
}

.sr-icon-btn--active {
	background: rgba(26, 159, 255, 0.18);
	color: #66c0f4;
	border-color: rgba(26, 159, 255, 0.45);
}

.sr-icon-btn svg {
	width: 15px;
	height: 15px;
}

/* Decluttered single-row dropdown toolbar (locked height so selecting genres never shifts modal size) */
.sr-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 11px 22px 10px;
	min-height: 52px;
	position: relative;
	z-index: 30;
}

.sr-dropdown-row {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: nowrap;
	min-width: 0;
}

.sr-dd-wrap {
	position: relative;
	flex-shrink: 0;
}

.sr-dd-trigger {
	appearance: none;
	background: #10151d;
	border: 1px solid rgba(255, 255, 255, 0.1);
	border-radius: 2px;
	color: #dfe3e6;
	font-family: inherit;
	font-size: 12px;
	font-weight: 500;
	padding: 6px 8px 6px 10px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	gap: 6px;
	transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 100ms ease;
	white-space: nowrap;
}

.sr-dd-value {
	max-width: 112px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.sr-dd-trigger:hover:not(:disabled) {
	background: #1a222f;
	border-color: rgba(255, 255, 255, 0.2);
	color: #ffffff;
}

.sr-dd-trigger:active:not(:disabled) {
	transform: scale(0.98);
}

.sr-dd-trigger--open {
	background: #1e2736;
	border-color: rgba(26, 159, 255, 0.55);
	color: #ffffff;
}

.sr-dd-trigger--accent {
	border-color: rgba(26, 159, 255, 0.42);
	background: rgba(26, 159, 255, 0.12);
	color: #9ed8ff;
}

.sr-dd-trigger:disabled {
	opacity: 0.52;
	cursor: not-allowed;
}

.sr-dd-prefix {
	color: #7c8794;
	font-weight: 400;
}

.sr-dd-trigger--accent .sr-dd-prefix {
	color: #6fa9d4;
}

.sr-dd-count {
	font-size: 11px;
	padding: 1px 6px;
	border-radius: 9px;
	background: rgba(26, 159, 255, 0.22);
	color: #8ad3ff;
}

.sr-dd-chevron {
	width: 13px;
	height: 13px;
	color: #8b929a;
	transition: transform 160ms ease;
}

.sr-dd-trigger--open .sr-dd-chevron {
	transform: rotate(180deg);
	color: #66c0f4;
}

.sr-dd-menu {
	position: absolute;
	top: calc(100% + 5px);
	left: 0;
	min-width: 224px;
	padding: 4px;
	background: #1b222d;
	border: 1px solid rgba(255, 255, 255, 0.14);
	border-radius: 3px;
	box-shadow: 0 14px 34px rgba(0, 0, 0, 0.68);
	z-index: 40;
	display: flex;
	flex-direction: column;
	gap: 2px;
	animation: sr-menu-in 130ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-dd-menu--wide {
	min-width: 274px;
}

.sr-dd-menu--filter {
	min-width: 248px;
}

.sr-dd-mode-group {
	display: flex;
	flex-direction: column;
}

.sr-dd-item--full {
	width: 100%;
}

.sr-stale-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 5px 10px 7px;
	border-bottom: 1px solid rgba(255, 255, 255, 0.06);
	margin-bottom: 2px;
}

.sr-stale-label {
	font-size: 11px;
	color: #828e9c;
	white-space: nowrap;
}

.sr-seg {
	display: inline-flex;
	background: #10151d;
	border: 1px solid rgba(255, 255, 255, 0.1);
	border-radius: 2px;
	overflow: hidden;
	flex-shrink: 0;
}

.sr-seg-btn {
	appearance: none;
	border: none;
	background: transparent;
	color: #9aa4b0;
	font-family: inherit;
	font-size: 11px;
	font-weight: 500;
	padding: 3px 8px;
	cursor: pointer;
	white-space: nowrap;
	transition: background-color 120ms ease, color 120ms ease;
}

.sr-seg-btn:hover {
	color: #ffffff;
	background: rgba(255, 255, 255, 0.08);
}

.sr-seg-btn:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

.sr-seg--footer .sr-seg-btn {
	padding: 8px 11px;
	font-size: 12px;
}

.sr-drawer-seg-wrap {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.sr-drawer-seg-label {
	font-size: 12px;
	color: #9aa4b0;
}

.sr-idle-actions {
	display: inline-flex;
	align-items: center;
	gap: 10px;
	flex-shrink: 0;
}

/* Triple vertical slot reels (3-game draw mode) */
.sr-reels {
	width: 100%;
	height: 100%;
	padding: 8px 24px;
	display: flex;
	align-items: stretch;
	justify-content: center;
	gap: 18px;
	position: relative;
	z-index: 5;
}

.sr-reel {
	position: relative;
	width: 244px;
	max-width: 100%;
	flex: 0 1 244px;
	height: 100%;
	border-radius: 3px;
	overflow: hidden;
	background: linear-gradient(180deg, #070b11 0%, #101824 50%, #070b11 100%);
	border: 1px solid rgba(255, 255, 255, 0.09);
	box-shadow: inset 0 8px 24px rgba(0, 0, 0, 0.72), 0 4px 14px rgba(0, 0, 0, 0.35);
	transition: border-color 180ms ease, box-shadow 200ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
	contain: layout style paint;
}

.sr-reel::before,
.sr-reel::after {
	content: "";
	position: absolute;
	left: 0;
	right: 0;
	height: 46px;
	z-index: 4;
	pointer-events: none;
	transition: opacity 220ms ease;
}

.sr-reel::before {
	top: 0;
	background: linear-gradient(180deg, #070b11 0%, rgba(7, 11, 17, 0.88) 40%, rgba(7, 11, 17, 0) 100%);
}

.sr-reel::after {
	bottom: 0;
	background: linear-gradient(0deg, #070b11 0%, rgba(7, 11, 17, 0.88) 40%, rgba(7, 11, 17, 0) 100%);
}

.sr-reel--locked {
	border-color: rgba(26, 159, 255, 0.56);
	box-shadow: inset 0 0 26px rgba(26, 159, 255, 0.14), 0 0 18px rgba(26, 159, 255, 0.24);
}

.sr-reel--choosing::before,
.sr-reel--choosing::after {
	opacity: 0;
}

.sr-reel--choosing {
	background: linear-gradient(180deg, #161f2d 0%, #101722 72%, #0c121b 100%);
	border-color: rgba(26, 159, 255, 0.34);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 8px 22px rgba(0, 0, 0, 0.45);
	cursor: pointer;
}

.sr-reel--choosing:hover,
.sr-reel--choosing:focus-visible {
	outline: none;
	transform: translateY(-3px);
	border-color: #1a9fff;
	box-shadow: 0 0 0 1px rgba(26, 159, 255, 0.8), 0 14px 30px rgba(0, 0, 0, 0.6), 0 0 22px rgba(26, 159, 255, 0.3);
}

.sr-reel--choosing:active {
	transform: translateY(-1px) scale(0.99);
}

.sr-reel-viewport {
	position: absolute;
	inset: 0;
	overflow: hidden;
	z-index: 2;
}

.sr-reel-track {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: ${REEL_CARD_GAP}px;
	will-change: transform;
	backface-visibility: hidden;
	transform: translate3d(0, 0, 0);
}

.sr-reel--choosing .sr-reel-track {
	transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-reel-card {
	width: ${REEL_CARD_WIDTH}px;
	height: ${REEL_CARD_HEIGHT}px;
	flex: 0 0 ${REEL_CARD_HEIGHT}px;
	border-radius: 3px;
	overflow: hidden;
	background: #1a222e;
	border: 1px solid rgba(255, 255, 255, 0.1);
	box-shadow: 0 6px 16px rgba(0, 0, 0, 0.52);
	transition: opacity 220ms ease, border-color 200ms ease, box-shadow 200ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
	contain: layout style paint;
}

.sr-reel-card--dim {
	opacity: 0.36;
}

.sr-reel--choosing .sr-reel-card--dim {
	opacity: 0;
}

.sr-reel-card--winner {
	border-color: rgba(26, 159, 255, 0.72);
	box-shadow: 0 0 0 1px rgba(26, 159, 255, 0.45), 0 8px 24px rgba(0, 0, 0, 0.65), 0 0 18px rgba(26, 159, 255, 0.25);
}

.sr-reel--choosing:hover .sr-reel-card--winner,
.sr-reel--choosing:focus-visible .sr-reel-card--winner {
	border-color: #66c0f4;
	transform: scale(1.028);
	box-shadow: 0 0 0 1px #66c0f4, 0 10px 26px rgba(0, 0, 0, 0.68), 0 0 24px rgba(26, 159, 255, 0.42);
}

.sr-reel-marker {
	position: absolute;
	top: 50%;
	transform: translateY(-50%);
	width: 0;
	height: 0;
	z-index: 6;
	pointer-events: none;
	transition: opacity 200ms ease;
	border-top: 7px solid transparent;
	border-bottom: 7px solid transparent;
}

.sr-reel-marker--left {
	left: 6px;
	border-left: 9px solid rgba(26, 159, 255, 0.75);
}

.sr-reel-marker--right {
	right: 6px;
	border-right: 9px solid rgba(26, 159, 255, 0.75);
}

.sr-reel--locked .sr-reel-marker--left {
	border-left-color: #66c0f4;
	filter: drop-shadow(0 0 6px rgba(26, 159, 255, 0.85));
}

.sr-reel--locked .sr-reel-marker--right {
	border-right-color: #66c0f4;
	filter: drop-shadow(0 0 6px rgba(26, 159, 255, 0.85));
}

.sr-reel--choosing .sr-reel-marker {
	opacity: 0;
}

.sr-reel-index {
	position: absolute;
	top: 8px;
	left: 9px;
	z-index: 6;
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.08em;
	color: #6f7c8c;
	background: rgba(16, 22, 31, 0.82);
	border: 1px solid rgba(255, 255, 255, 0.08);
	border-radius: 2px;
	padding: 1px 5px;
	pointer-events: none;
	transition: opacity 180ms ease, color 180ms ease, border-color 180ms ease;
}

.sr-reel--locked .sr-reel-index {
	color: #7cc7ff;
	border-color: rgba(26, 159, 255, 0.45);
}

.sr-reel--choosing .sr-reel-index {
	opacity: 0;
}

.sr-reel-caption {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	height: 74px;
	padding: 6px 12px 8px;
	z-index: 7;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: flex-end;
	gap: 4px;
	opacity: 0;
	transform: translate3d(0, 12px, 0);
	pointer-events: none;
	transition: opacity 240ms ease 60ms, transform 280ms cubic-bezier(0.22, 1, 0.36, 1) 60ms;
}

.sr-reel--choosing .sr-reel-caption {
	opacity: 1;
	transform: translate3d(0, 0, 0);
}

.sr-reel-title {
	width: 100%;
	text-align: center;
	font-size: 13px;
	font-weight: 600;
	line-height: 1.25;
	color: #ffffff;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.sr-reel-meta {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 4px;
	max-width: 100%;
	overflow: hidden;
	flex-wrap: nowrap;
}

.sr-reel-meta .sr-badge {
	font-size: 10.5px;
	padding: 1px 6px;
}

.sr-reel-cta {
	margin-top: 1px;
	width: 100%;
	height: 22px;
	border-radius: 2px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.03em;
	background: rgba(26, 159, 255, 0.16);
	border: 1px solid rgba(26, 159, 255, 0.34);
	color: #9ed8ff;
	transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
}

.sr-reel--choosing:hover .sr-reel-cta,
.sr-reel--choosing:focus-visible .sr-reel-cta {
	background: linear-gradient(90deg, #06bfff 0%, #2d73ff 100%);
	border-color: rgba(102, 192, 244, 0.8);
	color: #ffffff;
}

.sr-reel-hitarea {
	position: absolute;
	inset: 0;
	z-index: 8;
	appearance: none;
	border: none;
	background: transparent;
	padding: 0;
	margin: 0;
	cursor: pointer;
}

.sr-reel-hitarea:focus-visible {
	outline: none;
}

.sr-seg-btn--active {
	background: rgba(26, 159, 255, 0.24);
	color: #9ed8ff;
}

.sr-dd-menu--genres {
	min-width: 238px;
	padding: 0;
	overflow: hidden;
}

.sr-dd-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 7px 10px;
	border-bottom: 1px solid rgba(255, 255, 255, 0.08);
	background: #141a23;
}

.sr-dd-selected-hint {
	font-size: 11.5px;
	color: #9aa4b0;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.sr-dd-clear-btn {
	appearance: none;
	border: none;
	background: transparent;
	color: #66c0f4;
	font-family: inherit;
	font-size: 11.5px;
	font-weight: 500;
	padding: 2px 4px;
	cursor: pointer;
	transition: color 120ms ease;
}

.sr-dd-clear-btn:hover {
	color: #ffffff;
}

.sr-dd-scroll {
	max-height: 256px;
	overflow-y: auto;
	padding: 4px;
	display: flex;
	flex-direction: column;
	gap: 2px;
	scrollbar-width: thin;
	scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
}

.sr-dd-item-left {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.sr-dd-box {
	width: 14px;
	height: 14px;
	border-radius: 2px;
	border: 1px solid rgba(255, 255, 255, 0.24);
	background: #10151d;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	transition: background-color 120ms ease, border-color 120ms ease;
}

.sr-dd-box--checked {
	background: #1a9fff;
	border-color: #1a9fff;
	color: #ffffff;
}

.sr-dd-box-check {
	width: 11px;
	height: 11px;
}

.sr-dd-item--zero {
	opacity: 0.45;
}

.sr-toggle-pill {
	appearance: none;
	background: #10151d;
	border: 1px solid rgba(255, 255, 255, 0.1);
	border-radius: 2px;
	color: #aeb8c4;
	font-family: inherit;
	font-size: 12px;
	font-weight: 500;
	padding: 6px 9px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	gap: 6px;
	white-space: nowrap;
	flex-shrink: 0;
	transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 100ms ease;
}

.sr-toggle-pill:hover:not(:disabled) {
	background: #1a222f;
	border-color: rgba(255, 255, 255, 0.2);
	color: #ffffff;
}

.sr-toggle-pill:active:not(:disabled) {
	transform: scale(0.98);
}

.sr-toggle-pill:disabled {
	opacity: 0.52;
	cursor: not-allowed;
}

.sr-toggle-pill--on {
	background: rgba(117, 176, 34, 0.18);
	border-color: rgba(142, 214, 41, 0.48);
	color: #c6ee7a;
}

.sr-toggle-pill--on:hover:not(:disabled) {
	background: rgba(117, 176, 34, 0.28);
	border-color: rgba(164, 208, 7, 0.65);
	color: #ffffff;
}

.sr-toggle-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: #555f6d;
	transition: background-color 140ms ease, box-shadow 140ms ease;
}

.sr-toggle-pill--on .sr-toggle-dot {
	background: #a4d007;
	box-shadow: 0 0 8px rgba(164, 208, 7, 0.75);
}

.sr-dd-item {
	appearance: none;
	border: none;
	background: transparent;
	border-radius: 2px;
	padding: 8px 10px;
	text-align: left;
	font-family: inherit;
	color: #cdd5de;
	cursor: pointer;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	transition: background-color 110ms ease, color 110ms ease;
}

.sr-dd-item:hover {
	background: rgba(255, 255, 255, 0.08);
	color: #ffffff;
}

.sr-dd-item--active {
	background: rgba(26, 159, 255, 0.16);
	color: #ffffff;
}

.sr-dd-item-main {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.sr-dd-item-title {
	font-size: 12.5px;
	font-weight: 500;
	line-height: 1.25;
}

.sr-dd-item-desc {
	font-size: 11px;
	color: #828e9c;
	line-height: 1.25;
}

.sr-dd-item--active .sr-dd-item-desc {
	color: #9cc4e2;
}

.sr-dd-item-right {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-shrink: 0;
}

.sr-dd-check {
	width: 14px;
	height: 14px;
	color: #66c0f4;
}

.sr-pool-meta {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 12px;
	color: #7c8794;
	flex-shrink: 0;
	white-space: nowrap;
}

.sr-meta-pill {
	appearance: none;
	border: 1px solid rgba(26, 159, 255, 0.28);
	background: rgba(26, 159, 255, 0.1);
	color: #8ad3ff;
	border-radius: 2px;
	padding: 4px 8px;
	font-family: inherit;
	font-size: 11.5px;
	white-space: nowrap;
	max-width: 128px;
	overflow: hidden;
	text-overflow: ellipsis;
	cursor: pointer;
	transition: background-color 120ms ease, color 120ms ease;
}

.sr-meta-pill:hover {
	background: rgba(26, 159, 255, 0.2);
	color: #ffffff;
}

.sr-reset-pill {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.12);
	background: rgba(255, 255, 255, 0.05);
	color: #9aa4b0;
	border-radius: 2px;
	padding: 4px 8px;
	font-family: inherit;
	font-size: 11.5px;
	font-weight: 500;
	white-space: nowrap;
	flex-shrink: 0;
	cursor: pointer;
	transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.sr-reset-pill:hover:not(:disabled) {
	background: rgba(255, 255, 255, 0.12);
	border-color: rgba(255, 255, 255, 0.24);
	color: #ffffff;
}

.sr-reset-pill:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

/* Collapsible library source drawer */
.sr-sources-drawer {
	margin: 0 22px 10px;
	padding: 10px 14px;
	background: #10151d;
	border: 1px solid rgba(255, 255, 255, 0.07);
	border-radius: 2px;
	display: flex;
	flex-wrap: wrap;
	gap: 10px 20px;
	align-items: center;
	animation: sr-drawer-in 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-check {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 12.5px;
	color: #b8c2cc;
	cursor: pointer;
	transition: color 120ms ease;
}

.sr-check:hover {
	color: #ffffff;
}

.sr-check input {
	accent-color: #1a9fff;
	width: 14px;
	height: 14px;
	cursor: pointer;
}

.sr-collection-picker {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 12.5px;
	color: #9aa4b0;
}

.sr-select {
	appearance: none;
	background: #19212c;
	color: #dfe3e6;
	border: 1px solid rgba(255, 255, 255, 0.14);
	border-radius: 2px;
	padding: 4px 10px;
	font-family: inherit;
	font-size: 12px;
	cursor: pointer;
	max-width: 200px;
}

.sr-select:focus {
	outline: 1px solid #1a9fff;
}

.sr-excluded-chip {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 12px;
	color: #9aa4b0;
	margin-left: auto;
}

.sr-link-btn {
	appearance: none;
	border: none;
	background: transparent;
	color: #66c0f4;
	font-family: inherit;
	font-size: 12px;
	font-weight: 600;
	padding: 2px 4px;
	cursor: pointer;
	text-decoration: underline;
	text-underline-offset: 2px;
}

.sr-link-btn:hover {
	color: #ffffff;
}

/* Smooth GPU-composited horizontal cover tape well (expands downward in idle/spinning to keep modal height locked) */
.sr-stage {
	position: relative;
	margin: 2px 22px 0;
	height: ${CARD_HEIGHT + 28}px;
	background: #0b1017;
	border: 1px solid rgba(255, 255, 255, 0.08);
	border-radius: 2px;
	overflow: hidden;
	box-shadow: inset 0 6px 24px rgba(0, 0, 0, 0.65);
	display: flex;
	align-items: center;
	contain: layout style paint;
	transition: height 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-stage--expanded {
	height: ${CARD_HEIGHT + 86}px;
}

.sr-stage::before,
.sr-stage::after {
	content: "";
	position: absolute;
	top: 0;
	bottom: 0;
	width: 92px;
	z-index: 4;
	pointer-events: none;
}

.sr-stage--triple::before,
.sr-stage--triple::after {
	display: none;
}

.sr-stage::before {
	left: 0;
	background: linear-gradient(90deg, #0b1017 0%, rgba(11, 16, 23, 0.85) 38%, rgba(11, 16, 23, 0) 100%);
}

.sr-stage::after {
	right: 0;
	background: linear-gradient(270deg, #0b1017 0%, rgba(11, 16, 23, 0.85) 38%, rgba(11, 16, 23, 0) 100%);
}

/* Center pointer needle */
.sr-pointer {
	position: absolute;
	top: 0;
	bottom: 0;
	left: 50%;
	width: 2px;
	transform: translateX(-50%);
	background: linear-gradient(180deg, #1a9fff 0%, rgba(26, 159, 255, 0.4) 50%, #1a9fff 100%);
	box-shadow: 0 0 12px rgba(26, 159, 255, 0.9);
	z-index: 6;
	pointer-events: none;
	transition: opacity 200ms ease, box-shadow 200ms ease;
}

.sr-pointer::before,
.sr-pointer::after {
	content: "";
	position: absolute;
	left: 50%;
	transform: translateX(-50%);
	width: 0;
	height: 0;
	border-left: 7px solid transparent;
	border-right: 7px solid transparent;
}

.sr-pointer::before {
	top: 0;
	border-top: 9px solid #1a9fff;
}

.sr-pointer::after {
	bottom: 0;
	border-bottom: 9px solid #1a9fff;
}

.sr-track {
	display: flex;
	align-items: center;
	gap: ${CARD_GAP}px;
	will-change: transform;
	backface-visibility: hidden;
	transform: translate3d(0, 0, 0);
	position: relative;
	z-index: 2;
}

.sr-card {
	width: ${CARD_WIDTH}px;
	height: ${CARD_HEIGHT}px;
	flex: 0 0 ${CARD_WIDTH}px;
	border-radius: 2px;
	overflow: hidden;
	position: relative;
	background: #1b222c;
	border: 1px solid rgba(255, 255, 255, 0.08);
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
	contain: layout style paint;
	transition: border-color 220ms ease, box-shadow 220ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
}

.sr-card--dim {
	opacity: 0.38;
}

.sr-card--winner {
	border-color: #1a9fff;
	transform: scale(1.04);
	z-index: 3;
	cursor: pointer;
	animation: sr-winner-pulse 650ms ease-out forwards;
}

.sr-cover-img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.sr-cover-fallback {
	width: 100%;
	height: 100%;
	background: linear-gradient(160deg, #27384d 0%, #18222e 55%, #111720 100%);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 12px;
	text-align: center;
	font-size: 13px;
	font-weight: 600;
	line-height: 1.3;
	color: #c7d5e0;
	word-break: break-word;
}

/* Empty state inside stage */
.sr-empty {
	width: 100%;
	padding: 24px 32px;
	text-align: center;
	position: relative;
	z-index: 5;
}

.sr-empty-title {
	font-size: 16px;
	font-weight: 600;
	color: #ffffff;
	margin: 0 0 6px;
}

.sr-empty-desc {
	font-size: 13px;
	color: #8b929a;
	margin: 0 0 16px;
}

.sr-empty-actions {
	display: flex;
	gap: 10px;
	justify-content: center;
	flex-wrap: wrap;
}

/* Footer / Result panel (stage + footer always sum to the exact same height across idle, spinning, and landed) */
.sr-footer {
	padding: 12px 22px 16px;
	height: 122px;
	flex-shrink: 0;
	display: flex;
	align-items: flex-end;
	justify-content: center;
	overflow: hidden;
	transition: height 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-footer--compact {
	height: 64px;
}

.sr-idle-box {
	width: 100%;
	height: 36px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
}

.sr-idle-hint {
	font-size: 13px;
	color: #8b929a;
}

.sr-winner-card {
	width: 100%;
	height: 94px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 11px 14px;
	background: linear-gradient(90deg, rgba(26, 159, 255, 0.12) 0%, rgba(255, 255, 255, 0.03) 68%);
	border: 1px solid rgba(26, 159, 255, 0.32);
	border-radius: 2px;
	animation: sr-card-reveal 260ms cubic-bezier(0.22, 1, 0.36, 1);
	overflow: hidden;
}

.sr-winner-left {
	display: flex;
	align-items: center;
	gap: 14px;
	min-width: 0;
	flex: 1;
}

.sr-winner-thumb {
	width: 46px;
	height: 69px;
	border-radius: 2px;
	overflow: hidden;
	flex-shrink: 0;
	background: #141a23;
	border: 1px solid rgba(255, 255, 255, 0.14);
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
	cursor: pointer;
	transition: border-color 140ms ease, transform 140ms ease;
}

.sr-winner-thumb:hover {
	border-color: #66c0f4;
	transform: scale(1.03);
}

.sr-winner-meta {
	min-width: 0;
	flex: 1;
	max-height: 70px;
	overflow: hidden;
}

.sr-winner-name-btn {
	appearance: none;
	border: none;
	background: transparent;
	padding: 0;
	margin: 0 0 5px;
	max-width: 100%;
	display: block;
	text-align: left;
	font-family: inherit;
	font-size: 16px;
	line-height: 1.25;
	font-weight: 600;
	color: #ffffff;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	cursor: pointer;
	transition: color 140ms ease;
}

.sr-winner-name-btn:hover {
	color: #66c0f4;
	text-decoration: underline;
	text-underline-offset: 3px;
}

.sr-winner-badges {
	display: flex;
	align-items: center;
	gap: 5px;
	flex-wrap: wrap;
	max-height: 44px;
	overflow: hidden;
}

.sr-badge {
	font-size: 11.5px;
	font-weight: 500;
	padding: 2px 7px;
	border-radius: 2px;
	background: rgba(255, 255, 255, 0.08);
	color: #b8c2cc;
	white-space: nowrap;
}

.sr-badge--installed {
	background: rgba(117, 176, 34, 0.22);
	color: #a4d007;
}

.sr-badge--year {
	background: rgba(255, 255, 255, 0.06);
	color: #9aa4b0;
}

.sr-badge--family {
	background: rgba(26, 159, 255, 0.18);
	color: #7cc7ff;
}

.sr-badge--review-pos {
	background: rgba(102, 192, 244, 0.16);
	color: #66c0f4;
}

.sr-badge--review-mixed {
	background: rgba(185, 160, 116, 0.18);
	color: #d4b982;
}

.sr-badge--review-neg {
	background: rgba(196, 78, 78, 0.2);
	color: #e28686;
}

.sr-winner-actions {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 6px;
	flex-shrink: 0;
}

.sr-winner-actions-row {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 6px;
}

.sr-btn--row1 {
	height: 33px;
	padding: 0 13px;
	font-size: 12.5px;
	gap: 6px;
}

.sr-btn--row2 {
	height: 30px;
	padding: 0 10px;
	font-size: 12px;
	gap: 5px;
}

.sr-btn--row2.sr-btn--icon-only {
	padding: 0;
	width: 30px;
	min-width: 30px;
}

.sr-btn--row2 svg {
	width: 13px;
	height: 13px;
}

/* Valve-signature CTA buttons with hover sheen & tactile press */
.sr-btn {
	position: relative;
	overflow: hidden;
	appearance: none;
	border: none;
	outline: none;
	border-radius: 2px;
	font-family: inherit;
	font-size: 13px;
	font-weight: 600;
	letter-spacing: 0.02em;
	padding: 9px 15px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 7px;
	transition: filter 140ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 160ms ease, background-color 140ms ease;
	white-space: nowrap;
}

.sr-btn::after {
	content: "";
	position: absolute;
	top: 0;
	left: -120%;
	width: 70%;
	height: 100%;
	background: linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.2) 50%, rgba(255, 255, 255, 0) 100%);
	transform: skewX(-22deg);
	transition: left 420ms cubic-bezier(0.22, 1, 0.36, 1);
	pointer-events: none;
}

.sr-btn:hover:not(:disabled)::after {
	left: 145%;
}

.sr-btn:hover:not(:disabled) {
	transform: translateY(-1px);
}

.sr-btn:active:not(:disabled) {
	transform: translateY(1px) scale(0.98);
}

.sr-btn:disabled {
	opacity: 0.58;
	cursor: not-allowed;
}

.sr-btn svg {
	width: 15px;
	height: 15px;
	transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sr-btn--spin:hover:not(:disabled) svg,
.sr-btn--secondary:hover:not(:disabled) svg {
	transform: rotate(120deg);
}

.sr-btn--store:hover:not(:disabled) svg,
.sr-btn--library:hover:not(:disabled) svg {
	transform: scale(1.1);
}

.sr-btn-wheel {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	will-change: transform;
	transform-origin: center center;
}

.sr-btn--play {
	background: linear-gradient(90deg, #75b022 0%, #588a1b 100%);
	color: #ffffff;
	box-shadow: 0 2px 10px rgba(88, 138, 27, 0.38);
}

.sr-btn--play:hover:not(:disabled) {
	background: linear-gradient(90deg, #8ed629 0%, #6aa621 100%);
	box-shadow: 0 4px 16px rgba(117, 176, 34, 0.48);
}

.sr-btn--install,
.sr-btn--spin {
	background: linear-gradient(90deg, #06bfff 0%, #2d73ff 100%);
	color: #ffffff;
	box-shadow: 0 2px 12px rgba(26, 159, 255, 0.38);
}

.sr-btn--install:hover:not(:disabled),
.sr-btn--spin:hover:not(:disabled) {
	filter: brightness(1.1);
	box-shadow: 0 4px 18px rgba(26, 159, 255, 0.52);
}

.sr-btn--store,
.sr-btn--library {
	background: rgba(102, 192, 244, 0.13);
	color: #8ad3ff;
	border: 1px solid rgba(102, 192, 244, 0.26);
	padding: 8px 11px;
	font-size: 12.5px;
	gap: 6px;
}

.sr-btn--store:hover:not(:disabled),
.sr-btn--library:hover:not(:disabled) {
	background: rgba(102, 192, 244, 0.23);
	color: #ffffff;
	border-color: rgba(102, 192, 244, 0.48);
}

.sr-btn--library {
	background: rgba(255, 255, 255, 0.06);
	color: #cfd7e0;
	border-color: rgba(255, 255, 255, 0.14);
}

.sr-btn--library:hover:not(:disabled) {
	background: rgba(255, 255, 255, 0.14);
	color: #ffffff;
	border-color: rgba(255, 255, 255, 0.28);
}

.sr-btn--secondary {
	background: #3d4450;
	color: #dfe3e6;
}

.sr-btn--secondary:hover:not(:disabled) {
	background: #4f5766;
	color: #ffffff;
	box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
}

.sr-btn--icon-only {
	padding: 9px;
	min-width: 34px;
	background: rgba(255, 255, 255, 0.06);
	color: #9aa4b0;
	border: 1px solid rgba(255, 255, 255, 0.08);
}

.sr-btn--icon-only:hover:not(:disabled) {
	background: rgba(208, 72, 72, 0.22);
	color: #ff9c9c;
	border-color: rgba(224, 92, 92, 0.42);
}

/* Native Steam Roulette Settings Modal body (opened from top-left Steam menu) */
.sr-sm-body {
	overflow-y: auto;
	padding: 4px 22px 18px;
}

.sr-sm-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 18px;
	padding: 13px 0;
	border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.sr-sm-row:last-child {
	border-bottom: none;
}

.sr-sm-info {
	min-width: 0;
	flex: 1;
}

.sr-sm-label {
	font-size: 13.5px;
	font-weight: 500;
	color: #e5e9ee;
	line-height: 1.3;
}

.sr-sm-desc {
	margin-top: 2px;
	font-size: 12px;
	color: #8b929a;
	line-height: 1.35;
}

.sr-sm-toggle {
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
	flex-shrink: 0;
}

.sr-sm-toggle--on {
	background: #1a9fff;
}

.sr-sm-toggle::after {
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

.sr-sm-toggle--on::after {
	transform: translateX(22px);
	background: #ffffff;
}

.sr-hotkey-controls {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	flex-shrink: 0;
}

.sr-hotkey-btn {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.16);
	border-radius: 2px;
	background: #10151d;
	color: #e5e9ee;
	font-family: Consolas, "Segoe UI", monospace;
	font-size: 12px;
	font-weight: 600;
	padding: 5px 11px;
	min-width: 108px;
	cursor: pointer;
	text-align: center;
	transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.sr-hotkey-btn:hover {
	background: #1c2432;
	border-color: rgba(102, 192, 244, 0.45);
	color: #ffffff;
}

.sr-hotkey-btn--recording {
	background: rgba(26, 159, 255, 0.22);
	border-color: #1a9fff;
	color: #9ed8ff;
	box-shadow: 0 0 0 1px rgba(26, 159, 255, 0.35);
}

.sr-hotkey-reset {
	appearance: none;
	border: 1px solid rgba(255, 255, 255, 0.12);
	border-radius: 2px;
	background: rgba(255, 255, 255, 0.05);
	color: #9aa4b0;
	width: 26px;
	height: 26px;
	padding: 0;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
	transition: background-color 140ms ease, color 140ms ease;
}

.sr-hotkey-reset:hover {
	background: rgba(255, 255, 255, 0.14);
	color: #ffffff;
}

.sr-hotkey-reset svg {
	width: 13px;
	height: 13px;
}

/* Roll history view inside modal (matches fixed 430px stage+toolbar+footer footprint) */
.sr-history-view {
	display: flex;
	flex-direction: column;
	height: 430px;
	padding: 12px 22px 16px;
	gap: 10px;
	overflow: hidden;
	animation: sr-fade-in 140ms ease-out;
}

.sr-history-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding-bottom: 8px;
	border-bottom: 1px solid rgba(255, 255, 255, 0.08);
	flex-shrink: 0;
}

.sr-history-bar-left,
.sr-history-bar-right {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.sr-history-title {
	font-size: 14px;
	font-weight: 600;
	color: #ffffff;
}

.sr-history-empty {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	text-align: center;
	padding: 24px;
}

.sr-history-list {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	display: flex;
	flex-direction: column;
	gap: 7px;
	padding-right: 4px;
	scrollbar-width: thin;
	scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
}

.sr-history-row {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 8px 10px;
	background: #10151d;
	border: 1px solid rgba(255, 255, 255, 0.07);
	border-radius: 2px;
	flex-shrink: 0;
}

.sr-history-thumb {
	width: 34px;
	height: 51px;
	border-radius: 2px;
	overflow: hidden;
	flex-shrink: 0;
	background: #18202c;
	border: 1px solid rgba(255, 255, 255, 0.12);
}

.sr-history-meta {
	min-width: 0;
	flex: 1;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.sr-history-name {
	font-size: 13.5px;
	font-weight: 600;
	color: #ffffff;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.sr-history-sub {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.sr-history-date {
	font-size: 11.5px;
	color: #8b929a;
}

.sr-history-actions {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-shrink: 0;
}

.sr-btn--compact {
	padding: 6px 10px;
	font-size: 12px;
	gap: 5px;
}

.sr-btn--compact svg {
	width: 13px;
	height: 13px;
}
`;

export function injectRouletteStyles(doc: Document): void {
	const existing = doc.getElementById(STYLE_ID);
	if (existing) {
		existing.textContent = STEAM_ROULETTE_CSS;
		return;
	}
	const style = doc.createElement('style');
	style.id = STYLE_ID;
	style.textContent = STEAM_ROULETTE_CSS;
	doc.head.appendChild(style);
}

export function removeRouletteStyles(doc: Document): void {
	doc.getElementById(STYLE_ID)?.remove();
}
