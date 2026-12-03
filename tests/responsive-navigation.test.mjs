import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storefront } from './storefront-fixture.mjs';

test('mobile navigation updates its expanded state on open, selection and native close', () => {
  const { dom, document } = storefront();
  try {
    const toggle = document.querySelector('#menuBtn'), menu = document.querySelector('#menuDlg');
    toggle.click();
    assert.equal(menu.open, true);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    menu.querySelector('[data-cat="diecut"]').click();
    assert.equal(menu.open, false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(document.querySelectorAll('#grid .card').length, 1);
    toggle.click(); menu.close();
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  } finally { dom.window.close(); }
});

test('drawer search filters catalogue and closes menu; filter panel remains operable', () => {
  const { dom, document } = storefront();
  try {
    document.querySelector('#menuBtn').click();
    const input = document.querySelector('#q2');
    input.value = 'Щанцови'; input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    document.querySelector('#searchForm2').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(document.querySelector('#menuDlg').open, false);
    assert.equal(document.querySelectorAll('#grid .card').length, 1);
    const filters = document.querySelector('#filtersToggle');
    filters.click();
    assert.equal(document.querySelector('#filters').classList.contains('open'), true);
    assert.equal(filters.getAttribute('aria-expanded'), 'true');
    filters.click(); assert.equal(filters.getAttribute('aria-expanded'), 'false');
  } finally { dom.window.close(); }
});
