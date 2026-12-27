---
name: afe-compose
description: Use when composing a song, a jingle or a sound, or changing one, so that it is original and holds together. Covers brief, harmony, motif, melody, groove, arrangement, game structure, mixing by measured loudness, style recipes and the review to pass before handing over. The file format and the commands are in the afe-music skill.
license: MIT
compatibility: The helpers need node 22.18 or later.
---

# Composing a song

You cannot hear what you write. A song holds together when a listener can follow a few clear decisions: one motif, one key, one groove, a form. Write from those decisions, check the file, balance it by its measured loudness, then run the review at the end.

The file format, the instruments and the commands are in the `afe-music` skill. Recipes per style (tempo, drum grids, bass, chords, lead) are in [references/styles.md](references/styles.md): read the one you need before writing.

## 1. Decide before writing

Answer these in one line each. They go in your answer to the user.

- **Purpose and end**: what moment of the game or video is it for? See the table in section 7. A loop repeats; anything else needs an ending.
- **Mood, style, tempo**: two or three words, a style, a bpm.
- **Key and scale**: `major` bright, `minor` dark, `dorian` folk or funk, `phrygian` tense or desert and Japanese colour, `lydian` wonder, `mixolydian` rock and folk, `harmonicMinor` baroque or oriental, the pentatonic scales open, `blues` blues and rock.
- **Form**: sections and their bars, for example intro 2, A 8, B 8, outro 2.
- **Family**: recorded (`rec-`) for realistic instruments, synth for chip, electronic and effects; mixing is fine when each part has one job.
- **Energy**: give each section a number from 1 to 5 before writing; a step up changes at least two of parts, density, register, loudness.
- **Palette**: 3 to 6 instruments, one per role: drums or percussion, bass, chords or pad, lead, and at most one colour. `just music-instruments` lists every preset. Fewer parts that each have a job beat many that overlap.

## 2. Harmony

- Write the chords bar by bar before any note. `chords('Am:16 F:16 G:16 E7:16', { steps: 64 })` voices them for you, close to each other.
- Do not default to I–V–vi–IV. Take a progression for the mood and give the song one feature of its own: a pedal bass, a modal chord (IV in dorian, bII in phrygian), a suspension, a faster harmonic rhythm before the cadence.
- A loop ends on a chord that pulls home (V, bVII, IV), never on a final-sounding tonic.
- One surprise per section at most: a borrowed chord (bVI or bVII in major, IV major in minor), a chromatic mediant, a secondary dominant, or a deceptive cadence (V to vi) just before the peak.
- A pedal (the bass holds one note while the chords move) is calm and wears well under exploration.
- Voice chords between C3 and G4 (48–67), move each voice to the nearest note of the next chord, and keep thirds above C3: low thirds are mud. With a bass playing the root, a chord may leave it out and add the 7th or 9th.

## Phrases and cadences

Plan the two landing points (chord and melody note) before the notes of an 8-bar unit:

- **Question and answer**: idea (2 bars), contrast (2) ending open, on degree 2, 5 or 7 over V or IV; the idea again (2), contrast ending closed on the tonic.
- **Sentence**: idea (2), the idea varied or sequenced (2), then shorter pieces and faster chords into a cadence (4).
- The last cadence of a song that stops: bass 5 to 1 (or bVII to 1 in modal styles), melody onto the tonic from a step away, held at least a beat on a strong one.
- A hook works when its rhythm alone is recognisable: a familiar shape with one odd interval, a clear downbeat or the same pickup each time, then a rest.

## 3. Motif and melody

A motif is 2 to 6 notes with a rhythm you can clap. It is what the listener remembers.

- Choose the rhythm first: long–short–short–long, 3+3+2, a dotted gallop. A run of equal notes is not a motif.
- Mostly steps, one leap at most; after a leap, step back the other way.
- Long notes on strong beats belong to the chord. A note outside the chord is short and steps into one.
- Shape each phrase (an arch, a wave, a descent) with one highest note, on a strong beat, once.
- Keep the range within a tenth (16 semitones) so it could be hummed.
- Phrases question and answer: the first ends away from the tonic, the second lands on it (or on its 3rd).
- Develop by changing one thing at a time: repeat, sequence (same shape a step higher), new ending, new rhythm, invert, stretch. A A' B A is a safe plan for 8 bars. A new idea in every bar is why generated tunes sound aimless.
- Rest. A lead that never stops cannot be heard; let another part answer in the gap (call and response).
- A dissonance that moves is what moves people: a note leapt to on a strong beat that falls a step into the chord (appoggiatura), or one held over from the chord before (suspension). Put one on the peak.
- Mostly steps, with at least one leap of a fourth or more per phrase; more than one note length in every line.
- A sequence (the motif again, a degree higher) builds; stop it after two or three and break away. `move(motif, { key, scale, up: 1, at: 16 })` writes it without wrong notes.
- Transform the motif for another moment of the game instead of writing a new one: longer values for a hero's climax, minor for a defeat, halved values for a chase, the same notes over another chord.

