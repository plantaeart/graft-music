import { defineInstrument } from './model.ts';
import { adsr, pulse, samples, sawtooth, sine, triangle } from './osc.ts';

/** A synth bass: one oscillator through a resonant low-pass filter that opens with the envelope. */
export const bass = defineInstrument({
	id: 'bass',
	name: { en: 'Synth bass', fr: 'Basse synthétique' },
	kind: 'bass',
	params: {
		wave: { label: { en: 'Wave', fr: 'Onde' }, options: ['sawtooth', 'square', 'triangle', 'sine'], default: 'sawtooth' },
		cutoff: { label: { en: 'Filter', fr: 'Filtre' }, min: 40, max: 8000, default: 500, unit: 'Hz' },
		resonance: { label: { en: 'Resonance', fr: 'Résonance' }, min: 0, max: 1, default: 0.3 },
		envAmount: { label: { en: 'Filter sweep', fr: 'Balayage du filtre' }, min: 0, max: 1, default: 0.6 },
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.05, default: 0 },
		wobble: { label: { en: 'Wobble rate', fr: 'Vitesse du wobble' }, min: 0, max: 20, default: 0, unit: 'Hz' },
		drive: { label: { en: 'Drive', fr: 'Saturation' }, min: 0, max: 1, default: 0 },
		sub: { label: { en: 'Sub', fr: 'Sous-grave' }, min: 0, max: 1, default: 0 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.005, unit: 's' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0, max: 2, default: 0.2, unit: 's' },
		sustain: { label: { en: 'Sustain', fr: 'Maintien' }, min: 0, max: 1, default: 0.6 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.08, unit: 's' }
	},
	presets: {
		bass: {},
		acid: { resonance: 0.85, envAmount: 0.9, decay: 0.15, sustain: 0.3 },
		sub: { wave: 'triangle', cutoff: 200, envAmount: 0, resonance: 0 },
		pick: { decay: 0.12, sustain: 0.2, envAmount: 0.8 },
		reese: { detune: 0.02, cutoff: 600, envAmount: 0.3, resonance: 0.1, sustain: 0.9 },
		wobble: { wobble: 3, resonance: 0.4, cutoff: 500, envAmount: 0.2 },
		long: { wave: 'sine', cutoff: 1500, envAmount: 0.2, decay: 0.9, sustain: 0.6, resonance: 0 },
		warm: { drive: 0.4 },
		grit: { drive: 0.8, resonance: 0.5, envAmount: 0.7 },
		solid: { sub: 0.6, cutoff: 400 }
	},
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(params.decay, sampleRate);
		const out = new Float32Array(hold + release);
		const steps = params.detune ? [freq / sampleRate, (freq * (1 + params.detune)) / sampleRate] : [freq / sampleRate]; // a second oscillator, slightly sharp
		const phases = [0, 0];
		const top = sampleRate / 6; // the filter stays stable below this frequency
		const damp = 1 - 0.9 * params.resonance;
		const drive = 1 + 4 * params.drive;
		const full = Math.tanh(drive);
		let low = 0;
		let band = 0;
		for (let i = 0; i < out.length; i++) {
			const env = adsr(i, hold, attack, decay, params.sustain, release);
			let x = 0;
			for (let v = 0; v < steps.length; v++) {
				x += params.wave === 'sawtooth' ? sawtooth(phases[v], steps[v]) : params.wave === 'square' ? pulse(phases[v], steps[v], 0.5) : params.wave === 'sine' ? sine(phases[v]) : triangle(phases[v]);
				phases[v] = (phases[v] + steps[v]) % 1;
			}
			const wobble = params.wobble ? 2 ** (2 * Math.sin((2 * Math.PI * params.wobble * i) / sampleRate)) : 1; // the filter swings two octaves each way
			const cutoff = Math.min(top, params.cutoff * 2 ** (4 * params.envAmount * env) * wobble); // up to 4 octaves above `cutoff`
			const f = 2 * Math.sin((Math.PI * cutoff) / sampleRate);
			low += f * band; // a state-variable filter
			band += f * (x / steps.length - low - damp * band);
			// drive rounds the wave off and adds harmonics; sub adds a clean sine at the same pitch for weight
			const shaped = params.drive || params.sub ? Math.tanh(drive * (low + params.sub * sine(phases[0]))) / full : low;
			out[i] = Math.max(-1, Math.min(1, shaped * env)); // a resonant filter can overshoot
		}
		return out;
	}
});
