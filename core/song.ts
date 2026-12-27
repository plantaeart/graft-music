// The two file shapes: a song (*.song.json) and a sound (*.sound.json). Parsing checks everything a renderer relies on,
// so that a broken file is reported with its location instead of playing badly.
import { EFFECTS, ROOMS, type Effect } from './effects.ts';
import { getInstrument } from './instruments/index.ts';
import { checkParams, type ParamValues } from './instruments/model.ts';

/** [step, length, pitch, velocity]; the pitch is a MIDI number, or the piece of a drum instrument. */
export type Note = [step: number, length: number, pitch: number, velocity: number];
export type Pattern = { steps: number; notes: Note[] };
export type SongInstrument = { id: string; engine: string; params: ParamValues };
export type Track = { instrument: string; volume: number; pan: number; echo: number; reverb: number; effects?: Effect[]; order: (string | null)[] };
export type Song = {
	version: 1;
	title: string;
	bpm: number;
	key: string;
	scale: string;
	loop: boolean;
	/** The room of the shared reverb; without it, the default one. */
	room?: string;
	instruments: SongInstrument[];
	patterns: Record<string, Pattern>;
	tracks: Track[];
};
export type Sound = { version: 1; name: string; engine: string; params: ParamValues };
export type Problem = { path: string; message: string };
export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: Problem[] };

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** The scales a song can use: the semitones above its key. */
export const SCALES = {
	major: [0, 2, 4, 5, 7, 9, 11],
	minor: [0, 2, 3, 5, 7, 8, 10],
	majorPentatonic: [0, 2, 4, 7, 9],
	minorPentatonic: [0, 3, 5, 7, 10],
	dorian: [0, 2, 3, 5, 7, 9, 10],
	phrygian: [0, 1, 3, 5, 7, 8, 10],
	lydian: [0, 2, 4, 6, 7, 9, 11],
	mixolydian: [0, 2, 4, 5, 7, 9, 10],
	harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
	blues: [0, 3, 5, 6, 7, 10]
} as const;
export const LIMITS = {
	bytes: 1024 * 1024,
	bpm: [40, 240],
	instruments: 16,
	patterns: 32,
	notes: 256,
	tracks: 16,
	order: 64,
	effects: 8,
	steps: 64
} as const;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isWhole = (v: unknown): v is number => Number.isInteger(v);
const NOTE = 'a note is [step, length, pitch, velocity?] with whole numbers: step 0 or more, length 1 or more, inside the steps of the pattern, pitch 0 to 127, velocity 0 to 1';

function readObject(text: string, errors: Problem[]): Record<string, unknown> | undefined {
	if (new TextEncoder().encode(text).length > LIMITS.bytes) {
		errors.push({ path: '$', message: 'the file is larger than 1 MiB' });
		return undefined;
	}
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch (e) {
		errors.push({ path: '$', message: `not valid JSON: ${e instanceof Error ? e.message : String(e)}` });
		return undefined;
	}
	if (!isRecord(data)) {
		errors.push({ path: '$', message: 'the file must hold one JSON object' });
		return undefined;
	}
	return data;
}

function checkKeys(obj: Record<string, unknown>, path: string, allowed: string[], errors: Problem[]): void {
	for (const key of Object.keys(obj)) {
		if (!allowed.includes(key)) errors.push({ path: path ? `${path}.${key}` : key, message: 'unknown key' });
	}
}

function checkVersion(file: Record<string, unknown>, errors: Problem[]): boolean {
	if (file.version !== 1) {
		errors.push({ path: 'version', message: 'version must be 1' });
		return false;
	}
	return true;
}

/** The instrument and its checked parameters, or the problems found. */
function checkSound(
	raw: Record<string, unknown>,
	path: string,
	errors: Problem[]
): { engine: string; params: ParamValues } | undefined {
	const at = path ? `${path}.` : '';
	const inst = typeof raw.engine === 'string' ? getInstrument(raw.engine) : undefined;
	if (!inst) {
		errors.push({ path: `${at}engine`, message: `unknown instrument ${JSON.stringify(raw.engine)}` });
		return undefined;
	}
	const params = checkParams(inst, raw.params);
	if (!params.ok) {
		errors.push({ path: `${at}params`, message: params.message });
		return undefined;
	}
	return { engine: inst.id, params: params.params };
}

