<script lang="ts">
	import { BaseAlert, BaseButton, type AfeContext } from '$afe';
	import { check, emptySong, start } from '../lib/edit.ts';
	import { readSong, type SongFile } from '../lib/folder.ts';
	import { message, session } from '../lib/session.ts';
	import { formatSong } from '../../core/song.ts';
	import Editor from './editor.svelte';
	import SongList from './song-list.svelte';

	let { afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();

	let editing = $state(!!session.history);
	let granted = $state(true);
	let list = $state<ReturnType<typeof SongList>>();

	async function folders() {
		granted = (await afe.files.roots()).some((r) => r.id !== 'own' && r.id !== 'chat');
	}
	$effect(() => {
		folders().catch((e) => afe.toast(message(e), { tone: 'danger' }));
	});

	async function grant() {
		try {
			await afe.files.request();
			await folders();
			await list?.load();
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
		session.history = session.file = session.saved = undefined;
		editing = false;
	}
</script>

{#if editing}
	<Editor {afe} onclose={close} />
{:else}
	{#if !granted}
		<BaseAlert tone="info">{afe.t('music.grantHint')}</BaseAlert>
	{/if}
	<div class="row">
		<BaseButton variant="primary" onclick={create}>{afe.t('music.new')}</BaseButton>
		<BaseButton variant="secondary" onclick={grant}>{afe.t('music.grant')}</BaseButton>
	</div>
	<SongList bind:this={list} {afe} onopen={open} />
{/if}

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block: 0.5rem;
	}
</style>
