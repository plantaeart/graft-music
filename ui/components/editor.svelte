<script lang="ts">
	import { BaseButton, BaseDialog, BaseInput, BaseSelect, BaseSlider, BaseSwitch, type AfeContext } from '$afe';
	import { downloadJson, downloadWav, fileName, player } from '../lib/audio.ts';
	import { addPattern, addTrack, change, check, patternFor, redo, setBars, setCell, start, toggleNote, undo, type History } from '../lib/edit.ts';
	import { readSong, saveSong, soundfont, SONG_SUFFIX } from '../lib/folder.ts';
	import { message, NO_SOUNDFONT, session } from '../lib/session.ts';
	import { getInstrument } from '../../core/instruments/index.ts';
	import { ROOMS } from '../../core/effects.ts';
	import { formatSong, LIMITS, NOTE_NAMES, SCALES, type Song } from '../../core/song.ts';
	import NoteGrid from './note-grid.svelte';
	import TrackPanel from './track-panel.svelte';

	let { afe, onclose }: { afe: AfeContext; onclose: () => void } = $props();

	let history = $state.raw<History>(session.history!);
	let saved = $state(session.saved ?? '');
	let track = $state(0);
	let cell = $state(0);
	let leaving = $state<'close' | 'reload'>();
	let confirm = $state(false);
	let busy = $state(false);

	const song = $derived(history.now);
	const dirty = $derived(formatSong(song) !== saved);
	const bars = $derived(Math.max(...song.tracks.map((t) => t.order.length)));
	const index = $derived(Math.min(track, song.tracks.length - 1));
	const at = $derived(Math.min(cell, bars - 1));
	const current = $derived(song.tracks[index]);
	const pattern = $derived(current.order[at] ?? null);
	const engine = $derived(song.instruments.find((i) => i.id === current.instrument)!.engine);
	const id = 'editor';
	const playing = $derived($player.id === id && $player.playing);
	const font = () => soundfont(afe);

	const nameOf = (instrument: string): string => {
		const found = getInstrument(song.instruments.find((i) => i.id === instrument)!.engine)!;
		return found.name[afe.locale() === 'fr' ? 'fr' : 'en'];
	};

	const keep = (next: History) => (history = session.history = next);
	/** Every change goes through here: a change that would break the song is refused. */
	function apply(next: Song, tag?: string): boolean {
		const problem = check(next);
		if (problem) afe.toast(problem, { tone: 'danger' });
		else keep(change(history, next, tag));
		return !problem;
	}
	const set = (values: Partial<Song>, tag: string) => apply({ ...song, ...values }, tag);

	function toggle(step: number, pitch: number, length: number) {
		const made = patternFor(song, index, at);
		apply(toggleNote(made.song, made.name, step, pitch, length));
	}
	function newPattern(copy: boolean) {
		const made = addPattern(song, copy && pattern ? pattern : undefined);
		apply(setCell(made.song, index, at, made.name));
	}
	function add() {
		if (apply(addTrack(song, 'chip'))) track = song.tracks.length - 1;
	}

	async function play() {
		if (playing) return player.stop();
		await player.play({ id, title: song.title, song, soundfont: font });
		const { error } = player.get();
		if (error) afe.toast(error === NO_SOUNDFONT ? afe.t('music.noSoundfont') : error, { tone: 'danger' });
	}

	async function wav() {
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

	/** `songs/<title>.song.json`, with a number when another song has that name. */
	async function freePath(root: string): Promise<string> {
		for (let n = 1; ; n++) {
			const path = `songs/${fileName(song.title)}${n > 1 ? `-${n}` : ''}${SONG_SUFFIX}`;
			const taken = await afe.files.read(root, path).then(
				() => true,
				() => false
			);
			if (!taken) return path;
		}
	}

	async function save() {
		try {
			let file = session.file;
			if (!file?.root || !file.writable) {
				const root = (await afe.files.roots()).find((r) => r.mode === 'read-write' && r.id !== 'own' && r.id !== 'chat')?.id ?? 'own';
				file = { root, writable: true, path: await freePath(root), title: song.title, mtime: Date.now() };
			}
			const text = formatSong(song);
			await saveSong(afe, file.root!, file.path, song);
			session.file = file;
			saved = session.saved = text;
			afe.toast(afe.t(file.root === 'own' ? 'music.savedOwn' : 'music.saved', { path: file.path }), { tone: 'success' });
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}

	async function reload() {
		try {
			const next = await readSong(afe, session.file!);
			keep(start(next));
			saved = session.saved = formatSong(next);
		} catch (e) {
			afe.toast(message(e), { tone: 'danger' });
		}
	}

	function leave(what: 'close' | 'reload') {
		leaving = what;
		if (dirty) confirm = true;
		else proceed();
	}
	function proceed() {
		confirm = false;
		if (leaving === 'reload') reload();
		else {
			if (playing) player.stop();
			onclose();
		}
	}
</script>

<div class="row">
	<BaseButton variant="ghost" onclick={() => leave('close')}>{afe.t('music.back')}</BaseButton>
	<BaseButton variant="primary" icon={playing ? 'square' : 'play'} onclick={play}>{playing ? afe.t('music.stop') : afe.t('music.play')}</BaseButton>
	<BaseButton variant="secondary" disabled={!dirty} onclick={save}>{afe.t('music.save')}</BaseButton>
	<BaseButton variant="ghost" disabled={!history.past.length} onclick={() => keep(undo(history))}>{afe.t('music.undo')}</BaseButton>
	<BaseButton variant="ghost" disabled={!history.future.length} onclick={() => keep(redo(history))}>{afe.t('music.redo')}</BaseButton>
	<BaseButton variant="ghost" icon="refresh-cw" disabled={!session.file} onclick={() => leave('reload')}>{afe.t('music.reload')}</BaseButton>
	<BaseButton variant="ghost" icon="arrow-down-to-line" loading={busy} onclick={wav}>{afe.t('music.wav')}</BaseButton>
	<BaseButton variant="ghost" onclick={() => downloadJson(song)}>{afe.t('music.json')}</BaseButton>
</div>

<div class="row settings">
	<BaseInput label={afe.t('music.title')} bind:value={() => song.title, (v) => v.trim() && set({ title: v }, 'title')} />
	<BaseSlider label={afe.t('music.tempo')} min={LIMITS.bpm[0]} max={LIMITS.bpm[1]} step={1} showValue bind:value={() => song.bpm, (v) => v !== song.bpm && set({ bpm: v }, 'bpm')} />
	<BaseSelect label={afe.t('music.key')} options={NOTE_NAMES.map((n) => ({ value: n, label: n }))} bind:value={() => song.key, (v) => v !== song.key && set({ key: v }, 'key')} />
	<BaseSelect label={afe.t('music.scale')} options={Object.keys(SCALES).map((n) => ({ value: n, label: n }))} bind:value={() => song.scale, (v) => v !== song.scale && set({ scale: v }, 'scale')} />
	<BaseSelect
		label={afe.t('music.room')}
		options={[{ value: '', label: afe.t('music.roomDefault') }, ...Object.keys(ROOMS).map((n) => ({ value: n, label: n }))]}
		bind:value={() => song.room ?? '', (v) => v !== (song.room ?? '') && set({ room: v || undefined }, 'room')}
	/>
	<BaseSwitch label={afe.t('music.loop')} bind:checked={() => song.loop, (v) => v !== song.loop && set({ loop: v }, 'loop')} />
</div>

<div class="timeline">
	<table>
		<thead>
			<tr>
				<th>{afe.t('music.track')}</th>
				{#each { length: bars }, c (c)}<th>{c + 1}</th>{/each}
			</tr>
		</thead>
		<tbody>
			{#each song.tracks as t, i (i)}
				<tr>
					<th><button type="button" class:on={i === index} onclick={() => (track = i)}>{nameOf(t.instrument)}</button></th>
					{#each { length: bars }, c (c)}
						<td>
							<button
								type="button"
								class:on={i === index && c === at}
								class:filled={!!t.order[c]}
								aria-pressed={i === index && c === at}
								aria-label={afe.t('music.cell', { track: nameOf(t.instrument), bar: c + 1, pattern: t.order[c] ?? '-' })}
								onclick={() => ((track = i), (cell = c))}>{t.order[c] ?? '·'}</button
							>
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<div class="row">
	<BaseButton size="sm" variant="secondary" disabled={bars >= LIMITS.order} onclick={() => apply(setBars(song, bars + 1))}>{afe.t('music.addBar')}</BaseButton>
	<BaseButton size="sm" variant="ghost" disabled={bars <= 1} onclick={() => apply(setBars(song, bars - 1))}>{afe.t('music.removeBar')}</BaseButton>
	<BaseButton size="sm" variant="secondary" disabled={song.tracks.length >= LIMITS.tracks || song.instruments.length >= LIMITS.instruments} onclick={add}>{afe.t('music.addTrack')}</BaseButton>
	<BaseSelect
		label={afe.t('music.barPattern', { bar: at + 1 })}
		options={[{ value: '', label: afe.t('music.silent') }, ...Object.keys(song.patterns).map((n) => ({ value: n, label: n }))]}
		bind:value={() => pattern ?? '', (v) => v !== (pattern ?? '') && apply(setCell(song, index, at, v || null))}
	/>
	<BaseButton size="sm" variant="ghost" onclick={() => newPattern(false)}>{afe.t('music.newPattern')}</BaseButton>
	<BaseButton size="sm" variant="ghost" disabled={!pattern} onclick={() => newPattern(true)}>{afe.t('music.copyPattern')}</BaseButton>
</div>

<NoteGrid {afe} {song} {pattern} {engine} ontoggle={toggle} onsteps={(steps) => pattern && apply({ ...song, patterns: { ...song.patterns, [pattern]: { steps, notes: song.patterns[pattern].notes.filter((n) => n[0] + n[1] <= steps) } } })} />

<TrackPanel {afe} {song} {index} {apply} />

<BaseDialog bind:open={confirm} title={afe.t('music.unsavedTitle')}>
	<p>{afe.t('music.unsaved')}</p>
	{#snippet actions()}
		<BaseButton variant="ghost" onclick={() => (confirm = false)}>{afe.t('music.keepEditing')}</BaseButton>
		<BaseButton variant="danger" onclick={proceed}>{afe.t('music.discard')}</BaseButton>
	{/snippet}
</BaseDialog>

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem;
		margin-block: 0.5rem;
	}
	.settings > :global(*) {
		min-width: 8rem;
	}
	.timeline {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		color: var(--afe-fg);
	}
	th,
	td {
		padding: 0.1rem;
		text-align: left;
		font-weight: normal;
	}
	button {
		min-width: 2.5rem;
		padding: 0.25rem 0.4rem;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
		background: none;
		color: var(--afe-muted);
		cursor: pointer;
	}
	th button {
		width: 100%;
		text-align: left;
		color: var(--afe-fg);
	}
	button.filled {
		background: var(--afe-surface);
		color: var(--afe-fg);
	}
	button.on {
		border-color: var(--afe-accent);
		box-shadow: inset 0 0 0 1px var(--afe-accent);
	}
	p {
		color: var(--afe-fg);
	}
</style>
