import { describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { balance, chords, drums, move, notes, writeSong, type Note } from '../.agents/skills/afe-compose/scripts/score.ts';
import { loudness } from '../core/loudness.ts';
import { renderSong } from '../core/render.ts';
import { parseSong } from '../core/song.ts';

describe('composing helpers', () => {
	const byStep = (line: Note[]) => [...new Set(line.map((n) => n[0]))].map((step) => line.filter((n) => n[0] === step).map((n) => n[2]).sort((a, b) => a - b));

	test('T-UNIT-033 chord names become notes in a middle register, without the root when there are too many', () => {
		const voiced = byStep(chords('C:4 Am7:4 Cmaj9:4 F#m7b5:4'));
		expect(voiced.map((chord) => chord.map((p) => p % 12).sort((a, b) => a - b))).toEqual([
			[0, 4, 7],
			[0, 4, 7, 9],
			[2, 4, 7, 11], // no C: the bass has it
			[0, 4, 6, 9]
		]);
		const sevenths = byStep(chords('Cmaj7:4 Fm9:4 Dbmaj7:4 Am7:4'));
		for (const chord of [...voiced, ...sevenths]) for (const p of chord) expect(p >= 52 && p <= 72).toBe(true);
		for (const chord of sevenths) for (let i = 1; i < chord.length; i++) expect(chord[i] - chord[i - 1]).toBeGreaterThan(1);
		expect(() => chords('Cx:16')).toThrow('Cx');
		expect(() => chords('C:4')).toThrow('4 steps, not 16');
	});

	test('T-UNIT-034 each chord is voiced close to the one before', () => {
		const voiced = byStep(chords('C:4 F:4 G:4 C:4'));
		for (let i = 1; i < voiced.length; i++) voiced[i].forEach((p, voice) => expect(Math.abs(p - voiced[i - 1][voice])).toBeLessThanOrEqual(4));
	});

	test('T-UNIT-035 a line moves by degrees of the scale and by steps', () => {
		const moved = move(notes('A4:4 B4:4 C5:4 G#4:4'), { key: 'A', scale: 'minor', up: 1, at: 16 });
		expect(moved.map(([step, , pitch]) => [step, pitch])).toEqual([[16, 71], [20, 72], [24, 74], [28, 70]]);
		expect(move(notes('A4:16'), { key: 'A', scale: 'minor', up: -1 })[0][2]).toBe(67);
	});

	test('T-UNIT-036 parts are balanced to the loudness of their roles without clipping', () => {
		const song = {
			version: 1, title: 'T', bpm: 120, key: 'C', scale: 'major', loop: false,
			instruments: [{ id: 'tune', engine: 'chip' }, { id: 'pad', engine: 'chip' }],
			patterns: { a: { steps: 16, notes: notes('C5:8 E5:8') }, b: { steps: 16, notes: chords('C:16') } },
			tracks: [{ instrument: 'tune', order: ['a'] }, { instrument: 'pad', order: ['b'] }]
		};
		const balanced = balance(song, { tune: 'lead', pad: 'chords' });
		const render = (tracks: unknown[]) => {
			const parsed = parseSong(JSON.stringify({ ...balanced, tracks }));
			if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
			return renderSong(parsed.value);
		};
		const [lead, pad] = balanced.tracks.map((track) => loudness(render([track]))!);
		expect(lead - pad).toBeCloseTo(5, 0);
		expect(render(balanced.tracks).gain).toBe(1);
		expect(() => balance(song, { tune: 'lead' })).toThrow('pad');
	});
	test('T-UNIT-031 note lines and drum grids become notes with a loudness that follows the beat', () => {
		const line = notes('A4:4 _:2 (C4+E4):2@0.9 F#3:8');
		expect(line.map(([step, length, pitch]) => [step, length, pitch])).toEqual([[0, 4, 69], [6, 2, 60], [6, 2, 64], [8, 8, 54]]);
		expect(line[1][3]).toBe(0.9);
		const [down, weak] = notes('Bb3:1 Bb3:1 _:14');
		expect(down[2]).toBe(58);
		expect(down[3]).toBeGreaterThan(weak[3]);
		expect(() => notes('C4:4')).toThrow('4 steps, not 16');
		expect(() => notes('H4:16')).toThrow('H4');

		const grid = drums({ 38: '....|X..g', 36: 'x...|....' }, 8);
		expect(grid.map(([step, , pitch]) => [step, pitch])).toEqual([[0, 36], [4, 38], [7, 38]]);
		expect(grid[1][3]).toBeGreaterThan(grid[2][3]); // accent against ghost
		expect(() => drums({ 36: 'x...' }, 8)).toThrow('4 steps, not 8');
	});

	test('T-UNIT-032 a song is written only when it is valid', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const song = {
				version: 1,
				title: 'Test',
				bpm: 120,
				key: 'A',
				scale: 'minor',
				loop: false,
				instruments: [{ id: 'lead', engine: 'chip' }],
				patterns: { a: { steps: 16, notes: notes('A4:8 E5:8') } },
				tracks: [{ instrument: 'lead', order: ['a'] }]
			};
			const file = join(dir, 'songs', 'good.song.json');
			writeSong(file, song);
			const read = parseSong(readFileSync(file, 'utf8'));
			expect(read.ok && read.value.patterns.a.notes).toEqual(song.patterns.a.notes);
			const bad = join(dir, 'bad.song.json');
			expect(() => writeSong(bad, { ...song, bpm: 900 })).toThrow('bpm');
			expect(existsSync(bad)).toBe(false);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
});
