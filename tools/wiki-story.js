#!/usr/bin/env node
'use strict';
/* ==========================================================
   Oyunun hikâyesini ("Geriye Kalan İsim") çevrimiçi rehbere (wiki, bozukartr/frontiersend) aktarır.

   Wiki'nin Hikâye sayfası sözleri, notları, kâğıtları ve konuşmaları bu dosyadan yazar; böylece oyunda bir söz
   değişince wiki'de de aynısı görünür. Kaynaklar: js/tale_text.js (çalıştırılarak), js/story_film.js (açılış filmi),
   js/tale.js ve js/tale_film.js (tek satırlar), js/ruins.js (Hollow Rock'taki notlar), js/data.js (başarımlar), lang/en.js.

   Metin biçimi: [tr, en] ya da kadın karakterde değişiyorsa [tr, en, trK, enK]. Oyuncunun adı {P} ile durur.
   Konuşma düğümü:
     { w: konuşan, t: metin }   { p: sessizlik (sn), act }   { ask: [{ t, k, go: [düğüm] }] }   { menu: [soru] }   { do: 'fate:garrick:sus' }
     f: 1 yalnız kadın karakterde · if: 'koşul' yalnız o koşulda · alt: ['koşul', metin] koşul yoksa söylenen

   Kullanım: node tools/wiki-story.js [--out <dosya>] [--check [dosya]] [--stdout]
   ========================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const DEFAULT_OUT = path.join(ROOT, '..', 'frontiersend', 'assets', 'data', 'story.js');
const FLAGS = ['horse', 'harmonica', 'sayfa', 'tutanak', 'knows', 'hauler', 'pebble'];

function sandbox() {
  const on = new Set(FLAGS), st = { fem: false, log: [] };
  const say = (...a) => { st.log.push(a.join(':')); };
  const G = {
    player: { name: '{P}', look: { get sex() { return st.fem ? 'f' : 'm'; } }, has: (k) => k === 'harmonica' && on.has('harmonica') },
    get horse() { return on.has('horse') ? {} : null; }, tale: { name0: '{P}', get pebble() { return on.has('pebble') ? 1 : 0; } },
    taleHas: (k) => on.has(k), taleKnows: () => on.has('knows'), taleHauler: () => (on.has('hauler') ? {} : null),
    talePaper: (k) => say('paper', k), taleFate: (k, f) => say('fate', k, f), taleProof: (k) => say('proof', k), taleEnd: (k) => say('end', k), taleSilasWork: (v) => say('work', v ? 1 : 0),
  };
  const ctx = { G, console, escapeHtml: (s) => s };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const strip = (f) => read(f).replace(/^'use strict';/, '');
  const rn = read('js/ruins.js'), i = rn.indexOf('const RUIN_NOTES = {'), j = rn.indexOf('\n};', i);
  if (i < 0 || j < 0) throw new Error('js/ruins.js: RUIN_NOTES bulunamadı');
  vm.runInContext([strip('js/i18n.js'), strip('lang/en.js'), strip('js/tale_text.js'), rn.slice(i, j + 3)].join('\n;\n') + '\n;globalThis.__S = { I18N, Tr, TALE_WHO, TALE_SAY, TALE_AFTER, TALE_ME, TALE_NOTES, TALE_PAPER, TALE_TALK, RUIN_NOTES, tSex };', ctx, { filename: 'hikaye.js' });
  const S = ctx.__S, miss = new Set();
  const as = (lang, fem, fn) => { S.I18N.lang = lang; S.I18N.dict = lang === 'tr' ? null : S.I18N.packs.en.t; S.I18N.miss = lang === 'tr' ? null : miss; st.fem = !!fem; try { return fn(); } finally { st.fem = false; S.I18N.lang = 'tr'; S.I18N.dict = null; } };
  return { S, as, on, st, miss };
}

/* konuşma ağacı: tek dil, tek cinsiyet, o anki koşullarla. Seçeneğin koşulu (if) kapalıysa seçenek ağaçta yoktur */
function tree(X, nodes, lang) {
  const { S, st } = X, tx = (s) => S.tSex(s);
  return nodes.map((n) => {
    if (typeof n === 'function') { st.log = []; n(); return st.log.length ? { do: st.log.join(',') } : null; }
    if (n.menu) return { menu: tree(X, [{ ask: S.TALE_TALK[n.menu]() }], lang)[0].ask };
    if (n.ask) return { ask: n.ask.filter(o => !o.if || o.if()).map(o => Object.assign({ t: tx(o.t) }, o.k ? { k: o.k } : {}, { go: tree(X, o.go || [], lang) })) };
    const [w, t, o] = n, act = o && o.act;
    if (w === '-') return Object.assign({ p: t }, act ? { act } : {});
    return Object.assign({ w, t: tx(t) }, act ? { act } : {});
  }).filter(Boolean);
}

