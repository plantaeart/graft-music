#!/usr/bin/env node
// What would sound wrong or aimless in a song, found by reading it. Advice only: a dissonance can be meant.
//   node review.ts <file.song.json> [--lead id,id]
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getInstrument } from '../../../../core/instruments/index.ts';
import { NOTE_NAMES, parseSong, SCALES, type Song } from '../../../../core/song.ts';

type Played = { start: number; end: number; pitch: number; velocity: number; track: string };

/** The lowest pitch from which each interval (in semitones) still sounds clear; under it, two notes turn to mud. */
const LOW_LIMITS: Record<number, number> = { 1: 52, 2: 51, 3: 48, 4: 46, 5: 46, 6: 46, 7: 34, 8: 43, 9: 41, 10: 41, 11: 41 };

/** What the real instruments behind the General MIDI programs play, as MIDI pitches. */
const RANGES: Record<number, [number, number]> = {
	0: [21, 108], 1: [21, 108], 3: [21, 108], 4: [28, 100], 6: [29, 89], 8: [60, 108], 9: [79, 108], 10: [60, 108], 11: [53, 89], 12: [36, 96],
	16: [36, 96], 19: [36, 96], 21: [53, 93], 22: [60, 96], 24: [40, 88], 25: [40, 88], 27: [40, 88], 29: [40, 88], 30: [40, 88],
	32: [28, 67], 33: [28, 67], 34: [28, 67], 36: [28, 67], 38: [24, 72], 40: [55, 93], 42: [36, 76], 46: [36, 96], 47: [38, 60], 48: [28, 93],
	56: [53, 84], 57: [40, 70], 59: [53, 84], 60: [41, 77], 64: [56, 87], 65: [49, 80], 66: [44, 75], 68: [60, 87], 71: [50, 89], 73: [60, 93], 75: [64, 88], 108: [60, 88]
};
/** Sounds whose loudness does not follow the player's touch: organs, reeds with bellows, harpsichord, chip and effects. */
const EVEN_PROGRAMS = [6, 16, 19, 21, 22];
const EVEN_ENGINES = ['chip', 'sfx', 'noise', 'organ'];
/** Pieces a drummer hits with a stick (the kick and the pedal hat are feet). */
const HANDS = [37, 38, 39, 42, 45, 46, 48, 49, 50, 51, 52, 53, 55];
const name = (pitch: number): string => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

/** The instrument a track plays, and the SoundFont sound it names when it is a recorded one. */
function soundOf(song: Song, id: string) {
	const { engine, params } = song.instruments.find((inst) => inst.id === id)!;
	const inst = getInstrument(engine)!;
	return { inst, recipe: inst.recipes?.[(params.preset as string | undefined) ?? Object.keys(inst.recipes)[0]] };
}

