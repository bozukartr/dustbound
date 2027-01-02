'use strict';
/* ==========================================================
   FRONTIER'S END — "Geriye Kalan İsim" (hikâyenin motoru, G nesnesine eklenir)
   Sözler: js/tale_text.js. Sinematikler: js/story_film.js, js/tale_film.js.
   Hikâye görev değildir. Ekranda hedef, işaret, süre ya da başarısızlık yazısı çıkmaz; oyuncu hayatını yaşarken karşısına
   küçük izler çıkar (T.tr), bildikleri Günlük'teki İsimler defterine düşer (T.nt).
     İz       günde en çok bir tane; çatışmada, nişanda, kovalamacada, pencerede ve tezgâhta bekler (taleCalm).
     Ses      Silas'ın uzaktan duyulan cümleleri (TALE_SAY): bir ilk yaşanınca, günde en çok bir kez, oyunu durdurmadan.
     Konuşma  taleTalk: oyuncu konuşurken yürür, uzaklaşırsa konuşma susar, dönünce kaldığı yerden sürer. Seçenekler
              ekranın altında durur, dünya durmaz (1-4 tuşları, dokunma, oyun kolunda yön tuşları).
     Beş kişi Garrick, Marsh, Reddick, Oakes, Reyes: oyunun kendi esnafı, şerifi, papazı ve nakliyecisi olarak yaşarlar;
              ölebilirler. Tutanağı okuduktan sonra onlarla yüzleşilebilir (T.fate).
     Final    mezar taşı ve bir kanıt (tutanak, kütük sayfası ya da Reyes) bulununca tepedeki ateş artık sönmez.
   Hiçbir adım zorunlu değildir; ilgilenmeyen oyuncuya 1906'da postadan bir paket gelir.
   ========================================================== */
const TALE = {
  HEAR: 135, LOST: 45,                                    // konuşma bu kadar uzaktan duyulur; bu kadar saniye dönülmezse biter
  ASH: 60, HILL: [430, 1500], DARK: 190, SIT: 46,          // ikinci ateşin uzaklığı (adım); tepe ateşinin eve uzaklığı; yaklaşınca söner; başına oturma
  GHOST: 2300, STONE: 120, ROCK: [16, 8],                  // "Dön." menzili; taşın sahnesi; taşın yeri (Hollow Rock'ın merkezinden, karo)
  LATE: 1906, FIRST: 1877,
};
/* hikâyenin insanları: kasabadaki görünüşleri js/story_film.js STORY_CAST'te; nerede yaşadıkları burada */
const TALE_PEOPLE = {
  garrick: { n: () => 'Edwin Garrick', town: 'stclement', type: 'bank', who: 'G', key: 'garrick2', note: 'imzaG', look: 'garrick' },
  marsh: { n: () => Tr('Dr. Adelaide Marsh'), town: 'stclement', type: 'doctor', who: 'M', key: 'marsh3', note: 'imzaM', look: 'marsh' },
  reddick: { n: () => 'Amos Reddick', town: 'fortmercy', type: 'sheriff', who: 'R', key: 'reddick2', note: 'imzaR', look: 'reddick' },
  oakes: { n: () => Tr('Peder Anselm Oakes'), town: 'millbrook', type: 'church', who: 'O', key: 'oakes2', note: 'imzaO', look: 'oakes' },
  reyes: { n: () => 'Mateo Reyes', town: 'sanrafael', type: null, who: 'Y', key: 'reyes2', note: 'kinin', look: 'reyes' },
};

/* hikâyenin yerdeki küçük eşyaları: sönmüş ateş, tepedeki ateş, kupa, kinin kutuları, çiçek, çakıllar, tahta at */
class TaleProp extends Ent {
  constructor(x, y, type, o = {}) { super(x, y); this.kind = 'tale'; this.type = type; this.r = 0; this.low = true; this.keep = true; this.quest = 'tale'; this.ang = o.ang || 0; this.n = o.n || 0; this.z = o.z || 0; Object.assign(this, o); }
  get lit() { return this.type === 'fire'; }
  update(dt) {
    if (this.type === 'fire') FX.fireSource(this.x, this.y);
    else if (this.type === 'ash' && this.warm > 0) { this.warm -= dt; if (Math.random() < dt * 2.2) { const p = G.parts.add('dust', this.x + rnd(-1.5, 1.5), this.y - 1, rnd(-2, 3), rnd(-9, -5), rnd(1.6, 2.6), 1.6, '#a8a49c'); if (p) { p.vz = rnd(10, 16); p.z = 2; } } }
  }
  draw(ctx) {
    const x = this.x, y = this.y - (this.z || 0) * 0.7;
    if (this.type === 'fire' || this.type === 'ash') {
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; Spr.circ(ctx, x + Math.cos(a) * 4.5, y + Math.sin(a) * 3.5, 1.4, '#6a6660'); }
      Spr.circ(ctx, x, y, 3, '#2a2622'); Spr.line(ctx, x - 3, y - 1, x + 3, y + 1, '#2f2620', 1.6); Spr.line(ctx, x - 3, y + 1, x + 3, y - 1, '#2f2620', 1.6);
      if (this.type === 'fire') Spr.fire(ctx, x, y, G.t, 0.9); else this.cup2(ctx, x + 8, y + 3);
    } else if (this.type === 'cup' || this.type === 'cupdown') this.cup2(ctx, x, y);
    else if (this.type === 'kinin') { for (let k = 0; k < Math.min(this.n, 9); k++) { ctx.fillStyle = k % 2 ? '#c8bfa6' : '#b9ad90'; ctx.fillRect(x - 7 + k * 1.7, y - 3, 1.4, 3); ctx.fillStyle = '#8a3a2a'; ctx.fillRect(x - 7 + k * 1.7, y - 2, 1.4, 0.8); } }
    else if (this.type === 'cakil') for (let k = 0; k < this.n; k++) Spr.circ(ctx, x - 8 + (k % 9) * 2, y + Math.floor(k / 9) * 2, 0.8, k % 3 ? '#9a958a' : '#b4aea0');
    else if (this.type === 'cicek') for (let k = 0; k < 3 + this.n * 3; k++) Spr.circ(ctx, x + (k % 3) * 1.6 - 1.6 + this.id % 2, y - 1 + Math.floor(k / 3) * 1.4, 0.8, k % 2 ? '#e9c153' : '#d8e0ea');
    else if (this.type === 'tahta') { ctx.fillStyle = '#8a8e90'; ctx.fillRect(x - 3, y - 4, 6, 4); }
  }
  cup2(ctx, x, y) { ctx.fillStyle = '#a9aeb0'; ctx.fillRect(x - 1.2, y - 2.6, 2.4, 2.6); ctx.fillStyle = this.type === 'cupdown' ? '#8a8f92' : '#2a1c12'; ctx.fillRect(x - 0.9, y - 2.6, 1.8, 0.7); }
  /* 3B model (js/view3d.js); m: D3.Mesh, birim dünya pikseli */
  build3(m, D3) {
    const C = D3.C, M = D3.MAT, F = D3.F || {};
    m.set({ mat: M.SOLID, flags: 0, wind: 0, bone: 0 });
    const cup = (x, y, z, up) => { m.cyl(x, y, z, 1.0, 2.3, C('#a7adb0'), { seg: 10, r2: 1.12 }); if (up) m.cyl(x, y + 2.05, z, 0.95, 0.3, C('#23160e'), { seg: 10 }); m.tube([[x + 1, y + 0.6, z], [x + 1.9, y + 1.1, z], [x + 1, y + 1.8, z]][0], [x + 1.7, y + 1.2, z], 0.16, 0.16, C('#8d9396'), { seg: 5 }); };
    if (this.type === 'fire' || this.type === 'ash') {
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.2 * Math.sin(k * 7), r = 5.1 + 0.4 * Math.sin(k * 3.3); m.ell(Math.cos(a) * r, 0.7, Math.sin(a) * r, 1.45 + 0.3 * Math.sin(k * 5), 1.05, 1.25, C(k % 2 ? '#6d6a64' : '#7d786f'), { nu: 7, nv: 5 }); }
      m.ell(0, 0.12, 0, 4.4, 0.34, 4.4, C('#3a3632'), { nu: 14, nv: 4 }); m.ell(0.5, 0.3, -0.4, 2.8, 0.42, 2.6, C('#8a857c'), { nu: 12, nv: 4 });
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI + 0.3; m.tube([Math.cos(a) * -3.4, 0.5, Math.sin(a) * -3.4], [Math.cos(a) * 3.2, 1.2, Math.sin(a) * 3.2], 0.55, 0.42, C(k % 2 ? '#1f1a17' : '#2b221c'), { seg: 7 }); }
      if (this.type === 'fire') { m.set({ mat: M.FIRE, flags: F.NOSHADOW || 0 }); m.cyl(0, 0.5, 0, 2.4, 6.4, C('#f0a030'), { seg: 8, r2: 0.25 }); m.cyl(0.8, 0.5, 0.6, 1.3, 4.0, C('#ffd070'), { seg: 7, r2: 0.2 }); m.set({ mat: M.SOLID, flags: 0 }); }
      if (this.type === 'ash') cup(9, 0.1, 3, 1);
    } else if (this.type === 'cup') cup(0, 0.05, 0, 1);
    else if (this.type === 'cukur') { m.box(0, 0.12, 0, 6.6, 0.1, 12.6, C('#1d140e')); for (let k = 0; k < 11; k++) m.ell(12 + Math.sin(k * 4) * 2.2, 0.8 + (k % 3) * 0.8, -9 + k * 1.8, 3.4 + Math.sin(k * 7), 2.0 - (k % 3) * 0.3, 2.8, C(k % 2 ? '#5f4431' : '#6f5140'), { nu: 9, nv: 6 }); }
    else if (this.type === 'toprak') { m.ell(0, 0.2, 0, 6.0, 1.5, 11.6, C('#66493a'), { nu: 22, nv: 8 }); for (let k = 0; k < 26; k++) m.ell(Math.sin(k * 5.3) * 5.4, 0.9 + 0.5 * Math.cos(k * 5.3) ** 2, -10.5 + k * 0.82, 0.9 + 0.4 * Math.sin(k * 3), 0.45, 0.8, C(k % 2 ? '#5a3f30' : '#775747'), { nu: 6, nv: 4 }); }
    else if (this.type === 'cupdown') cup(0, 0.05, 0, 0);
    else if (this.type === 'kinin') for (let k = 0; k < Math.min(this.n, 24); k++) { const x = -5.6 + (k % 12) * 1.0, y = 0.8 + Math.floor(k / 12) * 6.5; m.box(x, y, 1.0 + Math.sin(k * 9) * 0.12, 0.42, 0.8, 0.6, C(k % 3 ? '#a59c84' : '#978d74')); m.box(x, y + 0.1, 1.62, 0.40, 0.30, 0.03, C('#7a3428')); }
    else if (this.type === 'cakil') for (let k = 0; k < this.n; k++) m.ell(-8 + (k % 10) * 1.75 + Math.sin(k * 5) * 0.3, 0.35, Math.floor(k / 10) * 1.9 + Math.sin(k * 3) * 0.2, 0.72 + 0.14 * Math.sin(k * 7), 0.42, 0.62, C(['#9d988c', '#b7b1a2', '#857f74'][k % 3]), { nu: 8, nv: 5 });
    else if (this.type === 'cicek') for (let q = 0; q <= this.n; q++) for (let k = 0; k < 6; k++) { const x = q * 4.4 + Math.sin(k * 2.1) * 0.9, z = Math.cos(k * 1.7) * 0.7; m.tube([q * 4.4 + 2.6, 0.25, 0.4], [x, 0.7 + (k % 3) * 0.2, z - 1], 0.09, 0.07, C('#4f6238'), { seg: 4 }); m.ell(x, 0.8 + (k % 3) * 0.2, z - 1.1, 0.42, 0.34, 0.42, C(q ? '#cfd8e6' : k % 2 ? '#e9c153' : '#fff2cf'), { nu: 7, nv: 5 }); }
    else if (this.type === 'tabanca') { const st = C('#55585c'), wd = C('#5c3a22'); m.tube([1.0, 0.55, 0], [5.4, 0.55, 0], 0.30, 0.27, st, { seg: 8 }); m.box(0.6, 0.55, 0, 1.2, 0.48, 0.26, st); m.tube([0.3, 0.55, -0.42], [0.3, 0.55, 0.42], 0.62, 0.62, st, { seg: 10 }); m.tube([-0.7, 0.5, 0], [-2.5, 0.42, 1.15], 0.46, 0.60, wd, { seg: 8 }); }
    else if (this.type === 'sayfa') { m.box(0, 0.06, 0, 2.6, 0.05, 3.4, C('#e6d6ae')); for (let k = 0; k < 9; k++) m.box(-0.2 + 0.3 * Math.sin(k * 5), 0.13, -2.6 + k * 0.62, 1.7 + 0.4 * Math.sin(k * 3), 0.02, 0.07, C('#5a4630')); }
    else if (this.type === 'tahta') { m.cyl(0, 0, 0, 2.5, 4.4, C('#8b9093'), { seg: 14 }); m.cyl(0, 4.4, 0, 2.5, 0.3, C('#a5abae'), { seg: 14 }); }
  }
}

