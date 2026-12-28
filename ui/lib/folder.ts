// Where songs and the SoundFont are: the folders the user granted to the module, and the chats' own folders.
import type { AfeContext, FileRoot } from '$afe';
import { formatSong, parseSong, type Song } from '../../core/song.ts';

export const SONG_SUFFIX = '.song.json';
export const SOUNDFONT = 'soundfont/MuseScore_General.sf3';
const DEPTH = 2; // the folder, its subfolders and theirs: songs/level1/x.song.json

/** A song file: in a granted folder (`root`), or made in a chat (`url`). */
export type SongFile = { path: string; title: string; mtime: number; root?: string; writable?: boolean; url?: string };

const titleOf = (path: string): string => (path.split('/').pop() ?? path).slice(0, -SONG_SUFFIX.length).replace(/[-_]+/g, ' ');

/** A title as a file name: accented letters keep their letter. */
export const fileName = (title: string): string =>
	title
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'song';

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

/** The songs under the titles written in them; a broken file keeps the one from its name. */
export const titled = (afe: AfeContext, files: SongFile[], fetcher: typeof fetch = fetch): Promise<SongFile[]> =>
	Promise.all(
		files.map(async (f) => ({
			...f,
			title: await readSong(afe, f, fetcher).then(
				(song) => song.title,
				() => f.title
			)
		}))
	);

/**
 * Writes the song back to `file`, else to a new `songs/<title>.song.json` of the music folder (the private folder
 * while there is none). A song kept in the private folder moves to the music folder once the user chose one.
 */
export async function saveToFolder(afe: AfeContext, file: SongFile | undefined, song: Song): Promise<SongFile> {
	const music = musicFolder(await afe.files.roots())?.id;
	const kept = file?.root && file.writable !== false && !(file.root === 'own' && music) ? file : undefined;
	const root = kept?.root ?? music ?? 'own';
	let path = kept?.path ?? '';
	for (let n = 1; !path; n++) {
		const free = `songs/${fileName(song.title)}${n > 1 ? `-${n}` : ''}${SONG_SUFFIX}`;
		const taken = await afe.files.read(root, free).then(
			() => true,
			() => false
		);
		if (!taken) path = free;
	}
	await afe.files.write(root, path, formatSong(song));
	if (!kept && file?.root === 'own') await afe.files.remove('own', file.path);
	return { root, writable: true, path, title: song.title, mtime: Date.now() };
}

/** The folder the user granted for their music: where songs are saved and the SoundFont goes. */
export const musicFolder = (roots: FileRoot[]): FileRoot | undefined => roots.find((r) => r.mode === 'read-write' && r.id !== 'own' && r.id !== 'chat');

/** Whether a folder the module reaches holds the SoundFont, without reading its 40 MB. */
export async function hasSoundfont(afe: AfeContext): Promise<boolean> {
	const [dir, name] = SOUNDFONT.split('/');
	for (const root of await afe.files.roots()) {
		const entries = await afe.files.list(root.id, dir).catch(() => []); // a folder without `soundfont/`
		if (entries.some((e) => e.name === name)) return true;
	}
	return false;
}

/**
 * Asks the assistant to download the SoundFont into the music folder, asking for that folder first when there is
 * none. The user reads and sends the message; false when they give no folder or do not send it.
 */
export async function askForSoundfont(afe: AfeContext, words: { text: (folder: string) => string; note: (folder: string) => string }): Promise<boolean> {
	let folder = musicFolder(await afe.files.roots())?.path;
	if (!folder) {
		await afe.files.request();
		folder = musicFolder(await afe.files.roots())?.path;
		if (!folder) return false;
	}
	return (await afe.confirmSend(words.text(folder), { note: words.note(folder) })).sent;
}

/** The SoundFont from the first folder that has one. */
export async function soundfont(afe: AfeContext, fetcher: typeof fetch = fetch): Promise<ArrayBuffer | undefined> {
	for (const root of await afe.files.roots()) {
		const response = await fetcher(afe.files.url(root.id, SOUNDFONT));
		if (response.ok) return response.arrayBuffer();
	}
	return undefined;
}
