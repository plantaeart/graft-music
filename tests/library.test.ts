import { expect, test } from 'bun:test';
import { listTracks, remixPrompt, TRACK_SUFFIX } from '../ui/lib/library.ts';

const f = (name: string, mtime: number, kind = 'text') => ({ path: `/c/${name}`, name, kind, size: 1, mtime });

test('keeps only strudel track files, newest first, with a readable title', () => {
	const tracks = listTracks([
		f(`old${TRACK_SUFFIX}`, 1),
		f('notes.txt', 5),
		f(`chat2/night-drive${TRACK_SUFFIX}`, 9),
		f(`cover${TRACK_SUFFIX}.png`, 7, 'image'),
		f(`mid${TRACK_SUFFIX}`, 3)
	]);
	expect(tracks.map((t) => t.title)).toEqual(['night drive', 'mid', 'old']);
	expect(tracks[0].path).toBe(`/c/chat2/night-drive${TRACK_SUFFIX}`);
});

test('returns nothing when there are no tracks', () => {
	expect(listTracks([])).toEqual([]);
});

test('remix prompt carries title, path and full code so a new chat can act on it', () => {
	const p = remixPrompt({ title: 'Night Drive', path: 'a/b.strudel.txt', code: 's("bd*4")' });
	expect(p).toContain('Night Drive');
	expect(p).toContain('a/b.strudel.txt');
	expect(p).toContain('s("bd*4")');
});