const TaleSystems = {
  /* ---------------- durum ---------------- */
  taleNew(on, old) {
    this.tale = on ? { v: 1, tr: {}, nt: [], say: {}, sayDay: -1, trDay: -1, mute: 0, at: {}, met: {}, fate: {}, pf: {}, papers: [], q: [], silas: 'uzak' } : null;
    this.tk = null; this._tale = { t: 0, props: {}, ppl: {}, vo: null };
    if (on && old) this.taleBackfill();
  },
  /* eski kayıt: çoktan yaşanmış ilkler bir daha söylenmez */
  taleBackfill() {
    const T = this.tale, S = this.stats || {}, d = this.day, seen = (k, c) => { if (c) T.say[k] = d; };
    seen('sabah', d > 0); seen('gece', S.camps); seen('yemek', d > 1); seen('kazanc', S.earned); seen('av', S.animals); seen('kan', S.kills); seen('yardim', S.helped); seen('dukkan', S.businesses); seen('satis', S.served); seen('calisan', S.hired);
    seen('ev', S.homesBuilt || (this.props || []).length); seen('evlilik', this.family && this.family.spouse); seen('cocuk', S.children); seen('tren', S.trainRides); seen('at', d > 3); seen('karaAt', d > 3); seen('zengin', this.player.money + (this.bank || 0) > 10000); seen('otuz', this.age > 30); seen('yuzyil', this.year > 1900);
  },
  saveTale() { return this.tale; },
  loadTale(d, save) {
    const old = save && save.profile && save.profile.story !== false && !d && !window.__testNoStory;
    this.taleNew(!!d || !!old, old);
    if (d) { Object.assign(this.tale, d); this.tale.q = d.q || []; }
    this.taleWorld();
    // eski hikâyelerden biri sürerken kaydedilmiş oyun: hikâye kapanır, kazanılan her şey kalır
    if (old && save.story && save.story.on && !save.story.done) setTimeout(() => { if (this.state === 'play') UI.help(Tr('Eski hikâye bu sürümde kapandı. Kazandıkların sende kaldı. <b>Yeni hikâye</b> kendiliğinden başlar: yalnızca yaşa.'), 9); }, 2500);
  },
  get taleOn() { return !!this.tale; },
  taleHas(k) { return !!(this.tale && this.tale.pf[k]); },
  taleSeen(k) { return !!(this.tale && this.tale.tr[k] !== undefined); },
  /* oyuncu kim olduğunu biliyor mu */
  taleKnows() { const T = this.tale; return !!(T && (T.pf.sayfa || T.end)); },
  /* Hollow Rock adını duymuş mu (kâtibe sorabilmek için) */
  taleHeard() { const T = this.tale; return !!(T && (T.stone || ['mektup', 'edith', 'tabela', 'ilan', 'harita', 'kutular', 'yer'].some(k => T.tr[k] !== undefined))) || !!(this.ruinNotes && Object.keys(this.ruinNotes).some(k => k.startsWith('hr_') && k !== 'hr_fort' && k !== 'hr_payroll')); },
  taleReady() { const T = this.tale; return !!(T && T.stone !== undefined && !T.end && T.silas !== 'öldü' && (T.pf.tutanak || T.pf.sayfa || T.pf.reyes)); },
  taleGone(k) { const T = this.tale, f = T && T.fate[k]; if (!f) return false; if (f === 'öldü' || f === 'ates') return true; if (this.day <= ((T.fateDay || {})[k] ?? -1)) return false; return k === 'reddick' ? f === 'bagis' || f === 'acikla' : k === 'garrick' ? f === 'acikla' : k === 'marsh' ? f === 'acikla' : k === 'reyes' ? f === 'acikla' : false; },
  taleDead(k) { const f = this.tale && this.tale.fate[k]; return f === 'öldü' || f === 'ates'; },
  taleGhost() { return this._ghost || (this._ghost = this.world.pois.find(p => p.type === 'ghost')); },
  /* iz görüldü: günün izi budur; defterine düşer */
  taleHit(k, note = k) { const T = this.tale; if (T.tr[k] === undefined) { T.tr[k] = this.day; T.trDay = this.day; } if (note) this.taleNote(note); },
  taleNote(k) {
    const T = this.tale; if (!T || T.nt.some(n => n[0] === k)) return;
    T.nt.push([k, this.day]); T.fresh = 1; if (T.nt.length >= 15) this.unlock('tale_book'); UI.feed(Tr`✒️ İsimler defterine bir not düştün (${Input.glyph('journal')})`);
  },
  taleProof(k) { const T = this.tale; if (T.pf[k] === undefined) T.pf[k] = this.day; if (k === 'sayfa') { this.talePaper('sayfa', 1); this.taleNote('sayfa'); } else if (k === 'tutanak') this.taleNote('tutanak'); else if (k === 'reyes') this.taleNote('kinin'); },
  /* kâğıt: card ile ekranın kenarında kısa süre durur (oyun durmaz), yoksa okuma penceresi */
  talePaper(k, card) {
    const T = this.tale, [t, x] = TALE_PAPER[k](); if (!T.papers.includes(k)) T.papers.push(k);
    Audio_.play('paper', { vol: 0.6 }) || Audio_.ui('pick');
    if (k === 'son') { const v = x.replace(/<br>/g, ' ').replace(/\s+/g, ' '); Audio_.voPreload(v, I18N.lang).then(() => Audio_.voice(v, I18N.lang, { rev: 0 })); }   // kapalı mektubu yazanın sesi okur
    if (card || this.tk && this.tk.film) UI.taleCard(t, x, 9); else UI.info(t, `<p class="note">${x}</p>`);
  },

  /* ---------------- dünya: taş, ağaç ---------------- */
  taleWorld() {
    this._ghost = null; const g = this.taleGhost(), W = this.world; if (!g || !W.memorialPlots) return;
    const tx = g.tx + TALE.ROCK[0], ty = g.ty + TALE.ROCK[1], i = ty * WW + tx, on = !!this.tale, st = W._taleSt || (W._taleSt = { obj: [] });
    for (const [j, o, s] of st.obj) { W.obj[j] = o; W.solid[j] = s; } st.obj = [];
    if (on) {
      const put = (j, o, s) => { st.obj.push([j, W.obj[j], W.solid[j]]); W.obj[j] = o; W.solid[j] = s; };
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const j = i + y * WW + x; if (W.obj[j] && !(W.flags[j] & 8)) put(j, 0, 0); }
      put(i, O.HEADSTONE, SOLID_O[O.HEADSTONE]); put(i - WW + 2, O.OAK, SOLID_O[O.OAK]);
      W.memorialPlots.set(i, { site: { n: 'Hollow Rock', x: g.x, y: g.y, tx: g.tx, ty: g.ty }, tale: 1, records: [{ id: 'tale:cocuk', name: this.player ? (this.tale.name0 || this.player.name) : '', year: 1876, day: -1, slot: 99, kin: { id: 'tale:silas' } }] });
      if (this.tale.grave2) { const k = i - 2; put(k, O.HEADSTONE, SOLID_O[O.HEADSTONE]); W.memorialPlots.set(k, { site: { n: 'Hollow Rock' }, tale: 2, records: [{ id: 'tale:silasmezar', name: 'Silas', year: this.tale.grave2.y, day: -1, slot: 99, kin: { id: '-' } }] }); }
    }
    W.refreshArea(tx - 3, ty - 3, tx + 3, ty + 3);
  },
  taleStone() { const g = this.taleGhost(); return g ? [(g.tx + TALE.ROCK[0]) * TS + 8, (g.ty + TALE.ROCK[1]) * TS + 8] : null; },

  /* ---------------- kasabadaki insanlar ---------------- */
  /* b yapısının tezgâhındaki kişi hikâyenin insanı mı. Garrick'in her kasabada şubesi vardır: ilk tanıştığın yerde kalır */
  talePersonAt(b) {
    const T = this.tale; if (!T || this.bizOf(b)) return null;
    const k = b.type === 'bank' ? 'garrick' : b.type === 'doctor' ? 'marsh' : b.type === 'sheriff' ? 'reddick' : b.type === 'church' ? 'oakes' : null; if (!k || this.taleGone(k)) return null;
    const at = T.at[k]; if (k === 'garrick') return !at || at === b.town ? k : null; if (k === 'oakes') return at ? (at === b.town ? k : null) : b.town !== 'harlow' ? k : null;
    return b.town === TALE_PEOPLE[k].town ? k : null;
  },
  /* b yapısı hikâyede kalan bir imzanın işyeri mi: oyuncu o kişiyle hesaplaşana dek kasaba terk edilse de kapanmaz (js/devworld.js) */
  taleNeeds(b) { const T = this.tale; if (!T || T.end) return false; const k = this.talePersonAt(b); return !!k && !T.fate[k] && b.town === (T.at[k] || TALE_PEOPLE[k].town); },
  taleStaff(n, b) { const k = this.talePersonAt(b); if (k) this.taleDress(n, k); },
  taleDress(n, k) { const p = TALE_PEOPLE[k]; n.tale = k; n.name = p.n(); n.look = Object.assign({}, STORY_CAST[p.look]); n.sex = n.look.sex; n.coatLen = n.look.coatLen; n.keep = true; },
  /* konuşulan kişinin ekrandaki adı: tanımadan önce meslek adı */
  taleName(w) { const K = this.tk, T = this.tale; if (K && K.names && K.names[w]) return K.names[w]; if (w === 'S' && !(T.end || (K && K.key === 'ates'))) return Tr('Yabancı'); return (TALE_WHO[w] || (() => w))(); },

  /* ---------------- Silas'ın sesi ---------------- */
  /* now: günün hakkını ve sessizliği beklemez */
  taleSay(k, now) {
    const T = this.tale; if (!T || T.silas === 'öldü') return; if (T.say[k] !== undefined) return;
    if (T.end && !TALE_AFTER[k] && !now) return;
    T.say[k] = this.day; if (!now && this.day < T.mute) return;
    T.q.push({ k, d: this.day, now: now ? 1 : 0, a: T.end && TALE_AFTER[k] ? 1 : 0 }); if (T.q.length > 5) T.q.splice(0, T.q.length - 5);
  },
  /* Silas öldükten sonra oyuncunun sesi */
  taleMe(k) { const T = this.tale; if (!T || T.silas !== 'öldü' || !T.end || T.say['me_' + k] !== undefined || this.day < (T.meDay || 1e9)) return; T.say['me_' + k] = this.day; T.q.push({ k, d: this.day, me: 1 }); },
  taleVoiceTick(dt) {
    const T = this.tale, V = this._tale; if (V.voT > 0) V.voT -= dt;
    if (!T.q.length || V.voT > 0 || this.tk || !this.taleQuiet()) return;
    T.q = T.q.filter(q => q.now || this.day - q.d <= 2);
    const i = T.q.findIndex(q => q.now || (T.sayDay !== this.day && (!q.wait || this.hour >= q.wait))); if (i < 0) return;
    const q = T.q.splice(i, 1)[0]; if (this.settings.taleVoice === false && !q.now) return;
    const x = tSex((q.me ? TALE_ME : q.a ? TALE_AFTER : TALE_SAY)[q.k]()), sex = q.me ? this.player.look.sex : undefined; if (!q.now) T.sayDay = this.day;
    V.voT = 60;
    Audio_.voPreload(x, I18N.lang, sex).then(() => {
      if (this.state !== 'play' || !this.tale) return;
      const d = Math.max((Audio_.voice(x, I18N.lang, { sex, rev: 0, vol: 0.95 }) || 0) + 0.8, this.taleDur(x));
      UI.taleVoice(q.me ? this.player.name : T.end ? 'Silas' : '', x, d); V.voT = d + 1.5;
    });
  },
  taleDur(x) { return window.__taleFast ? 0.05 : clamp(1.4 + x.length * 0.056, 2.1, 9); },
  /* söz söylenebilir mi: pencere, çatışma, nişan, kovalamaca yok; ekranda başka altyazı yok */
  taleQuiet() { const P = this.player; return this.state === 'play' && !this.cine && !UI.isModal() && UI.state !== 'fade' && !P.aiming && !P.deadeye && this.law.level === 0 && !this.wheelOpen && UI.el.sub.classList.contains('hidden'); },
  /* iz çıkabilir mi: sakin, eli boş, tezgâhta ve düzenlemede değil, yakınında düşman yok */
  taleCalm() {
    const P = this.player; if (!this.taleQuiet() || this.counter || this.homeEdit || this.binoc || P.rope || P.bury || this.poker || this.tk) return false;
    for (const e of this.ents) if (e.hostile && !e.dead && !e.bound && !e.remove && dist2(e.x, e.y, P.x, P.y) < 420 * 420) return false;
    return true;
  },
  /* oyuncunun aklından geçen: altyazı, seslendirilmez */
  taleThink(x) { UI.taleVoice('', `(${x})`, this.taleDur(x) + 0.6, 'th'); },

  /* ---------------- konuşma ---------------- */
  /* key: TALE_TALK; o: { e: karşıdaki, ents: {N: başka konuşan}, names, far (uzaklık önemsiz), done(tam), delay, nodes } */
  taleTalk(key, o = {}) {
    if (this.tk) return false;
    const nodes = o.nodes || TALE_TALK[key]();
    this.tk = Object.assign({ key, q: nodes.slice(), t: o.delay || 0.4, lost: 0, asked: {} }, o); if (o.e) { o.e.talkK = this.tk; o.e.goal = null; }
    for (const n of nodes) if (Array.isArray(n) && n[1] && typeof n[1] === 'string') Audio_.voPreload(tSex(n[1]), I18N.lang);
    return true;
  },
  taleTalkEnd(full) {
    const K = this.tk; if (!K) return; this.tk = null; UI.taleAsk(null); if (K.e && K.e.talkK === K) K.e.talkK = null; if (!full) Audio_.voiceStop();
    if (full ? K.done : K.fail) (full ? K.done : K.fail).call(this, K);
  },
  taleTalkTick(dt) {
    const K = this.tk; if (!K) return; const P = this.player, e = K.e;
    if (e && (e.dead || e.remove || e.hostile || e.bound)) { this.taleTalkEnd(false); return; }
    if (this.law.level > 0 && !K.law) { this.taleTalkEnd(false); return; }
    if (UI.isModal() || UI.state === 'fade' || this.state !== 'play') { UI.taleAsk(null, 1); return; }
    const d = e ? dist(e.x, e.y, P.x, P.y) : 0;
    if (e && !K.far && d > TALE.HEAR) { K.lost += dt; UI.taleAsk(null, 1); if (K.lost > TALE.LOST || d > 900) this.taleTalkEnd(false); return; }
    K.lost = 0;
    if (e && !e.mounted) { const a = Math.atan2(P.y - e.y, P.x - e.x); e.ang = turnTo(e.ang, a, dt * 4); e.lookAt = a; }
    if (K.ask) { UI.taleAsk(K.ask); return; }
    if (K.line && !K.line.skipT && Input.keyTap('Enter', 'NumpadEnter', 'Space')) { Audio_.voiceStop(); K.t = 0; }
    if ((K.t -= dt) > 0) return;
    this.taleNext();
  },
  taleNext() {
    const K = this.tk; if (!K) return; K.line = null;
    const n = K.q.shift(); if (n === undefined) { this.taleTalkEnd(true); return; }
    if (typeof n === 'function') { n.call(this); K.t = 0.05; return; }
    if (n.menu) { K.menu = n.menu; K.q.unshift({ ask: TALE_TALK[n.menu]().filter(o => !K.asked[o.k]), menu1: n.menu }); return; }
    if (n.ask) {
      const L = n.ask.filter(o => !o.if || o.if()); if (!L.length) { K.t = 0; return; }
      K.ask = L.map(o => ({ t: tSex(o.t), o, fn: () => this.talePick(o, n.menu1) })); return;
    }
    const [w, x, o] = n;
    if (w === '-') { K.t = window.__taleFast ? 0.02 : x; return; }
    const s = tSex(x), e = (K.ents && K.ents[w]) || (w !== 'N' && w !== 'P' ? K.e : null);
    const vd = Audio_.voice(s, I18N.lang, { rev: 0 }) || 0, d = vd && !window.__taleFast ? vd + 0.35 : this.taleDur(s);
    K.line = o || {}; K.t = d; UI.subtitle(this.taleName(w), s, d + 0.1);
    if (e && !e.dead) { Bubbles.add(e, '', d - 0.2, true); if (!e.anim && !e.mounted && chance(0.55)) this.setAnim(e, pick(['gesture', 'shrug', 'rub', 'point'])); }
  },
  talePick(o, menu) {
    const K = this.tk; if (!K) return; K.ask = null; UI.taleAsk(null); Audio_.ui('ok');
    if (!/^\(/.test(o.t)) UI.subtitle(this.player.name, tSex(o.t), 1.4, true); K.t = /^\(/.test(o.t) || window.__taleFast ? 0.05 : 1.1; K.pick = o.k;
    if (menu) { K.asked[o.k] = 1; if (!o.end) K.q.unshift({ menu }); }
    K.q.unshift(...(o.go || []));
  },
  /* 1-4 tuşları, yön tuşları ve oyun kolu: seçenek açıkken silah değiştirmez (G.update, tuşlar işlenmeden önce çağırır) */
  taleKeys() {
    const K = this.tk; if (!K || !K.ask || K.lost > 0 || UI.isModal()) return;
    const I = Input, L = K.ask; for (let i = 0; i < L.length; i++) if (I.keyTap('Digit' + (i + 1), 'Numpad' + (i + 1))) { I.justKeys.delete('Digit' + (i + 1)); I.justKeys.delete('Numpad' + (i + 1)); L[i].fn(); return; }
    const up = I.keyTap('ArrowUp') || I.padTap(PS.UP), dn = I.keyTap('ArrowDown') || I.padTap(PS.DOWN); if (up || dn) { K.sel = ((K.sel === undefined ? (dn ? -1 : 0) : K.sel) + (dn ? 1 : -1) + L.length) % L.length; UI.taleAsk(L, 0, K.sel); }
    if (K.sel !== undefined && (I.keyTap('Enter', 'NumpadEnter') || I.padTap(PS.X))) { const q = L[K.sel]; K.sel = undefined; if (q) q.fn(); }
  },

  /* ---------------- akış ---------------- */
  taleTick(dt) {
    if (!this.tale) return; this.taleTalkTick(dt); this.taleVoiceTick(dt);
    const V = this._tale; if ((V.t -= dt) > 0) return; V.t = 0.5;
    try { this.taleSlow(); } catch (e) { if (!V.err) { V.err = 1; console.warn('hikâye', e); } }
  },
  taleSlow() {
    const T = this.tale, P = this.player, W = this.world, h = this.hour, d = this.day, S = this.stats, first = this.taleFresh();
    if (T.done && !this.achieved.story) this.unlock('story');   // finali eski sürümde bitirmiş kayıtlar da alır
    /* --- yaşananlardan Silas'ın cümleleri --- */
    if (!T.say.sabah && this.playtime > 150 && h > 5 && h < 20) this.taleSay('sabah');
    if (S.earned > 0.4) this.taleSay(T.end ? 'para' : 'kazanc');
    if (S.helped) { this.taleSay('yardim'); }
    if (S.businesses) this.taleSay('dukkan');
    if (S.served) this.taleSay('satis');
    if (S.hired) this.taleSay('calisan');
    if (S.homesBuilt || this.props.length) this.taleSay('ev');
    if (this.family.spouse) this.taleSay('evlilik');
    if (S.children) this.taleSay('cocuk');
    if (S.jailedTale) this.taleSay('hapis');
    const cash = P.money + (this.bank || 0); T.maxCash = Math.max(T.maxCash || 0, cash);
    if (cash >= 10000) this.taleSay('zengin'); if (T.maxCash > 300 && cash < 2 && !this.biz.length) this.taleSay('iflas');
    if (this.year >= 1900) this.taleSay('yuzyil'); if (this.age >= 30) this.taleSay('otuz');
    if (T.mute && d >= T.mute && T.mute < 1e8) { T.mute = 0; this.taleSay('kustu'); }
    const env = this.envCache || {}; if (env.snow > 0.35 || taleSnow(W, P)) { this.taleSay('kar'); this.taleMe('kar'); }
    if (taleSea(W, P)) this.taleSay('deniz');
    if (P.carShown || (P.riding && P.riding.motor && P.riding.owner === 'player')) this.taleSay('oto');
    if (T.silas === 'öldü') { if (S.children > (T.kids || 0)) this.taleMe('cocuk'); if (S.businesses > (T.shops || 0)) this.taleMe('dukkan'); if (S.helped > (T.helps || 0)) this.taleMe('yardim'); if (this.age >= 52) this.taleMe('elliiki'); }
    const summer = this.season === 1 && (h >= 21 || h < 3), sy = this.year; if (summer && T.sumY !== sy) { T.sumY = sy; if (T.silas === 'öldü') this.taleMe('yaz'); else { delete T.say.yaz; this.taleSay('yaz'); } }
    if (T.stone !== undefined && !T.say.buldu && (h >= 20.5 || h < 4 || d > T.stone)) this.taleSay('buldu', 1);

    this.taleLeft(); this.taleEnts(h, summer);
    if (T.silas !== 'öldü' && T.end && d >= T.endDay + this.dpy && this.season === 3 && h > 5) this.taleSilasDies();
    if (T.silas !== 'öldü' && !T.end && this.year >= TALE.LATE) { T.silas = 'öldü'; T.late = 1; T.deadDay = d; }
    if (this.tk || !this.taleCalm()) return;
    if (this.taleGhostTick()) return;
    if (this.tale.end) { if (this.taleAfterTick(h, d)) return; } else if (first && this.taleTraces(h, d)) return;
  },
  /* bugün başka iz çıkmadı mı */
  taleFresh() { return this.tale.trDay !== this.day || !!window.__taleAll; },
  /* oyuncunun ilk ilgilendiği iz kümeleri: sırayla bakılır, uygun olan ilki çıkar */
  taleTraces(h, d) {
    const T = this.tale, P = this.player, b = this.insideB, no = (k) => T.tr[k] === undefined, day = h > 7 && h < 20, s = b && b.staffNpc && !b.staffNpc.dead && !b.staffNpc.remove ? b.staffNpc : null, near = s && dist(s.x, s.y, P.x, P.y) < 92, t = this.curTown && this.world.towns.find(x => x.id === this.curTown);
    if (near && s.tale && !s.nightClerk) {
      const k = s.tale;
      if (k === 'garrick' && no('garrick')) return this.taleTalk('garrick1', { e: s, names: { G: Tr('Banka Müdürü') }, done() { T.at.garrick = b.town; T.met.garrick = d; T.half = 1; this.taleHit('garrick'); UI.feed(Tr('🏦 Garrick bankasının sana vereceği kredinin faizi yarı yarıya.')); } });
      if (k === 'oakes' && no('oakes')) { const n = this.ents.find(e => e.kind === 'npc' && !e.dead && e !== s && e.sex === 'f' && this.world.buildingAtPx(e.x, e.y) === b); return this.taleTalk('oakes1', { e: s, ents: { N: n }, names: { O: s.name }, done() { T.at.oakes = b.town; T.met.oakes = d; this.taleHit('oakes'); } }); }
      if (k === 'marsh' && !no('marsh') && no('humma') && d > T.tr.marsh) return this.taleTalk('marsh2', { e: s, done() { this.taleHit('humma'); } });
      if (k === 'marsh' && no('marsh') && d > 8) return this.taleTalk('marsh1', { e: s, nodes: [['M', Tr('Sıra beklemeyin, oturun. Neyiniz var?')], ['M', Tr('Hiçbir şey mi? Güzel. O zaman borcunuz da yok. Ben zaten borç yazmam.')]], done() { T.met.marsh = d; this.taleHit('marsh', null); this.taleNote('marshIki'); } });
    }
    // tabeladaki soyadı: kendi dükkânında bir müşteri
    if (no('tabela') && b && this.bizOf(b) && d > 2) { const c = this.ents.find(e => e.kind === 'npc' && !e.dead && !e.staffOf && !e.bizS && e.res && this.world.buildingAtPx(e.x, e.y) === b && dist(e.x, e.y, P.x, P.y) < 120); if (c) { c.browseB = null; c.pauseT = 30; return this.taleTalk('tabela', { e: c, names: { C: c.name }, done() { this.taleHit('tabela'); } }); } }
    // kilise levhası, kasabada posta, eski istasyonda Edith
    if (t && day && !P.riding && this.taleMail(d, no)) return true;
    // tepedeki ışığa ilk bakış ve sıcak kül taleEnts'te kurulur; ateş başındaki yabancı: gece, yolda
    if (no('yabanci') && d >= 2 && (h >= 20.5 || h < 3) && !b && !t && !this.events.some(e => e.type === 'campfire' && !e.gone) && Math.random() < 0.02) return this.taleCampfire();
    // Reyes'in yarım kalan şarkısı
    if (no('sarkisi') && !no('reyes')) { const y = this.taleHauler(); if (y && y.ent && !y.ent.remove && !t && dist(y.ent.x, y.ent.y, P.x, P.y) < 150) return this.taleSong(y); }
    return false;
  },
  taleMail(d, no) {
    const T = this.tale;
    if (no('mektup') && d >= 4) { this.taleHit('mektup'); UI.feed(Tr('✉️ Postacı eline bir mektup tutuşturdu.')); this.talePaper('mektup', 1); return true; }
    if (T.gift !== undefined && no('tahta') && d >= T.gift) { this.taleHit('tahta'); this.player.addItem('tale_horse'); UI.feed(Tr('✉️ Postadan küçük bir paket çıktı. Üstünde gönderenin adı yok.')); return true; }
    if (T.late && !T.end && no('paket')) { this.taleHit('paket'); UI.feed(Tr('✉️ Postadan bir paket geldi: teneke bir kupa ve kapalı bir mektup.')); return this.taleTalk('paket', { far: 1, nodes: [{ ask: [{ t: Tr('Mektubu aç.'), go: [() => this.talePaper('son')] }, { t: Tr('Açmadan sakla.'), go: [() => { T.papers.push('son'); }] }, { t: Tr('Yak.'), go: [() => { T.burned = 1; this.taleThink(Tr('Mum hemen tutuştu. Kâğıt uzun sürdü.')); }] }] }] }); }
    if (T.news && T.news.length) { T.news.shift(); this.talePaper('haber', 1); return true; }
    return false;
  },
  /* ateş başındaki yabancı: yol olaylarının kampı kurulur, başında Silas oturur */
  taleCampfire() {
    const ev = { type: 'campfire', done: false, tale: 1 }; if (!this.evCampfire(ev)) return false;
    ev.greeted = true; ev.s.look = Object.assign({}, STORY_CAST.silas); ev.s.name = Tr('Yabancı'); ev.s.sex = 'm'; ev.s.weapon = null; ev.s.quest = 'tale'; ev.s.tale = 'silas'; this.events.push(ev); return true;
  },
  taleCampActs(ev) {
    const P = this.player, sat = P.sitAt && P.sitAt.ev === ev;
    if (!sat) return [{ n: Tr('Ateşin Başına Otur'), fn: () => { if (P.riding) { UI.feed(Tr('Önce atından in.'), 'warn'); return; } this.taleSit(ev, ev.camp, ev.s); if (!ev.said) this.taleTalk('yabanci', { e: ev.s, names: { X: Tr('Yabancı') }, done() { ev.said = 1; this.taleHit('yabanci'); }, fail() {} }); } }];
    const a = [{ n: Tr('Kalk'), fn: () => this.campStand() }]; if (ev.said) a.unshift({ n: Tr('Ateşin Başında Uyu'), fn: () => this.taleSleep(ev) }); return this.tk ? [a[a.length - 1]] : a;
  },
  taleSit(ev, c, s) { const P = this.player, C = ROADEV.CAMP, sx = c.x + C.SEAT[0], sy = c.y + C.SEAT[1], x0 = P.x, y0 = P.y; P.x = sx; P.y = sy; Juice.stepFrom(P, x0, y0, P.ang, 'walk'); P.vx = P.vy = 0; P.crouch = false; P.aiming = false; P.ang = Math.atan2(c.y - sy, c.x - sx); P.sitAt = { x: sx, y: sy, ang: P.ang, ev }; if (s) s.lookAt = Math.atan2(sy - s.y, sx - s.x); },
  /* sabah: yabancı gitmiş, at yemlenmiş, matara dolu, kupa ateşin yanında */
  taleSleep(ev) {
    const P = this.player; UI.fade(() => {
      const mins = (((6.6 - this.hour) % 24 + 24) % 24) * 60; this.advanceClock(mins); this.survivalUpdate(mins, false, true); P.energy = 100; P.hunger = Math.max(P.hunger, 40); P.canteen = CANTEEN_MAX; P.thirst = Math.max(P.thirst, 60); this.campStand();
      const x = ev.x, y = ev.y; this.cfEnd(ev); if (ev.s) ev.s.remove = true; this.addEnt(new TaleProp(x, y, 'ash', { warm: 40 })); const h = this.horse; if (h && !h.dead) { h.hp = h.maxHp || 100; this.horseBeside(h, P.x, P.y); h.bond = Math.min(100, (h.bond || 0) + 3); }
      UI.feed(Tr('Yabancı gitmiş. Atın yemlenmiş, mataran dolu.')); this.saveGame(true);
    }, Tr('Uyuyorsun...'));
  },
  taleSong(y) {
    const e = y.ent; this.taleHit('sarkisi', null); if (this.taleHum) this.taleHum(e.x, e.y); Bubbles.add(e, '♪ ♫', 5); UI.taleVoice('', Tr('(Reyes şarkı söylüyor. Güneye sapan ayrıma gelince susuyor.)'), 5, 'th'); this.taleNote('sarkisi'); return true;
  },

  /* ---------------- olaylar (oyunun her yerinden: qEvent) ---------------- */
  qEvent(type, d) { if (this.tale) try { this.taleEvent(type, d); } catch (e) { console.warn('hikâye olayı', type, e); } },
  taleEvent(type, d) {
    const T = this.tale, P = this.player;
    switch (type) {
      case 'eat': this.taleSay('yemek'); break;
      case 'camp': if (this.isNight || this.hour > 18) this.taleSay('gece'); break;
      case 'sleep': if (d === 'camp') { if (this.isNight || T.end) this.taleSay('gece'); if (T.tr.kul === undefined && !T.ash) this.taleAsh(); } break;
      case 'kill': if (d && d.kind === 'animal' && /deer|elk|buck|geyik/i.test(d.type || '')) this.taleSay('av'); else if (d && d.kind === 'npc') this.taleSay('kan'); break;
      case 'mask': if (d) T.masked = 1; break;
      case 'crime': this.taleSay('suc'); break;
      case 'horse': if (d) this.taleSay(taleBlack(d.look && d.look.col) ? 'karaAt' : 'at'); break;
      case 'horseDead': this.taleSay('kisrak'); break;
      case 'train':   // trenden inince yanına bir kadın gelir (Edith); başka yolculukta Silas'ın cümlesi
        if (T.tr.edith === undefined && this.day >= 3 && !T.end && this.taleFresh()) { const P = this.player, e = this.taleSpawn('edith', P.x + 20, P.y + 6, { ang: Math.PI }); e.leave = 1; this.taleTalk('edith', { e, delay: 1.6, names: { E: Tr('Yanındaki Kadın') }, done() { this.taleHit('edith'); this.taleNote('yer'); } }); } else this.taleSay('tren');
        break;
      case 'brawlLost': this.taleSay('dayak'); break;
      case 'gambleLost': this.taleSay('kumar'); break;
      case 'song': this.taleSay('sarki'); break;
      case 'noFish': this.taleSay('balik'); break;
      case 'passed': this.taleSay('gecti'); break;
      case 'loan': this.taleSay('kredi'); break;
      case 'bury': if (d && d.tale === 'silas') this.taleBuried(d); else this.taleSay('gomme'); break;
      case 'birthday': if (T.tr.tahta === undefined && T.gift === undefined && d >= START_AGE + 1) T.gift = this.day; break;
      case 'jail': this.stats.jailedTale = 1; break;
      case 'news': if (T.tr.ilan === undefined && (this.season === 1 || this.day > 8) && this.taleFresh()) { this.taleHit('ilan'); setTimeout(() => this.talePaper('ilan', 1), 400); } break;
      case 'office': if (d && d.type === 'bank' && T.tr.harita === undefined) { this.taleHit('harita'); this.taleThink(Tr('Duvardaki haritada bir kasabanın adı bıçakla kazınmış. Son dört harfi okunuyor: ROCK.')); } break;
      case 'hired': this.taleHired(d); break;
    }
  },
  /* ilk ölümden dönüş: başında Marsh vardır (js/game.js respawn) */
  taleWake(b) {
    const T = this.tale; if (!T || this.taleGone('marsh')) return; this.taleSay('doktor'); if (T.tr.marsh !== undefined) return;
    this.taleHit('marsh'); T.met.marsh = this.day;
    const go = () => { const P = this.player, n = this.taleSpawn('marsh', P.x + 12, P.y - 4, { ang: Math.PI }); n.leave = 1; this.taleTalk('marsh1', { e: n }); };
    if (Film.can() && Film.has('uyanis')) Film.play('uyanis', { b }).catch(() => {}); else setTimeout(go, 1200);
  },
  /* ilk hafif suç: Reddick görmezden gelir (js/systems.js surrender). doğru dönerse tutuklama olmaz */
  taleMercy(cop, fine) {
    const T = this.tale; if (!T || T.tr.reddick !== undefined || fine > 25 || this.taleGone('reddick') || T.end || !cop || cop.kind !== 'npc') return false;
    this.lawClear(); this.law.bounty = 0; for (const e of this.ents) if (e.kind === 'npc' && e.isLaw) { e.hostile = false; e.aggro = false; if (e.state !== 'static') e.state = 'idle'; }
    this.taleDress(cop, 'reddick'); cop.keep = false; this.taleHit('reddick'); T.met.reddick = this.day; this.taleTalk('reddick1', { e: cop, law: 1, names: { R: Tr('Şerif') } }); return true;
  },
  taleBounty(b) { const T = this.tale, s = b && b.staffNpc; if (T && s && s.tale === 'reddick' && T.tr.reddick === undefined) { this.taleHit('reddick'); T.met.reddick = this.day; this.taleTalk('reddickOdul', { e: s, names: { R: Tr('Şerif') } }); } },
  /* ilk otel, ahır ya da doktor borcu: biri ödemiştir */
  taleCover(cost) {
    const T = this.tale; if (!T || T.tr.hesap !== undefined || T.end || T.silas === 'öldü' || this.day < 1 || this.player.money >= cost || cost > 12 || !this.taleFresh()) return false;
    this.taleHit('hesap'); UI.feed(Tr('“Hesabınız kapanmış. Bir bey ödedi, adını bırakmadı.”')); return true;
  },
  /* ilk nakliyeci Mateo Reyes'tir */
  taleHauler() { return (this.haulers || []).find(h => h.tale === 'reyes') || null; },
  taleHired(q) {
    const T = this.tale; if (!q || !q.h || T.tr.reyes !== undefined || this.taleGone('reyes') || T.fate.reyes) return;
    q.h.tale = 'reyes'; q.h.name = 'Mateo Reyes'; q.h.look = Object.assign({}, STORY_CAST.reyes); q.h.trait = 'reliable'; if (q.h.ent) { q.h.ent.remove = true; q.h.ent = null; }
    const b = q.b, n = this.taleSpawn('reyes', b.door.x + 14, b.door.y + 14, { ang: -Math.PI / 2 }); n.leave = 1; this.taleHit('reyes'); T.met.reyes = this.day; setTimeout(() => { if (!UI.isModal()) this.taleTalk('reyes1', { e: n }); else this._tale.later = ['reyes1', n]; }, 700);
  },
  taleSpawn(k, x, y, o = {}) {
    const p = TALE_PEOPLE[k], look = k === 'silas' ? STORY_CAST.silas : k === 'edith' ? STORY_CAST.edith : STORY_CAST[p.look], W = this.world, f = o.exact ? null : this.spiralFree(x, y, 60, (a, b) => (W.blocked(a, b, 4) ? null : [a, b]));
    const n = new NPC(f ? f[0] : x, f ? f[1] : y, 'town', { state: 'static', look: Object.assign({}, look), name: k === 'silas' ? 'Silas' : k === 'edith' ? 'Edith Crewe' : p.n(), money: 2 }); n.tale = k; n.keep = true; n.quest = 'tale'; n.home = { x: n.x, y: n.y, r: 4 }; n.ang = o.ang || 0; this.addEnt(n); return n;
  },
  /* ikinci ateş: ilk açık hava uykusunun sabahında altmış adım ötede */
  taleAsh() {
    const T = this.tale, C = this.camp || this.player; for (let k = 0; k < 60; k++) { const a = Math.random() * TAU, r = 190 + Math.random() * 60, x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r; if (!this.cfFree(x, y) || this.world.townAt(x, y, 30)) continue; T.ash = { x: Math.round(x), y: Math.round(y), d: this.day }; break; }
  },

  /* ---------------- dünyadaki eşya ve insanlar ---------------- */
  taleProp(key, type, x, y, o = {}) {
    const L = this._tale.props, P = this.player; let e = L[key]; const on = type && dist2(x, y, P.x, P.y) < 1100 * 1100;
    if (e && (!on || e.remove || e.type !== type || e.n !== (o.n || 0) || Math.abs(e.x - x) + Math.abs(e.y - y) > 2)) { e.remove = true; e = L[key] = null; } if (!on) return null;
    if (!e) { e = L[key] = new TaleProp(x, y, type, o); this.addEnt(e); } return e;
  },
  talePpl(key, on, make) { const L = this._tale.ppl; let e = L[key]; if (e && (e.remove || !this.ents.includes(e))) e = L[key] = null; if (!on) { if (e && !e.dead && !(this.tk && this.tk.e === e)) { e.remove = true; L[key] = null; } return null; } if (!e) e = L[key] = make(); return e; },
  taleEnts(h, summer) {
    const T = this.tale, P = this.player, W = this.world, d = this.day, g = this.taleGhost(), night = h >= 20.8 || h < 4.6, near = (x, y, r) => dist2(x, y, P.x, P.y) < r * r;
    for (const k in this._tale.props) { const e = this._tale.props[k]; if (e && !near(e.x, e.y, 1500)) { e.remove = true; this._tale.props[k] = null; } }
    // ikinci ateş
    if (T.ash && T.tr.kul === undefined) { if (d > T.ash.d + 1 && !near(T.ash.x, T.ash.y, 900)) { T.ash = null; } else { const e = this.taleProp('kul', 'ash', T.ash.x, T.ash.y); if (e && e.warm === undefined) { e.warm = 1e6; if (!T.ashSaid && this.taleCalm()) { T.ashSaid = 1; this.taleThink(Tr('Yakında sönmüş bir ateşin kokusu var. Benimki değil.')); } } } }
    // tepedeki ateş
    this.taleHillTick(night, near);
    if (g && near(g.x, g.y, 1500)) {
      const s = this.taleStone(), yrs = Math.max(1, this.year - TALE.FIRST + (this.season >= 1 ? 1 : 0)), st = W.buildings.find(b => b.type === 'ruin' && b.rk === 'store'), dead = T.silas === 'öldü', reyesBox = this.taleDead('reyes') ? 0 : 1;
      if (st) this.taleProp('kinin', 'kinin', (st.x + 5) * TS + 8, (st.y + 1) * TS + 4.6, { n: yrs * (reyesBox || 1), z: 9.9 });
      this.taleProp('cakil', 'cakil', s[0], s[1] + 11, { n: Math.max(1, Math.min(40, (dead && T.deadDay !== undefined ? this.year : this.year) - TALE.FIRST + 1 + (T.pebble ? 1 : 0))) });
      this.taleProp('cicek', T.flower !== undefined ? 'cicek' : null, s[0] - 13, s[1] + 8, { n: d > T.flower && !dead ? 1 : 0 });
      this.taleProp('tahta', T.toy !== undefined ? (d > T.toy && !dead ? 'tahta' : 'cup') : null, s[0] + 13, s[1] + 8);
      // Reyes her yaz bir gece gelir; Reddick bağışlandıysa mezarlara bakar
      const sh = st && [(st.x + 3) * TS + 8, (st.y + 3) * TS + 4]; this.talePpl('reyesG', !!sh && summer && !this.taleGone('reyes') && T.fate.reyes === undefined, () => this.taleSpawn('reyes', sh[0], sh[1], { ang: -Math.PI / 2, exact: 1 }));
      this.talePpl('redG', T.fate.reddick === 'bagis' && this.taleGone('reddick') && h > 6 && h < 20, () => this.taleSpawn('reddick', g.x + 6 * TS, g.y + 7 * TS, { ang: -Math.PI / 2 }));
      if (T.silas === 'öldü' && T.body && T.body.g) this.taleBodyTick(near);
    }
    if (T.body && !T.body.g) this.taleBodyTick(near);
    // Edith: mektubu bulduktan sonra bir istasyonda bekler
    const tn = this.curTown && W.towns.find(t => t.id === this.curTown), stn = tn && tn.buildings.find(b => b.type === 'station' && !b.shut); this.talePpl('edith', !!stn && T.tr.edith !== undefined && T.tr.edith2 === undefined && !!(this.ruinNotes && this.ruinNotes.hr_house) && h > 7 && h < 20, () => this.taleSpawn('edith', stn.door.x + 22, stn.door.y + 16, { ang: Math.PI / 2 }));
    // gazete çıktıktan sonra Garrick ve Reyes kapı önünde oturur
    const gt = T.fate.garrick === 'acikla' && this.taleGone('garrick') && this.curTown === (T.at.garrick || 'stclement') && tn && tn.buildings.find(b => b.type === 'bank'); this.talePpl('garB', !!gt && h > 8 && h < 19, () => this.taleSpawn('garrick', gt.door.x + 20, gt.door.y + 14, { ang: Math.PI / 2 }));
    const sr = T.fate.reyes === 'acikla' && this.taleGone('reyes') && this.curTown === 'sanrafael' && tn; this.talePpl('reyesB', !!sr && h > 8 && h < 21, () => this.taleSpawn('reyes', tn.spawn.x + 26, tn.spawn.y + 8, { ang: Math.PI / 2 }));
    // yola çıkan ziyaretçiler görünmeyince kalkar
    for (const e of this.ents) if (e.leave && e.tale && !(this.tk && this.tk.e === e) && !e.talkK && dist2(e.x, e.y, P.x, P.y) > 380 * 380) e.remove = true;
    if (this._tale.later && !UI.isModal() && !this.tk) { const [k, n] = this._tale.later; this._tale.later = null; if (!n.remove && !n.dead) this.taleTalk(k, { e: n }); }
    // finalden sonra dükkânda çalışan Silas
    const z = T.work && this.biz.find(q => !q.site && !q.fin), zb = z && this.insideB && this.bizOf(this.insideB) === z ? this.insideB : null; this.talePpl('silD', !!zb && T.silas === 'dost' && h > 8 && h < 18.5, () => { const q = this.browseSpot(zb, P) || zb.staff; return this.taleSpawn('silas', q.x, q.y, { ang: Math.PI / 2 }); });
  },
  /* evinin (dükkânının, hazırsa kampının ya da Hollow Rock'ın) karşısındaki en yüksek açık yer */
  taleHillAt(cx, cy, key) {
    const T = this.tale, W = this.world, H = T.hill || (T.hill = {}); if (H[key] && dist(H[key][2], H[key][3], cx, cy) < 60) return H[key];
    let best = null, bs = -1e9; const z0 = W.groundZ(cx, cy);
    for (let r = TALE.HILL[0]; r <= TALE.HILL[1]; r += 70) { for (let k = 0; k < 24; k++) { const a = k / 24 * TAU + r, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (W.townAt(x, y, 50) || !this.cfFree(x, y) || W.pois.some(p => dist2(p.x, p.y, x, y) < 180 * 180 && p.type !== 'ghost')) continue; const s = (W.groundZ(x, y) - z0) * 3 - Math.abs(r - 520) * 0.12; if (s > bs) { bs = s; best = [Math.round(x), Math.round(y), Math.round(cx), Math.round(cy)]; } } if (best && r > 640) break; }
    return (H[key] = best);
  },
  taleHills() {
    const T = this.tale, L = [], W = this.world, g = this.taleGhost(), hm = (this.homes || []).find(q => q.b || q.x !== undefined), pr = this.props.map(id => W.pois.find(p => p.prop === id)).find(Boolean), z = this.biz.find(q => !q.fin), zb = z && W.buildings.find(b => this.bizOf(b) === z);
    const c = hm ? [hm.x !== undefined ? hm.x : hm.b.door.x, hm.y !== undefined ? hm.y : hm.b.door.y] : pr ? [pr.x, pr.y] : zb && zb.door ? [zb.door.x, zb.door.y] : null;
    if (c && isFinite(c[0])) L.push(['ev', c[0], c[1]]); if ((this.taleReady() || T.end) && this.campLit() && !c) L.push(['kamp', this.camp.x, this.camp.y]);
    if (g && (this.taleReady() || T.end || this.season === 1)) L.push(['kasaba', g.x, g.y]); return L;
  },
  taleHillTick(night, near) {
    const T = this.tale, P = this.player, V = this._tale, on = night && T.silas !== 'öldü' && (T.end || this.day >= T.mute);
    if (V.stay) {
      const [x, y] = V.stay, C = ROADEV.CAMP.LOG; if (dist(x, y, P.x, P.y) > 700 || T.silas === 'öldü') V.stay = null;
      else { this.taleProp('tepe', 'fire', x, y); const n = this.talePpl('silas', true, () => { const n = this.taleSpawn('silas', x, y, { exact: 1 }); n.state = 'sit'; return n; }); if (n && !this.tk) { n.x = x + C[0] - 4; n.y = y + C[1]; n.ang = Math.atan2(y - n.y, x - n.x); } V.hill = V.stay; return; }
    }
    let at = null; if (on) for (const [k, x, y] of this.taleHills()) if (near(x, y, 2600)) { const q = this.taleHillAt(x, y, k); if (q && (!at || dist2(q[0], q[1], P.x, P.y) < dist2(at[0], at[1], P.x, P.y))) at = q; }
    const ready = this.taleReady(), open = ready || T.end, out = V.outDay === this.day || (V.outDay === this.day - 1 && this.hour < 5);
    if (!at) { this.taleProp('tepe', null, 0, 0); this.talePpl('silas', false); V.hill = null; return; } V.hill = at;
    const d = dist(at[0], at[1], P.x, P.y), e = this.taleProp('tepe', out && !open ? 'ash' : 'fire', at[0], at[1]); if (e && e.type === 'ash' && e.warm === undefined) e.warm = 30;
    if (!open && e && e.type === 'fire' && d < TALE.DARK && !P.dead) { V.outDay = this.day; this.taleSay('isik', 1); if (T.tr.tepe === undefined) { this.taleHit('tepe'); } }
    this.talePpl('silas', open && d < 900, () => { const n = this.taleSpawn('silas', at[0] + ROADEV.CAMP.LOG[0], at[1] + ROADEV.CAMP.LOG[1], { exact: 1 }); n.state = 'sit'; n.ang = 0; return n; });
    if (open && !T.hillSaid && d < 760 && this.taleCalm()) { T.hillSaid = 1; this.taleThink(Tr('Tepedeki ateş bu kez sönmüyor.')); }
  },

  /* ---------------- Hollow Rock ---------------- */
  taleGhostTick() {
    const T = this.tale, P = this.player, g = this.taleGhost(); if (!g) return false; const d = dist(g.x, g.y, P.x, P.y); if (d > TALE.GHOST) return false;
    if (T.stone === undefined && T.silas !== 'öldü') this.taleSay('don', 1);
    const b = this.insideB; if (b && b.type === 'ruin' && b.rk === 'store' && T.tr.kutular === undefined && b.floor !== -1) { const e = this._tale.props.kinin; if (e && dist(e.x, e.y, P.x, P.y) < 40) { this.taleHit('kutular'); this.taleThink(Tr('Bu rafta toz yok. Kinin kutuları. Her birinde bir yıl yazıyor.')); return true; } }
    const s = this.taleStone(); if (T.stone === undefined && dist(s[0], s[1], P.x, P.y) < TALE.STONE) { this.taleFound(); return true; }
    if (T.stone === undefined && T.tr.yer === undefined && d < 900) { T.tr.yer = this.day; this.taleNote('yer'); }
    return false;
  },
  taleFound() {
    const T = this.tale; T.stone = this.day; T.trDay = this.day; T.q = T.q.filter(q => q.k !== 'don'); const after = () => { this.taleNote('tas'); this.unlock('tale_stone'); this.saveGame(true); };
    if (Film.can() && Film.has('tas')) Film.play('tas').then(after, after); else { this.taleThink(Tr`Taşta benim adım yazıyor. ${this.player.name}. 1872 – 4 Temmuz 1876.`); after(); }
  },
  taleStoneActs(plot) {
    const T = this.tale, P = this.player, s = this.taleStone();
    if (plot.tale === 2) return [{ n: Tr('Taşı Oku'), fn: () => UI.info('Silas', `<p class="note">${escapeHtml(T.grave2.x)}</p>`) }, { n: Tr('Başında Dur'), hold: 1, kneel: 'pray', fn: () => { this.advanceClock(20); this.taleThink(Tr('Rüzgâr hafifti.')); } }];
    const a = [{ n: Tr('Taşı Oku'), fn: () => UI.info(Tr('Mezar Taşı'), `<p class="note tale-stone"><b>${escapeHtml(T.name0 || P.name)}</b><br>${Tr('1872 – 4 Temmuz 1876')}<br><i>${Tr('Sabahı bekledi.')}</i>${T.end === 'iki' ? `<br><br><small>${tSex(Tr`${taleBorn()} Whitlock onun yerine yaşadı.`)}</small>` : ''}</p>`) }];
    if (T.touch === undefined) a.push({ n: Tr('Adına Dokun'), hold: 1, kneel: 'pray', fn: () => { T.touch = this.day; this.taleNote('dokun'); } });
    if (T.flower === undefined) a.push({ n: Tr('Çiçek Bırak'), hold: 0.8, kneel: 'pick', fn: () => { T.flower = this.day; this.addHonor(1); this._tale.t = 0; } });
    if (T.pebble === undefined || (T.end && T.pebY !== this.year)) a.push({ n: Tr('Çakıl Koy'), hold: 0.8, kneel: 'pick', fn: () => { T.pebble = this.day; T.pebY = this.year; this._tale.t = 0; } });
    if (T.toy === undefined && P.has('tale_horse')) a.push({ n: Tr('Tahta Atı Bırak'), hold: 0.8, kneel: 'pick', fn: () => { P.removeItem('tale_horse', 1); T.toy = this.day; this._tale.t = 0; } });
    if (T.dug === undefined && !T.end && P.has('shovel')) a.push({ n: Tr('Kaz'), hold: 1.6, kneel: 'work', fn: () => this.taleDig(s) });
    return a;
  },
  taleDig() {
    const T = this.tale; if (!T.digAsk) { T.digAsk = 1; if (T.silas !== 'öldü') { delete T.say.yapma; this.taleSay('yapma', 1); } else this.taleThink(Tr('Yapma.')); return; }
    UI.fade(() => { T.dug = this.day; this.advanceClock(90); this.addHonor(-30); if (T.silas !== 'öldü') T.mute = this.day + this.dpy; this.taleNote('kaz'); this.taleThink(Tr('Küçük bir tabut. İçinde bir şeker kavanozu etiketi. Geri örttüm.')); }, Tr('Kazıyorsun...'));
  },

  /* ---------------- eylemler (js/systems.js) ---------------- */
  /* hikâyenin insanlarıyla konuşma menüsüne eklenen sözler */
  taleActs(e, acts) {
    const T = this.tale, k = e.tale, d = this.day; if (!T || !k || this.tk) return acts;
    if (k === 'silas') return e.event && e.event.tale ? this.taleCampActs(e.event) : this.taleSilasActs(e);
    if (k === 'edith') return [{ n: Tr('Martha’nın Mektubunu Ver'), fn: () => this.taleTalk('edith2', { e, done() { this.taleHit('edith2'); this.addHonor(6); } }) }];
    const p = TALE_PEOPLE[k]; if (!p) return acts;
    if (T.fate[k] === 'acikla') return [{ n: Tr('Konuş'), fn: () => this.taleTalk('-', { e, nodes: k === 'garrick' ? [['G', Tr('Bir gün dayanır demiştim. Bir gün dayandı. Hesabım yine doğru.')]] : [['Y', Tr('Şarkı mı? Unuttum onu.')]] }) }];
    if (T.fate.reddick === 'bagis' && k === 'reddick') return [{ n: Tr('Konuş'), fn: () => this.taleTalk('-', { e, nodes: [['R', Tr('Otuz tane saydım. Otuzunun da otunu aldım. Yarın yine çıkar.')]] }) }];
    if (k === 'reddick' && T.tr.reddick !== undefined && T.tr.tufek === undefined && !T.fate.reddick) acts.unshift({ n: Tr('Duvardaki Tüfeği Sor'), fn: () => this.taleTalk('tufek', { e, done() { this.taleHit('tufek'); } }) });
    const know = T.pf.tutanak !== undefined || (k === 'reyes' && this._tale.ppl.reyesG === e);
    if (know && !T.fate[k]) acts.unshift({ n: k === 'reyes' ? Tr('Ne Yaptığını Sor') : k === 'oakes' ? Tr('Günah Çıkart') : Tr('Tutanağı Göster'), fn: () => this.taleConfront(k, e) });
    else if (T.fate[k] === 'sus' && k === 'garrick' && T.susDay !== d) acts.unshift({ n: Tr('Bir Şey Deme'), fn: () => { T.susDay = d; this.taleThink(Tr('Kalemi yine durdu.')); } });
    return acts;
  },
  taleConfront(k, e) {
    const p = TALE_PEOPLE[k], T = this.tale, fin = () => { T.met[k] = T.met[k] || this.day; if (Object.keys(TALE_PEOPLE).every(q => T.met[q])) this.unlock('tale_five'); T.tr[k] = T.tr[k] === undefined ? this.day : T.tr[k]; this.taleNote(p.note); if (!T.fate[k]) this.taleFate(k, 'sus'); if (k === 'reddick' && T.fate.reddick === 'ates' && e && !e.dead) { e.hurt(999, 'story'); } this.saveGame(true); };
    if (Film.can() && Film.has('yuz')) { Film.play('yuz', { who: k, key: p.key, e }).then(fin, fin); return; }
    this.taleTalk(p.key, { e, done: fin });
  },
  /* seçimin sonucu */
  taleFate(k, f) {
    const T = this.tale; if (T.fate[k]) return; T.fate[k] = f; T.fateDay = T.fateDay || {}; T.fateDay[k] = this.day; const heavy = T.pf.sayfa !== undefined && f === 'acikla';
    if (f === 'kullan') { T.mute = this.day + this.dpy; T.q = []; this.addHonor(-12); }
    if (f === 'bagis') this.addHonor(8);
    if (f === 'acikla') { T.news = (T.news || []).concat(k); this.addHonor(2); }
    const town = (id) => this.world.towns.find(t => t.id === id), dev = (id, v) => { const D = this.dev && this.dev.towns && this.dev.towns[id]; if (D && typeof D.g === 'number') D.g += v; };
    if (k === 'garrick') {
      if (f === 'bagis') { T.deed = this.day; UI.feed(Tr('📜 Hollow Rock’un tapusu artık senin.')); }
      if (f === 'acikla') { const id = T.at.garrick || 'stclement'; dev(id, heavy ? -0.05 : -0.03); T.shut = T.shut || {}; T.shut.bank = id; }
      if (f === 'kullan') { if (this.firm) this.firm.loan = null; T.noCap = 1; }
    } else if (k === 'marsh') { if (f === 'acikla') { T.shut = T.shut || {}; T.shut.doctor = this.day + this.dpy * (heavy ? 2 : 1); } if (f === 'bagis') { this.addHonor(4); T.heal = 0.5; } if (f === 'kullan') T.heal = 0; }
    else if (k === 'reddick') { if (f === 'ates') { this.addHonor(-25); this.taleSay('bir', 1); } }
    else if (k === 'reyes') { const h = this.taleHauler(); if (f === 'tut' && h) h.fast = 1; if ((f === 'kov' || f === 'acikla') && h) this.fireHauler(h, true); if (f === 'tut') this.addHonor(4); }
  },
  /* sonucun ertesi günü: işini bırakan yerinden ayrılır; Reddick'in yerine yeni şerif gelir */
  taleLeft() {
    const T = this.tale, L = T.left || (T.left = {}); for (const k in T.fate) {
      if (L[k] || this.taleDead(k) || !this.taleGone(k)) continue; L[k] = this.day; for (const e of this.ents) if (e.tale === k && e.work !== undefined) e.remove = true;
      if (k === 'reddick' && this.settlement) this.settlement.offices.fortmercy = this.day;
    }
  },
  /* iyileştirme ücretinin çarpanı (Marsh) */
  taleHeal() { const T = this.tale; if (!T) return 1; if (T.shut && T.shut.doctor > this.day) return 1.5; return T.heal === undefined ? 1 : T.heal; },
  /* gazete haberinden sonra kapanan yapı */
  taleShut(b) { const S = this.tale && this.tale.shut; return !!S && ((b.type === 'bank' && S.bank === b.town && this.taleGone('garrick') && !this.bizOf(b)) || (b.type === 'doctor' && b.town === 'stclement' && this.taleGone('marsh') && S.doctor > this.day)); },
  /* biri öldü: bilmeden öldürdüysen hikâye bozulmaz, geride kalan eşyası anlatır */
  taleDeath(n, by) {
    const T = this.tale, k = n.tale; if (!T || !k || !TALE_PEOPLE[k]) return; if (!T.fate[k] || !this.taleGone(k)) { const knew = T.pf.tutanak !== undefined; T.fate[k] = T.fate[k] === 'ates' ? 'ates' : 'öldü'; if (by && !knew) this.taleSay('bilmeden', 1); }
    if (k === 'reyes') { const h = this.taleHauler(); if (h) this.fireHauler(h, true); }
  },
  /* yapının eşyasına eklenen eylemler: Harlow kilisesinin levhası, ilçe binasının arşivi, Oakes öldüyse İncil'i */
  taleBldgActs(b) {
    const T = this.tale, a = []; if (!T || this.tk) return a;
    if (b.type === 'church' && b.town === 'harlow' && T.tr.harlow === undefined) a.push({ n: Tr('Duvardaki Levhayı Oku'), fn: () => { this.taleHit('harlow'); UI.info(Tr('Duvardaki Levha'), `<p class="note">${Tr('1876 yazında bu kasabayı esirgeyen Tanrı’ya şükranla.')}</p>`); } });
    if (b.type === 'church' && T.pf.tutanak !== undefined && T.pf.sayfa === undefined && this.taleDead('oakes') && b.town === (T.at.oakes || 'millbrook')) a.push({ n: Tr('Pederin İncil’ine Bak'), fn: () => this.taleProof('sayfa') });
    if ((b.type === 'county' || (b.type === 'land' && !this.world.buildings.some(q => q.type === 'county' && !q.shut))) && T.pf.tutanak === undefined && this.taleHeard()) a.push({ n: Tr('Hollow Rock Kaydını Sor'), fn: () => { const s = b.staffNpc; this.taleTalk('katip', { e: s && !s.dead ? s : null, far: 1, done() { this.taleProof('tutanak'); } }); } });
    return a;
  },
  talePropActs(e) {
    const T = this.tale; if (!T || this.tk) return [];
    if (e.type === 'ash' && T.tr.kul === undefined && T.ash && Math.abs(e.x - T.ash.x) < 3) return [{ n: Tr('Kupaya Bak'), hold: 0.6, kneel: 'look', fn: () => { this.taleHit('kul'); e.warm = 20; this.taleThink(Tr('Kahve hâlâ ılık.')); } }];
    if (e.type === 'fire' && (this.taleReady() || T.end)) return this.taleSilasActs(this._tale.ppl.silas);
    if (e.type === 'kinin') return [{ n: Tr('Kutulara Bak'), fn: () => { if (T.tr.kutular === undefined) this.taleHit('kutular'); this.taleThink(Tr`İlkinde ${TALE.FIRST} yazıyor. Son kutunun üstünde toz bile yok.`); } }];
    return [];
  },

  /* ---------------- ateşin başı ve sonrası ---------------- */
  taleSilasActs(e) {
    const T = this.tale; if (!e || e.dead || this.tk) return [];
    if (this._tale.ppl.silD === e) return [{ n: Tr('Selamla'), fn: () => this.taleTalk('-', { e, nodes: [['S', pick([Tr('Çocuklara şeker verdim. Kasadan düş.'), Tr('Unu alçağa koydum. Belin sağ olsun.'), Tr('Cuma bugün. Ücretleri unutma.')])]] }) }];
    if (this.taleReady()) return [{ n: Tr('Ateşin Başına Otur'), fn: () => this.taleFire(e) }];
    if (!T.end) return [];
    return [{ n: Tr('Yanına Otur'), fn: () => { const P = this.player; if (P.riding) { UI.feed(Tr('Önce atından in.'), 'warn'); return; } UI.fade(() => { this.advanceClock(60); P.energy = Math.min(100, P.energy + 14); P.warmBuff = Math.max(P.warmBuff || 0, 180); T.sat = (T.sat || 0) + 1; if (T.sat % 2) this.taleTalk('-', { e, nodes: [['S', pick([Tr('Bu akşam sıcak. Kahve yine kötü.'), Tr('Aşağıda ışıkların yanıyor. Saydım.'), Tr('Anlatacak bir şey yoksa susalım. O da iyidir.')])]] }); }, '', true); } }];
  },
  taleFire(e) {
    const T = this.tale, P = this.player; if (P.riding) { UI.feed(Tr('Önce atından in.'), 'warn'); return; } const fin = () => { if (T.end) this.taleEnded(); };
    if (Film.can() && Film.has('ates')) { const H = this._tale.hill || [P.x, P.y], son = () => { if (T.end) this._tale.stay = [H[0], H[1]]; fin(); }; Film.play('ates', { at: H }).then(son, son); return; }   // stay: film ateşin başında biter, oyuncu uzaklaşana kadar Silas ve ateş oradadır
    this.taleTalk('ates', { e, done: fin });
  },
  taleEnd(k) { const T = this.tale; if (T.end) return; T.end = k; T.endDay = this.day; },
  /* final bitti: ad, defter, şafak */
  taleEnded() {
    const T = this.tale, P = this.player; if (T.done) return; T.done = 1; T.silas = 'dost'; T.hillSaid = 1; T.q = []; for (const k of Object.keys(TALE_AFTER)) delete T.say[k]; T.say.buldu = this.day; T.mute = 0; T.trDay = this.day;
    if (T.end === 'ver') { T.name0 = P.name; P.name = `${taleBorn()} Whitlock`; if (this.profile) this.profile.name = P.name; UI.toast(P.name, Tr('Adın artık bu.'), 'year'); }
    this.taleNote('silas'); this.taleNote('ben'); this.taleNote('cocuk'); this.addHonor(10);
    if (this.hour > 12 || this.hour < 5) this.advanceClock((((5.6 - this.hour) % 24 + 24) % 24) * 60); this.saveGame(true);
  },
  taleSilasWork(on) { this.tale.work = on ? 1 : 0; this.tale.asked = 1; },
  taleAfterTick(h, d) {
    const T = this.tale, P = this.player, b = this.insideB;
    if (T.silas === 'dost' && T.tr.dukkana === undefined && d >= T.endDay + 2 && b && this.bizOf(b) && h > 8 && h < 18) { const q = this.browseSpot(b, P) || { x: P.x + 20, y: P.y }, n = this.taleSpawn('silas', q.x, q.y); n.leave = 1; return this.taleTalk('dukkana', { e: n, done() { this.taleHit('dukkana', null); }, fail() { n.remove = true; } }); }
    if (this.curTown && h > 7 && h < 20 && this.taleFresh()) return this.taleMail(d, (k) => T.tr[k] === undefined);
    return false;
  },
  /* Silas'ın ölümü: bir kış sabahı. Ateş sönmüş, kupa yıkanıp ters çevrilmiştir */
  /* Tek Hayat'ta finalden önce ölüm: ölüm ekranından önce oyuncunun cenazesi (js/tale_film.js). done: ölüm ekranı */
  taleFuneral(done) {
    const T = this.tale, P = this.player; if (this.difficulty !== 'hard' || !T || T.end || T.silas === 'öldü' || !Film.has('cenaze') || !Film.can()) return done();
    const at = this.taleGraves(P.x, P.y); if (!at) return done();
    const end = () => { Audio_.mode = null; Audio_.playMusic('death'); done(); }; Film.play('cenaze', { at, folk: this.taleMourn() }).then(end, end);
  },
  /* en yakın mezarlıkta, kütükte boş bir yer: yolun sağında, ortaya yakın */
  taleGraves(x, y) {
    const W = this.world, c = (this.cemeteries || []).slice().sort((a, b) => dist2(a.x, a.y, x, y) - dist2(b.x, b.y, x, y))[0]; if (!c) return null;
    let at = null, bd = 1e9; for (const col of [5, 6, 7, 8]) for (let row = 1; row < 7; row++) { const tx = c.tx + (col - 4) * 2, ty = c.ty - 8 + row * 2, d = Math.abs(col - 6) + Math.abs(row - 4) * 0.8 + (W.memorialPlots.has(ty * WW + tx) ? 50 : 0); if (d < bd) { bd = d; at = [tx * TS + 8, ty * TS + 8]; } }
    return at;
  },
  /* cenazene gelenler: ailen ve seni sevenler; kimsen yoksa yalnız papaz */
  taleMourn() {
    const W = this.world, P = this.player, F = this.family, folk = []; if (F.spouse && F.spouse.look) folk.push({ look: F.spouse.look, age: Math.max(34, this.age - 4) }); for (const k of F.children.slice(0, 2)) { const a = this.year - k.born, R = new RNG(this.personalSeed(k.name)), look = randomLook(k.sex, R); look.skin = P.look.skin; if (a < 45 && R.chance(0.6)) look.hair = P.look.hair; if (a > 3) folk.push({ look, kid: a < 14, age: a }); }
    const near = this.nearestTown(P.x, P.y), fr = Object.keys(this.resMem).filter(i => this.resMem[i].op >= 15 && this.resMem[i].dead === undefined).sort((a, b) => this.resMem[b].op - this.resMem[a].op).slice(0, 12); for (const t of [near, ...W.towns.filter(q => q !== near)]) { if (!t || folk.length > 6 || !fr.length) break; const ix = this.kinIx(t); for (const i of fr) { const r = ix.get(i); if (r && folk.length < 7) folk.push({ look: r.look, age: Math.min(80, this.ageOf(r)), kid: !!OCCS[r.occ].kid }); } }
    return folk;
  },
  taleSilasDies() {
    const T = this.tale, S = this.stats, q = this.taleHills()[0], at = q && this.taleHillAt(q[1], q[2], q[0]); T.silas = 'öldü'; T.deadDay = this.day; T.meDay = this.day + Math.max(2, Math.round(this.dpy / 2)); T.kids = S.children || 0; T.shops = S.businesses || 0; T.helps = S.helped || 0; T.q = []; T.work = 0;
    const g = this.taleGhost(); T.body = at ? { x: at[0], y: at[1], g: q[0] === 'kasaba' ? 1 : 0 } : { x: g.x + 200, y: g.y + 260, g: 1 };
  },
  taleBodyTick(near) {
    const T = this.tale, B = T.body, V = this._tale; if (!B || T.grave2 || T.gone2) return; if (this.day > T.deadDay + 12 && !near(B.x, B.y, 900) && !B.seen) { T.gone2 = 1; T.body = null; T.grave2 = { x: Tr('Dükkâncı.'), y: this.year }; this.taleWorld(); this.taleNote('silasOldu'); return; }
    this.taleProp('tepe', 'ash', B.x, B.y); this.taleProp('ters', 'cupdown', B.x - 12, B.y + 10);
    if (!near(B.x, B.y, 900) || this.stowedAll().some(e => e && e.tale === 'silas') || this.ents.some(e => e.tale === 'silas' && e.dead && !e.remove)) return;
    if (B.moved && !V.body) { /* kayıttan dönüş: bırakıldığı yerde */ } const n = this.taleSpawn('silas', B.x + ROADEV.CAMP.LOG[0] - 4, B.y + ROADEV.CAMP.LOG[1], { exact: 1 }); n.dead = true; n.hp = 0; n.state = 'dead'; n.deadT = 0; n.looted = true; n.memorialId = 'tale'; V.body = n;
    if (!B.seen && near(B.x, B.y, 260) && this.taleCalm()) { B.seen = this.day; if (Film.can() && Film.has('sonkis')) { Film.play('sonkis', { at: [B.x, B.y] }).catch(() => {}); } }
  },
  taleBuried(e) {
    const T = this.tale, s = this.taleStone(), P = this.player, by = dist(P.x, P.y, s[0], s[1]) < 170; T.body = null; T.meDay = this.day + Math.max(2, Math.round(this.dpy / 2)); this.taleNote('silasOldu'); this.addHonor(8);
    if (!by) { T.gone2 = 1; this.taleThink(Tr('Burası rüzgârın altı.')); return; }
    const set = (x) => () => { T.grave2 = { x, y: this.year }; this.unlock('tale_last'); this.taleWorld(); this.saveGame(true); };
    this.taleTalk('-', { far: 1, delay: 1.6, nodes: [() => this.taleThink(Tr('Taşına ne yazayım?')), ['-', 2.4], { ask: [{ t: Tr('Dükkâncı.'), go: [set(Tr('Dükkâncı.'))] }, { t: Tr('Sözünü tuttu.'), go: [set(Tr('Sözünü tuttu.'))] }, { t: Tr('Sabah oldu.'), go: [set(Tr('Sabah oldu.'))] }] }] });
  },

  /* ---------------- ilerleme ---------------- */
  progressHtml() {
    const parts = [], add = (n, have, total, w) => { if (total > 0) parts.push({ n, have: Math.max(0, Math.min(have, total)), total, w }); }, A = this.achieved || {}, W = this.world ? this.world.pois.filter(p => !p.dyn) : [];
    add(Tr('Başarımlar'), ACHIEVEMENTS.filter(a => A[a.id]).length, ACHIEVEMENTS.length, 35); add(Tr('Keşif'), W.filter(p => this.discovered.has(p.id)).length, W.length, 50); if (typeof HEIRLOOMS !== 'undefined' && this.heirN) add(Tr('Ashcombe yadigârları'), this.heirN('given'), HEIRLOOMS.length, 15);
    const s = parts.reduce((a, p) => a + p.w, 0), pct = s ? parts.reduce((a, p) => a + p.w * p.have / p.total, 0) / s * 100 : 0, num = (Math.floor(pct * 10) / 10).toFixed(1), bar = (f) => `<div class="pg-bar"><i style="width:${Math.max(0, Math.min(100, f * 100)).toFixed(1)}%"></i></div>`;
    return `<div class="pg"><div class="pg-h">${Tr`Tamamlanma: %${I18N.lang === 'tr' ? num.replace('.', ',') : num}`}</div>${bar(pct / 100)}<div class="pg-parts">${parts.map(p => `<div class="pg-r"><span>${p.n}</span><em>${p.have}/${p.total}</em>${bar(p.have / p.total)}</div>`).join('')}</div></div>`;
  },

  /* ---------------- İsimler defteri (Günlük) ---------------- */
  taleJournal() {
    const T = this.tale; if (!T) return `<p class="jr-note">${Tr('Bu hayatta hikâye kapalı.')}</p>`; T.fresh = 0; const m = new Map();
    for (const [k, d] of T.nt) { const N = TALE_NOTES[k]; if (!N) continue; const [who, x] = N(); if (!m.has(who)) m.set(who, []); m.get(who).push([x, d]); }
    let h = `<div class="tale-book">`; if (!m.size) h += `<p class="jr-note">${Tr('Henüz boş. Merak ettiğin bir ismi duyunca buraya yazarsın.')}</p>`;
    for (const [who, L] of m) h += `<div class="tale-n"><h3>${escapeHtml(who)}</h3>${L.map(q => `<p>${q[0]}</p>`).join('')}</div>`;
    if (T.papers.length) h += `<div class="tale-n"><h3>${Tr('Kâğıtlar')}</h3><div class="tale-p">${T.papers.map(k => `<button type="button" data-paper="${k}">${escapeHtml(TALE_PAPER[k]()[0])}</button>`).join('')}</div></div>`;
    return h + '</div>';
  },
};
/* kar zemini; denizi görme: rastgele bir yönde 640 piksel boyunca neredeyse hep derin su */
const taleSnow = (W, P) => W.tileAtPx(P.x, P.y) === T.SNOW;
const taleSea = (W, P) => { const a = Math.random() * TAU; let n = 0; for (let r = 80; r <= 640; r += 80) if (W.tileAtPx(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r) === T.DEEP) n++; return n >= 7; };
const taleBlack = (c) => { const m = /^#(..)(..)(..)/.exec(c || ''); return !!m && (parseInt(m[1], 16) + parseInt(m[2], 16) + parseInt(m[3], 16)) / 3 < 46; };
