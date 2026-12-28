// Songs rendered in a worker that can be stopped: a render nobody waits for must not delay the next one.
import { getInstrument } from '../../core/instruments/index.ts';
import type { Song } from '../../core/song.ts';
import { NO_SOUNDFONT } from './session.ts';
import type { RenderReply, RenderRequest } from '../workers/render.ts';

export type Rendered = Required<Pick<RenderReply, 'left' | 'right' | 'sampleRate'>>;
export type RenderJob = { song: Song; soundfont?: () => Promise<ArrayBuffer | undefined> };
export type RenderPort = {
	postMessage(request: RenderRequest, transfer: Transferable[]): void;
	terminate(): void;
	onmessage: ((event: MessageEvent<RenderReply>) => void) | null;
	onerror: ((event: { message?: string }) => void) | null;
};
export const CANCELLED = 'cancelled';

/** Whether a recorded instrument is heard: a muted or empty track asks for no SoundFont. */
export const needsSoundfont = (song: Song): boolean =>
	song.tracks.some(
		(t) => t.volume > 0 && getInstrument(song.instruments.find((i) => i.id === t.instrument)!.engine)?.family === 'recorded' && t.order.some((name) => name && song.patterns[name].notes.length)
	);

export function createRenderer(make: () => RenderPort) {
	let worker: RenderPort | undefined;
	let sent = false; // the worker keeps the SoundFont it was given
	let count = 0;
	let generation = 0; // a cancel() also stops what still reads the SoundFont
	const waiting = new Map<number, (reply: RenderReply) => void>();

	function drop(error: string) {
		worker?.terminate();
		worker = undefined;
		sent = false;
		for (const [id, done] of waiting) done({ id, error });
		waiting.clear();
	}

	return {
		/** Stops the renders under way; an idle worker is kept. */
		cancel() {
			generation++;
			if (waiting.size) drop(CANCELLED);
		},
		/** Ends the worker and frees what it holds. */
		close: () => drop(CANCELLED),
		async render({ song, soundfont }: RenderJob): Promise<Rendered> {
			const mine = generation;
			let bytes: ArrayBuffer | undefined;
			if (!sent && needsSoundfont(song)) {
				bytes = await soundfont?.();
				if (mine !== generation) throw new Error(CANCELLED);
				if (!bytes) throw new Error(NO_SOUNDFONT);
				sent = true;
			}
			if (!worker) {
				worker = make();
				worker.onmessage = ({ data }) => {
					waiting.get(data.id)?.(data);
					waiting.delete(data.id);
				};
				worker.onerror = (e) => drop(e.message || 'the renderer stopped');
			}
			const request: RenderRequest = { id: ++count, song, soundfont: bytes };
			const { promise, resolve } = Promise.withResolvers<RenderReply>();
			waiting.set(request.id, resolve);
			worker.postMessage(request, bytes ? [bytes] : []);
			const reply = await promise;
			if (reply.error !== undefined) {
				if (bytes) sent = false; // the SoundFont may be what failed: send it again
				throw new Error(reply.error);
			}
			return reply as Rendered;
		}
	};
}
