'use strict';
// node --test tests/menu-video.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require.resolve('../js/ui.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function setup(hostname = 'frontiersendgame.web.app', get = () => new Response(new Uint8Array([0, 1, 2]))) {
  const requests = [], children = [], urls = new Map();
  const classes = () => ({ add(k) { this[k] = true; }, remove(k) { delete this[k]; } });
  const menu = { classList: classes() };
  const v = Object.assign(new EventTarget(), {
    dataset: {}, classList: classes(), paused: true, plays: 0,
    canPlayType: () => 'probably', load() {}, pause() { this.paused = true; },
    async play() { this.plays++; if (this.blocked) throw Error('NotAllowedError'); this.paused = false; },
    appendChild(node) { children.push(node); }, removeAttribute(k) { delete this[k]; },
    querySelector: () => children.at(-1),
  });
  const document = Object.assign(new EventTarget(), {
    getElementById: () => v, createElement: () => new EventTarget(),
  });
  const fetch = async (url, opts) => { requests.push([url, opts]); return get(url); };
  const window = Object.assign(new EventTarget(), { fetch, AbortController });
  const UI = vm.runInNewContext(src + '\nUI', {
    el() {}, $: () => menu, window, document, location: { hostname },
    fetch, AbortController, setTimeout, clearTimeout,
    URL: {
      createObjectURL(blob) { const key = 'blob:' + requests.length; urls.set(key, blob); return key; },
      revokeObjectURL(key) { urls.delete(key); },
    },
  });
  UI.menuVidInit();
  return { UI, window, document, v, menu, requests, children, urls };
}

test('Firebase tam dosyayı bir kez alır, menüye dönünce aynı döngüyü kullanır', async () => {
  const { UI, v, requests, urls } = setup();
  UI.menuVid(true);
  assert.equal(v.plays, 0);
  await flush();
  assert.equal(requests[0][0], 'video/menu.mp4');
  assert.equal(requests[0][1].headers?.Range, undefined);
  assert.equal(urls.get(v.src).type, 'video/mp4');
  assert.ok(v.muted && v.playsInline && !v.paused);
  UI.menuVid(false);
  assert.ok(v.paused);
  UI.menuVid(true);
  assert.equal(v.plays, 2);
  assert.equal(requests.length, 1);
});

test('MP4 çözülemezse WebM seçilir, yüklenirken menüden çıkılırsa başlamaz', async () => {
  const { UI, v, urls } = setup('frontiersendgame.firebaseapp.com');
  await flush();
  UI.menuVid(true);
  const first = v.src;
  v.dispatchEvent(new Event('error'));
  UI.menuVid(false);
  await flush();
  assert.equal(urls.has(first), false);
  assert.equal(urls.get(v.src).type, 'video/webm');
  assert.equal(v.paused, true);
});

test('Eksik veya HTML dönen dosya video olarak kullanılmaz', async () => {
  const { v, children, menu, urls } = setup(undefined, url => url.endsWith('.mp4')
    ? new Response('missing', { status: 404 }) : new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
  await flush();
  assert.equal(urls.size, 0);
  assert.equal(v.dataset.source, 'direct');
  children.at(-1).dispatchEvent(new Event('error'));
  assert.ok(!menu.classList.vid);
});

test('Pages doğrudan oynatır, izin reddedilirse dokunmayla tekrar dener', async () => {
  const { UI, window, v, children, requests } = setup('bozukartr.github.io');
  assert.deepEqual(children.map(s => s.src), ['video/menu.mp4', 'video/menu.webm']);
  assert.equal(requests.length, 0);
  v.blocked = true;
  UI.menuVid(true);
  await flush();
  assert.ok(v.paused);
  v.blocked = false;
  window.dispatchEvent(new Event('touchend'));
  assert.ok(!v.paused);
  UI.menuVid(false);
  window.dispatchEvent(new Event('keydown'));
  assert.ok(v.paused);
});
