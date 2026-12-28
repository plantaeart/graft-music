<script lang="ts">
	import { BaseButton, BaseDialog, type AfeContext } from '$afe';

	let { afe }: { afe: AfeContext } = $props();
	let open = $state(false);
	const PARTS = ['track', 'block', 'pattern', 'build', 'listen', 'sounds', 'keys', 'assistant'];
</script>

<BaseButton variant="ghost" icon="circle-question-mark" label={afe.t('music.help.title')} onclick={() => (open = true)} />

<BaseDialog bind:open title={afe.t('music.help.title')} size="lg">
	<p>{afe.t('music.help.intro')}</p>
	<dl>
		{#each PARTS as part (part)}
			<dt>{afe.t(`music.help.${part}Title`)}</dt>
			<dd>{afe.t(`music.help.${part}`)}</dd>
		{/each}
	</dl>
</BaseDialog>

<style>
	p,
	dl {
		color: var(--afe-fg);
	}
	dt {
		margin-top: 0.75rem;
		font-weight: bold;
	}
	dd {
		margin: 0.25rem 0 0;
	}
</style>
