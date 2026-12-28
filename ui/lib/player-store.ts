import type { Song } from '../../core/song.ts';

/** `from` and `region` (a looped part) are in steps; `resume` keeps the position of what is playing. */
export type PlayTrack = {
	id: string;
	title: string;
	song: Song;
	soundfont?: () => Promise<ArrayBuffer | undefined>;
	from?: number;
	region?: [number, number];
	resume?: boolean;
};
/** `live()` is false once a later call replaced this one: it must then start nothing. `position()` is in steps. */
export type Backend = { play(track: PlayTrack, live: () => boolean): Promise<void>; stop(): void; position?(): number | undefined };
export type PlayerState = { id?: string; title?: string; playing: boolean; preparing?: boolean; error?: string };

/** Where the sound is, `elapsed` after it started at `from`, in a buffer of `duration` that may loop a region. */
export function positionAt(elapsed: number, from: number, region: [number, number] | undefined, duration: number): number {
	const at = from + elapsed;
	if (!region) return Math.min(at, duration);
	const [start, end] = region;
	return at < end ? at : start + ((at - start) % (end - start));
}

/** Where to take up again in a song that changed: the same place when it is still inside, else the start. */
export function resumeAt(position: number, region: [number, number] | undefined, duration: number): number {
	const [start, end] = region ?? [0, duration];
	return position >= start && position < end ? position : start;
}

/** One shared player: a store (Svelte store contract) so every module shows the same state. */
export function createPlayer(backend: Backend) {
	let state: PlayerState = { playing: false };
	let run = 0; // a later play() or stop() cancels the one still starting
	const subs = new Set<(s: PlayerState) => void>();
	const set = (s: PlayerState) => {
		state = s;
		subs.forEach((fn) => fn(state));
	};

	const stop = () => {
		run++;
		backend.stop();
		set({ ...state, playing: false, preparing: false });
	};

	const play = async (t: PlayTrack) => {
		const mine = ++run;
		if (state.playing) backend.stop();
		set({ id: t.id, title: t.title, playing: false, preparing: true });
		try {
			await backend.play(t, () => mine === run);
			if (mine === run) set({ id: t.id, title: t.title, playing: true });
		} catch (e) {
			if (mine === run) set({ id: t.id, title: t.title, playing: false, error: e instanceof Error ? e.message : String(e) });
		}
	};

	/** The playing song changed: swap the sound when the new one is ready, at the same position. */
	const update = async (t: PlayTrack) => {
		if (!state.playing || state.id !== t.id) return;
		const mine = ++run;
		try {
			await backend.play({ ...t, resume: true }, () => mine === run);
			if (mine === run) set({ id: t.id, title: t.title, playing: true });
		} catch (e) {
			if (mine !== run) return;
			backend.stop();
			set({ id: t.id, title: t.title, playing: false, error: e instanceof Error ? e.message : String(e) });
		}
	};

	return {
		get: () => state,
		subscribe(fn: (s: PlayerState) => void) {
			subs.add(fn);
			fn(state);
			return () => void subs.delete(fn);
		},
		play,
		update,
		stop,
		position: () => backend.position?.(),
		toggle: (t: PlayTrack) => (state.id === t.id && (state.playing || state.preparing) ? (stop(), Promise.resolve()) : play(t))
	};
}
