// The editor's changes to a song. Each returns a new song; `check` is the gate every change goes through.
import { getInstrument } from '../../core/instruments/index.ts';
import { formatSong, parseSong, type Note, type Song, type Track } from '../../core/song.ts';

const freeName = (taken: (name: string) => boolean, prefix: string): string => {
	let n = 1;
	while (taken(`${prefix}${n}`)) n++;
	return `${prefix}${n}`;
};
const bars = (song: Song): number => Math.max(...song.tracks.map((t) => t.order.length));
const withTrack = (song: Song, index: number, changes: Partial<Track>): Song => ({ ...song, tracks: song.tracks.map((t, i) => (i === index ? { ...t, ...changes } : t)) });
const withPattern = (song: Song, name: string, notes: Note[], steps = song.patterns[name].steps): Song => ({ ...song, patterns: { ...song.patterns, [name]: { steps, notes } } });

export const emptySong = (title: string): Song => ({
	version: 1,
	title,
	bpm: 120,
	key: 'C',
	scale: 'major',
	loop: true,
	instruments: [{ id: 'piano1', engine: 'rec-piano', params: {} }],
	patterns: { p1: { steps: 16, notes: [] } },
	tracks: [{ instrument: 'piano1', volume: 0.8, pan: 0, echo: 0, reverb: 0, order: ['p1'] }]
});

/** Why the song cannot be saved or played, or undefined when it can. */
export function check(song: Song): string | undefined {
	const parsed = parseSong(formatSong(song));
	return parsed.ok ? undefined : parsed.errors.map((e) => `${e.path}: ${e.message}`).join('; ');
}

/** A new pattern, empty or a copy of `copyOf`. */
export function addPattern(song: Song, copyOf?: string): { song: Song; name: string } {
	const name = freeName((n) => n in song.patterns, 'p');
	const source = copyOf ? song.patterns[copyOf] : { steps: 16, notes: [] };
	return { name, song: { ...song, patterns: { ...song.patterns, [name]: { steps: source.steps, notes: [...source.notes] } } } };
}

export const setCell = (song: Song, track: number, cell: number, pattern: string | null): Song => {
	const order = [...song.tracks[track].order];
	while (order.length <= cell) order.push(null);
	order[cell] = pattern;
	return withTrack(song, track, { order });
};

/** The pattern of a cell, a new one when the cell is silent. */
export function patternFor(song: Song, track: number, cell: number): { song: Song; name: string } {
	const found = song.tracks[track].order[cell];
	if (found) return { song, name: found };
	const made = addPattern(song);
	return { name: made.name, song: setCell(made.song, track, cell, made.name) };
}

/** Removes the note held at this step and pitch, else puts one there. */
export function toggleNote(song: Song, pattern: string, step: number, pitch: number, length: number): Song {
	const { notes, steps } = song.patterns[pattern];
	const rest = notes.filter(([at, len, midi]) => !(midi === pitch && step >= at && step < at + len));
	if (rest.length < notes.length) return withPattern(song, pattern, rest);
	const added: Note = [step, Math.min(length, steps - step), pitch, 0.8];
	return withPattern(song, pattern, [...notes, added].sort((a, b) => a[0] - b[0] || a[2] - b[2]));
}

export const setBars = (song: Song, count: number): Song => ({
	...song,
	tracks: song.tracks.map((t) => ({ ...t, order: Array.from({ length: count }, (_, i) => t.order[i] ?? null) }))
});

export function addTrack(song: Song, engine: string): Song {
	const id = freeName((n) => song.instruments.some((i) => i.id === n), 'track');
	return {
		...song,
		instruments: [...song.instruments, { id, engine, params: {} }],
		tracks: [...song.tracks, { instrument: id, volume: 0.8, pan: 0, echo: 0, reverb: 0, order: Array<null>(bars(song)).fill(null) }]
	};
}

export function removeTrack(song: Song, index: number): Song {
	const tracks = song.tracks.filter((_, i) => i !== index);
	return { ...song, tracks, instruments: song.instruments.filter((inst) => tracks.some((t) => t.instrument === inst.id)) };
}

/** Gives a track another instrument. A kit drops the notes that are none of its pieces, in this track's patterns only. */
export function setEngine(song: Song, index: number, engine: string): Song {
	const track = song.tracks[index];
	let next: Song = { ...song, instruments: song.instruments.map((i) => (i.id === track.instrument ? { id: i.id, engine, params: {} } : i)) };
	const pieces = getInstrument(engine)?.pieces?.map((p) => p.midi);
	if (!pieces) return next;
	const users = song.tracks.filter((t) => t.instrument === track.instrument);
	const renamed = new Map<string, string>();
	for (const name of new Set(users.flatMap((t) => t.order.filter((c): c is string => c !== null)))) {
		const kept = next.patterns[name].notes.filter((n) => pieces.includes(n[2]));
		if (kept.length === next.patterns[name].notes.length) continue;
		if (next.tracks.every((t) => t.instrument === track.instrument || !t.order.includes(name))) next = withPattern(next, name, kept);
		else {
			const copy = addPattern(next, name);
			next = withPattern(copy.song, copy.name, kept);
			renamed.set(name, copy.name);
		}
	}
	return { ...next, tracks: next.tracks.map((t) => (t.instrument === track.instrument ? { ...t, order: t.order.map((c) => (c && renamed.get(c)) || c) } : t)) };
}

export type History = { past: Song[]; now: Song; future: Song[]; tag?: string };
const KEPT = 100;

export const start = (now: Song): History => ({ past: [], now, future: [] });
/** Changes with the same `tag` in a row (one slider being moved) undo in one step. */
export const change = (h: History, now: Song, tag?: string): History => ({
	past: tag && tag === h.tag ? h.past : [...h.past.slice(1 - KEPT), h.now],
	now,
	future: [],
	tag
});
export const undo = (h: History): History => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h);
export const redo = (h: History): History => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h);
