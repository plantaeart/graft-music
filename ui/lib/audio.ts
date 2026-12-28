// The one player of the page, shared by every module (they all live in one script).
import credits from '../../licenses/MuseScore_General_CREDITS.md?raw';
import { getInstrument } from '../../core/instruments/index.ts';
import { fileName } from './folder.ts';
import { createPlayer, positionAt, resumeAt, type PlayTrack } from './player-store.ts';
import { createRenderer, needsSoundfont, type Rendered, type RenderPort } from './renderer.ts';
import { encodeWav, stepSeconds } from '../../core/render.ts';
import { formatSong, type Song } from '../../core/song.ts';
import RenderWorker from '../workers/render.ts?worker&inline';

export const isRecordedSong = (song: Song): boolean => song.instruments.some((i) => getInstrument(i.engine)?.family === 'recorded');

const renderer = () => createRenderer(() => new RenderWorker() as unknown as RenderPort);
// a previewed note never waits behind a whole song
const songs = renderer();
const previews = renderer();
let context: AudioContext | undefined;
let source: AudioBufferSourceNode | undefined;
let note: AudioBufferSourceNode | undefined; // the previewed note, over what plays
let clock: { at: number; from: number; region?: [number, number]; duration: number; step: number } | undefined;
let last: { song: Song; audio: Rendered } | undefined; // seeking in the same song renders nothing

const halt = () => {
	source?.stop();
	source = undefined;
};

function sourceOf(audio: Rendered): AudioBufferSourceNode {
	const buffer = context!.createBuffer(2, audio.left.length, audio.sampleRate);
	buffer.copyToChannel(audio.left, 0);
	buffer.copyToChannel(audio.right, 1);
	const made = context!.createBufferSource();
	made.buffer = buffer;
	made.connect(context!.destination);
	return made;
}

/** Seconds into the playing buffer. */
const elapsed = (): number | undefined => (source && clock ? positionAt(context!.currentTime - clock.at, clock.from, clock.region, clock.duration) : undefined);

export const player = createPlayer({
	async play(track, live) {
		context ??= new AudioContext();
		await context.resume(); // still inside the user's click: a render can outlast it
		if (!live()) return;
		songs.cancel(); // what was still being prepared is out of date
		const audio = last?.song === track.song ? last.audio : await songs.render(track);
		last = { song: track.song, audio };
		if (!live()) return; // stopped or replaced while this one rendered
		const step = stepSeconds(track.song.bpm);
		const duration = audio.left.length / audio.sampleRate;
		const looped = track.region && ([track.region[0] * step, Math.min(track.region[1] * step, duration)] as [number, number]);
		const region = looped ?? (track.song.loop ? ([0, duration] as [number, number]) : undefined);
		const now = track.resume ? elapsed() : undefined;
		// in steps, so that a tempo change keeps the musical place
		const from = now === undefined ? (track.from ?? track.region?.[0] ?? 0) * step : resumeAt((now / clock!.step) * step, region, duration);
		halt();
		source = sourceOf(audio);
		if (region) {
			source.loop = true;
			[source.loopStart, source.loopEnd] = region;
		}
		const mine = source;
		source.onended = () => source === mine && player.stop();
		clock = { at: context.currentTime, from, region, duration, step };
		source.start(0, from);
	},
	stop() {
		halt();
		songs.cancel();
	},
	position() {
		const at = elapsed();
		return at === undefined ? undefined : at / clock!.step;
	}
});

/** Plays one short song over whatever plays: the note the user just put in. */
export async function preview(track: Pick<PlayTrack, 'song' | 'soundfont'>) {
	context ??= new AudioContext();
	await context.resume();
	previews.cancel();
	const audio = await previews.render(track);
	note?.stop();
	note = sourceOf(audio);
	note.start();
}

function download(name: string, data: BlobPart, type: string) {
	const url = URL.createObjectURL(new Blob([data], { type }));
	Object.assign(document.createElement('a'), { href: url, download: name }).click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadJson = (song: Song) => download(`${fileName(song.title)}.song.json`, formatSong(song), 'application/json');

/** The WAV, and with a recorded song the credits and license that travel with it. */
export async function downloadWav(track: Pick<PlayTrack, 'song' | 'soundfont'>) {
	const own = renderer(); // Stop and Play must not end an export
	try {
		const audio = await own.render(track);
		const name = fileName(track.song.title);
		download(`${name}.wav`, encodeWav({ ...audio, gain: 1 }) as Uint8Array<ArrayBuffer>, 'audio/wav');
		if (needsSoundfont(track.song)) download(`${name}.MuseScore_General_CREDITS.md`, credits, 'text/markdown');
	} finally {
		own.close();
	}
}
