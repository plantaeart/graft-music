import { defineInstrument } from './model.ts';
import { pluckString } from './string.ts';

/** A plucked string (Karplus-Strong): a burst of noise circulating in a delay line that dulls it a little each time. */
export const pluck = defineInstrument({
	id: 'pluck',
	name: { en: 'Plucked string', fr: 'Corde pincée' },
	kind: 'chords',
	params: {
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.02, max: 4, default: 1, unit: 's' },
		damping: { label: { en: 'Damping', fr: 'Amortissement' }, min: 0, max: 1, default: 0.5 },
		brightness: { label: { en: 'Brightness', fr: 'Brillance' }, min: 0, max: 1, default: 0.6 },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.08, unit: 's' }
	},
	presets: {
		guitar: { decay: 1.2, damping: 0.5, brightness: 0.6 },
		harp: { decay: 2, damping: 0.3, brightness: 0.8 },
		muted: { decay: 0.15, damping: 0.7, brightness: 0.4 },
		koto: { decay: 0.8, damping: 0.2, brightness: 1 },
		pizz: { decay: 0.25, damping: 0.6, brightness: 0.5 },
		banjo: { decay: 0.35, damping: 0.15, brightness: 0.9 },
		bass: { decay: 0.9, damping: 0.6, brightness: 0.35 },
		nylon: { decay: 0.9, damping: 0.55, brightness: 0.45 },
		shamisen: { decay: 0.3, damping: 0.1, brightness: 1 },
		oud: { decay: 1.1, damping: 0.6, brightness: 0.75, release: 0.15 },
		harpsichord: { decay: 1.4, damping: 0.05, brightness: 0.95, release: 0.05 }
	},
	render({ freq, seconds, sampleRate, params, random }) {
		return pluckString({
			freq,
			seconds,
			sampleRate,
			random,
			decay: params.decay,
			damping: params.damping,
			brightness: params.brightness,
			pick: 0,
			release: params.release
		});
	}
});
