<script lang="ts">
	import { BaseButton, BaseCard, BaseSelect, BaseSlider, type AfeContext } from '$afe';
	import { removeTrack, setEngine } from '../lib/edit.ts';
	import { EFFECTS, type Effect } from '../../core/effects.ts';
	import { getInstrument, INSTRUMENTS } from '../../core/instruments/index.ts';
	import type { Params } from '../../core/instruments/model.ts';
	import type { Song, Track } from '../../core/song.ts';

	let { afe, song, index, apply }: { afe: AfeContext; song: Song; index: number; apply: (next: Song, tag?: string) => boolean } = $props();

	const lang = $derived(afe.locale() === 'fr' ? 'fr' : 'en');
	const track = $derived(song.tracks[index]);
	const sound = $derived(song.instruments.find((i) => i.id === track.instrument)!);
	const inst = $derived(getInstrument(sound.engine)!);
	const effects = $derived(track.effects ?? []);
	let adding = $state('echo');

	const setTrack = (changes: Partial<Track>, tag?: string) => apply({ ...song, tracks: song.tracks.map((t, i) => (i === index ? { ...t, ...changes } : t)) }, tag);
	const setParam = (key: string, value: number | string) =>
		apply({ ...song, instruments: song.instruments.map((i) => (i.id === sound.id ? { ...i, params: { ...i.params, [key]: value } } : i)) }, `param:${sound.id}:${key}`);
	const setEffect = (at: number, key: string, value: number | string) =>
		setTrack({ effects: effects.map((e, i) => (i === at ? ({ ...e, [key]: value } as Effect) : e)) }, `effect:${index}:${at}:${key}`);

	const MIX = [
		['volume', 0, 1],
		['pan', -1, 1],
		['echo', 0, 1],
		['reverb', 0, 1]
	] as const;
	const instruments = $derived(
		INSTRUMENTS.map((i) => ({ value: i.id, label: `${afe.t(i.family === 'synth' ? 'music.synth' : 'music.recorded')} · ${i.name[lang]}` }))
	);
</script>

{#snippet controls(params: Params, values: Record<string, unknown>, set: (key: string, value: number | string) => void)}
	{#each Object.entries(params) as [key, spec] (key)}
		{#if 'options' in spec}
			<BaseSelect
				label={spec.label[lang]}
				options={spec.options.map((o) => ({ value: o, label: o }))}
				bind:value={() => String(values[key] ?? spec.default), (v) => v !== (values[key] ?? spec.default) && set(key, v)}
			/>
		{:else}
			<BaseSlider
				label={spec.label[lang]}
				min={spec.min}
				max={spec.max}
				step={(spec.max - spec.min) / 200}
				showValue
				bind:value={() => Number(values[key] ?? spec.default), (v) => v !== Number(values[key] ?? spec.default) && set(key, v)}
			/>
		{/if}
	{/each}
{/snippet}

<BaseCard>
	<div class="grid">
		<BaseSelect label={afe.t('music.instrument')} options={instruments} bind:value={() => sound.engine, (v) => v !== sound.engine && apply(setEngine(song, index, v))} />
		{@render controls(inst.params, sound.params, setParam)}
		{#each MIX as [key, min, max] (key)}
			<BaseSlider label={afe.t(`music.${key}`)} {min} {max} step={0.01} showValue bind:value={() => track[key], (v) => v !== track[key] && setTrack({ [key]: v }, `${key}:${index}`)} />
		{/each}
	</div>

	{#each effects as effect, at (at)}
		<fieldset>
			<legend>{EFFECTS[effect.type].name[lang]}</legend>
			<div class="grid">
				{@render controls(EFFECTS[effect.type].params, effect, (key, value) => setEffect(at, key, value))}
				<BaseButton size="sm" variant="ghost" onclick={() => setTrack({ effects: effects.filter((_, i) => i !== at) })}>{afe.t('music.removeEffect')}</BaseButton>
			</div>
		</fieldset>
	{/each}

	<div class="row">
		<BaseSelect label={afe.t('music.effect')} options={Object.entries(EFFECTS).map(([value, e]) => ({ value, label: e.name[lang] }))} bind:value={adding} />
		<BaseButton size="sm" variant="secondary" disabled={effects.length >= 8} onclick={() => setTrack({ effects: [...effects, { type: adding }] })}>{afe.t('music.addEffect')}</BaseButton>
		<BaseButton size="sm" variant="danger" disabled={song.tracks.length <= 1} onclick={() => apply(removeTrack(song, index))}>{afe.t('music.removeTrack')}</BaseButton>
	</div>
</BaseCard>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.5rem 1rem;
		align-items: end;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	fieldset {
		margin: 0.75rem 0 0;
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
		color: var(--afe-fg);
	}
</style>
