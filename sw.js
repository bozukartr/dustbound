'use strict';
/* ==========================================================
   FRONTIER'S END — servis çalışanı (web sürümü ve ana ekrana eklenen uygulama)

   Oyun yüze yakın dosyadan oluşur. Tarayıcının önbelleği dosyaları tek tek tazelediği için bir güncellemenin hemen ardından
   eski ve yeni dosyalar bir arada çalışabiliyor, bu karışım kayda yazıyordu. Burada oyunun kodu tek takım olarak tutulur:

     • oyun hep tek bir takımdan açılır (js/, lang/, css/, fonts/, web/, görsel tabakaları, index.html)
     • yeni sürüm arka planda bütün olarak indirilir; ancak eksiksiz ve tek yayından geldiği doğrulanınca hazır sayılır
     • oyun açıkken takım değişmez: yeni takım sonraki açılışta (ya da menüdeki "Yenile" ile) devreye girer
     • internet yoksa oyun son takımla açılır

     • sesler ilk çaldıklarında saklanır: sonraki açılışta ağa gidilmez, internetsiz oyun sessiz kalmaz. Ana ekrana eklenen
       uygulamada müzik ve bütün efektler arka planda önceden iner (js/pwa.js, 'ses' iletisi)

   Videoya karışmaz (tarayıcı kendi indirir). Kayıtlara hiç dokunmaz. Elle sürüm numarası gerekmez: takımın kimliği
   dosyaların içeriğinden çıkarılır. Sayfa tarafı: js/pwa.js.
   ========================================================== */
const PRE = 'fe-core-', NOTE = 'fe-note', SES = 'fe-ses-';
const ROOT = new URL('./', self.location).href;
const isSes = (p) => /^audio\/.+\.(ogg|mp3|json)$/.test(p);
const isCore = (p) => p === '' || p === 'index.html' || /^(js|lang|css|fonts|web)\//.test(p) || /^img\/(icons|menu)\/[^/]+$/.test(p) || /^img\/evrak\/(kagit|kart|yaprak|defter|etiket|belge|dugme|alt|ince|muhur|ilan|civi|baski)[\w-]*\.webp$/.test(p);   // görsel tabakaları haritalarıyla (js/iconart.js) aynı yayından gelmeli; tek tek büyük resimler takıma girmez

