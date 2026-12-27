import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	DEFAULT_HOTKEY,
	captureHotkeyFromEvent,
	formatHotkeyLabel,
	matchesHotkeyEvent,
	parseHotkey,
	sanitizeHotkey,
} from '../frontend/core/hotkey.ts';

describe('custom hotkey parsing, capture, and matching', () => {
	it('parses and formats default and custom shortcuts cleanly', () => {
		assert.equal(formatHotkeyLabel(DEFAULT_HOTKEY), 'Ctrl+Alt+R');
		assert.equal(formatHotkeyLabel('F8'), 'F8');
		assert.equal(formatHotkeyLabel('Ctrl+Shift+Digit5'), 'Ctrl+Shift+5');
		assert.equal(formatHotkeyLabel('Backquote'), '`');
		assert.equal(formatHotkeyLabel('Alt+Numpad7'), 'Alt+Num 7');
		assert.deepEqual(parseHotkey('Ctrl+Alt+KeyR'), {
			ctrl: true,
			alt: true,
			shift: false,
			meta: false,
			code: 'KeyR',
		});
	});

	it('rejects unsafe bare letter keys and lone modifiers while allowing bare F-keys and combos', () => {
		assert.equal(
			captureHotkeyFromEvent({ ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, code: 'ControlLeft' }),
			null,
		);
		assert.equal(
			captureHotkeyFromEvent({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code: 'KeyR' }),
			null,
		);
		assert.equal(
			captureHotkeyFromEvent({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code: 'Escape' }),
			null,
		);
		assert.equal(
			captureHotkeyFromEvent({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code: 'F9' }),
			'F9',
		);
		assert.equal(
			captureHotkeyFromEvent({ ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, code: 'KeyG' }),
			'Ctrl+Alt+KeyG',
		);
		assert.equal(sanitizeHotkey('KeyR'), DEFAULT_HOTKEY);
		assert.equal(sanitizeHotkey('F9'), 'F9');
	});

	it('matches keyboard events by physical code regardless of keyboard layout', () => {
		assert.equal(
			matchesHotkeyEvent(
				{ ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, code: 'KeyR' },
				DEFAULT_HOTKEY,
			),
			true,
		);
		assert.equal(
			matchesHotkeyEvent(
				{ ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, code: 'KeyR' },
				DEFAULT_HOTKEY,
			),
			false,
		);
		assert.equal(
			matchesHotkeyEvent(
				{ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code: 'F8' },
				'F8',
			),
			true,
		);
	});
});
