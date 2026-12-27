import { describe, expect, test } from 'bun:test';
import { review } from '../.agents/skills/afe-compose/scripts/review.ts';
import { notes } from '../.agents/skills/afe-compose/scripts/score.ts';
import { parseSong, type Note } from '../core/song.ts';

type Part = Record<string, { steps: number; notes: Note[] }[]>;

/** A song with one chip instrument per part, each playing its patterns one after the other. */
function song(parts: Part, { engines = {} as Record<string, string | { engine: string; params: object }>, loop = false } = {}) {
	const patterns: Record<string, unknown> = {};
	const tracks = Object.entries(parts).map(([instrument, list], t) => ({
		instrument,
		order: list.map((pattern, i) => {
			patterns[`p${t}n${i}`] = pattern;
			return `p${t}n${i}`;
		})
	}));
	const instruments = Object.keys(parts).map((id) => {
		const made = engines[id] ?? 'chip';
		return typeof made === 'string' ? { id, engine: made } : { id, ...made };
	});
	const text = JSON.stringify({ version: 1, title: 'T', bpm: 120, key: 'C', scale: 'major', loop, instruments, patterns, tracks });
	const parsed = parseSong(text);
	if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
	return parsed.value;
}
const bar = (text: string, steps = 16) => ({ steps, notes: notes(text, { steps }) });
const findings = (parts: Part, options?: Parameters<typeof song>[1]) => review(song(parts, options), { lead: ['lead'] });
const triad = bar('(C4+E4+G4):16');

describe('song review', () => {
	test('T-UNIT-037 reports clashes, hanging lead notes and low mud with their bar, and nothing in a clean song', () => {
		expect(findings({ lead: [bar('E5:4 _:4 G5:4 _:4')], pad: [triad], bass: [bar('C2:8 G2:8')] })).toEqual([]);

		const clash = findings({ pad: [triad, triad], other: [bar('_:16'), bar('F5:4 _:12')] });
		expect(clash).toEqual([expect.stringMatching(/bar 2: .*F5.*E4/)]);
		expect(findings({ pad: [triad], other: [bar('_:1 F5:1 _:14')] })).toEqual([]); // a passing note
		expect(findings({ pad: [bar('(C4+E4+G4):12', 12), bar('(C4+E4+G4):12', 12)], other: [bar('_:12', 12), bar('F5:12', 12)] })[0]).toMatch(/bar 2/);

		const hanging = findings({ lead: [bar('D5:8 G5:4 _:4')], pad: [triad] });
		expect(hanging).toEqual([expect.stringMatching(/bar 1: .*D5/)]);
		expect(findings({ lead: [bar('D5:8 E5:4 _:4')], pad: [triad] })).toEqual([]); // it resolves by step

		expect(findings({ bass: [bar('C2:16')], pad: [bar('E2:16')] })).toEqual([expect.stringMatching(/bar 1: .*C2.*E2/)]);
	});

	test('T-UNIT-038 reports a lead without rest, too wide, or that never repeats itself', () => {
		const busy = bar('C5:4 E5:4 G5:4 E5:4');
		expect(findings({ lead: [busy, busy, busy, busy, busy] })).toEqual([expect.stringMatching(/rest/)]);
		expect(findings({ lead: [bar('C4:4 _:4 A5:4 _:4')] })).toEqual([expect.stringMatching(/semitones/)]);
		const different = [bar('C5:4 _:12'), bar('_:4 E5:8 _:4'), bar('G5:2 E5:2 _:12'), bar('C5:12 _:4')];
		expect(findings({ lead: different })).toEqual([expect.stringMatching(/rhythm/)]);
	});

	test('T-UNIT-051 reports a recorded sound out of its range or a solo wind playing chords', () => {
		const low = { x: [bar('(F3+A3):16')] };
		const flute = findings(low, { engines: { x: { engine: 'rec-woodwind', params: { preset: 'flute' } } } });
		expect(flute).toEqual(expect.arrayContaining([expect.stringMatching(/bar 1: .*F3.*range/), expect.stringMatching(/bar 1: .*one note/)]));
		expect(findings(low, { engines: { x: 'rec-piano' } })).toEqual([]);
	});

	test('T-UNIT-052 reports drums no drummer could play or that never change', () => {
		const kit = { engines: { d: 'rec-kit' } };
		const hit = (...pitches: number[]): Note[] => pitches.map((p, i) => [0, 1, p, 0.9 - i * 0.2]);
		expect(findings({ d: [{ steps: 16, notes: hit(38, 49, 51) }] }, kit)).toEqual([expect.stringMatching(/bar 1: .*hands/)]);
		expect(findings({ d: [{ steps: 16, notes: hit(42, 46) }] }, kit)).toEqual([expect.stringMatching(/bar 1: .*hat/)]);
		const beat = { steps: 16, notes: hit(36) };
		expect(findings({ d: Array(5).fill(beat) }, kit)).toEqual([expect.stringMatching(/same bar/)]);
		expect(findings({ d: Array(4).fill(beat) }, kit)).toEqual([]);
	});

	test('T-UNIT-053 reports one loudness throughout and an arrangement that never changes', () => {
		const flat = { steps: 16, notes: Array.from({ length: 8 }, (_, i): Note => [i * 2, 1, 60, 0.8]) };
		expect(findings({ x: [flat] }, { engines: { x: 'rec-piano' } })).toEqual([expect.stringMatching(/x.*loudness/)]);
		expect(findings({ x: [flat] }, { engines: { x: 'pad' } })).toEqual([]);
		const four = bar('C4:8 _:8 C4:8 _:8 C4:8 _:8 C4:8 _:8', 64);
		const long = Array(4).fill(four);
		const rests = [...long.slice(1), bar('C4:8 _:8 C4:8 _:8 C4:8 _:8 _:16', 64)];
		const [a, b] = [findings({ x: long, y: long, z: long }, { loop: true }), findings({ x: long, y: long, z: rests }, { loop: true })];
		expect(a).toEqual([expect.stringMatching(/every bar/)]);
		expect(b).toEqual([]);
	});

	test('T-UNIT-054 reports an ending away from home and chords that cover the melody', () => {
		const parts = { lead: [bar('E5:4 _:12'), bar('D5:4 _:12')], pad: [bar('(C4+E4+G4):16'), bar('(G3+B3+D4):16')] };
		expect(findings(parts)).toEqual([expect.stringMatching(/ends on D5/)]);
		expect(findings(parts, { loop: true })).toEqual([]);
		const covered = findings({ lead: [bar('C4:16')], pad: [bar('(C4+E4+G4):16')] }, { engines: { pad: 'pad' } });
		expect(covered).toEqual([expect.stringMatching(/pad.*above the melody/)]);
	});
});
