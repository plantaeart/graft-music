// The editor's changes to a song. Each returns a new song; `check` is the gate every change goes through.
import { getInstrument } from '../../core/instruments/index.ts';
import { cellSteps } from '../../core/render.ts';
import { formatSong, LIMITS, parseSong, type Note, type Song, type Track } from '../../core/song.ts';

const freeName = (taken: (name: string) => boolean, prefix: string): string => {
	let n = 1;
	while (taken(`${prefix}${n}`)) n++;
	return `${prefix}${n}`;
};
const withTrack = (song: Song, index: number, changes: Partial<Track>): Song => ({ ...song, tracks: song.tracks.map((t, i) => (i === index ? { ...t, ...changes } : t)) });
const withPattern = (song: Song, name: string, notes: Note[], steps = song.patterns[name].steps): Song => ({ ...song, patterns: { ...song.patterns, [name]: { steps, notes } } });

export const emptySong = (title: string): Song => ({
	version: 1,
	title,
	bpm: 120,
	key: 'C',
	scale: 'major',
	loop: true,
	instruments: [{ id: 'piano1', engine: 'piano', params: {} }], // a synth: a new song plays with no SoundFont
	patterns: { p1: { steps: 16, notes: [] } },
	tracks: [{ instrument: 'piano1', volume: 0.8, pan: 0, echo: 0, reverb: 0, order: ['p1'] }]
});

/** Why the song cannot be saved or played, or undefined when it can. */
export function check(song: Song): string | undefined {
	const parsed = parseSong(formatSong(song));
	return parsed.ok ? undefined : parsed.errors.map((e) => `${e.path}: ${e.message}`).join('; ');
}

const playedPatterns = (song: Song): Set<string> => new Set(song.tracks.flatMap((t) => t.order.filter((c): c is string => c !== null)));

/** Every pattern a song may hold is played by some block: no room for another. */
export const patternsFull = (song: Song): boolean => playedPatterns(song).size >= LIMITS.patterns;

/** Which limit a song is over, to say it in plain words. */
export function tooMany(song: Song): 'patterns' | 'notes' | undefined {
	if (Object.keys(song.patterns).length > LIMITS.patterns) return 'patterns';
	return Object.values(song.patterns).some((p) => p.notes.length > LIMITS.notes) ? 'notes' : undefined;
}

/** A new pattern, empty or a copy of `copyOf`. A song with no room left first loses the ones no block plays. */
export function addPattern(song: Song, copyOf?: string, steps = 16): { song: Song; name: string } {
	const source = copyOf ? song.patterns[copyOf] : { steps, notes: [] };
	let { patterns } = song;
	if (Object.keys(patterns).length >= LIMITS.patterns) {
		const played = playedPatterns(song);
		patterns = Object.fromEntries(Object.entries(patterns).filter(([n]) => played.has(n)));
	}
	const name = freeName((n) => n in patterns, 'p');
	return { name, song: { ...song, patterns: { ...patterns, [name]: { steps: source.steps, notes: [...source.notes] } } } };
}

/** A pattern of another length: notes past the end go, one that crosses it is cut. */
export function setSteps(song: Song, pattern: string, steps: number): { song: Song; removed: number } {
	const { notes } = song.patterns[pattern];
	const kept = notes.filter((n) => n[0] < steps).map((n) => (n[0] + n[1] > steps ? ([n[0], steps - n[0], ...n.slice(2)] as Note) : n));
	return { song: withPattern(song, pattern, kept, steps), removed: notes.length - kept.length };
}

