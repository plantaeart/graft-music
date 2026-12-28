import { describe, expect, test } from 'bun:test';
import { formatSong, parseSong, type Song } from '../core/song.ts';
import { addBlock, addPattern, addTrack, emptySong, patternFor, removeTrack, setCell, setEngine, start, change, redo, toggleNote, undo, check } from '../ui/lib/edit.ts';

const valid = (s: Song): Song => {
	const parsed = parseSong(formatSong(s));
	expect(parsed.ok ? '' : JSON.stringify(parsed.errors)).toBe('');
	return s;
};

describe('editing a song', () => {
	test('T-UNIT-047 notes, blocks, patterns and tracks change and the song stays valid', () => {
		let s = valid(emptySong('Mine'));
		const [name] = Object.keys(s.patterns);
		s = valid(toggleNote(s, name, 2, 64, 4));
		expect(s.patterns[name].notes).toContainEqual([2, 4, 64, 0.8]);
		s = valid(toggleNote(s, name, 3, 64, 1)); // a click on a held note removes it
		expect(s.patterns[name].notes.filter((n) => n[2] === 64)).toEqual([]);
		s = valid(toggleNote(s, name, 14, 60, 8)); // clipped to the pattern
		expect(s.patterns[name].notes).toContainEqual([14, 2, 60, 0.8]);

		s = valid(addBlock(addBlock(s, 0), 0));
		expect(s.tracks[0].order).toEqual([name, name, name]);
		const added = addPattern(s, name);
		expect(added.song.patterns[added.name].notes).toEqual(s.patterns[name].notes);
		s = valid(setCell(added.song, 0, 2, added.name));
		expect(s.tracks[0].order[2]).toBe(added.name);

		// a cell without a pattern gets one when a note is put in it
		s = valid(setCell(s, 0, 1, null));
		const made = patternFor(s, 0, 1);
		expect(made.song.tracks[0].order[1]).toBe(made.name);
		s = valid(made.song);

		s = valid(addTrack(s, 'rec-piano'));
		expect(s.tracks).toHaveLength(2);
		expect(s.tracks[1].order).toEqual([null]);
		// a kit only keeps the notes that are its pieces, and only on its own track
		s = valid(setCell(s, 1, 0, name));
		s = valid(setEngine(s, 1, 'drumkit'));
		expect(s.patterns[s.tracks[1].order[0]!].notes).toEqual([]);
		expect(s.patterns[name].notes).toContainEqual([14, 2, 60, 0.8]);
		s = valid(removeTrack(s, 1));
		expect(s.tracks).toHaveLength(1);
		expect(s.instruments).toHaveLength(1);
	});

	test('T-UNIT-048 undo and redo, one step per gesture, and an invalid change is refused', () => {
		let h = start(emptySong('Mine'));
		h = change(h, { ...h.now, bpm: 100 }, 'bpm');
		h = change(h, { ...h.now, bpm: 101 }, 'bpm');
		h = change(h, { ...h.now, title: 'Other' });
		h = undo(h);
		expect([h.now.bpm, h.now.title]).toEqual([101, 'Mine']);
		h = undo(h);
		expect(h.now.bpm).toBe(120);
		h = redo(h);
		expect(h.now.bpm).toBe(101);
		expect(check({ ...h.now, bpm: 9000 })).toContain('bpm');
		expect(check(h.now)).toBeUndefined();
	});
});
