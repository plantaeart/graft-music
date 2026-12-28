import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chip = (id: string) => ({ id, engine: 'chip' });
const song = {
	version: 1, title: 'T', bpm: 120, key: 'C', scale: 'major', loop: false,
	instruments: [chip('tune'), chip('pad')],
	patterns: { a: { steps: 16, notes: [[0, 8, 77]] }, b: { steps: 16, notes: [[0, 16, 60], [0, 16, 64], [0, 16, 67]] } },
	tracks: [{ instrument: 'tune', order: ['a'] }, { instrument: 'pad', order: ['b'] }]
};

describe('song review command', () => {
	test('T-CLI-010 the review command runs when reached through a link', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			symlinkSync(process.cwd(), join(dir, 'graft'));
			expect(spawnSync('node', [join(dir, 'graft/.agents/skills/afe-compose/scripts/review.ts')], { encoding: 'utf8' }).status).toBe(2);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
	test('T-CLI-008 the review command prints findings and tells an invalid file from a missing one', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			const run = (...args: string[]) => spawnSync('node', ['.agents/skills/afe-compose/scripts/review.ts', ...args], { encoding: 'utf8' });
			const good = join(dir, 'good.song.json');
			writeFileSync(good, JSON.stringify(song));
			const out = run(good, '--lead', 'tune');
			expect(out.status).toBe(0);
			const last = JSON.parse(out.stdout.trim().split('\n').at(-1)!);
			expect(last.ok).toBe(true);
			expect(last.findings.join(' ')).toMatch(/F5/);
			const bad = join(dir, 'bad.song.json');
			writeFileSync(bad, '{}');
			expect(run(bad).status).toBe(1);
			expect(run().status).toBe(2);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
});
