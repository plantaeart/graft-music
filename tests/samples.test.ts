import { expect, test } from 'bun:test';
import { needsNetwork, resolveSampleMode } from '../ui/lib/samples.ts';

test('keeps a known stored mode', () => {
	for (const m of ['synths', 'cdn', 'bundled'] as const) expect(resolveSampleMode(m)).toBe(m);
});

test('falls back to offline synths for anything unknown', () => {
	for (const v of [undefined, null, '', 'CDN', 'github', 42, {}]) expect(resolveSampleMode(v)).toBe('synths');
});

test('only the online mode needs the network', () => {
	expect(needsNetwork('cdn')).toBe(true);
	expect(needsNetwork('synths')).toBe(false);
	expect(needsNetwork('bundled')).toBe(false);
});
