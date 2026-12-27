// What the editor holds while the user looks at another page.
import type { History } from './edit.ts';
import type { SongFile } from './folder.ts';

export const session: { history?: History; file?: SongFile; saved?: string } = {};

/** The text of a failed call, for a toast. */
export const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export const NO_SOUNDFONT = 'no-soundfont';
