// Song and sound to stereo audio. Pure: the browser plays what Node writes to a WAV file.
import { applyEffects, DEFAULT_ROOM, reverberate, ROOMS, SPREAD, type Stereo } from './effects.ts';
import { getInstrument } from './instruments/index.ts';
import { checkParams, checkPiece, renderNote, type Instrument, type ParamValues, type Recipe } from './instruments/model.ts';
import type { Song, Sound } from './song.ts';

export type Audio = { left: Float32Array; right: Float32Array; sampleRate: number; gain: number };

/** A note of a recorded track: `start` and `end` in samples. */
export type PlayedNote = { start: number; end: number; midi: number; velocity: number };
/** Plays notes through one SoundFont program (`soundfontPlayer` of recorded.ts makes one). */
export type Player = (notes: PlayedNote[], sound: { program: number; kit: boolean; cc?: Record<number, number> }, sampleRate: number) => Stereo;
export type RenderOptions = { play?: Player };

const BAR_STEPS = 16; // an empty cell of a track's order lasts one bar
const ECHO_STEPS = 3;
const ECHO_FEEDBACK = 0.35;
const ECHO_REPEATS = 10;
/** The loudest sample of a render; a louder mix is scaled down to it. */
export const PEAK = 0.98;

/** The level of the SoundFont next to our synth instruments, and of a preset's second layer. */
const RECORDED_GAIN = 5;
const LAYER_GAIN = 0.6;

export const stepSeconds = (bpm: number): number => 60 / bpm / 4;

/** The length of one cell of a track's order, in steps. */
export const cellSteps = (song: Song, name: string | null): number => (name ? song.patterns[name].steps : BAR_STEPS);

/** The length of the song in steps: the longest track, an empty cell counting one bar. */
export function songSteps(song: Song): number {
	let longest = 0;
	for (const track of song.tracks) {
		let steps = 0;
		for (const name of track.order) steps += cellSteps(song, name);
		longest = Math.max(longest, steps);
	}
	return longest;
}

export const songSeconds = (song: Song): number => songSteps(song) * stepSeconds(song.bpm);

/** Adds the tracks, wraps or keeps what rings past `length`, and scales the mix down to PEAK when it is too loud. */
function mix(tracks: Stereo[], length: number, loop: boolean, sampleRate: number): Audio {
	// the two channels of a layer may be of different lengths: the room's left and right tails end where each falls silent
	const size = Math.max(length, ...tracks.flatMap((t) => [t.left.length, t.right.length]));
	let left = new Float32Array(size);
	let right = new Float32Array(size);
	for (const track of tracks) {
		for (let i = 0; i < track.left.length; i++) left[i] += track.left[i];
		for (let i = 0; i < track.right.length; i++) right[i] += track.right[i];
	}
	if (loop) {
		for (let i = length; i < size; i++) {
			left[i % length] += left[i]; // a tail longer than the song comes round as often as it takes
			right[i % length] += right[i];
		}
		left = left.subarray(0, length);
		right = right.subarray(0, length);
	}
	let peak = 0;
	for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
	const gain = peak > PEAK ? PEAK / peak : 1;
	if (gain !== 1) {
		for (let i = 0; i < left.length; i++) {
			left[i] *= gain;
			right[i] *= gain;
		}
	}
	return { left, right, sampleRate, gain };
}

/** The notes of a recorded sound as stereo audio, its own layer and effects included. */
function playRecipe(inst: Instrument, recipe: Recipe, notes: PlayedNote[], sampleRate: number, play: Player): Stereo {
	const shifted = (by: number): PlayedNote[] => notes.map((n) => ({ ...n, midi: n.midi + by }));
	const kit = !!inst.pieces;
	let audio = play(shifted(recipe.transpose ?? 0), { program: recipe.program, kit, cc: recipe.cc }, sampleRate);
	if (recipe.layer) {
		const under = play(shifted(recipe.layer.semitones), { program: recipe.layer.program, kit }, sampleRate);
		const size = Math.max(audio.left.length, under.left.length);
		const sum = (a: Float32Array, b: Float32Array): Float32Array => {
			const out = new Float32Array(size);
			out.set(a);
			for (let i = 0; i < b.length; i++) out[i] += b[i] * LAYER_GAIN;
			return out;
		};
		audio = { left: sum(audio.left, under.left), right: sum(audio.right, under.right) };
	}
	return applyEffects(audio, recipe.fx ?? [], sampleRate);
}

/** The recipe a recorded sound names, and the player it needs. */
function recordedSound(inst: Instrument, params: ParamValues, play: Player | undefined): { recipe: Recipe; play: Player } {
	const checked = checkParams(inst, params);
	if (!checked.ok) throw new Error(checked.message);
	if (!play) throw new Error(`${inst.id} is a recorded instrument: it needs the MuseScore General SoundFont`);
	return { recipe: inst.recipes![checked.params.preset as string], play };
}

