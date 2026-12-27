import { defineInstrument } from './model.ts';
import { samples } from './osc.ts';

// Hand drums drop a little in pitch when struck; claves and woodblocks are a short woody ping.
const SKIN: Record<number, number | undefined> = { 60: 420, 61: 310, 63: 250, 64: 180 };
const WOOD: Record<number, number | undefined> = { 75: 2500, 76: 1100, 77: 800 };
const JINGLES = [6200, 7400, 8900, 10300];

/** Hand and auxiliary percussion: shakers, tambourine, congas, bongos, cowbell, claves, woodblocks, triangle. */
export const percussion = defineInstrument({
	id: 'percussion',
	name: { en: 'Percussion', fr: 'Percussions' },
	kind: 'percussion',
	params: {
		tune: { label: { en: 'Tune', fr: 'Accordage' }, min: 0.5, max: 2, default: 1 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.02, max: 1.5, default: 0.3, unit: 's' },
		noise: { label: { en: 'Noise', fr: 'Souffle' }, min: 0, max: 1, default: 0.5 }
	},
	presets: {
		perc: {},
		latin: { decay: 0.25 },
		bright: { tune: 1.2, noise: 0.7 },
		dry: { decay: 0.12, noise: 0.2 },
		big: { decay: 0.8, tune: 0.8 }
	},
	pieces: [
		{ midi: 54, name: { en: 'Tambourine', fr: 'Tambourin' }, kind: 'perc' },
		{ midi: 56, name: { en: 'Cowbell', fr: 'Cloche' }, kind: 'perc' },
		{ midi: 60, name: { en: 'High bongo', fr: 'Bongo aigu' }, kind: 'perc' },
		{ midi: 61, name: { en: 'Low bongo', fr: 'Bongo grave' }, kind: 'perc' },
		{ midi: 63, name: { en: 'High conga', fr: 'Conga aigu' }, kind: 'perc' },
		{ midi: 64, name: { en: 'Low conga', fr: 'Conga grave' }, kind: 'perc' },
		{ midi: 69, name: { en: 'Cabasa', fr: 'Cabasa' }, kind: 'perc' },
		{ midi: 70, name: { en: 'Shaker', fr: 'Maracas' }, kind: 'perc' },
		{ midi: 75, name: { en: 'Claves', fr: 'Claves' }, kind: 'perc' },
		{ midi: 76, name: { en: 'High woodblock', fr: 'Bloc de bois aigu' }, kind: 'perc' },
		{ midi: 77, name: { en: 'Low woodblock', fr: 'Bloc de bois grave' }, kind: 'perc' },
		{ midi: 81, name: { en: 'Triangle', fr: 'Triangle' }, kind: 'perc' }
	],
	render({ midi, seconds, sampleRate, params, random }) {
		const { tune, noise } = params;
		const ring = params.decay / 0.3; // 1 at the default decay
		const skin = SKIN[midi];
		const wood = WOOD[midi];
		// How fast each piece dies away; shakers and cabasa stay short whatever the decay.
		const tau = skin ? 0.12 * ring : wood ? 0.035 * ring : midi === 81 ? 0.6 * ring : midi === 56 ? 0.18 * ring : midi === 54 ? 0.09 * ring : 0.035 * ring;
		const length = Math.max(seconds, Math.min(8 * tau, 1.5));
		const out = new Float32Array(Math.ceil(length * sampleRate));
		const fade = Math.min(out.length >> 1, Math.round(0.02 * sampleRate)); // the last samples reach exactly zero
		const lowpass = 1 - Math.exp((-2 * Math.PI * 9000) / sampleRate);
		let phase = 0;
		let lp = 0;
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			const white = random() * 2 - 1;
			lp += lowpass * (white - lp);
			const hiss = white - lp; // high-passed noise
			let x: number;
			if (skin) {
				phase += (tune * skin * (1 + 0.25 * Math.exp(-t * 40))) / sampleRate;
				x = Math.sin(2 * Math.PI * phase) * Math.exp(-t / tau) + 0.8 * noise * hiss * Math.exp(-t / 0.006);
			} else if (wood) {
				phase += (tune * wood) / sampleRate;
				x = Math.sin(2 * Math.PI * phase) * Math.exp(-t / tau) + 0.3 * noise * hiss * Math.exp(-t / 0.003);
			} else if (midi === 56) {
				// two square waves a little apart, like the classic drum machine's cowbell
				const a = Math.sin(2 * Math.PI * tune * 540 * t) > 0 ? 1 : -1;
				const b = Math.sin(2 * Math.PI * tune * 800 * t) > 0 ? 1 : -1;
				x = 0.3 * (a + b) * Math.exp(-t / tau) + 0.3 * noise * hiss * Math.exp(-t / 0.004);
			} else if (midi === 81) {
				x = 0;
				for (const hz of JINGLES) x += Math.sin(2 * Math.PI * hz * tune * t);
				x *= 0.25 * Math.exp(-t / tau);
			} else {
				// shaker, cabasa, tambourine: noise, the shaker with a soft attack
				const shake = midi === 70 ? 2.5 : midi === 69 ? 1.8 : 1; // a shaker is mostly air: it needs more level to be heard
				x = shake * hiss * Math.exp(-t / tau) * (midi === 70 ? Math.min(1, t / 0.012) : 1) * (0.5 + 0.5 * noise);
				if (midi === 54) for (const hz of JINGLES) x += 0.12 * Math.sin(2 * Math.PI * hz * tune * t) * Math.exp(-t / tau);
			}
			out[i] = Math.max(-1, Math.min(1, x)) * Math.min(1, (out.length - 1 - i) / fade);
		}
		return out;
	}
});
