import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
function page(fetchImpl) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => errors.push(e));
  const dom = new JSDOM(html, {
    url: 'https://preview.example.com', runScripts: 'dangerously', virtualConsole,
    beforeParse(window) {
      window.tailwind = {}; // CDN styling is outside these interaction tests.
      window.matchMedia = () => ({ matches: true });
      window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.HTMLCanvasElement.prototype.getContext = () => ({});
      window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      window.HTMLDialogElement.prototype.close = function () { this.open = false; };
      window.fetch = fetchImpl;
    }
  });
  assert.deepEqual(errors, [], 'storefront scripts must initialize without errors');
  const document = dom.window.document;
  document.querySelector('[data-quote=""]').click();
  const form = document.querySelector('#qForm');
  for (const [name, value] of Object.entries({ customerName: 'Test Customer', email: 'test@example.com', lengthMm: '200', widthMm: '150', heightMm: '100', quantity: '50', notes: 'Test enquiry' })) form.elements.namedItem(name).value = value;
  return { dom, document, form, submit: () => form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })) };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('quote submits validated named fields and shows only a server-confirmed reference', async () => {
  let request;
  const p = page(async (url, options) => {
    request = { url, options };
    return { status: 201, json: async () => ({ ok: true, reference: 'quote-test-123' }) };
  });
  try {
    p.submit(); await settle();
    assert.equal(request.url, '/api/quotes');
    assert.equal(request.options.method, 'POST');
    const body = JSON.parse(request.options.body);
    assert.equal(body.customerName, 'Test Customer');
    assert.equal(body.lengthMm, 200);
    assert.equal(body.quantity, 50);
    assert.equal(body.website, '');
    assert.match(p.document.querySelector('#qDone').textContent, /quote-test-123/);
    assert.equal(p.form.elements.namedItem('email').value, '');
    assert.equal(p.form.hasAttribute('aria-busy'), false);
  } finally { p.dom.window.close(); }
});

for (const scenario of ['service unavailable', 'network failure', 'missing reference']) {
  test(`quote preserves entered data and avoids a success message on ${scenario}`, async () => {
    const p = page(async () => {
      if (scenario === 'network failure') throw new Error('offline');
      return { status: scenario === 'service unavailable' ? 503 : 201, json: async () => ({ ok: true }) };
    });
    try {
      p.submit(); await settle();
      assert.equal(p.form.elements.namedItem('email').value, 'test@example.com');
      assert.match(p.document.querySelector('#qDone').textContent, /Няма потвърждение/);
      assert.equal(p.form.querySelector('button').disabled, false);
    } finally { p.dom.window.close(); }
  });
}

test('repeated submit while pending makes a single request; invalid dimensions make none', async () => {
  let count = 0, release;
  const p = page(() => { count++; return new Promise(resolve => { release = resolve; }); });
  try {
    p.form.elements.namedItem('lengthMm').value = '0'; p.submit();
    assert.equal(count, 0);
    p.form.elements.namedItem('lengthMm').value = '200';
    p.submit(); p.submit();
    assert.equal(count, 1);
    assert.equal(p.form.querySelector('button').disabled, true);
    release({ status: 201, json: async () => ({ ok: true, reference: 'quote-once' }) });
    await settle();
  } finally { p.dom.window.close(); }
});
