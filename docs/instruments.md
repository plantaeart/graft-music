# Writing an instrument

Every sound of the Graft is an instrument (TypeScript) plus parameters (JSON). An instrument is a pure function from a note to mono samples, so the browser and Node render the same audio, and the editor, the validator, the agent's catalog and the tests all follow from its declaration.

What an instrument must do is the spec [`S-CORE-001`](../specs/core/S-CORE-001.md); the tests in `tests/instruments.test.ts` check every registered instrument against it.

## Kinds

Every instrument declares one `kind`: the part it plays in a song. The closed list is in `core/instruments/kinds.ts`, with the role of each kind in English and French; `just music-instruments` prints it with the instrument of each kind. A piece of a drum or percussion instrument declares a piece kind: `kick`, `snare`, `hat`, `tom`, `cymbal` or `perc`.

## Add one

1. Write `core/instruments/<id>.ts`. `core/instruments/flute.ts` is the shortest example.
2. Add one line to `core/instruments/index.ts`.
3. Run `just test`. The contract test renders your instrument with each preset at several pitches and checks the result.
4. Listen to it: add your presets to the sound test page the maintainer generates, and tune by ear.

```ts
import { defineInstrument } from './model.ts';
import { adsr, samples, sine } from './osc.ts';

export const whistle = defineInstrument({
	id: 'whistle', // saved in songs: never rename
	name: { en: 'Whistle', fr: 'Sifflet' },
	kind: 'lead',
	params: {
		attack: { label: { en: 'Attack', fr: 'Attaque' }, min: 0, max: 1, default: 0.02, unit: 's' },
		release: { label: { en: 'Release', fr: 'Relâchement' }, min: 0.005, max: 2, default: 0.1, unit: 's' }
	},
	presets: { whistle: {}, long: { release: 0.6 } },
	render({ freq, seconds, sampleRate, params }) {
		const hold = samples(seconds, sampleRate);
		const release = Math.max(1, Math.ceil(params.release * sampleRate));
		const out = new Float32Array(hold + release);
		for (let i = 0; i < out.length; i++) {
			out[i] = sine((freq * i) / sampleRate) * adsr(i, hold, samples(params.attack, sampleRate), 0, 1, release);
		}
		return out;
	}
});
```

`render` receives the note (`freq`, `midi`, `seconds`, `sampleRate`), every parameter with its default filled in, and a seeded `random`. It returns the note as mono samples, release included, ending in silence.

## Rules

- **Old songs must keep sounding the same.** Never rename or remove a parameter, and never change a default; a new parameter's default must leave the sound as it was. An instrument id is never renamed.
- **Pure functions only:** no WebAudio, no DOM, no dependencies, no clock. Use the `random` you are given, never `Math.random`.
- **Stay within -1 to 1.** If a filter can overshoot, clamp the sample.
- **End in silence:** use `adsr` or fade the last samples to zero, so a note never ends on a click.
- **Node-compatible TypeScript:** `.ts` import extensions, `import type` for types, no `enum`, no parameter properties. The commands run on Node without a build step.
- **Labels in English and French**, in the instrument file: a contributor touches one file.
- **Drums and percussion** declare `pieces`: each piece is a MIDI pitch with a name and a piece kind, and a note with any other pitch is refused.
- Volume, pan and echo belong to the track, not to the instrument.
- Instruments come only from this repository. A music folder holds data (JSON and audio), never code.

## Recorded sounds

The `rec-` instruments are lists of MuseScore General sounds in `core/instruments/recorded.ts`. To add a sound, add one line to an instrument: a description, the General MIDI program (from 0), and optionally a `layer`, `transpose`, `cc` or `fx`. Its name becomes a value of the instrument's `preset`; never rename one, songs store it.
