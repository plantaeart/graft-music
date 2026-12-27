import { defineInstrument } from './model.ts';
import { adsr, pulse, samples, sawtooth, sine, triangle, vibrato } from './osc.ts';

/** A pitch sweep: one oscillator gliding from one pitch to another. Sound effects, drops, zaps. */
export const sfx = defineInstrument({
	id: 'sfx',
	name: { en: 'Sound effect', fr: 'Effet sonore' },
	kind: 'fx',
	params: {
		wave: { label: { en: 'Wave', fr: 'Onde' }, options: ['square', 'sawtooth', 'triangle', 'sine', 'noise'], default: 'square' },
		from: { label: { en: 'Start pitch', fr: 'Hauteur de départ' }, min: 20, max: 8000, default: 880, unit: 'Hz' },
		to: { label: { en: 'End pitch', fr: 'Hauteur de fin' }, min: 20, max: 8000, default: 880, unit: 'Hz' },
		seconds: { label: { en: 'Length', fr: 'Durée' }, min: 0.02, max: 3, default: 0.2, unit: 's' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.05, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 6, unit: 'Hz' }
	},
	presets: {},
	render({ seconds, sampleRate, params, random }) {
		const hold = Math.max(samples(seconds, sampleRate), samples(params.seconds, sampleRate));
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const sweep = Math.log(params.to / params.from) / params.seconds;
		let phase = 0;
		let held = 0;
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			const step = (params.from * Math.exp(sweep * Math.min(t, params.seconds)) * vibrato(t, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			let x: number;
			if (params.wave === 'noise') {
				if (phase + step >= 1) held = random() * 2 - 1;
				x = held;
			} else if (params.wave === 'sawtooth') x = sawtooth(phase, step);
			else if (params.wave === 'triangle') x = triangle(phase);
			else if (params.wave === 'sine') x = sine(phase);
			else x = pulse(phase, step, 0.5);
			out[i] = x * adsr(i, hold, attack, 0, 1, release);
			phase = (phase + step) % 1;
		}
		return out;
	}
});