/** The rows of the note grid: two octaves around the middle note, widened to hold every note. */
export function gridRange(pitches: number[], range?: [number, number]): { lo: number; hi: number } {
	const sorted = [...pitches].sort((a, b) => a - b);
	const middle = sorted.length ? sorted[sorted.length >> 1] : range ? (range[0] + range[1]) / 2 : 60;
	let lo = Math.floor(middle / 12 - 1) * 12;
	let hi = lo + 24;
	if (sorted.length) {
		lo = Math.min(lo, Math.floor(sorted[0] / 12) * 12);
		hi = Math.max(hi, (Math.floor(sorted[sorted.length - 1] / 12) + 1) * 12);
	}
	return { lo: Math.max(0, lo), hi: Math.min(128, hi) };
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

export type Block = { name: string | null; start: number; steps: number };

/** The blocks of a track with where each starts, in steps: every track runs on its own lengths. */
export function blocks(song: Song, track: number): Block[] {
	let start = 0;
	return song.tracks[track].order.map((name) => {
		const block = { name, start, steps: cellSteps(song, name) };
		start += block.steps;
		return block;
	});
}

/** A new block at the end of a track, repeating its last one. */
export const addBlock = (song: Song, track: number): Song => {
	const { order } = song.tracks[track];
	return withTrack(song, track, { order: [...order, order[order.length - 1]] });
};

/** Without that block; a track keeps at least one. */
export const removeBlock = (song: Song, track: number, at: number): Song => {
	const { order } = song.tracks[track];
	return order.length > 1 ? withTrack(song, track, { order: order.filter((_, i) => i !== at) }) : song;
};

/** A copy of a block right after it. */
export const duplicateBlock = (song: Song, track: number, at: number): Song => withTrack(song, track, { order: song.tracks[track].order.toSpliced(at, 0, song.tracks[track].order[at]) });

/** The last block of every track, once more. */
export const repeatEnd = (song: Song): Song => song.tracks.reduce((next, _, i) => addBlock(next, i), song);

/** The notes a track plays, a repeated pattern counted each time. */
export const noteCount = (song: Song, track: number): number => blocks(song, track).reduce((n, b) => n + (b.name ? song.patterns[b.name].notes.length : 0), 0);

/** Track names, numbered when several are the same. */
export function numbered(names: string[]): string[] {
	const seen = new Map<string, number>();
	return names.map((name) => {
		if (names.indexOf(name) === names.lastIndexOf(name)) return name;
		const n = (seen.get(name) ?? 0) + 1;
		seen.set(name, n);
		return `${name} ${n}`;
	});
}

/** What mutes a track: its instrument, told apart when tracks share one. It survives removing other tracks. */
export function trackKey(song: Song, index: number): string {
	const { instrument } = song.tracks[index];
	const before = song.tracks.slice(0, index).filter((t) => t.instrument === instrument).length;
	return before ? `${instrument}#${before}` : instrument;
}

/** How many blocks play a pattern: editing it changes all of them. */
export const uses = (song: Song, pattern: string): number => song.tracks.reduce((n, t) => n + t.order.filter((c) => c === pattern).length, 0);

/** The song as heard: muted tracks, or all but the soloed ones, at volume 0. */
export function audible(song: Song, muted: ReadonlySet<string>, solo: ReadonlySet<string>): Song {
	const keys = song.tracks.map((_, i) => trackKey(song, i));
	const soloing = keys.some((k) => solo.has(k));
	const silent = keys.map((k) => muted.has(k) || (soloing && !solo.has(k)));
	return silent.includes(true) ? { ...song, tracks: song.tracks.map((t, i) => (silent[i] ? { ...t, volume: 0 } : t)) } : song;
}

/** One note with the sound of a track, to hear it when it is put in. */
export function previewSong(song: Song, index: number, pitch: number): Song {
	const track = song.tracks[index];
	return {
		...song,
		loop: false,
		instruments: song.instruments.filter((i) => i.id === track.instrument),
		patterns: { preview: { steps: 4, notes: [[0, 2, pitch, 0.8]] } },
		tracks: [{ ...track, order: ['preview'] }]
	};
}

export function addTrack(song: Song, engine: string): Song {
	const id = freeName((n) => song.instruments.some((i) => i.id === n), 'track');
	return {
		...song,
		instruments: [...song.instruments, { id, engine, params: {} }],
		tracks: [...song.tracks, { instrument: id, volume: 0.8, pan: 0, echo: 0, reverb: 0, order: [null] }]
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
