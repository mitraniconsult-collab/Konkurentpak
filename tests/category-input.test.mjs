import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryInput } from '../lib/category-input.ts';

test('category input trims names, defaults optional English name and ignores client-supplied privileges and IDs', () => {
  assert.deepEqual(categoryInput({ nameBg: '  Опаковки  ', slug: 'boxes', role: 'admin', id: 'chosen-id' }), { nameBg: 'Опаковки', nameEn: null, slug: 'boxes' });
});
test('category input rejects malformed types and unsafe or oversized addresses instead of silently truncating', () => {
  for (const input of [null, [], 'boxes', { nameBg: 'Опаковки', slug: '../admin' }, { nameBg: 'Опаковки', slug: '<script>' }, { nameBg: 'Опаковки', slug: 'a'.repeat(121) }, { nameBg: 'Опаковки', slug: 'boxes', nameEn: {} }, { nameBg: ' '.repeat(5), slug: 'boxes' }]) assert.equal(categoryInput(input), null);
});
