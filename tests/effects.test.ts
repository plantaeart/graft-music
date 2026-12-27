import { describe, expect, test } from 'bun:test';
import { EFFECTS } from '../core/effects.ts';
import { renderSong } from '../core/render.ts';
import { parseSong } from '../core/song.ts';
import { BASE, level, song } from './support/songs.ts';

const note = (track: object = {}, root: object = {}) =>
	song({ patterns: { a: { steps: 16, notes: [[0, 1, 69]] } }, tracks: [{ instrument: 'lead', order: ['a'], ...track }], ...root });

describe('effects', () => {
	test('T-UNIT-043 each effect changes the sound, stays in range and may ring on', () => {
		const dry = renderSong(note());
		for (const type of Object.keys(EFFECTS)) {
			const wet = renderSong(note({ effects: [{ type }] }));
			expect(Array.from(wet.left.subarray(0, 20000)), type).not.toEqual(Array.from(dry.left.subarray(0, 20000)));
			expect(wet.left.every((x) => Number.isFinite(x) && Math.abs(x) <= 1), type).toBe(true);
		}
		const echoed = renderSong(note({ effects: [{ type: 'echo', seconds: 0.5 }] }));
		expect(level(echoed.left, 0.55, 0.65) + level(echoed.right, 0.55, 0.65)).toBeGreaterThan(0.01);
		expect(level(dry.left, 0.55, 0.65)).toBeLessThan(0.001);
	});

	test('T-UNIT-044 the room sets how long the reverb rings', () => {
		const ring = (room?: string) => level(renderSong(note({ reverb: 0.8 }, room ? { room } : {})).left, 1.5, 1.9);
		expect(ring('cathedral')).toBeGreaterThan(ring('small') * 3);
		const before = renderSong(note({ reverb: 0.8 }));
		expect(Array.from(renderSong(note({ reverb: 0.8 }, { room: undefined })).left)).toEqual(Array.from(before.left));
	});

	test('T-UNIT-045 a bad effect or room is refused at its path', () => {
		const paths = (change: object) => {
			const parsed = parseSong(JSON.stringify({ version: 1, ...BASE, ...change }));
			return parsed.ok ? [] : parsed.errors.map((e) => e.path);
		};
		const track = (effects: unknown) => ({ tracks: [{ instrument: 'lead', order: ['a'], effects }] });
		expect(paths(track([{ type: 'flange' }]))).toEqual(['tracks[0].effects[0]']);
		expect(paths(track([{ type: 'echo', feedback: 2 }]))).toEqual(['tracks[0].effects[0]']);
		expect(paths(track(Array(9).fill({ type: 'echo' })))).toEqual(['tracks[0].effects']);
		expect(paths({ room: 'stadium' })).toEqual(['room']);
	});
});
