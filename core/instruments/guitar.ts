import { defineInstrument } from './model.ts';
import { biquad, biquadRun, fadeOut } from './osc.ts';
import { amplify, pluckString } from './string.ts';

/** The wooden body of an acoustic guitar: the air (about 100 Hz) and the top (about 200 Hz) of the box, and the highs the wood absorbs. */
function body(string: Float32Array, amount: number, sampleRate: number): void {
	const air = biquad('peaking', 100, 2, sampleRate, 6 * amount);
	const top = biquad('peaking', 205, 2.5, sampleRate, 5 * amount);
	const wood = biquad('lowpass', 5200, 0.7, sampleRate);
	for (let i = 0; i < string.length; i++) string[i] = biquadRun(wood, biquadRun(top, biquadRun(air, string[i])));
}

/** A guitar: a plucked string heard through its wooden body, or through a pickup, an amplifier and a speaker. */
export const guitar = defineInstrument({
	id: 'guitar',
	name: { en: 'Guitar', fr: 'Guitare' },
	kind: 'chords',
	params: {
		pick: { label: { en: 'Pick position', fr: 'Position du pincement' }, min: 0.05, max: 0.5, default: 0.2 },
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.6 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.05, max: 6, default: 2, unit: 's' },
		damping: { label: { en: 'Damping', fr: 'Amortissement' }, min: 0, max: 1, default: 0.4 },
		body: { label: { en: 'Body', fr: 'Caisse' }, min: 0, max: 1, default: 0.8 },
		pickup: { label: { en: 'Pickup', fr: 'Micro' }, min: 0, max: 1, default: 0 },
		drive: { label: { en: 'Drive', fr: 'Saturation' }, min: 0, max: 1, default: 0 },
		tone: { label: { en: 'Tone', fr: 'Tonalité' }, min: 800, max: 8000, default: 5000, unit: 'Hz' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.08, unit: 's' }
	},
	presets: {
		acoustic: {},
		clean: { body: 0, pickup: 1, brightness: 0.7, tone: 5500 },
		overdrive: { body: 0, pickup: 1, drive: 0.45, brightness: 0.75, tone: 4500, decay: 3 },
		distortion: { body: 0, pickup: 1, drive: 0.85, brightness: 0.8, tone: 4200, decay: 3, damping: 0.25 },
		muted: { decay: 0.12, damping: 0.8, brightness: 0.5 },
		twelve: { pick: 0.08, brightness: 0.85, decay: 2.5, damping: 0.3 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		const string = pluckString({
			freq,
			seconds,
			sampleRate,
			random,
			decay: params.decay,
			damping: params.damping,
			brightness: params.brightness,
			pick: params.pick,
			release: params.release
		});
		const out = params.pickup > 0 ? amplify(string, sampleRate, Math.max(1, Math.round((0.2 * sampleRate) / freq)), params.drive, params.tone, 90) : string;
		if (params.pickup < 1) {
			body(string, params.body, sampleRate);
			for (let i = 0; i < string.length; i++) out[i] = (1 - params.pickup) * string[i] + params.pickup * out[i];
		}
		for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
		return fadeOut(out, sampleRate);
	}
});
