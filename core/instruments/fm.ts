import { defineInstrument } from './model.ts';
import { adsr, samples } from './osc.ts';

/** Two-operator FM: a sine carrier whose frequency is modulated by a second sine. Bells, electric pianos, brass. */
export const fm = defineInstrument({
	id: 'fm',
	name: { en: 'FM', fr: 'FM' },
	kind: 'chords',
	params: {
		ratio: { label: { en: 'Harmonic ratio', fr: 'Rapport harmonique' }, min: 0.25, max: 8, default: 2 },
		index: { label: { en: 'Modulation', fr: 'Modulation' }, min: 0, max: 10, default: 2 },
		indexDecay: { label: { en: 'Modulation decay', fr: 'Déclin de la modulation' }, min: 0, max: 3, default: 0.5, unit: 's' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0, max: 2, default: 0.4, unit: 's' },
		sustain: { label: { en: 'Sustain', fr: 'Maintien' }, min: 0, max: 1, default: 0.5 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.1, unit: 's' }
	},
	presets: {
		bell: { ratio: 3.5, index: 4, indexDecay: 0.6, decay: 1.2, sustain: 0, release: 0.4 },
		epiano: { ratio: 1, index: 1.5, indexDecay: 0.25, decay: 0.6, sustain: 0.3 },
		brass: { ratio: 1, index: 3, indexDecay: 0.3, attack: 0.04, sustain: 0.8 },
		metal: { ratio: 0.5, index: 3, decay: 0.2, sustain: 0.5 },
		marimba: { ratio: 4, index: 0.7, indexDecay: 0.04, decay: 0.35, sustain: 0, release: 0.1 },
		vibes: { ratio: 4, index: 0.4, indexDecay: 0.3, decay: 1.5, sustain: 0, release: 0.5 },
		kalimba: { ratio: 5.4, index: 1.2, indexDecay: 0.03, decay: 0.4, sustain: 0, release: 0.1 },
		musicbox: { ratio: 6, index: 1, indexDecay: 0.1, decay: 0.8, sustain: 0, release: 0.3 },
		steel: { ratio: 2.76, index: 1.5, indexDecay: 0.2, decay: 0.6, sustain: 0.1 }
	},
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(params.decay, sampleRate);
		const out = new Float32Array(hold + release);
		// Carson's rule: the sidebands reach (index + 1) × ratio above the carrier. Lower the index so they stay below what the sample rate can hold.
		const room = (0.9 * sampleRate) / 2 / freq - 1;
		const index = Math.min(params.index, Math.max(0, room / params.ratio - 1));
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			// the modulation starts deep and settles at a fifth of its depth: a bright attack that mellows
			const depth = index * (0.2 + 0.8 * (params.indexDecay ? Math.exp(-t / params.indexDecay) : 0));
			const modulated = 2 * Math.PI * freq * t + depth * Math.sin(2 * Math.PI * freq * params.ratio * t);
			out[i] = Math.sin(modulated) * adsr(i, hold, attack, decay, params.sustain, release);
		}
		return out;
	}
});
