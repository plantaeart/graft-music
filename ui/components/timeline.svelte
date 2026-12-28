<script lang="ts">
	import { BaseButton, type AfeContext } from '$afe';
	import { blocks, trackKey } from '../lib/edit.ts';
	import { songSteps, stepSeconds } from '../../core/render.ts';
	import { LIMITS, type Song } from '../../core/song.ts';

	// Every track is its own line of blocks, as wide as they last. Positions (`cursor`, `head`) are in steps.
	let {
		afe,
		song,
		names,
		track,
		cell,
		cursor,
		head,
		looped,
		muted,
		solo,
		onselect,
		onseek,
		onadd,
		onaddtrack,
		onrepeat,
		onmute,
		onsolo
	}: {
		afe: AfeContext;
		song: Song;
		names: string[];
		track: number;
		cell: number;
		cursor: number;
		head: number | undefined;
		looped: { track: number; at: number } | undefined;
		muted: ReadonlySet<string>;
		solo: ReadonlySet<string>;
		onselect: (track: number, cell?: number) => void;
		onseek: (step: number) => void;
		onadd: (track: number) => void;
		onaddtrack: () => void;
		onrepeat: () => void;
		onmute: (key: string) => void;
		onsolo: (key: string) => void;
	} = $props();

	const BAR = 16;
	const PX = 6; // one step
	const lanes = $derived(song.tracks.map((_, i) => blocks(song, i)));
	const bars = $derived(Math.ceil(songSteps(song) / BAR));
	let box = $state<HTMLDivElement>();

	function time(step: number): string {
		const seconds = Math.floor(step * stepSeconds(song.bpm));
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}
	const headWidth = () => box!.querySelector<HTMLElement>('.head')!.offsetWidth;

	// the selected block stays in view: a new one, a new track
	const length = $derived(lanes[track]?.length);
	$effect(() => {
		track;
		cell;
		length;
		const on = box?.querySelector<HTMLElement>('.block.on');
		if (!box || !on) return;
		const left = on.offsetLeft - headWidth();
		const right = on.offsetLeft + on.offsetWidth + 48; // the + after it
		if (left < box.scrollLeft) box.scrollLeft = left;
		else if (right > box.scrollLeft + box.clientWidth) box.scrollLeft = Math.min(left, right - box.clientWidth);
		const line = on.parentElement!;
		const top = line.offsetTop - box.querySelector<HTMLElement>('.ruler')!.offsetHeight;
		const bottom = line.offsetTop + line.offsetHeight + box.querySelector<HTMLElement>('.foot')!.offsetHeight - box.clientHeight;
		if (top < box.scrollTop) box.scrollTop = top;
		else if (bottom > box.scrollTop) box.scrollTop = bottom;
	});
	// the timeline turns the page when the playhead leaves it
	$effect(() => {
		if (head === undefined || !box) return;
		const x = head * PX;
		if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - headWidth()) box.scrollLeft = x;
	});
</script>

