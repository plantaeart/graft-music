import { defineInstrument } from './model.ts';
import { biquad, biquadRun } from './osc.ts';

type Noise = {
	/** The centre of the band, in Hz, and its sharpness. */
	hz: number;
	q: number;
	level: number;
	/** How long the burst lasts, in seconds. */
	seconds: number;
	/** When it starts, in seconds. */
	at?: number;
	/** True for the stick or beater: its level follows the `hardness` parameter. */
	stick?: boolean;
};
type Piece = {
	/** The pitch of the head, or the lowest mode of a cymbal, in Hz. */
	hz: number;
	/** How long the piece rings, in seconds. */
	seconds: number;
	/** The modes of the head: [ratio to `hz`, level, seconds]. A circular membrane rings at 1, 1.59, 2.14, 2.30, 2.65, 2.92, 3.16, 3.50 times its fundamental. */
	modes?: [number, number, number][];
	/** How much sharper the head starts, and how fast it settles: the tension rises under the stick. */
	glide?: [number, number];
	/** The stick, the beater, the snare wires, the wash of a cymbal: bursts of band-passed noise. */
	noises?: Noise[];
	/** A cymbal: many modes spread evenly per octave between `hz` and `top`. */
	metal?: { count: number; top: number; seconds: number; tilt: number };
	/** How hard the piece is driven into saturation. */
	drive?: number;
};

const KICK: Piece = {
	hz: 52,
	seconds: 0.5,
	glide: [1.8, 0.018],
	drive: 1.6,
	modes: [[1, 1, 0.26], [1.59, 0.35, 0.11], [2.14, 0.2, 0.07], [2.65, 0.1, 0.05]],
	noises: [{ hz: 3500, q: 0.8, level: 0.5, seconds: 0.004, stick: true }]
};
const SNARE: Piece = {
	hz: 185,
	seconds: 0.45,
	modes: [[1, 1, 0.11], [1.59, 0.6, 0.09], [2.14, 0.4, 0.07], [2.3, 0.3, 0.06], [2.65, 0.25, 0.05], [2.92, 0.2, 0.04], [3.16, 0.15, 0.035], [3.5, 0.12, 0.03]],
	noises: [
		{ hz: 4500, q: 0.6, level: 0.9, seconds: 0.16 }, // the wires
		{ hz: 8000, q: 1, level: 0.4, seconds: 0.12 },
		{ hz: 2500, q: 0.8, level: 0.5, seconds: 0.003, stick: true }
	]
};
const RIM: Piece = {
	hz: 480,
	seconds: 0.12,
	modes: [[1, 1, 0.035], [3.4, 0.6, 0.02], [6.6, 0.4, 0.012]],
	noises: [{ hz: 4000, q: 0.8, level: 0.5, seconds: 0.002, stick: true }]
};
const CLAP: Piece = {
	hz: 0,
	seconds: 0.35,
	noises: [
		{ hz: 1300, q: 1.2, level: 1, seconds: 0.006 },
		{ hz: 1300, q: 1.2, level: 0.9, seconds: 0.006, at: 0.011 },
		{ hz: 1300, q: 1.2, level: 0.9, seconds: 0.006, at: 0.023 },
		{ hz: 1500, q: 1, level: 0.8, seconds: 0.11, at: 0.034 },
		{ hz: 2800, q: 1.5, level: 0.4, seconds: 0.08, at: 0.034 }
	]
};
const HAT = (seconds: number, level = 1): Piece => ({
	hz: 3000,
	seconds: seconds + 0.08,
	metal: { count: 24, top: 13000, seconds, tilt: 0.3 },
	noises: [
		{ hz: 9000, q: 0.7, level: 0.5 * level, seconds },
		{ hz: 5000, q: 0.8, level: 0.3, seconds: 0.003, stick: true }
	]
});
const TOM = (hz: number): Piece => ({
	hz,
	seconds: 0.6,
	glide: [0.25, 0.03],
	modes: [[1, 1, 0.32], [1.59, 0.5, 0.2], [2.14, 0.3, 0.14], [2.3, 0.2, 0.1], [2.65, 0.15, 0.08]],
	noises: [{ hz: 2500, q: 0.8, level: 0.35, seconds: 0.003, stick: true }]
});
const CYMBAL = (hz: number, top: number, count: number, seconds: number, tilt: number, wash: number): Piece => ({
	hz,
	seconds: seconds + 0.1,
	metal: { count, top, seconds, tilt },
	noises: [
		{ hz: wash, q: 0.5, level: 0.5, seconds: seconds * 0.6 },
		{ hz: 3500, q: 0.8, level: 0.4, seconds: 0.004, stick: true }
	]
});
const PIECES: Record<number, Piece> = {
	36: KICK,
	37: RIM,
	38: SNARE,
	39: CLAP,
	42: HAT(0.045),
	44: HAT(0.08, 0.7),
	45: TOM(82),
	46: HAT(0.38),
	48: TOM(110),
	49: CYMBAL(310, 13000, 48, 1.6, 0.6, 6000),
	50: TOM(147),
	51: CYMBAL(420, 12500, 40, 1.8, 0.8, 8000),
	52: CYMBAL(280, 11000, 40, 0.8, 0.4, 4000),
	55: CYMBAL(520, 12000, 36, 0.55, 0.6, 7000)
};

