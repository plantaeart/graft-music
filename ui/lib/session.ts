// What the editor holds while the user looks at another page.
import { formatSong } from '../../core/song.ts';
import type { History } from './edit.ts';
import type { SongFile } from './folder.ts';

export const session: {
	history?: History;
	file?: SongFile;
	saved?: string;
	/** The tracks muted or soloed (`trackKey`), and the block being looped. */
	muted?: Set<string>;
	solo?: Set<string>;
	looped?: { track: number; at: number };
	/** The selected block and where Play starts. */
	track?: number;
	cell?: number;
	cursor?: number;
} = {};

/** Changes that leaving would lose: a new song nobody touched has none. */
export const unsaved = ({ history, saved, file }: typeof session = session): boolean => !!history && formatSong(history.now) !== saved && (!!file || history.past.length > 0);

/** The text of a failed call, for a toast. */
export const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export const NO_SOUNDFONT = 'no-soundfont';
