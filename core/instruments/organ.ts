import { defineInstrument } from './model.ts';
import { adsr, samples, vibrato } from './osc.ts';

const HARMONICS = [2, 3, 4, 6, 8] as const; // the drawbars above the fundamental

/** A drawbar organ: the fundamental plus five harmonics, each with its own level. */
export const organ = defineInstrument({
	id: 'organ',
	name: { en: 'Organ', fr: 'Orgue' },
	kind: 'chords',
	params: {
		harmonic2: { label: { en: 'Octave', fr: 'Octave' }, min: 0, max: 1, default: 0.6 },
		harmonic3: { label: { en: 'Fifth', fr: 'Quinte' }, min: 0, max: 1, default: 0.4 },
		harmonic4: { label: { en: 'Two octaves', fr: 'Deux octaves' }, min: 0, max: 1, default: 0.3 },
		harmonic6: { label: { en: 'Third above', fr: 'Tierce supérieure' }, min: 0, max: 1, default: 0.1 },
		harmonic8: { label: { en: 'Three octaves', fr: 'Trois octaves' }, min: 0, max: 1, default: 0.1 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.05, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 6, unit: 'Hz' }
	},
	presets: {
		organ: {},
		soft: { harmonic2: 0.2, harmonic3: 0.1, harmonic4: 0, harmonic6: 0, harmonic8: 0 },
		full: { harmonic2: 1, harmonic3: 0.8, harmonic4: 0.8, harmonic6: 0.6, harmonic8: 0.5 },
		spinning: { vibratoDepth: 0.35, vibratoRate: 5.5, harmonic3: 0.2 },
		jazz: { harmonic2: 0.8, harmonic3: 0.9, harmonic4: 0.5, harmonic6: 0, harmonic8: 0 },
		church: { harmonic2: 0.3, harmonic3: 0.5, harmonic4: 0.2, harmonic6: 0.1, harmonic8: 0.5, release: 0.4 },
		accordion: { harmonic2: 0.7, harmonic3: 0.55, harmonic4: 0.45, harmonic6: 0.3, harmonic8: 0.2, attack: 0.04, release: 0.08, vibratoDepth: 0.12, vibratoRate: 6 }
	},
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const levels = HARMONICS.map((h) => params[`harmonic${h}` as keyof typeof params] as number);
		const total = 1 + levels.reduce((sum, level) => sum + level, 0);
		let phase = 0;
		for (let i = 0; i < out.length; i++) {
			phase += (freq * vibrato(i / sampleRate, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			let x = Math.sin(2 * Math.PI * phase);
			for (let h = 0; h < HARMONICS.length; h++) x += levels[h] * Math.sin(2 * Math.PI * HARMONICS[h] * phase);
			out[i] = (x / total) * adsr(i, hold, attack, 0, 1, release);
		}
		return out;
	}
});
