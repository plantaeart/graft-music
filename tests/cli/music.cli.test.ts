import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCALES } from '../../core/song.ts';
import { sampleSoundfont } from '../support/recorded.ts';

const CLI = ['node', '.agents/skills/afe-music/scripts/music.ts'];
const run = (args: string[], env: Record<string, string> = {}) => {
	const proc = Bun.spawnSync([...CLI, ...args], { cwd: new URL('../..', import.meta.url).pathname, env: { ...process.env, GRAFT_MUSIC_SOUNDFONT: '', ...env } });
	const out = proc.stdout.toString();
	const lines = out.trim().split('\n');
	const last = lines[lines.length - 1] ?? '';
	return { code: proc.exitCode, json: last.startsWith('{') ? JSON.parse(last) : undefined, out };
};
const SONG = {
	version: 1,
	title: 'Test',
	bpm: 120,
	key: 'A',
	scale: 'minor',
	loop: false,
	instruments: [{ id: 'lead', engine: 'chip' }],
	patterns: { a: { steps: 16, notes: [[0, 1, 70], [4, 2, 69]] } }, // B is not in A minor
	tracks: [
		{ instrument: 'lead', order: ['a'] },
		{ instrument: 'lead', order: [null] }
	]
};
const BROKEN = JSON.stringify({ version: 1, bpm: 900 });

describe('music commands', () => {
	test('T-CLI-001 music-instruments lists every instrument with its kind, parameters and presets', () => {
		const { code, json } = run(['instruments']);
		expect(code).toBe(0);
		const ids = json.instruments.map((i: { id: string }) => i.id);
		expect(ids).toEqual(expect.arrayContaining(['chip', 'drumkit', 'sfx']));
		const chip = json.instruments.find((i: { id: string }) => i.id === 'chip');
		expect(chip.params.wave.options).toContain('square');
		expect(chip.params.release).toMatchObject({ min: expect.any(Number), max: expect.any(Number), default: expect.any(Number) });
		expect(Object.keys(chip.presets).length).toBeGreaterThan(0);
		expect(Object.keys(json.kinds)).toContain(chip.kind);
		expect(json.instruments.find((i: { id: string }) => i.id === 'drumkit').pieces[0].kind).toBe('kick');
	});

	test('T-CLI-006 every scale is accepted and only a note outside it is reported', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'test.song.json');
			for (const [scale, steps] of Object.entries(SCALES)) {
				const outside = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].find((pitch) => !steps.includes(pitch))!;
				const notes = [...steps.map((step, i): number[] => [i, 1, 60 + step]), [12, 1, 60 + outside]];
				writeFileSync(file, JSON.stringify({ ...SONG, key: 'C', scale, patterns: { a: { steps: 16, notes } } }));
				const { code, json } = run(['check', file]);
				expect(code, scale).toBe(0);
				expect(json.warnings.filter((w: string) => /outside/.test(w)), scale).toEqual([`lead: 1 pitch(es) outside C ${scale} (${60 + outside})`]);
			}
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-007 music-check reports how loud each track sits in the mix', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'test.song.json');
			const tracks = [
				{ instrument: 'lead', volume: 0.6, order: ['a'] },
				{ instrument: 'lead', volume: 0.3, order: ['a'] },
				{ instrument: 'lead', order: [null] }
			];
			writeFileSync(file, JSON.stringify({ ...SONG, tracks }));
			const { code, json } = run(['check', file]);
			expect(code).toBe(0);
			const [full, half, empty] = json.tracks;
			expect(full.loudness - half.loudness).toBeCloseTo(6, 0);
			expect(empty.loudness).toBeNull();
			expect(json.loudness).toBeGreaterThan(full.loudness);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-002 music-check reports a valid song with its warnings', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'test.song.json');
			writeFileSync(file, JSON.stringify(SONG));
			const { code, json } = run(['check', file]);
			expect(code).toBe(0);
			expect(json.ok).toBe(true);
			expect(json.seconds).toBe(2);
			expect(json.peak).toBeGreaterThan(0);
			expect(json.errors).toEqual([]);
			expect(json.tracks).toEqual([
				{ name: 'lead', notes: 2, silent: false, loudness: expect.any(Number) },
				{ name: 'lead', notes: 0, silent: true, loudness: null }
			]);
			expect(json.warnings.some((w: string) => /outside/i.test(w))).toBe(true);
			expect(json.warnings.some((w: string) => /no notes/i.test(w))).toBe(true);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-003 music-check exits 1 on a broken file and 2 without a file', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'broken.song.json');
			writeFileSync(file, BROKEN);
			const broken = run(['check', file]);
			expect(broken.code).toBe(1);
			expect(broken.json.ok).toBe(false);
			expect(broken.json.errors.map((e: { path: string }) => e.path)).toContain('bpm');
			expect(run(['check']).code).toBe(2);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-004 music-render writes a WAV next to the file or at --out', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'test.song.json');
			writeFileSync(file, JSON.stringify(SONG));
			const beside = run(['render', file]);
			expect(beside.code).toBe(0);
			expect(beside.json.out).toBe(join(dir, 'test.wav'));
			const elsewhere = join(dir, 'out', 'named.wav');
			const named = run(['render', file, '--out', elsewhere]);
			expect(named.code).toBe(0);
			for (const [path, result] of [[beside.json.out, beside], [elsewhere, named]] as const) {
				const wav = readFileSync(path);
				expect(wav.subarray(0, 4).toString()).toBe('RIFF');
				expect(wav.readUInt32LE(40)).toBe(Math.round(result.json.seconds * 44100) * 4);
			}
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-005 music-render writes nothing for a broken file', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'broken.song.json');
			writeFileSync(file, BROKEN);
			const result = run(['render', file]);
			expect(result.code).toBe(1);
			expect(result.json.ok).toBe(false);
			expect(() => readFileSync(join(dir, 'broken.wav'))).toThrow();
		} finally {
			rmSync(dir, { recursive: true });
		}
	});

	test('T-CLI-009 a recorded song renders with its credits, or not at all', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const file = join(dir, 'test.song.json');
			writeFileSync(file, JSON.stringify({ ...SONG, instruments: [{ id: 'lead', engine: 'rec-piano' }] }));
			const without = run(['render', file]);
			expect(without.code).toBe(1);
			expect(without.json.errors[0].message).toContain('SoundFont');
			expect(existsSync(join(dir, 'test.wav'))).toBe(false);

			// found next to the song, with no variable set
			mkdirSync(join(dir, 'soundfont'));
			writeFileSync(join(dir, 'soundfont', 'MuseScore_General.sf3'), new Uint8Array(sampleSoundfont()));
			const { code, json } = run(['render', file]);
			expect(code).toBe(0);
			expect(json.seconds).toBeGreaterThanOrEqual(2);
			expect(readFileSync(join(dir, 'test.wav')).subarray(0, 4).toString()).toBe('RIFF');
			expect(readFileSync(join(dir, 'MuseScore_General_CREDITS.md'), 'utf8')).toContain('Permission is hereby granted');
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
});
