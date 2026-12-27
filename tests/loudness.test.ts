import { describe, expect, test } from 'bun:test';
import { loudness } from '../core/loudness.ts';

const RATE = 48000;
const sine = Float32Array.from({ length: 2 * RATE }, (_, i) => Math.sin((2 * Math.PI * 997 * i) / RATE));
const silence = new Float32Array(2 * RATE);

describe('loudness', () => {
	// the calibration of ITU-R BS.1770: a full-scale 997 Hz sine in one channel reads -3.01
	test('T-UNIT-030 a full-scale sine reads as the standard says and silence has no loudness', () => {
		expect(loudness({ left: sine, right: silence, sampleRate: RATE, gain: 1 })).toBeCloseTo(-3.01, 1);
		expect(loudness({ left: sine, right: sine, sampleRate: RATE, gain: 1 })).toBeCloseTo(0, 1);
		expect(loudness({ left: silence, right: silence, sampleRate: RATE, gain: 1 })).toBeNull();
	});
});
