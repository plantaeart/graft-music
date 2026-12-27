// How loud audio is to the ear (ITU-R BS.1770: K-weighted, gated), so that parts can be balanced without hearing them.
import type { Audio } from './render.ts';

const BLOCK = 0.4; // seconds; blocks overlap by three quarters
const lufs = (power: number): number => -0.691 + 10 * Math.log10(power);
const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** The K-weighting of BS.1770 at any sample rate: a high shelf for the head, then a high-pass at 38 Hz. */
function weigh(x: Float32Array, rate: number): Float64Array {
	const out = new Float64Array(x.length);
	let k = Math.tan((Math.PI * 1681.974450955533) / rate);
	let q = 0.7071752369554196;
	const high = 10 ** (3.999843853973347 / 20);
	const band = high ** 0.4996667741545416;
	let a0 = 1 + k / q + k * k;
	const b0 = (high + (band * k) / q + k * k) / a0;
	const b1 = (2 * (k * k - high)) / a0;
	const b2 = (high - (band * k) / q + k * k) / a0;
	const a1 = (2 * (k * k - 1)) / a0;
	const a2 = (1 - k / q + k * k) / a0;
	k = Math.tan((Math.PI * 38.13547087602444) / rate);
	q = 0.5003270373238773;
	a0 = 1 + k / q + k * k;
	const c1 = (2 * (k * k - 1)) / a0;
	const c2 = (1 - k / q + k * k) / a0;
	let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
	for (let i = 0; i < x.length; i++) {
		const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
		const z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2;
		x2 = x1;
		x1 = x[i];
		y2 = y1;
		y1 = y;
		z2 = z1;
		z1 = z;
		out[i] = z;
	}
	return out;
}

/** The loudness of stereo audio in LUFS, or `null` when it is silent. */
export function loudness({ left, right, sampleRate }: Audio): number | null {
	const l = weigh(left, sampleRate);
	const r = weigh(right, sampleRate);
	const block = Math.min(left.length, Math.round(BLOCK * sampleRate));
	const hop = Math.max(1, Math.round((BLOCK / 4) * sampleRate));
	const powers: number[] = [];
	for (let start = 0; block > 0 && start + block <= l.length; start += hop) {
		let sum = 0;
		for (let i = start; i < start + block; i++) sum += l[i] * l[i] + r[i] * r[i];
		powers.push(sum / block);
	}
	// silence below -70 LUFS never counts; then neither does what is 10 LU under the average of the rest
	const heard = powers.filter((p) => lufs(p) > -70);
	if (!heard.length) return null;
	const gate = lufs(mean(heard)) - 10;
	return lufs(mean(heard.filter((p) => lufs(p) > gate)));
}