## 4. Groove

- Drums: kick on the strong beats, backbeat on 2 and 4 (or the style's own), a subdivision on hats or shaker. Vary one bar in four, fill the last bar of a section, crash on the next downbeat.
- Bass: the root on beat 1, lock with the kick, approach the next root from a step or a 5th on the last beat, leave space.
- Give every part velocities that move: strong beats 0.9, weak 0.6, ghost notes 0.3–0.45. A flat track sounds like a machine.
- Two parts must not play the same rhythm in the same octave, unless it is a deliberate doubling.

- Bass and kick: write the kick first, then decide whether the bass lands with it or one step after, and keep that. Cut bass notes before the next kick.
- Velocity is an accent pattern first, small variation second: kick on the beat 0.9, off it 0.75; backbeat snare 0.9; ghost snare 0.3 to 0.45, nothing between 0.6 and 0.8; hats 0.78 on the beat, 0.65 on the "and", 0.55 elsewhere. Steps are whole: feel comes from velocity, length and rests, swing from the 12-step grid.

## Playing like the instrument

A recorded sound is believed only when a player could play it. `just music-instruments` gives each sound's range.

| Part | Keep to |
|---|---|
| Piano | left hand under C4 in octaves and fifths, each hand within an octave, melody above; broken chords and repeats keep it alive (a note only decays) |
| Guitar | E2 to about E5; wide at the bottom, close on top; no more than six notes; E, A, D, G, C keys ring |
| Strings | long lines, voices move little, common notes held, not struck again |
| Flute, reeds, brass | one note at a time, rests to breathe (a phrase under 8 s); flute is weak under G4, keep the backing thin there |
| Brass | rests are normal; save the top for the peak; fourths, fifths and repeated notes sound natural |
| Drums | two hands and two feet; fills go from high toms to low; one crash at a time, on a section's first beat |
| Koto, shakuhachi, pentatonic colours | few notes and space |

Registers, one job each: bass E1 to C3, chords C3 to C5, melody C4 to C6. Intervals get wider as they get lower: a fifth or an octave under C3, thirds from C3 up.

## 5. Arrangement

- Place the peak first (about two thirds in): the highest lead note, the fullest texture, a new timbre. Thin out or stop for a beat just before it, and come down slowly after.
- Give the lead a timbre and a register of its own. To thicken a line, double it an octave apart with the same rhythm; do not stack a second line beside it.
- Every section differs from the one before in at least two of: instruments, register, density, rhythm.
- Plan the energy: start thinner than you end, drop a part before the peak so the peak lands.
- Build into a section with a fill, a riser or a pickup; then the downbeat.
- A later repeat of A earns something new: a counter-line that moves when the lead holds, a second timbre on the melody, a higher octave.
- A song that ends: drop the drums in the last bar and let the chord and the lead's tonic ring (`loop: false`).

## 6. Write it

Notes as numbers are easy to get wrong. Write a small score file next to the song with the helpers of this skill (`scripts/score.ts`), and run it with node:

```ts
// songs/harbor.score.mts : run with `node songs/harbor.score.mts`
import { drums, notes, writeSong } from '<this skill's folder>/scripts/score.ts';

writeSong('songs/harbor.song.json', {
  version: 1, title: 'Harbor', bpm: 96, key: 'D', scale: 'dorian', loop: true,
  instruments: [
    { id: 'lead', engine: 'flute', params: {} },
    { id: 'bass', engine: 'bassguitar', params: {} },
    { id: 'drums', engine: 'studiokit', params: {} }
  ],
  patterns: {
    a: { steps: 16, notes: notes('A4:6 C5:2 D5:4 A4:4') },
    b: { steps: 16, notes: notes('D2:6 _:2 A2:4 C3:4') },
    d: { steps: 16, notes: drums({ 36: 'x.......x.x.....', 38: '....x.......x...', 42: 'o.-.o.-.o.-.o.-.' }) }
  },
  tracks: [
    { instrument: 'lead', volume: 0.6, reverb: 0.3, order: ['a', 'a'] },
    { instrument: 'bass', volume: 0.8, order: ['b', 'b'] },
    { instrument: 'drums', volume: 0.7, order: ['d', 'd'] }
  ]
});
```

- `notes(text, { steps, bar, beat, loud })`: `C4:4`, `(C4+E4):8`, `_:4`, `@0.9`. It fails when the line does not fill the pattern, and accents the beats when no velocity is written.
- `drums({ pitch: grid }, steps)`: `X x o - g .` from accent to nothing.
- `chords(text, { steps })`: `Am7:8`, `_:4`, `@0.5`. Qualities: `m 7 maj7 m7 m7b5 6 m6 9 maj9 m9 add9 sus2 sus4 7sus4 dim aug`. Voiced between E3 and C5; write the bass yourself.
- `move(line, { key, scale, up, at })`: the line again, `up` degrees of the scale higher and `at` steps later. Join copies with `[...line, ...move(line, ...)]`.
- `balance(song, roles, options)`: volumes by role (section 8); with recorded instruments pass `await renderOptions('songs/x.song.json')` (also exported here) as `options`. If the song still comes out quiet, one soft instrument is stuck at volume 1: give it a quieter role (`upright` bass as `counter`) or a louder preset.
- `writeSong(file, song)`: writes only a valid song and prints the errors otherwise.

**Other grids.** A step is a sixteenth at the song's bpm, so the bpm and the pattern length make other feels:

| Feel | Pattern | Song bpm | `notes` options |
|---|---|---|---|
| Straight 4/4 | 16 steps | the tempo | default |
| Swing, shuffle, 12/8 (three triplet steps a beat) | 12 steps | 0.75 × the tempo | `{ steps: 12, bar: 12, beat: 3 }` |
| 3/4 waltz | 12 steps | the tempo | `{ steps: 12, bar: 12 }` |
| 6/8 jig (two beats of three eighths) | 12 steps | 1.5 × the dotted-quarter tempo | `{ steps: 12, bar: 12, beat: 6 }` |

A `null` cell in a track's `order` lasts 16 steps: with 12-step bars, rest with an empty pattern instead. A pattern may hold two or four bars (32 or 48 steps) to stay under the 32-pattern limit.

## 7. Game music

| Moment | Length | Shape |
|---|---|---|
| Menu, title | 30–90 s loop | the main motif, clear and calm |
| Exploration, town | 16–32 bar loop | light drums or none, space, no hook that grates at the seam |
| Battle, chase | 16–32 bar loop | faster, strong pulse, ostinato |
| Boss | loop with 2–3 sections | a variation of the main motif, escalate by adding parts |
| Victory | 2–5 s, no loop | rising line to the tonic, full final chord (bVI–bVII–I is the heroic cadence) |
| Defeat | 2–5 s, no loop | slow descent, low tonic or an unresolved 5th |
| Discovery, pickup | 1–3 s, no loop | quick upward figure, soft ring |

- A loop: whole bars, no fill that sounds like an ending, last bar leading to the first. The renderer folds what rings past the end back to the start.
- Heard for an hour, a tune tires. Play the theme, then drop it and keep the chords and groove, or give a second instrument the space, so its return is welcome. No obvious hook at the seam.
- For music that follows the action, write two songs with the same bpm, key, form and motif: a calm one and one with the drums and the drive added. The game can cross-fade them.
- Songs of one game share a motif and related keys, so they can follow each other.
- Leave room for sound effects and speech: an exploration lead plays less, not louder.

## 8. Mix by measurement

`balance(song, { <instrument id>: <role> })` sets every track volume from the roles of the table below and returns the song, so write no volumes by hand. Roles: `lead`, `drums`, `bass`, `chords`, `counter`, `pad`, `percussion`, `fx`.

```ts
writeSong(file, balance(song, { lead: 'lead', bass: 'bass', drums: 'drums' }));
```

`just music-check <file>` prints the loudness of each track as it sits in the mix, and of the whole (LUFS; closer to 0 is louder). Set volumes, check, correct. Changing a volume from `v` to `w` changes its loudness by `20·log10(w/v)` dB: ×1.25 is +2, ×0.8 is −2, ×0.5 is −6.

| Part | Target LUFS |
|---|---|
| Lead | −17 |
| Drums | −18 |
| Bass | −19 |
| Chords | −22 |
| Counter-line, comping, arpeggio | −23 |
| Pad, percussion, effects | −25 |

- The whole song: about −14 to −16. All tracks are relative: when one is at volume 1 and still quiet, lower the others.
- A warning that the mix was scaled means it was too loud: lower every volume.
- Pan supporting parts apart (±0.2 to ±0.4); keep kick, bass and lead near the middle.
- Reverb is one shared room: 0–0.1 on bass and drums, 0.2–0.4 on chords, pads and lead, 0.5 for a big or distant space. Echo 0.1–0.25 on a lead or a bell only.

## 9. Originality

- Write your own notes. Never reproduce a melody, riff or bass line from an existing song, game or film, not even as a tribute, and never a tune you remember note for note.
- Chord progressions, scales, drum patterns and tempos belong to everyone; the melody and the way the parts are put together must be yours.
- When the user names a song, a game or an artist, take general traits only (tempo, mood, instruments, structure), say so, and keep the name out of the title.
- If a phrase reminds you of a known tune, change it.

## Sound effects

A sound effect is one note of one instrument, written as a `.sound.json`. Lengths that work: interface click 50 to 150 ms, confirm or error 100 to 300 ms, pickup under 300 ms, hit 200 to 500 ms, level up 1 to 2 s, explosion 1 to 3 s. It starts at once: what the ear judges is the first 30 ms. Rising and consonant reads as good, falling or clashing as bad; tune interface tones to the music's key and make one family of them. A sound that repeats must be shorter than the gap between two of them.
 Pick the engine by the gesture: a pitch sweep with `sfx`, a burst or wash of noise with `noise`, a struck piece with `drumkit`, `percussion` or `handdrums`, a short tone with `chip`.

## Review before handing over

First run `node <this skill's folder>/scripts/review.ts <file> --lead <ids of the melody instruments>`. It lists, by bar, what would likely sound wrong: notes a semitone or a minor ninth apart, a held melody note that fights the chord, low notes that turn to mud, a melody that never breathes, spans too far or never repeats a rhythm, a recorded sound out of its range or a wind playing chords, drums no drummer could play or that never change, a part at one loudness, parts that never drop out, a chord part above the melody, an ending away from the home chord. Name every melody part in `--lead`, or the checks on the melody cannot run. Each finding is advice: fix it, or keep it and say why (a phrygian or blues rub can be the point).

Then read the file and check each line. Fix what fails; if you cannot, say so.

- The motif (2–6 notes) comes back at least three times, in at least two forms.
- The lead has at least three note lengths, rests between phrases, and stays under two octaves.
- The long notes of the lead belong to the chord of their bar.
- Each section differs from the previous one in at least two ways.
- No two parts share an octave and a rhythm by accident.
- Velocity varies inside each track.
- A loop leads back to its first bar; a song that ends rings out.
- `music-check` says `ok`, has no warnings, and the parts keep the distances of the mix table, within 3 LU.
- The motif is yours.

Then render (`just music-render`) and hand over: what it is, how long, the instruments, and that you have not heard it.

## Sources

- Phrase forms and cadences: Open Music Theory, https://openmusictheory.github.io/period.html and https://openmusictheory.github.io/cadenceTypes.html
- Instrument ranges: https://modwheel.net/guides/orchestral-instrument-ranges and https://tonalics.com/range
- Playable guitar parts: https://modwheel.net/guides/writing-playable-guitar-parts
- Low interval limits: https://www.robin-hoffmann.com/dfsb/low-interval-limits/
- Drum velocities: https://thesonicsecrets.com/production/how-to-make-midi-drums-sound-human
- Bass and kick: https://freetracks.app/blog/bassline-locks-with-kick
- Sound effect lengths: https://sfxmaker.org/blog/how-long-should-a-game-sound-effect-be-a-practical-guide-to-sfx-duration-by-category.html

- Melody: Mowjera, "How to Write a Melody That Sticks", https://mowjera.com/blog/how-to-write-a-melody-that-sticks
- Hooks and motif development: https://github.com/EtienneLescot/claude-music-skill/blob/main/skills/music-studio/references/melody.md
- What research links to strong responses (appoggiatura, sequence, added layers, the prepared peak): https://github.com/owoevan-dev/music-skill/blob/main/skills/music-production/references/climax-and-melody.md
- Loop fatigue, composers' own tactics: Polygon, https://www.polygon.com/24216350/composers-on-repetitive-video-game-music
- Voice leading: Berklee Online, https://online.berklee.edu/takenote/voice-leading-paradigms-for-harmony-in-music-composition/
- Game music, loops and cues: Awakened Soul Productions, "Video Game Music", https://awakenedsoulproductions.com/resources/genres/video-game-music/
- Stingers: Mowjera, "Game Music Stingers", https://mowjera.com/blog/game-music-stingers-guide
- Arrangement: MusicRadar, "10 ways to create better arrangements", https://www.musicradar.com/how-to/10-ways-for-electronic-music-producers-to-create-better-arrangements
- Swing and triplet grids: Plastic, "Jazz drum patterns", https://plastic.audio/drum-patterns/jazz/
- Darbuka rhythms: darbuka.org, "The Maqsum Family", https://darbuka.org/play/the-maqsum-family/
- What is free to use: Larry Wayte, "Pay for Play", chapter 33, https://opentext.uoregon.edu/payforplay/chapter/chapter-33-how-much-copying-is-too-much
