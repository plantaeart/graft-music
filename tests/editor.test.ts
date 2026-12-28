import { describe, expect, test } from 'bun:test';
import { getInstrument } from '../core/instruments/index.ts';
import { renderSong } from '../core/render.ts';
import { formatSong, parseSong, type Song } from '../core/song.ts';
import { addBlock, audible, blocks, check, emptySong, previewSong, removeBlock, uses } from '../ui/lib/edit.ts';
import { askForSoundfont, hasSoundfont } from '../ui/lib/folder.ts';
import { createPlayer, positionAt, resumeAt, type Backend } from '../ui/lib/player-store.ts';

/** Two tracks: the first plays a 32-step pattern, the second a silent bar then a 12-step one. */
const twoTracks = (): Song => ({
	...emptySong('Mine'),
	instruments: [
		{ id: 'a', engine: 'piano', params: {} },
		{ id: 'b', engine: 'bass', params: {} }
	],
	patterns: { long: { steps: 32, notes: [[0, 2, 60, 0.8]] }, short: { steps: 12, notes: [] } },
	tracks: [
		{ instrument: 'a', volume: 0.8, pan: 0, echo: 0, reverb: 0, order: ['long'] },
		{ instrument: 'b', volume: 0.5, pan: 0, echo: 0, reverb: 0, order: [null, 'short'] }
	]
});

test('T-UNIT-055 a new song needs no SoundFont', () => {
	const song = emptySong('Mine');
	expect(song.instruments.map((i) => getInstrument(i.engine)!.family)).toEqual(['synth']);
	expect(check(song)).toBeUndefined();
});

describe('getting the SoundFont', () => {
	const fake = ({ granted = [] as string[], grantOnRequest = '', confirm = true, files = {} as Record<string, string[]> }) => {
		const sent: { text: string; note?: string }[] = [];
		let requests = 0;
		let folders = granted;
		const afe = {
			files: {
				roots: async () => [{ id: 'own', label: 'own', mode: 'read-write' }, ...folders.map((path, i) => ({ id: `g${i}`, label: 'Music', mode: 'read-write', path }))],
				request: async () => {
					requests++;
					if (grantOnRequest) folders = [grantOnRequest];
				},
				list: async (root: string, path: string) => {
					const found = files[`${root}/${path}`];
					if (!found) throw new Error('404');
					return found.map((name) => ({ name, kind: 'file', size: 1, mtime: 1 }));
				}
			},
			confirmSend: async (text: string, options?: { note?: string }) => {
				if (confirm) sent.push({ text, note: options?.note });
				return confirm ? { sent: true, chatId: 'c' } : { sent: false };
			}
		};
		return { afe: afe as never, sent, requests: () => requests };
	};
	const words = { text: (folder: string) => `download into ${folder}`, note: (folder: string) => `script ${folder}` };

	test('T-UNIT-056 the assistant is asked for it, in the music folder, only when the user confirms', async () => {
		const granted = fake({ granted: ['/data/Music'] });
		expect(await askForSoundfont(granted.afe, words)).toBe(true);
		expect(granted.sent).toEqual([{ text: 'download into /data/Music', note: 'script /data/Music' }]);
		expect(granted.requests()).toBe(0);

		const none = fake({ grantOnRequest: '/data/New' });
		expect(await askForSoundfont(none.afe, words)).toBe(true);
		expect(none.requests()).toBe(1);
		expect(none.sent[0].text).toBe('download into /data/New');

		const closed = fake({});
		expect(await askForSoundfont(closed.afe, words)).toBe(false);
		expect(closed.sent).toEqual([]);

		const cancelled = fake({ granted: ['/m'], confirm: false });
		expect(await askForSoundfont(cancelled.afe, words)).toBe(false);
	});

	test('T-UNIT-057 it is found in a folder that holds it', async () => {
		expect(await hasSoundfont(fake({ granted: ['/m'], files: { 'g0/soundfont': ['MuseScore_General.sf3'] } }).afe)).toBe(true);
		expect(await hasSoundfont(fake({ granted: ['/m'], files: { 'g0/soundfont': ['other.sf3'] } }).afe)).toBe(false);
		expect(await hasSoundfont(fake({}).afe)).toBe(false);
	});
});

test('T-UNIT-058 each track has its own blocks, placed one after the other', () => {
	let s = twoTracks();
	expect(blocks(s, 0)).toEqual([{ name: 'long', start: 0, steps: 32 }]);
	expect(blocks(s, 1)).toEqual([
		{ name: null, start: 0, steps: 16 },
		{ name: 'short', start: 16, steps: 12 }
	]);
	s = addBlock(s, 1); // repeats the last one
	expect(s.tracks[1].order).toEqual([null, 'short', 'short']);
	expect(s.tracks[0].order).toEqual(['long']);
	expect(uses(s, 'short')).toBe(2);
	expect(check(s)).toBeUndefined();
	s = removeBlock(s, 1, 0); // the selected one, not the last
	expect(s.tracks[1].order).toEqual(['short', 'short']);
	expect(removeBlock(s, 0, 0).tracks[0].order).toEqual(['long']); // a track keeps one
});

