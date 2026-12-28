<script lang="ts" module>
	import { unsaved } from '../lib/session.ts';

	// the browser asks before a reload or a closed tab throws away what was not saved
	if (typeof window !== 'undefined') window.addEventListener('beforeunload', (e) => unsaved() && e.preventDefault());
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { BaseActionMenuButton, BaseButton, BaseDialog, BaseInput, BaseSelect, BaseSlider, BaseSwitch, BaseTabs, type AfeContext } from '$afe';
	import { downloadJson, downloadWav, isRecordedSong, player, preview } from '../lib/audio.ts';
	import { addBlock, addPattern, addTrack, audible, blocks, change, check, duplicateBlock, numbered, patternFor, patternsFull, previewSong, redo, removeBlock, repeatEnd, setCell, setSteps, start, toggleNote, tooMany, trackKey, undo, uses, type History } from '../lib/edit.ts';
	import { readSong, saveToFolder, soundfont } from '../lib/folder.ts';
	import { CANCELLED } from '../lib/renderer.ts';
	import { message, NO_SOUNDFONT, session } from '../lib/session.ts';
	import { getInstrument } from '../../core/instruments/index.ts';
	import { ROOMS } from '../../core/effects.ts';
	import { songSteps } from '../../core/render.ts';
	import { formatSong, LIMITS, NOTE_NAMES, SCALES, type Song } from '../../core/song.ts';
	import HelpButton from './help-button.svelte';
	import NoteGrid from './note-grid.svelte';
	import SoundfontAlert from './soundfont-alert.svelte';
	import Timeline from './timeline.svelte';
	import TrackPanel from './track-panel.svelte';

	let { afe, onclose }: { afe: AfeContext; onclose: () => void } = $props();

	let history = $state.raw<History>(session.history!);
	let saved = $state(session.saved ?? '');
	let track = $state(session.track ?? 0);
	let cell = $state(session.cell ?? 0);
	let cursor = $state(session.cursor ?? 0); // where Play starts, in steps
	let head = $state<number>(); // where the sound is, in steps
	let muted = $state.raw(session.muted ?? new Set<string>());
	let solo = $state.raw(session.solo ?? new Set<string>());
	let looped = $state.raw(session.looped);
	let tab = $state('track');
	let title = $state<string>(); // the field while it is being typed in
	let leaving = $state<'close' | 'reload'>();
	let confirm = $state(false);

	const song = $derived(history.now);
	const dirty = $derived(formatSong(song) !== saved);
	const index = $derived(Math.min(track, song.tracks.length - 1));
	const lane = $derived(blocks(song, index));
	const at = $derived(Math.min(cell, lane.length - 1));
	const current = $derived(song.tracks[index]);
	const pattern = $derived(lane[at].name);
	const used = $derived(pattern ? uses(song, pattern) : 0);
	const full = $derived(patternsFull(song));
	const engine = $derived(song.instruments.find((i) => i.id === current.instrument)!.engine);
	const playSong = $derived(audible(song, muted, solo));
	const from = $derived(cursor < songSteps(song) ? cursor : 0);
	const id = 'editor';
	const playing = $derived($player.id === id && $player.playing);
	const preparing = $derived($player.id === id && !!$player.preparing);
	const loopingThis = $derived((playing || preparing) && looped?.track === index && looped.at === at);
	const font = () => soundfont(afe);
	const lang = $derived(afe.locale() === 'fr' ? 'fr' : 'en');
	const names = $derived(numbered(song.tracks.map((t) => getInstrument(song.instruments.find((i) => i.id === t.instrument)!.engine)!.name[lang])));

	$effect(() => {
		Object.assign(session, { track: index, cell: at, cursor });
	});

	const fail = (e: unknown) => {
		const text = message(e);
		if (text === CANCELLED) return;
		afe.toast(text === NO_SOUNDFONT ? afe.t('music.noSoundfont') : text, { tone: 'danger' });
	};
	const report = () => {
		const { error } = player.get();
		if (error) fail(error);
	};

	const keep = (next: History) => (history = session.history = next);
	/** Every change goes through here: a change that would break the song is refused. */
	function apply(next: Song, tag?: string): boolean {
		const problem = check(next);
		if (problem) {
			const limit = tooMany(next);
			afe.toast(limit ? afe.t(`music.limit.${limit}`) : problem, { tone: 'danger' });
		} else keep(change(history, next, tag));
		return !problem;
	}
	const set = (values: Partial<Song>, tag: string) => apply({ ...song, ...values }, tag);

	function select(t: number, c?: number) {
		track = t;
		if (c !== undefined) cell = c;
		tab = 'track';
	}
	function toggle(step: number, pitch: number, length: number) {
		const made = patternFor(song, index, at);
		const next = toggleNote(made.song, made.name, step, pitch, length);
		const added = next.patterns[made.name].notes.length > made.song.patterns[made.name].notes.length;
		if (apply(next) && added)
			preview({ song: previewSong(next, index, pitch), soundfont: font }).catch((e) => {
				if (message(e) !== NO_SOUNDFONT) fail(e); // the alert above already says so
			});
	}
	function changeSteps(steps: number) {
		if (!pattern) return;
		const cut = setSteps(song, pattern, steps);
		if (apply(cut.song) && cut.removed) afe.toast(afe.t('music.notesRemoved', { count: cut.removed }), { tone: 'warning' });
	}
	function newPattern(copy: boolean) {
		const made = addPattern(song, copy && pattern ? pattern : undefined, lane[at].steps);
		apply(setCell(made.song, index, at, made.name));
	}
	function append(t: number) {
		if (apply(addBlock(song, t))) select(t, song.tracks[t].order.length - 1);
	}
	const keepLoop = (next: typeof looped) => (looped = session.looped = next);
	function duplicate() {
		const moved = looped?.track === index && looped.at > at ? { track: index, at: looped.at + 1 } : looped;
		if (!apply(duplicateBlock(song, index, at))) return;
		keepLoop(moved);
		cell = at + 1;
	}
	function remove() {
		const mine = looped?.track === index ? looped : undefined;
		if (mine?.at === at && (playing || preparing)) stop();
		if (apply(removeBlock(song, index, at)) && mine) keepLoop(mine.at === at ? undefined : mine.at > at ? { track: index, at: mine.at - 1 } : mine);
	}
	/** The loop stays on its block when a track above it goes. */
	function removedTrack(gone: number) {
		if (!looped || looped.track < gone) return;
		if (looped.track === gone) {
			if (playing || preparing) stop();
			else keepLoop(undefined);
		} else keepLoop({ track: looped.track - 1, at: looped.at });
	}
	function add() {
		if (!apply(addTrack(song, 'chip'))) return;
		select(song.tracks.length - 1, 0);
		// its name may be one a removed track had: it starts unmuted
		const key = trackKey(song, song.tracks.length - 1);
		if (muted.has(key)) muted = session.muted = flipped(muted, key);
		if (solo.has(key)) solo = session.solo = flipped(solo, key);
	}
	function flipped(of: Set<string>, key: string): Set<string> {
		const next = new Set(of);
		if (!next.delete(key)) next.add(key);
		return next;
	}

	/** The song as it is now, with the looped block where it now is. */
	function request() {
		const block = looped && song.tracks[looped.track] && blocks(song, looped.track)[looped.at];
		const region: [number, number] | undefined = block ? [block.start, block.start + block.steps] : undefined;
		return { id, title: song.title, song: playSong, soundfont: font, region };
	}
	let heard = untrack(() => playSong); // the last song given to the player
	/** The whole song from `start`, or one block over and over. */
	async function listen(loop?: { track: number; at: number }, start = from) {
		keepLoop(loop);
		heard = playSong;
		await player.play({ ...request(), from: loop ? undefined : start });
		report();
	}
	function stop() {
		player.stop();
		keepLoop(undefined);
	}
	function seek(step: number) {
		cursor = step;
		if (playing || preparing) listen(undefined, step);
	}

	// what is changed while it plays is heard without pressing Play again; a slider being moved renders once
	$effect(() => {
		const next = playSong;
		if (!playing || next === heard) return;
		const timer = setTimeout(() => {
			heard = next;
			player.update(request()).then(report);
		}, 200);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (!playing) {
			head = undefined;
			return;
		}
		let frame = requestAnimationFrame(function tick() {
			head = player.position();
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	async function wav() {
		afe.toast(afe.t('music.preparingWav'));
		try {
			await downloadWav({ song, soundfont: font });
		} catch (e) {
			fail(e);
		}
	}

	async function save() {
		try {
			const written = song;
			const file = await saveToFolder(afe, session.file, written);
			session.file = file;
			saved = session.saved = formatSong(written);
			afe.toast(afe.t(file.root === 'own' ? 'music.savedOwn' : 'music.saved', { path: file.path }), { tone: 'success' });
		} catch (e) {
			fail(e);
		}
	}

	async function reload() {
		try {
			const next = await readSong(afe, session.file!);
			keep(start(next));
			saved = session.saved = formatSong(next);
		} catch (e) {
			fail(e);
		}
	}

	function leave(what: 'close' | 'reload') {
		leaving = what;
		if (unsaved()) confirm = true;
		else proceed();
	}
	function proceed() {
		confirm = false;
		if (leaving === 'reload') reload();
		else {
			if ($player.id === id) stop();
			onclose();
		}
	}
	async function saveAndProceed() {
		await save();
		if (!unsaved()) proceed();
	}
	function choose(action: string) {
		if (action === 'wav') wav();
		else if (action === 'json') downloadJson(song);
		else leave('reload');
	}
	function blockAction(action: string) {
		if (action === 'remove') remove();
		else newPattern(action === 'copy');
	}

	function shortcut(event: KeyboardEvent) {
		const key = event.key.toLowerCase();
		if (!(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y') || confirm) return;
		// a text field undoes its own typing
		if (event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLInputElement && event.target.type !== 'range')) return;
		event.preventDefault();
		keep(key === 'y' || event.shiftKey ? redo(history) : undo(history));
	}
</script>

<svelte:window onkeydown={shortcut} />

<div class="editor">
	<div class="bar">
		<div class="actions">
			<BaseButton variant="secondary" icon="chevron-left" onclick={() => leave('close')}>{afe.t('music.back')}</BaseButton>
			{#if preparing}
				<BaseButton variant="primary" icon="square" onclick={stop}>{afe.t('music.preparing')}</BaseButton>
			{:else}
				<BaseButton variant="primary" icon={playing ? 'square' : 'play'} onclick={() => (playing ? stop() : listen())}>{playing ? afe.t('music.stop') : afe.t('music.play')}</BaseButton>
			{/if}
			<BaseButton variant="secondary" disabled={!dirty} onclick={save}>{afe.t('music.save')}</BaseButton>
			<BaseButton variant="ghost" icon="undo-2" label={afe.t('music.undo')} disabled={!history.past.length} onclick={() => keep(undo(history))} />
			<BaseButton variant="ghost" icon="redo-2" label={afe.t('music.redo')} disabled={!history.future.length} onclick={() => keep(redo(history))} />
		</div>
		<div class="meta">
			<div class="title">
				<BaseInput
					label={afe.t('music.title')}
					maxlength={80}
					onblur={() => (title = undefined)}
					bind:value={() => title ?? song.title, (v) => ((title = v), v.trim() && set({ title: v }, 'title'))}
				/>
			</div>
			<div class="tempo"><BaseSlider label={afe.t('music.tempo')} min={LIMITS.bpm[0]} max={LIMITS.bpm[1]} step={1} showValue bind:value={() => song.bpm, (v) => v !== song.bpm && set({ bpm: v }, 'bpm')} /></div>
			<HelpButton {afe} />
			<BaseActionMenuButton
				label={afe.t('music.more')}
				menuLabel={afe.t('music.more')}
				items={() => [
					{ value: 'wav', name: afe.t('music.wav'), icon: 'arrow-down-to-line' },
					{ value: 'json', name: afe.t('music.json'), icon: 'file-music' },
					{ value: 'reload', name: afe.t('music.reload'), icon: 'refresh-cw', disabled: !session.file }
				]}
				onselect={choose}
			/>
		</div>
	</div>

	{#if isRecordedSong(song)}
		<SoundfontAlert {afe} compact />
	{/if}

	<Timeline
		{afe}
		{song}
		{names}
		track={index}
		cell={at}
		cursor={from}
		{head}
		looped={playing ? looped : undefined}
		{muted}
		{solo}
		onselect={select}
		onseek={seek}
		onadd={append}
		onaddtrack={add}
		onrepeat={() => apply(repeatEnd(song))}
		onmute={(key) => (muted = session.muted = flipped(muted, key))}
		onsolo={(key) => (solo = session.solo = flipped(solo, key))}
	/>

	<div class="work">
		<div class="notes">
			<div class="row">
				<strong>{names[index]} · {afe.t('music.blockNumber', { bar: at + 1 })}</strong>
				{#if used > 1}<span class="shared">{afe.t('music.used', { pattern: pattern ?? '', count: used })}</span>{/if}
			</div>
			<NoteGrid {afe} {song} {pattern} {engine} view={`${index}:${at}`} ontoggle={toggle} onsteps={changeSteps}>
				{#snippet actions()}
					<BaseSelect
						label={afe.t('music.barPattern')}
						options={[{ value: '', label: afe.t('music.silent') }, ...Object.keys(song.patterns).map((n) => ({ value: n, label: n }))]}
						bind:value={() => pattern ?? '', (v) => v !== (pattern ?? '') && apply(setCell(song, index, at, v || null))}
					/>
					<BaseButton variant="ghost" icon="copy" disabled={lane.length >= LIMITS.order} onclick={duplicate}>{afe.t('music.duplicate')}</BaseButton>
					<BaseActionMenuButton
						label={afe.t('music.blockMore')}
						menuLabel={afe.t('music.blockMore')}
						items={() => [
							{ value: 'new', name: afe.t(full ? 'music.patternsFull' : 'music.newPattern'), icon: 'plus', disabled: full },
							{ value: 'copy', name: afe.t('music.copyPattern'), icon: 'file-music', disabled: full || !pattern },
							{ value: 'remove', name: afe.t('music.removeBlock'), icon: 'trash-2', danger: true, disabled: lane.length <= 1 }
						]}
						onselect={blockAction}
					/>
					<BaseButton icon={loopingThis ? 'square' : 'play'} onclick={() => (loopingThis ? stop() : listen({ track: index, at }))}>{loopingThis ? afe.t('music.stop') : afe.t('music.loopBlock')}</BaseButton>
				{/snippet}
			</NoteGrid>
		</div>

		<div class="inspector">
			<BaseTabs label={afe.t('music.settings')} bind:value={tab} tabs={[{ id: 'track', label: afe.t('music.trackTab') }, { id: 'song', label: afe.t('music.songTab') }]} />
			{#if tab === 'track'}
				<TrackPanel {afe} {song} {index} name={names[index]} {apply} onremoved={removedTrack} />
			{:else}
				<div class="fields">
					<BaseSelect label={afe.t('music.key')} options={NOTE_NAMES.map((n) => ({ value: n, label: n }))} bind:value={() => song.key, (v) => v !== song.key && set({ key: v }, 'key')} />
					<BaseSelect label={afe.t('music.scale')} options={Object.keys(SCALES).map((n) => ({ value: n, label: afe.t(`music.scales.${n}`) }))} bind:value={() => song.scale, (v) => v !== song.scale && set({ scale: v }, 'scale')} />
					<BaseSelect
						label={afe.t('music.room')}
						options={[{ value: '', label: afe.t('music.roomDefault') }, ...Object.keys(ROOMS).map((n) => ({ value: n, label: afe.t(`music.rooms.${n}`) }))]}
						bind:value={() => song.room ?? '', (v) => v !== (song.room ?? '') && set({ room: v || undefined }, 'room')}
					/>
					<BaseSwitch label={afe.t('music.loop')} bind:checked={() => song.loop, (v) => v !== song.loop && set({ loop: v }, 'loop')} />
				</div>
			{/if}
		</div>
	</div>
</div>

<BaseDialog bind:open={confirm} title={afe.t('music.unsavedTitle')}>
	<p>{afe.t('music.unsaved')}</p>
	{#snippet actions()}
		<BaseButton variant="ghost" onclick={() => (confirm = false)}>{afe.t('music.keepEditing')}</BaseButton>
		<BaseButton variant="danger" onclick={proceed}>{afe.t('music.discard')}</BaseButton>
		<BaseButton variant="primary" onclick={saveAndProceed}>{afe.t('music.save')}</BaseButton>
	{/snippet}
</BaseDialog>

<style>
	.editor {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		color: var(--afe-fg);
	}
	.bar,
	.actions,
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem;
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 4;
		flex: none;
		padding-block: 0.25rem;
		background: var(--afe-bg);
	}
	/* AFE gives the frame's height from this width on */
	@media (min-width: 641px) {
		.editor {
			height: 100%;
			overflow: auto;
		}
	}
	/* on a phone the page scrolls and only the actions stay: the title and tempo scroll away */
	@media (max-width: 640px) {
		.bar {
			display: contents;
		}
		.actions {
			position: sticky;
			top: 0;
			z-index: 4;
			padding-block: 0.25rem;
			background: var(--afe-bg);
		}
	}
	.title {
		width: 11rem;
	}
	.tempo {
		width: 9rem;
	}
	.work {
		display: grid;
		flex: 1;
		grid-template-columns: minmax(0, 1fr) 17rem;
		grid-template-rows: minmax(0, 1fr);
		gap: 0.75rem;
		min-height: 24rem;
	}
	.notes {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-height: 0;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
	}
	.shared {
		color: var(--afe-muted);
		font-size: 0.85rem;
	}
	.inspector {
		min-height: 0;
		overflow: auto;
	}
	.fields {
		display: grid;
		gap: 0.75rem;
		padding-block: 0.75rem;
	}
	@container (max-width: 44rem) {
		.work {
			flex: none;
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: none;
		}
		.notes {
			max-height: 34rem;
		}
		.inspector {
			overflow: visible;
		}
	}
	p {
		color: var(--afe-fg);
	}
</style>
