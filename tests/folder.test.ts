import { describe, expect, test } from 'bun:test';
import { formatSong } from '../core/song.ts';
import { emptySong } from '../ui/lib/edit.ts';
import { findSong, listSongs, readSong, soundfont } from '../ui/lib/folder.ts';

const SONG = formatSong(emptySong('Mine'));
const entry = (name: string, kind = 'file') => ({ name, kind, size: 1, mtime: 5 });

const afe = {
	files: {
		roots: async () => [{ id: 'own', label: 'own', mode: 'read-write' }, { id: 'g1', label: 'Music', mode: 'read-write' }],
		list: async (root: string, path: string) =>
			root !== 'g1' ? [] : path === '' ? [entry('songs', 'folder'), entry('root.song.json'), entry('notes.txt')] : path === 'songs' ? [entry('a.song.json')] : [],
		read: async () => SONG,
		url: (root: string, path: string) => `/${root}/${path}`
	},
	outputs: async (chatId?: string) => [{ path: `/c/${chatId ?? 'x'}/chat.song.json`, name: 'songs/chat.song.json', kind: 'text', size: 1, mtime: 9 }],
	chatId: () => 'c1',
	fileUrl: (path: string) => `/file${path}`
};

describe('music folders', () => {
	test('T-UNIT-050 songs and the SoundFont are found in granted folders and chats', async () => {
		const fetcher = (async (url: string) => new Response(url === '/g1/soundfont/MuseScore_General.sf3' ? 'font' : url === '/file/c/x/chat.song.json' ? SONG : '', { status: url.startsWith('/own') ? 404 : 200 })) as typeof fetch;
		const all = await listSongs(afe as never);
		expect(all.map((f) => f.path)).toEqual(['songs/chat.song.json', 'root.song.json', 'songs/a.song.json']);
		expect((await listSongs(afe as never, 'c1')).map((f) => f.path)).toEqual(['songs/chat.song.json']);
		expect((await readSong(afe as never, all[0], fetcher)).title).toBe('Mine');
		expect((await readSong(afe as never, all[2], fetcher)).title).toBe('Mine');
		expect((await findSong(afe as never, 'songs/a.song.json'))?.root).toBe('g1');
		expect(await findSong(afe as never, 'nope.song.json')).toBeUndefined();
		expect(new TextDecoder().decode((await soundfont(afe as never, fetcher))!)).toBe('font');
	});
});
