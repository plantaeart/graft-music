import { describe, expect, test } from 'bun:test';
import { INSTRUMENTS } from '../core/instruments/index.ts';
import { KINDS } from '../core/instruments/kinds.ts';
import { renderSong } from '../core/render.ts';
import { samplePlayer } from './support/recorded.ts';
import { level, song } from './support/songs.ts';

const play = await samplePlayer();
const RECORDED = INSTRUMENTS.filter((i) => i.family === 'recorded');

/** A one-note song for a recorded instrument. */
const one = (engine: string, { preset, pitch = 60, velocity = 0.8, track = {} }: { preset?: string; pitch?: number; velocity?: number; track?: object } = {}) =>
	song({
		instruments: [{ id: 'x', engine, params: preset ? { preset } : {} }],
		patterns: { a: { steps: 16, notes: [[0, 4, pitch, velocity]] } },
		tracks: [{ instrument: 'x', order: ['a'], ...track }]
	});

describe('recorded instruments', () => {
	test('T-UNIT-039 every recorded instrument and preset is classified and audible', () => {
		expect(RECORDED.length).toBeGreaterThan(8);
		for (const inst of INSTRUMENTS) expect(['synth', 'recorded'], inst.id).toContain(inst.family);
		for (const inst of RECORDED) {
			expect(Object.keys(KINDS), inst.id).toContain(inst.kind);
			expect(Object.keys(inst.params), inst.id).toEqual(['preset']);
			for (const preset of Object.keys(inst.presets)) {
				const audio = renderSong(one(inst.id, { preset, pitch: inst.pieces?.[0].midi ?? 60 }), 44100, { play });
				let peak = 0;
				for (const x of audio.left) peak = Math.max(peak, Math.abs(x));
				expect(peak, `${inst.id} ${preset}`).toBeGreaterThan(0.005);
				expect(peak, `${inst.id} ${preset}`).toBeLessThanOrEqual(1);
			}
		}
	}, 30000);

	test('T-UNIT-040 a recorded note follows pan, volume and velocity', () => {
		const render = (options: Parameters<typeof one>[1]) => renderSong(one('rec-piano', options), 44100, { play });
		const left = render({ track: { pan: -1 } });
		expect(level(left.left, 0, 0.5)).toBeGreaterThan(0.01);
		expect(level(left.right, 0, 0.5)).toBeLessThan(1e-6);
		expect(level(render({ track: { volume: 0 } }).left, 0, 0.5)).toBe(0);
		expect(level(render({ velocity: 0.3 }).left, 0, 0.5)).toBeLessThan(level(render({ velocity: 1 }).left, 0, 0.5) * 0.7);
	});

	test('T-UNIT-041 a missing SoundFont or piece is refused by name', () => {
		expect(() => renderSong(one('rec-piano'))).toThrow(/rec-piano.*SoundFont/);
		expect(() => renderSong(one('rec-kit', { pitch: 60 }), 44100, { play })).toThrow(/rec-kit.*60/);
	});

	test('T-UNIT-042 synth and recorded mix, the same every time', () => {
		const mixed = song({
			instruments: [{ id: 'x', engine: 'rec-piano' }, { id: 'lead', engine: 'chip' }],
			patterns: { a: { steps: 16, notes: [[0, 2, 60]] }, b: { steps: 16, notes: [[8, 2, 72]] } },
			tracks: [{ instrument: 'x', order: ['a'] }, { instrument: 'lead', order: ['b'] }]
		});
		const [first, second] = [renderSong(mixed, 44100, { play }), renderSong(mixed, 44100, { play })];
		expect(Array.from(first.left)).toEqual(Array.from(second.left));
		expect(level(first.left, 0, 0.2)).toBeGreaterThan(0.005);
		expect(level(first.left, 1, 1.2)).toBeGreaterThan(0.005);
	});
});
