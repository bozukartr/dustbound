'use strict';
/* ==========================================================
   FRONTIER'S END — nüfus dengesi ve kasabanın dışa doğru büyümesi (G nesnesine eklenir)
   Bir kasabada gelişmişliği kadar insan yaşar (DEV_POP, js/devworld.js):
   - taşıyabileceği nüfus (popCap) basamakla ve basamağın içindeki ilerlemeyle artar; yer varken yeni aileler gelir,
     çocuk daha çok olur;
   - yer kalmayınca doğum seyrekleşir, bağı olmayan gençler ve aileler göç eder. Oyuncunun tanıdığı, esnaf, tören bekleyen
     ya da gözünün önündeki kişi gitmez; giden kişi kayıttan da çıkar (kütük şişmez);
   - evler kalabalık ve boş evler arasında dengelenir; aile bölünmez;
   - kasabanın içinde boş yer bitince yeni binalar kıyıya dikilir (DEV_WIDE: sınırın dışına taşan karo).
   Nüfusu sınırsız büyümüş eski kayıt açılırken bir kez dengelenir, eksik binaları da dikilir.
   ========================================================== */
const POP = {
  PER: 6,                 // bir eve düşen kişi
  KIDS: 0.17,             // çocukların payı bunu geçince doğum olmaz
  FULL: 0.35,             // yer yokken doğum ihtimali çarpanı
  LEAVE: 2,               // günde en az bu kadar kişi gidebilir (kalabalık arttıkça daha çok)
  HEAL: 10,               // eski kayıt açılırken kasabaya en çok bu kadar yeni bina
};
const DEV_WIDE = [4, 8, 12];   // kasabanın içinde yer yoksa kıyıda aranan uzaklıklar (karo)

