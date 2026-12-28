<script lang="ts">
	import { BaseAlert, BaseButton, type AfeContext } from '$afe';
	import { askForSoundfont, hasSoundfont } from '../lib/folder.ts';
	import { message } from '../lib/session.ts';

	// Shown only while no folder holds the SoundFont. `onchange`: a folder may have been added. `compact`: one line,
	// where the editor needs its height.
	let { afe, missing = $bindable(false), compact = false, onchange }: { afe: AfeContext; missing?: boolean; compact?: boolean; onchange?: () => void } = $props();

	const look = async () => (missing = !(await hasSoundfont(afe)));

	async function run(action: () => Promise<unknown>) {
		try {
			await action();
			await look();
			onchange?.();
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}
	$effect(() => {
		look().catch((e) => afe.toast(message(e), { tone: 'danger' }));
	});

	const download = () =>
		askForSoundfont(afe, {
			text: (folder) => afe.t('music.soundfontPrompt', { folder }),
			// read by the assistant alone
			note: (folder) =>
				`Graft graft-music, skill afe-music: run \`node grafts/graft-music/.agents/skills/afe-music/scripts/download-soundfont.ts "${folder}"\`. It downloads 40 MB, checks it and puts the license beside it. Then tell the user to go back to Music maker.`
		});
</script>

{#if missing}
	<BaseAlert tone="info" title={compact ? undefined : afe.t('music.soundfontTitle')}>
		<div class="body">
			{#if !compact}<p>{afe.t('music.soundfontText')}</p>{/if}
			<div class="row">
				{#if compact}<span>{afe.t('music.soundfontTitle')}</span>{/if}
				<BaseButton size="sm" variant="primary" icon="sparkles" onclick={() => run(download)}>{afe.t('music.soundfontDownload')}</BaseButton>
				<BaseButton size="sm" icon="folder-open" onclick={() => run(() => afe.files.request())}>{afe.t('music.grant')}</BaseButton>
				<BaseButton size="sm" icon="refresh-cw" onclick={() => run(look)}>{afe.t('music.soundfontCheck')}</BaseButton>
			</div>
		</div>
	</BaseAlert>
{/if}

<style>
	/* the alert keeps line breaks as typed: not ours */
	.body {
		white-space: normal;
	}
	p {
		margin: 0 0 0.5rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
</style>
