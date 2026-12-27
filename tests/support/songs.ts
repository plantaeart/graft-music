// Song fixtures for the tests: every fixture goes through the real parser, so a fixture can never be invalid by accident.
import { expect } from 'bun:test';
import { parseSong, type Song } from '../../core/song.ts';

export type SongInput = Partial<Omit<Song, 'version'>> & Record<string, unknown>;

export const BASE: SongInput = {
	title: 'Test',
	bpm: 120,
	key: 'A',
	scale: 'minor',
	loop: false,
	instruments: [{ id: 'lead', engine: 'chip', params: { attack: 0.001, release: 0.05 } }],
	patterns: {
		a: { steps: 16, notes: [] },
		b: { steps: 8, notes: [[0, 1, 69]] }
	},
	tracks: [{ instrument: 'lead', order: ['a', 'b'] }]
};

/** A valid song: the base with `change` merged in one level deep. */
export function song(change: Record<string, unknown> = {}): Song {
	const merged = { version: 1, ...BASE, ...change };
	const parsed = parseSong(JSON.stringify(merged));
	expect(parsed.ok, parsed.ok ? '' : JSON.stringify(parsed.errors)).toBe(true);
	return (parsed as { ok: true; value: Song }).value;
}

/** The largest absolute sample of `x` between the times `from` and `to` (seconds). */
export function level(x: Float32Array, from: number, to: number, sampleRate = 44100): number {
	let peak = 0;
	for (let i = Math.round(from * sampleRate); i < Math.min(x.length, Math.round(to * sampleRate)); i++) {
		peak = Math.max(peak, Math.abs(x[i]));
	}
	return peak;
}
