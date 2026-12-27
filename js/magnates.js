'use strict';
/* ==========================================================
   FRONTIER'S END — rakip patronlar (G nesnesine eklenir)
   Altı petrol şirketinin ve yedi sektörün başında adı, huyu, yüzü
   olan biri vardır. Seni itibarın ya da şirketin büyüdükçe duyarlar
   (magTier): 1 yazışırlar, 2 görüşürler, 3 Baronlar Masası'na çağırırlar.
   Her biriyle bir yakınlık (r, -100…100) tutulur. Anlaşmalar (deal):
   ateşkes, fiyat anlaşması, ucuz mal, sakin pazar, ortak iş, vali.
   Yazışma js/mail.js, toplantı js/parley.js.
   Kayıt: { m: { id: { r, met, no } }, d: anlaşmalar, tier }
   ========================================================== */
/* tr: huyu; oil: petrol şirketi (OIL_COS sırası); sec: sektör; gift: sevdiği hediye */
const MAGNATES = {
  thorne:   { n: 'Augustus Thorne', oil: 0, town: 'stclement', sex: 'm', tr: 'proud', gift: 'cognac', seed: 11, look: { hat: 'top', coat: '#2a2630', beard: 3, hair: '#8a8680' } },
  voss:     { n: 'Wilhelmina Voss', oil: 1, town: 'harlow', sex: 'f', tr: 'cold', gift: 'fine_coffee', seed: 23, look: { hat: 'bonnet', coat: '#2c3a44', hair: '#5a4634' } },
  tull:     { n: 'Ambrose Tull', oil: 2, town: 'longhorn', sex: 'm', tr: 'warm', gift: 'pie', seed: 35, look: { hat: 'boss', coat: '#6a4a30', beard: 2, hair: '#a06a3a' } },
  vane:     { n: 'Cornelius Vane', oil: 3, town: 'stclement', sex: 'm', tr: 'sly', gift: 'cigar', seed: 47, look: { hat: 'bowler', coat: '#1f2a24', beard: 1, hair: '#1e1a18' } },
  renshaw:  { n: 'Ida Renshaw', oil: 4, town: 'fortmercy', sex: 'f', tr: 'hot', gift: 'whiskey', seed: 59, look: { hat: 'cowboy', coat: '#7a2e22', hair: '#b04a2a' } },
  finch:    { n: 'Obadiah Finch', oil: 5, town: 'silverridge', sex: 'm', tr: 'old', gift: 'tobacco', seed: 61, look: { hat: 'slouch', coat: '#4a4238', beard: 4, hair: '#d8d4cc' } },
  quill:    { n: 'Martha Quill', sec: 'gida', co: () => Tr('Quill Erzak'), town: 'harlow', sex: 'f', tr: 'warm', gift: 'pastry', seed: 73, look: { hat: 'floral', coat: '#5a6a3a', hair: '#8a8078' } },
  devereux: { n: 'Lucien Devereux', sec: 'icki', co: () => Tr('Devereux İçkileri'), town: 'stclement', sex: 'm', tr: 'sly', gift: 'champagne', seed: 85, look: { hat: 'gambler', coat: '#4a1f30', beard: 1, hair: '#2a201a' } },
  latch:    { n: 'Prudence Latch', sec: 'hizmet', co: () => Tr('Latch ve Kızları'), town: 'cedarfalls', sex: 'f', tr: 'cold', gift: 'perfume', seed: 97, look: { hat: 'bonnet', coat: '#3a3a42', hair: '#3a2c22' } },
  hammond:  { n: 'Gus Hammond', sec: 'demir', co: () => Tr('Hammond Demir'), town: 'fortmercy', sex: 'm', tr: 'hot', gift: 'beer', seed: 109, look: { hat: 'none', coat: '#5a3a24', beard: 4, hair: '#4a2c1a' } },
  holt:     { n: 'Barnaby Holt', sec: 'ticaret', co: () => Tr('Holt Kereste'), town: 'cedarfalls', sex: 'm', tr: 'old', gift: 'cheese', seed: 121, look: { hat: 'wide', coat: '#3e4a34', beard: 3, hair: '#c8c2b6' } },
  ames:     { n: 'Rosalind Ames', sec: 'konak', co: () => Tr('Ames Otelleri'), town: 'stclement', sex: 'f', tr: 'proud', gift: 'chocolate', seed: 133, look: { hat: 'top', coat: '#5a2a4a', hair: '#6a4028' } },
  sloane:   { n: 'Everett Sloane', sec: 'banka', co: () => Tr('Sloane Bankacılık'), town: 'stclement', sex: 'm', tr: 'cold', gift: 'pocket_watch', seed: 145, look: { hat: 'bowler', coat: '#24242a', beard: 0, hair: '#6a6660' } },
};
/* patron öldüyse yerine geçenin adı (js/succession.js) */
for (const id in MAGNATES) { const m = MAGNATES[id], n = m.n, x = m.sex, H = () => (typeof G !== 'undefined' && G.mags && G.mags.m[id] && G.mags.m[id].heir) || null; m.n0 = n; Object.defineProperty(m, 'n', { enumerable: true, get() { const h = H(); return h ? h.n : n; } }); Object.defineProperty(m, 'sex', { enumerable: true, get() { const h = H(); return h ? h.sex : x; } }); }
/* toplantıda hangi söz kime işler: ov övgü, hes hesap, dost içtenlik, sert baskı */
const MAG_MOD = {
  proud: { ov: 20, hes: 2, dost: -2, sert: -24 }, cold: { ov: -10, hes: 20, dost: -6, sert: 0 }, warm: { ov: 4, hes: -2, dost: 20, sert: -26 },
  sly: { ov: 8, hes: 12, dost: -12, sert: 4 }, hot: { ov: -8, hes: -6, dost: 8, sert: 16 }, old: { ov: 0, hes: 4, dost: 16, sert: -16 },
};
const MAG_TIERS = [{ inf: 0, firm: 0 }, { inf: 25, firm: 1 }, { inf: 50, firm: 2 }, { inf: 75, firm: 3 }];
const DEAL = { TRUCE: 14, PACT: 12, PACTX: 1.08, OILX: 1.1, SUPPLY: 10, SUPPLYX: 0.92, CALM: 12, GOV: 18, GOVX: 5 };

