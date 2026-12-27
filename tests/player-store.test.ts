import { expect, test } from 'bun:test';
import { emptySong } from '../ui/lib/edit.ts';
import { createPlayer, type Backend } from '../ui/lib/player-store.ts';

const fake = (failOn?: string) => {
	const calls: string[] = [];
	const backend: Backend = {
		play: async ({ title }) => {
			calls.push(`play:${title}`);
			if (title === failOn) throw new Error('boom');
		},
		stop: () => void calls.push('stop')
	};
	return { backend, calls };
};
const A = { id: 'a', title: 'A', song: emptySong('A') };
const B = { id: 'b', title: 'B', song: emptySong('B') };

test('T-UNIT-049 starts idle, then plays a track', async () => {
	const { backend } = fake();
	const p = createPlayer(backend);
	expect(p.get().playing).toBe(false);
	await p.play(A);
	expect(p.get()).toMatchObject({ id: 'a', title: 'A', playing: true });
});

test('playing a second track replaces the first (one at a time)', async () => {
	const { backend, calls } = fake();
	const p = createPlayer(backend);
	await p.play(A);
	await p.play(B);
	expect(p.get().id).toBe('b');
	expect(calls.filter((c) => c.startsWith('play'))).toEqual(['play:A', 'play:B']);
});

test('stop silences and keeps the track selected but not playing', async () => {
	const { backend, calls } = fake();
	const p = createPlayer(backend);
	await p.play(A);
	p.stop();
	expect(calls.at(-1)).toBe('stop');
	expect(p.get()).toMatchObject({ id: 'a', playing: false });
});

test('toggle stops the current track and starts another', async () => {
	const { backend } = fake();
	const p = createPlayer(backend);
	await p.toggle(A);
	expect(p.get().playing).toBe(true);
	await p.toggle(A);
	expect(p.get().playing).toBe(false);
	await p.toggle(B);
	expect(p.get()).toMatchObject({ id: 'b', playing: true });
});

test('a failing track reports the error and is not marked playing', async () => {
	const { backend } = fake('A');
	const p = createPlayer(backend);
	await p.play(A);
	expect(p.get()).toMatchObject({ id: 'a', playing: false, error: 'boom' });
	await p.play(B);
	expect(p.get().error).toBeUndefined();
});

test('subscribers get the current state at once and each change, until unsubscribed', async () => {
	const { backend } = fake();
	const p = createPlayer(backend);
	const seen: boolean[] = [];
	const off = p.subscribe((s) => seen.push(s.playing));
	await p.play(A);
	off();
	p.stop();
	expect(seen[0]).toBe(false);
	expect(seen.at(-1)).toBe(true);
});
