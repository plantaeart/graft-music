<script lang="ts">
	import type { AfeContext } from '$afe';
	import SongList from './song-list.svelte';

	let { afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();
</script>

<SongList {afe} chat />
