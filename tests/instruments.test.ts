import { describe, expect, test } from 'bun:test';
import { INSTRUMENTS, getInstrument } from '../core/instruments/index.ts';
import { KINDS, PIECE_KINDS } from '../core/instruments/kinds.ts';
import { checkParams, renderNote, type Instrument } from '../core/instruments/model.ts';

const RATE = 44100;
const SYNTHS = INSTRUMENTS.filter((inst) => inst.family === 'synth');
// Melodic notes from C2 to C5: above that a preset made for bass (a 200 Hz filter) is quiet by design.
const pitches = (inst: Instrument) => (inst.pieces ? inst.pieces.map((p) => p.midi) : [36, 48, 60, 72]);
const presets = (inst: Instrument) => [undefined, ...Object.keys(inst.presets)];

/** The power of `x` at `hz` (a Hann-windowed Goertzel filter). */
function powerAt(x: Float32Array, hz: number, rate: number): number {
	const coeff = 2 * Math.cos((2 * Math.PI * hz) / rate);
	const last = x.length - 1;
	let s1 = 0;
	let s2 = 0;
	for (let i = 0; i < x.length; i++) {
		const s = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / last)) + coeff * s1 - s2;
		s2 = s1;
		s1 = s;
	}
	return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

describe('instruments', () => {
	test('T-UNIT-001 every instrument and preset renders an audible note within range', () => {
		for (const inst of SYNTHS) {
			for (const preset of presets(inst)) {
				for (const midi of pitches(inst)) {
					const out = renderNote(inst, { midi, seconds: 0.2, sampleRate: RATE, params: preset ? inst.presets[preset] : {} });
					let peak = 0;
					let outside = 0;
					for (const x of out) {
						if (!Number.isFinite(x) || x < -1 || x > 1) outside++;
						peak = Math.max(peak, Math.abs(x));
					}
					expect(outside, `${inst.id} ${preset ?? 'default'} ${midi}`).toBe(0);
					expect(peak, `${inst.id} ${preset ?? 'default'} ${midi}`).toBeGreaterThanOrEqual(0.05);
				}
			}
		}
	}, 30000); // it renders every preset of every instrument: the time grows with the registry

	test('T-UNIT-002 a missing parameter takes the default of the instrument', () => {
		for (const inst of SYNTHS) {
			const params = Object.fromEntries(Object.entries(inst.params).map(([k, spec]) => [k, spec.default]));
			const midi = pitches(inst)[0];
			const bare = renderNote(inst, { midi, seconds: 0.2, sampleRate: RATE });
			const explicit = renderNote(inst, { midi, seconds: 0.2, sampleRate: RATE, params });
			expect(Array.from(bare)).toEqual(Array.from(explicit));
		}
	});

	test('T-UNIT-003 a note lasts as long as it is held and ends in silence', () => {
		for (const inst of SYNTHS) {
			for (const rate of [RATE, 22050]) {
				const out = renderNote(inst, { midi: pitches(inst)[0], seconds: 0.2, sampleRate: rate });
				expect(out.length, inst.id).toBeGreaterThanOrEqual(0.2 * rate);
				expect(Math.abs(out[out.length - 1]), inst.id).toBeLessThan(0.001);
			}
		}
	});

	test('T-UNIT-004 a bad instrument or parameter is refused by name', () => {
		expect(getInstrument('nope')).toBeUndefined();
		const chip = getInstrument('chip')!;
		const range = Object.entries(chip.params).find(([, s]) => 'min' in s)!;
		const choice = Object.entries(chip.params).find(([, s]) => 'options' in s)!;
		const bad = [
			{ [range[0]]: range[1].max + 1 },
			{ [choice[0]]: 'not-an-option' },
			{ [range[0]]: 'loud' }
		];
		for (const params of bad) {
			const result = checkParams(chip, params);
			expect(result.ok).toBe(false);
			expect(result.ok ? '' : result.message).toContain('chip');
			expect(result.ok ? '' : result.message).toContain(Object.keys(params)[0]);
			expect(() => renderNote(chip, { midi: 60, seconds: 0.1, sampleRate: RATE, params })).toThrow();
		}
	});

	test('T-UNIT-005 a piece is chosen by pitch and any other pitch is refused', () => {
		const drums = SYNTHS.find((inst) => inst.pieces)!;
		const rendered = drums.pieces!.map((p) => Array.from(renderNote(drums, { midi: p.midi, seconds: 0.1, sampleRate: RATE })));
		for (let i = 1; i < rendered.length; i++) expect(rendered[i]).not.toEqual(rendered[0]);
		const other = [0, 60, 127].find((midi) => !drums.pieces!.some((p) => p.midi === midi))!;
		expect(() => renderNote(drums, { midi: other, seconds: 0.1, sampleRate: RATE })).toThrow();
	});

	test('T-UNIT-006 ids are unique and a note renders the same twice', () => {
		const ids = INSTRUMENTS.map((inst) => inst.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toEqual(expect.arrayContaining(['chip', 'drumkit', 'sfx']));
		const drums = getInstrument('drumkit')!; // its noise comes from the seeded random
		const note = { midi: drums.pieces![1].midi, seconds: 0.1, sampleRate: RATE };
		expect(Array.from(renderNote(drums, note))).toEqual(Array.from(renderNote(drums, note)));
	});

	test('T-UNIT-026 an FM note folds nothing back into the audible range', () => {
		const fm = getInstrument('fm')!;
		const midi = 100; // 2637 Hz
		const freq = 440 * 2 ** ((midi - 69) / 12);
		const ratio = 4;
		const out = renderNote(fm, { midi, seconds: 0.4, sampleRate: RATE, params: { ratio, index: 8, indexDecay: 3 } }).subarray(0.02 * RATE, 0.4 * RATE);
		const carrier = powerAt(out, freq, RATE);
		const folded: number[] = [];
		for (let n = 2; (1 + n * ratio) * freq < RATE * 4; n++) {
			const hz = (1 + n * ratio) * freq; // the nth upper sideband
			if (hz <= RATE / 2) continue;
			const alias = Math.abs(hz - Math.round(hz / RATE) * RATE); // where it lands once folded
			if (alias < 8000) folded.push(alias);
		}
		expect(folded.length).toBeGreaterThan(3);
		for (const hz of folded) expect(10 * Math.log10(powerAt(out, hz, RATE) / carrier), `${Math.round(hz)} Hz`).toBeLessThan(-40);
	});

	test('T-UNIT-027 a plucked string is in tune up to the highest notes', () => {
		const pluck = getInstrument('pluck')!;
		for (const midi of [36, 48, 60, 72, 84, 96, 100, 108]) {
			const freq = 440 * 2 ** ((midi - 69) / 12);
			const out = renderNote(pluck, { midi, seconds: 0.5, sampleRate: RATE, params: { decay: 2 } });
			// the pitch: the lag of the strongest autocorrelation near eight periods, with the mean taken out
			const period = RATE / freq;
			const from = Math.round(2 * period); // after the burst, while the note is still loud
			const to = from + Math.round(Math.max(0.06 * RATE, 12 * period));
			const first = Math.floor(8 * period * 0.97);
			const last = Math.ceil(8 * period * 1.03);
			let mean = 0;
			for (let i = from; i < to + last; i++) mean += out[i];
			mean /= to + last - from;
			const around = (lag: number): number => {
				let sum = 0;
				for (let i = from; i < to; i++) sum += (out[i] - mean) * (out[i + lag] - mean);
				return sum;
			};
			let best = -Infinity;
			let bestLag = 0;
			for (let lag = first; lag <= last; lag++) {
				const r = around(lag);
				if (r > best) {
					best = r;
					bestLag = lag;
				}
			}
			const before = around(bestLag - 1);
			const after = around(bestLag + 1);
			const measured = (8 * RATE) / (bestLag + (0.5 * (before - after)) / (before - 2 * best + after));
			expect(Math.abs(1200 * Math.log2(measured / freq)), `midi ${midi}`).toBeLessThan(5);
		}
	});

	test('T-UNIT-020 every kind has an instrument, every piece has a kind, and no two pieces share a pitch', () => {
		const used = new Set<string>();
		for (const inst of INSTRUMENTS) {
			expect(Object.keys(KINDS), inst.id).toContain(inst.kind);
			used.add(inst.kind);
			const pitches = (inst.pieces ?? []).map((piece) => piece.midi);
			expect(new Set(pitches).size, inst.id).toBe(pitches.length);
			for (const piece of inst.pieces ?? []) expect(Object.keys(PIECE_KINDS), `${inst.id} ${piece.midi}`).toContain(piece.kind);
		}
		expect([...used].sort()).toEqual(Object.keys(KINDS).sort());
	});
});
