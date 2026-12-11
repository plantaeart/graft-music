<script lang="ts">
	import { BaseButton, type AfeContext, type OutputFile } from '$afe';
	import { player } from '../lib/engine.ts';
	import { listTracks, remixPrompt, type TrackFile } from '../lib/library.ts';
	import { parseTrack } from '../lib/track.ts';

	// `chat`: only the open chat's tracks (the Toolbox tool); else every chat's (the sidebar page).
	let { afe, chat = false }: { afe: AfeContext; chat?: boolean } = $props();

	let files = $state<OutputFile[]>([]);
	const tracks = $derived(listTracks(files));

	const load = async () => (files = await afe.outputs(chat ? afe.chatId() : undefined));
	$effect(() => {
		load();
	});

	async function codeOf(t: TrackFile): Promise<string> {
		const res = await fetch(afe.fileUrl(t.path));
		const track = parseTrack({ code: await res.text() });
		if (!res.ok || !track) throw new Error(afe.t('music.library.badFile'));
		return track.code;
	}

	const fail = (e: unknown) => afe.toast(e instanceof Error ? e.message : String(e), { tone: 'danger' });

	async function toggle(t: TrackFile) {
		try {
			await player.toggle({ id: t.path, title: t.title, code: await codeOf(t) });
		} catch (e) {
			fail(e);
		}
	}

	async function remix(t: TrackFile) {
		try {
			afe.send(remixPrompt({ title: t.title, path: t.name, code: await codeOf(t) }));
		} catch (e) {
			fail(e);
		}
	}
</script>

<BaseButton variant="ghost" icon="refresh-cw" onclick={load}>{afe.t('music.library.refresh')}</BaseButton>

<ul>
	{#each tracks as t (t.path)}
		{@const playing = $player.id === t.path && $player.playing}
		<li>
			<span class="title">{t.title}</span>
			<BaseButton size="sm" icon={playing ? 'square' : 'play'} onclick={() => toggle(t)}>
				{playing ? afe.t('music.library.stop') : afe.t('music.library.play')}
			</BaseButton>
			<BaseButton size="sm" variant="secondary" icon="sparkles" onclick={() => remix(t)}>
				{afe.t('music.library.remix')}
			</BaseButton>
		</li>
	{:else}
		<li class="empty">{afe.t('music.library.empty')}</li>
	{/each}
</ul>

<style>
	ul {
		list-style: none;
		margin: 0.5rem 0 0;
		padding: 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0;
		border-bottom: 1px solid var(--afe-border);
	}
	.title {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--afe-fg);
	}
	.empty {
		color: var(--afe-muted);
	}
</style>
