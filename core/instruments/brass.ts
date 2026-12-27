import { defineInstrument } from './model.ts';
import { adsr, biquad, biquadRun, samples, sawtooth, vibrato } from './osc.ts';

// The fixed resonance of each voice, [Hz, boost in dB, sharpness]: it does not follow the pitch. A section has none.
const FORMANTS = {
	section: null,
	trumpet: [1300, 7, 1.5],
	horn: [450, 4, 1.2],
	trombone: [650, 5, 1.3]
} as const;

/**
 * A brass section: two saws through a resonant low-pass filter that opens and closes with the volume of the
 * note, because a brass player gets brighter as they play louder.
 */
export const brass = defineInstrument({
	id: 'brass',
	name: { en: 'Brass', fr: 'Cuivres' },
	kind: 'lead',
	params: {
		voice: { label: { en: 'Voice', fr: 'Voix' }, options: ['section', 'trumpet', 'horn', 'trombone'], default: 'section' },
		cutoff: { label: { en: 'Filter', fr: 'Filtre' }, min: 100, max: 8000, default: 700, unit: 'Hz' },
		envAmount: { label: { en: 'Filter sweep', fr: 'Balayage du filtre' }, min: 0, max: 1, default: 0.7 },
		resonance: { label: { en: 'Resonance', fr: 'Résonance' }, min: 0, max: 1, default: 0.25 },
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.02, default: 0.004 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.04, unit: 's' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0, max: 2, default: 0.25, unit: 's' },
		sustain: { label: { en: 'Sustain', fr: 'Maintien' }, min: 0, max: 1, default: 0.75 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.12, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0.15 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 5.5, unit: 'Hz' }
	},
	presets: {
		brass: {},
		stab: { attack: 0.01, decay: 0.12, sustain: 0.2, release: 0.08, envAmount: 0.9, cutoff: 900 },
		swell: { attack: 0.35, decay: 0.2, sustain: 1, release: 0.3, envAmount: 0.5 },
		trumpet: { voice: 'trumpet', cutoff: 900, envAmount: 0.85, attack: 0.025, decay: 0.2, sustain: 0.8, vibratoDepth: 0.2 },
		horn: { voice: 'horn', cutoff: 450, envAmount: 0.5, resonance: 0.1, attack: 0.08, vibratoDepth: 0.05, detune: 0.002 },
		trombone: { voice: 'trombone', cutoff: 600, envAmount: 0.75, attack: 0.045, vibratoDepth: 0.1 }
	},
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(params.decay, sampleRate);
		const out = new Float32Array(hold + release);
		const steps = [1 - params.detune, 1 + params.detune];
		const phases = [0, 0.5];
		const top = sampleRate / 6; // the filter stays stable below this frequency
		const damp = 1 - 0.9 * params.resonance;
		const follow = Math.sqrt(freq / 220); // the filter follows the pitch, at half the rate
		const formant = FORMANTS[params.voice];
		const mouth = formant ? biquad('peaking', formant[0], formant[2], sampleRate, formant[1]) : null;
		let low = 0;
		let band = 0;
		for (let i = 0; i < out.length; i++) {
			const env = adsr(i, hold, attack, decay, params.sustain, release);
			const step = (freq * vibrato(i / sampleRate, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			let x = 0;
			for (let v = 0; v < 2; v++) {
				x += sawtooth(phases[v], step * steps[v]);
				phases[v] = (phases[v] + step * steps[v]) % 1;
			}
			const cutoff = Math.min(top, params.cutoff * follow * 2 ** (4 * params.envAmount * env)); // up to 4 octaves above `cutoff`
			const f = 2 * Math.sin((Math.PI * cutoff) / sampleRate);
			low += f * band; // a state-variable filter
			band += f * (x / 2 - low - damp * band);
			out[i] = Math.max(-1, Math.min(1, (mouth ? 0.8 * biquadRun(mouth, low) : low) * env)); // a resonant filter can overshoot
		}
		return out;
	}
});