const shape = (n) => (n.w !== undefined ? 'w' + n.w : n.p !== undefined ? 'p' : n.ask ? 'ask' : n.menu ? 'menu' : n.do ? 'do' + n.do : 'o');
/* aynı ağacın iki hâlini düğüm düğüm eşler: fn(a, b) ikisinde de olan, only(a) yalnız ilkinde olan düğüm için çağrılır */
function align(A, B, fn, only) {
  let j = 0;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], rest = A.length - i, left = B.length - j;
    if (left <= 0 || (rest > left && (shape(a) !== shape(B[j]) || (a.t !== undefined && a.t !== B[j].t && A.slice(i + 1).some(x => x.t !== undefined && x.t === B[j].t))))) { only(a); continue; }
    fn(a, B[j]); j++;
  }
}
const kids = (n) => n.ask || n.menu || n.go || null;
function walk2(A, B, fn, only) { align(A, B, (a, b) => { fn(a, b); if (kids(a) && kids(b)) walk2(kids(a), kids(b), fn, only); }, only); }

/* bir konuşmanın iki dilli, iki cinsiyetli, koşulları işaretli hâli */
function talk(X, nodesOf) {
  const { on, as } = X, build = (lang, fem) => as(lang, fem, () => tree(X, nodesOf(), lang));
  // kadın karaktere özel fazladan söz varsa taban odur; erkek karakterde bulunmayan düğüm f: 1 alır
  const count = (T) => T.reduce((n, x) => n + 1 + (kids(x) ? count(kids(x)) : 0), 0);
  const mT = build('tr', 0), fT = build('tr', 1), base = count(fT) > count(mT) ? 'f' : 'm', B = base === 'f' ? fT : mT, O = base === 'f' ? mT : fT;
  const text = new Map(), put = (n, k, v) => { if (!text.has(n)) text.set(n, {}); text.get(n)[k] = v; };
  const all = (T, f) => { for (const n of T) { f(n); if (kids(n)) all(kids(n), f); } };
  all(B, (n) => { if (n.t !== undefined) put(n, 'tr' + base, n.t); });
  const o_ = base === 'f' ? 'm' : 'f', only = new Set(), twin = new Map();   // twin: öteki cinsiyetin düğümü → tabandaki düğüm
  walk2(B, O, (a, b) => { twin.set(b, a); if (a.t !== undefined) put(a, 'tr' + o_, b.t); }, (a) => { only.add(a); });
  walk2(B, build('en', base === 'f'), (a, b) => { if (a.t !== undefined) put(a, 'en' + base, b.t); }, (a) => { throw new Error('İngilizce ağaç Türkçeyle uyuşmuyor: ' + JSON.stringify(a)); });
  walk2(O, build('en', o_ === 'f'), (a, b) => { const n = twin.get(a); if (n && a.t !== undefined) put(n, 'en' + o_, b.t); }, () => {});   // aynı ağacın iki dili düğüm düğüm aynıdır
  // koşullar: bayrak kapatılınca kaybolan düğüm (if) ya da değişen söz (alt)
  const cond = new Map(), alt = new Map();
  for (const fl of FLAGS) {
    on.delete(fl);
    const T0 = build('tr', base === 'f'), E0 = build('en', base === 'f'), was = new Map();
    walk2(B, T0, (a, b) => { was.set(b, a); if (a.t !== undefined && a.t !== b.t) alt.set(a, [fl, b.t]); }, (a) => { cond.set(a, fl); });
    walk2(T0, E0, (a, b) => { const x = alt.get(was.get(a)); if (x && x[0] === fl) x[1] = [x[1], b.t]; }, () => {});
    on.add(fl);
  }
  const out = (T) => T.map((n) => {
    const r = {}, x = text.get(n);
    if (n.w !== undefined) r.w = n.w;
    if (n.p !== undefined) r.p = n.p;
    if (n.k) r.k = n.k;
    if (x) { const f = only.has(n) ? 'f' : 'm', a = [x['tr' + f], x['en' + f]]; if (!only.has(n) && (x.trf !== x.trm || x.enf !== x.enm) && x.trf !== undefined) a.push(x.trf, x.enf); r.t = a; }
    if (only.has(n)) r.f = 1;
    if (cond.has(n)) r.if = cond.get(n);
    if (alt.has(n)) r.alt = alt.get(n);
    if (n.act) r.act = n.act;
    if (n.do) r.do = n.do;
    if (n.ask) r.ask = out(n.ask);
    if (n.menu) r.menu = out(n.menu);
    if (n.go && n.go.length) r.go = out(n.go);
    return r;
  });
  return out(B);
}