/* ---------------- küçük not defteri (önbellekte durur: çalışan uykuya geçince bellek silinir) ---------------- */
const get = async (k) => { const r = await (await caches.open(NOTE)).match(ROOT + '__' + k); return r ? r.json() : null; };
const put = async (k, v) => (await caches.open(NOTE)).put(ROOT + '__' + k, new Response(JSON.stringify(v)));
const own = new Map();   // pencere → takım
async function setOf(client) {
  if (client && !own.size) for (const [c, id] of (await get('pencere')) || []) own.set(c, id);
  return (client && own.get(client)) || get('takim');
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const q = e.request;
  if (q.method !== 'GET' || !q.url.startsWith(ROOT)) return;
  const p = q.url.slice(ROOT.length).split(/[?#]/)[0];
  if (isSes(p)) { e.respondWith(q.headers.has('range') ? part(e, p) : sound(e, p)); return; }
  if (q.headers.has('range') || !isCore(p)) return;
  e.respondWith(q.mode === 'navigate' ? page(e) : file(e, p));
});

async function page(e) {
  // denetim sayfadan bağımsız da yapılır: hatalı bir sürüm sayfayı hiç açamasa bile düzeltmesi iner
  e.waitUntil(new Promise(r => setTimeout(r, 6000)).then(check).catch(() => {}));
  let id = await get('takim');
  const next = await get('hazir');
  if (next && next !== id) { id = next; await put('takim', id); await put('hazir', null); }
  const hit = id && await (await caches.open(PRE + id)).match(ROOT + 'index.html');
  if (!hit) return fetch(e.request, { cache: 'no-cache' }).catch(() => Response.error());
  if (e.resultingClientId) {
    await setOf(e.resultingClientId);
    own.set(e.resultingClientId, id);
    while (own.size > 12) own.delete(own.keys().next().value);
    await put('pencere', [...own]);
  }
  return hit;
}
async function file(e, p) {
  const id = await setOf(e.clientId), hit = id && await (await caches.open(PRE + id)).match(ROOT + p);
  // takımda olmayan dosya: ağdan, ama eskimiş kopyası değil
  return hit || fetch(e.request.url, { cache: 'no-cache' });
}

/* ---------------- sesler ----------------
   Takım başına ayrı depo: yeni sürümde ses dosyası değişmiş olabilir. Aynı sürümde saklanan ses yeniden sorulmaz.
   İlk açılışta takım daha belli değildir ('ilk'). İnternet yoksa önceki sürümün sesi de olur */
async function soundHit(client, p, any) {
  const id = await setOf(client) || 'ilk', c = await caches.open(SES + id), u = ROOT + p;
  let h = await c.match(u); if (h) return h;
  if (id !== 'ilk' && await caches.has(SES + 'ilk')) { h = await (await caches.open(SES + 'ilk')).match(u); if (h) return h; }
  if (any) for (const k of await caches.keys()) if (k.startsWith(SES)) { h = await (await caches.open(k)).match(u); if (h) return h; }
  return null;
}
async function keepSound(client, p) {
  // yayın sunucusu her yayında bütün dosyaların damgasını yeniler; eski sürümden kalan ses aynı boydaysa aynı sestir, yeniden inmez
  const old = await soundHit(client, p, true);
  if (old) {
    const q = await fetch(ROOT + p, { method: 'HEAD', cache: 'no-cache' });
    if (q.ok && +q.headers.get('content-length') === (await old.clone().blob()).size) {
      await (await caches.open(SES + (await setOf(client) || 'ilk'))).put(ROOT + p, old.clone()).catch(() => {});
      return old;
    }
  }
  const r = await fetch(ROOT + p, { cache: 'no-cache' });
  if (r.ok) { const id = await setOf(client) || 'ilk'; await (await caches.open(SES + id)).put(ROOT + p, r.clone()).catch(() => {}); }   // yer yoksa saklanmaz, yine çalar
  return r;
}
async function sound(e, p) {
  const h = await soundHit(e.clientId, p); if (h) return h;
  try { return await keepSound(e.clientId, p); } catch (x) { return (await soundHit(e.clientId, p, true)) || Response.error(); }
}
/* müzik <audio> öğesinden parça parça istenir: saklanan dosyadan istenen aralık verilir, yoksa ağdan akar */
async function part(e, p) {
  const h = await soundHit(e.clientId, p, true); if (!h) return fetch(e.request);
  const b = await h.arrayBuffer(), n = b.byteLength, m = /bytes=(\d*)-(\d*)/.exec(e.request.headers.get('range')) || [];
  const s = m[1] ? +m[1] : m[2] ? Math.max(0, n - m[2]) : 0, t = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (s >= n) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(s, t + 1), { status: 206, headers: { 'Content-Type': h.headers.get('content-type') || 'audio/mpeg', 'Content-Range': `bytes ${s}-${t}/${n}`, 'Content-Length': String(t - s + 1), 'Accept-Ranges': 'bytes' } });
}
/* eksik sesleri arka planda indirir (üçer üçer) */
async function fill(client, list) {
  const L = list.filter(isSes); let n = 0;
  await Promise.all([0, 1, 2].map(async () => { while (L.length) { const p = L.shift(); if (!(await soundHit(client, p))) { try { await keepSound(client, p); n++; } catch (e) { return; } } } }));
  return n;
}

/* ---------------- güncelleme ---------------- */
self.addEventListener('message', (e) => {
  if (e.data && e.data.ses) { e.waitUntil(fill(e.source && e.source.id, e.data.ses).then((n) => { if (e.source) e.source.postMessage({ feSes: n }); }).catch(() => {})); return; }
  if (e.data === 'denetle') e.waitUntil(check().then((s) => { if (e.source) e.source.postMessage({ fe: s }); }, () => { if (e.source) e.source.postMessage({ fe: 'hata' }); }));
});
let busy = null;
const check = () => busy || (busy = build().finally(() => { busy = null; }));

