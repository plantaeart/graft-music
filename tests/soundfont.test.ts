import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install } from '../.agents/skills/afe-music/scripts/download-soundfont.ts';

const BYTES = new TextEncoder().encode('a soundfont');
const sha256 = createHash('sha256').update(BYTES).digest('hex');

describe('soundfont download', () => {
	test('T-UNIT-063 the command runs when reached through a link, as in a chat that loaded the Graft', () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		try {
			symlinkSync(process.cwd(), join(dir, 'graft'));
			const out = spawnSync('node', [join(dir, 'graft/.agents/skills/afe-music/scripts/download-soundfont.ts')], { encoding: 'utf8' });
			expect(out.status).toBe(2);
			expect(out.stderr).toContain('usage');
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
	test('T-UNIT-046 installs the SoundFont with its notices, only when the bytes are right', async () => {
		const dir = mkdtempSync(join(tmpdir(), 'graft-music-'));
		let fetched = 0;
		const source = (bytes: Uint8Array) => async () => {
			fetched++;
			return new Response(bytes);
		};
		try {
			await expect(install(dir, { fetcher: source(new TextEncoder().encode('tampered')), sha256 })).rejects.toThrow(/checksum/);
			expect(existsSync(join(dir, 'soundfont'))).toBe(false);
			expect(await install(dir, { fetcher: source(BYTES), sha256 })).toBe('installed');
			expect(readdirSync(join(dir, 'soundfont')).sort()).toEqual(
				['MuseScore_General.sf3', 'MuseScore_General_CREDITS.md', 'MuseScore_General_License.md', 'MuseScore_General_Sample_Sources.csv'].sort()
			);
			fetched = 0;
			expect(await install(dir, { fetcher: source(BYTES), sha256 })).toBe('present');
			expect(fetched).toBe(0);
		} finally {
			rmSync(dir, { recursive: true });
		}
	});
});
