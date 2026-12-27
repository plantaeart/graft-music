import { describe, expect, test } from 'bun:test';
import { encodeWav, renderSong, songSeconds } from '../core/render.ts';
import { level, song } from './support/songs.ts';

const RATE = 44100;
const loud = (n: number) => Array.from({ length: n }, (_, i) => [i * 4, 1, 69]);

describe('render', () => {
	test('T-UNIT-007 a song lasts the sum of its patterns and a note starts on its step', () => {
		const s = song();
		expect(songSeconds(s)).toBe(3);
		const { left } = renderSong(s, RATE);
		expect(left.length).toBe(3 * RATE);
		expect(level(left, 0, 2)).toBe(0);
		expect(level(left, 2, 2.125)).toBeGreaterThan(0);
	});

	test('T-UNIT-008 pan places a track and volume 0 silences it', () => {
		const left = renderSong(song({ tracks: [{ instrument: 'lead', order: ['a', 'b'], pan: -1, echo: 0 }] }), RATE);
		expect(level(left.right, 0, 10)).toBe(0);
		expect(level(left.left, 0, 10)).toBeGreaterThan(0);
		const muted = renderSong(song({ tracks: [{ instrument: 'lead', order: ['a', 'b'], volume: 0 }] }), RATE);
		expect(level(muted.left, 0, 10)).toBe(0);
		expect(level(muted.right, 0, 10)).toBe(0);
	});

	test('T-UNIT-009 echo repeats a note 3 steps later, quieter each time', () => {
		const one = { patterns: { a: { steps: 16, notes: [[0, 1, 69]] } }, tracks: [{ instrument: 'lead', order: ['a'] }] };
		const dry = renderSong(song({ ...one, tracks: [{ ...one.tracks[0], echo: 0 }] }), RATE).left;
		const wet = renderSong(song({ ...one, tracks: [{ ...one.tracks[0], echo: 0.5 }] }), RATE).left;
		expect(level(dry, 0.375, 0.5)).toBe(0);
		const note = level(wet, 0, 0.125);
		const first = level(wet, 0.375, 0.5);
		const second = level(wet, 0.75, 0.875);
		expect(first).toBeGreaterThan(0);
		expect(first).toBeLessThan(note);
		expect(second).toBeLessThan(first);
	});

	test('T-UNIT-010 a loop wraps what rings past the end, otherwise it is appended', () => {
		const ringing = {
			instruments: [{ id: 'lead', engine: 'chip', params: { attack: 0.001, release: 0.3 } }],
			patterns: { a: { steps: 4, notes: [[3, 1, 69]] } },
			tracks: [{ instrument: 'lead', order: ['a'] }]
		};
		const looped = renderSong(song({ ...ringing, loop: true }), RATE).left;
		expect(looped.length).toBe(0.5 * RATE);
		expect(level(looped, 0, 0.1)).toBeGreaterThan(0);
		const once = renderSong(song({ ...ringing, loop: false }), RATE).left;
		expect(once.length).toBeGreaterThan(0.5 * RATE);
		expect(level(once, 0, 0.37)).toBe(0);
	});

	test('T-UNIT-011 a mix that is too loud is scaled to 0.98 and never clips', () => {
		const tracks = Array.from({ length: 8 }, () => ({ instrument: 'lead', volume: 1, order: ['a'] }));
		const { left, right } = renderSong(song({ patterns: { a: { steps: 16, notes: loud(4) } }, tracks }), RATE);
		const peak = Math.max(level(left, 0, 10), level(right, 0, 10));
		expect(peak).toBeCloseTo(0.98, 5);
		for (const x of left) expect(Math.abs(x)).toBeLessThanOrEqual(1);
	});

	test('T-UNIT-028 reverb adds a room after the note, and none without it', () => {
		const one = { patterns: { a: { steps: 16, notes: [[0, 1, 69]] } } };
		const track = { instrument: 'lead', order: ['a'], echo: 0 };
		const wet = renderSong(song({ ...one, tracks: [{ ...track, reverb: 0.5 }] }), RATE);
		const dry = renderSong(song({ ...one, tracks: [{ ...track, reverb: 0 }] }), RATE);
		const absent = renderSong(song({ ...one, tracks: [track] }), RATE);
		expect(Array.from(absent.left)).toEqual(Array.from(dry.left));
		expect(Array.from(absent.right)).toEqual(Array.from(dry.right));
		expect(level(dry.left, 0.2, 0.35)).toBe(0); // the note lasts one step and its release 0.05 s
		expect(level(wet.left, 0.2, 0.35)).toBeGreaterThan(0);
		expect(level(wet.right, 0.2, 0.35)).toBeGreaterThan(0);
		let difference = 0;
		for (let i = 0; i < wet.left.length; i++) difference += Math.abs(wet.left[i] - wet.right[i]);
		expect(difference).toBeGreaterThan(0);
		// a track on the left puts its reverb on the left only
		const leftOnly = renderSong(song({ ...one, tracks: [{ ...track, pan: -1, reverb: 0.5 }] }), RATE);
		expect([...leftOnly.left, ...leftOnly.right].every(Number.isFinite)).toBe(true);
		expect(level(leftOnly.left, 0.2, 0.35)).toBeGreaterThan(0);
		expect(level(leftOnly.right, 0.2, 0.35)).toBe(0);
	});

	test('T-UNIT-029 the reverb tail wraps with the loop and is kept without it', () => {
		const late = {
			patterns: { a: { steps: 16, notes: [[8, 2, 69]] } },
			tracks: [{ instrument: 'lead', order: ['a'], echo: 0, reverb: 0.5 }]
		};
		const looped = renderSong(song({ ...late, loop: true }), RATE).left;
		const once = renderSong(song({ ...late, loop: false }), RATE).left;
		expect(looped.length).toBe(2 * RATE);
		expect(once.length).toBeGreaterThan(2 * RATE);
		expect(level(once, 0, 0.9)).toBe(0);
		expect(level(looped, 0, 0.9)).toBeGreaterThan(0);
		// a loop shorter than the tail: the tail comes round as often as it takes
		const short = { patterns: { a: { steps: 4, notes: [[0, 1, 69]] } }, tracks: late.tracks };
		const shortLoop = renderSong(song({ ...short, loop: true }), RATE).left;
		const shortOnce = renderSong(song({ ...short, loop: false }), RATE).left;
		expect(shortLoop.length).toBe(0.5 * RATE);
		expect(shortOnce.length).toBeGreaterThan(2 * shortLoop.length);
		for (let i = 0; i < shortLoop.length; i += 97) {
			let folded = 0;
			for (let at = i; at < shortOnce.length; at += shortLoop.length) folded += shortOnce[at];
			expect(Math.abs(shortLoop[i] - folded), `sample ${i}`).toBeLessThan(1e-4);
		}
	});

	test('T-UNIT-012 two renders are identical and the WAV header is 16-bit stereo', () => {
		const s = song({ patterns: { a: { steps: 16, notes: loud(4) } }, tracks: [{ instrument: 'lead', order: ['a', 'a'], echo: 0.4 }] });
		const a = encodeWav(renderSong(s, RATE));
		const b = encodeWav(renderSong(s, RATE));
		expect(Array.from(a)).toEqual(Array.from(b));
		const view = new DataView(a.buffer);
		const text = (at: number) => String.fromCharCode(...a.slice(at, at + 4));
		expect(text(0)).toBe('RIFF');
		expect(text(8)).toBe('WAVE');
		expect(view.getUint16(20, true)).toBe(1); // PCM
		expect(view.getUint16(22, true)).toBe(2); // channels
		expect(view.getUint32(24, true)).toBe(RATE);
		expect(view.getUint16(34, true)).toBe(16); // bits
		expect(a.length).toBe(44 + renderSong(s, RATE).left.length * 4);
	});
});
