import { defineInstrument } from './model.ts';
import { adsr, samples, sawtooth } from './osc.ts';

/** A soft pad: three detuned saws through a low-pass filter, with a slow attack and release. */
export const pad = defineInstrument({
	id: 'pad',
	name: { en: 'Pad', fr: 'Nappe' },
	kind: 'pad',
	params: {
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.05, default: 0.012 },
		cutoff: { label: { en: 'Filter', fr: 'Filtre' }, min: 100, max: 8000, default: 1800, unit: 'Hz' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 3, default: 0.25, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 3, default: 0.6, unit: 's' }
	},
	presets: {
		warm: { cutoff: 1200, attack: 0.3, release: 0.8 },
		bright: { cutoff: 4500, detune: 0.02, attack: 0.05, release: 0.4 },
		slow: { cutoff: 900, attack: 1, release: 1.5 },
		strings: { detune: 0.008, cutoff: 3200, attack: 0.08, release: 0.35 },
		dark: { cutoff: 500, detune: 0.015, attack: 0.6, release: 1 },
		glass: { cutoff: 6000, detune: 0.03, attack: 0.02, release: 0.3 }
	},
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const steps = [1 - params.detune, 1, 1 + params.detune].map((ratio) => (freq * ratio) / sampleRate);
		const phases = [0, 0, 0];
		const smooth = 1 - Math.exp((-2 * Math.PI * params.cutoff) / sampleRate);
		let first = 0;
		let second = 0;
		for (let i = 0; i < out.length; i++) {
			let x = 0;
			for (let v = 0; v < 3; v++) {
				x += sawtooth(phases[v], steps[v]);
				phases[v] = (phases[v] + steps[v]) % 1;
			}
			first += smooth * (x / 3 - first); // two one-pole filters in a row
			second += smooth * (first - second);
			out[i] = second * adsr(i, hold, attack, 0, 1, release);
		}
		return out;
	}
});