test('T-UNIT-059 mute and solo silence the other tracks in a copy', () => {
	const song = twoTracks();
	const text = formatSong(song);
	const volumes = (muted: string[], solo: string[]) => audible(song, new Set(muted), new Set(solo)).tracks.map((t) => t.volume);
	expect(volumes(['a'], [])).toEqual([0, 0.5]);
	expect(volumes([], ['b'])).toEqual([0, 0.5]);
	expect(volumes(['b'], ['b'])).toEqual([0, 0]);
	expect(formatSong(song)).toBe(text);
	expect(audible(song, new Set(), new Set())).toBe(song);
});

describe('playing while editing', () => {
	/** A backend whose renders finish when the test says so. */
	const slow = () => {
		const started: string[] = [];
		const pending: (() => void)[] = [];
		let stops = 0;
		const backend: Backend = {
			play: (track, live) => {
				const { promise, resolve } = Promise.withResolvers<void>();
				pending.push(() => {
					if (live()) started.push(track.title);
					resolve();
				});
				return promise;
			},
			stop: () => void stops++
		};
		return { backend, started, finish: () => pending.splice(0).forEach((done) => done()), stops: () => stops };
	};
	const track = (title: string, id = 'editor') => ({ id, title, song: emptySong(title) });

	test('T-UNIT-060 a change replaces the sound without a stop, and after Stop nothing starts', async () => {
		const b = slow();
		const p = createPlayer(b.backend);
		let run = p.play(track('v1'));
		p.stop();
		b.finish();
		await run;
		expect(b.started).toEqual([]);

		run = p.play(track('v1'));
		b.finish();
		await run;
		const stops = b.stops();
		run = p.update(track('v2'));
		expect(p.get().playing).toBe(true);
		b.finish();
		await run;
		expect(b.stops()).toBe(stops);
		expect(b.started).toEqual(['v1', 'v2']);

		await p.update(track('other', 'list')); // not the song that plays
		run = p.update(track('v3'));
		p.stop();
		b.finish();
		await run;
		await p.update(track('v4'));
		b.finish();
		expect(b.started).toEqual(['v1', 'v2']);
		expect(p.get().playing).toBe(false);
	});
});

test('T-UNIT-075 a song being prepared says so, and the same button stops it', async () => {
	const renders: (() => void)[] = [];
	const p = createPlayer({
		play: () => {
			const { promise, resolve } = Promise.withResolvers<void>();
			renders.push(resolve);
			return promise;
		},
		stop: () => {}
	});
	const track = { id: 'card', title: 'T', song: emptySong('T') };
	const run = p.toggle(track);
	expect(p.get()).toMatchObject({ preparing: true, playing: false });
	await p.toggle(track); // pressed again while preparing
	expect(p.get()).toMatchObject({ preparing: false, playing: false });
	renders[0]();
	await run;
	expect(renders).toHaveLength(1);
	expect(p.get().playing).toBe(false);
	const again = p.toggle(track);
	renders[1]();
	await again;
	expect(p.get().playing).toBe(true);
	expect(p.get().preparing).toBeFalsy();
});

test('T-UNIT-061 the position stays inside the song or the looped region', () => {
	expect(positionAt(3, 2, undefined, 10)).toBe(5);
	expect(positionAt(30, 2, undefined, 10)).toBe(10);
	expect(positionAt(11, 2, [0, 10], 10)).toBe(3);
	expect(positionAt(7, 4, [4, 8], 10)).toBe(7);
	expect(resumeAt(3, undefined, 10)).toBe(3);
	expect(resumeAt(12, undefined, 10)).toBe(0); // the song got shorter
	expect(resumeAt(6, [4, 8], 10)).toBe(6);
	expect(resumeAt(2, [4, 8], 10)).toBe(4);
});

test('T-UNIT-062 a previewed note is heard with the sound of its track', () => {
	const one = previewSong(twoTracks(), 1, 36);
	const parsed = parseSong(formatSong(one));
	expect(parsed.ok).toBe(true);
	expect(one.instruments).toEqual([{ id: 'b', engine: 'bass', params: {} }]);
	expect(one.loop).toBe(false);
	expect(renderSong(one, 8000).left.some((x) => Math.abs(x) > 0.01)).toBe(true);
});
