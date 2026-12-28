import { describe, expect, test } from 'bun:test';
import { renderSong } from '../core/render.ts';
import { formatSong, type Song } from '../core/song.ts';
import { addPattern, audible, check, duplicateBlock, emptySong, gridRange, noteCount, numbered, patternsFull, repeatEnd, setSteps, start, change, trackKey, tooMany } from '../ui/lib/edit.ts';
import { fileName, saveToFolder, titled } from '../ui/lib/folder.ts';
import { createRenderer, needsSoundfont, type RenderPort } from '../ui/lib/renderer.ts';
import { unsaved } from '../ui/lib/session.ts';
import type { RenderRequest } from '../ui/workers/render.ts';

/** A synth track and a recorded one, both with a note. */
const mixed = (recordedVolume = 0.8): Song => ({
	...emptySong('Mine'),
	instruments: [
		{ id: 'a', engine: 'piano', params: {} },
		{ id: 'b', engine: 'rec-piano', params: {} }
	],
	patterns: { p1: { steps: 16, notes: [[0, 4, 60, 0.8]] } },
	tracks: [
		{ instrument: 'a', volume: 0.8, pan: 0, echo: 0, reverb: 0, order: ['p1'] },
		{ instrument: 'b', volume: recordedVolume, pan: 0, echo: 0, reverb: 0, order: ['p1'] }
	]
});

test('T-UNIT-064 a muted or empty recorded track needs no SoundFont', () => {
	expect(needsSoundfont(mixed())).toBe(true);
	expect(needsSoundfont(mixed(0))).toBe(false);
	const empty = mixed();
	empty.tracks[1].order = [null];
	expect(needsSoundfont(empty)).toBe(false);
	expect(renderSong(mixed(0), 8000).left.some((x) => Math.abs(x) > 0.01)).toBe(true);
});

test('T-UNIT-065 the grid covers every note of the pattern, two octaves at least', () => {
	expect(gridRange([], [21, 108])).toEqual({ lo: 48, hi: 72 });
	expect(gridRange([60, 62, 64])).toEqual({ lo: 48, hi: 72 });
	expect(gridRange([36, 60, 62, 64, 85])).toEqual({ lo: 36, hi: 96 });
	expect(gridRange([0, 127])).toEqual({ lo: 0, hi: 128 });
});

test('T-UNIT-066 a shorter pattern cuts notes at its end and says how many it lost', () => {
	const song = emptySong('Mine');
	song.patterns.p1 = { steps: 32, notes: [[0, 4, 60, 0.8], [12, 8, 62, 0.8], [20, 2, 64, 0.8]] };
	const cut = setSteps(song, 'p1', 16);
	expect(cut.removed).toBe(1);
	expect(cut.song.patterns.p1).toEqual({ steps: 16, notes: [[0, 4, 60, 0.8], [12, 4, 62, 0.8]] });
	expect(check(cut.song)).toBeUndefined();
	expect(noteCount(song, 0)).toBe(3);
});

test('T-UNIT-067 a new pattern keeps the length asked and makes room by dropping unused ones', () => {
	let song = emptySong('Mine');
	expect(addPattern(song, undefined, 32).song.patterns.p2.steps).toBe(32);
	for (let i = 2; i <= 32; i++) song = addPattern(song).song;
	expect(patternsFull(song)).toBe(false); // only p1 is used
	const made = addPattern(song);
	expect(Object.keys(made.song.patterns).sort()).toEqual(['p1', made.name].sort());
	expect(check(made.song)).toBeUndefined();
	song.tracks[0].order = Object.keys(song.patterns);
	expect(patternsFull(song)).toBe(true);
	expect(tooMany(addPattern(song).song)).toBe('patterns');
});

test('T-UNIT-068 a block is copied after itself and the end repeats on every track', () => {
	const song = mixed();
	song.patterns.p2 = { steps: 16, notes: [] };
	song.tracks[0].order = ['p1', 'p2'];
	expect(duplicateBlock(song, 0, 0).tracks[0].order).toEqual(['p1', 'p1', 'p2']);
	expect(repeatEnd(song).tracks.map((t) => t.order)).toEqual([['p1', 'p2', 'p2'], ['p1', 'p1']]);
});

test('T-UNIT-069 tracks of the same name are numbered', () => {
	expect(numbered(['Chip', 'Piano', 'Chip'])).toEqual(['Chip 1', 'Piano', 'Chip 2']);
});

test('T-UNIT-070 tracks that share an instrument are muted apart', () => {
	const song = mixed();
	song.tracks[1].instrument = 'a';
	expect([trackKey(song, 0), trackKey(song, 1)]).toEqual(['a', 'a#1']);
	expect(audible(song, new Set([trackKey(song, 1)]), new Set()).tracks.map((t) => t.volume)).toEqual([0.8, 0]);
});

