<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { BaseButton, BaseSelect, type AfeContext } from '$afe';
	import { gridRange } from '../lib/edit.ts';
	import { getInstrument } from '../../core/instruments/index.ts';
	import { NOTE_NAMES, SCALES, type Song } from '../../core/song.ts';

	let {
		afe,
		song,
		pattern,
		engine,
		view,
		actions,
		ontoggle,
		onsteps
	}: {
		afe: AfeContext;
		song: Song;
		pattern: string | null;
		engine: string;
		/** Which block is shown: the rows are chosen and scrolled to anew only when it changes. */
		view: string;
		/** What can be done with the block, first in the row of controls. */
		actions: Snippet;
		ontoggle: (step: number, pitch: number, length: number) => void;
		onsteps: (steps: number) => void;
	} = $props();

	let length = $state('2');
	let grid = $state<HTMLDivElement>();
	let focus = $state({ row: 0, step: 0 }); // the one cell Tab reaches; arrows move it

	const pieces = $derived(getInstrument(engine)!.pieces);
	const steps = $derived(pattern ? song.patterns[pattern].steps : 16);
	const notes = $derived(pattern ? song.patterns[pattern].notes : []);
	const pitches = $derived(notes.map((n) => n[2]));
	/** Chosen for the block; Higher and Lower widen it. */
	let range = $derived.by(() => {
		view;
		const inst = getInstrument(engine)!;
		// untracked: a note put in must not move the rows under the pointer
		return untrack(() => gridRange(pitches, inst.range));
	});
	// a note from undo may lie outside: the rows only ever grow to show it
	const lo = $derived(pitches.length ? Math.min(range.lo, Math.floor(Math.min(...pitches) / 12) * 12) : range.lo);
	const hi = $derived(pitches.length ? Math.max(range.hi, Math.min(128, (Math.floor(Math.max(...pitches) / 12) + 1) * 12)) : range.hi);
	const inScale = $derived(new Set<number>(SCALES[song.scale as keyof typeof SCALES].map((s) => (s + NOTE_NAMES.indexOf(song.key)) % 12)));
	const rows = $derived(
		pieces
			? pieces.map((p) => ({ pitch: p.midi, label: p.name[afe.locale() === 'fr' ? 'fr' : 'en'], scale: true }))
			: Array.from({ length: hi - lo }, (_, i) => hi - 1 - i).map((pitch) => ({
					pitch,
					label: `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`,
					scale: inScale.has(pitch % 12)
				}))
	);
	/** `start` or `held` for every cell a note covers. */
	const cells = $derived(new Map(notes.flatMap(([at, len, pitch]) => Array.from({ length: len }, (_, i) => [`${pitch}:${at + i}`, i ? 'held' : 'start'] as const))));
	const tabRow = $derived(Math.min(focus.row, rows.length - 1));
	const tabStep = $derived(Math.min(focus.step, steps - 1));

	// another block: show its notes in the middle of the grid
	$effect(() => {
		view;
		engine;
		if (!grid) return;
		const on = grid.querySelectorAll<HTMLElement>('.start');
		const rowOf = (el: HTMLElement) => Number(el.dataset.at!.split(':')[0]);
		const found = [...on].map(rowOf);
		const middle = found.length ? Math.round((Math.min(...found) + Math.max(...found)) / 2) : untrack(() => (pieces ? 0 : rows.length >> 1));
		const cell = grid.querySelector<HTMLElement>(`[data-at="${middle}:0"]`);
		if (cell) grid.scrollTop = cell.offsetTop - grid.clientHeight / 2;
		focus = { row: middle, step: 0 };
	});

	async function widen(up: boolean) {
		range = up ? { lo, hi: Math.min(128, hi + 12) } : { lo: Math.max(0, lo - 12), hi };
		await tick();
		grid!.scrollTop = up ? 0 : grid!.scrollHeight;
	}

	function move(event: KeyboardEvent) {
		const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
		if (!by) return;
		event.preventDefault();
		focus = { row: Math.max(0, Math.min(rows.length - 1, tabRow + by[0])), step: Math.max(0, Math.min(steps - 1, tabStep + by[1])) };
		grid!.querySelector<HTMLElement>(`[data-at="${focus.row}:${focus.step}"]`)?.focus();
	}
</script>

<div class="row">
	{@render actions()}
	{#if !pieces}
		<BaseSelect label={afe.t('music.noteLength')} options={['1', '2', '3', '4', '6', '8', '12', '16'].map((n) => ({ value: n, label: n }))} bind:value={length} />
	{/if}
	<BaseSelect
		label={afe.t('music.steps')}
		options={[...new Set([12, 16, 24, 32, 48, 64, steps])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) }))}
		bind:value={() => String(steps), (v) => Number(v) !== steps && onsteps(Number(v))}
	/>
	{#if !pieces}
		<BaseButton variant="ghost" icon="arrow-up" label={afe.t('music.higher')} disabled={hi >= 128} onclick={() => widen(true)} />
		<BaseButton variant="ghost" icon="arrow-down" label={afe.t('music.lower')} disabled={lo <= 0} onclick={() => widen(false)} />
	{/if}
</div>

{#if !notes.length}<p class="hint">{afe.t('music.emptyGrid')}</p>{/if}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="grid" role="group" aria-label={afe.t('music.notes')} style="--steps: {steps}" bind:this={grid} onkeydown={move}>
	{#each rows as row, r (row.pitch)}
		<span class="name" class:out={!row.scale}>{row.label}</span>
		{#each { length: steps }, step (step)}
			{@const state = cells.get(`${row.pitch}:${step}`)}
			<button
				type="button"
				class={state}
				class:out={!row.scale}
				class:beat={step % 4 === 0}
				data-at="{r}:{step}"
				tabindex={r === tabRow && step === tabStep ? 0 : -1}
				aria-pressed={!!state}
				aria-label={afe.t('music.note', { note: row.label, step: step + 1 })}
				onfocus={() => (focus = { row: r, step })}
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
	}
	.hint {
		margin: 0;
		color: var(--afe-muted);
		font-size: 0.85rem;
	}
	.grid {
		position: relative;
		display: grid;
		grid-template-columns: max-content repeat(var(--steps), minmax(1.1rem, 1fr));
		gap: 1px;
		flex: 1;
		align-content: start;
		min-height: 15rem;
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
	/* a note reads as one bar: a marked start, then cells joined to it */
	button.start,
	button.held {
		border-color: var(--afe-accent);
		background: var(--afe-accent);
		opacity: 1;
	}
	button.start {
		border-left: 4px solid var(--afe-fg);
	}
	button.held {
		margin-left: -1px;
		border-left: 0;
	}
	button:focus-visible {
		outline: 2px solid var(--afe-fg);
		outline-offset: -2px;
	}
	/* fingers need bigger cells */
	@media (max-width: 640px) {
		.grid {
			grid-template-columns: max-content repeat(var(--steps), minmax(1.6rem, 1fr));
		}
		button {
			min-height: 1.7rem;
		}
	}
</style>
