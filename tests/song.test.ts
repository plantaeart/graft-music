import { describe, expect, test } from 'bun:test';
import { parseSong, parseSound } from '../core/song.ts';
import { BASE } from './support/songs.ts';

const text = (change: Record<string, unknown> = {}) => JSON.stringify({ version: 1, ...BASE, ...change });
const errorsOf = (raw: string) => {
	const parsed = parseSong(raw);
	expect(parsed.ok).toBe(false);
	return parsed.ok ? [] : parsed.errors;
};

describe('song files', () => {
	test('T-UNIT-013 a valid song keeps its values and gets the defaults', () => {
		const parsed = parseSong(
			text({
				patterns: { a: { notes: [[0, 2, 69]] } },
				tracks: [{ instrument: 'lead', order: ['a'] }],
				instruments: [{ id: 'lead', engine: 'chip', params: { release: 0.2 } }]
			})
		);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		const s = parsed.value;
		expect(s.bpm).toBe(120);
		expect(s.patterns.a.steps).toBe(16);
		expect(s.patterns.a.notes).toEqual([[0, 2, 69, 0.8]]);
		expect(s.tracks[0]).toEqual({ instrument: 'lead', volume: 0.8, pan: 0, echo: 0, reverb: 0, order: ['a'] });
		expect(s.instruments[0].params.release).toBe(0.2);
		expect(s.instruments[0].params.wave).toBe('square'); // the default of chip
	});

	test('T-UNIT-014 every broken file is refused at the right path', () => {
		const cases: [string, string, string][] = [
			['bad JSON', '{"version": 1,', '$'],
			['unknown key', text({ tempo: 120 }), 'tempo'],
			['wrong version', JSON.stringify({ ...BASE, version: 2 }), 'version'],
			['bad bpm', text({ bpm: 500 }), 'bpm'],
			['unknown key', text({ key: 'H' }), 'key'],
			['unknown scale', text({ scale: 'locrian' }), 'scale'],
			[
				'duplicate instrument id',
				text({ instruments: [{ id: 'lead', engine: 'chip' }, { id: 'lead', engine: 'sfx' }] }),
				'instruments[1].id'
			],
			['unknown engine', text({ instruments: [{ id: 'lead', engine: 'kazoo' }] }), 'instruments[0].engine'],
			['unknown instrument', text({ tracks: [{ instrument: 'bass', order: ['a'] }] }), 'tracks[0].instrument'],
			['unknown pattern', text({ tracks: [{ instrument: 'lead', order: ['a', 'z'] }] }), 'tracks[0].order[1]'],
			['note past the end', text({ patterns: { a: { steps: 4, notes: [[3, 3, 69]] } } }), 'patterns.a.notes[0]'],
			['bad pitch', text({ patterns: { a: { steps: 4, notes: [[0, 1, 200]] } } }), 'patterns.a.notes[0]'],
			['velocity not a number', text({ patterns: { a: { steps: 4, notes: [[0, 1, 69, 'loud']] } } }), 'patterns.a.notes[0]'],
			[
				'17 tracks',
				text({ tracks: Array.from({ length: 17 }, () => ({ instrument: 'lead', order: ['a'] })) }),
				'tracks'
			],
			['reverb out of range', text({ tracks: [{ instrument: 'lead', order: ['a'], reverb: 2 }] }), 'tracks[0].reverb'],
			['over 1 MiB', text({ title: 'x'.repeat(1024 * 1024) }), '$']
		];
		for (const [name, raw, path] of cases) {
			const paths = errorsOf(raw).map((e) => e.path);
			expect(paths, name).toContain(path);
		}
		expect(parseSong(text({ tracks: Array.from({ length: 16 }, () => ({ instrument: 'lead', order: ['a'] })) })).ok).toBe(true);
	});

	test('T-UNIT-015 a sound file is parsed and an unknown engine is refused', () => {
		const ok = parseSound(JSON.stringify({ version: 1, name: 'Coin', engine: 'sfx', params: { from: 900, to: 1600 } }));
		expect(ok.ok).toBe(true);
		if (ok.ok) expect(ok.value.params.seconds).toBe(0.2); // the default of sfx
		const bad = parseSound(JSON.stringify({ version: 1, name: 'Coin', engine: 'kazoo', params: {} }));
		expect(bad.ok).toBe(false);
		expect(bad.ok ? [] : bad.errors.map((e) => e.path)).toEqual(['engine']);
	});
});