/** A file system of the granted folders: `root/path` to text. */
const folders = (files: Record<string, string>, granted: boolean) =>
	({
		files: {
			roots: async () => [{ id: 'own', label: 'own', mode: 'read-write' }, ...(granted ? [{ id: 'g1', label: 'Music', mode: 'read-write', path: '/m' }] : [])],
			read: async (root: string, path: string) => {
				const text = files[`${root}/${path}`];
				if (text === undefined) throw new Error('404');
				return text;
			},
			write: async (root: string, path: string, text: string) => void (files[`${root}/${path}`] = text),
			remove: async (root: string, path: string) => void delete files[`${root}/${path}`]
		}
	}) as never;

test('T-UNIT-071 a song is listed by its title and its file keeps accented letters', async () => {
	expect(fileName('Été à Paris!')).toBe('ete-a-paris');
	const files = { 'g1/songs/my-song.song.json': formatSong(emptySong('Été à Paris')), 'g1/songs/broken.song.json': '{' };
	const list = [
		{ root: 'g1', path: 'songs/my-song.song.json', title: 'my song', mtime: 1 },
		{ root: 'g1', path: 'songs/broken.song.json', title: 'broken', mtime: 1 }
	];
	expect((await titled(folders(files, true), list)).map((f) => f.title)).toEqual(['Été à Paris', 'broken']);
});

test('T-UNIT-072 a song kept in the private folder moves to the music folder once there is one', async () => {
	const files: Record<string, string> = { 'g1/songs/mine.song.json': 'taken' };
	const first = await saveToFolder(folders(files, false), undefined, emptySong('Mine'));
	expect([first.root, first.path]).toEqual(['own', 'songs/mine.song.json']);
	const moved = await saveToFolder(folders(files, true), first, emptySong('Mine'));
	expect([moved.root, moved.path]).toEqual(['g1', 'songs/mine-2.song.json']);
	expect(Object.keys(files).sort()).toEqual(['g1/songs/mine-2.song.json', 'g1/songs/mine.song.json']);
	const again = await saveToFolder(folders(files, true), moved, emptySong('Renamed'));
	expect(again.path).toBe('songs/mine-2.song.json');
});

test('T-UNIT-073 only a song the user changed, or one not written back, is unsaved', () => {
	const song = emptySong('Mine');
	const fresh = { history: start(song), saved: '' };
	expect(unsaved(fresh)).toBe(false);
	expect(unsaved({ ...fresh, history: change(fresh.history, { ...song, bpm: 90 }) })).toBe(true);
	const file = { root: 'g1', path: 'a.song.json', title: 'Mine', mtime: 1 };
	expect(unsaved({ history: start(song), saved: formatSong(song), file })).toBe(false);
	expect(unsaved({})).toBe(false);
});

describe('rendering off the page', () => {
	test('T-UNIT-074 a cancelled render stops its worker and the next one gets the SoundFont again', async () => {
		const made: { requests: RenderRequest[]; terminated: boolean; port: RenderPort }[] = [];
		let posted = Promise.withResolvers<void>();
		const renderer = createRenderer(() => {
			const worker = { requests: [] as RenderRequest[], terminated: false } as (typeof made)[number];
			worker.port = {
				onmessage: null,
				onerror: null,
				postMessage: (request) => {
					worker.requests.push(request);
					posted.resolve();
				},
				terminate: () => (worker.terminated = true)
			};
			made.push(worker);
			return worker.port;
		});
		const soundfont = async () => new ArrayBuffer(1);
		const reply = (i: number) => {
			const { id } = made[i].requests.at(-1)!;
			made[i].port.onmessage!({ data: { id, left: new Float32Array(1), right: new Float32Array(1), sampleRate: 8000 } } as never);
		};

		const first = renderer.render({ song: mixed(), soundfont });
		await posted.promise;
		renderer.cancel();
		await expect(first).rejects.toThrow('cancelled');
		expect(made[0].terminated).toBe(true);

		posted = Promise.withResolvers<void>();
		const second = renderer.render({ song: mixed(), soundfont });
		await posted.promise;
		expect(made[1].requests[0].soundfont).toBeDefined();
		reply(1);
		expect((await second).sampleRate).toBe(8000);
		renderer.cancel(); // idle: the worker keeps the SoundFont
		expect(made[1].terminated).toBe(false);

		// cancelled while the SoundFont is still being read
		const fresh = createRenderer(() => made[0].port);
		const early = fresh.render({ song: mixed(), soundfont });
		fresh.cancel();
		await expect(early).rejects.toThrow('cancelled');

		await expect(createRenderer(() => made[0].port).render({ song: mixed(), soundfont: async () => undefined })).rejects.toThrow('no-soundfont');
	});
});