/** Adds the modes of a head: decaying sines, each starting at zero, with the pitch glide of the stroke. */
function addModes(out: Float32Array, sampleRate: number, f0: number, modes: [number, number, number][], glide: [number, number] | undefined, decay: number): void {
	const total = modes.reduce((sum, [, level]) => sum + level, 0);
	for (const [ratio, level, seconds] of modes) {
		const step = (2 * Math.PI * f0 * ratio) / sampleRate;
		const fall = Math.exp(-1 / (seconds * decay * sampleRate));
		const settle = glide ? Math.exp(-1 / (glide[1] * sampleRate)) : 0;
		let bend = glide ? glide[0] : 0;
		let envelope = level / total;
		let phase = 0;
		for (let i = 0; i < out.length && envelope > 1e-4; i++) {
			out[i] += envelope * Math.sin(phase);
			phase += step * (1 + bend);
			bend *= settle;
			envelope *= fall;
		}
	}
}

/** Adds a burst of band-passed noise that rises in a millisecond and dies away; `gain` scales its level, `decay` its length. */
function addNoise(out: Float32Array, sampleRate: number, random: () => number, { hz, q, level, seconds, at = 0 }: Noise, gain: number, decay: number): void {
	const filter = biquad('bandpass', hz, q, sampleRate);
	const start = Math.round(at * sampleRate);
	const rise = Math.max(1, Math.round(0.001 * sampleRate));
	const fall = Math.exp(-1 / (seconds * decay * sampleRate));
	let envelope = level * gain;
	for (let i = start; i < out.length && envelope > 1e-4; i++) {
		out[i] += envelope * Math.min(1, (i - start) / rise) * biquadRun(filter, random() * 2 - 1);
		envelope *= fall;
	}
}

/** Adds the modes of a cymbal: many decaying sines, one per resonator, the high ones dying first. */
function addMetal(out: Float32Array, sampleRate: number, random: () => number, base: number, { count, top, seconds, tilt }: NonNullable<Piece['metal']>, decay: number): void {
	const hzs: number[] = [];
	const levels: number[] = [];
	for (let k = 0; k < count; k++) {
		const hz = base * (top / base) ** ((k + random()) / count);
		if (hz <= sampleRate * 0.45) {
			hzs.push(hz);
			levels.push((k + 1) ** -tilt * (0.5 + random()));
		}
	}
	const total = levels.reduce((sum, level) => sum + level, 0);
	for (let m = 0; m < hzs.length; m++) {
		const w = (2 * Math.PI * hzs[m]) / sampleRate;
		const time = seconds * decay * (hzs[m] / base) ** -0.35;
		const r = Math.exp(-1 / (time * sampleRate));
		const c1 = 2 * r * Math.cos(w);
		const c2 = r * r;
		let y1 = 0;
		let y2 = ((-levels[m] / total) * Math.sin(w)) / (r * r); // so that y[n] = level·r^n·sin((n + 1)·w)
		const end = Math.min(out.length, Math.ceil(time * 7 * sampleRate));
		for (let i = 0; i < end; i++) {
			const y = c1 * y1 - c2 * y2;
			y2 = y1;
			y1 = y;
			out[i] += y;
		}
	}
}

