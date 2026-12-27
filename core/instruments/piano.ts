import { defineInstrument } from './model.ts';
import { biquad, biquadRun, samples } from './osc.ts';

/**
 * A piano: every partial of two slightly mistuned strings is a decaying sine, the way a struck string really rings.
 * The partials are stretched a little (inharmonic), the high ones die faster, and each one fades in two stages:
 * the prompt sound, then the long aftersound.
 */
export const piano = defineInstrument({
	id: 'piano',
	name: { en: 'Piano', fr: 'Piano' },
	kind: 'chords',
	params: {
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.5 },
		hammer: { label: { en: 'Hammer position', fr: 'Position du marteau' }, min: 0.05, max: 0.5, default: 0.12 },
		inharmonicity: { label: { en: 'Inharmonicity', fr: 'Inharmonicité' }, min: 0, max: 0.01, default: 0.0006 },
		detune: { label: { en: 'Detune (cents)', fr: 'Désaccordage (centièmes)' }, min: 0, max: 10, default: 0.7 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.1, max: 6, default: 2.5, unit: 's' },
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 0.05, default: 0.003, unit: 's' },
		thump: { label: { en: 'Hammer noise', fr: 'Bruit du marteau' }, min: 0, max: 1, default: 0.15 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.2, unit: 's' }
	},
	presets: {
		grand: {},
		bright: { brightness: 0.9, hammer: 0.08 },
		mellow: { brightness: 0.2, hammer: 0.2, thump: 0.25 },
		honky: { detune: 6, brightness: 0.7 },
		felt: { brightness: 0.05, thump: 0.5, attack: 0.01 }
	},
	render({ freq, midi, seconds, sampleRate, params, random }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const attack = Math.max(1, samples(params.attack, sampleRate));
		const out = new Float32Array(hold + release);
		const base = params.decay * 2 ** ((60 - midi) / 30); // high notes die away faster than low ones
		const spread = 2 ** (params.detune / 2400) - 1; // half the distance between the two strings
		const slope = 1.8 - 1.2 * params.brightness;
		const stiff = params.inharmonicity * 2 ** ((midi - 60) / 12); // a short, stiff string is more inharmonic than a long one
		// Each partial of each string is two resonators (prompt and aftersound): y[n] = c1·y[n-1] - c2·y[n-2].
		const c1 = new Float64Array(288);
		const c2 = new Float64Array(288);
		const y1 = new Float64Array(288); // zero: every partial starts in sine phase
		const y2 = new Float64Array(288);
		let count = 0;
		let total = 0;
		for (let k = 1; k <= 72; k++) {
			const hz = freq * k * Math.sqrt(1 + stiff * k * k); // stretched, like a stiff string
			if (hz > sampleRate * 0.45) break;
			const level = Math.abs(Math.sin(Math.PI * k * params.hammer)) / k ** slope; // the hammer strikes at `hammer` of the string: a partial with a node there is missing
			const tau = base / (1 + 0.35 * (k - 1)); // the high partials die faster
			for (const ratio of [1 - spread, 1 + spread]) {
				const w = (2 * Math.PI * hz * ratio) / sampleRate;
				for (const [time, share] of [[tau / 3.5, 0.75], [tau * 2, 0.25]] as const) {
					const r = Math.exp(-1 / (time * sampleRate));
					c1[count] = 2 * r * Math.cos(w);
					c2[count] = r * r;
					y2[count] = (-level * share * Math.sin(w)) / (r * r); // so that y[n] = level·share·r^n·sin((n + 1)·w)
					total += level * share;
					count++;
				}
			}
		}
		const felt = biquad('bandpass', 2500, 1, sampleRate); // the bright tick of the hammer
		const knockFall = Math.exp(-1 / (0.012 * sampleRate));
		const tickFall = Math.exp(-1 / (0.004 * sampleRate));
		const soundboard = 1 - Math.exp((-2 * Math.PI * 6600) / sampleRate); // the board takes the edge off the top
		let air = 0; // the dull knock of the hammer
		let knock = 1;
		let tick = 1;
		let board = 0;
		for (let i = 0; i < out.length; i++) {
			let x = 0;
			for (let v = 0; v < count; v++) {
				const y = c1[v] * y1[v] - c2[v] * y2[v];
				y2[v] = y1[v];
				y1[v] = y;
				x += y;
			}
			const white = random() * 2 - 1;
			air += 0.15 * (white - air);
			board += soundboard * (x / total - board);
			x = board + params.thump * (air * knock + 0.5 * biquadRun(felt, white) * tick);
			knock *= knockFall;
			tick *= tickFall;
			out[i] = x * (i < attack ? i / attack : 1) * (i <= hold ? 1 : Math.max(0, (out.length - 1 - i) / release));
		}
		return out;
	}
});
