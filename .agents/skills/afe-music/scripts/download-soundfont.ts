#!/usr/bin/env node
// Downloads MuseScore General into <folder>/soundfont/, checks it, and puts its license beside it.
//   node download-soundfont.ts <folder>
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_OF_SOUNDFONT = 'https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General.sf3';
const SHA256 = '5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3';
const NOTICES = ['MuseScore_General_CREDITS.md', 'MuseScore_General_License.md', 'MuseScore_General_Sample_Sources.csv'];
const LICENSES = fileURLToPath(new URL('../../../../licenses/', import.meta.url));

const hash = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export async function install(folder: string, { fetcher = fetch as (url: string) => Promise<Response>, sha256 = SHA256 } = {}): Promise<'installed' | 'present'> {
	const dir = join(folder, 'soundfont');
	const file = join(dir, 'MuseScore_General.sf3');
	const present = existsSync(file) && hash(readFileSync(file)) === sha256;
	let bytes: Uint8Array | undefined;
	if (!present) {
		const response = await fetcher(URL_OF_SOUNDFONT);
		if (!response.ok) throw new Error(`the download failed: HTTP ${response.status}`);
		bytes = new Uint8Array(await response.arrayBuffer());
		if (hash(bytes) !== sha256) throw new Error('the downloaded file does not have the expected checksum: nothing was written');
	}
	mkdirSync(dir, { recursive: true });
	for (const notice of NOTICES) copyFileSync(join(LICENSES, notice), join(dir, notice));
	if (bytes) writeFileSync(file, bytes);
	return present ? 'present' : 'installed';
}

// realpath: a chat reaches this script through a link to the Graft
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const folder = process.argv[2];
	if (!folder) {
		console.error('usage: download-soundfont.ts <folder>');
		process.exit(2);
	}
	try {
		const state = await install(folder);
		console.log(`${state === 'present' ? 'already there' : 'downloaded'}: ${join(resolve(folder), 'soundfont')}`);
	} catch (e) {
		console.error(e instanceof Error ? e.message : String(e));
		process.exit(1);
	}
}
