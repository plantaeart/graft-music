#!/usr/bin/env node
// Helpers to write a song from short text (note lines, chord names, drum grids), to move a motif, to balance the parts
// and to write a file only when it is valid.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { seeded } from '../../../../core/instruments/model.ts';
import { loudness as measured } from '../../../../core/loudness.ts';
import { renderSong, type RenderOptions } from '../../../../core/render.ts';
import { formatSong, NOTE_NAMES, parseSong, SCALES } from '../../../../core/song.ts';

/** For `balance` of a song with recorded instruments: `await renderOptions(songFile)`. */
export { renderOptions } from '../../afe-music/scripts/soundfont.ts';

export type Note = [step: number, length: number, pitch: number, velocity: number];

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const GRID: Record<string, number> = { X: 1, x: 0.85, o: 0.65, '-': 0.45, g: 0.3 };
const jitter = seeded(1); // small, and the same on every run
const loudness = (value: number): number => Math.round(Math.min(1, Math.max(0.2, value + (jitter() - 0.5) * 0.08)) * 100) / 100;

/** The MIDI pitch of a note name such as C4 (60), F#3 or Bb2. */
export function pitch(name: string): number {
	const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
	if (!m) throw new Error(`not a note name: ${name}`);
	return SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/**
 * Notes played one after the other: `C4:4` (name and length in steps), `(C4+E4):8` a chord, `_:4` a rest, `@0.9` a
 * velocity. Without one, the velocity follows the beat around `loud`. `bar` and `beat` are lengths in steps.
 */
export function notes(text: string, { steps = 16, bar = 16, beat = 4, loud = 0.7 } = {}): Note[] {
	const out: Note[] = [];
	let step = 0;
	for (const token of text.trim().split(/\s+/)) {
		const m = /^(_|\([^)]+\)|[^():@]+):(\d+)(?:@([\d.]+))?$/.exec(token);
		if (!m) throw new Error(`not a note: ${token} (write C4:4, (C4+E4):8@0.9 or _:4)`);
		const length = Number(m[2]);
		if (m[1] !== '_') {
			const at = step % bar;
			const accent = at === 0 ? 0.14 : at % beat ? (at % 2 ? -0.14 : -0.08) : at === bar / 2 ? 0.07 : 0;
			for (const name of m[1].replace(/[()]/g, '').split('+')) {
				out.push([step, length, pitch(name), m[3] ? Number(m[3]) : loudness(loud + accent)]);
			}
		}
		step += length;
	}
	if (step !== steps) throw new Error(`"${text}" lasts ${step} steps, not ${steps}`);
	return out;
}

/**
 * Drum notes from one grid per piece pitch, one character per step: `X` accent, `x` hit, `o` soft, `-` light, `g` ghost,
 * `.` nothing. Spaces and `|` are ignored.
 */
export function drums(grids: Record<number, string>, steps = 16): Note[] {
	const out: Note[] = [];
	for (const [midi, text] of Object.entries(grids)) {
		const grid = text.replace(/[\s|]/g, '');
		if (grid.length !== steps) throw new Error(`the grid of ${midi} lasts ${grid.length} steps, not ${steps}`);
		[...grid].forEach((mark, step) => {
			if (mark !== '.' && !(mark in GRID)) throw new Error(`not a grid mark: ${mark}`);
			if (mark !== '.') out.push([step, 1, Number(midi), loudness(GRID[mark])]);
		});
	}
	return out.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
}

/** The notes of each chord quality, in semitones above the root. */
const CHORDS: Record<string, number[]> = {
	'': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10],
	'6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10],
	add9: [0, 4, 7, 14], '9': [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14]
};

/** How far the voices travel from one chord to the next. */
function travel(from: number[], to: number[]): number {
	const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
	const nearest = (a: number[], b: number[]): number => sum(a.map((p) => Math.min(...b.map((q) => Math.abs(p - q)))));
	return from.length === to.length ? sum(from.map((p, i) => Math.abs(p - to[i]))) : nearest(from, to) + nearest(to, from);
}

/**
 * Chords played one after the other: `Am7:8` (root, quality, length in steps), `_:4` a rest, `@0.5` a velocity. Each
 * one is voiced between E3 and C5, close to the one before; past four notes the root is left to the bass.
 */
