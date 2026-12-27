// Building blocks for instruments: band-limited oscillators and an envelope. All pure.

/** Smooths the jump of a naive waveform (PolyBLEP). `phase` is in [0, 1), `step` its increment per sample. */
export function polyblep(phase: number, step: number): number {
	if (phase < step) {
		const t = phase / step;
		return t + t - t * t - 1;
	}
	if (phase > 1 - step) {
		const t = (phase - 1) / step;
		return t * t + t + t + 1;
	}
	return 0;
}

/** A band-limited sawtooth between -1 and 1. */
export const sawtooth = (phase: number, step: number): number => 2 * phase - 1 - polyblep(phase, step);

/** A band-limited pulse of width `duty` (0.5 is a square wave), between -duty and 1 - duty, with no DC offset. */
export const pulse = (phase: number, step: number, duty: number): number =>
	0.5 * (sawtooth(phase, step) - sawtooth((phase + duty) % 1, step));

export const triangle = (phase: number): number => 4 * Math.abs(phase - 0.5) - 1;

export const sine = (phase: number): number => Math.sin(2 * Math.PI * phase);

export const samples = (seconds: number, sampleRate: number): number => Math.round(seconds * sampleRate);

/**
 * Attack, decay, sustain, release: the gain at sample `i` of a note held for `hold` samples and released for
 * `release` samples (every time is a number of samples). The release reaches zero on the last sample, so a note
 * never ends on a click.
 */
export function adsr(i: number, hold: number, attack: number, decay: number, sustain: number, release: number): number {
	const on = (at: number): number =>
		at < attack ? at / attack : at < attack + decay ? 1 - ((1 - sustain) * (at - attack)) / decay : sustain;
	return i <= hold ? on(i) : on(hold) * Math.max(0, (hold + release - 1 - i) / release);
}

/** A factor that multiplies the pitch at time `t`: `depth` semitones at `rate` Hz. */
export const vibrato = (t: number, depth: number, rate: number): number =>
	depth ? 2 ** ((depth * Math.sin(2 * Math.PI * rate * t)) / 12) : 1;

/** A biquad filter (RBJ cookbook) in transposed direct form II. */
export type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number; z1: number; z2: number };

/** Builds the filter: `lowpass`, `highpass`, `bandpass` (0 dB at its centre) or `peaking` (a boost or cut in dB). */
export function biquad(type: 'lowpass' | 'highpass' | 'bandpass' | 'peaking', hz: number, q: number, sampleRate: number, gainDb = 0): Biquad {
	const w = (2 * Math.PI * Math.min(hz, sampleRate * 0.45)) / sampleRate;
	const cos = Math.cos(w);
	const alpha = Math.sin(w) / (2 * q);
	const a = 10 ** (gainDb / 40);
	let b0: number;
	let b1: number;
	let b2: number;
	let a0 = 1 + alpha;
	let a1 = -2 * cos;
	let a2 = 1 - alpha;
	if (type === 'lowpass') {
		b0 = (1 - cos) / 2;
		b1 = 1 - cos;
		b2 = b0;
	} else if (type === 'highpass') {
		b0 = (1 + cos) / 2;
		b1 = -(1 + cos);
		b2 = b0;
	} else if (type === 'bandpass') {
		b0 = alpha;
		b1 = 0;
		b2 = -alpha;
	} else {
		b0 = 1 + alpha * a;
		b1 = -2 * cos;
		b2 = 1 - alpha * a;
		a0 = 1 + alpha / a;
		a2 = 1 - alpha / a;
	}
	return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, z1: 0, z2: 0 };
}

/** One sample through the filter; call it for every sample in order. */
export function biquadRun(f: Biquad, x: number): number {
	const y = f.b0 * x + f.z1;
	f.z1 = f.b1 * x - f.a1 * y + f.z2;
	f.z2 = f.b2 * x - f.a2 * y;
	return y;
}

/** Fades the last milliseconds of `out` to zero, so that a note ends in silence whatever still rings in its filters. */
export function fadeOut(out: Float32Array, sampleRate: number): Float32Array {
	const fade = Math.min(out.length, Math.round(0.005 * sampleRate));
	for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
	return out;
}
