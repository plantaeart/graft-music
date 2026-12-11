export const SAMPLE_MODES = ['synths', 'cdn', 'bundled'] as const;
export type SampleMode = (typeof SAMPLE_MODES)[number];

export const resolveSampleMode = (v: unknown): SampleMode =>
	SAMPLE_MODES.find((m) => m === v) ?? 'synths';

export const needsNetwork = (mode: SampleMode): boolean => mode === 'cdn';

/** Sample maps of the online mode (the ones strudel.cc loads: dirt-samples, drum machines, piano). */
export const CDN_SAMPLE_MAPS = [
	'https://raw.githubusercontent.com/felixroos/dough-samples/main/Dirt-Samples.json',
	'https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json',
	'https://raw.githubusercontent.com/felixroos/dough-samples/main/piano.json'
];
