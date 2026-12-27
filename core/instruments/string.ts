// The plucked string behind `pluck`, `guitar` and `bassguitar` (Karplus-Strong), and what an amplifier does to it.
import { biquad, biquadRun, samples } from './osc.ts';

export type StringNote = {
	freq: number;
	seconds: number;
	sampleRate: number;
	random: () => number;
	/** Seconds after which the string has lost 60 dB. */
	decay: number;
	/** 0: the highs never dull, 1: they dull fast. */
	damping: number;
	/** 0: a dull pluck, 1: a bright one. */
	brightness: number;
	/** Where the string is plucked, as a fraction of its length; 0 plucks the whole string. */
	pick: number;
	/** Seconds the string takes to stop once the note is released. */
	release: number;
};

/**
 * A burst of noise circulating in a delay line that dulls it a little each time. The line is a whole number of
 * samples long plus a fraction, so that the pitch is exact, and its mean is taken out so that no offset circulates.
 */
export function pluckString({ freq, seconds, sampleRate, random, decay, damping, brightness, pick, release }: StringNote): Float32Array {
	const hold = samples(seconds, sampleRate);
	const tail = Math.max(1, Math.ceil(release * sampleRate));
	const out = new Float32Array(hold + tail);
	const blend = damping * 0.5; // 0: the highs never dull, 0.5: the classic averaging
	const smooth = 0.1 + 0.9 * brightness;
	const w = (2 * Math.PI * freq) / sampleRate;
	const dull = Math.atan2(blend * Math.sin(w), 1 - blend + blend * Math.cos(w)) / w; // the damping delays by `blend` samples, a little less at high pitch
	const length = Math.max(2, Math.floor(sampleRate / freq - dull - 0.1));
	const fraction = sampleRate / freq - dull - length;
	const eta = (Math.sin(w) - Math.sin(w * fraction)) / Math.sin(w * (1 + fraction)); // an all-pass that delays by `fraction` at the note's pitch
	const loop = 0.001 ** (length / (decay * sampleRate)); // what is left after `decay` seconds
	const line = new Float32Array(length);
	let dulled = 0;
	let mean = 0;
	for (let i = 0; i < length; i++) {
		dulled += smooth * (random() * 2 - 1 - dulled);
		line[i] = dulled;
		mean += dulled;
	}
	mean /= length; // a constant offset would circulate in the string for ever
	for (let i = 0; i < length; i++) line[i] -= mean;
	if (pick > 0) {
		// plucking at one point leaves out the harmonics that have a node there: the burst minus itself, `pick` of the string later
		const at = Math.min(length - 1, Math.round(pick * length));
		for (let i = length - 1; i >= at; i--) line[i] -= line[i - at];
		mean = 0;
		for (let i = 0; i < length; i++) mean += line[i];
		mean /= length;
		for (let i = 0; i < length; i++) line[i] -= mean;
	}
	for (let i = 0; i < length; i++) out[i] = Math.max(-1, Math.min(1, line[i])); // taking the mean out can push a sample just past the range
	let at = 0;
	let before = line[length - 1]; // the sample just before the one read from the string
	let entered = 0; // the all-pass's last input
	let left = 0; // and its last output
	// Run the all-pass over the burst first: started from silence it would leave a constant offset in the string.
	for (let pass = 0; pass < 6; pass++) {
		for (let i = 0; i < length; i++) {
			const f = loop * ((1 - blend) * line[i] + blend * line[(i + length - 1) % length]);
			const y = eta * f + entered - eta * left;
			entered = f;
			left = y;
		}
	}
	for (let i = length; i < out.length; i++) {
		const read = line[at];
		const filtered = loop * ((1 - blend) * read + blend * before);
		before = read;
		const y = eta * filtered + entered - eta * left;
		entered = filtered;
		left = y;
		line[at] = y;
		at = (at + 1) % length;
		out[i] = Math.max(-1, Math.min(1, y)); // the all-pass overshoots on the first, loudest periods
	}
	for (let i = hold; i < out.length; i++) out[i] *= (out.length - 1 - i) / tail;
	return out;
}

/**
 * What a magnetic pickup, an amplifier and a speaker do to a plucked string. The pickup hears the string at one
 * point, `at` samples from the bridge, so what has a node there is missing; the amplifier clips; the speaker
 * keeps what lies between `lowCut` and `tone`.
 */
export function amplify(string: Float32Array, sampleRate: number, at: number, drive: number, tone: number, lowCut: number): Float32Array {
	const out = new Float32Array(string.length);
	const speaker = biquad('lowpass', tone, 0.8, sampleRate);
	const cabinet = biquad('highpass', lowCut, 0.7, sampleRate);
	const gain = 1 + 40 * drive * drive;
	const full = Math.tanh(gain);
	for (let i = 0; i < string.length; i++) {
		let x = string[i] - (i >= at ? string[i - at] : 0);
		if (drive > 0) x = Math.tanh(gain * x) / full;
		out[i] = 0.75 * biquadRun(cabinet, biquadRun(speaker, x)); // a little headroom: a clipped wave is already near full scale
	}
	return out;
}
