'use strict';
/* ==========================================================
   FRONTIER'S END — kayıt koruması

   Oyun güncellenince eski kayıtlar bozulmasın, bozulursa geri gelsin:

     1) Harita değişirse kayıt yeni haritaya taşınır (SaveMove): bina numaraları, evler, arsalar, oyuncunun yeri.
     2) Kaydın bir bölümü açılamazsa yalnız o bölüm atlanır; ham hâli kayıtta saklanır (d.lost) ve sonraki
        güncellemede yeniden denenir. Bu sürümün tanımadığı bölümler de silinmeden geri yazılır (js/game.js).
     3) Her kaydın bir kopyası ve seyreltilmiş yedekleri ayrı bir depoda (IndexedDB) durur (SaveKeep):
        tarayıcı kaydı silerse ya da kayıt yarım kalırsa kendiliğinden geri gelir.

   Yeni bir kayıt bölümü eklerken SAVE_V artırılmaz (artarsa bütün eski kayıtlar açılmaz olur): bölüm yoksa yükleyici
   varsayılanını kurar. tests/e2e/save-compat.test.js geçmiş sürümlerin gerçek kayıtlarını açar.
   ========================================================== */

const SaveKeep = {
  DB: 'frontiersend_saves',
  EVERY: 30 * 60e3,   // oynarken yedek aralığı
  WAIT: 5000,         // depo bu kadar sürede yanıt vermezse vazgeçilir (ms)
  /* Kayıt açılırken açılıştaki onarımın bitmesi beklenir, ama en çok bu kadar */
  soon() { return Promise.race([this.ready, new Promise(r => setTimeout(r, 1500))]); },
  _db: null, _q: Promise.resolve(), _at: {}, _mine: {}, ready: null,

  ok() { try { return typeof indexedDB !== 'undefined' && !window.__noSaveKeep; } catch (e) { return false; } },
  /* Kaydın metni sağlamsa çözülmüş hâli, değilse null */
  parse(raw) {
    if (!raw) return null;
    try { const d = JSON.parse(raw); return d && typeof d === 'object' && d.v >= SAVE_V && d.player && isFinite(d.clock) ? d : null; } catch (e) { return null; }
  },

  /* ---------------- depo: 'm' kısa bilgiler, 'raw' sıkıştırılmış kayıtlar ---------------- */
  open() {
    if (!this._db) this._db = new Promise((res, rej) => {
      const q = indexedDB.open(this.DB, 1);
      q.onupgradeneeded = () => { q.result.createObjectStore('m'); q.result.createObjectStore('raw'); };
      q.onsuccess = () => { const db = q.result; db.onclose = db.onversionchange = () => { this._db = null; try { db.close(); } catch (e) {} }; res(db); };
      q.onerror = () => rej(q.error);
      q.onblocked = () => rej(new Error('IndexedDB engellendi'));
    }).catch((e) => { this._db = null; throw e; });
    return this._db;
  },
  async tx(mode, fn) {
    // iPhone arka plandan dönünce bağlantıyı düşürebilir: bir kez yeniden açılır
    for (let k = 0; ; k++) {
      try {
        // depo yanıt vermezse (bazı iPhone sürümlerinde açılış takılır) sıra kilitlenmez
        let late; const stop = new Promise((x, rej) => { late = setTimeout(() => rej(new Error('IndexedDB yanıt vermedi')), this.WAIT); });
        const db = await Promise.race([this.open(), stop]);
        return await Promise.race([stop, new Promise((res, rej) => {
          const t = db.transaction(['m', 'raw'], mode); let out;
          fn(t.objectStore('m'), t.objectStore('raw'), (v) => { out = v; });
          t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('işlem iptal'));
        })]).finally(() => clearTimeout(late));
      } catch (e) { this._db = null; if (k || /yanıt/.test(e.message)) throw e; }
    }
  },
  async pack(s) { return typeof CompressionStream === 'undefined' ? s : new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); },
  async unpack(z) { return typeof z === 'string' ? z : z ? await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).text() : null; },
  /* İşler sıraya girer: aynı anda iki yazma birbirinin yedeğini silmez; hata oyunu durdurmaz */
  later(fn) { this._q = this._q.then(fn).catch((e) => { console.warn('kayıt yedeği yazılamadı', e); }); return this._q; },
  infos() { return this.tx('readonly', (m, r, set) => { const q = m.getAll(); q.onsuccess = () => set(q.result); }); },
  async read(id) { return this.unpack(await this.tx('readonly', (m, r, set) => { const q = r.get(id); q.onsuccess = () => set(q.result); })); },
  async put(info, raw) { const z = await this.pack(raw); await this.tx('readwrite', (m, r) => { m.put(info, info.id); r.put(z, info.id); }); },
  drop(ids) { return ids.length ? this.tx('readwrite', (m, r) => { for (const id of ids) { m.delete(id); r.delete(id); } }) : null; },

  info(n, kind, d, meta, o) {
    const m = Object.assign({}, meta || this.metaOf(d)); delete m.v;
    return Object.assign({ slot: n, kind, t: d.savedAt || Date.now(), at: Date.now(), who: d.player.name, hard: d.difficulty === 'hard', meta: m }, o);
  },
  /* Yuva özeti (ad, yaş, para) kayıttan yeniden çıkarılır: özet dosyası kaybolursa dolu yuva boş görünmesin */
  metaOf(d) {
    const day = Math.floor(d.clock / 1440), y = Math.floor(calYears(calOf(d), paceOf(d.pace).dpy, day));
    return { name: d.player.name, age: START_AGE + y, money: d.player.money, bg: d.background, diff: d.difficulty, day, year: START_YEAR + y, place: '', savedAt: d.savedAt || Date.now(), playtime: d.playtime || 0, biz: ((d.biz && d.biz.list) || []).length, thumb: null, v: SAVE_V };
  },

  /* ---------------- açılış ----------------
     Kaybolan ya da yarım kalmış kayıt kopyasından geri yazılır, özetler onarılır, her yuvanın son hâli yedeklenir.
     Güncelleme ancak yeni bir açılışta devreye girdiğinden bu yedek, güncellemeden önceki son kayıttır. */
  boot() {
    let back = 0;
    if (!this.ok()) { this.fixMeta(); return this.ready = Promise.resolve(0); }
    this.fixMeta();
    this.ready = this.later(async () => {
      const L = await this.infos(), I = new Map(L.map(i => [i.id, i]));
      for (let n = 1; n <= SLOTS; n++) for (const kind of ['auto', 'manual']) {
        const key = slotKey(n, kind), raw = Platform.get(key), d = this.parse(raw), c = I.get('c:' + n + ':' + kind);
        if (d) { if (!c || c.t !== d.savedAt) await this.put(this.info(n, kind, d, (G.slotMetaAll()[n] || {})[kind], { id: 'c:' + n + ':' + kind }), raw); continue; }
        // masaüstünde dosya hiç yoksa oyuncu (ya da Steam bulutu) silmiş olabilir: yalnız yarım kalmış dosya onarılır.
        // Eski biçimli (SAVE_V öncesi) kayda dokunulmaz
        if (!c || (!raw && Platform.desktop) || this.isOld(raw)) continue;
        const r = await this.read(c.id);
        if (!this.parse(r)) continue;
        Platform.set(key, r);
        const M = G.slotMetaAll();
        G.writeSlotMeta(n, kind, Object.assign({ v: SAVE_V }, c.meta), M); back++;
      }
      for (let n = 1; n <= SLOTS; n++) { const b = G.latestSave(n); if (b) await this._backup(n, b.kind, 'boot'); }
      await this.prune();
    }).then(() => {
      if (back && G.state === 'menu') { UI.showMainMenu(); UI.info(Tr('Kayıtların Geri Geldi'), `<p>${Tr('Tarayıcı kayıtlarını silmişti. Oyunun kopyalarından geri getirildiler.')}</p>`); }
      return back;
    });
    return this.ready;
  },
  isOld(raw) { try { return !(JSON.parse(raw).v >= SAVE_V); } catch (e) { return false; } },
  fixMeta() {
    const M = G.slotMetaAll(); let ch = false;
    for (let n = 1; n <= SLOTS; n++) for (const kind of ['auto', 'manual']) {
      if (M[n] && M[n][kind]) continue;
      const d = this.parse(Platform.get(slotKey(n, kind)));
      if (d) { (M[n] = M[n] || {})[kind] = this.metaOf(d); ch = true; }
    }
    if (ch) try { Platform.set(SLOT_META, JSON.stringify(M)); } catch (e) {}
  },
  /* Tarayıcıdan kayıtları yer açmak için silmemesi istenir (ana ekrandaki uygulamada genellikle hemen verir) */
  persist() {
    if (this._asked || Platform.desktop) return; this._asked = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
  },

  /* ---------------- oyun içi kancalar (js/game.js) ---------------- */
  /* Bu pencerenin tanıdığı son kayıt anları: başka bir pencere araya girip kaydettiyse üstüne yazmadan önce yedeklenir */
  claim(n) { const m = G.slotMetaAll()[n] || {}; this._mine = { n, auto: m.auto && m.auto.savedAt, manual: m.manual && m.manual.savedAt }; },
  before(n, kind, M) {
    const cur = M[n] && M[n][kind];
    if (!this.ok() || !cur || (this._mine.n === n && this._mine[kind] === cur.savedAt)) return;
    const raw = Platform.get(slotKey(n, kind)); this.later(() => this._backup(n, kind, 'other', raw, cur));
  },
  saved(n, kind, raw, d, meta) {
    if (this._mine.n !== n) this._mine = { n };
    this._mine[kind] = meta.savedAt;
    if (!this.ok()) return;
    this.persist();
    const now = Date.now(), due = now - (this._at[n] || 0) > this.EVERY, info = this.info(n, kind, d, meta, { id: 'c:' + n + ':' + kind });
    this.later(async () => { await this.put(info, raw); if (due) { await this._backup(n, kind, 'play', raw, meta); await this.prune(); } });
    if (due) this._at[n] = now;
  },
  /* Yüklenen kayıt, üstüne yazılmadan önce */
  loaded(n, kind) { if (this.ok()) { const raw = Platform.get(slotKey(n, kind)), meta = (G.slotMetaAll()[n] || {})[kind]; this._at[n] = Date.now(); this.later(() => this._backup(n, kind, 'load', raw, meta)); } },
  /* Yuva silinirken: hayatın son hâli yedekte kalır. Tek Hayat'ta ölen kişi geri gelmez, yedekleri de silinir */
  forget(n) {
    if (!this.ok()) return;
    const b = G.latestSave(n), raw = b && Platform.get(slotKey(n, b.kind)), hard = b && b.meta.diff === 'hard';
    this.later(async () => {
      if (b && !hard) await this._backup(n, b.kind, 'del', raw, b.meta);
      const L = await this.infos();
      await this.drop(L.filter(i => i.slot === n && (i.id[0] === 'c' || (hard && i.hard && i.who === b.meta.name))).map(i => i.id));
    });
  },

  /* ---------------- yedekler ---------------- */
  async _backup(n, kind, why, raw = Platform.get(slotKey(n, kind)), meta = (G.slotMetaAll()[n] || {})[kind]) {
    const d = this.parse(raw); if (!d) return null;
    const info = this.info(n, kind, d, meta, { id: `b:${n}:${d.savedAt || 0}:${kind}`, why });
    const has = await this.tx('readonly', (m, r, set) => { const q = m.getKey(info.id); q.onsuccess = () => set(q.result); });
    if (!has) await this.put(info, raw);
    return info;
  },
  /* Seyreltme: hayat başına son 4 yedek, son 7 günün her birinden ve son 4 haftanın her birinden en yenisi. Tek Hayat'ta
     yalnız en yenisi (kayıt bozulursa diye; eski bir ana dönülemez) */
  thin(L, now = Date.now()) {
    const out = [], G_ = new Map();
    for (const i of L) if (i.id[0] === 'b') { const k = i.slot + '|' + i.who; if (!G_.has(k)) G_.set(k, []); G_.get(k).push(i); }
    for (const A of G_.values()) {
      A.sort((a, b) => b.t - a.t);
      const days = new Set(), weeks = new Set();
      A.forEach((i, k) => {
        const age = now - i.t, dd = Math.floor(i.t / 864e5), w = Math.floor(dd / 7);
        let keep = i.hard ? k === 0 : k < 4;
        if (!i.hard && age < 7 * 864e5 && !days.has(dd)) keep = true;
        if (!i.hard && age < 28 * 864e5 && !weeks.has(w)) keep = true;
        days.add(dd); weeks.add(w);
        if (now - A[0].t > 90 * 864e5) keep = false;   // üç aydır dokunulmamış hayat
        if (!keep) out.push(i.id);
      });
    }
    return out;
  },
  async prune() { await this.drop(this.thin(await this.infos())); },
  /* Yuvanın geri alınabilir yedekleri (yeniden eskiye). Tek Hayat yedekleri yalnız kayıt açılamazsa sunulur */
  async list(n, hard) {
    if (!this.ok()) return [];
    await this._q;
    try { return (await this.infos()).filter(i => i.id[0] === 'b' && i.slot === n && (hard || !i.hard)).sort((a, b) => b.t - a.t); } catch (e) { return []; }
  },
  /* Yedeği yuvanın otomatik kaydına yaz; yuvadaki kayıt önce yedeklenir */
  async restore(id, n) {
    await this._q;
    const raw = await this.read(id), d = this.parse(raw); if (!d) return false;
    const info = (await this.infos()).find(i => i.id === id), cur = G.latestSave(n);
    if (cur) await this._backup(n, cur.kind, 'back');
    return this.write(n, 'auto', d, info && info.meta);
  },
  write(n, kind, d, meta) {
    const m = Object.assign(this.metaOf(d), meta, { v: SAVE_V, savedAt: Date.now() });
    d.savedAt = m.savedAt;
    const raw = JSON.stringify(d);
    Platform.set(slotKey(n, kind), raw);
    G.writeSlotMeta(n, kind, m);
    this.later(() => this.put(this.info(n, kind, d, m, { id: 'c:' + n + ':' + kind }), raw));
    return true;
  },

  /* ---------------- dosyaya aktar / dosyadan al ---------------- */
  fileOf(n) {
    const out = { app: 'frontiersend-save', v: 1, at: Date.now(), files: {} }, M = G.slotMetaAll()[n] || {};
    for (const kind of ['auto', 'manual']) { const d = this.parse(Platform.get(slotKey(n, kind))); if (d) out.files[kind] = { d, meta: M[kind] }; }
    return Object.keys(out.files).length ? out : null;
  },
  async exportSlot(n) {
    const f = this.fileOf(n); if (!f) return false;
    const x = f.files.auto || f.files.manual, slug = String(x.d.player.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'kayit';
    const name = `frontiersend-${slug}-${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([JSON.stringify(f)], { type: 'application/json' });
    // telefonda paylaşım penceresi (Dosyalar'a kaydet); ana ekrandaki uygulamada indirme bağlantısı çalışmayabilir
    if (document.body.classList.contains('touchdev') && navigator.canShare) {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return null; } }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
    return true;
  },
  importText(text, n) {
    let f; try { f = JSON.parse(text); } catch (e) { return false; }
    if (!f || f.app !== 'frontiersend-save' || !f.files) return false;
    let ok = false;
    // önce eski olan yazılır ki "Devam Et" yenisini açsın
    const K = ['auto', 'manual'].filter(k => f.files[k]).sort((a, b) => (f.files[a].d.savedAt || 0) - (f.files[b].d.savedAt || 0));
    for (const kind of K) {
      const d = this.parse(JSON.stringify(f.files[kind].d)), m = f.files[kind].meta || {}; if (!d) continue;
      // özetten yalnız beklenen alanlar alınır; resim yalnız JPEG verisi olabilir
      const meta = {}; for (const k of ['place', 'age', 'year', 'day']) if (typeof m[k] === 'string' || isFinite(m[k])) meta[k] = m[k];
      if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.thumb || '')) meta.thumb = m.thumb;
      ok = this.write(n, kind, d, meta) || ok;
    }
    return ok;
  },
  pickFile() {
    return new Promise((res) => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.style.display = 'none';
      i.onchange = () => { const f = i.files[0]; i.remove(); if (!f || f.size > 20e6) res(null); else f.text().then(res, () => res(null)); };
      i.oncancel = () => { i.remove(); res(null); };
      document.body.appendChild(i); i.click();
    });
  },
};

/* ==========================================================
   Kaydı başka bir haritaya taşıma. Kayıt, dünyanın bina ve karo numaralarına dayanır; js/world.json değişince numaralar
   kayar. Kayıtla birlikte haritanın bina listesi (d.bt: "tür@kasaba:x,y") yazılır: eski numara yeni haritada aynı
   binanın numarasına çevrilir. Listesi olmayan kayıtlarda ilk binaların sırası değişmemiştir (yeniler sona eklendi).
   ========================================================== */
const SaveMove = {
  // bina listesi yazılmadan önceki haritalar: üretimdeki bina sayısı; same: kasabaların düzeni bugünküyle aynı
  OLD: { 'world4-1uk7s2r-172c2b3': { n: 229, same: true }, 'world4-fypr3u-1vuk71y': { n: 234, same: true }, '': { n: 229, same: false } },
  table(w) { return w.buildings.map(b => `${b.type}@${b.town || ''}:${b.x},${b.y}`); },

  /* Eski numara → yeni numara (karşılığı yoksa null) ve kasabaların yeri değişmiş mi */
  ids(d, W) {
    const N = W._bt || this.table(W), O = Array.isArray(d.bt) ? d.bt : null, K = this.OLD[d.mapId || ''] || { n: Math.min(229, N.length), same: false };
    const oldN = O ? O.length : K.n, cut = (s) => { const i = s.lastIndexOf(':'), [x, y] = s.slice(i + 1).split(',').map(Number); return { k: s.slice(0, i), x, y }; };
    const A = N.map(cut), used = new Set(), M = new Array(oldN).fill(null);
    let same = true;
    if (O) {
      const B = O.map(cut), left = [];
      B.forEach((b, i) => { const j = A.findIndex((a, k) => a.k === b.k && a.x === b.x && a.y === b.y && !used.has(k)); if (j >= 0) { M[i] = j; used.add(j); } else left.push(i); });
      // yeri değişmiş bina: aynı kasabadaki aynı türden en yakını
      for (const i of left) {
        const b = B[i]; let best = -1, bd = Infinity;
        A.forEach((a, k) => { if (a.k !== b.k || used.has(k)) return; const q = dist2(a.x, a.y, b.x, b.y); if (q < bd) { bd = q; best = k; } });
        if (best >= 0) { M[i] = best; used.add(best); }
      }
      same = left.length === 0;
    } else { same = K.same; for (let i = 0; i < oldN; i++) M[i] = i < N.length ? i : null; }
    const id = (n) => (n === undefined || n === null || !isFinite(n) ? n : +n < oldN ? M[+n] : +n - oldN + N.length);
    return { id, same };
  },

  /* Kayıt verisini yeni haritaya uydur (oyun kurulmadan, dünya yüklendikten hemen sonra) */
  run(d, W) {
    const { id, same } = this.ids(d, W), pre = /^(house|light|slide|piano|below)(\d+)(.*)$/;
    const keys = (o, tiles) => {
      const r = {};
      for (const k in o || {}) {
        const m = pre.exec(k), num = /^\d+$/.test(k);
        if (m) { const j = id(+m[2]); if (j !== null) r[m[1] + j + m[3]] = o[k]; } else if (num && !tiles) { const j = id(+k); if (j !== null) r[j] = o[k]; } else if (num && !same) continue; else r[k] = o[k];
      }
      return r;
    };
    d.robbed = keys(d.robbed); d.chestsOpened = keys(d.chestsOpened, true); d.graves = keys(d.graves, true); d.depths = keys(d.depths, true);
    if (!same) { d.harvested = []; d.searched = []; d.woodlots = []; d.burnt = []; }
    if (d.hotelRent) { d.hotelRent.b = id(d.hotelRent.b); if (d.hotelRent.b === null) d.hotelRent = null; }
    if (d.estate && d.estate.estate) { const E = d.estate.estate, b = W.buildings[id(E.bid)]; const q = b && b.type === 'mansion' ? b : W.buildings.find(x => x.type === 'mansion'); if (q) E.bid = q.id; else d.estate.estate = null; }
    if (d.skiff) d.skiff.port = id(d.skiff.port);
    if (d.upB !== null && d.upB !== undefined) d.upB = id(d.upB);
    if (!same) { d.below = null; d.upB = null; }
    if (d.tycoon && d.tycoon.dist) d.tycoon.dist = keys(d.tycoon.dist);
    for (const h of (d.haul && d.haul.list) || []) { h.tgt = id(h.tgt); h.src = id(h.src); }
    if (!same && d.haul) { d.haul.raids = []; for (const h of d.haul.list || []) h.state = 'idle'; }
    if (d.biz) for (const z of d.biz.list || []) { if (!z.lot || !z.site) z.bid = id(z.bid); for (const o of z.ord || []) if (o.own !== undefined) { o.own = id(o.own); if (o.own === null) delete o.own; } }
    for (const h of (d.homes && d.homes.list) || []) { if (h.bid !== undefined) h.bid = id(h.bid); if (typeof h.bk === 'number') h.bk = id(h.bk); }
    for (const e of (d.hsale && d.hsale.list) || []) if (typeof e.k === 'number') e.k = id(e.k);
    const D = d.dev;
    if (D) {
      if (same) { for (const op of D.ops || []) if (op[0] === 'b') op[6] = id(op[6]); D.face = keys(D.face); D.shut = (D.shut || []).map(k => (/^\d+$/.test(k) ? id(+k) : k)).filter(k => k !== null); }
      else {
        const f = d.fnd && d.fnd.id, own = f ? (D.ops || []).filter(o => o[1] === f) : [], K = new Set(own.filter(o => o[0] === 'b').map(o => o[5])), keep = { ops: own, face: Object.fromEntries(Object.entries(D.face || {}).filter(q => K.has(q[0]))), shut: (D.shut || []).filter(k => K.has(k)), st: f && D.st && D.st[f] !== undefined ? { [f]: D.st[f] } : {}, nk: D.nk };
        for (const k of ['ops', 'face', 'shut', 'st', 'pend', 'nk', 'hs']) delete D[k];
        if (own.length) { for (const o of own) if (o[0] === 'b') o[6] = Infinity; Object.assign(D, keep, { re: 1 }); }   // kurduğun kasabanın yapıları kalır (js/found.js)
      }   // kasabaların düzeni değişti: gelişim binaları yeni sokaklara yeniden kurulur
    }
    // çevredeki dünya: yoldaki ve kasabadaki canlılar yeniden doğar; yerdeki eşya, mezar ve ölüler kalır
    if (d.world && d.world.ents) {
      const KEEP = ['pelt', 'crate', 'lamp', 'grave', 'gun'];
      d.world.ents = d.world.ents.filter(b => KEEP.includes(b.k) || (b.k === 'npc' && b.dead)).map(b => { const q = Object.assign({}, b); delete q.seatB; delete q.road; delete q.res; return q; });
      d.world.towns = []; d.world.pois = [];
    }
    d.train = null;
    if (d.treasure && !this.dry(W, d.treasure.x, d.treasure.y)) { const s = this.near(W, d.treasure.x, d.treasure.y, (x, y) => this.dry(W, x, y)); if (s) { d.treasure.x = s[0]; d.treasure.y = s[1]; } }
    if (d.camps && d.camps.own && !this.dry(W, d.camps.own.x, d.camps.own.y)) d.camps.own = null;
    return same;
  },
  dry(W, x, y) { return W.inb(x >> 4, y >> 4) && !W.blocked(x, y, 6) && !W.isWaterPx(x, y) && !W.indoorPx(x, y); },
  near(W, x, y, test, R = 6400) { for (let r = 32; r < R; r += 32) for (let k = 0, n = Math.min(48, 8 + (r >> 5)); k < n; k++) { const a = k / n * TAU, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (test(X, Y)) return [X, Y]; } return null; },

  /* Dünya kodla da değişir (köprü korkulukları, kasabalara eklenen evler, otelin katları); harita dosyası aynı kaldığından kayıt
     "taşınmış" sayılmaz. keepOff: kayıttaki oyuncu, at, araç, kamp, define, ölü ve eşya: açılışta dikilen binalar bunların
     üstüne gelmez (karo; r yarıçap) */
  keepOff(d) {
    const L = [], add = (o, r) => { if (o && isFinite(o.x) && isFinite(o.y)) L.push({ x: o.x >> 4, y: o.y >> 4, r }); };
    add(d.player, 6); add(d.horse, 3); add(d.camps && d.camps.own, 5); add(d.treasure, 3); add(d.biz && d.biz.wagon, 4); add(d.biz && d.biz.car, 4);
    for (const e of (d.world && d.world.ents) || []) if (['horse', 'wagon', 'pelt', 'crate', 'lamp', 'grave', 'gun'].includes(e.k) || e.dead) add(e, e.k === 'horse' || e.k === 'wagon' ? 3 : 2);
    return L;
  },
  /* Her açılışta, her şey yüklendikten sonra: kayıttaki yer artık kapalıysa (duvar, korkuluk, değişen eşya) en yakın boş yere.
     Binanın içindeyse aynı katta, köprüdeyse korkuluğun iç yanında kalır; kasabaya ancak yakında hiç yer yoksa gidilir */
  settle(g, d, fresh = []) {
    const W = g.world, P = g.player, m = P.riding;
    const deck = (e, r) => {
      const L = Bridges.near(W, e.x, e.y); if (!L) return false;
      for (const [b, i, j] of L) {
        if (!b.hit(e.x, e.y, r, i, j)) continue;
        const { s, v } = b.loc(e.x, e.y, i, j), k = clamp(s / b.step, 0, b.n - 0.001), A = b.p[k | 0], B = b.p[(k | 0) + 1], u = k % 1, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nv = Math.sign(v) * (b.hw - r - 5);
        e.x = lerp(A[0], B[0], u) - (B[1] - A[1]) / l * nv; e.y = lerp(A[1], B[1], u) + (B[0] - A[0]) / l * nv; return true;
      }
      return false;
    };
    for (const e of g.ents) {
      if (e === P || e.remove || e.mounted || e.hide || W.indoorPx(e.x, e.y)) continue;
      if (deck(e, e.kind === 'wagon' ? 9 : e.kind === 'horse' ? 7 : Math.min(6, e.r || 4)) && e.kind === 'wagon') { e.bx = undefined; if (e.trail) e.trail(true); }
    }
    for (const b of fresh) g.devEvict(b);
    for (const o of [g.treasure, g.camp]) if (o && (W.indoorPx(o.x, o.y) || Bridges.hit(W, o.x, o.y, 4))) { const s = this.near(W, o.x, o.y, (x, y) => this.dry(W, x, y)); if (s) { o.x = s[0]; o.y = s[1]; } }
    if (m) { deck(m, m.kind === 'wagon' ? 9 : 7); P.x = m.x; P.y = m.y; }
    g.unstickOwned(true); g._pStuck = false;
    if ((g.skiff && g.skiff.aboard) || (d.below && g.upB)) return;   // teknede, yolculukta, yeraltında: yeri o sistem verir
    const b = W.buildingAtPx(P.x, P.y), stuck = () => W.blocked(P.x, P.y, 4, true, !m);
    if (!stuck() && !(b && fresh.includes(b))) return;
    let f = null;
    if (!m) {
      deck(P, P.r || 4);
      if (!stuck() && !W.indoorPx(P.x, P.y)) return;
      if (b && !fresh.includes(b)) f = this.roomSpot(g, b, P.x, P.y);
      if (!f) f = g.spiralFree(P.x, P.y, 400, (x, y) => !W.blocked(x, y, P.r + 1) && !W.indoorPx(x, y) && !W.isWaterPx(x, y) ? [x, y] : null);
    }
    if (!f) { const t = g.nearestTown(P.x, P.y); f = [t.spawn.x, t.spawn.y]; }
    P.x = f[0]; P.y = f[1]; if (m) { m.x = P.x; m.y = P.y; g.unstickOwned(true); }
  },
  /* Binanın o anki katında (x, y)'ye en yakın boş karo; birbirine bağlı en geniş boşluktan (kilitli bir odaya düşmesin),
     önce arada duvar olmayanlar. Karoların arasındaki ince duvarlar da sayılır; merdiven kolu sayılmaz (kat değişmesin) */
  roomSpot(g, b, x, y) {
    const W = g.world;
    const n = b.w * b.h, px = (k) => (b.x + k % b.w) * TS + 8, py = (k) => (b.y + ((k / b.w) | 0)) * TS + 8, ok = (k) => W.solid[(b.y + ((k / b.w) | 0)) * WW + b.x + k % b.w] !== 6 && !W.blocked(px(k), py(k), 5), way = (k, j) => !W.blocked((px(k) + px(j)) / 2, (py(k) + py(j)) / 2, 4), id = new Int16Array(n).fill(-1);
    let best = [];
    for (let s = 0; s < n; s++) {
      if (id[s] >= 0 || !ok(s)) continue;
      const Q = [s]; id[s] = s;
      for (let q = 0; q < Q.length; q++) { const k = Q[q], c = k % b.w; for (const j of [c ? k - 1 : -1, c < b.w - 1 ? k + 1 : -1, k - b.w, k + b.w]) if (j >= 0 && j < n && id[j] < 0 && ok(j) && way(k, j)) { id[j] = s; Q.push(j); } }
      if (Q.length > best.length) best = Q;
    }
    let f = null, bd = Infinity; for (const k of best) { const q = dist2(px(k), py(k), x, y) + (g.los(px(k), py(k), x, y) ? 0 : 1e6); if (q < bd) { bd = q; f = [px(k), py(k)]; } }
    return f;
  },

  /* Ev arsası yeni haritada binanın, yolun, rayın ya da suyun üstüne düştüyse en yakın uygun yere taşınır */
  homes(g, d) {
    const W = g.world, L = (d && d.list) || []; let n = 0;
    const bad = (tx, ty) => {
      if (tx < 6 || ty < 6 || tx + HOME_FW > WW - 6 || ty + HOME_FH > WH - 6) return true;
      let solid = 0;
      for (let y = ty; y < ty + HOME_FH; y++) for (let x = tx; x < tx + HOME_FW; x++) { const i = y * WW + x, t = W.tile[i]; if (W.flags[i] & 10 || isWaterT(t) || isCliffT(t) || t === T.ROAD || t === T.BRIDGE || t === T.PLANK || t === T.TOWN) return true; if (isStoneT(t)) solid++; }
      return solid > HOME_FW * HOME_FH / 3;
    };
    const keep = g.homes; g.homes = [];
    for (const h of L) {
      // kasabadaki ev: arsası ya da binası yeni haritada da varsa oradadır; yoksa kasabanın dışında kendi arazisine taşınır
      if (h.box) {
        const lot = h.lot !== undefined && W.lots.find(l => l.id === h.lot), hb = h.bk !== undefined && W.buildings[h.bk];
        if (lot) { h.box = { x: lot.x, y: lot.y, w: lot.w, h: lot.h }; h.tx = lot.x; h.ty = lot.y; const X = g.homeExtOf(h); X.w = Math.min(X.w, lot.w); X.h = Math.min(X.h, lot.h); }
        if (lot || (hb && hb.type === 'house')) { g.homes.push(h); continue; }
        delete h.box; delete h.lot; if (h.bk !== undefined) { delete h.bk; delete h.sg; delete h.ext; delete h.plan; h.type = 'hs_cabin'; h.tier = 'std'; }
      }
      if (bad(h.tx, h.ty)) {
        const s = this.near(W, h.tx * 16, h.ty * 16, (x, y) => !g.homeCheck(x >> 4, y >> 4), 16000);
        if (s) { h.tx = s[0] >> 4; h.ty = s[1] >> 4; n++; }
      }
      g.homes.push(h);
    }
    g.homes = keep;
    return n;
  },
  /* İşletmeler: arsası yeni haritada yoksa aynı kasabada boş arsa; binası başka türden çıkarsa aynı türden sahipsiz bina.
     Hiçbiri yoksa işletmenin bedeli bankaya yatar (dünya kurulduktan sonra: end) */
  lots(g, d) {
    const W = g.world, L = (d && d.list) || [];
    for (const z of L) {
      if (!z.lot || W.lots.some(l => l.id === z.lot)) continue;
      const taken = new Set([...(d.lots || []), ...L.map(q => q.lot)]), old = z.lot;
      const lot = W.lots.find(l => String(l.id).split(':')[0] === z.town && !taken.has(l.id) && g.lotTypes(l).includes(z.type));
      if (lot) { z.lot = lot.id; d.lots = (d.lots || []).map(q => (q === old ? lot.id : q)); }
    }
    if (d) d.lots = (d.lots || []).filter(id => W.lots.some(l => l.id === id));
  },
  end(g) {
    const W = g.world, back = [];
    g.biz = g.biz.filter(z => {
      if (z.site) return true;
      const b = W.buildings[z.bid];
      if (b && b.type === z.type && (!b.town || b.town === z.town)) return true;
      const own = new Set(g.biz.filter(q => q !== z).map(q => q.bid)), ok = (q) => q.type === z.type && q.town && q.enter && !own.has(q.id) && !q.shut;
      const q = W.buildings.find(q => ok(q) && q.town === z.town) || W.buildings.find(ok);
      if (q) { z.bid = q.id; z.town = q.town; delete z.lot; if (q.dkey !== undefined) z.dk = q.dkey; else delete z.dk; return true; }
      const sum = Math.round(((BIZ[z.type] && BIZ[z.type].p) || 0) + (z.cash || 0)); g.bank += sum; back.push(sum);
      return false;
    });
    return back;
  },
};

/* ---------------- arayüz ---------------- */
Object.assign(UI, {
  keepWhen(t) { const d = new Date(t); return d.toLocaleDateString(I18N.lang === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'short' }) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); },
  /* Kayıt Yükle → Yedekler: yuvanın eski hâlleri, dosyaya aktarma */
  async openBackups(n, done) {
    const L = await SaveKeep.list(n), has = !!SaveKeep.fileOf(n), WHY = { boot: Tr('Oyun açılırken'), load: Tr('Yüklenirken'), play: Tr('Oynarken'), del: Tr('Silinmeden önce'), back: Tr('Yedeğe dönmeden önce'), other: Tr('Başka pencerede kaydedilmiş') };
    const go = (i) => this.confirm(Tr('Yedeğe Dön'), Tr`${escapeHtml(i.meta.name)}, ${this.keepWhen(i.t)}. Yuvadaki şimdiki kayıt da yedeklenir. Açılsın mı?`, async () => {
      const ok = await SaveKeep.restore(i.id, n).catch(() => false);
      if (!ok) { this.info(Tr('Yedek Açılamadı'), `<p>${Tr('Bu yedek okunamadı. Başka bir yedek dene.')}</p>`); return; }
      this.closeAll(); $('#mainmenu').classList.add('hidden'); this.loadSave(n, 'auto');
    }, Tr('Vazgeç'), Tr('Aç'));
    return this.menu({
      title: Tr`${n}. Yuva: Yedekler`, cls: 'small',
      sub: Tr('Kaydın bozulursa buradan önceki bir hâline dön.'),
      build: () => {
        const it = L.map(i => ({ icon: ic_('hourglass'), label: `${this.keepWhen(i.t)} · ${escapeHtml(i.meta.name)}<small>${[WHY[i.why], Tr`${i.meta.age} yaşında`, i.meta.place ? escapeHtml(i.meta.place) : ''].filter(Boolean).join(' · ')}</small>`, right: fmtMoney(i.meta.money || 0), fn: () => go(i) }));
        const hard = (G.latestSave(n) || { meta: {} }).meta.diff === 'hard';
        if (!L.length) it.push({ html: `<p class="dim">${hard ? Tr('Tek Hayat\'ta eski bir ana dönülmez.') : Tr('Henüz yedek yok.')}</p>` });
        if (has) it.push({ icon: ic_('quill'), label: `${Tr('Dosyaya Aktar')}<small>${Tr('Kaydı başka bir cihaza ya da tarayıcıya taşımak için.')}</small>`, fn: async () => { const r = await SaveKeep.exportSlot(n).catch(() => false); if (r === false) this.feed(Tr('Dosya hazırlanamadı.'), 'warn'); } });
        return it;
      },
      onClose: done,
    });
  },
  async importSave(n, done) {
    const tx = await SaveKeep.pickFile(); if (tx === null) return;
    let ok = false; try { ok = SaveKeep.importText(tx, n); } catch (e) {}
    if (done) done();
    this.info(ok ? Tr('Kayıt Alındı') : Tr('Dosya Açılamadı'), `<p>${ok ? Tr`Kayıt ${n}. yuvaya yazıldı.` : Tr('Bu dosya bir Frontier\'s End kaydı değil ya da bozuk.')}</p>`);
  },
});
const ic_ = (n) => Icons.glyph(n, '#e8dcc0');
