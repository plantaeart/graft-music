import { defineInstrument } from './model.ts';
import { adsr, samples, sawtooth, vibrato } from './osc.ts';

// The three formants (the resonances of the mouth) of each vowel, in Hz, and how loud each one is.
const VOWELS = {
	a: [800, 1150, 2900],
	e: [350, 2000, 2800],
	i: [270, 2140, 2950],
	o: [450, 800, 2830],
	u: [325, 700, 2700]
} as const;
const LEVELS = [1, 0.5, 0.25];
const DAMPING = 0.12; // a narrow resonance

/** A choir: two saws through the three resonances of a sung vowel. */
export const voice = defineInstrument({
	id: 'voice',
	name: { en: 'Choir', fr: 'Chœur' },
	kind: 'pad',
	params: {
		vowel: { label: { en: 'Vowel', fr: 'Voyelle' }, options: ['a', 'e', 'i', 'o', 'u'], default: 'a' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 3, default: 0.12, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 3, default: 0.4, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0.15 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 5.5, unit: 'Hz' },
		breath: { label: { en: 'Breath', fr: 'Souffle' }, min: 0, max: 1, default: 0.1 }
	},
	presets: {
		aah: {},
		ooh: { vowel: 'u' },
		eeh: { vowel: 'e' },
		ohh: { vowel: 'o' },
		whisper: { breath: 1, attack: 0.3 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const formants = VOWELS[params.vowel].map((hz) => 2 * Math.sin((Math.PI * hz) / sampleRate)); // each band-pass's coefficient
		const low = [0, 0, 0];
		const band = [0, 0, 0];
		let phase = 0;
		let other = 0.3;
		for (let i = 0; i < out.length; i++) {
			const step = (freq * vibrato(i / sampleRate, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			const source = sawtooth(phase, step) + sawtooth(other, step * 1.004) + 0.5 * params.breath * (random() * 2 - 1); // two voices, slightly apart
			phase = (phase + step) % 1;
			other = (other + step * 1.004) % 1;
			let x = 0;
			for (let k = 0; k < formants.length; k++) {
				low[k] += formants[k] * band[k]; // a state-variable filter, read at its band output
				const high = source - low[k] - DAMPING * band[k];
				band[k] += formants[k] * high;
				x += LEVELS[k] * band[k];
			}
			out[i] = Math.max(-1, Math.min(1, x * 0.22 * adsr(i, hold, attack, 0, 1, release)));
		}
		return out;
	}
});
