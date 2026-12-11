import { expect, test } from 'bun:test';
import { MAX_CODE, parseTrack } from '../ui/lib/track.ts';

test('accepts a valid block and trims the title', () => {
	expect(parseTrack({ title: '  Night Drive ', code: 's("bd*4")', cycles: 8 })).toEqual({
		title: 'Night Drive',
		code: 's("bd*4")',
		cycles: 8
	});
});

test('defaults the title when missing, blank or not a string', () => {
	for (const title of [undefined, '', '   ', 42, null])
		expect(parseTrack({ title, code: 's("bd")' })?.title).toBe('Untitled');
});

test.each([[null], [undefined], ['x'], [[]], [{}], [{ code: '' }], [{ code: '  ' }], [{ code: 5 }]])(
	'rejects props without usable code: %p',
	(props) => expect(parseTrack(props)).toBeNull()
);

test('rejects code above the size cap, accepts exactly the cap', () => {
	expect(parseTrack({ code: 'a'.repeat(MAX_CODE + 1) })).toBeNull();
	expect(parseTrack({ code: 'a'.repeat(MAX_CODE) })).not.toBeNull();
});

test('keeps cycles only as a positive integer within the cap', () => {
	for (const cycles of [0, -1, 1.5, '4', NaN, Infinity, 100000, null])
		expect(parseTrack({ code: 's("bd")', cycles })?.cycles).toBeUndefined();
	expect(parseTrack({ code: 's("bd")', cycles: 1 })?.cycles).toBe(1);
});
