import { defineInstrument } from './model.ts';
import { samples } from './osc.ts';

/** Noise through a filter that sweeps from one frequency to another: risers, downlifters, impacts, wind. */
export const noise = defineInstrument({
	id: 'noise',
	name: { en: 'Noise sweep', fr: 'Balayage de souffle' },
	kind: 'fx',
	params: {
		from: { label: { en: 'Start frequency', fr: 'Fréquence de départ' }, min: 20, max: 12000, default: 300, unit: 'Hz' },
		to: { label: { en: 'End frequency', fr: 'Fréquence de fin' }, min: 20, max: 12000, default: 6000, unit: 'Hz' },
		resonance: { label: { en: 'Resonance', fr: 'Résonance' }, min: 0, max: 1, default: 0.5 },
		shape: { label: { en: 'Shape', fr: 'Forme' }, options: ['rise', 'fall', 'hold'], default: 'rise' },
		decay: { label: { en: 'Decay', fr: 'Déclin' }, min: 0.02, max: 4, default: 0.6, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.05, unit: 's' }
	},
	presets: {
		riser: {},
		downlifter: { from: 8000, to: 200, shape: 'fall', decay: 0.8, release: 0.2 },
		impact: { from: 5000, to: 80, shape: 'fall', decay: 0.35, resonance: 0.2 },
		wind: { from: 500, to: 900, shape: 'hold', resonance: 0.8, release: 0.5 },
		crash: { from: 9000, to: 6000, shape: 'fall', decay: 0.9, resonance: 0.1 }
	},
	render({ seconds, sampleRate, params, random }) {
		const hold = Math.max(1, samples(seconds, sampleRate));
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const out = new Float32Array(hold + release);
		const top = sampleRate / 6.5; // the filter stays stable below this frequency
		const damp = 1 - 0.9 * params.resonance;
		const sweep = Math.log(params.to / params.from) / hold;
		let low = 0;
		let band = 0;
		for (let i = 0; i < out.length; i++) {
			const cutoff = Math.min(top, params.from * Math.exp(sweep * Math.min(i, hold)));
			const f = 2 * Math.sin((Math.PI * cutoff) / sampleRate);
			low += f * band; // a state-variable filter, read at its band output
			band += f * (random() * 2 - 1 - low - damp * band);
			// rise: swells until the note ends; fall: starts loud and dies away; hold: stays level
			const level = params.shape === 'rise' ? (Math.min(i, hold) / hold) ** 2 : params.shape === 'fall' ? Math.exp(-i / sampleRate / params.decay) : 1;
			const tail = i <= hold ? 1 : (out.length - 1 - i) / release;
			out[i] = Math.max(-1, Math.min(1, band * level * tail * 0.6));
		}
		return out;
	}
});
