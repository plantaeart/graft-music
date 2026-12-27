// Plays notes through a SoundFont. Core code gets the bytes: it never reads a file.
import { BasicSoundBank, SoundBankLoader, SpessaSynthProcessor } from 'spessasynth_core';
import type { Player } from './render.ts';

const BLOCK = 128; // the synth updates its envelopes once a block
const MAX_TAIL = 12; // seconds after the last note at most

export async function soundfontPlayer(bytes: ArrayBuffer): Promise<Player> {
	const bank = SoundBankLoader.fromArrayBuffer(bytes);
	await BasicSoundBank.ready; // the decoder of compressed samples
	return (notes, { program, kit, cc }, sampleRate) => {
		// a new synth each time, so that the same notes always give the same samples
		const synth = new SpessaSynthProcessor(sampleRate, { eventsEnabled: false });
		synth.soundBankManager.addSoundBank(bank, 'main');
		synth.setSystemParameter('autoAllocateVoices', true);
		const channel = kit ? 9 : 0;
		synth.programChange(channel, program);
		// the SoundFont's own reverb and chorus are off: the renderer has its own
		for (const [number, value] of Object.entries({ 91: 0, 93: 0, ...cc })) synth.controllerChange(channel, Number(number), value);
		const changes = notes
			.flatMap((n) => [
				{ at: n.start, on: true, midi: n.midi, velocity: Math.max(1, Math.round(n.velocity * 127)) },
				{ at: Math.max(n.start + 1, n.end - 1), on: false, midi: n.midi, velocity: 0 }
			])
			.sort((a, b) => a.at - b.at || Number(a.on) - Number(b.on));
		const lastOff = changes.length ? changes[changes.length - 1].at : 0;
		const size = lastOff + MAX_TAIL * sampleRate;
		const left = new Float32Array(size);
		const right = new Float32Array(size);
		let next = 0;
		let loud = 0; // one past the last sample that is heard
		let at = 0;
		while (at < size && (at <= lastOff || at - loud < sampleRate / 4)) {
			while (next < changes.length && changes[next].at <= at) {
				const change = changes[next++];
				if (change.on) synth.noteOn(channel, change.midi, change.velocity);
				else synth.noteOff(channel, change.midi);
			}
			const until = Math.min(at + BLOCK, size, next < changes.length ? changes[next].at : size);
			synth.process(left, right, at, until - at);
			for (let i = at; i < until; i++) if (Math.abs(left[i]) > 1e-4 || Math.abs(right[i]) > 1e-4) loud = i + 1;
			at = until;
		}
		return { left: left.subarray(0, loud), right: right.subarray(0, loud) };
	};
}
