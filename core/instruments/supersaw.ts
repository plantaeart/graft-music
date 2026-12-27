import { defineInstrument } from './model.ts';
import { adsr, samples, sawtooth } from './osc.ts';

const VOICES = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]; // the seven saws, as multiples of the detune

/** Seven detuned saws through a low-pass filter: the big lead and stab of dance music. */
export const supersaw = defineInstrument({
	id: 'supersaw',
	name: { en: 'Supersaw', fr: 'Super-scie' },
	kind: 'lead',
	params: {
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.05, default: 0.012 },
		cutoff: { label: { en: 'Filter', fr: 'Filtre' }, min: 200, max: 12000, default: 6000, unit: 'Hz' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0, max: 2, default: 0.2, unit: 's' },
		sustain: { label: { en: 'Sustain', fr: 'Maintien' }, min: 0, max: 1, default: 0.7 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.15, unit: 's' }
	},
	presets: {
		lead: {},
		stab: { decay: 0.15, sustain: 0.15, release: 0.1, cutoff: 8000 },
		trance: { detune: 0.022, cutoff: 9000, release: 0.3 },
		soft: { detune: 0.006, cutoff: 2500, attack: 0.03 },
		rave: { detune: 0.03, cutoff: 10000, decay: 0.1, sustain: 0.4, release: 0.08 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(params.decay, sampleRate);
		const out = new Float32Array(hold + release);
		const steps = VOICES.map((voice) => (freq * (1 + voice * params.detune)) / sampleRate);
		const phases = VOICES.map(() => random()); // a random start keeps the seven saws from adding up to one loud click
		const smooth = 1 - Math.exp((-2 * Math.PI * Math.min(params.cutoff, sampleRate / 6)) / sampleRate);
		let first = 0;
		let second = 0;
		for (let i = 0; i < out.length; i++) {
			let x = 0;
			for (let v = 0; v < steps.length; v++) {
				x += sawtooth(phases[v], steps[v]);
				phases[v] = (phases[v] + steps[v]) % 1;
			}
			first += smooth * (x / 3.5 - first); // two one-pole filters in a row
			second += smooth * (first - second);
			out[i] = Math.tanh(1.2 * second * adsr(i, hold, attack, decay, params.sustain, release)); // seven saws can add up to a loud peak: round it off instead of clipping
		}
		return out;
	}
});
