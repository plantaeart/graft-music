import { defineInstrument } from './model.ts';
import { adsr, biquad, biquadRun, pulse, samples, vibrato } from './osc.ts';

// How each voice is made: the width of the reed's pulse (a square is a clarinet: odd harmonics only), the
// resonances of the bore [Hz, boost in dB, sharpness], and where the highs end.
const VOICES = {
	clarinet: { duty: 0.5, peaks: [[1100, 3, 2], [2700, 4, 2]], high: 3500 },
	saxophone: { duty: 0.3, peaks: [[600, 6, 2], [1700, 5, 2.5]], high: 5000 },
	oboe: { duty: 0.15, peaks: [[1000, 7, 3], [3000, 6, 3]], high: 6000 }
} as const;

/** A single-reed wind: the pulse of the reed shaped by the resonances of the bore, with breath noise. */
export const woodwind = defineInstrument({
	id: 'woodwind',
	name: { en: 'Woodwind', fr: 'Bois' },
	kind: 'lead',
	params: {
		voice: { label: { en: 'Voice', fr: 'Voix' }, options: ['clarinet', 'saxophone', 'oboe'], default: 'clarinet' },
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.5 },
		breath: { label: { en: 'Breath', fr: 'Souffle' }, min: 0, max: 1, default: 0.2 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.04, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.08, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 5, unit: 'Hz' }
	},
	presets: {
		clarinet: {},
		saxophone: { voice: 'saxophone', vibratoDepth: 0.2, breath: 0.3, attack: 0.05 },
		oboe: { voice: 'oboe', brightness: 0.7, breath: 0.1 },
		breathy: { breath: 0.8, attack: 0.12, brightness: 0.3 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const decay = samples(0.08, sampleRate);
		const out = new Float32Array(hold + release);
		const voice = VOICES[params.voice];
		const peaks = voice.peaks.map(([hz, gain, q]) => biquad('peaking', hz, q, sampleRate, gain));
		const top = biquad('lowpass', voice.high * 2 ** (2 * params.brightness - 1), 0.7, sampleRate);
		const air = biquad('bandpass', 3000, 0.7, sampleRate);
		let phase = 0;
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			const step = (freq * vibrato(t, params.vibratoDepth, params.vibratoRate)) / sampleRate;
			let x = pulse(phase, step, voice.duty);
			phase = (phase + step) % 1;
			const chiff = Math.exp(-t / 0.04); // the breath is loudest as the note starts
			x += params.breath * 0.12 * biquadRun(air, random() * 2 - 1) * (1 + 4 * chiff);
			for (const peak of peaks) x = biquadRun(peak, x);
			x = biquadRun(top, x);
			out[i] = Math.max(-1, Math.min(1, 0.6 * x * adsr(i, hold, attack, decay, 0.85, release)));
		}
		return out;
	}
});
