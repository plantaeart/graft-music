// The closed lists of kinds: what an instrument does in a song, and what a piece of a drum or percussion instrument is.
// A kind is a role, not a family: one instrument can serve several roles, and a song needs only some of them.
import type { Text } from './model.ts';

export const KINDS = {
	drums: {
		name: { en: 'Drums', fr: 'Batterie' },
		role: {
			en: 'Keeps the beat: kick, snare, hats, toms and cymbals.',
			fr: 'Marque le temps : grosse caisse, caisse claire, charlestons, toms et cymbales.'
		}
	},
	percussion: {
		name: { en: 'Percussion', fr: 'Percussions' },
		role: {
			en: 'Adds drive between the beats: shakers, tambourine, congas, bongos, cowbell, woodblocks.',
			fr: 'Ajoute du mouvement entre les temps : maracas, tambourin, congas, bongos, cloche, blocs de bois.'
		}
	},
	bass: {
		name: { en: 'Bass', fr: 'Basse' },
		role: {
			en: 'The low foundation: follows the chord roots and locks with the kick.',
			fr: 'Les fondations : suit les fondamentales des accords et se cale sur la grosse caisse.'
		}
	},
	chords: {
		name: { en: 'Chords', fr: 'Accords' },
		role: {
			en: 'Plays the harmony with rhythm: chords, stabs and arpeggios.',
			fr: 'Joue l’harmonie avec du rythme : accords, appuis et arpèges.'
		}
	},
	lead: {
		name: { en: 'Lead', fr: 'Mélodie' },
		role: {
			en: 'Carries the melody, the part the listener remembers.',
			fr: 'Porte la mélodie, la partie dont on se souvient.'
		}
	},
	pad: {
		name: { en: 'Pad', fr: 'Nappe' },
		role: {
			en: 'Sustains chords or a texture under the other parts.',
			fr: 'Tient des accords ou une texture sous les autres parties.'
		}
	},
	fx: {
		name: { en: 'Effects', fr: 'Effets' },
		role: {
			en: 'Marks transitions and adds colour: risers, sweeps, impacts, noise.',
			fr: 'Marque les transitions et colore : montées, balayages, impacts, souffle.'
		}
	}
} as const satisfies Record<string, { name: Text; role: Text }>;

export type Kind = keyof typeof KINDS;

export const PIECE_KINDS = {
	kick: {
		name: { en: 'Kick', fr: 'Grosse caisse' },
		role: { en: 'The low thump that marks the strong beats.', fr: 'Le coup grave qui marque les temps forts.' }
	},
	snare: {
		name: { en: 'Snare', fr: 'Caisse claire' },
		role: { en: 'The backbeat: the sharp hit on beats 2 and 4.', fr: 'Le contretemps : le coup sec sur les temps 2 et 4.' }
	},
	hat: {
		name: { en: 'Hi-hat', fr: 'Charleston' },
		role: { en: 'The ticking subdivision, closed or open.', fr: 'La subdivision qui tic-tac, fermé ou ouvert.' }
	},
	tom: {
		name: { en: 'Tom', fr: 'Tom' },
		role: { en: 'Tuned drums for fills.', fr: 'Des fûts accordés pour les roulements.' }
	},
	cymbal: {
		name: { en: 'Cymbal', fr: 'Cymbale' },
		role: {
			en: 'Crash, ride, china and splash: accents and long washes.',
			fr: 'Crash, ride, chine et splash : accents et longs washs.'
		}
	},
	perc: {
		name: { en: 'Percussion', fr: 'Percussion' },
		role: {
			en: 'Any other struck piece: clap, rim, shaker, tambourine, cowbell, conga, bongo, woodblock, triangle.',
			fr: 'Toute autre pièce frappée : clap, cerclage, maracas, tambourin, cloche, conga, bongo, bloc de bois, triangle.'
		}
	}
} as const satisfies Record<string, { name: Text; role: Text }>;

export type PieceKind = keyof typeof PIECE_KINDS;