<div class="timeline" role="group" aria-label={afe.t('music.timeline')} style="--px: {PX}px" bind:this={box}>
	<div class="content">
		<div class="line ruler">
			<span class="head"></span>
			{#each { length: bars }, b (b)}
				{@const label = afe.t('music.fromBar', { bar: b + 1, time: time(b * BAR) })}
				<button type="button" class="bar" style="--steps: {BAR}" aria-label={label} title={label} onclick={() => onseek(b * BAR)}>{time(b * BAR)}</button>
			{/each}
		</div>
		{#each song.tracks as _, i (i)}
			{@const key = trackKey(song, i)}
			<div class="line">
				<span class="head">
					<button type="button" class="name" class:on={i === track} title={names[i]} onclick={() => onselect(i)}>{names[i]}</button>
					<button type="button" class="flag" aria-pressed={muted.has(key)} aria-label={afe.t('music.mute', { track: names[i] })} title={afe.t('music.mute', { track: names[i] })} onclick={() => onmute(key)}>M</button>
					<button type="button" class="flag" aria-pressed={solo.has(key)} aria-label={afe.t('music.solo', { track: names[i] })} title={afe.t('music.solo', { track: names[i] })} onclick={() => onsolo(key)}>S</button>
				</span>
				{#each lanes[i] as block, c (c)}
					{@const loop = looped?.track === i && looped.at === c}
					<button
						type="button"
						class="block"
						class:silent={!block.name}
						class:on={i === track && c === cell}
						class:loop
						style="--steps: {block.steps}"
						aria-pressed={i === track && c === cell}
						aria-label={afe.t(loop ? 'music.cellLooping' : 'music.cell', { track: names[i], bar: c + 1, pattern: block.name ?? afe.t('music.silent') })}
						onclick={() => onselect(i, c)}>{loop ? '⟳ ' : ''}{block.name ?? '–'}</button
					>
				{/each}
				<button type="button" class="add" disabled={lanes[i].length >= LIMITS.order} aria-label={afe.t('music.addBlock', { track: names[i] })} title={afe.t('music.addBlock', { track: names[i] })} onclick={() => onadd(i)}>+</button>
			</div>
		{/each}
		<span class="mark cursor" style="--steps: {cursor}"></span>
		{#if head !== undefined}<span class="mark playing" style="--steps: {head}"></span>{/if}
	</div>
	<div class="foot">
		<BaseButton size="sm" variant="ghost" icon="plus" disabled={song.tracks.length >= LIMITS.tracks || song.instruments.length >= LIMITS.instruments} onclick={onaddtrack}>{afe.t('music.addTrack')}</BaseButton>
		<BaseButton size="sm" variant="ghost" icon="copy" disabled={lanes.some((l) => l.length >= LIMITS.order)} onclick={onrepeat}>{afe.t('music.repeatEnd')}</BaseButton>
	</div>
</div>

<style>
	.timeline {
		--head: 12rem;
		position: relative;
		flex: none;
		max-height: 13.5rem;
		overflow: auto;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
	}
	.content {
		position: relative;
		width: max-content;
		min-width: 100%;
	}
	.line {
		display: flex;
		align-items: stretch;
		margin-block-end: 2px;
	}
	.ruler {
		position: sticky;
		top: 0;
		z-index: 3;
		background: var(--afe-bg);
	}
	.foot {
		position: sticky;
		bottom: 0;
		left: 0;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		/* the room below is for a scrollbar drawn over the content */
		padding: 2px 2px 0.9rem;
		background: var(--afe-bg);
	}
	.head {
		position: sticky;
		left: 0;
		z-index: 2;
		display: flex;
		flex: none;
		gap: 2px;
		width: var(--head);
		padding-inline-end: 2px;
		background: var(--afe-bg);
	}
	button {
		padding: 0.2rem 0.4rem;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
		background: none;
		color: var(--afe-fg);
		font: inherit;
		cursor: pointer;
	}
	button:disabled {
		color: var(--afe-muted);
		cursor: default;
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bar,
	.block {
		flex: none;
		box-sizing: border-box;
		width: calc(var(--px) * var(--steps));
		overflow: hidden;
		text-align: left;
		white-space: nowrap;
	}
	.bar {
		border-width: 0 0 0 1px;
		border-radius: 0;
		color: var(--afe-muted);
		font-size: 0.75rem;
	}
	.block {
		background: var(--afe-surface);
	}
	.block.silent {
		border-style: dashed;
		background: none;
		color: var(--afe-muted);
	}
	.add {
		flex: none;
		margin-inline-start: 4px;
		min-width: 2rem;
	}
	button.on {
		border-color: var(--afe-accent);
		box-shadow: inset 0 0 0 2px var(--afe-accent);
	}
	button.loop {
		outline: 2px dashed var(--afe-accent);
		outline-offset: -4px;
	}
	.flag[aria-pressed='true'] {
		background: var(--afe-accent);
		color: var(--afe-bg);
	}
	/* under the sticky names, over the blocks */
	.mark {
		position: absolute;
		top: 0;
		bottom: 0;
		left: calc(var(--head) + var(--px) * var(--steps));
		z-index: 1;
		width: 2px;
		pointer-events: none;
	}
	.cursor {
		background: var(--afe-muted);
	}
	.playing {
		background: var(--afe-accent);
	}
	@media (max-width: 640px) {
		.timeline {
			--head: 8.5rem;
		}
	}
</style>
