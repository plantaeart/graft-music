<script lang="ts">
	import { BaseBadge, BaseButton, type AfeContext } from '$afe';
	import { player } from '../lib/audio.ts';
	import { listSongs, readSong, soundfont, titled, type SongFile } from '../lib/folder.ts';
	import { message, NO_SOUNDFONT } from '../lib/session.ts';

	// `chat`: only the open chat's songs (the Toolbox tool). `onopen`: offer to edit a song.
	let { afe, chat = false, onopen }: { afe: AfeContext; chat?: boolean; onopen?: (file: SongFile) => void } = $props();

	let songs = $state<SongFile[]>([]);
	let loading = $state(true);

	export async function load() {
		loading = true;
		try {
			const found = await listSongs(afe, chat ? afe.chatId() : undefined);
			songs = found; // shown under their file names while the titles are read
			songs = await titled(afe, found);
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		} finally {
			loading = false;
		}
	}
	$effect(() => {
		load();
	});

	const idOf = (f: SongFile) => `${f.root ?? f.url}:${f.path}`;

	async function toggle(f: SongFile) {
		try {
			await player.toggle({ id: idOf(f), title: f.title, song: await readSong(afe, f), soundfont: () => soundfont(afe) });
			const { error } = player.get();
			if (error) afe.toast(error === NO_SOUNDFONT ? afe.t('music.noSoundfont') : error, { tone: 'danger' });
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}

	const remix = (f: SongFile) => afe.send(afe.t('music.remixPrompt', { title: f.title, path: f.path }));
</script>

<BaseButton variant="ghost" icon="refresh-cw" {loading} onclick={load}>{afe.t('music.refresh')}</BaseButton>

<ul>
	{#each songs as f (idOf(f))}
		{@const playing = $player.id === idOf(f) && $player.playing}
		{@const preparing = $player.id === idOf(f) && $player.preparing}
		<li>
			<span class="title">{f.title} <small>{f.path}</small></span>
			{#if !f.root}<BaseBadge>{afe.t('music.fromChat')}</BaseBadge>{/if}
			<BaseButton size="sm" icon={playing || preparing ? 'square' : 'play'} onclick={() => toggle(f)}>
				{afe.t(preparing ? 'music.preparing' : playing ? 'music.stop' : 'music.play')}
			</BaseButton>
			{#if onopen}
				<BaseButton size="sm" variant="secondary" onclick={() => onopen(f)}>{afe.t('music.edit')}</BaseButton>
			{/if}
			<BaseButton size="sm" variant="ghost" icon="sparkles" onclick={() => remix(f)}>{afe.t('music.remix')}</BaseButton>
		</li>
	{:else}
		<li class="empty">{loading ? afe.t('music.loading') : afe.t('music.empty')}</li>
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
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0;
		border-bottom: 1px solid var(--afe-border);
		color: var(--afe-fg);
	}
	.title {
		flex: 1;
		min-width: 12rem;
		overflow-wrap: anywhere;
	}
	small,
	.empty {
		color: var(--afe-muted);
	}
</style>