/** A drum kit played with sticks in a studio: the modes of the heads, the wires of the snare, the many modes of the cymbals. */
export const studiokit = defineInstrument({
	id: 'studiokit',
	name: { en: 'Studio drum kit', fr: 'Batterie studio' },
	kind: 'drums',
	params: {
		tune: { label: { en: 'Tune', fr: 'Accordage' }, min: 0.5, max: 2, default: 1 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.3, max: 2, default: 1 },
		hardness: { label: { en: 'Stick hardness', fr: 'Dureté des baguettes' }, min: 0, max: 1, default: 0.5 }
	},
	presets: {
		studio: {},
		jazz: { tune: 0.92, decay: 0.7, hardness: 0.3 },
		rock: { hardness: 0.9, decay: 1.2 },
		tight: { decay: 0.6 },
		big: { tune: 0.85, decay: 1.4 }
	},
	pieces: [
		{ midi: 36, name: { en: 'Kick', fr: 'Grosse caisse' }, kind: 'kick' },
		{ midi: 37, name: { en: 'Rim', fr: 'Cerclage' }, kind: 'perc' },
		{ midi: 38, name: { en: 'Snare', fr: 'Caisse claire' }, kind: 'snare' },
		{ midi: 39, name: { en: 'Clap', fr: 'Clap' }, kind: 'perc' },
		{ midi: 42, name: { en: 'Closed hat', fr: 'Charleston fermé' }, kind: 'hat' },
		{ midi: 44, name: { en: 'Pedal hat', fr: 'Charleston au pied' }, kind: 'hat' },
		{ midi: 45, name: { en: 'Low tom', fr: 'Tom grave' }, kind: 'tom' },
		{ midi: 46, name: { en: 'Open hat', fr: 'Charleston ouvert' }, kind: 'hat' },
		{ midi: 48, name: { en: 'Mid tom', fr: 'Tom médium' }, kind: 'tom' },
		{ midi: 49, name: { en: 'Crash', fr: 'Crash' }, kind: 'cymbal' },
		{ midi: 50, name: { en: 'High tom', fr: 'Tom aigu' }, kind: 'tom' },
		{ midi: 51, name: { en: 'Ride', fr: 'Ride' }, kind: 'cymbal' },
		{ midi: 52, name: { en: 'China', fr: 'Chine' }, kind: 'cymbal' },
		{ midi: 55, name: { en: 'Splash', fr: 'Splash' }, kind: 'cymbal' }
	],
	render({ midi, seconds, sampleRate, params, random }) {
		const piece = PIECES[midi];
		const out = new Float32Array(Math.ceil(Math.max(seconds, piece.seconds * params.decay) * sampleRate));
		if (piece.modes) addModes(out, sampleRate, piece.hz * params.tune, piece.modes, piece.glide, params.decay);
		for (const noise of piece.noises ?? []) addNoise(out, sampleRate, random, noise, noise.stick ? 0.3 + params.hardness : 1, params.decay);
		if (piece.metal) addMetal(out, sampleRate, random, piece.hz * params.tune, piece.metal, params.decay);
		const drive = piece.drive ?? 1.2;
		const fade = Math.min(out.length >> 1, Math.round(0.01 * sampleRate)); // the last samples reach exactly zero
		for (let i = 0; i < out.length; i++) out[i] = Math.tanh(drive * out[i]) * Math.min(1, (out.length - 1 - i) / fade);
		return out;
	}
});
