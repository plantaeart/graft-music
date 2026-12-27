// Stereo effects and rooms. A track lists effects in its song; a recorded preset may carry its own.
import type { Params, ParamValues, Text } from './instruments/model.ts';

export type Stereo = { left: Float32Array; right: Float32Array };
export type Effect = { type: string } & ParamValues;

// The room (Freeverb): eight low-pass feedback combs and four all-passes per channel, the right channel a little longer
// for width. The lengths are in samples at 44.1 kHz.
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const PASSES = [556, 441, 341, 225];
export const SPREAD = 23;

export type Room = { feedback: number; damping: number; delay: number; gain: number; tail: number };
/** The room of a song that names none: about a second and a half of decay. */
export const DEFAULT_ROOM: Room = { feedback: 0.86, damping: 0.25, delay: 0, gain: 0.015, tail: 2 };
export const ROOMS: Record<string, Room> = {
	small: { feedback: 0.74, damping: 0.4, delay: 0.012, gain: 0.007, tail: 1.5 },
	hall: { feedback: 0.86, damping: 0.3, delay: 0.02, gain: 0.01, tail: 2.5 },
	cathedral: { feedback: 0.95, damping: 0.2, delay: 0.04, gain: 0.0135, tail: 5 },
	plate: { feedback: 0.82, damping: 0.05, delay: 0, gain: 0.009, tail: 2 }
};

/** The wet signal of one channel: `input` diffused by the room, ringing after it ends. */
export function reverberate(input: Float32Array, sampleRate: number, spread: number, room: Room = DEFAULT_ROOM): Float32Array {
	const scale = sampleRate / 44100;
	const before = Math.round(room.delay * sampleRate);
	const out = new Float32Array(input.length + Math.round(room.tail * sampleRate));
	const combs = COMBS.map((n) => new Float32Array(Math.round((n + spread) * scale)));
	const passes = PASSES.map((n) => new Float32Array(Math.round((n + spread) * scale)));
	const damped = new Float32Array(combs.length); // the low-pass of each comb
	const combAt = new Int32Array(combs.length);
	const passAt = new Int32Array(passes.length);
	for (let i = 0; i < out.length; i++) {
		const x = i >= before && i - before < input.length ? input[i - before] * room.gain : 0;
		let y = 0;
		for (let c = 0; c < combs.length; c++) {
			const line = combs[c];
			const read = line[combAt[c]];
			damped[c] = read * (1 - room.damping) + damped[c] * room.damping;
			line[combAt[c]] = x + damped[c] * room.feedback;
			combAt[c] = (combAt[c] + 1) % line.length;
			y += read;
		}
		for (let p = 0; p < passes.length; p++) {
			const line = passes[p];
			const read = line[passAt[p]];
			line[passAt[p]] = y + read * 0.5;
			passAt[p] = (passAt[p] + 1) % line.length;
			y = read - y;
		}
		out[i] = y;
	}
	let last = out.length - 1;
	while (last >= 0 && Math.abs(out[last]) < 1e-4) last--;
	return out.subarray(0, last + 1);
}

/** `x` at a fractional index. */
const tap = (x: Float32Array, at: number): number => {
	const i = Math.floor(at);
	return i < 0 ? 0 : x[i] + (x[Math.min(x.length - 1, i + 1)] - x[i]) * (at - i);
};
const peakOf = ({ left, right }: Stereo): number => {
	let peak = 0;
	for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
	return peak;
};
const each = (audio: Stereo, change: (x: Float32Array, side: 0 | 1) => Float32Array): Stereo => ({ left: change(audio.left, 0), right: change(audio.right, 1) });

/** A second-order low-pass or high-pass filter. */
function filter(audio: Stereo, type: 'low' | 'high', hz: number, rate: number): Stereo {
	const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate;
	const alpha = Math.sin(w) / Math.SQRT2;
	const cos = Math.cos(w);
	const [b0, b1, b2] = type === 'low' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
	const a0 = 1 + alpha;
	return each(audio, (dry) => {
		let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
		return dry.map((x) => {
			const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
			x2 = x1;
			x1 = x;
			y2 = y1;
			y1 = y;
			return y;
		});
	});
}

type Spec = {
	name: Text;
	params: Params;
	/** Seconds the effect may ring after its input ends. */
	tail?(params: any): number;
	apply(audio: Stereo, params: any, rate: number): Stereo;
};

const range = (en: string, fr: string, min: number, max: number, value: number, unit?: 'Hz' | 's') => ({ label: { en, fr }, min, max, default: value, unit });