/** The checked effects of a track; a value left out takes its default when the track is rendered. */
function checkEffects(raw: unknown, path: string, errors: Problem[]): Effect[] | undefined {
	if (raw === undefined) return undefined;
	if (!Array.isArray(raw) || raw.length > LIMITS.effects) {
		errors.push({ path, message: `an array of at most ${LIMITS.effects} effects is required` });
		return undefined;
	}
	raw.forEach((effect, i) => {
		const type: unknown = isRecord(effect) ? effect.type : undefined;
		if (!isRecord(effect) || typeof type !== 'string' || !Object.hasOwn(EFFECTS, type)) {
			errors.push({ path: `${path}[${i}]`, message: `an effect is {"type": one of ${Object.keys(EFFECTS).join(', ')}, ...values}` });
			return;
		}
		const { type: _, ...values } = effect;
		const checked = checkParams({ id: type, params: EFFECTS[type].params }, values);
		if (!checked.ok) errors.push({ path: `${path}[${i}]`, message: checked.message });
	});
	return raw as Effect[];
}

export function parseSong(text: string): Parsed<Song> {
	const errors: Problem[] = [];
	const file = readObject(text, errors);
	if (!file || !checkVersion(file, errors)) return { ok: false, errors };
	checkKeys(file, '', ['version', 'title', 'bpm', 'key', 'scale', 'loop', 'room', 'instruments', 'patterns', 'tracks'], errors);

	if (typeof file.title !== 'string' || !file.title.trim() || file.title.length > 80) {
		errors.push({ path: 'title', message: 'a title of 1 to 80 characters is required' });
	}
	if (!inRange(file.bpm, LIMITS.bpm[0], LIMITS.bpm[1])) {
		errors.push({ path: 'bpm', message: `bpm must be a number between ${LIMITS.bpm[0]} and ${LIMITS.bpm[1]}` });
	}
	if (typeof file.key !== 'string' || !NOTE_NAMES.includes(file.key)) {
		errors.push({ path: 'key', message: `key must be one of ${NOTE_NAMES.join(' ')}` });
	}
	if (typeof file.scale !== 'string' || !Object.hasOwn(SCALES, file.scale)) {
		errors.push({ path: 'scale', message: `scale must be one of ${Object.keys(SCALES).join(', ')}` });
	}
	if (typeof file.loop !== 'boolean') errors.push({ path: 'loop', message: 'loop must be true or false' });
	if (file.room !== undefined && (typeof file.room !== 'string' || !Object.hasOwn(ROOMS, file.room))) {
		errors.push({ path: 'room', message: `room must be one of ${Object.keys(ROOMS).join(', ')}` });
	}

	const instruments: SongInstrument[] = [];
	const ids = new Set<string>();
	if (!Array.isArray(file.instruments) || file.instruments.length < 1 || file.instruments.length > LIMITS.instruments) {
		errors.push({ path: 'instruments', message: `between 1 and ${LIMITS.instruments} instruments are required` });
	} else {
		file.instruments.forEach((raw, i) => {
			const path = `instruments[${i}]`;
			if (!isRecord(raw)) {
				errors.push({ path, message: 'must be an object' });
				return;
			}
			checkKeys(raw, path, ['id', 'engine', 'params'], errors);
			const id = raw.id;
			if (typeof id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(id)) {
				errors.push({ path: `${path}.id`, message: 'id must match [a-z0-9-]{1,32}' });
			} else if (ids.has(id)) {
				errors.push({ path: `${path}.id`, message: `duplicate instrument id ${id}` });
			} else {
				ids.add(id);
				const sound = checkSound(raw, path, errors);
				if (sound) instruments.push({ id, ...sound });
			}
		});
	}

	const patterns: Record<string, Pattern> = {};
	if (!isRecord(file.patterns) || Object.keys(file.patterns).length > LIMITS.patterns) {
		errors.push({ path: 'patterns', message: `an object of at most ${LIMITS.patterns} patterns is required` });
	} else {
		for (const [name, raw] of Object.entries(file.patterns)) {
			const path = `patterns.${name}`;
			if (!/^[a-z0-9]{1,8}$/.test(name)) errors.push({ path, message: 'a pattern name must match [a-z0-9]{1,8}' });
			if (!isRecord(raw)) {
				errors.push({ path, message: 'must be an object' });
				continue;
			}
			checkKeys(raw, path, ['steps', 'notes'], errors);
			const steps = raw.steps ?? 16;
			if (!isWhole(steps) || steps < 1 || steps > LIMITS.steps) {
				errors.push({ path: `${path}.steps`, message: `steps must be a whole number between 1 and ${LIMITS.steps}` });
			}
			const notes: Note[] = [];
			if (!Array.isArray(raw.notes) || raw.notes.length > LIMITS.notes) {
				errors.push({ path: `${path}.notes`, message: `an array of at most ${LIMITS.notes} notes is required` });
			} else {
				raw.notes.forEach((note, i) => {
					const at = `${path}.notes[${i}]`;
					if (!Array.isArray(note) || note.length < 3 || note.length > 4) {
						errors.push({ path: at, message: NOTE });
						return;
					}
					const [step, length, pitch, velocity = 0.8] = note;
					const valid =
						isWhole(step) && step >= 0 && isWhole(length) && length >= 1 && isWhole(pitch) && inRange(pitch, 0, 127) &&
						inRange(velocity, 0, 1) && isWhole(steps) && step + length <= steps;
					if (valid) notes.push([step, length, pitch, velocity]);
					else errors.push({ path: at, message: NOTE });
				});
			}
			patterns[name] = { steps: steps as number, notes };
		}
	}

	const tracks: Track[] = [];
	if (!Array.isArray(file.tracks) || file.tracks.length < 1 || file.tracks.length > LIMITS.tracks) {
		errors.push({ path: 'tracks', message: `between 1 and ${LIMITS.tracks} tracks are required` });
	} else {
		file.tracks.forEach((raw, i) => {
			const path = `tracks[${i}]`;
			if (!isRecord(raw)) {
				errors.push({ path, message: 'must be an object' });
				return;
			}
			checkKeys(raw, path, ['instrument', 'volume', 'pan', 'echo', 'reverb', 'effects', 'order'], errors);
			if (typeof raw.instrument !== 'string' || !ids.has(raw.instrument)) {
				errors.push({ path: `${path}.instrument`, message: `unknown instrument ${JSON.stringify(raw.instrument)}` });
			}
			for (const [key, min, max] of [['volume', 0, 1], ['pan', -1, 1], ['echo', 0, 1], ['reverb', 0, 1]]) {
				if (raw[key] !== undefined && !inRange(raw[key], min, max)) {
					errors.push({ path: `${path}.${key}`, message: `${key} must be a number between ${min} and ${max}` });
				}
			}
			if (!Array.isArray(raw.order) || raw.order.length < 1 || raw.order.length > LIMITS.order) {
				errors.push({ path: `${path}.order`, message: `an array of 1 to ${LIMITS.order} cells is required` });
				return;
			}
			raw.order.forEach((cell, c) => {
				if (cell !== null && (typeof cell !== 'string' || !Object.hasOwn(patterns, cell))) {
					errors.push({ path: `${path}.order[${c}]`, message: `unknown pattern ${JSON.stringify(cell)}` });
				}
			});
			const effects = checkEffects(raw.effects, `${path}.effects`, errors);
			tracks.push({
				...(effects && { effects }),
				instrument: raw.instrument as string,
				volume: (raw.volume ?? 0.8) as number,
				pan: (raw.pan ?? 0) as number,
				echo: (raw.echo ?? 0) as number,
				reverb: (raw.reverb ?? 0) as number,
				order: raw.order as (string | null)[]
			});
		});
	}

	if (errors.length) return { ok: false, errors };
	return {
		ok: true,
		value: {
			version: 1,
			title: file.title as string,
			bpm: file.bpm as number,
			key: file.key as string,
			scale: file.scale as string,
			loop: file.loop as boolean,
			...(file.room !== undefined && { room: file.room as string }),
			instruments,
			patterns,
			tracks
		}
	};
}

