'use strict';
/* ==========================================================
   FRONTIER'S END — atlar: don (renk ve desen), alın akıtması, ayak sekisi, yapı ve ahırdaki atlar
   Görünüş (look): col gövde, mane yele, pat 1 alaca, 2 sağrısı benekli, 3 bakla kırı, 4 demirkır, 5 kula (sırtı çizgili),
   6 karnı ak, 7 çilli, 8 isli (js/gl3d.js pattern 50-57); ps desenin tohumu, pk payı; face 1 yıldız, 2 akıtma, 3 geniş akıtma,
   4 ak yüz; sock hangi ayaklar seki (1 sol ön, 2 sağ ön, 4 sol arka, 8 sağ arka), sockH boyu; pts 1: bacak uçları koyu;
   feather paça tüyü; maneS 1 kısa dik, 2 uzun yele; gw gövde kalınlığı; ear kulak boyu; rug eyer örtüsünün rengi ve bp deseni.
   Eski kayıtlardaki at (yalnız col, mane, blaze) eskisi gibi görünür.
   ========================================================== */
const DONS = {
  doru:   { n: 'Doru', c: ['#6b3f24', '#7a4a2a', '#5a3320', '#80512f'], m: '#17110d', pts: 1 },
  yagiz:  { n: 'Yağız', c: ['#1d1815', '#26201b'], m: '#0e0b0a', pts: 1 },
  al:     { n: 'Al Don', c: ['#8a4a28', '#9a5a32', '#7a3c20', '#a5673a'], m: 0 },
  kestane:{ n: 'Kestane', c: ['#4a2c1e', '#553524'], m: 0 },
  izabel: { n: 'İzabel', c: ['#c4964f', '#d2a866', '#b5863f'], m: '#efe4cc' },
  krem:   { n: 'Krem', c: ['#e0d0b0', '#e8dcc2'], m: '#f0e6d0' },
  kula:   { n: 'Kula', c: ['#b8905c', '#a98a66', '#c2a070'], m: '#2a1f16', pts: 1, pat: 5 },
  kir:    { n: 'Kır', c: ['#cfcac2', '#ddd8d0', '#beb9b2'], m: '#a59f97' },
  bakla:  { n: 'Bakla Kırı', c: ['#6f6b69', '#5b5757', '#827c78'], m: '#c9c3ba', pat: 3 },
  demir:  { n: 'Demirkır', c: ['#4c494f', '#565055'], m: '#1d1a1c', pts: 1, pat: 4 },
  cilek:  { n: 'Çilek Kırı', c: ['#8f5a46', '#9a6650'], m: '#5a3426', pat: 4 },
  alaca:  { n: 'Alaca', c: ['#6b3f24', '#1f1a17', '#8f5230', '#4a2c1e'], m: '#1d1512', pat: 1 },
  akkarin:{ n: 'Karnı Ak', c: ['#8a4a28', '#6b3f24', '#2a211c'], m: 0, pat: 6 },
  benekli:{ n: 'Sağrısı Benekli', c: ['#6b3f24', '#4a2c1e', '#8a4a28', '#2a211c'], m: 0, pat: 2 },
  cilli:  { n: 'Çilli', c: ['#3a2a22', '#5a3824', '#1f1a17'], m: '#4a3a30', pat: 7 },
  isli:   { n: 'İsli', c: ['#4a3a30', '#5c4838'], m: '#1a1410', pts: 1, pat: 8 },
};
const HORSE_RUGS = ['#8a2a20', '#2a4a6a', '#4a6a3a', '#6a4a2a', '#3a2e44', '#a07a34', '#2f2a28', '#7a4458', '#3f6460'];
/* u: 0-1 bir sayı; aynı sayı hep aynı at. don: istenen don (yoksa ırkın donlarından) */
function horseCoat(breed, u = Math.random(), don) {
  const B = HORSE_BREEDS[breed] || HORSE_BREEDS.mustang; let h = Math.floor(u * 4294967296) | 0;
  const next = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick1 = (a) => a[Math.floor(next() * a.length)];
  const k = don || pick1(B.dons), D = DONS[k], col = pick1(D.c), light = k === 'kir' || k === 'krem' || k === 'cilli', L = { don: k, col, mane: D.m || shadeHex(col, k === 'al' && next() < 0.35 ? 0.35 : -0.28), rug: null, blanket: pick1(HORSE_RUGS), bp: next() < 0.5 ? pick1([1, 2, 3]) : 0 };
  if (D.pts) L.pts = 1; if (D.pat) { L.pat = D.pat; L.ps = Math.round(next() * 250) / 250; L.pk = Math.round((0.25 + next() * 0.65) * 100) / 100; }
  L.face = light ? 0 : pick1([0, 0, 0, 1, 1, 2, 2, 3, D.pat === 1 || D.pat === 6 ? 4 : 0]); L.blaze = L.face === 3; if (!light && next() < 0.55) { L.sock = 1 + Math.floor(next() * 15); L.sockH = Math.round(next() * 10) / 10; }
  if (B.feather) L.feather = 1; if (B.maneS) L.maneS = B.maneS; else if (next() < 0.12) L.maneS = next() < 0.5 ? 1 : 2; if (B.gw) L.gw = B.gw; if (B.ear) L.ear = B.ear; delete L.rug; return L;
}
/* yoldaki atlıların binekleri */
const MOUNT_BREEDS = ['mustang', 'mustang', 'morgan', 'quarter', 'saddler', 'tennessee', 'criollo', 'paint', 'appaloosa', 'standardbred', 'mule'];
const donN = (L) => (L && DONS[L.don] ? DONS[L.don].n : '');