export const EFFECTS: Record<string, Spec> = {
	echo: {
		name: { en: 'Echo', fr: 'Écho' },
		params: { seconds: range('Delay', 'Délai', 0.02, 2, 0.3, 's'), feedback: range('Repeats', 'Répétitions', 0, 0.9, 0.4), wet: range('Level', 'Niveau', 0, 1, 0.4) },
		tail: (p) => p.seconds * Math.min(20, 2 + Math.log(0.001) / Math.log(Math.max(0.01, p.feedback))),
		// echoes that jump from side to side
		apply({ left, right }, p, rate) {
			const n = Math.round(p.seconds * rate);
			const a = new Float32Array(left.length);
			const b = new Float32Array(left.length);
			for (let i = n; i < left.length; i++) {
				a[i] = (left[i - n] + right[i - n]) / 2 + p.feedback * b[i - n];
				b[i] = p.feedback * a[i - n];
			}
			return { left: left.map((x, i) => x + p.wet * a[i]), right: right.map((x, i) => x + p.wet * b[i]) };
		}
	},
	chorus: {
		name: { en: 'Chorus', fr: 'Chorus' },
		params: { rate: range('Speed', 'Vitesse', 0.05, 8, 0.8, 'Hz'), depth: range('Depth', 'Profondeur', 0, 0.01, 0.003, 's'), mix: range('Level', 'Niveau', 0, 1, 0.5) },
		apply: (audio, p, rate) =>
			each(audio, (dry, side) => dry.map((x, i) => x * (1 - p.mix / 2) + p.mix * tap(dry, i - rate * (0.014 + p.depth * Math.sin((2 * Math.PI * p.rate * i) / rate + (side * Math.PI) / 2)))))
	},
	wow: {
		name: { en: 'Worn tape', fr: 'Bande usée' },
		params: { rate: range('Speed', 'Vitesse', 0.05, 5, 0.6, 'Hz'), depth: range('Depth', 'Profondeur', 0, 0.01, 0.0022, 's') },
		apply: (audio, p, rate) => each(audio, (dry) => dry.map((_, i) => tap(dry, i - rate * p.depth * (1 + Math.sin((2 * Math.PI * p.rate * i) / rate)))))
	},
	tremolo: {
		name: { en: 'Tremolo', fr: 'Trémolo' },
		params: { rate: range('Speed', 'Vitesse', 0.05, 20, 5, 'Hz'), depth: range('Depth', 'Profondeur', 0, 1, 0.5), spread: range('Side to side', 'D’un côté à l’autre', 0, 1, 0) },
		apply: (audio, p, rate) =>
			each(audio, (dry, side) => dry.map((x, i) => x * (1 - p.depth * (0.5 + 0.5 * Math.sin((2 * Math.PI * p.rate * i) / rate + side * Math.PI * p.spread)))))
	},
	low: {
		name: { en: 'Muffle', fr: 'Étouffer' },
		params: { hz: range('Cut above', 'Coupe au-dessus', 40, 20000, 2000, 'Hz') },
		apply: (audio, p, rate) => filter(audio, 'low', p.hz, rate)
	},
	high: {
		name: { en: 'Thin', fr: 'Amincir' },
		params: { hz: range('Cut below', 'Coupe en dessous', 20, 12000, 200, 'Hz') },
		apply: (audio, p, rate) => filter(audio, 'high', p.hz, rate)
	},
	drive: {
		name: { en: 'Drive', fr: 'Saturation' },
		params: { amount: range('Amount', 'Quantité', 1, 10, 4) },
		// soft clipping that keeps the peak
		apply(audio, p) {
			const peak = peakOf(audio) || 1;
			return each(audio, (dry) => dry.map((x) => (peak * Math.tanh((p.amount * x) / peak)) / Math.tanh(p.amount)));
		}
	},
	crush: {
		name: { en: 'Crush', fr: 'Écraser' },
		params: { bits: range('Bits', 'Bits', 3, 16, 7), hold: range('Downsample', 'Sous-échantillonnage', 1, 16, 4) },
		apply(audio, p) {
			const steps = 2 ** (Math.round(p.bits) - 1) / (peakOf(audio) || 1);
			const hold = Math.round(p.hold);
			return each(audio, (dry) => dry.map((_, i) => Math.round(dry[i - (i % hold)] * steps) / steps));
		}
	},
	reverb: {
		name: { en: 'Reverb', fr: 'Réverbération' },
		params: { size: { label: { en: 'Room', fr: 'Salle' }, options: Object.keys(ROOMS), default: 'hall' }, amount: range('Level', 'Niveau', 0, 2, 1) },
		tail: (p) => ROOMS[p.size].tail,
		apply(audio, p, rate) {
			return each(audio, (dry, side) => {
				const wet = reverberate(dry, rate, side * SPREAD, ROOMS[p.size]);
				return dry.map((x, i) => x + (wet[i] ?? 0) * p.amount);
			});
		}
	}
};

/** An effect's parameters with its defaults filled in. */
const filled = (effect: Effect): ParamValues => ({
	...Object.fromEntries(Object.entries(EFFECTS[effect.type].params).map(([key, spec]) => [key, spec.default])),
	...effect
});

const grow = (x: Float32Array, size: number): Float32Array => {
	const out = new Float32Array(size);
	out.set(x);
	return out;
};

/** The audio after its effects, one after the other; it grows by what they ring and loses the silent end again. */
export function applyEffects(audio: Stereo, effects: readonly Effect[], sampleRate: number): Stereo {
	if (!effects.length) return audio;
	const tail = effects.reduce((sum, e) => sum + (EFFECTS[e.type].tail?.(filled(e)) ?? 0.05), 0);
	const size = audio.left.length + Math.round(tail * sampleRate);
	let out: Stereo = { left: grow(audio.left, size), right: grow(audio.right, size) };
	for (const effect of effects) out = EFFECTS[effect.type].apply(out, filled(effect), sampleRate);
	let end = size;
	while (end > audio.left.length && Math.abs(out.left[end - 1]) < 1e-4 && Math.abs(out.right[end - 1]) < 1e-4) end--;
	return { left: out.left.subarray(0, end), right: out.right.subarray(0, end) };
}
