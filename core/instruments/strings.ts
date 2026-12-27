import { defineInstrument } from './model.ts';
import { adsr, biquad, biquadRun, samples, sawtooth, vibrato } from './osc.ts';

// The resonances of the body, [Hz, boost in dB, sharpness]: the air, the main wood resonances, and the "bridge hill".
const BODIES = {
	violin: [[275, 5, 3], [460, 5, 3], [550, 4, 3], [700, 3, 3], [2500, 6, 1.2]],
	cello: [[100, 5, 3], [175, 5, 3], [300, 4, 3], [500, 3, 3], [1800, 5, 1.2]]
} as const;

/** Bowed strings: a few sawtooths, each with its own vibrato, through the resonances of a violin or cello body. */
export const strings = defineInstrument({
	id: 'strings',
	name: { en: 'Strings', fr: 'Cordes' },
	kind: 'pad',
	params: {
		body: { label: { en: 'Body', fr: 'Caisse' }, options: ['violin', 'cello'], default: 'violin' },
		players: { label: { en: 'Players', fr: 'Musiciens' }, min: 1, max: 6, default: 3 },
		detune: { label: { en: 'Detune', fr: 'Désaccordage' }, min: 0, max: 0.02, default: 0.006 },
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.5 },
		bow: { label: { en: 'Bow noise', fr: 'Bruit d’archet' }, min: 0, max: 1, default: 0.15 },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 2, default: 0.12, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 3, default: 0.3, unit: 's' },
		vibratoDepth: { label: { en: 'Vibrato depth', fr: 'Profondeur du vibrato' }, min: 0, max: 1, default: 0.25 },
		vibratoRate: { label: { en: 'Vibrato rate', fr: 'Vitesse du vibrato' }, min: 1, max: 20, default: 5.5, unit: 'Hz' },
		tremolo: { label: { en: 'Tremolo rate', fr: 'Vitesse du tremolo' }, min: 0, max: 20, default: 0, unit: 'Hz' }
	},
	presets: {
		violin: {},
		cello: { body: 'cello', attack: 0.15, brightness: 0.4 },
		solo: { players: 1, detune: 0, vibratoDepth: 0.4, bow: 0.25 },
		section: { players: 6, detune: 0.01, vibratoDepth: 0.15, attack: 0.2 },
		tremolo: { players: 4, tremolo: 13, attack: 0.05 },
		marcato: { attack: 0.03, release: 0.15, brightness: 0.7 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = samples(params.attack, sampleRate);
		const out = new Float32Array(hold + release);
		const players = Math.round(params.players);
		// every player is a little sharp or flat, vibrates at their own rate, and starts the vibrato after their own delay
		const steps: number[] = [];
		const phases: number[] = [];
		const rates: number[] = [];
		const delays: number[] = [];
		for (let p = 0; p < players; p++) {
			const offset = players > 1 ? (p / (players - 1)) * 2 - 1 : 0;
			steps.push((freq * (1 + params.detune * offset)) / sampleRate);
			phases.push(random());
			rates.push(params.vibratoRate * (0.9 + 0.2 * random()));
			delays.push(0.1 + 0.3 * random());
		}
		const peaks = BODIES[params.body].map(([hz, gain, q]) => biquad('peaking', hz, q, sampleRate, gain));
		const air = biquad('highpass', params.body === 'cello' ? 60 : 150, 0.7, sampleRate);
		const top = biquad('lowpass', 1500 + 5500 * params.brightness, 0.7, sampleRate);
		for (let i = 0; i < out.length; i++) {
			const t = i / sampleRate;
			let x = 0;
			for (let p = 0; p < players; p++) {
				const depth = params.vibratoDepth * Math.min(1, Math.max(0, (t - delays[p]) / 0.3)); // the vibrato comes in after the bow has settled
				const step = steps[p] * vibrato(t, depth, rates[p]);
				x += sawtooth(phases[p], step);
				phases[p] = (phases[p] + step) % 1;
			}
			x = x / players + params.bow * 0.06 * (random() * 2 - 1); // the rosin of the bow
			for (const peak of peaks) x = biquadRun(peak, x);
			x = biquadRun(top, biquadRun(air, x));
			const stroke = params.tremolo ? 0.55 + 0.45 * Math.sin(2 * Math.PI * params.tremolo * t) : 1; // the bow going back and forth
			out[i] = Math.max(-1, Math.min(1, 0.4 * x * stroke * adsr(i, hold, attack, 0, 1, release)));
		}
		return out;
	}
});
