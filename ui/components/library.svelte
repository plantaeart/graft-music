<script lang="ts">
	import { BaseAlert, BaseButton, type AfeContext } from '$afe';
	import { player } from '../lib/audio.ts';
	import { check, emptySong, start } from '../lib/edit.ts';
	import { readSong, type SongFile } from '../lib/folder.ts';
	import { message, session } from '../lib/session.ts';
	import { formatSong } from '../../core/song.ts';
	import Editor from './editor.svelte';
	import HelpButton from './help-button.svelte';
	import SongList from './song-list.svelte';
	import SoundfontAlert from './soundfont-alert.svelte';

	let { afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();

	let editing = $state(!!session.history);
	let granted = $state(true);
	let list = $state<ReturnType<typeof SongList>>();
	let noSoundfont = $state(false); // the alert then offers the folder choice itself

	async function folders() {
		granted = (await afe.files.roots()).some((r) => r.id !== 'own' && r.id !== 'chat');
	}
	$effect(() => {
		folders().catch((e) => afe.toast(message(e), { tone: 'danger' }));
	});

	// no Stop button follows the user out of this page: what it started stops with it
	$effect(() => () => {
		if (!player.get().id?.startsWith('block:')) player.stop();
	});

	async function refresh() {
		await folders();
		await list?.load();
	}

	async function grant() {
		try {
			await afe.files.request();
			await refresh();
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}

	async function open(file: SongFile) {
		try {
			const song = await readSong(afe, file);
			Object.assign(session, { history: start(song), file, saved: formatSong(song) });
			editing = true;
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}

	function create() {
		const song = emptySong(afe.t('music.untitled'));
		if (check(song)) return;
		Object.assign(session, { history: start(song), file: undefined, saved: '' });
		editing = true;
	}

	function close() {
		session.history = session.file = session.saved = session.muted = session.solo = session.looped = undefined;
		session.track = session.cell = session.cursor = undefined;
		editing = false;
	}
</script>

{#if editing}
	<Editor {afe} onclose={close} />
{:else}
	<div class="page">
		<SoundfontAlert {afe} bind:missing={noSoundfont} onchange={() => refresh().catch((e) => afe.toast(message(e), { tone: 'danger' }))} />
		{#if !granted && !noSoundfont}
			<BaseAlert tone="info">{afe.t('music.grantHint')}</BaseAlert>
		{/if}
		<div class="row">
			<BaseButton variant="primary" icon="plus" onclick={create}>{afe.t('music.new')}</BaseButton>
			{#if !noSoundfont}
				<BaseButton variant="secondary" icon="folder-open" onclick={grant}>{afe.t('music.grant')}</BaseButton>
			{/if}
			<HelpButton {afe} />
		</div>
		<SongList bind:this={list} {afe} onopen={open} />
	</div>
{/if}

<style>
	/* the Music maker page fills its frame: the list scrolls here */
	@media (min-width: 641px) {
		.page {
			height: 100%;
			overflow: auto;
		}
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block: 0.5rem;
	}
</style>
