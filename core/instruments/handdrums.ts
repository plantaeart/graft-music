// Drums played with the hands or a single stick, from three traditions: the darbuka, the Irish frame drum and the
// Japanese taiko. Each stroke is a few modes of a skin that drop a little in pitch, plus the slap of the hand or stick.
import { defineInstrument } from './model.ts';

type Stroke = {
	/** Frequency of the lowest mode in Hz. */
	hz: number;
	/** Each mode as [ratio to `hz`, level]; the circular skin's modes are 1, 1.59, 2.14, 2.3. */
	modes: [number, number][];
	/** Seconds the lowest mode takes to fall to 37 %. */
	tau: number;
	/** How far above its pitch the skin starts. */
	bend: number;
	/** Level, length and lowest frequency of the noise of the hand or stick. */
	slap: number;
	slapTau: number;
	slapHz: number;
};

const SKIN: [number, number][] = [[1, 1], [1.59, 0.4], [2.14, 0.22], [2.3, 0.15]];
const RIM: [number, number][] = [[1, 0.55], [1.52, 0.45], [2.3, 0.25]];
const STROKES: Record<number, Stroke | undefined> = {
	36: { hz: 105, modes: [[1, 1], [1.6, 0.25], [2.15, 0.12]], tau: 0.28, bend: 0.2, slap: 0.25, slapTau: 0.004, slapHz: 600 },
	38: { hz: 750, modes: RIM, tau: 0.07, bend: 0.02, slap: 0.7, slapTau: 0.012, slapHz: 3000 },
	40: { hz: 690, modes: RIM, tau: 0.05, bend: 0.02, slap: 0.5, slapTau: 0.008, slapHz: 2500 },
	41: { hz: 85, modes: SKIN, tau: 0.22, bend: 0.12, slap: 0.2, slapTau: 0.015, slapHz: 200 },
	43: { hz: 190, modes: SKIN, tau: 0.09, bend: 0.06, slap: 0.45, slapTau: 0.008, slapHz: 900 },
	45: { hz: 62, modes: SKIN, tau: 0.7, bend: 0.25, slap: 0.5, slapTau: 0.02, slapHz: 150 },
	47: { hz: 1100, modes: [[1, 0.7], [1.8, 0.3]], tau: 0.025, bend: 0, slap: 0.6, slapTau: 0.004, slapHz: 1800 },
	48: { hz: 330, modes: SKIN, tau: 0.11, bend: 0.05, slap: 0.45, slapTau: 0.006, slapHz: 1500 }
};

export const handdrums = defineInstrument({
	id: 'handdrums',
	name: { en: 'Hand drums', fr: 'Tambours à main' },
	kind: 'percussion',
	params: {
		tune: { label: { en: 'Tune', fr: 'Accordage' }, min: 0.5, max: 2, default: 1 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.3, max: 2, default: 1 },
		hardness: { label: { en: 'Hardness', fr: 'Dureté' }, min: 0, max: 1, default: 0.5 }
	},
	presets: {
		hand: {},
		soft: { hardness: 0.15, decay: 0.8 },
		hard: { hardness: 0.9 },
		big: { tune: 0.8, decay: 1.5 }
	},
	pieces: [
		{ midi: 36, name: { en: 'Darbuka doum', fr: 'Darbouka doum' }, kind: 'kick' },
		{ midi: 38, name: { en: 'Darbuka tek', fr: 'Darbouka tek' }, kind: 'snare' },
		{ midi: 40, name: { en: 'Darbuka ka', fr: 'Darbouka ka' }, kind: 'perc' },
		{ midi: 41, name: { en: 'Frame drum', fr: 'Tambour sur cadre' }, kind: 'kick' },
		{ midi: 43, name: { en: 'Frame drum tap', fr: 'Tambour sur cadre, frappe' }, kind: 'perc' },
		{ midi: 45, name: { en: 'Taiko', fr: 'Taïko' }, kind: 'kick' },
		{ midi: 47, name: { en: 'Taiko rim', fr: 'Taïko, cerclage' }, kind: 'perc' },
		{ midi: 48, name: { en: 'Small taiko', fr: 'Petit taïko' }, kind: 'tom' }
	],
	render({ midi, seconds, sampleRate, params, random }) {
		const stroke = STROKES[midi]!; // only the pieces above are ever rendered
		const tau = stroke.tau * params.decay;
		const out = new Float32Array(Math.ceil(Math.max(seconds, Math.min(7 * tau, 2.5)) * sampleRate));
		const attack = Math.round(0.0006 * sampleRate); // no click: the first samples rise from zero
		const fade = Math.min(out.length >> 1, Math.round(0.02 * sampleRate));
		const smooth = 1 - Math.exp((-2 * Math.PI * stroke.slapHz) / sampleRate);
		const level = 0.9 / Math.max(1, stroke.modes.reduce((sum, [, gain]) => sum + gain, 0));
		const slap = stroke.slap * (0.4 + 1.2 * params.hardness);
		let phase = 0;
		let low = 0;
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			phase += (params.tune * stroke.hz * (1 + stroke.bend * Math.exp(-t * 35))) / sampleRate;
			let x = 0;
			// the higher modes die faster, and a harder stroke keeps more of them
			stroke.modes.forEach(([ratio, gain], k) => {
				const bright = k ? 0.5 + params.hardness : 1;
				x += gain * bright * Math.sin(2 * Math.PI * ratio * phase) * Math.exp((-t * (1 + 0.6 * k)) / tau);
			});
			const white = random() * 2 - 1;
			low += smooth * (white - low);
			x = level * x + slap * (white - low) * Math.exp(-t / stroke.slapTau);
			out[i] = Math.tanh(x) * Math.min(1, i / attack) * Math.min(1, (out.length - 1 - i) / fade);
		}
		return out;
	}
});