export function chords(text: string, { steps = 16, loud = 0.55 } = {}): Note[] {
	const out: Note[] = [];
	let step = 0;
	let last: number[] | undefined;
	for (const token of text.trim().split(/\s+/)) {
		const m = /^(_|([A-G][#b]?)([a-z0-9]*)):(\d+)(?:@([\d.]+))?$/.exec(token);
		const quality = m && m[1] !== '_' ? CHORDS[m[3]] : [];
		if (!m || !quality) throw new Error(`not a chord: ${token} (write Am7:8 or _:4; qualities: ${Object.keys(CHORDS).join(' ').trim()})`);
		const length = Number(m[4]);
		if (m[1] !== '_') {
			const root = pitch(`${m[2]}4`);
			let voicings: number[][] = [[]];
			for (const above of quality.length > 4 ? quality.slice(1) : quality) {
				const pc = (root + above) % 12;
				const places = [52 + ((pc - 52 + 120) % 12), 64 + ((pc - 64 + 120) % 12)].filter((p) => p <= 72);
				voicings = voicings.flatMap((v) => places.map((p) => [...v, p]));
			}
			// two voices a semitone apart cost more than any distance: a major seventh goes above, not against, its root
			const rubs = (v: number[]): number => v.filter((p, i) => p - v[i - 1] === 1).length;
			const cost = (v: number[]): number => 100 * rubs(v) + (last ? travel(last, v) : v.reduce((sum, p) => sum + Math.abs(p - 60), 0));
			last = voicings.map((v) => v.sort((a, b) => a - b)).reduce((best, v) => (cost(v) < cost(best) ? v : best));
			for (const note of last) out.push([step, length, note, m[5] ? Number(m[5]) : loudness(loud)]);
		}
		step += length;
	}
	if (step !== steps) throw new Error(`"${text}" lasts ${step} steps, not ${steps}`);
	return out;
}

/**
 * The same line `at` steps later and `up` degrees of the scale higher (negative: lower), to repeat or sequence a motif.
 * A note outside the scale keeps its distance from the degree below it.
 */
export function move(line: Note[], { key, scale, up = 0, at = 0 }: { key: string; scale: keyof typeof SCALES; up?: number; at?: number }): Note[] {
	const root = NOTE_NAMES.indexOf(key);
	const degrees: readonly number[] = SCALES[scale];
	return line.map(([step, length, note, velocity]) => {
		const pc = (note - root + 120) % 12;
		const degree = degrees.findLastIndex((d) => d <= pc);
		const to = degree + up;
		const wrapped = ((to % degrees.length) + degrees.length) % degrees.length;
		const octaves = Math.floor(to / degrees.length);
		return [step + at, length, note - degrees[degree] + degrees[wrapped] + 12 * octaves, velocity];
	});
}

/** The loudness each role of a mix aims at, in LUFS. */
export const TARGETS = { lead: -17, drums: -18, bass: -19, chords: -22, counter: -23, pad: -25, percussion: -25, fx: -29 };
export type Role = keyof typeof TARGETS;

type DraftTrack = { instrument: string; volume?: number; order: (string | null)[]; pan?: number; echo?: number; reverb?: number };

/**
 * The song with its track volumes set so that each instrument sits at the loudness of its role, the whole at about
 * -14 LUFS or as close as it gets without clipping.
 */
export function balance<S extends Draft & { tracks: DraftTrack[] }>(song: S, roles: Record<string, Role>, options: RenderOptions = {}): S {
	const render = (tracks: DraftTrack[]) => {
		const parsed = parseSong(JSON.stringify({ ...song, tracks }));
		if (!parsed.ok) throw new Error(parsed.errors.map((e) => `${e.path}: ${e.message}`).join('\n'));
		const audio = renderSong(parsed.value, 44100, options);
		const level = measured(audio); // of the mix before it was scaled down to fit
		return { audio, level: level === null ? null : level - 20 * Math.log10(audio.gain) };
	};
	const volumes = song.tracks.map((track) => {
		const role = roles[track.instrument];
		if (!role) throw new Error(`no role for ${track.instrument}: one of ${Object.keys(TARGETS).join(', ')}`);
		const { level } = render([track]);
		return (track.volume ?? 0.8) * (level === null ? 1 : 10 ** ((TARGETS[role] - level) / 20));
	});
	const top = Math.max(1, ...volumes);
	const tracks = song.tracks.map((track, i) => ({ ...track, volume: volumes[i] / top }));
	const { audio, level } = render(tracks);
	let peak = 0;
	for (const side of [audio.left, audio.right]) for (const sample of side) peak = Math.max(peak, Math.abs(sample));
	const scale = Math.min(0.95 / (peak / audio.gain), 1 / Math.max(...tracks.map((t) => t.volume)), 10 ** ((-14 - (level ?? -14)) / 20));
	return { ...song, tracks: tracks.map((t) => ({ ...t, volume: Math.round(t.volume * scale * 1000) / 1000 })) };
}

type Draft = { instruments: unknown[]; patterns: Record<string, unknown>; tracks: unknown[] } & Record<string, unknown>;

/** Writes the song, one line per instrument, pattern and track. Throws with the errors of an invalid song. */
export function writeSong(file: string, song: Draft): void {
	const parsed = parseSong(JSON.stringify(song));
	if (!parsed.ok) throw new Error(parsed.errors.map((e) => `${e.path}: ${e.message}`).join('\n'));
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, formatSong(song));
}
