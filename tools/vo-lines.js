#!/usr/bin/env node
'use strict';
/* Hikâyenin seslendirilecek satırlarını oyunun kendisinden toplar: iki dil, kadın ve erkek karakter, bütün dallar.
     node tools/vo-lines.js satir.json
   Çıktı: [{ g: konuşma, k: anahtar adı, w: konuşan (js/tale_text.js TALE_WHO; P: oyuncu), lang, sex: 'm'|'f'|'mf', t: metin, key: ses dosyasının adı }]
   Sonra: tools/vo-eleven.py */
const http = require('http'), fs = require('fs'), path = require('path');
const { loadPlaywright } = require('../tests/lib');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2];
if (!OUT) { console.error('kullanım: node tools/vo-lines.js satir.json'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const COLLECT = async () => {
const L0 = I18N.lang, out = [], seen = {};
const keep = { has: G.taleHas, hl: G.taleHauler, kn: G.taleKnows, ph: G.player.has, hr: G.horse };
G.taleHas = () => true; G.taleHauler = () => ({}); G.taleKnows = () => true; G.player.has = () => true; if (!G.horse) G.horse = { dead: false };
const sx0 = G.player.look.sex;

const T = { fnl: 'Günün sonunda geriye bir isim kalır.' };
for (const lang of ['tr', 'en']) {
  (I18N.lang = lang, I18N.dict = lang === 'tr' ? null : I18N.packs[lang].t);
  for (const sex of ['m', 'f']) {
    G.player.look.sex = sex;
    const add = (g, k, w, t) => { t = tSex(t); const id = lang + '|' + w + '|' + t + (w === 'P' ? sex : ''); if (seen[id]) { if (!seen[id].sex.includes(sex)) seen[id].sex += sex; return; } out.push(seen[id] = { g, k, w, lang, sex, t, key: Audio_.voiceKey(t) }); };
    // açılış filmi: satırlar sahnenin kendisinden (js/story_film.js). Atlı, genç Silas'tır: aynı ses, başka yönerge (konuşma adı acilisA)
    for (const l of Film.make('acilis', {}).lines) add(l.who === 'S' || l.who === 'S2' ? 'acilisA' : 'acilis', 'a', { S: 'S', S2: 'S', C: 'T', C2: 'T', R: 'R', X: 'C', W: 'N' }[l.who] || 'S', l.text);
    for (const k in TALE_SAY) add('say', k, 'S', TALE_SAY[k]());
    for (const k in TALE_GRAVE) add('cenaze', k, 'S', TALE_GRAVE[k]());
    for (const k in TALE_AFTER) add('after', k, 'S', TALE_AFTER[k]());
    add('uyanis', 'nefes', 'M', Tr('Nefes al. Bir daha. Güzel.'));
    const walk = (g, q) => { for (const n of q) { if (typeof n === 'function') continue; if (Array.isArray(n)) { if (n[0] !== '-') add(g, '', n[0] === 'X' ? 'S' : n[0], n[1]); } else if (n.ask) for (const a of n.ask) walk(g, a.go || []); else if (n.menu) for (const a of TALE_TALK[n.menu]()) walk(g, a.go || []); } };
    for (const k in TALE_TALK) if (k !== 'sorular') walk(k, TALE_TALK[k]());
    add('son', 'fnl', 'S', Tr(T.fnl)); add('son', 'mektup', 'S', TALE_PAPER.son()[1].replace(/<br>/g, ' ').replace(/\s+/g, ' '));
    for (const k in TALE_ME) add('me', k, 'P', TALE_ME[k]());
  }
}
(I18N.lang = L0, I18N.dict = L0 === 'tr' ? null : I18N.packs[L0].t); G.player.look.sex = sx0; Object.assign(G, { taleHas: keep.has, taleHauler: keep.hl, taleKnows: keep.kn, horse: keep.hr }); G.player.has = keep.ph;
return out;
};
(async () => {
  const srv = http.createServer((q, a) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); a.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await loadPlaywright().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  try {
    const p = await (await b.newContext({ locale: 'tr-TR', viewport: { width: 640, height: 360 } })).newPage();
    await p.addInitScript(() => { window.__d3Soft = true; for (const k of ['Guide', 'Cine', 'Intro', 'Sfx']) window['__testNo' + k] = true; });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
    await p.evaluate(() => G.newGame({ name: 'Jack Miller', look: { sex: 'm', skin: '#c8956a', hair: '#2a1c12', hairStyle: 0, beard: 0, beardLen: 0, hat: 'cowboy', hatCol: '#33261b', coat: '#4a3a2c', shirt: '#b8a888', pants: '#2e2820', eyes: '#3a4a56', coatLen: 0 }, bg: 'farm', difficulty: 'normal', pace: 'normal', story: true, slot: 1 }));
    await p.waitForFunction(() => G.state === 'play', null, { timeout: 120000 });
    const R = await p.evaluate(COLLECT); fs.writeFileSync(OUT, JSON.stringify(R, null, 0).replace(/\},\{/g, '},\n{'));
    const n = {}; for (const r of R) { const k = r.lang + ' ' + r.w; n[k] = n[k] || [0, 0]; n[k][0]++; n[k][1] += r.t.length; }
    for (const k of Object.keys(n).sort()) console.log(k.padEnd(6), String(n[k][0]).padStart(4), 'satır', String(n[k][1]).padStart(6), 'harf');
  } finally { await b.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
