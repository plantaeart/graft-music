export const SAMPLE_MODES = ['synths', 'cdn', 'bundled'] as const;
export type SampleMode = (typeof SAMPLE_MODES)[number];

export const resolveSampleMode = (v: unknown): SampleMode =>
	SAMPLE_MODES.find((m) => m === v) ?? 'synths';

export const needsNetwork = (mode: SampleMode): boolean => mode === 'cdn';
