export const MAX_CODE = 20000;
export const MAX_CYCLES = 64;

export type Track = { title: string; code: string; cycles?: number };

/** Props of an `afe:player` block come from the assistant: check them before use. */
export function parseTrack(props: unknown): Track | null {
	if (typeof props !== 'object' || props === null || Array.isArray(props)) return null;
	const p = props as Record<string, unknown>;
	if (typeof p.code !== 'string' || !p.code.trim() || p.code.length > MAX_CODE) return null;
	const title = typeof p.title === 'string' ? p.title.trim() : '';
	const c = p.cycles;
	const cycles = Number.isInteger(c) && (c as number) > 0 && (c as number) <= MAX_CYCLES ? (c as number) : undefined;
	return { title: title || 'Untitled', code: p.code, ...(cycles && { cycles }) };
}
