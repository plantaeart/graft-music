<script lang="ts">
	import { BaseButton, BaseSelect, type AfeContext } from '$afe';
	import { getInstrument } from '../../core/instruments/index.ts';
	import { NOTE_NAMES, SCALES, type Song } from '../../core/song.ts';

	let {
		afe,
		song,
		pattern,
		engine,
		ontoggle,
		onsteps
	}: {
		afe: AfeContext;
		song: Song;
		pattern: string | null;
		engine: string;
		ontoggle: (step: number, pitch: number, length: number) => void;
		onsteps: (steps: number) => void;
	} = $props();

	const ROWS = 24;
	let length = $state('2');
	let shift = $state(0); // octaves the user scrolled

	const pieces = $derived(getInstrument(engine)!.pieces);
	const steps = $derived(pattern ? song.patterns[pattern].steps : 16);
	const notes = $derived(pattern ? song.patterns[pattern].notes : []);
	// the two octaves around what the pattern plays, else around middle C
	const low = $derived.by(() => {
		const range = getInstrument(engine)!.range;
		const middle = notes.length ? notes.map((n) => n[2]).sort((a, b) => a - b)[notes.length >> 1] : range ? (range[0] + range[1]) / 2 : 60;
		return Math.max(0, Math.min(127 - ROWS, Math.floor(middle / 12 - 1 + shift) * 12));
	});
	const inScale = $derived(new Set<number>(SCALES[song.scale as keyof typeof SCALES].map((s) => (s + NOTE_NAMES.indexOf(song.key)) % 12)));
	const rows = $derived(
		pieces
			? pieces.map((p) => ({ pitch: p.midi, label: p.name[afe.locale() === 'fr' ? 'fr' : 'en'], scale: true }))
			: Array.from({ length: ROWS }, (_, i) => low + ROWS - 1 - i).map((pitch) => ({
					pitch,
					label: `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`,
					scale: inScale.has(pitch % 12)
				}))
	);
	/** `start` or `held` for every cell a note covers. */
	const cells = $derived(new Map(notes.flatMap(([at, len, pitch]) => Array.from({ length: len }, (_, i) => [`${pitch}:${at + i}`, i ? 'held' : 'start'] as const))));
</script>

<div class="row">
	<BaseSelect label={afe.t('music.noteLength')} options={['1', '2', '3', '4', '6', '8', '12', '16'].map((n) => ({ value: n, label: n }))} bind:value={length} />
	<BaseSelect
		label={afe.t('music.steps')}
		options={[...new Set([12, 16, 24, 32, 48, 64, steps])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) }))}
		bind:value={() => String(steps), (v) => Number(v) !== steps && onsteps(Number(v))}
	/>
	{#if !pieces}
		<BaseButton size="sm" variant="ghost" onclick={() => shift++}>{afe.t('music.higher')}</BaseButton>
		<BaseButton size="sm" variant="ghost" onclick={() => shift--}>{afe.t('music.lower')}</BaseButton>
	{/if}
</div>

<div class="grid" role="group" aria-label={afe.t('music.notes')} style="--steps: {steps}">
	{#each rows as row (row.pitch)}
		<span class="name" class:out={!row.scale}>{row.label}</span>
		{#each { length: steps }, step (step)}
			{@const state = cells.get(`${row.pitch}:${step}`)}
			<button
				type="button"
				class={state}
				class:out={!row.scale}
				class:beat={step % 4 === 0}
				aria-pressed={!!state}
				aria-label={afe.t('music.note', { note: row.label, step: step + 1 })}
				onclick={() => ontoggle(step, row.pitch, pieces ? 1 : Number(length))}
			></button>
		{/each}
	{/each}
</div>

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem;
		margin-block: 0.5rem;
	}
	.grid {
		display: grid;
		grid-template-columns: max-content repeat(var(--steps), minmax(1.1rem, 1fr));
		gap: 1px;
		max-height: 24rem;
		overflow: auto;
		padding: 2px;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
	}
	.name {
		position: sticky;
		left: 0;
		z-index: 1;
		padding-inline-end: 0.5rem;
		background: var(--afe-surface);
		color: var(--afe-fg);
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.name.out {
		color: var(--afe-muted);
	}
	button {
		min-height: 1.1rem;
		padding: 0;
		border: 1px solid var(--afe-border);
		background: var(--afe-surface);
		cursor: pointer;
	}
	button.out {
		opacity: 0.6;
	}
	button.beat {
		border-left: 2px solid var(--afe-muted);
	}
	button.start,
	button.held {
		background: var(--afe-accent);
		opacity: 1;
	}
	button.held {
		border-left-color: var(--afe-accent);
	}
</style>
