// Renders songs away from the page, so that a long song does not freeze it.
import { soundfontPlayer } from '../../core/recorded.ts';
import { renderSong, type Player } from '../../core/render.ts';
import type { Song } from '../../core/song.ts';

export type RenderRequest = { id: number; song: Song; soundfont?: ArrayBuffer };
export type RenderReply = { id: number; left?: Float32Array<ArrayBuffer>; right?: Float32Array<ArrayBuffer>; sampleRate?: number; error?: string };

let play: Player | undefined;
let queue = Promise.resolve(); // the SoundFont of one request is open before the next one starts

self.onmessage = ({ data }: MessageEvent<RenderRequest>) => {
	queue = queue.then(async () => {
		try {
			if (data.soundfont) play = await soundfontPlayer(data.soundfont);
			const audio = renderSong(data.song, 44100, { play });
			const left = new Float32Array(audio.left);
			const right = new Float32Array(audio.right);
			const reply: RenderReply = { id: data.id, left, right, sampleRate: audio.sampleRate };
			self.postMessage(reply, { transfer: [left.buffer, right.buffer] });
		} catch (e) {
			self.postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) } satisfies RenderReply);
		}
	});
};