const grab = async (p) => {
  const r = await fetch(ROOT + p, { cache: 'no-cache' });
  if (!r.ok || (p !== 'index.html' && /text\/html/.test(r.headers.get('content-type') || ''))) throw new Error(p + ' ' + r.status);
  return r;
};
const stamp = (r) => (r.headers.get('etag') || '') + '|' + (r.headers.get('last-modified') || '');
/* Sayfanın kullandığı bütün kod dosyaları: index.html'dekiler, dünya haritası ve stil dosyasının yazı tipleri */
function listOf(html) {
  const L = new Set(['js/world.json']);
  for (const m of html.matchAll(/\b(?:src|href)="([^":?#]+)"/g)) if (isCore(m[1]) && m[1] !== 'index.html') L.add(m[1]);
  return [...L];
}
async function build() {
  const first = await grab('index.html'), mark = stamp(first), cur = await get('takim'), ready = await get('hazir');
  const pages = /\.github\.io$/.test(self.location.hostname);
  // GitHub Pages her yayında bütün dosyalara aynı damgayı basar: index.html aynıysa yeni yayın yoktur
  if (pages && cur && mark === await get('damga')) return ready ? 'hazir' : 'guncel';
  const html = await first.clone().text(), want = listOf(html), got = new Map([['index.html', first]]);
  await Promise.all(Array.from({ length: 6 }, async () => { while (want.length) { const p = want.shift(); got.set(p, await grab(p)); } }));
  const css = [...got.keys()].filter(p => p.endsWith('.css'));
  for (const p of css) for (const m of (await got.get(p).clone().text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (!/^[^:%#]+\.(woff2?|ttf|png|jpe?g|svg|webp)$/i.test(m[1])) continue;   // gömülü resimler ve iç süzgeçler dosya değildir
    const u = new URL(m[1], ROOT + p).href; if (!u.startsWith(ROOT)) continue;
    const f = u.slice(ROOT.length).split(/[?#]/)[0]; if (isCore(f) && !got.has(f)) got.set(f, await grab(f));
  }
  // indirme sürerken yeni yayın çıktıysa ya da dağıtım sunucusu iki yayını karıştırdıysa bu takım kullanılmaz (sonra yeniden)
  if (stamp(await grab('index.html')) !== mark) throw new Error('yayın değişti');
  if (pages && new Set([...got.values()].map(r => r.headers.get('last-modified'))).size > 1) throw new Error('karışık yayın');

  const names = [...got.keys()].sort(), sums = [];
  for (const p of names) sums.push(p + ':' + hex(await crypto.subtle.digest('SHA-256', await got.get(p).clone().arrayBuffer())));
  const id = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sums.join('\n')))).slice(0, 16);
  if (id !== cur && id !== ready) {
    try {
      const c = await caches.open(PRE + id);
      for (const p of names) await c.put(ROOT + p, got.get(p));
    } catch (e) { await caches.delete(PRE + id); throw e; }   // yer kalmadı: yarım takım bırakılmaz
    await put(cur ? 'hazir' : 'takim', id);
  } else if (id === cur && ready) await put('hazir', null);   // yayın geri alınmış
  await put('damga', mark);
  const now = await get('takim'), next = await get('hazir');
  // kullanılmayan takımlar silinir; açık bir pencerenin takımı kalır
  await setOf('-');
  const live = new Set((await self.clients.matchAll({ type: 'window' })).map(c => own.get(c.id)));
  for (const k of await caches.keys()) if (k.startsWith(PRE)) { const x = k.slice(PRE.length); if (x !== now && x !== next && !live.has(x)) await caches.delete(k); }
  // eski sürümün sesleri: bu sürümünkiler dolmaya başlayınca silinir (o zamana dek internetsizken yedektir)
  const mine = now && await caches.has(SES + now) ? (await (await caches.open(SES + now)).keys()).length : 0;
  if (mine > 60) for (const k of await caches.keys()) if (k.startsWith(SES)) { const x = k.slice(SES.length); if (x !== now && x !== next && !live.has(x)) await caches.delete(k); }
  return next ? 'hazir' : 'guncel';
}
const hex = (b) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
