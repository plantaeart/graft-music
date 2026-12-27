// The recorded family: instruments played from the MuseScore General SoundFont. An instrument is a list of sounds; a
// sound is a SoundFont program (General MIDI numbers, from 0) with an optional second layer and effects. To add a
// sound, add a line.
import type { Effect } from '../effects.ts';
import type { Kind, PieceKind } from './kinds.ts';
import type { Instrument, Recipe, Text } from './model.ts';

type Sounds = Record<string, [what: string, program: number, more?: Omit<Recipe, 'program' | 'what'>]>;

const room = (size: string, amount = 1): Effect => ({ type: 'reverb', size, amount });
const low = (hz: number): Effect => ({ type: 'low', hz });
const high = (hz: number): Effect => ({ type: 'high', hz });
const echo = (seconds: number, feedback: number, wet: number): Effect => ({ type: 'echo', seconds, feedback, wet });
const chorus = (rate: number, depth: number, mix = 0.5): Effect => ({ type: 'chorus', rate, depth, mix });
const tremolo = (rate: number, depth: number, spread = 0): Effect => ({ type: 'tremolo', rate, depth, spread });
const drive = (amount: number): Effect => ({ type: 'drive', amount });

/** `range` is where the real instrument plays, as MIDI pitches. */
function recorded(id: string, en: string, fr: string, kind: Kind, range: [number, number] | undefined, sounds: Sounds, pieces?: Instrument['pieces']): Instrument {
	const names = Object.keys(sounds);
	return {
		id,
		name: { en, fr },
		kind,
		family: 'recorded',
		params: { preset: { label: { en: 'Sound', fr: 'Son' }, options: names, default: names[0] } },
		presets: Object.fromEntries(names.map((name) => [name, { preset: name }])),
		recipes: Object.fromEntries(Object.entries(sounds).map(([name, [what, program, more]]) => [name, { what, program, ...more }])),
		range,
		pieces
	};
}

const piece = (midi: number, en: string, fr: string, kind: PieceKind) => ({ midi, name: { en, fr } as Text, kind });

const KIT = [
	piece(36, 'Kick', 'Grosse caisse', 'kick'),
	piece(37, 'Rim', 'Cerclage', 'perc'),
	piece(38, 'Snare', 'Caisse claire', 'snare'),
	piece(39, 'Clap', 'Clap', 'perc'),
	piece(42, 'Closed hat', 'Charleston fermé', 'hat'),
	piece(44, 'Pedal hat', 'Charleston au pied', 'hat'),
	piece(45, 'Low tom', 'Tom grave', 'tom'),
	piece(46, 'Open hat', 'Charleston ouvert', 'hat'),
	piece(48, 'Mid tom', 'Tom médium', 'tom'),
	piece(49, 'Crash', 'Crash', 'cymbal'),
	piece(50, 'High tom', 'Tom aigu', 'tom'),
	piece(51, 'Ride', 'Ride', 'cymbal'),
	piece(52, 'China', 'Chine', 'cymbal'),
	piece(53, 'Ride bell', 'Cloche de ride', 'cymbal'),
	piece(55, 'Splash', 'Splash', 'cymbal')
];

const HAND = [
	piece(54, 'Tambourine', 'Tambourin', 'perc'),
	piece(56, 'Cowbell', 'Cloche', 'perc'),
	piece(60, 'High bongo', 'Bongo aigu', 'perc'),
	piece(61, 'Low bongo', 'Bongo grave', 'perc'),
	piece(62, 'Muted conga', 'Conga étouffée', 'perc'),
	piece(63, 'Open conga', 'Conga ouverte', 'perc'),
	piece(64, 'Low conga', 'Conga grave', 'perc'),
	piece(69, 'Cabasa', 'Cabasa', 'perc'),
	piece(70, 'Maracas', 'Maracas', 'perc'),
	piece(75, 'Claves', 'Claves', 'perc'),
	piece(76, 'High woodblock', 'Bloc de bois aigu', 'perc'),
	piece(77, 'Low woodblock', 'Bloc de bois grave', 'perc'),
	piece(80, 'Muted triangle', 'Triangle étouffé', 'perc'),
	piece(81, 'Open triangle', 'Triangle ouvert', 'perc'),
	piece(82, 'Shaker', 'Shaker', 'perc')
];

