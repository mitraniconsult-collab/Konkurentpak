import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

export function storefront(fetchImpl) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => errors.push(e));
  const dom = new JSDOM(html, {
    url: 'https://preview.example.com', runScripts: 'dangerously', virtualConsole,
    beforeParse(window) {
      window.matchMedia = () => ({ matches: true });
      window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.HTMLCanvasElement.prototype.getContext = () => ({});
      window.HTMLElement.prototype.scrollIntoView = function () {};
      window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
      window.fetch = (url,options) => url === '/api/pages/about'
        ? Promise.resolve({ok:false,json:async()=>({})})
        : fetchImpl ? fetchImpl(url,options) : Promise.reject(new Error('Unexpected request: '+url));
    }
  });
  assert.deepEqual(errors, [], 'storefront scripts must initialize without errors');
  return { dom, document: dom.window.document };
}