export function renderSong(song: Song, sampleRate = 44100, { play }: RenderOptions = {}): Audio {
	const step = stepSeconds(song.bpm);
	const length = Math.round(songSeconds(song) * sampleRate);
	const delay = Math.round(ECHO_STEPS * step * sampleRate);
	const tracks = song.tracks
		.map((track, index): (Stereo & { reverb: number }) | null => {
			const sound = song.instruments.find((inst) => inst.id === track.instrument)!;
			const inst = getInstrument(sound.engine)!;
			const notes: PlayedNote[] = [];
			let cell = 0; // the step where the current cell of the order starts
			for (const name of track.order) {
				const pattern = name ? song.patterns[name] : null;
				if (pattern) {
					for (const [noteStep, noteLength, pitch, velocity] of pattern.notes) {
						const start = Math.round((cell + noteStep) * step * sampleRate);
						const end = Math.round((cell + noteStep + noteLength) * step * sampleRate);
						notes.push({ start, end, midi: pitch, velocity });
					}
				}
				cell += cellSteps(song, name);
			}
			if (!notes.length || !track.volume) return null; // a muted track is not worth rendering
			const angle = ((track.pan + 1) * Math.PI) / 4; // constant power: 0 is fully left, PI/2 fully right
			const toLeft = Math.cos(angle) * track.volume;
			const toRight = Math.sin(angle) * track.volume;
			let audio: Stereo;
			if (inst.family === 'recorded') {
				const recorded = recordedSound(inst, sound.params, play);
				for (const note of notes) checkPiece(inst, note.midi);
				const heard = notes.filter((n) => n.velocity > 0);
				const played = playRecipe(inst, recorded.recipe, heard, sampleRate, recorded.play);
				// the recording is stereo already: the middle leaves it as it is
				const gain = RECORDED_GAIN * Math.SQRT2;
				audio = { left: played.left.map((x) => x * toLeft * gain), right: played.right.map((x) => x * toRight * gain) };
			} else {
				const voices = notes.map(({ start, end, midi, velocity }) => ({
					start,
					velocity,
					samples: renderNote(inst, { midi, seconds: (end - start) / sampleRate, sampleRate, params: sound.params }, index * 1_000_003 + start + midi)
				}));
				const size = Math.max(...voices.map((n) => n.start + n.samples.length));
				audio = { left: new Float32Array(size), right: new Float32Array(size) };
				for (const { start, samples, velocity } of voices) {
					for (let i = 0; i < samples.length; i++) {
						audio.left[start + i] += samples[i] * toLeft * velocity;
						audio.right[start + i] += samples[i] * toRight * velocity;
					}
				}
			}
			audio = applyEffects(audio, track.effects ?? [], sampleRate);
			if (track.echo > 0) {
				const size = audio.left.length + ECHO_REPEATS * delay;
				const [left, right] = [audio.left, audio.right].map((dry) => {
					const channel = new Float32Array(size);
					channel.set(dry);
					const wet = new Float32Array(size);
					for (let i = delay; i < size; i++) wet[i] = track.echo * channel[i - delay] + ECHO_FEEDBACK * wet[i - delay];
					for (let i = 0; i < size; i++) channel[i] += wet[i];
					return channel;
				});
				audio = { left, right };
			}
			return { ...audio, reverb: track.reverb };
		})
		.filter((track): track is Stereo & { reverb: number } => track !== null);
	const layers: Stereo[] = tracks;
	if (tracks.some((track) => track.reverb > 0)) {
		// every track with reverb feeds one room, and the room's two channels join the mix
		const size = Math.max(...tracks.map((track) => track.left.length));
		const send = { left: new Float32Array(size), right: new Float32Array(size) };
		for (const track of tracks) {
			for (let i = 0; i < track.left.length; i++) {
				send.left[i] += track.left[i] * track.reverb;
				send.right[i] += track.right[i] * track.reverb;
			}
		}
		const room = song.room ? ROOMS[song.room] : DEFAULT_ROOM;
		layers.push({ left: reverberate(send.left, sampleRate, 0, room), right: reverberate(send.right, sampleRate, SPREAD, room) });
	}
	return mix(layers, length, song.loop, sampleRate);
}

/** A sound on its own, in the middle. */
export function renderSound(sound: Sound, sampleRate = 44100, { play }: RenderOptions = {}): Audio {
	const inst = getInstrument(sound.engine)!;
	const midi = inst.pieces?.[0]?.midi ?? 60;
	if (inst.family === 'recorded') {
		const recorded = recordedSound(inst, sound.params, play);
		const audio = playRecipe(inst, recorded.recipe, [{ start: 0, end: sampleRate, midi, velocity: 0.8 }], sampleRate, recorded.play);
		return mix([audio], audio.left.length, false, sampleRate);
	}
	const seconds = typeof sound.params.seconds === 'number' ? sound.params.seconds : 0.5;
	const samples = renderNote(inst, { midi, seconds, sampleRate, params: sound.params });
	const channel = samples.map((x) => x * Math.SQRT1_2);
	return mix([{ left: channel, right: channel.slice() }], samples.length, false, sampleRate);
}

/** RIFF/WAVE, 16-bit PCM, 2 channels. */
export function encodeWav({ left, right, sampleRate }: Audio): Uint8Array {
	const frames = left.length;
	const bytes = new Uint8Array(44 + frames * 4);
	const view = new DataView(bytes.buffer);
	const ascii = (at: number, text: string) => {
		for (let i = 0; i < text.length; i++) bytes[at + i] = text.charCodeAt(i);
	};
	const pcm = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
	ascii(0, 'RIFF');
	view.setUint32(4, 36 + frames * 4, true);
	ascii(8, 'WAVE');
	ascii(12, 'fmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 2, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 4, true);
	view.setUint16(32, 4, true);
	view.setUint16(34, 16, true);
	ascii(36, 'data');
	view.setUint32(40, frames * 4, true);
	for (let i = 0; i < frames; i++) {
		view.setInt16(44 + i * 4, pcm(left[i]), true);
		view.setInt16(46 + i * 4, pcm(right[i]), true);
	}
	return bytes;
}
