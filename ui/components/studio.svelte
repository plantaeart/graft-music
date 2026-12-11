<script lang="ts">
	import type { AfeContext } from '$afe';
	import TrackBrowser from './track-browser.svelte';

	let { afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();
</script>

<TrackBrowser {afe} chat />
