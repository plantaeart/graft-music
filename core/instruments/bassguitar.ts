import { defineInstrument } from './model.ts';
import { fadeOut } from './osc.ts';
import { amplify, pluckString } from './string.ts';

/** An electric bass guitar: a plucked string through a pickup and a speaker. */
export const bassguitar = defineInstrument({
	id: 'bassguitar',
	name: { en: 'Bass guitar', fr: 'Guitare basse' },
	kind: 'bass',
	params: {
		pick: { label: { en: 'Pick position', fr: 'Position du pincement' }, min: 0.05, max: 0.5, default: 0.3 },
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.45 },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.05, max: 8, default: 3, unit: 's' },
		damping: { label: { en: 'Damping', fr: 'Amortissement' }, min: 0, max: 1, default: 0.35 },
		drive: { label: { en: 'Drive', fr: 'Saturation' }, min: 0, max: 1, default: 0 },
		tone: { label: { en: 'Tone', fr: 'Tonalité' }, min: 200, max: 5000, default: 1800, unit: 'Hz' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.06, unit: 's' }
	},
	presets: {
		finger: {},
		pick: { pick: 0.12, brightness: 0.75, tone: 2600, decay: 2.5 },
		flatwound: { brightness: 0.25, tone: 1000, damping: 0.5, decay: 2.2 },
		muted: { decay: 0.2, damping: 0.8, brightness: 0.4 },
		drive: { drive: 0.4, brightness: 0.7, tone: 2400 },
		upright: { pick: 0.35, brightness: 0.25, decay: 1.4, damping: 0.6, tone: 900, release: 0.1 }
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
		const out = amplify(string, sampleRate, Math.max(1, Math.round((0.25 * sampleRate) / freq)), params.drive, params.tone, 35);
		for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
		return fadeOut(out, sampleRate);
	}
});
