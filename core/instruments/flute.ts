import { defineInstrument } from './model.ts';
import { adsr, samples, sine, vibrato } from './osc.ts';

/** A breathy sine with a little second harmonic: flute, whistle, ocarina, recorder. */
export const flute = defineInstrument({
	id: 'flute',
	name: { en: 'Flute', fr: 'Flûte' },
	kind: 'lead',
	params: {
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.3 },
		breath: { label: { en: 'Breath', fr: 'Souffle' }, min: 0, max: 1, default: 0.2 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.06, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.08, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0.15 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 5, unit: 'Hz' }
	},
	presets: {
		flute: {},
		whistle: { breath: 0.05, brightness: 0, vibratoDepth: 0.3, attack: 0.03 },
		ocarina: { breath: 0.35, brightness: 0.1, vibratoDepth: 0, attack: 0.04 },
		recorder: { breath: 0.3, brightness: 0.2, vibratoDepth: 0.1, attack: 0.05 },
		shakuhachi: { breath: 0.65, brightness: 0.45, attack: 0.08, release: 0.25, vibratoDepth: 0.35, vibratoRate: 4.5 },
		ney: { breath: 0.8, brightness: 0.25, attack: 0.06, release: 0.18, vibratoDepth: 0.25, vibratoRate: 5.5 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const smooth = 1 - Math.exp((-2 * Math.PI * Math.min(freq * 4, sampleRate / 6)) / sampleRate); // the breath is noise around the pitch
		let phase = 0;
		let air = 0;
		for (let i = 0; i < out.length; i++) {
			const step = (freq * vibrato(i / sampleRate, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			air += smooth * (random() * 2 - 1 - air);
			const tone = sine(phase) + 0.3 * params.brightness * sine(phase * 2);
			out[i] = Math.max(-1, Math.min(1, (0.7 * tone + params.breath * air) * adsr(i, hold, attack, 0, 1, release)));
			phase = (phase + step) % 1;
		}
		return out;
	}
});
