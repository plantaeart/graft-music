import { defineInstrument } from './model.ts';
import { biquad, biquadRun, samples } from './osc.ts';

// The partials of each bar: [ratio to the note, level, share of the decay]. Marimba and vibraphone bars are
// undercut so that the second partial is two octaves up; a glockenspiel bar is a plain free bar (1 : 2.76 : 5.40 : 8.93).
const BARS = {
	marimba: [[1, 1, 1], [4, 0.3, 0.12], [10, 0.08, 0.05]],
	vibraphone: [[1, 1, 1], [4, 0.25, 0.3], [10, 0.06, 0.1]],
	glockenspiel: [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.2, 0.35], [8.93, 0.08, 0.2]],
	xylophone: [[1, 1, 0.6], [3, 0.5, 0.25], [6.3, 0.2, 0.12]]
} as const;

/** A struck bar: marimba, vibraphone, glockenspiel, xylophone. Each partial of the bar is a decaying sine. */
export const mallet = defineInstrument({
	id: 'mallet',
	name: { en: 'Mallet', fr: 'Instrument à maillets' },
	kind: 'chords',
	params: {
		bar: { label: { en: 'Bar', fr: 'Lame' }, options: ['marimba', 'vibraphone', 'glockenspiel', 'xylophone'], default: 'marimba' },
		hardness: { label: { en: 'Mallet hardness', fr: 'Dureté de la baguette' }, min: 0, max: 1, default: 0.4 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.05, max: 6, default: 1.2, unit: 's' },
		tremolo: { label: { en: 'Tremolo rate', fr: 'Vitesse du trémolo' }, min: 0, max: 20, default: 0, unit: 'Hz' },
		tremoloDepth: { label: { en: 'Tremolo depth', fr: 'Profondeur du trémolo' }, min: 0, max: 1, default: 0.5 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.3, unit: 's' }
	},
	presets: {
		marimba: {},
		vibraphone: { bar: 'vibraphone', hardness: 0.2, decay: 4, tremolo: 5 },
		glockenspiel: { bar: 'glockenspiel', hardness: 0.7, decay: 2.5 },
		xylophone: { bar: 'xylophone', hardness: 0.8, decay: 0.5 }
	},
	render({ freq, midi, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const out = new Float32Array(hold + release);
		const base = params.decay * 2 ** ((60 - midi) / 36); // high bars die away faster than low ones
		let total = 0;
		for (const [ratio, level, share] of BARS[params.bar]) {
			const hz = freq * ratio;
			if (hz > sampleRate * 0.45) continue;
			const w = (2 * Math.PI * hz) / sampleRate;
			const r = Math.exp(-1 / (base * share * sampleRate));
			const amplitude = ratio === 1 ? level : level * (0.3 + 1.4 * params.hardness); // a harder mallet wakes the upper partials
			const c1 = 2 * r * Math.cos(w);
			const c2 = r * r;
			let y1 = 0;
			let y2 = (-amplitude * Math.sin(w)) / (r * r); // so that y[n] = amplitude·r^n·sin((n + 1)·w)
			total += amplitude;
			for (let i = 0; i < out.length; i++) {
				const y = c1 * y1 - c2 * y2;
				y2 = y1;
				y1 = y;
				out[i] += y;
			}
		}
		// the knock of the mallet: a few milliseconds of noise, brighter with a harder mallet
		const knock = biquad('lowpass', 600 + 5000 * params.hardness, 0.7, sampleRate);
		const fall = Math.exp(-1 / (0.006 * sampleRate));
		const rise = Math.max(1, Math.round(0.001 * sampleRate));
		let burst = 0.25 * (0.3 + params.hardness);
		for (let i = 0; i < out.length && burst > 1e-4; i++) {
			out[i] += burst * Math.min(1, i / rise) * biquadRun(knock, random() * 2 - 1);
			burst *= fall;
		}
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			const motor = params.tremolo ? 1 - params.tremoloDepth * (0.5 - 0.5 * Math.cos(2 * Math.PI * params.tremolo * t)) : 1; // the spinning discs of a vibraphone
			out[i] = Math.max(-1, Math.min(1, (0.8 * out[i]) / total)) * motor * (i <= hold ? 1 : Math.max(0, (out.length - 1 - i) / release));
		}
		return out;
	}
});
