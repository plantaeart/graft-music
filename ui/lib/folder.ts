// Where songs and the SoundFont are: the folders the user granted to the module, and the chats' own folders.
import type { AfeContext } from '$afe';
import { formatSong, parseSong, type Song } from '../../core/song.ts';

export const SONG_SUFFIX = '.song.json';
export const SOUNDFONT = 'soundfont/MuseScore_General.sf3';
const DEPTH = 2; // the folder, its subfolders and theirs: songs/level1/x.song.json

/** A song file: in a granted folder (`root`), or made in a chat (`url`). */
export type SongFile = { path: string; title: string; mtime: number; root?: string; writable?: boolean; url?: string };

const titleOf = (path: string): string => (path.split('/').pop() ?? path).slice(0, -SONG_SUFFIX.length).replace(/[-_]+/g, ' ');

async function walk(afe: AfeContext, root: string, path: string, depth: number): Promise<{ path: string; mtime: number }[]> {
	const found: { path: string; mtime: number }[] = [];
	for (const entry of await afe.files.list(root, path)) {
		const at = path ? `${path}/${entry.name}` : entry.name;
		if (entry.kind === 'folder') {
			if (depth > 0) found.push(...(await walk(afe, root, at, depth - 1)));
		} else if (entry.name.endsWith(SONG_SUFFIX)) found.push({ path: at, mtime: entry.mtime });
	}
	return found;
}

/** The songs of the chats and of the granted folders, newest first; with `chatId`, only that chat's. */
export async function listSongs(afe: AfeContext, chatId?: string): Promise<SongFile[]> {
	const files: SongFile[] = (await afe.outputs(chatId))
		.filter((f) => f.name.endsWith(SONG_SUFFIX))
		.map((f) => ({ path: f.name, title: titleOf(f.name), mtime: f.mtime, url: afe.fileUrl(f.path) }));
	if (!chatId) {
		for (const root of await afe.files.roots()) {
			if (root.id === 'chat') continue;
			for (const f of await walk(afe, root.id, '', DEPTH)) files.push({ ...f, title: titleOf(f.path), root: root.id, writable: root.mode === 'read-write' });
		}
	}
	return files.sort((a, b) => b.mtime - a.mtime || a.path.localeCompare(b.path));
}

/** The song an `afe:player` block names: in a granted folder first, else in the open chat, else in any chat. */
export async function findSong(afe: AfeContext, path: string): Promise<SongFile | undefined> {
	if (!path.endsWith(SONG_SUFFIX)) return undefined;
	const all = await listSongs(afe);
	const chat = afe.chatId() ? await listSongs(afe, afe.chatId()) : [];
	const same = (f: SongFile) => f.path === path || f.path.endsWith(`/${path}`);
	return all.find((f) => f.root && same(f)) ?? chat.find(same) ?? all.find(same);
}

export async function readSong(afe: AfeContext, file: SongFile, fetcher: typeof fetch = fetch): Promise<Song> {
	let text: string;
	if (file.url) {
		const response = await fetcher(file.url);
		if (!response.ok) throw new Error(`${file.path}: HTTP ${response.status}`);
		text = await response.text();
	} else text = await afe.files.read(file.root!, file.path);
	const parsed = parseSong(text);
	if (!parsed.ok) throw new Error(parsed.errors.map((e) => `${e.path}: ${e.message}`).join('; '));
	return parsed.value;
}

export const saveSong = (afe: AfeContext, root: string, path: string, song: Song): Promise<void> => afe.files.write(root, path, formatSong(song));

/** The SoundFont from the first folder that has one. */
export async function soundfont(afe: AfeContext, fetcher: typeof fetch = fetch): Promise<ArrayBuffer | undefined> {
	for (const root of await afe.files.roots()) {
		const response = await fetcher(afe.files.url(root.id, SOUNDFONT));
		if (response.ok) return response.arrayBuffer();
	}
	return undefined;
}
