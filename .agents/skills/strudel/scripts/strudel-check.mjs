// Check Strudel code without a browser: does it evaluate, and does it make notes? Usage: node strudel-check.mjs <file>
import { readFileSync } from 'node:fs';
import { evalScope, evaluate } from '@strudel/core';
import { transpiler } from '@strudel/transpiler';

const CYCLES = 4;
let scope;

export async function checkCode(code) {
	scope ??= evalScope(import('@strudel/core'), import('@strudel/mini'), import('@strudel/tonal'));
	await scope;
	try {
		const { pattern } = await evaluate(code, transpiler);
		const events = pattern.queryArc(0, CYCLES).length;
		return events ? { ok: true, events } : { ok: false, events, error: `no events in the first ${CYCLES} cycles` };
	} catch (e) {
		return { ok: false, events: 0, error: e instanceof Error ? e.message : String(e) };
	}
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
	const file = process.argv[2];
	if (!file) (console.error('usage: strudel-check.mjs <file>'), process.exit(2));
	const r = await checkCode(readFileSync(file, 'utf8'));
	console.log(JSON.stringify(r));
	process.exit(r.ok ? 0 : 1);
}
