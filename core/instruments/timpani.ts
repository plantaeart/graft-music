import { defineInstrument } from './model.ts';
import { biquad, biquadRun, samples } from './osc.ts';

// The modes of the head that sound: [ratio to the note, level, share of the decay]. They are close to
// 1 : 1.5 : 2 : 2.5 : 3, which is why a timpani has a pitch.
const MODES = [[1, 1, 1], [1.5, 0.55, 0.7], [1.98, 0.3, 0.5], [2.44, 0.18, 0.35], [2.91, 0.1, 0.25]] as const;

/** A timpani: a struck membrane whose lowest modes are nearly harmonic, with the pitch settling after the stroke. */
export const timpani = defineInstrument({
	id: 'timpani',
	name: { en: 'Timpani', fr: 'Timbale' },
	kind: 'percussion',
	params: {
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.3, max: 6, default: 2.2, unit: 's' },
		hardness: { label: { en: 'Mallet hardness', fr: 'Dureté de la baguette' }, min: 0, max: 1, default: 0.3 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.01, max: 2, default: 0.25, unit: 's' }
	},
	presets: {
		timpani: {},
		soft: { hardness: 0.1, decay: 2.8 },
		hard: { hardness: 0.8, decay: 1.6 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const out = new Float32Array(hold + release);
		const thump = biquad('lowpass', 300 + 2500 * params.hardness, 0.7, sampleRate);
		const total = MODES.reduce((sum, [, level]) => sum + level, 0);
		const falls = MODES.map(([, , share]) => Math.exp(-1 / (params.decay * share * sampleRate)));
		const envelopes = MODES.map(([, level]) => level / total);
		const rise = Math.max(1, Math.round(0.001 * sampleRate));
		let knock = 0.5 * (0.3 + params.hardness);
		const knockFall = Math.exp(-1 / (0.012 * sampleRate));
		let bend = 0.02; // the head tightens under the stroke, then relaxes: the pitch starts a little sharp
		const bendFall = Math.exp(-1 / (0.04 * sampleRate));
		let phase = 0;
		for (let i = 0; i < out.length; i++) {
			phase += (2 * Math.PI * freq * (1 + bend)) / sampleRate;
			bend *= bendFall;
			let x = 0;
			for (let m = 0; m < MODES.length; m++) {
				x += envelopes[m] * Math.sin(phase * MODES[m][0]);
				envelopes[m] *= falls[m];
			}
			x += knock * Math.min(1, i / rise) * biquadRun(thump, random() * 2 - 1);
			knock *= knockFall;
			out[i] = Math.max(-1, Math.min(1, Math.tanh(1.4 * x))) * (i <= hold ? 1 : Math.max(0, (out.length - 1 - i) / release));
		}
		return out;
	}
});
