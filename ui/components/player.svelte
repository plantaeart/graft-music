<script lang="ts">
	import {
		BaseAccordion,
		BaseAlert,
		BaseBadge,
		BaseButton,
		BaseCard,
		BaseSelect,
		BaseSlider,
		type AfeContext
	} from '$afe';
	import {
		DEFAULT_CYCLES,
		attachVisuals,
		exportWav,
		getSampleMode,
		player,
		setSampleMode,
		setSpeed
	} from '../lib/engine.ts';
	import { SAMPLE_MODES, needsNetwork, resolveSampleMode } from '../lib/samples.ts';
	import { parseTrack } from '../lib/track.ts';

	let { props, afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();

	const track = $derived(parseTrack(props));
	const mine = $derived(track !== null && $player.id === track.code);
	const playing = $derived(mine && $player.playing);

	let mode = $state(getSampleMode());
	let speed = $state(1);
	let busy = $state(false);
	let scope = $state<HTMLCanvasElement>();
	let roll = $state<HTMLCanvasElement>();

	const modeLabel: Record<string, string> = {
		synths: 'music.player.sourceSynths',
		bundled: 'music.player.sourceBundled',
		cdn: 'music.player.sourceCdn'
	};

	$effect(() => setSampleMode(resolveSampleMode(mode)));
	$effect(() => {
		if (playing) setSpeed(speed);
	});
	$effect(() => {
		if (!playing || !scope || !roll) return;
		const off = attachVisuals(scope, roll);
		return () => {
			off();
			for (const c of [scope, roll]) c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
		};
	});

	async function download() {
		if (!track) return;
		busy = true;
		try {
			const name = track.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'track';
			await exportWav(track.code, track.cycles ?? DEFAULT_CYCLES, name);
		} catch (e) {
			afe.toast(e instanceof Error ? e.message : String(e), { tone: 'danger' });
		} finally {
			busy = false;
		}
	}
</script>

{#if !track}
	<BaseAlert tone="warning">{afe.t('music.player.invalid')}</BaseAlert>
{:else}
	<BaseCard>
		<div class="head">
			<strong>{track.title}</strong>
			<BaseBadge>{afe.t('music.player.fromAssistant')}</BaseBadge>
		</div>

		<div class="controls">
			<BaseButton
				variant="primary"
				icon={playing ? 'square' : 'play'}
				onclick={() => player.toggle({ id: track.code, title: track.title, code: track.code })}
			>
				{playing ? afe.t('music.player.stop') : afe.t('music.player.play')}
			</BaseButton>
			<BaseSlider label={afe.t('music.player.speed')} bind:value={speed} min={0.5} max={2} step={0.05} showValue />
			<BaseSelect
				label={afe.t('music.player.source')}
				options={SAMPLE_MODES.map((m) => ({ value: m, label: afe.t(modeLabel[m]) }))}
				bind:value={mode}
			/>
		</div>

		{#if needsNetwork(resolveSampleMode(mode))}
			<BaseAlert tone="info">{afe.t('music.player.onlineNotice')}</BaseAlert>
		{/if}
		{#if mine && $player.error}
			<BaseAlert tone="danger">{$player.error}</BaseAlert>
		{/if}

		{#if playing}
			<div class="visuals">
				<canvas bind:this={scope} width="600" height="90" aria-label="Oscilloscope"></canvas>
				<canvas bind:this={roll} width="600" height="140" aria-label="Piano roll"></canvas>
			</div>
		{/if}

		<BaseAccordion>
			{#snippet summary()}{afe.t('music.player.code')}{/snippet}
			<pre>{track.code}</pre>
		</BaseAccordion>

		<div class="export">
			<BaseButton variant="secondary" icon="arrow-down-to-line" loading={busy} onclick={download}>
				{afe.t('music.player.download')}
			</BaseButton>
			<small>{afe.t('music.player.downloadHint', { cycles: track.cycles ?? DEFAULT_CYCLES })}</small>
		</div>
	</BaseCard>
{/if}

<style>
	.head,
	.controls,
	.export {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-block: 0.5rem;
	}
	.head strong {
		color: var(--afe-fg);
	}
	.visuals canvas {
		display: block;
		width: 100%;
		margin-block: 0.25rem;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
		background: var(--afe-surface);
	}
	pre {
		max-height: 16rem;
		overflow: auto;
		margin: 0;
		color: var(--afe-fg);
		white-space: pre-wrap;
	}
	small {
		color: var(--afe-muted);
	}
</style>