const MagnateSystems = {
  magInit() { this.mags = { m: {}, d: { truce: {}, pact: {}, calm: 0, supply: 0, gov: 0, jv: [] }, tier: 0, sus: 0 }; this._out = null; },
  saveMags() { return this.mags; },
  loadMags(d) { this.magInit(); if (!d || typeof d !== 'object') return; const M = this.mags; for (const id in d.m || {}) if (MAGNATES[id] && d.m[id]) M.m[id] = d.m[id]; Object.assign(M.d, d.d || {}); if (!Array.isArray(M.d.jv)) M.d.jv = []; M.tier = d.tier | 0; M.sus = +d.sus || 0; for (const k of ['fame', 'detD', 'blk', 'gun', 'lastM']) if (d[k] !== undefined) M[k] = d[k]; for (const id in M.m) { const E = M.m[id].est; if (E && (!isFinite(E.p) || !isFinite(E.u))) M.m[id].est = null; } },
  magS(id) { const M = this.mags.m; return M[id] || (M[id] = { r: 0 }); },
  magR(id) { const s = this.mags && this.mags.m[id]; return s ? s.r : 0; },
  magRel(id, v) { const s = this.magS(id); s.r = clamp(Math.round((s.r + v) * 10) / 10, -100, 100); return s.r; },
  magCo(id) { const m = MAGNATES[id]; return m.co ? m.co() : OIL_COS[m.oil]; },
  magOil(c) { return Object.keys(MAGNATES).find(id => MAGNATES[id].oil === c); },
  magSec(k) { return Object.keys(MAGNATES).find(id => MAGNATES[id].sec === k); },
  secKey(id) { return MAGNATES[id].sec || 'petrol'; },
  /* iş başında mı: petrolcü sahası varken, ötekiler pazarda rakip dükkân kaldıkça */
  magOn(id) { const m = MAGNATES[id], s = this.mags && this.mags.m[id]; if (!m || s && s.dead) return false; if (m.oil !== undefined) return !!this.tycoon && this.tycoon.oil.f.some(f => f.own === m.oil); const S = this.sectors()[m.sec]; return !!S && S.n > S.own; },
  magList() { return Object.keys(MAGNATES).filter(id => this.magOn(id)); },
  magLook(id) { const m = MAGNATES[id], h = this.magHeir(id); if (h) return Object.assign(randomLook(h.sex, new RNG(h.seed * 97 + 5)), { sex: h.sex }); const L = randomLook(m.sex, new RNG(m.seed * 97 + 5)); return Object.assign(L, m.look, { sex: m.sex }); },
  /* yakınlığın adı */
  magWord(r) { return r >= 60 ? Tr('dost') : r >= 25 ? Tr('sıcak') : r > -20 ? Tr('mesafeli') : r > -55 ? Tr('soğuk') : Tr('düşman'); },
  /* itibar ya da şirket basamağı: hangisi büyükse */
  magTier() { const inf = this.influence(), f = this.firmLv(); let t = 0; MAG_TIERS.forEach((T, i) => { if (inf >= T.inf && (i === 0 || inf >= T.inf) || f >= T.firm && i > 0) t = i; }); return t; },

  /* ---------------- anlaşmaların etkisi ---------------- */
  dealD() { return this.mags ? this.mags.d : { truce: {}, pact: {}, calm: 0, supply: 0, gov: 0, jv: [] }; },
  truceOn(id) { return (this.dealD().truce[id] || 0) > this.day; },
  pactOn(k) { return !!k && (this.dealD().pact[k] || 0) > this.day; },
  dealInc(type) { return this.pactOn(this.secOf(type)) ? DEAL.PACTX : 1; },
  dealOil() { return this.pactOn('petrol') ? DEAL.OILX : 1; },
  dealGoods() { return this.dealD().supply > this.day ? DEAL.SUPPLYX : 1; },
  dealCalm(type) { return this.dealD().calm > this.day || this.pactOn(this.secOf(type)); },
  dealGov() { return this.dealD().gov > this.day ? DEAL.GOVX : 0; },
  /* oyuncu bir patronun tesisini yaktı ya da dükkânını kundakladı; seen: adı biliniyor */
  magHurt(id, seen) {
    if (!id) return; const D = this.dealD(), t = this.truceOn(id); this.magS(id).hd = this.day; this.magRel(id, t ? -55 : seen ? -30 : -9); if (t) { delete D.truce[id]; for (const o of this.magList()) if (o !== id) this.magRel(o, -8); this.addHonor(-3); UI.feed(Tr`Ateşkesi bozdun. ${MAGNATES[id].n} bunu unutmaz.`, 'warn'); }
    if (this.magTier() > 0) this.mailPut('m_angry', { m: id }, { delay: rndi(300, 1100), tel: 1 });
  },

  /* ---------------- günlük ---------------- */
  magDaily() {
    this.sucDaily(); const M = this.mags, D = M.d, T = this.magTier();
    if (T > M.tier) { M.tier = T; UI.toast([, Tr('Rakiplerin Seni Duydu'), Tr('Söz Sahibi'), Tr('Baronların Gözü Sende')][T], [, Tr('Patronlar artık sana yazacak. Postaneden sen de yazabilirsin.'), Tr('Rakiplerinle masaya oturabilirsin.'), Tr('Yakında bir davet gelir.')][T], 'ok'); }
    for (const id in M.m) { const s = M.m[id]; if (Math.abs(s.r) > 15) s.r -= Math.sign(s.r) * 0.35; }
    // ortak iş: her gün pay, sonunda hesap kapanır
    for (let i = D.jv.length - 1; i >= 0; i--) { const j = D.jv[i]; if (this.day < j.t) continue; D.jv.splice(i, 1); const v = Math.round(j.m * j.x); this.bank += v; this.stats.earned += Math.max(0, v - j.m); this.mailPut(j.x >= 1 ? 'm_jvok' : 'm_jvbad', { m: j.id, a: j.m, v }, { delay: 60 }); }
    for (const k in D.pact) if (D.pact[k] <= this.day) { delete D.pact[k]; const id = k === 'petrol' ? null : this.magSec(k); if (id && this.magOn(id)) this.mailPut('m_pactend', { m: id }, { delay: rndi(60, 600) }); }
    // gizli fiyat anlaşması ticaret odasının kulağına gidebilir
    if (this.year >= TEKEL_YEAR) for (const k in D.pact) if (chance(0.02)) { delete D.pact[k]; const v = Math.round(clamp(this.netWorth() * 0.01, 25, 400)); this.bank -= Math.min(this.bank, v); this.addHonor(-2); UI.toast(Tr('Gizli Anlaşma Duyuldu'), Tr`Ticaret odası fiyat anlaşmasını bozdu ve ${fmtMoney(v)} ceza kesti.`, 'warn'); }
    // düşman patron kendiliğinden de vurur; dost olan haber verir
    for (const id of this.magList()) {
      if (this.magR(id) > -50 || this.truceOn(id) || !chance(0.05)) continue; const m = MAGNATES[id], fr = this.magList().find(o => o !== id && this.magR(o) >= 25);
      if (m.oil !== undefined) { if (!this.sabPlants().some(p => p.own === 'p')) continue; const d = this.day + rndi(2, 4); this.sabD().rev.push({ d, c: m.oil, sure: 1 }); if (fr) this.mailPut('m_warn', { m: fr, o: id }, { tel: 1, delay: rndi(60, 400) }); else if (chance(0.5)) this.mailPut('s_tip', { o: id }, { delay: rndi(60, 400) }); }
      else { const z = this.biz.find(z => !z.site && this.secOf(z.type) === m.sec && !this.dealCalm(z.type)); if (z && !z.ev.some(e => e.k === 'rival')) { z.ev.push({ k: 'rival', until: this.bday + 3, d: this.bday }); UI.feed(Tr`${m.n} fiyatları kırdı: ${this.bizName(z)} birkaç gün zorlanır.`, 'warn'); } }
    }
  },
};
