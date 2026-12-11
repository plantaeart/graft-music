// The one Strudel instance of the page, shared by every module (they all live in one script).
// Strudel's packages ship without types; the REPL object is used loosely on purpose.
import './process-shim.ts';
import { __pianoroll } from '@strudel/draw';
import { drawTimeScope, initStrudel, renderPatternAudio, samples } from '@strudel/web';
import { DEFAULT_MAX_POLYPHONY, analysers, getAudioContext, initAudio } from 'superdough';
import { BUNDLED_SAMPLES } from './bundled.ts';
import { createPlayer } from './player-store.ts';
import { CDN_SAMPLE_MAPS, resolveSampleMode, type SampleMode } from './samples.ts';

const STORE_KEY = 'graft-music:samples';
export const DEFAULT_CYCLES = 16;
const DEFAULT_CPS = 0.5; // Strudel's own default tempo: one cycle every two seconds

export const getSampleMode = (): SampleMode => resolveSampleMode(globalThis.localStorage?.getItem(STORE_KEY));
export const setSampleMode = (mode: SampleMode) => globalThis.localStorage?.setItem(STORE_KEY, mode);

let repl: any;
let ready: Promise<void> | undefined;
let lastError: unknown;
let baseCps = DEFAULT_CPS;
const loaded = new Set<SampleMode>();

const loadSamples = async (mode: SampleMode) => {
	if (mode === 'cdn') await Promise.all(CDN_SAMPLE_MAPS.map((u) => samples(u)));
	if (mode === 'bundled') await samples(BUNDLED_SAMPLES);
};

async function ensure(mode: SampleMode) {
	ready ??= (async () => {
		// Without our own context, @strudel/webaudio 1.4.0 closes the default one while registering it.
		repl = await initStrudel({ audioContext: new AudioContext(), onEvalError: (e: unknown) => (lastError = e) });
		await initAudio({ maxPolyphony: DEFAULT_MAX_POLYPHONY });
	})();
	await ready;
	if (!loaded.has(mode)) {
		loaded.add(mode);
		await loadSamples(mode).catch((e) => (loaded.delete(mode), Promise.reject(e)));
	}
}

// Strudel's evaluate swallows errors (returns undefined, calls onEvalError): turn that back into a throw.
async function evaluate(code: string) {
	await ensure(getSampleMode());
	repl.setCps(DEFAULT_CPS); // a track's own setcps() runs inside evaluate
	lastError = undefined;
	const pattern = await repl.evaluate(code, false);
	if (!pattern) throw lastError instanceof Error ? lastError : new Error('Could not evaluate the code');
	return pattern;
}

export const player = createPlayer({
	async play(code) {
		const pattern = await evaluate(code);
		await getAudioContext().resume(); // we are inside the user's click
		await repl.setPattern(pattern.analyze(1), true);
		baseCps = repl.scheduler.cps;
	},
	stop: () => repl?.stop()
});

/** Plays the current track faster or slower: 1 is the track's own tempo. */
export const setSpeed = (factor: number) => repl?.setCps(baseCps * factor);

/** Renders `cycles` cycles to a WAV file and downloads it. Faster than real time. */
export async function exportWav(code: string, cycles: number, name: string) {
	player.stop();
	const pattern = await evaluate(code);
	await renderPatternAudio(pattern, repl.scheduler.cps, 0, cycles, 48000, DEFAULT_MAX_POLYPHONY, false, name);
	ready = undefined; // the render closed the live audio context: the next play starts Strudel again
}

const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim() || 'currentColor';

function drawScope(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d')!;
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	drawTimeScope(analysers[1], { ctx, color: css(canvas, '--afe-accent'), thickness: 2, scale: 0.4, pos: 0.5, id: 1 });
}

function drawRoll(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d')!;
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	const time = repl.scheduler.now();
	const haps = repl.scheduler.pattern.queryArc(time - 2, time + 2).filter((h: any) => h.whole);
	const pitched = haps.some((h: any) => h.value?.note != null || h.value?.n != null);
	__pianoroll({
		ctx,
		time,
		haps,
		cycles: 4,
		fold: pitched ? 0 : 1, // drum patterns have no pitch: one row per sound
		autorange: 1,
		active: css(canvas, '--afe-accent'),
		inactive: css(canvas, '--afe-muted'),
		playheadColor: css(canvas, '--afe-fg'),
		background: 'transparent'
	});
}

/** Draws the scope and piano roll of the playing pattern until the returned function is called. */
export function attachVisuals(scope: HTMLCanvasElement | undefined, roll: HTMLCanvasElement | undefined) {
	let frame = requestAnimationFrame(function loop() {
		frame = requestAnimationFrame(loop);
		if (!repl) return;
		if (scope) drawScope(scope);
		if (roll) drawRoll(roll);
	});
	return () => cancelAnimationFrame(frame);
}