function build() {
  const X = sandbox(), { S, as, miss } = X;
  /* tek metin: dört hâl */
  const pack = (fn) => { const g = (l, f) => as(l, f, () => { const v = fn(); return S.tSex(v); }), a = [g('tr', 0), g('en', 0)], b = [g('tr', 1), g('en', 1)]; return a[0] === b[0] && a[1] === b[1] ? a : a.concat(b); };
  const lit = (s) => pack(() => S.Tr(s));
  const map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));
  const two = (fn) => { const t = pack(() => fn()[0]), x = pack(() => fn()[1]); return { t, x }; };
  const D = {};
  D.who = map(S.TALE_WHO, (fn, k) => (k === 'P' ? ['{P}', '{P}'] : k === 'C' ? ['Müşteri', 'Customer'] : pack(fn)));   // müşterinin oyunda kendi adı yazar
  D.say = map(S.TALE_SAY, (fn) => pack(fn));
  D.after = map(S.TALE_AFTER, (fn) => pack(fn));
  D.me = map(S.TALE_ME, (fn) => pack(fn));
  D.notes = map(S.TALE_NOTES, two);
  D.papers = map(S.TALE_PAPER, two);
  D.ruins = {}; for (const [k, fn] of Object.entries(S.RUIN_NOTES)) if (k !== 'hr_fort' && k !== 'hr_payroll') D.ruins[k] = two(fn);
  D.talk = {}; for (const k of Object.keys(S.TALE_TALK)) if (k !== 'sorular') D.talk[k] = talk(X, S.TALE_TALK[k]);

  /* açılış filmi: sözler çekim sırasıyla (js/story_film.js) */
  const film = read('js/story_film.js'), nm = /const N = \{([^}]*)\}/.exec(film);
  if (!nm) throw new Error('js/story_film.js: açılıştaki adlar (const N) bulunamadı');
  const names = Object.fromEntries([...nm[1].matchAll(/(\w): Tr\('([^']+)'\)/g)].map(m => [m[1], lit(m[2])]));
  const end = film.indexOf("Film.add('varis'"), src = end > 0 ? film.slice(0, end) : film;
  D.film = [...src.matchAll(/\[-?[\d.]+,\s*(null|'\w+'|\w+),\s*Tr\('((?:[^'\\]|\\.)*)'\)(?:,\s*\{\s*name: N\.(\w))?/g)].map(m => ({ w: m[3] ? names[m[3]] : null, t: lit(m[2].replace(/\\'/g, "'")) }));
  if (D.film.length < 25) throw new Error(`js/story_film.js: açılış sözleri eksik okundu (${D.film.length})`);

  /* motordaki tek satırlar: düğme adları, düşünceler, taş */
  const eng = read('js/tale.js') + read('js/tale_film.js'), ui = {
    kupa: 'Kupaya Bak', otur: 'Ateşin Başına Otur', uyu: 'Ateşin Başında Uyu', kayit: 'Hollow Rock Kaydını Sor', tutanak: 'Tutanağı Göster', neYaptin: 'Ne Yaptığını Sor', gunah: 'Günah Çıkart', tufek: 'Duvardaki Tüfeği Sor', levha: 'Duvardaki Levhayı Oku', incil: 'Pederin İncil’ine Bak',
    oku: 'Taşı Oku', dokun: 'Adına Dokun', cicek: 'Çiçek Bırak', cakil: 'Çakıl Koy', at: 'Tahta Atı Bırak', kaz: 'Kaz', yanina: 'Yanına Otur', martha: 'Martha’nın Mektubunu Ver', kutu: 'Kutulara Bak', tasYazi: 'Sabahı bekledi.', levhaYazi: '1876 yazında bu kasabayı esirgeyen Tanrı’ya şükranla.',
    hesap: '“Hesabınız kapanmış. Bir bey ödedi, adını bırakmadı.”', yabanciGitti: 'Yabancı gitmiş. Atın yemlenmiş, mataran dolu.', kul: 'Yakında sönmüş bir ateşin kokusu var. Benimki değil.', harita: 'Duvardaki haritada bir kasabanın adı bıçakla kazınmış. Son dört harfi okunuyor: ROCK.', sonmuyor: 'Tepedeki ateş bu kez sönmüyor.', raf: 'Bu rafta toz yok. Kinin kutuları. Her birinde bir yıl yazıyor.',
    nefes: 'Nefes al. Bir daha. Güzel.', sonsoz: 'Günün sonunda geriye bir isim kalır.', tabut: 'Küçük bir tabut. İçinde bir şeker kavanozu etiketi. Geri örttüm.', yazi: 'Taşına ne yazayım?', yaz1: 'Dükkâncı.', yaz2: 'Sözünü tuttu.', yaz3: 'Sabah oldu.', ac: 'Mektubu aç.', sakla: 'Açmadan sakla.', yak: 'Yak.', yakildi: 'Mum hemen tutuştu. Kâğıt uzun sürdü.', sarki: '(Reyes şarkı söylüyor. Güneye sapan ayrıma gelince susuyor.)',
    garrickSon: 'Bir gün dayanır demiştim. Bir gün dayandı. Hesabım yine doğru.', reyesSon: 'Şarkı mı? Unuttum onu.', reddickSon: 'Otuz tane saydım. Otuzunun da otunu aldım. Yarın yine çıkar.', ruzgar: 'Burası rüzgârın altı.', seker: 'Çocuklara şeker verdim. Kasadan düş.', un: 'Unu alçağa koydum. Belin sağ olsun.', cuma: 'Cuma bugün. Ücretleri unutma.', aksam: 'Bu akşam sıcak. Kahve yine kötü.', isiklar: 'Aşağıda ışıkların yanıyor. Saydım.', susalim: 'Anlatacak bir şey yoksa susalım. O da iyidir.',
  };
  for (const [k, s] of Object.entries(ui)) if (!eng.includes(s)) throw new Error(`js/tale.js: hikâyenin sözü bulunamadı (${k}): ${s}`);
  D.ui = map(ui, lit);
  /* hiç ölmeden doktora uğrayan oyuncu: tanışma motorda yazılıdır */
  D.talk.marshIki = ['Sıra beklemeyin, oturun. Neyiniz var?', 'Hiçbir şey mi? Güzel. O zaman borcunuz da yok. Ben zaten borç yazmam.'].map(s => { if (!eng.includes(s)) throw new Error(`js/tale.js: hikâyenin sözü bulunamadı: ${s}`); return { w: 'M', t: lit(s) }; });
  const iki = /Tr`([^`]*onun yerine yaşadı\.)`/.exec(eng); if (!iki) throw new Error('js/tale.js: taştaki ikinci ad bulunamadı');
  D.ui.iki = pack(() => S.Tr(iki[1].replace(/\$\{[^}]*\}/, '{0}'), X.st.fem ? 'Frances' : 'Francis'));

  /* hikâyenin başarımları */
  const dt = read('js/data.js'), i0 = dt.indexOf('const ACHIEVEMENTS = ['), ach = [...dt.slice(i0, dt.indexOf('\n];', i0)).matchAll(/\{ id: '(story|tale_\w+)',\s*n: '([^']*)',\s*d: '([^']*)'/g)];
  if (ach.length !== 5) throw new Error('js/data.js: hikâye başarımları bulunamadı');
  D.ach = ach.map(m => ({ id: m[1], n: lit(m[2]), d: lit(m[3]) }));
  const horse = /tale_horse:\s*\{[^}]*?n: '([^']*)'/.exec(dt); if (!horse) throw new Error('js/data.js: tale_horse bulunamadı');
  D.toy = lit(horse[1]);

  const own = new Set(S.I18N.packs.en.same || []), miss2 = [...miss].filter(s => !own.has(s) && /[a-zçğıöşü]{2}/i.test(s));
  if (miss2.length) throw new Error('İngilizcesi olmayan hikâye metni: ' + miss2.slice(0, 5).join(' | '));
  return D;
}

function serialize(D) {
  const L = ['/* OTOMATİK ÜRETİLDİ — elle düzenlemeyin.',
    "   Kaynak: Frontier's End hikâyesinin sözleri, bozukartr/dustbound: node tools/wiki-story.js",
    '   Metin: [tr, en] ya da kadın karakterde değişiyorsa [tr, en, trK, enK]; {P} oyuncunun adı. Düğüm biçimi aracın başında yazar. */',
    '(function (root) {', "  'use strict';", '  const S = {'];
  for (const [k, v] of Object.entries(D)) {
    const arr = Array.isArray(v);
    L.push(`    ${k}: ${arr && typeof v[0] === 'string' ? JSON.stringify(v) + ',' : arr ? '[' : '{'}`);
    if (arr && typeof v[0] === 'string') continue;
    for (const [kk, vv] of Object.entries(v)) L.push(`      ${arr ? '' : JSON.stringify(kk) + ': '}${JSON.stringify(vv)},`);
    L.push(arr ? '    ],' : '    },');
  }
  L.push('  };', "  if (typeof module === 'object' && module.exports) module.exports = S;", '  else root.WIKI_STORY = S;', "})(typeof self !== 'undefined' ? self : this);");
  return L.join('\n') + '\n';
}

function main() {
  const args = process.argv.slice(2), at = (f) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? path.resolve(args[i + 1]) : null; };
  const text = serialize(build());
  if (args.includes('--stdout')) { process.stdout.write(text); return; }
  if (args.includes('--check')) {
    const f = at('--check') || DEFAULT_OUT;
    if (!fs.existsSync(f)) { console.error(`Hikâye verisi bulunamadı: ${f}`); process.exit(2); }
    if (fs.readFileSync(f, 'utf8') !== text) { console.error('Hikâye verisi eski. Yenilemek için: node tools/wiki-story.js'); process.exit(1); }
    console.log('Hikâye verisi güncel.');
    return;
  }
  const out = at('--out') || DEFAULT_OUT;
  if (!fs.existsSync(path.dirname(out))) { console.error(`Klasör yok: ${path.dirname(out)} (frontiersend deposunu oyunun yanına klonlayın ya da --out verin)`); process.exit(2); }
  fs.writeFileSync(out, text);
  console.log(`Hikâye verisi yazıldı: ${out} (${(text.length / 1024).toFixed(1)} KB)`);
}
if (require.main === module) { try { main(); } catch (e) { console.error(e.message); process.exit(1); } }
module.exports = { build, serialize };
