// The model every sound is built on: an instrument (TypeScript) plus parameters (JSON).
// A synth instrument is a pure function from a note to mono samples, so the browser and Node render the same audio.
// A recorded instrument is a list of SoundFont sounds (recorded.ts); the renderer plays it a track at a time.
import type { Effect } from '../effects.ts';
import type { Kind, PieceKind } from './kinds.ts';

export type Text = { en: string; fr: string };

export type ParamSpec =
	| { label: Text; min: number; max: number; default: number; unit?: 'Hz' | 's' }
	| { label: Text; options: readonly string[]; default: string };

export type Params = Record<string, ParamSpec>;

/** The values of an instrument's parameters: a number for a range, one of the options for a choice. */
export type Values<S extends Params> = {
	[K in keyof S]: S[K] extends { options: readonly (infer O)[] } ? O : number;
};

export type ParamValues = Record<string, number | string>;

export type Voice<S extends Params = Params> = {
	/** The frequency of the note in Hz. */
	freq: number;
	/** The MIDI pitch of the note; it selects the piece of an instrument that has `pieces`. */
	midi: number;
	/** How long the note is held, in seconds. */
	seconds: number;
	sampleRate: number;
	/** Every parameter of the instrument, defaults filled in. */
	params: Values<S>;
	/** A seeded generator in [0, 1). Never use Math.random: the same note must always sound the same. */
	random: () => number;
};

/** One sound of a recorded instrument. */
export type Recipe = {
	what: string;
	program: number;
	/** MIDI controllers set before the notes. */
	cc?: Record<number, number>;
	/** A second program played with it, quieter. */
	layer?: { program: number; semitones: number };
	transpose?: number;
	fx?: Effect[];
};

export type Instrument<S extends Params = Params> = {
	/** Saved in songs: never rename. */
	id: string;
	name: Text;
	/** The part the instrument plays in a song. */
	kind: Kind;
	/** `synth` is calculated, `recorded` is played from a SoundFont. */
	family: 'synth' | 'recorded';
	params: S;
	presets: Record<string, Partial<Values<S>>>;
	/** The pieces of a drum or percussion instrument, each at a MIDI pitch. An instrument without pieces is melodic. */
	pieces?: { midi: number; name: Text; kind: PieceKind }[];
	/** Synth only: the note as mono samples at `voice.sampleRate`, release tail included, ending in silence. */
	render?(voice: Voice<S>): Float32Array;
	/** Recorded only: the sound of each preset. */
	recipes?: Record<string, Recipe>;
	/** Recorded only: the lowest and highest MIDI pitch the real instrument plays. */
	range?: [number, number];
};

/** Declares an instrument; the types of its parameters and presets follow from its `params`. */
export const defineInstrument = <S extends Params>(def: Omit<Instrument<S>, 'family'>): Instrument<S> & { render(voice: Voice<S>): Float32Array } =>
	({ family: 'synth', ...def }) as Instrument<S> & { render(voice: Voice<S>): Float32Array };

/** A small seeded generator in [0, 1) (mulberry32). */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const midiToFreq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Fills the defaults into `given` and checks every value against the instrument's parameters. */
export function checkParams(
	inst: Pick<Instrument, 'id' | 'params'>,
	given: unknown
): { ok: true; params: ParamValues } | { ok: false; message: string } {
	const source = typeof given === 'object' && given !== null && !Array.isArray(given) ? (given as Record<string, unknown>) : {};
	const params: ParamValues = {};
	for (const [key, spec] of Object.entries(inst.params)) {
		const value = source[key] ?? spec.default;
		if ('options' in spec) {
			if (typeof value !== 'string' || !spec.options.includes(value)) {
				return { ok: false, message: `${inst.id}: ${key} must be one of ${spec.options.join(', ')} (got ${JSON.stringify(value)})` };
			}
		} else if (typeof value !== 'number' || !Number.isFinite(value) || value < spec.min || value > spec.max) {
			return { ok: false, message: `${inst.id}: ${key} must be a number between ${spec.min} and ${spec.max} (got ${JSON.stringify(value)})` };
		}
		params[key] = value;
	}
	const unknown = Object.keys(source).find((key) => !(key in inst.params));
	if (unknown) return { ok: false, message: `${inst.id}: unknown parameter ${unknown}` };
	return { ok: true, params };
}

/** Throws when a drum or percussion instrument has no piece at this pitch. */
export function checkPiece(inst: Instrument, midi: number): void {
	if (inst.pieces && !inst.pieces.some((piece) => piece.midi === midi)) throw new Error(`${inst.id}: no piece at MIDI pitch ${midi}`);
}

export type NoteRequest = { midi: number; seconds: number; sampleRate: number; params?: unknown };

/** Renders one note. Throws when a parameter or the pitch is not valid for the instrument. */
export function renderNote(inst: Instrument, note: NoteRequest, seed = 1): Float32Array {
	const checked = checkParams(inst, note.params);
	if (!checked.ok) throw new Error(checked.message);
	checkPiece(inst, note.midi);
	if (!inst.render) throw new Error(`${inst.id} is a recorded instrument: it plays through the SoundFont, not note by note`);
	return inst.render({
		freq: midiToFreq(note.midi),
		midi: note.midi,
		seconds: note.seconds,
		sampleRate: note.sampleRate,
		params: checked.params as Values<Params>,
		random: seeded(seed)
	});
}