/** Every note of the song with its place in it, in order of its start. */
function played(song: Song): Played[] {
	const out: Played[] = [];
	for (const track of song.tracks) {
		let cell = 0;
		for (const id of track.order) {
			const pattern = id ? song.patterns[id] : null;
			for (const [step, length, pitch, velocity] of pattern?.notes ?? []) {
				out.push({ start: cell + step, end: cell + step + length, pitch, velocity, track: track.instrument });
			}
			cell += pattern?.steps ?? 16;
		}
	}
	return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

/** The findings of a song; `lead` names the instruments that carry the melody. */
export function review(song: Song, { lead = song.instruments.map((i) => i.id).filter((id) => id.startsWith('lead')) } = {}): string[] {
	// a song whose patterns are all multiples of 12 steps counts bars of 12 (swing, waltz, jig)
	const sizes = Object.values(song.patterns).map((p) => p.steps);
	const barSteps = sizes.every((s) => s % 12 === 0) && sizes.some((s) => s % 16 !== 0) ? 12 : 16;
	const beat = barSteps === 12 ? 3 : 4;
	const bar = (step: number): number => Math.floor(step / barSteps) + 1;
	const all = played(song);
	const notes = all.filter((n) => !soundOf(song, n.track).inst.pieces);
	const findings = new Set<string>(); // a repeated pattern says the same thing once per bar

	for (let i = 0; i < notes.length; i++) {
		const a = notes[i];
		for (let j = i + 1; j < notes.length && notes[j].start < a.end; j++) {
			const b = notes[j];
			const together = Math.min(a.end, b.end) - b.start;
			if (together < 2) continue;
			const [low, high] = a.pitch < b.pitch ? [a, b] : [b, a];
			const apart = high.pitch - low.pitch;
			// wider than a ninth, or shorter than a beat, the ear takes it as colour or passing
			if (together >= beat && (apart === 1 || apart === 13)) {
				findings.add(`bar ${bar(b.start)}: ${name(high.pitch)} of ${high.track} grates against ${name(low.pitch)} of ${low.track}`);
			} else if (low.pitch < (LOW_LIMITS[apart] ?? 0)) {
				findings.add(`bar ${bar(b.start)}: ${name(low.pitch)} of ${low.track} and ${name(high.pitch)} of ${high.track} are too close that low (mud)`);
			}
		}
	}

	for (const id of lead) {
		const line = notes.filter((n) => n.track === id);
		if (!line.length) continue;
		line.forEach((note, i) => {
			if (note.end - note.start < beat || note.start % beat) return;
			// an arpeggio spells its chord over time: take everything the others play in this half bar
			const from = note.start - (note.start % (barSteps / 2));
			const chord = new Set(notes.filter((n) => !lead.includes(n.track) && n.start < from + barSteps / 2 && n.end > from).map((n) => n.pitch % 12));
			const next = line.slice(i + 1).find((n) => n.start > note.start);
			if (chord.size < 2 || chord.has(note.pitch % 12) || (next && Math.abs(next.pitch - note.pitch) <= 2)) return;
			findings.add(`bar ${bar(note.start)}: the held ${name(note.pitch)} of ${id} is not in the chord and does not step away`);
		});

		let from = line[0].start;
		let until = from;
		for (const note of [...line, { start: Infinity, end: Infinity }]) {
			if (note.start > until) {
				if (until - from > 4 * barSteps) findings.add(`bar ${bar(from)}: ${id} plays ${Math.round((until - from) / barSteps)} bars without a rest`);
				from = note.start;
			}
			until = Math.max(until, note.end);
		}

		const low = Math.min(...line.map((n) => n.pitch));
		const high = Math.max(...line.map((n) => n.pitch));
		if (high - low > 19) findings.add(`${id} spans ${high - low} semitones (${name(low)} to ${name(high)}): hard to hum`);

		const rhythms = new Map<number, string>();
		for (const n of line) rhythms.set(bar(n.start), `${rhythms.get(bar(n.start)) ?? ''} ${n.start % barSteps}:${n.end - n.start}`);
		if (rhythms.size >= 4 && new Set(rhythms.values()).size === rhythms.size) {
			findings.add(`${id}: no bar rhythm comes back, so there is no motif to remember`);
		}
	}
	const bars = Math.ceil(Math.max(0, ...all.map((n) => n.end)) / barSteps);
	const ids = [...new Set(all.map((n) => n.track))];
	const sounding = ids.map((id) => {
		const own = all.filter((n) => n.track === id);
		return new Set(own.flatMap((n) => Array.from({ length: bar(n.end - 1) - bar(n.start) + 1 }, (_, i) => bar(n.start) + i)));
	});
	if (bars >= 16 && ids.length > 2 && sounding.every((s) => s.size === bars)) findings.add(`every track plays in every bar: drop parts so that their return is heard`);

	for (const id of ids) {
		const own = all.filter((n) => n.track === id);
		const { inst, recipe } = soundOf(song, id);
		const even = inst.kind === 'pad' || inst.kind === 'fx' || EVEN_ENGINES.includes(inst.id) || EVEN_PROGRAMS.includes(recipe?.program ?? -1);
		const velocities = own.map((n) => n.velocity);
		if (!even && own.length >= 8 && Math.max(...velocities) - Math.min(...velocities) < 0.1) findings.add(`${id}: every note has the same loudness: accent the beats and soften the rest`);

		if (inst.pieces) {
			for (const start of new Set(own.map((n) => n.start))) {
				const hit = own.filter((n) => n.start === start).map((n) => n.pitch);
				if (inst.kind !== 'drums') continue;
				if (hit.filter((p) => HANDS.includes(p)).length > 2) findings.add(`bar ${bar(start)}: ${id} needs more than two hands`);
				if (hit.includes(42) && hit.includes(46)) findings.add(`bar ${bar(start)}: ${id} hits the open and the closed hat together`);
			}
			if (inst.kind === 'drums') {
				const shape = Array.from({ length: bars }, (_, b) => own.filter((n) => bar(n.start) === b + 1).map((n) => `${n.start % barSteps}:${n.pitch}`).join(' '));
				let same = 1;
				for (let b = 1; b < shape.length; b++) {
					same = shape[b] && shape[b] === shape[b - 1] ? same + 1 : 1;
					if (same === 5) findings.add(`bar ${b - 3}: ${id} plays the same bar more than four times in a row`);
				}
			}
		} else if (recipe) {
			const program = recipe.program;
			const range = RANGES[program];
			for (const note of own) {
				const sounds = note.pitch + (recipe.transpose ?? 0);
				if (range && (sounds < range[0] || sounds > range[1])) findings.add(`bar ${bar(note.start)}: ${name(sounds)} of ${id} is outside the range of the instrument (${name(range[0])} to ${name(range[1])})`);
			}
			// winds and brass play one note at a time; a layered or section sound stands for several players
			if (((program >= 56 && program <= 60) || (program >= 64 && program <= 79)) && !recipe.layer) {
				own.forEach((note, i) => {
					if (own[i + 1] && own[i + 1].start < note.end) findings.add(`bar ${bar(own[i + 1].start)}: ${id} can only play one note at a time`);
				});
			}
		}
	}

	if (!song.loop && bars >= 2) {
		const root = NOTE_NAMES.indexOf(song.key);
		const scale: readonly number[] = SCALES[song.scale as keyof typeof SCALES];
		const home = [0, scale.includes(4) ? 4 : 3, 7].map((step) => (root + step) % 12);
		for (const id of ids.filter((id) => lead.includes(id) || soundOf(song, id).inst.kind === 'bass')) {
			const last = notes.findLast((n) => n.track === id);
			if (last && !home.includes(last.pitch % 12)) findings.add(`${id} ends on ${name(last.pitch)}: a song that stops should end on the home chord`);
		}
	}

	const melody = notes.filter((n) => lead.includes(n.track));
	const time = melody.reduce((sum, n) => sum + n.end - n.start, 0);
	for (const id of ids) {
		const { inst } = soundOf(song, id);
		if (lead.includes(id) || (inst.kind !== 'chords' && inst.kind !== 'pad')) continue;
		let covered = 0;
		for (const m of melody) {
			for (let step = m.start; step < m.end; step++) if (notes.some((n) => n.track === id && n.pitch >= m.pitch && n.start <= step && n.end > step)) covered++;
		}
		if (covered > time / 4) findings.add(`${id} plays above the melody for much of the time: voice it lower`);
	}
	return [...findings];
}

// realpath: a chat reaches this script through a link to the Graft
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2);
	const at = args.indexOf('--lead');
	const lead = at < 0 ? undefined : args.splice(at, 2)[1]?.split(',');
	const [file] = args;
	if (!file) {
		console.error('usage: review.ts <file.song.json> [--lead id,id]');
		process.exit(2);
	}
	let parsed;
	try {
		parsed = parseSong(readFileSync(file, 'utf8'));
	} catch (e) {
		parsed = { ok: false as const, errors: [{ path: '$', message: `cannot read the file: ${e instanceof Error ? e.message : String(e)}` }] };
	}
	if (!parsed.ok) {
		for (const error of parsed.errors) console.log(`  ${error.path}: ${error.message}`);
		console.log(JSON.stringify(parsed));
		process.exit(1);
	}
	const findings = review(parsed.value, { lead });
	console.log(`${file}: ${findings.length} finding(s)`);
	for (const finding of findings) console.log(`  ${finding}`);
	console.log(JSON.stringify({ ok: true, findings }));
}
