import { defineInstrument } from './model.ts';
import { adsr, pulse, samples, triangle, vibrato } from './osc.ts';

/** The retro console sound: a pulse, a triangle or a sample-and-hold noise, with an ADSR envelope and a vibrato. */
export const chip = defineInstrument({
	id: 'chip',
	name: { en: 'Chip', fr: 'Chip' },
	kind: 'lead',
	params: {
		wave: { label: { en: 'Wave', fr: 'Onde' }, options: ['square', 'pulse', 'triangle', 'noise'], default: 'square' },
		duty: { label: { en: 'Pulse width', fr: 'Largeur de pulsation' }, min: 0.05, max: 0.95, default: 0.25 },
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.05, default: 0 },
		sub: { label: { en: 'Sub octave', fr: 'Sous-octave' }, min: 0, max: 1, default: 0 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0, max: 2, default: 0.1, unit: 's' },
		sustain: { label: { en: 'Sustain', fr: 'Maintien' }, min: 0, max: 1, default: 0.7 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.05, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 6, unit: 'Hz' }
	},
	presets: {
		square: {},
		lead: { wave: 'pulse', duty: 0.25, vibratoDepth: 0.3, release: 0.15 },
		bass: { wave: 'triangle', decay: 0.2, sustain: 0.5, release: 0.08 },
		blip: { wave: 'pulse', duty: 0.125, decay: 0.08, sustain: 0, release: 0.03 },
		noise: { wave: 'noise', decay: 0.3, sustain: 0.2 },
		fat: { wave: 'pulse', duty: 0.25, detune: 0.008, sub: 0.4, release: 0.12 },
		organ: { wave: 'square', detune: 0.005, sub: 0.5, attack: 0.02, decay: 0, sustain: 1, release: 0.1 },
		hollow: { wave: 'pulse', duty: 0.5, detune: 0.012, vibratoDepth: 0.2, vibratoRate: 5 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(params.decay, sampleRate);
		const out = new Float32Array(hold + release);
		const voices = params.detune ? [1, 1 + params.detune] : [1]; // a second oscillator, slightly sharp
		const phases = [0, 0];
		let held = 0;
		let sub = 0;
		for (let i = 0; i < out.length; i++) {
			const step = (freq * vibrato(i / sampleRate, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			let x = 0;
			for (let v = 0; v < voices.length; v++) {
				const size = step * voices[v];
				if (params.wave === 'noise') {
					if (phases[v] + size >= 1) held = random() * 2 - 1; // a new random value at every period
					x += held;
				} else if (params.wave === 'triangle') x += triangle(phases[v]);
				else x += pulse(phases[v], size, params.wave === 'square' ? 0.5 : params.duty);
				phases[v] = (phases[v] + size) % 1;
			}
			x /= voices.length;
			if (params.sub) x = (x + params.sub * triangle(sub)) / (1 + params.sub); // a triangle one octave below, for weight
			out[i] = x * adsr(i, hold, attack, decay, params.sustain, release);
			sub = (sub + step / 2) % 1;
		}
		return out;
	}
});
