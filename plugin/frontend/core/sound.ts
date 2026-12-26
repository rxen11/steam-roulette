/**
 * Quiet, zero-asset synthesized mechanical clicks using Web Audio API.
 * Created lazily on user interaction so Chromium's autoplay policy never blocks it.
 */
export class RouletteSound {
	private ctx: AudioContext | null = null;

	private ensureContext(win: Window): AudioContext | null {
		if (this.ctx) {
			if (this.ctx.state === 'suspended') {
				void this.ctx.resume().catch(() => {});
			}
			return this.ctx;
		}
		const AudioCtor =
			(win as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
				.AudioContext ??
			(win as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtor) return null;
		try {
			this.ctx = new AudioCtor();
			return this.ctx;
		} catch {
			return null;
		}
	}

	/**
	 * Plays a soft, crisp detent tick as a cover crosses the center indicator.
	 * @param win Window hosting the modal
	 * @param progress Spin progress 0..1 (pitch drops subtly as the tape slows)
	 */
	playTick(win: Window, progress: number): void {
		const ctx = this.ensureContext(win);
		if (!ctx) return;

		const now = ctx.currentTime;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		const filter = ctx.createBiquadFilter();

		// Subtle pitch drop as momentum slows down
		const startFreq = 980 - progress * 240;
		const endFreq = 320 - progress * 70;

		osc.type = 'triangle';
		osc.frequency.setValueAtTime(startFreq, now);
		osc.frequency.exponentialRampToValueAtTime(Math.max(120, endFreq), now + 0.022);

		filter.type = 'bandpass';
		filter.frequency.setValueAtTime(1400, now);
		filter.Q.setValueAtTime(1.8, now);

		// Very quiet & tactile
		gain.gain.setValueAtTime(0.0001, now);
		gain.gain.linearRampToValueAtTime(0.07, now + 0.002);
		gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

		osc.connect(filter);
		filter.connect(gain);
		gain.connect(ctx.destination);

		osc.start(now);
		osc.stop(now + 0.03);
	}

	/**
	 * Plays a gentle Valve-style two-tone settle chime when the winner locks in.
	 */
	playReveal(win: Window): void {
		const ctx = this.ensureContext(win);
		if (!ctx) return;

		const now = ctx.currentTime;
		const notes = [523.25, 659.25]; // C5 -> E5, warm and unobtrusive

		notes.forEach((freq, idx) => {
			const start = now + idx * 0.065;
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();

			osc.type = 'sine';
			osc.frequency.setValueAtTime(freq, start);

			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.linearRampToValueAtTime(0.055, start + 0.012);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

			osc.connect(gain);
			gain.connect(ctx.destination);

			osc.start(start);
			osc.stop(start + 0.24);
		});
	}

	dispose(): void {
		if (this.ctx) {
			void this.ctx.close().catch(() => {});
			this.ctx = null;
		}
	}
}