/* ---------------- ahırdaki satılık atlar (G nesnesine eklenir) ----------------
   Her ahırda her hafta başka dokuz at: katır ve Morgan hep vardır, ötekiler kasabanın büyüklüğüne göre. Aynı hafta içinde
   aynı atlar durur (tohum: hafta, bina); satın alınan at sıradan çıkar */
const HorseSystems = {
  /* arabaya koşulu at: rengi arabanındır, akıtması ve sekisi kendinin */
  teamLook(w, i) { const T = w._tl || (w._tl = []), col = w.hc ? w.hc[i] : '#6a4a2e'; return T[i] && T[i].col === col ? T[i] : (T[i] = Object.assign(horseCoat('morgan', hash2(parseInt(col.slice(1), 16) % 9973, i, 41), 'doru'), { col, mane: '#1a1410' })); },
  horseStock(b) {
    const wk = Math.floor(this.day / 7), R = new RNG(this.personalSeed('ahir:' + b.id + ':' + wk)), S = this.hsold && this.hsold.w === wk ? this.hsold.s : [], t = this.world.towns.find(q => q.id === b.town), rich = !t || t.sz === 'l' ? 1 : t.sz === 'm' ? 0.72 : 0.45;
    const K = Object.keys(HORSE_BREEDS).filter(k => HORSE_BREEDS[k].p > 0), cheap = K.slice().sort((x, y) => HORSE_BREEDS[x].p - HORSE_BREEDS[y].p)[0], pool = K.filter(k => k !== cheap && k !== 'morgan' && (HORSE_BREEDS[k].p < 350 || R.chance(rich))), out = [cheap, 'morgan'];
    while (out.length < 9 && pool.length) out.push(pool.splice(Math.floor(R.next() * pool.length), 1)[0]);
    return out.sort((x, y) => HORSE_BREEDS[x].p - HORSE_BREEDS[y].p).map((k, i) => { const u = R.next(), id = b.id + ':' + k; return { k, id, look: horseCoat(k, u), name: R.pick(HORSE_NAMES), sold: S.includes(id) }; });
  },
  horseSold(id) { const wk = Math.floor(this.day / 7); if (!this.hsold || this.hsold.w !== wk) this.hsold = { w: wk, s: [] }; this.hsold.s.push(id); },
  /* ata ad verme: alınca, evcilleştirince ve yanındaki eylemden. Boş bırakılırsa ya da vazgeçilirse önerilen ad kalır */
  horseRename(h, v) { v = String(v || '').replace(/[<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim(); if (v) h.name = v; h.named = true; return h.name; },
  nameHorse(h, done) { UI.askText(Tr('Atının Adı'), h.name, (v) => { this.horseRename(h, v); if (done) done(); else UI.feed(Tr`🐴 Adı artık ${h.name}.`); }, 16, done); },
  /* evcilleştirilen at: oyuncu eyere oturunca sorulur; peşinde biri varsa ya da başka pencere açıksa sorulmaz, ad atın yanından verilir */
  nameTamed(h) {
    const tell = () => UI.toast(Tr('At Evcilleştirildi'), Tr`${h.name} artık senin.`, 'horse');
    setTimeout(() => { if (this.horse !== h || h.dead || this.state !== 'play') return; if (UI.top() || this.law.level > 0 || this.ents.some(e => e.hostile && !e.dead && !e.remove && dist2(e.x, e.y, h.x, h.y) < 260 * 260)) tell(); else this.nameHorse(h, tell); }, 1300);
  },
};
