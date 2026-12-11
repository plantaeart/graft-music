/** `.strudel` is not a known type for AFE (it would not show in Outputs), so tracks are plain text files. */
export const TRACK_SUFFIX = '.strudel.txt';

export type OutputLike = { path: string; name: string; mtime: number };
export type TrackFile = { path: string; name: string; title: string; mtime: number };

export function listTracks(files: OutputLike[]): TrackFile[] {
	return files
		.filter((f) => f.name.endsWith(TRACK_SUFFIX))
		.map((f) => ({
			path: f.path,
			name: f.name,
			mtime: f.mtime,
			title: (f.name.split('/').pop() ?? f.name).slice(0, -TRACK_SUFFIX.length).replace(/[-_]+/g, ' ')
		}))
		.sort((a, b) => b.mtime - a.mtime);
}

export const remixPrompt = (t: { title: string; path: string; code: string }): string =>
	`Remix my track "${t.title}" (${t.path}). Keep its character, change something interesting, and show the result in a player.\n\nCurrent code:\n\n${t.code}`;
