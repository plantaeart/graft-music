<script lang="ts">
	import { BaseAlert, BaseButton, BaseCard, type AfeContext } from '$afe';
	import { downloadJson, downloadWav, player } from '../lib/audio.ts';
	import { findSong, readSong, soundfont, SONG_SUFFIX } from '../lib/folder.ts';
	import { message, NO_SOUNDFONT } from '../lib/session.ts';
	import type { Song } from '../../core/song.ts';

	let { props, afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();

	// the props of a reply come from the assistant: only a song file path is taken
	const path = $derived(typeof props.path === 'string' && props.path.endsWith(SONG_SUFFIX) && !props.path.includes('..') ? props.path : '');

	let song = $state.raw<Song>();
	let problem = $state('');
	let busy = $state(false);

	async function load() {
		problem = '';
		try {
			const file = path ? await findSong(afe, path) : undefined;
			if (!file) throw new Error(afe.t('music.missing', { path: path || '?' }));
			song = await readSong(afe, file);
		} catch (e) {
			song = undefined;
			problem = message(e);
		}
	}
	$effect(() => {
		load();
	});

	const id = $derived(`block:${path}`);
	const playing = $derived($player.id === id && $player.playing);
	const preparing = $derived($player.id === id && $player.preparing);
	const error = $derived($player.id === id ? $player.error : undefined);
	const font = () => soundfont(afe);

	async function wav() {
		if (!song) return;
		busy = true;
		try {
			await downloadWav({ song, soundfont: font });
		} catch (e) {
			const text = message(e);
			afe.toast(text === NO_SOUNDFONT ? afe.t('music.noSoundfont') : text, { tone: 'danger' });
		} finally {
			busy = false;
		}
	}
</script>

{#if problem}
	<BaseAlert tone="warning">{problem}</BaseAlert>
	<BaseButton variant="ghost" icon="refresh-cw" onclick={load}>{afe.t('music.refresh')}</BaseButton>
{:else if song}
	<BaseCard>
		<strong>{song.title}</strong>
		<span class="muted">{afe.t('music.summary', { bpm: song.bpm, key: `${song.key} ${song.scale}`, tracks: song.tracks.length })}</span>
		<div class="row">
			<BaseButton variant="primary" icon={playing || preparing ? 'square' : 'play'} onclick={() => player.toggle({ id, title: song!.title, song: song!, soundfont: font })}>
				{afe.t(preparing ? 'music.preparing' : playing ? 'music.stop' : 'music.play')}
			</BaseButton>
			<BaseButton variant="secondary" icon="arrow-down-to-line" loading={busy} onclick={wav}>{afe.t('music.wav')}</BaseButton>
			<BaseButton variant="ghost" onclick={() => downloadJson(song!)}>{afe.t('music.json')}</BaseButton>
			<BaseButton variant="ghost" icon="refresh-cw" label={afe.t('music.refresh')} onclick={load} />
		</div>
		{#if error}
			<BaseAlert tone="danger">{error === NO_SOUNDFONT ? afe.t('music.noSoundfont') : error}</BaseAlert>
		{/if}
	</BaseCard>
{/if}

<style>
	strong {
		color: var(--afe-fg);
	}
	.muted {
		color: var(--afe-muted);
		margin-inline-start: 0.5rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
</style>
