// Generates the small drum kit shipped with the Graft (original, synthesized: no license to carry). Run: bun scripts/make-samples.ts
import { writeFileSync } from 'node:fs';

const RATE = 22050;
let seed = 1;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;

const render = (seconds: number, fn: (t: number, i: number) => number): Int16Array => {
	const n = Math.floor(RATE * seconds);
	const out = new Int16Array(n);
	for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, fn(i / RATE, i))) * 32767;
	return out;
};

const wav = (samples: Int16Array): Buffer => {
	const b = Buffer.alloc(44 + samples.length * 2);
	b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
	b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
	b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
	b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
	Buffer.from(samples.buffer).copy(b, 44);
	return b;
};

let phase = 0;
const hat = (decay: number) => {
	let prev = 0;
	return (t: number) => {
		const x = noise();
		const hp = x - prev; // crude high-pass
		prev = x;
		return hp * 0.5 * Math.exp(-t * decay);
	};
};

const kits: Record<string, Int16Array> = {
	bd: render(0.35, (t) => {
		phase += (2 * Math.PI * (45 + 110 * Math.exp(-t * 28))) / RATE;
		return Math.sin(phase) * Math.exp(-t * 9);
	}),
	sd: render(0.25, (t) => noise() * 0.6 * Math.exp(-t * 18) + Math.sin(2 * Math.PI * 190 * t) * 0.5 * Math.exp(-t * 25)),
	cp: render(0.25, (t) => noise() * 0.7 * Math.exp(-(t % 0.012) * 80) * Math.exp(-t * 14)),
	hh: render(0.08, hat(60)),
	oh: render(0.4, hat(9))
};

for (const [name, s] of Object.entries(kits)) writeFileSync(new URL(`../ui/samples/${name}.wav`, import.meta.url), wav(s));
