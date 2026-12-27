// A real SoundFont player over the tiny saw-wave bank spessasynth generates, so no 40 MB file is needed.
import { BasicSoundBank } from 'spessasynth_core';
import { soundfontPlayer } from '../../core/recorded.ts';

export const sampleSoundfont = (): ArrayBuffer => BasicSoundBank.getSampleSoundBankFile();
export const samplePlayer = () => soundfontPlayer(sampleSoundfont());
