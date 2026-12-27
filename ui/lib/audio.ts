// The one player of the page, shared by every module (they all live in one script).
import credits from '../../licenses/MuseScore_General_CREDITS.md?raw';
import { getInstrument } from '../../core/instruments/index.ts';
import { createPlayer, type PlayTrack } from './player-store.ts';
import { NO_SOUNDFONT } from './session.ts';
import { encodeWav } from '../../core/render.ts';
import { formatSong, type Song } from '../../core/song.ts';
import RenderWorker from '../workers/render.ts?worker&inline';
import type { RenderReply, RenderRequest } from '../workers/render.ts';

type Rendered = Required<Pick<RenderReply, 'left' | 'right' | 'sampleRate'>>;

const isRecordedSong = (song: Song): boolean => song.instruments.some((i) => getInstrument(i.engine)?.family === 'recorded');

let worker: Worker | undefined;
let sent = false; // the worker keeps the SoundFont it was given
let count = 0;
const waiting = new Map<number, (reply: RenderReply) => void>();
let context: AudioContext | undefined;
let source: AudioBufferSourceNode | undefined;

async function render({ song, soundfont }: Pick<PlayTrack, 'song' | 'soundfont'>): Promise<Rendered> {
	worker ??= (() => {
		const made: Worker = new RenderWorker();
		made.onmessage = ({ data }: MessageEvent<RenderReply>) => waiting.get(data.id)?.(data);
		made.onerror = (e) => {
			for (const done of waiting.values()) done({ id: 0, error: e.message || 'the renderer stopped' });
			made.terminate();
			worker = undefined;
			sent = false;
		};
		return made;
	})();
	const request: RenderRequest = { id: ++count, song };
	if (!sent && isRecordedSong(song)) {
		const bytes = await soundfont?.();
		if (!bytes) throw new Error(NO_SOUNDFONT);
		request.soundfont = bytes;
		sent = true;
	}
	const reply = await new Promise<RenderReply>((resolve) => {
		waiting.set(request.id, resolve);
		worker!.postMessage(request, request.soundfont ? [request.soundfont] : []);
	});
	waiting.delete(request.id);
	if (reply.error !== undefined) throw new Error(reply.error);
	return reply as Rendered;
}

const halt = () => {
	source?.stop();
	source = undefined;
};

export const player = createPlayer({
	async play(track) {
		context ??= new AudioContext();
		await context.resume(); // still inside the user's click: a render can outlast it
		const audio = await render(track);
		if (player.get().id !== track.id) return; // another song was asked for while this one rendered
		halt();
		const buffer = context.createBuffer(2, audio.left.length, audio.sampleRate);
		buffer.copyToChannel(audio.left, 0);
		buffer.copyToChannel(audio.right, 1);
		source = context.createBufferSource();
		source.buffer = buffer;
		source.loop = track.song.loop;
		const mine = source;
		source.onended = () => source === mine && player.stop();
		source.connect(context.destination);
		source.start();
	},
	stop: halt
});

function download(name: string, data: BlobPart, type: string) {
	const url = URL.createObjectURL(new Blob([data], { type }));
	Object.assign(document.createElement('a'), { href: url, download: name }).click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileName = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';

export const downloadJson = (song: Song) => download(`${fileName(song.title)}.song.json`, formatSong(song), 'application/json');

/** The WAV, and with a recorded song the credits and license that travel with it. */
export async function downloadWav(track: Pick<PlayTrack, 'song' | 'soundfont'>) {
	const audio = await render(track);
	const name = fileName(track.song.title);
	download(`${name}.wav`, encodeWav({ ...audio, gain: 1 }) as Uint8Array<ArrayBuffer>, 'audio/wav');
	if (isRecordedSong(track.song)) download(`${name}.MuseScore_General_CREDITS.md`, credits, 'text/markdown');
}
