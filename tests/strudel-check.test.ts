import { expect, test } from 'bun:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const SCRIPT = join(ROOT, '.agents/skills/afe-strudel/scripts/strudel-check.mjs');

/** The skill's checker is a command: it reads a file and prints its result as JSON (exit 1 when not ok). */
async function checkCode(code: string): Promise<{ ok: boolean; events: number; error?: string }> {
	const file = join(mkdtempSync(join(tmpdir(), 'strudel-check-')), 'code.js');
	writeFileSync(file, code);
	const proc = Bun.spawn(['node', SCRIPT, file], { cwd: ROOT, stdout: 'pipe' });
	await proc.exited;
	// The Strudel packages print a banner on load; the result is the last line.
	return JSON.parse((await new Response(proc.stdout).text()).trim().split('\n').at(-1));
}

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