const GrowthSystems = {
  /* ---------------- sınır ---------------- */
  /* Kasabanın taşıyabileceği nüfus (fabrikayla gelenler dahil) */
  popCap(t) {
    if (t.fd) return Math.max(6, this.fndBeds(), this.fndPop(t));   // senin kurduğun kasaba: yatak sayısı (js/found.js)
    const S = this.devOf(t), n = this.devPop(t); if (!S || S.ghost) return n;
    const up = (DEV_POP[S.tier + 1] || DEV_POP[S.tier]) - DEV_POP[S.tier];
    return n + Math.round(up * 0.6 * clamp(S.prog - (S.tier === this.devStartTier(t) ? this.devV0(t) % 1 : 0), 0, 1));
  },
  popAlive(t) { let n = 0; for (const r of this.residents(t)) if (!r.dead) n++; return n; },
  popRoom(t) { return this.popCap(t) - this.popAlive(t); },
  /* gelişimle toplu gelen hanelerin sayısı (js/devworld.js devResidents): artık artmaz, kasaba büyüdükçe yeni yerler
     gün gün gelenlerle dolar (settleDay), fazlası göçle gider. -1: kasabanın sakin sayısı kuraldır (ilk kuruluş,
     gerileyen ya da terk edilen kasaba, dengelenmemiş eski kayıt) */
  popNew(t) { const K = this.kin, X = K && K.v2 && K.x && K.x[t.id], S = this.devOf(t); return X && S && !S.ghost && S.tier >= this.devStartTier(t) ? X.n : -1; },

  /* ---------------- göç ---------------- */
  /* birlikte gidenler: eşi ve küçük çocukları. Biri bile kalmak zorundaysa null */
  popUnit(r, ix, busy) {
    const m = this.kinMate(r), U = m ? [r, m] : [r], ids = new Set(U.map(q => q.id));
    for (const q of ix.values()) if (!q.dead && !ids.has(q.id) && (ids.has(q.ma) || ids.has(q.pa)) && (q.occ === 'baby' || OCCS[q.occ].kid)) { U.push(q); ids.add(q.id); }
    return U.every(q => this.popFree(q, busy)) ? U : null;
  },
  popBusy() {
    const S = new Set(); for (const e of [...this.stowedAll(), ...this.ents]) if (e && e.res && !e.remove) S.add(e.res.id);
    for (const e of this.kin.ev) for (const k of ['a', 'b', 'm']) if (e[k]) S.add(e[k]);
    const M = this.may && this.may.t; for (const k in M || {}) { if (M[k].m) S.add(M[k].m.id); if (M[k].el) for (const c of M[k].el.L) S.add(c.id); }
    return S;
  },
  /* bu kişi gidebilir mi */
  popFree(r, busy) {
    if (r.dead || r.temp || r.jail || busy.has(r.id) || r.occ === 'keeper' || r.occ === 'factory' || r.occ === 'deputy' || r.occ === 'newsboy' || (r.occ === 'sweeper' && !r.record) || r.record?.retired || r.record?.to || r.ent) return false;
    if (r.t.fd && r.t.fd.p.some(p => r.t.id + ':' + p.i === r.id)) return false;   // kurduğun kasabanın halkı (js/found.js)
    const m = this.resMem[r.id]; return !(m && (Math.abs(m.op || 0) >= 10 || m.slain));
  },
  /* fazlalık kadar kişi göç eder. max: en çok kaç kişi; quiet: haber verilmez. Döner: gidenler */
  popTrim(t, d, max, quiet) {
    const K = this.kin, cap = this.popCap(t), L = this.residents(t), ix = this.kinIx(t), out = []; let over = this.popAlive(t) - cap; if (over <= 0) return out;
    const busy = this.popBusy(), C = [], seen = new Set();
    for (const r of L) {
      if (r.dead || seen.has(r.id) || r.occ === 'baby' || (OCCS[r.occ].kid && (ix.get(r.ma) || ix.get(r.pa)))) continue;
      const U = this.popUnit(r, ix, busy); for (const q of U || [r]) seen.add(q.id); if (!U) continue;
      // önce bekâr gençler ve serseriler, sonra aileler, en son yaşlılar
      const a = r.age || 30; C.push([(U.length > 1 ? 0.5 : 0) + (a > 58 ? 1.2 : a > 42 ? 0.35 : 0) + (r.occ === 'drifter' ? -0.3 : r.occ === 'employee' ? 0.3 : 0) + hash2(this.kinSeed(r), d, 71) * 0.9, U]);
    }
    C.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [, U] of C) { if (over <= 0 || n >= max) break; if (U.length > over + 2) continue; for (const r of U) this.popLeave(r, d); out.push(U); n += U.length; over -= U.length; }
    if (!out.length) return out;
    t._kix = null;
    if (!quiet && this.visited.has(t.id)) { const U = out.find(U => U.length > 1) || out[0]; if (d % 3 === 0) this.lifeSay(U.length > 1 ? Tr`${U[0].name.split(' ').pop()} ailesi ${t.n} kasabasından ayrıldı.` : Tr`${U[0].name}, iş aramak için ${t.n} kasabasından ayrıldı.`, d); }
    return out;
  },
  popLeave(r, d) {
    const K = this.kin, S = this.settlement, L = r.t._res; r.gone = true;
    if (r.record) { const i = S.people.indexOf(r.record); if (i >= 0) S.people.splice(i, 1); delete this.resMem[r.id]; }
    else if (r.born) { const i = K.b.findIndex(c => c.id === r.id); if (i >= 0) K.b.splice(i, 1); delete this.resMem[r.id]; }
    else this.mem(r).gone = d;   // kasabanın kurucularından: listede yeri kalır, kendisi gitmiştir
    delete K.p[r.id]; if (L) { const i = L.indexOf(r); if (i >= 0) L.splice(i, 1); }
  },
  /* yılda bir kütük temizliği: çoktan ölmüş göçmen ve doğanlar, iki eşi de kalmamış evlilikler (kayıt yıllar geçtikçe şişmesin) */
  popSweep(d) {
    const K = this.kin, m = this.resMem, S = this.settlement, old = (id) => m[id] && m[id].dead !== undefined && d - m[id].dead > this.dpy, drop = (id) => { delete m[id]; delete K.p[id]; };
    K.b = K.b.filter(c => !old(c.id) || (drop(c.id), false));
    S.people = S.people.filter(p => p.retired || !old(p.id) || (drop(p.id), false));
    const on = new Set(); for (const t of this.world.towns) for (const r of this.residents(t)) on.add(r.id);
    K.w = K.w.filter(w => on.has(w[0]) || on.has(w[1]));
  },
  /* günde bir (js/families.js lifeDay) */
  popDay(d) {
    if (this.yearDay(d) === 0) this.popSweep(d);
    for (const t of this.world.towns) {
      if (t.ghost) { if (d % 5 === 0) this.popTrim(t, d, 4); continue; }
      const over = this.popAlive(t) - this.popCap(t); if (over > 0) this.popTrim(t, d, Math.max(POP.LEAVE, Math.ceil(over * 0.1)));
    }
  },

  /* ---------------- evler ---------------- */
  popHouses(t) { return t.buildings.filter(b => b.type === 'house' && !b.shut && !b.fw && b.home === undefined && !this.fabHome(b)); },
  /* aileler bölünmeden: kalabalık evden taşan hane en boş eve geçer (residents sonunda) */
  popHomes(t, list) {
    const H = this.popHouses(t); if (t.fd || !H.length) return;
    const n = new Map(H.map(b => [b, 0])), by = new Map(list.map(r => [r.id, r])), done = new Set(), live = list.filter(r => !r.dead && !(r.home && this.fabHome(r.home)));
    const max = Math.max(POP.PER + 2, Math.ceil(live.length / H.length) + 2), kids = new Map();
    for (const r of live) if (r.occ === 'baby' || OCCS[r.occ].kid) for (const p of [r.ma, r.pa]) if (p) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(r); }
    for (const r of live) {
      if (done.has(r) || ((r.occ === 'baby' || OCCS[r.occ].kid) && (by.get(r.ma) || by.get(r.pa)))) continue;
      const m = r.sp && by.get(r.sp), U = [r]; if (m && !m.dead && !done.has(m) && !(m.home && this.fabHome(m.home))) U.push(m);
      for (const q of [...U]) for (const k of kids.get(q.id) || []) if (!done.has(k) && !U.includes(k)) U.push(k);
      let h = n.has(r.home) ? r.home : null; if (!h || n.get(h) + U.length > max) h = H.reduce((a, b) => (n.get(b) < n.get(a) ? b : a), H[0]);
      for (const q of U) { done.add(q); q.home = h; } n.set(h, n.get(h) + U.length);
    }
  },
  /* kasabanın eksik evi: taşıyabileceği nüfusa göre */
  popHouseWant(t) { return Math.ceil((this.popCap(t) - this.fabPop(t)) / POP.PER) - t.buildings.filter(b => b.type === 'house' && !b.fw && b.home === undefined && !this.fabHome(b)).length; },   // perdeli ev de sayılır: önce o açılır

  /* ---------------- eski kayıt ---------------- */
  /* Yükleme ekranında bir kez: fazla nüfus göç etmiş olur, kasabanın eksik binaları dikilir */
  popHeal() {
    const K = this.kin; if (!K || K.v2 || !this.dev) return; this.census(); let n = 0;
    for (const t of this.world.towns) this.residents(t); K.v2 = 1;
    for (const t of this.world.towns) { t._res = null; n += this.popTrim(t, this.day, 1e9, true).reduce((a, U) => a + U.length, 0); t._res = null; }
    this.popSweep(this.day); this.popBuild();
    if (n > 40) this.lifeSay(Tr('Kasabalara sığmayan birçok aile iş bulmak için doğuya göçtü.'), this.day);
    return n;
  },
  /* kasabaların eksik binaları: içeride yer olmadığı için yıllardır dikilemeyenler */
  popBuild() {
    let all = 0; this.world._mapHold = true;
    for (const t of this.world.towns) {
      const S = this.devOf(t); if (!S || S.ghost || t.fd) continue; const made = new Set(), s = { tier: S.tier, prog: S.prog, ghost: false, pk: S.pk };
      for (let k = 0; k < POP.HEAL; k++) { const b = this.devGrow(t, this.year, s, true); if (!b) break; made.add(b); }
      all += made.size; if (made.size) this.devRefresh(t, made);
    }
    this.world._mapHold = false; if (all) this.world.buildMapImage(true);
    return all;
  },
  /* kasabanın bu yıl dikeceği sıradaki bina: gelişimin payı, sonra eksik konut. Yoksa null */
  devGrow(t, y, s, quiet) {
    const D = this.dev, have = this.devBuilt(t) - ((D.hs && D.hs[t.id]) || 0);   // konut için dikilen evler gelişimin payından sayılmaz
    const want = s.ghost ? 0 : Math.min(DEV_BMAX[t.sz] || 12, Math.floor(Math.max(0, s.pk - this.devV0(t)) * (DEV_BPT[t.sz] || 5)));
    if (have < want) return this.devNewBuilding(t, y, have, s, quiet);
    if (s.ghost || t.fd || this.popHouseWant(t) <= 0) return null;
    const P = this.player, b = this.devPlace(t, 'house', s, quiet, !quiet && P && this.state === 'play' ? { x: P.x >> 4, y: P.y >> 4 } : null);
    if (b) { if (!D.hs) D.hs = {}; D.hs[t.id] = (D.hs[t.id] || 0) + 1; } return b;
  },
};
