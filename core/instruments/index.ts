// The registry: every instrument of the Graft. To add one, write its file and add a line here.
import { bass } from './bass.ts';
import { bassguitar } from './bassguitar.ts';
import { brass } from './brass.ts';
import { chip } from './chip.ts';
import { drumkit } from './drumkit.ts';
import { flute } from './flute.ts';
import { fm } from './fm.ts';
import { guitar } from './guitar.ts';
import { handdrums } from './handdrums.ts';
import { mallet } from './mallet.ts';
import type { Instrument } from './model.ts';
import { noise } from './noise.ts';
import { organ } from './organ.ts';
import { pad } from './pad.ts';
import { percussion } from './percussion.ts';
import { piano } from './piano.ts';
import { pluck } from './pluck.ts';
import { RECORDED } from './recorded.ts';
import { sfx } from './sfx.ts';
import { strings } from './strings.ts';
import { studiokit } from './studiokit.ts';
import { supersaw } from './supersaw.ts';
import { timpani } from './timpani.ts';
import { voice } from './voice.ts';
import { woodwind } from './woodwind.ts';

// The synth instruments by kind (lead, bass, chords, pad, drums, percussion, fx), then the recorded family.
export const INSTRUMENTS: readonly Instrument[] = [
	chip,
	supersaw,
	flute,
	brass,
	woodwind,
	bass,
	bassguitar,
	fm,
	pluck,
	guitar,
	organ,
	piano,
	mallet,
	pad,
	strings,
	voice,
	drumkit,
	studiokit,
	percussion,
	handdrums,
	timpani,
	sfx,
	noise,
	...RECORDED
];

export function getInstrument(id: string): Instrument | undefined {
	return INSTRUMENTS.find((inst) => inst.id === id);
}
