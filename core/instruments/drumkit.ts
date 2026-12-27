import { defineInstrument } from './model.ts';

const HAT = [1640, 2435, 2957, 4181, 4320, 6400]; // the metallic squares of the hats and the bright cymbals
const RIDE = [587, 845, 1174, 1687, 2390, 3322]; // the ride is lower

/** A drum machine: a pitched body and filtered noise, mixed by `tone`, with one decay time for the whole kit. */
export const drumkit = defineInstrument({
	id: 'drumkit',
	name: { en: 'Drum kit', fr: 'Batterie' },
	kind: 'drums',
	params: {
		tune: { label: { en: 'Tune', fr: 'Accordage' }, min: 0.5, max: 2, default: 1 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.02, max: 1.5, default: 0.3, unit: 's' },
		tone: { label: { en: 'Tone', fr: 'Tonalité' }, min: 0, max: 1, default: 0.5 },
		noise: { label: { en: 'Noise', fr: 'Souffle' }, min: 0, max: 1, default: 0.5 }
	},
	presets: {
		kit: {},
		tight: { decay: 0.12 },
		big: { decay: 0.7, tune: 0.8 },
		noisy: { tone: 0.2, noise: 1 },
		analog: { tune: 0.7, decay: 0.45, tone: 0.9, noise: 0.1 },
		lofi: { tune: 0.9, decay: 0.14, tone: 0.6, noise: 0.35 },
		room: { tune: 1.1, decay: 0.25, tone: 0.6, noise: 0.6 },
		metal: { tune: 1.3, decay: 0.5, tone: 0.8, noise: 0.3 }
	},
	pieces: [
		{ midi: 36, name: { en: 'Kick', fr: 'Grosse caisse' }, kind: 'kick' },
		{ midi: 37, name: { en: 'Rim', fr: 'Cerclage' }, kind: 'perc' },
		{ midi: 38, name: { en: 'Snare', fr: 'Caisse claire' }, kind: 'snare' },
		{ midi: 39, name: { en: 'Clap', fr: 'Clap' }, kind: 'perc' },
		{ midi: 42, name: { en: 'Closed hat', fr: 'Charleston fermé' }, kind: 'hat' },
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
		const { tune, tone, noise } = params;
		// How fast each piece dies away, and how much of it is pitched body rather than noise.
		const tau = {
			36: params.decay * 0.35,
			37: 0.03,
			38: params.decay * 0.4,
			39: params.decay * 0.4,
			42: 0.02 + params.decay * 0.1,
			45: params.decay * 0.5,
			46: 0.05 + params.decay * 0.6,
			48: params.decay * 0.5,
			49: 0.4 + params.decay * 2,
			50: params.decay * 0.5,
			51: 0.3 + params.decay * 1.2,
			52: 0.3 + params.decay * 1.5,
			55: 0.15 + params.decay * 0.6
		}[midi] ?? params.decay * 0.5;
		const length = Math.max(seconds, Math.min(8 * tau, 1.5));
		const out = new Float32Array(Math.ceil(length * sampleRate));
		const fade = Math.min(out.length >> 1, Math.round(0.02 * sampleRate)); // the last samples reach exactly zero
		const lowpass = 1 - Math.exp((-2 * Math.PI * (midi === 42 || midi === 46 || midi >= 49 ? 7000 : midi === 39 ? 1200 : 1800)) / sampleRate);
		const tom = { 45: 80, 48: 120, 50: 165 }[midi];
		let phase = 0;
		let lp = 0;
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			const white = random() * 2 - 1;
			lp += lowpass * (white - lp);
			const hiss = (white - lp) * Math.exp(-t / tau); // high-passed noise that dies away
			let body: number;
			let click = 0;
			if (midi === 36) {
				phase += (tune * (45 + 110 * Math.exp(-t * 28))) / sampleRate; // a sine dropping in pitch
				body = Math.tanh(2.2 * Math.sin(2 * Math.PI * phase)) * Math.exp(-t / tau); // saturated, so it speaks on small speakers too
				click = (white - lp) * Math.exp(-t / 0.004);
			} else if (midi === 38) {
				phase += (tune * 190) / sampleRate;
				// the two modes of the drum head, 190 Hz and 330 Hz
				body = Math.sin(2 * Math.PI * phase) * Math.exp(-t / (tau * 0.5)) + 0.5 * Math.sin(2 * Math.PI * phase * 1.74) * Math.exp(-t / (tau * 0.25));
			} else if (midi === 39) {
				body = 0;
				click = (white - lp) * (t < 0.03 ? ((t % 0.011) < 0.008 ? 1 : 0.2) : Math.exp(-(t - 0.03) / tau)); // three bursts, then a tail
			} else if (midi === 37) {
				phase += (tune * 1700) / sampleRate;
				body = Math.sin(2 * Math.PI * phase) * Math.exp(-t / tau);
				click = (white - lp) * Math.exp(-t / 0.002);
			} else if (midi === 42 || midi === 46 || midi >= 49) {
				body = 0;
				for (const hz of midi === 51 ? RIDE : HAT) body += Math.sin(2 * Math.PI * hz * tune * t) > 0 ? 1 : -1; // metallic squares
				body *= Math.exp(-t / tau) / 6;
				if (midi === 51) click = (white - lp) * Math.exp(-t / 0.004); // the ride's ping
			} else {
				phase += (tom! * tune * (1 + 0.6 * Math.exp(-t * 18))) / sampleRate;
				body = Math.sin(2 * Math.PI * phase) * Math.exp(-t / tau);
				click = (white - lp) * Math.exp(-t / 0.003);
			}
			// `noise` sets how much noise is left in; the clamp keeps the mix within -1..1.
			const x = Math.max(-1, Math.min(1, tone * body + (1 - tone) * (hiss + click) * (0.5 + noise)));
			out[i] = x * Math.min(1, (out.length - 1 - i) / fade);
		}
		return out;
	}
});
