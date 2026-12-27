#!/usr/bin/env node
// Where the SoundFont of the recorded instruments is, and a player over it. A synth song needs neither.
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getInstrument } from '../../../../core/instruments/index.ts';
import type { RenderOptions } from '../../../../core/render.ts';

export const SOUNDFONT = 'soundfont/MuseScore_General.sf3';
export const CREDITS = 'MuseScore_General_CREDITS.md';
const LICENSES = fileURLToPath(new URL('../../../../licenses/', import.meta.url));

export const isRecorded = (engines: string[]): boolean => engines.some((engine) => getInstrument(engine)?.family === 'recorded');

/** `GRAFT_MUSIC_SOUNDFONT`, else the SoundFont in the folder of `file` or in one above it. */
export function findSoundfont(file: string): string | undefined {
	const named = process.env.GRAFT_MUSIC_SOUNDFONT;
	if (named) return existsSync(named) ? named : undefined;
	for (let dir = dirname(resolve(file)); ; dir = dirname(dir)) {
		const found = join(dir, SOUNDFONT);
		if (existsSync(found)) return found;
		if (dir === dirname(dir)) return undefined;
	}
}

/** What `renderSong` needs for the recorded instruments of the song in `file`. */
export async function renderOptions(file: string): Promise<RenderOptions> {
	const path = findSoundfont(file);
	if (!path) throw new Error(`no SoundFont: run \`just music-soundfont <your music folder>\`, or set GRAFT_MUSIC_SOUNDFONT (looked for ${SOUNDFONT} from ${dirname(resolve(file))} up)`);
	let recorded: typeof import('../../../../core/recorded.ts');
	try {
		recorded = await import('../../../../core/recorded.ts');
	} catch (e) {
		throw new Error(`recorded instruments need one setup step: run \`just install\` in the Graft folder (${e instanceof Error ? e.message : String(e)})`);
	}
	const bytes = readFileSync(path);
	return { play: await recorded.soundfontPlayer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) };
}

/** Puts the credits and license of the SoundFont next to audio it was used in. */
export const writeCredits = (audioFile: string): void => copyFileSync(join(LICENSES, CREDITS), join(dirname(resolve(audioFile)), CREDITS));