export const RECORDED: Instrument[] = [
	recorded('rec-solo', 'Solo strings and horn', 'Cordes solistes et cor', 'lead', [36, 93], {
		violin: ['violin (55 to 93)', 40, { fx: [room('small')] }],
		cello: ['cello (36 to 76)', 42, { fx: [room('small')] }],
		horn: ['French horn (41 to 72)', 60, { fx: [room('hall', 0.6)] }]
	}),
	recorded('rec-woodwind', 'Woodwinds', 'Bois', 'lead', [44, 93], {
		sax: ['tenor sax (44 to 75)', 66, { fx: [room('small')] }],
		'sax-night': ['sax in an empty street', 66, { fx: [echo(0.45, 0.35, 0.3), room('cathedral', 0.6)] }],
		'soprano-sax': ['soprano sax (56 to 87)', 64, { fx: [room('small')] }],
		clarinet: ['clarinet (50 to 89)', 71, { fx: [room('small')] }],
		oboe: ['oboe (60 to 87)', 68, { fx: [room('small')] }],
		flute: ['flute (60 to 93)', 73, { fx: [room('hall')] }],
		'pan-flute': ['pan flute with echo (64 to 88)', 75, { fx: [echo(0.375, 0.4, 0.3), room('hall')] }]
	}),
	recorded('rec-brass', 'Brass', 'Cuivres', 'lead', [40, 80], {
		trumpet: ['trumpet (53 to 80)', 56, { fx: [room('hall', 0.6)] }],
		section: ['brass section', 61, { fx: [room('small')] }],
		muted: ['muted trumpet', 59, { fx: [room('small')] }],
		radio: ['trumpet through an old radio', 56, { fx: [high(600), low(2600), drive(3)] }],
		horns: ['horns, trombones an octave below', 60, { layer: { program: 57, semitones: -12 }, fx: [room('cathedral', 0.6)] }]
	}),
	recorded('rec-bass', 'Bass', 'Basse', 'bass', [28, 67], {
		upright: ['upright', 32],
		finger: ['electric, fingers', 33],
		pick: ['electric, pick', 34],
		slap: ['slap', 36],
		synth: ['synth bass', 38, { fx: [drive(2)] }],
		growl: ['distorted', 33, { fx: [drive(6), low(1800)] }]
	}),
	recorded('rec-piano', 'Piano', 'Piano', 'chords', [21, 108], {
		grand: ['grand piano', 0],
		'grand-hall': ['grand in a concert hall', 0, { fx: [room('hall')] }],
		cathedral: ['grand in a very long room', 0, { fx: [room('cathedral')] }],
		bright: ['brighter grand', 1],
		felt: ['soft and close', 0, { fx: [low(1400), room('small')] }],
		honky: ['detuned saloon piano', 3],
		lofi: ['worn tape', 0, { fx: [{ type: 'wow' }, high(200), low(3200), drive(1.5), room('small', 0.6)] }],
		underwater: ['muffled and wavering', 0, { fx: [low(700), chorus(0.5, 0.005), room('hall')] }],
		echoes: ['echoes from side to side', 0, { fx: [echo(0.45, 0.45, 0.4), room('hall', 0.6)] }],
		electric: ['electric piano with auto-pan', 4, { fx: [tremolo(4.5, 0.55, 1)] }],
		harpsichord: ['harpsichord', 6, { fx: [room('small')] }]
	}),
	recorded('rec-organ', 'Organ and reeds', 'Orgue et anches', 'chords', [36, 96], {
		drawbar: ['drawbar organ', 16],
		church: ['church organ', 19, { fx: [room('cathedral', 0.7)] }],
		accordion: ['accordion', 21, { fx: [room('small')] }],
		harmonica: ['harmonica', 22, { fx: [room('small')] }]
	}),
	recorded('rec-guitar', 'Guitar', 'Guitare', 'chords', [40, 88], {
		nylon: ['nylon strings', 24, { fx: [room('small')] }],
		steel: ['steel strings', 25],
		clean: ['clean electric', 27],
		'clean-chorus': ['clean electric with chorus', 27, { fx: [chorus(0.9, 0.003), room('plate')] }],
		dream: ['clean electric, long echoes', 27, { fx: [echo(0.375, 0.5, 0.45), room('cathedral', 0.6)] }],
		surf: ['trembling and springy', 27, { fx: [tremolo(6, 0.7), room('plate', 1.3)] }],
		overdrive: ['overdrive', 29, { fx: [room('small')] }],
		fuzz: ['heavy distortion', 30, { fx: [drive(5), low(4500), room('hall', 0.5)] }]
	}),
	recorded('rec-mallets', 'Bells, harp and mallets', 'Cloches, harpe et claviers', 'chords', [36, 108], {
		marimba: ['marimba (36 to 96)', 12, { fx: [room('small')] }],
		vibes: ['vibraphone with tremolo (53 to 89)', 11, { fx: [tremolo(4, 0.4, 1), room('hall')] }],
		'music-box': ['music box (60 and up)', 10, { fx: [room('hall')] }],
		glockenspiel: ['glockenspiel (79 to 108)', 9, { fx: [room('hall')] }],
		celesta: ['celesta with echo (60 and up)', 8, { fx: [echo(0.3, 0.35, 0.3), room('hall')] }],
		harp: ['harp (36 to 96)', 46, { fx: [room('hall')] }],
		crystal: ['glockenspiel and crystal, long tail', 9, { layer: { program: 98, semitones: 0 }, fx: [echo(0.45, 0.5, 0.45), room('cathedral')] }],
		kalimba: ['kalimba (60 to 88)', 108, { fx: [room('small')] }]
	}),
	recorded('rec-strings', 'String section', 'Pupitre de cordes', 'pad', [28, 93], {
		section: ['string section', 48],
		slow: ['slow swell', 49, { cc: { 73: 100, 72: 90 } }],
		tremolo: ['trembling bows', 44],
		pizzicato: ['plucked', 45, { fx: [room('small')] }],
		cinema: ['cellos an octave below, very long room', 48, { layer: { program: 42, semitones: -12 }, fx: [room('cathedral', 0.8)] }],
		far: ['far away and dark', 48, { fx: [low(1600), room('cathedral')] }],
		wide: ['thicker, with chorus', 49, { fx: [chorus(0.4, 0.004, 0.7), room('hall')] }],
		vintage: ['old synth strings', 51, { fx: [{ type: 'wow', rate: 0.4 }, low(3500), room('plate')] }]
	}),
	recorded('rec-choir', 'Choirs and pads', 'Chœurs et nappes', 'pad', [36, 96], {
		aahs: ['choir', 52, { fx: [room('hall')] }],
		monks: ['low choir in stone, sounds an octave down', 52, { transpose: -12, fx: [low(2200), room('cathedral')] }],
		oohs: ['soft voices', 53, { fx: [room('plate')] }],
		'warm-pad': ['warm synth pad', 89, { fx: [chorus(0.3, 0.005), room('hall')] }],
		space: ['slowly moving space pad', 94, { fx: [tremolo(0.3, 0.4, 1), room('cathedral')] }]
	}),
	recorded(
		'rec-kit',
		'Recorded drum kit',
		'Batterie enregistrée',
		'drums',
		undefined,
		{
			standard: ['standard kit', 0],
			room: ['room kit', 8],
			power: ['rock kit', 16],
			jazz: ['jazz kit', 32],
			brush: ['brushes', 40],
			tr808: ['808 drum machine', 25],
			electronic: ['electronic kit', 24],
			orchestra: ['orchestra kit in a hall', 48, { fx: [room('hall')] }],
			arena: ['big and pushed', 16, { fx: [room('cathedral', 0.7), drive(1.8)] }],
			lofi: ['dusty and crushed', 8, { fx: [{ type: 'crush', bits: 9, hold: 3 }, low(3800), drive(2)] }]
		},
		KIT
	),
	recorded(
		'rec-percussion',
		'Recorded percussion',
		'Percussions enregistrées',
		'percussion',
		undefined,
		{
			dry: ['hand percussion', 0],
			room: ['hand percussion in a small room', 0, { fx: [room('small')] }]
		},
		HAND
	),
	recorded('rec-timpani', 'Timpani', 'Timbales', 'percussion', [38, 60], {
		timpani: ['timpani (38 to 60)', 47, { fx: [room('hall', 0.5)] }]
	})
];
