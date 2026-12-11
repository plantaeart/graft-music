import { expect, test } from 'bun:test';
import { checkCode } from '../.agents/skills/strudel/scripts/strudel-check.mjs';

test('valid code reports events over the first cycles', async () => {
	const r = await checkCode('stack(s("bd*4"), n("0 2 4").scale("g:minor").s("sawtooth"))');
	expect(r.ok).toBe(true);
	expect(r.events).toBeGreaterThan(0);
});

test('syntax errors are reported with a message', async () => {
	const r = await checkCode('s("bd*4".');
	expect(r.ok).toBe(false);
	expect(r.error).toMatch(/Unexpected token/);
});

test('unknown functions are reported', async () => {
	const r = await checkCode('foo(1)');
	expect(r.ok).toBe(false);
	expect(r.error).toMatch(/foo is not defined/);
});

test('silence is flagged as no events', async () => {
	const r = await checkCode('silence');
	expect(r.ok).toBe(false);
	expect(r.error).toMatch(/no events/i);
});
