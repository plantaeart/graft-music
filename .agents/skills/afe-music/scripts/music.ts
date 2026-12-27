#!/usr/bin/env node
// The agent's commands for songs and sounds. The last line printed is always one JSON object.
//   node music.ts instruments
//   node music.ts check <file>
//   node music.ts render <file> [--out <wav>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { getInstrument, INSTRUMENTS } from '../../../../core/instruments/index.ts';
import { KINDS, PIECE_KINDS } from '../../../../core/instruments/kinds.ts';
import { loudness } from '../../../../core/loudness.ts';
import { encodeWav, renderSong, renderSound, type Audio, type RenderOptions } from '../../../../core/render.ts';
import { NOTE_NAMES, parseSong, parseSound, SCALES, type Problem, type Song, type Sound } from '../../../../core/song.ts';
import { isRecorded, renderOptions, writeCredits } from './soundfont.ts';

const USAGE = 'usage: music.ts instruments | check <file> | render <file> [--out <wav>]';

type Loaded =
	| { ok: true; kind: 'song'; song: Song; audio: Audio; options: RenderOptions; recorded: boolean }
	| { ok: true; kind: 'sound'; sound: Sound; audio: Audio; recorded: boolean }
	| { ok: false; errors: Problem[] };
type Report = {
	ok: boolean;
	errors: Problem[];
	warnings: string[];
	seconds: number;
	peak: number;
	loudness?: number | null;
	tracks: { name: string; notes: number; silent: boolean; loudness?: number | null }[];
	out?: string;
};

const round = (value: number | null): number | null => (value === null ? null : Math.round(value * 10) / 10);

/** Each track's loudness as it sits in the mix: rendered alone, then scaled as the whole mix was. */
function balance(song: Song, mix: Audio, options: RenderOptions): (number | null)[] {
	return song.tracks.map((track) => {
		const solo = renderSong({ ...song, tracks: [track] }, 44100, options);
		const own = loudness(solo);
		return round(own === null ? null : own + 20 * Math.log10(mix.gain / solo.gain));
	});
}

async function load(file: string): Promise<Loaded> {
	let text: string;
	try {
		text = readFileSync(file, 'utf8');
	} catch (e) {
		return { ok: false, errors: [{ path: '$', message: `cannot read the file: ${e instanceof Error ? e.message : String(e)}` }] };
	}
	const isSong = file.endsWith('.song.json');
	if (!isSong && !file.endsWith('.sound.json')) return { ok: false, errors: [{ path: '$', message: 'the file must end with .song.json or .sound.json' }] };
	const parsed = isSong ? parseSong(text) : parseSound(text);
	if (!parsed.ok) return parsed;
	const value = parsed.value;
	try {
		const recorded = isRecorded('instruments' in value ? value.instruments.map((i) => i.engine) : [value.engine]);
		const options = recorded ? await renderOptions(file) : {};
		return 'instruments' in value
			? { ok: true, kind: 'song', song: value, audio: renderSong(value, 44100, options), options, recorded }
			: { ok: true, kind: 'sound', sound: value, audio: renderSound(value, 44100, options), recorded };
	} catch (e) {
		return { ok: false, errors: [{ path: '$', message: e instanceof Error ? e.message : String(e) }] };
	}
}

function report(loaded: Loaded, measure: boolean): Report {
	if (!loaded.ok) return { ok: false, errors: loaded.errors, warnings: [], seconds: 0, peak: 0, tracks: [] };
	const { audio } = loaded;
	let peak = 0;
	for (let i = 0; i < audio.left.length; i++) peak = Math.max(peak, Math.abs(audio.left[i]), Math.abs(audio.right[i]));
	const warnings: string[] = [];
	const tracks: Report['tracks'] = [];
	if (loaded.kind === 'song') {
		const { song } = loaded;
		const root = NOTE_NAMES.indexOf(song.key);
		const inScale = SCALES[song.scale as keyof typeof SCALES].map((step) => (root + step) % 12);
		for (const track of song.tracks) {
			const engine = song.instruments.find((inst) => inst.id === track.instrument)!.engine;
			const melodic = !getInstrument(engine)?.pieces;
			const outside = new Set<number>();
			let notes = 0;
			for (const name of track.order) {
				for (const [, , pitch] of name ? song.patterns[name].notes : []) {
					notes++;
					if (melodic && !inScale.includes(pitch % 12)) outside.add(pitch);
				}
			}
			if (outside.size) {
				warnings.push(`${track.instrument}: ${outside.size} pitch(es) outside ${song.key} ${song.scale} (${[...outside].sort((a, b) => a - b).join(', ')})`);
			}
			if (!notes) warnings.push(`${track.instrument}: no notes`);
			tracks.push({ name: track.instrument, notes, silent: notes === 0 });
		}
	}
	if (audio.gain < 1) warnings.push(`the mix was scaled by ${(20 * Math.log10(audio.gain)).toFixed(1)} dB to avoid clipping`);
	const seconds = Math.round((audio.left.length / audio.sampleRate) * 1000) / 1000;
	if (!measure) return { ok: true, errors: [], warnings, seconds, peak, tracks };
	if (loaded.kind === 'song') balance(loaded.song, audio, loaded.options).forEach((value, i) => (tracks[i].loudness = value));
	return { ok: true, errors: [], warnings, seconds, peak, loudness: round(loudness(audio)), tracks };
}

function show(file: string, result: Report): void {
	if (!result.ok) console.log(`${file}: ${result.errors.length} error(s)`);
	else console.log(`${file}: ${result.seconds} s, ${result.tracks.length} track(s), ${result.warnings.length} warning(s)`);
	for (const track of result.tracks) if (track.loudness !== undefined) console.log(`  ${track.name}: ${track.loudness === null ? 'silent' : `${track.loudness} LUFS`}`);
	for (const error of result.errors) console.log(`  ${error.path}: ${error.message}`);
	for (const warning of result.warnings) console.log(`  warning: ${warning}`);
	console.log(JSON.stringify(result)); // the last line is the JSON
}

const [command, file, ...rest] = process.argv.slice(2);
if (command === 'instruments') {
	// a recorded sound is picked by its description: its recipe stays out of the list
	const instruments = INSTRUMENTS.map(({ recipes, ...inst }) => (recipes ? { ...inst, sounds: Object.fromEntries(Object.entries(recipes).map(([name, r]) => [name, r.what])) } : inst));
	console.log(JSON.stringify({ kinds: KINDS, pieceKinds: PIECE_KINDS, instruments }));
	process.exit(0);
}
if ((command !== 'check' && command !== 'render') || !file) {
	console.error(USAGE);
	process.exit(2);
}
const out = rest.includes('--out') ? rest[rest.indexOf('--out') + 1] : undefined;
if (rest.includes('--out') && !out) {
	console.error(USAGE);
	process.exit(2);
}
const loaded = await load(file);
const result = report(loaded, command === 'check');
if (command === 'render' && result.ok && loaded.ok) {
	const target = resolve(out ?? file.replace(/\.(song|sound)\.json$/, '.wav'));
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, encodeWav(loaded.audio));
	if (loaded.recorded) writeCredits(target);
	result.out = target;
}
show(file, result);
process.exit(result.ok ? 0 : 1);
