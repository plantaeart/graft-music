import type { Song } from '../../core/song.ts';

export type PlayTrack = { id: string; title: string; song: Song; soundfont?: () => Promise<ArrayBuffer | undefined> };
export type Backend = { play(track: PlayTrack): Promise<void>; stop(): void };
export type PlayerState = { id?: string; title?: string; playing: boolean; error?: string };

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
		set({ ...state, playing: false });
	};

	const play = async (t: PlayTrack) => {
		const mine = ++run;
		if (state.playing) backend.stop();
		set({ id: t.id, title: t.title, playing: false });
		try {
			await backend.play(t);
			if (mine === run) set({ id: t.id, title: t.title, playing: true });
		} catch (e) {
			if (mine === run) set({ id: t.id, title: t.title, playing: false, error: e instanceof Error ? e.message : String(e) });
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
		stop,
		toggle: (t: PlayTrack) => (state.id === t.id && state.playing ? (stop(), Promise.resolve()) : play(t))
	};
}
