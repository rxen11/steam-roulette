export interface ParsedHotkey {
	ctrl: boolean;
	alt: boolean;
	shift: boolean;
	meta: boolean;
	code: string;
}

export const DEFAULT_HOTKEY = 'Ctrl+Alt+KeyR';

const MODIFIER_CODES = new Set([
	'ControlLeft',
	'ControlRight',
	'AltLeft',
	'AltRight',
	'ShiftLeft',
	'ShiftRight',
	'MetaLeft',
	'MetaRight',
	'OSLeft',
	'OSRight',
]);

const BARE_ALLOWED_CODES = new Set([
	'F1',
	'F2',
	'F3',
	'F4',
	'F5',
	'F6',
	'F7',
	'F8',
	'F9',
	'F10',
	'F11',
	'F12',
	'Insert',
	'Pause',
	'ScrollLock',
	'Backquote',
	'Numpad0',
	'Numpad1',
	'Numpad2',
	'Numpad3',
	'Numpad4',
	'Numpad5',
	'Numpad6',
	'Numpad7',
	'Numpad8',
	'Numpad9',
	'NumpadMultiply',
	'NumpadAdd',
	'NumpadSubtract',
	'NumpadDecimal',
	'NumpadDivide',
]);

const FORBIDDEN_CODES = new Set([
	'Escape',
	'Tab',
	'Enter',
	'NumpadEnter',
	'Space',
	'Backspace',
	'CapsLock',
	'NumLock',
	'ContextMenu',
]);

const CODE_DISPLAY: Record<string, string> = {
	Backquote: '`',
	Minus: '-',
	Equal: '=',
	BracketLeft: '[',
	BracketRight: ']',
	Backslash: '\\',
	Semicolon: ';',
	Quote: "'",
	Comma: ',',
	Period: '.',
	Slash: '/',
	Insert: 'Ins',
	Delete: 'Del',
	Home: 'Home',
	End: 'End',
	PageUp: 'PgUp',
	PageDown: 'PgDn',
	ArrowUp: 'Up',
	ArrowDown: 'Down',
	ArrowLeft: 'Left',
	ArrowRight: 'Right',
	Pause: 'Pause',
	ScrollLock: 'ScrLk',
	NumpadMultiply: 'Num *',
	NumpadAdd: 'Num +',
	NumpadSubtract: 'Num -',
	NumpadDecimal: 'Num .',
	NumpadDivide: 'Num /',
};

export function isModifierCode(code: string): boolean {
	return MODIFIER_CODES.has(code);
}

export function serializeHotkey(hk: ParsedHotkey): string {
	const parts: string[] = [];
	if (hk.ctrl) parts.push('Ctrl');
	if (hk.alt) parts.push('Alt');
	if (hk.shift) parts.push('Shift');
	if (hk.meta) parts.push('Meta');
	parts.push(hk.code);
	return parts.join('+');
}

export function parseHotkey(raw: unknown): ParsedHotkey | null {
	if (typeof raw !== 'string') return null;
	const tokens = raw
		.split('+')
		.map((t) => t.trim())
		.filter(Boolean);
	if (tokens.length === 0) return null;

	let ctrl = false;
	let alt = false;
	let shift = false;
	let meta = false;
	let code = '';

	for (const tok of tokens) {
		const lower = tok.toLowerCase();
		if (lower === 'ctrl' || lower === 'control') ctrl = true;
		else if (lower === 'alt') alt = true;
		else if (lower === 'shift') shift = true;
		else if (lower === 'meta' || lower === 'win' || lower === 'cmd') meta = true;
		else if (!code) code = tok;
		else return null;
	}

	if (!code || MODIFIER_CODES.has(code) || FORBIDDEN_CODES.has(code)) return null;
	const hasModifier = ctrl || alt || shift || meta;
	if (!hasModifier && !BARE_ALLOWED_CODES.has(code)) return null;

	return { ctrl, alt, shift, meta, code };
}

export function sanitizeHotkey(raw: unknown): string {
	const parsed = parseHotkey(raw);
	return parsed ? serializeHotkey(parsed) : DEFAULT_HOTKEY;
}

export function captureHotkeyFromEvent(
	ev: Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'code'>,
): string | null {
	if (!ev.code || MODIFIER_CODES.has(ev.code) || FORBIDDEN_CODES.has(ev.code)) {
		return null;
	}
	const hasModifier = ev.ctrlKey || ev.altKey || ev.shiftKey || ev.metaKey;
	if (!hasModifier && !BARE_ALLOWED_CODES.has(ev.code)) {
		return null;
	}
	return serializeHotkey({
		ctrl: Boolean(ev.ctrlKey),
		alt: Boolean(ev.altKey),
		shift: Boolean(ev.shiftKey),
		meta: Boolean(ev.metaKey),
		code: ev.code,
	});
}

export function matchesHotkeyEvent(
	ev: Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'code'>,
	hotkeyRaw: string,
): boolean {
	const hk = parseHotkey(hotkeyRaw);
	if (!hk) return false;
	return (
		ev.code === hk.code &&
		Boolean(ev.ctrlKey) === hk.ctrl &&
		Boolean(ev.altKey) === hk.alt &&
		Boolean(ev.shiftKey) === hk.shift &&
		Boolean(ev.metaKey) === hk.meta
	);
}

function formatKeyCode(code: string): string {
	if (code.startsWith('Key') && code.length === 4) return code.slice(3);
	if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
	if (code.startsWith('Numpad') && code.length === 7) return `Num ${code.slice(6)}`;
	return CODE_DISPLAY[code] ?? code;
}

export function formatHotkeyLabel(hotkeyRaw: string): string {
	const hk = parseHotkey(hotkeyRaw) ?? parseHotkey(DEFAULT_HOTKEY)!;
	const parts: string[] = [];
	if (hk.ctrl) parts.push('Ctrl');
	if (hk.alt) parts.push('Alt');
	if (hk.shift) parts.push('Shift');
	if (hk.meta) parts.push('Win');
	parts.push(formatKeyCode(hk.code));
	return parts.join('+');
}
