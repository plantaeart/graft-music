<script lang="ts">
	import { BaseButton, type AfeContext } from '$afe';
	import { player } from '../lib/audio.ts';

	let { afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();
</script>

<div class="row">
	<span class:idle={!$player.playing}>
		{$player.playing ? $player.title : afe.t('music.idle')}
	</span>
	{#if $player.playing}
		<BaseButton size="sm" icon="square" onclick={() => player.stop()}>{afe.t('music.stop')}</BaseButton>
	{/if}
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--afe-fg);
	}
	.idle {
		color: var(--afe-muted);
	}
</style>