/** The text of a song file: one line per instrument, pattern and track. */
export function formatSong({ instruments, patterns, tracks, ...head }: object & { instruments: unknown[]; patterns: object; tracks: unknown[] }): string {
	const block = (lines: string[]): string => lines.map((line) => `    ${line}`).join(',\n');
	return [
		'{',
		...Object.entries(head).map(([key, value]) => `  "${key}": ${JSON.stringify(value)},`),
		'  "instruments": [',
		block(instruments.map((item) => JSON.stringify(item))),
		'  ],',
		'  "patterns": {',
		block(Object.entries(patterns).map(([name, pattern]) => `${JSON.stringify(name)}: ${JSON.stringify(pattern)}`)),
		'  },',
		'  "tracks": [',
		block(tracks.map((track) => JSON.stringify(track))),
		'  ]',
		'}',
		''
	].join('\n');
}

export function parseSound(text: string): Parsed<Sound> {
	const errors: Problem[] = [];
	const file = readObject(text, errors);
	if (!file || !checkVersion(file, errors)) return { ok: false, errors };
	checkKeys(file, '', ['version', 'name', 'engine', 'params'], errors);
	if (typeof file.name !== 'string' || !file.name.trim() || file.name.length > 40) {
		errors.push({ path: 'name', message: 'a name of 1 to 40 characters is required' });
	}
	const sound = checkSound(file, '', errors);
	if (errors.length || !sound) return { ok: false, errors };
	return { ok: true, value: { version: 1, name: file.name as string, ...sound } };
}
