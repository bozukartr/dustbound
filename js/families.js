'use strict';
/* ==========================================================
   FRONTIER'S END — aileler ve yaşlanma (G nesnesine eklenir)
   Kasaba sakinleri (js/townlife.js) aynı evde yaşadıkları kişilerle
   ailedir: eşler, çocuklar, büyükler. Akrabalık kasabanın tohumundan
   kurulur, yalnızca sonradan olanlar kaydedilir (G.kin):
   - herkesin yaşı vardır ve yıllar geçtikçe artar; çocuk büyüyüp işe
     girer, esnaf yaşlanınca dükkânı çocuğuna ya da çalışanına bırakır,
     saçlar ağarır, ihtiyarlar ölür;
   - bekârlar evlenir (düğün, js/ceremony.js), eşlerin çocuğu olur;
   - birini öldürürsen ailesi seni tanır ve unutmaz.
   Eski kayıtta kasabalıların adı ve yüzü değişmez, akrabalıklar onların
   üstüne kurulur ve yaşlanma o günden başlar. Yeni oyunda ev halkının
   soyadı da birdir.
   ========================================================== */
const KIN = {
  BABY: 5, WORK: 16, WED: [19, 44], MOM: [19, 42], OLD: [61, 71], GRAY: 45, KIDS: 4,
  P_WED: 0.9, P_BABY: 0.3,      // yılda: kasabada bir düğün, uygun eşlerin çocuğu
};
/* yıllık ölüm ihtimali */
const kinMort = (a) => (a < 60 ? 0 : a < 68 ? 0.04 : a < 75 ? 0.11 : a < 82 ? 0.22 : 0.45);

/* cümle başı büyük harf */
const capFirst = (s) => s.charAt(0).toLocaleUpperCase(I18N.lang === 'tr' ? 'tr' : 'en') + s.slice(1);

const KinSystems = {
  /* ---------------- durum ---------------- */
  /* old: aileler gelmeden önceki bir kayıt. od: o gün yerine yenisi gelmiş ölüler (yeni gelenlerin adı ve yüzü eski sırayla çıkar) */
  kinNew(old) {
    const K = { v: 1, v2: old ? 0 : 1, d0: old ? this.day : 0, sn: old ? 0 : 1, p: {}, b: [], w: [], ev: [], last: old ? this.day : 0 };
    if (old) K.od = Object.keys(this.resMem || {}).filter(k => this.resMem[k].dead !== undefined && this.day - this.resMem[k].dead >= 3);
    return K;
  },
  kinLoad(d) { this.kin = d && d.p ? Object.assign(this.kinNew(true), { od: undefined }, d) : this.kinNew(true); this._kinEv = null; },
  kinSeed(r) { return r.sd === undefined ? (r.sd = this.personalSeed(r.id)) : r.sd; },
  ageOf(r, d = this.day) { return (r.a0 === undefined ? 30 : r.a0) + this.yearsAt(d) - this.yearsAt(r.arr === undefined ? this.kin.d0 : r.arr); },

  /* ---------------- ev halkı ---------------- */
  /* L: aynı evde yaşayanlar. Yaşları, eşi, anne babası tohumdan kurulur */
  kinHouse(L) {
    const h = (r, k) => hash2(this.kinSeed(r), k, 411), K = this.kin;
    for (const r of L) {
      const o = r.occ, x = h(r, 1);
      r.a0 = o === 'kid' ? 5 + x * 9 : o === 'newsboy' ? 9 + x * 5 : o === 'elder' ? 63 + x * 13 : o === 'homemaker' ? 20 + x * 25 : o === 'keeper' ? 27 + x * 28 : 19 + x * 33;
      r.sp = r.ma = r.pa = null;
    }
    const kid = (r) => !!OCCS[r.occ].kid, grown = L.filter(r => !kid(r) && r.occ !== 'elder' && r.occ !== 'drifter'), old = L.filter(r => r.occ === 'elder'), kids = L.filter(kid);
    const pair = (W, M, gap) => {
      const out = [];
      for (const w of W) { let b = null, bd = gap; for (const m of M) { if (m.sp) continue; const d = Math.abs(m.a0 - w.a0 - 3); if (d < bd) { bd = d; b = m; } } if (b) { w.sp = b.id; b.sp = w.id; out.push([b, w]); } }
      return out;
    };
    // herkes evli değildir: ev hanımı olmayanların bir kısmı bekârdır
    const W = grown.filter(r => r.sex === 'f' && (r.occ === 'homemaker' ? h(r, 5) > 0.12 : h(r, 5) > 0.45)).sort((a, b) => (b.occ === 'homemaker') - (a.occ === 'homemaker'));
    const houses = pair(W, grown.filter(r => r.sex !== 'f'), 16);
    const lone = grown.filter(r => !r.sp && r.a0 > 24).sort((a, b) => (b.occ === 'homemaker') - (a.occ === 'homemaker'));
    if (!houses.length && lone.length) houses.push(lone[0].sex === 'f' ? [null, lone[0]] : [lone[0], null]);   // çocuğunu tek başına büyüten
    kids.forEach((k, i) => {
      const [f, m] = houses[i % houses.length] || []; if (!f && !m) return;
      if (f) { k.pa = f.id; f.a0 = Math.max(f.a0, k.a0 + 20); }
      if (m) { k.ma = m.id; m.a0 = clamp(m.a0, k.a0 + 18, k.a0 + 42); }
    });
    // evin büyüğü: genç çiftin (önce kocanın) anne babası
    const gm = old.filter(r => r.sex === 'f'), gf = old.filter(r => r.sex !== 'f'); pair(gm, gf, 30);
    const heirs = [...houses.flat().filter(Boolean), ...lone.filter(r => !houses.some(q => q.includes(r)))];
    for (const e of old) {
      const k = e.sex === 'f' ? 'ma' : 'pa', q = e.sex === 'f' ? 'pa' : 'ma';
      const c = heirs.find(c => !c[k] && c[q] && c[q] === e.sp) || heirs.find(c => !c[k] && !c[q]); if (!c) continue;
      c[k] = e.id; c.a0 = Math.min(c.a0, 56); e.a0 = clamp(Math.max(e.a0, c.a0 + 20), 63, 80);
    }
    if (!K.sn) return;
    // yeni oyun: ev halkının soyadı birdir
    const by = new Map(L.map(r => [r.id, r])), sur = (r) => r.name.split(' ').pop(), set = (r, s) => { r.name = r.name.slice(0, r.name.lastIndexOf(' ') + 1) + s; };
    for (const e of old) if (e.sex === 'f' && by.get(e.sp)) set(e, sur(by.get(e.sp)));
    for (const r of grown) { const p = by.get(r.pa) || by.get(r.ma); if (p) { if (r.sex === 'f') { if (!r.sp) set(r, sur(p)); } else set(r, sur(p)); } }
    for (const r of grown) if (r.sex === 'f' && by.get(r.sp)) set(r, sur(by.get(r.sp)));
    for (const k of kids) { const p = by.get(k.pa) || by.get(k.ma); if (p) set(k, sur(p)); }
  },
  /* kasabanın kuruluş günkü sakinleri (residents): evlere göre aileler */
  kinBase(list) {
    const H = new Map(); for (const r of list) { const k = r.home; if (!H.has(k)) H.set(k, []); H.get(k).push(r); }
    for (const L of H.values()) this.kinHouse(L);
  },
  /* gelişimle gelenler: t.id:x0…: dörder kişilik haneler; aynı evde otururlar */
  kinExtra(t, list, homes) {
    // geldikleri gün yaşlarının başlangıcıdır. x[kasaba].h: [ilk sıra, gün], birlikte gelenler; k: sonradan açılan dükkânların esnafı
    const K = this.kin, X = K.x || (K.x = {}), S = X[t.id] || (X[t.id] = { h: [[0, K.d0]], k: {}, n: 0 }), H = new Map(), rest = [], xs = [];
    for (const r of list) { if (r.a0 !== undefined) continue; const m = /:x(\d+)$/.exec(r.id); if (m) xs.push([+m[1], r]); else rest.push(r); }
    const top = xs.reduce((a, x) => Math.max(a, x[0] + 1), 0); if (top > S.n) { if (S.n) S.h.push([S.n, this.day]); S.n = top; }
    for (const [i, r] of xs) { let q = S.h[0]; for (const h of S.h) if (i >= h[0]) q = h; const k = q[0] + Math.floor((i - q[0]) / 4) * 4; r.arr = q[1]; if (!H.has(k)) H.set(k, []); H.get(k).push(r); }
    let hi = 0; for (const L of H.values()) { this.kinHouse(L); if (homes.length) for (const r of L) r.home = homes[hi % homes.length]; hi++; }
    for (const r of rest) { this.kinHouse([r]); if (S.k[r.id] === undefined) S.k[r.id] = this.day; r.arr = S.k[r.id]; }
  },
  /* yaşı ve akrabası olmayan yeni kişi (göçen, ölenin işini alan) */
  kinSingle(r, arr) { const h = hash2(this.kinSeed(r), 1, 411); r.sp = r.ma = r.pa = null; r.arr = arr; r.a0 = r.occ === 'elder' ? 57 + h * 9 : OCCS[r.occ].kid ? 7 + h * 6 : 20 + h * 21; return r; },
  /* oyun sırasında doğan */
  kinChild(c, t, by) {
    const ma = by.get(c.ma), pa = by.get(c.pa), R = new RNG(this.personalSeed(c.id)), sx = R.chance(0.5) ? 'f' : 'm', sex = c.s || sx, look = randomLook(sex, R), par = pa || ma;
    if (R.chance(0.7) && par) look.hair = c.hr || par.look0 || par.look.hair; if (c.sk || par) look.skin = c.sk || (c.sk = par.look.skin); look.hat = 'none'; look.coatLen = 0;
    const home = (ma && ma.home) || (pa && pa.home) || null;
    return { id: c.id, t, occ: 'kid', sex, look, name: R.pick(NAMES[sex]) + ' ' + c.n, home: home || t.buildings.find(b => b.type === 'house' && !b.shut) || t.buildings[0], jit: R.range(-0.5, 0.5), soc: R.next(), ent: null, inside: home, until: 0, errands: null, ei: 0, a0: 0, arr: c.d, ma: c.ma, pa: c.pa, sp: null, born: 1 };
  },

  /* ---------------- listeye uygula ---------------- */
  /* residents(t) sonunda: evlilikler, doğanlar, meslek değişenler, yaşın görünüşü */
  kinApply(t, list) {
    const K = this.kin, mem = this.resMem || {};
    for (const r of list) if (r.a0 === undefined) this.kinSingle(r, r.arr);
    let by = new Map(list.map(r => [r.id, r]));
    for (const c of K.b) if (c.t === t.id && !(mem[c.id] && mem[c.id].dead !== undefined)) { const r = this.kinChild(c, t, by); list.push(r); by.set(r.id, r); }
    for (const w of K.w) this.kinWed(by.get(w[0]), by.get(w[1]));
    this.popHomes(t, list);   // haneler evlere dengeli dağılır (js/growth.js)
    for (const r of list) { if (r.sp && !by.has(r.sp)) r.sp = null; this.kinJobSet(r); this.kinStage(r); }
    t._kix = null;
  },
  kinWed(a, b) {   // a: kadın, b: erkek
    if (!a || !b) return; a.sp = b.id; b.sp = a.id; a.home = b.home;
    a.name = a.name.slice(0, a.name.lastIndexOf(' ') + 1) + b.name.split(' ').pop(); if (a.ent) a.ent.name = a.name;
  },
  /* kayıtlı meslek değişikliği */
  kinJobSet(r) {
    const o = this.kin.p[r.id]; if (!o || !o.o) return;
    r.occ = o.o; r.work = undefined;
    if (o.w !== undefined) { const b = this.bByKey(o.w); if (b && !b.shut && b.town === r.t.id) r.work = b; else r.occ = 'laborer'; }
  },
  /* yaşın görünüşü ve çağı */
  kinStage(r, d = this.day) {
    const a = r.age = this.ageOf(r, d), o = OCCS[r.occ];
    if (o && o.kid || r.occ === 'baby') { if (r.occ !== 'newsboy') r.occ = a < KIN.BABY ? 'baby' : 'kid'; r.kk = clamp(0.56 + (a - 5) * 0.031, 0.5, 0.9); }
    else r.kk = undefined;
    if (r.look0 === undefined) r.look0 = r.look.hair;
    if (a > KIN.GRAY && r.occ !== 'elder' && !r.record?.retired) r.look = Object.assign({}, r.look, { hair: mixHex(r.look0, '#b9b3a8', clamp((a - KIN.GRAY) / 24, 0, 0.85)) });
    else if (r.occ === 'elder') r.look = Object.assign({}, r.look, { hair: '#c8c4bc' });
  },

  /* günlük programın üstüne geçen olaylar: yangın, tören, panayır, seçim */
  lifePlan(r) { return (this.firePlan && this.firePlan(r)) || this.cerPlan(r) || this.mayPlan(r) || (this.fairPlan && this.fairPlan(r)) || this.jailPlan(r) || null; },
  /* evlenmiş ya da çocuğu olan göçmen artık başka kasabaya taşınmaz */
  kinRooted(id) { const K = this.kin; return K.w.some(w => w[0] === id || w[1] === id) || K.ev.some(e => e.a === id || e.b === id) || !!(K.p[id] && K.p[id].o === 'keeper'); },

  /* ---------------- akrabalar ---------------- */
  kinIx(t) {
    const L = this.residents(t); if (t._kix && t._kix.L === L && t._kix.n === L.length) return t._kix.m;
    const m = new Map(); for (const r of L) m.set(r.id, r); t._kix = { L, n: L.length, m }; return m;
  },
  /* yaşayan (ya da all: ölmüş de) akrabaları: [{ k, r }]; k: es, evlat, ana, ata, kardes, torun, dede */
  kinOf(r, all) {
    if (!r || !r.t || !this.kin) return []; const m = this.kinIx(r.t), out = [], add = (k, id) => { const o = id && m.get(id); if (o && o !== r && (all || !o.dead) && !out.some(q => q.r === o)) out.push({ k, r: o }); };
    add('es', r.sp); add('ana', r.ma); add('ata', r.pa);
    for (const o of m.values()) if (o.ma === r.id || o.pa === r.id) add('evlat', o.id);
    if (r.ma || r.pa) for (const o of m.values()) if (o !== r && ((r.ma && o.ma === r.ma) || (r.pa && o.pa === r.pa))) add('kardes', o.id);
    for (const q of [m.get(r.ma), m.get(r.pa)]) if (q) { add('dede', q.ma); add('dede', q.pa); }
    for (const q of out.filter(q => q.k === 'evlat')) for (const o of m.values()) if (o.ma === q.r.id || o.pa === q.r.id) add('torun', o.id);
    return out;
  },
  /* 0: karısı, 1: karım, 2: karımı */
  kinWord(q, f) {
    const s = q.r.sex === 'f';
    switch (q.k) {
      case 'es': return s ? [Tr('karısı'), Tr('karım'), Tr('karımı')][f] : [Tr('kocası'), Tr('kocam'), Tr('kocamı')][f];
      case 'evlat': return s ? [Tr('kızı'), Tr('kızım'), Tr('kızımı')][f] : [Tr('oğlu'), Tr('oğlum'), Tr('oğlumu')][f];
      case 'ana': return [Tr('annesi'), Tr('annem'), Tr('annemi')][f];
      case 'ata': return [Tr('babası'), Tr('babam'), Tr('babamı')][f];
      case 'dede': return s ? [Tr('ninesi'), Tr('ninem'), Tr('ninemi')][f] : [Tr('dedesi'), Tr('dedem'), Tr('dedemi')][f];
      case 'torun': return [Tr('torunu'), Tr('torunum'), Tr('torunumu')][f];
      default: return s ? [Tr('kız kardeşi'), Tr('kız kardeşim'), Tr('kız kardeşimi')][f] : [Tr('erkek kardeşi'), Tr('erkek kardeşim'), Tr('erkek kardeşimi')][f];
    }
  },
  /* oyuncu bu kişiyi ya da ailesinden birini tanıyor mu */
  kinKnown(r, min = 20) { return this.opOf(r) >= min || this.kinOf(r).some(q => q.k !== 'dede' && q.k !== 'torun' && this.opOf(q.r) >= min); },
  firstName(r) { return r.name.split(' ')[0]; },

  /* ---------------- gün dönümü ---------------- */
  lifeDay(d) {
    const K = this.kin; if (!K || K.last >= d || !this.dev) return; K.last = d;
    if (this.cerDay) this.cerDay(d);   // dünün töreni kapanır, bugünkü evlilikler kütüğe geçer (js/ceremony.js)
    for (const t of this.world.towns) if (!t.ghost) this.lifeTown(t, d);
    this.popDay(d);   // yer kalmayınca göç (js/growth.js)
  },
  lifeSay(text, d) { const S = this.census(d - 1); S.news.push({ d, text }); if (S.news.length > 18) S.news.shift(); },
  lifeTown(t, d) {
    const L = this.residents(t), Y = this.dpy, K = this.kin, i = this.devIdx(t), roll = (k) => hash2(this.seed ^ d, k, 733 + i), near = this.visited.has(t.id);
    const jobs = this.jobs(t);
    for (const r of [...L]) {
      if (r.dead || r.temp || r.record?.to) continue;
      const a0 = r.age, a = this.ageOf(r, d), h = (k) => hash2(this.kinSeed(r), k, 411), was = r.occ; r.age = a;
      if (r.occ === 'baby' && a >= KIN.BABY) this.kinStage(r, d);
      else if (OCCS[r.occ].kid) {
        this.kinStage(r, d);
        if (a < KIN.WORK) continue;
        // büyüdü: annesinin babasının dükkânı, boş bir iş ya da kasaba dışı
        const o = this.kinJob(r, t, jobs, h(9)); K.p[r.id] = Object.assign(K.p[r.id] || {}, o); this.kinJobSet(r); this.kinGrown(r); K.p[r.id].g = d; this.kinStage(r, d);
        if (was === 'newsboy') { const n = L.find(q => q.occ === 'kid' && !q.dead && q.age >= 8 && q.age < 14); if (n) { K.p[n.id] = { o: 'newsboy' }; n.occ = 'newsboy'; } }
        if (this.kinKnown(r)) this.lifeSay(r.work ? Tr`${r.name} büyüdü, ${r.work.name} dükkânında işe başladı.` : Tr`${r.name} büyüdü, ekmeğini kazanmaya başladı.`, d);
      } else if (r.occ !== 'elder' && !r.record?.retired && a >= KIN.OLD[0] + h(7) * (KIN.OLD[1] - KIN.OLD[0])) this.kinRetire(r, t, d, L);
      else if (Math.floor(a) !== Math.floor(a0) && a > KIN.GRAY) this.kinStage(r, d);
      if (a >= 60 && hash2(this.kinSeed(r), d, 97) < kinMort(a) / Y) this.kinDie(r, t, d);
    }
    // evlilik: birbirine yakın yaşta iki bekâr
    const busy = (r) => K.ev.some(e => e.k === 'wed' && (e.a === r.id || e.b === r.id)), free = (r, s) => !r.dead && !r.temp && !r.record?.to && !r.record?.retired && (s === 'f' ? r.sex === 'f' : r.sex !== 'f') && !OCCS[r.occ].kid && r.occ !== 'baby' && r.occ !== 'drifter' && r.age >= KIN.WED[0] && r.age <= KIN.WED[1] && !this.kinMate(r) && !busy(r);
    if (roll(1) < KIN.P_WED / Y && !K.ev.some(e => e.k === 'wed' && e.t === t.id)) {
      const W = L.filter(r => free(r, 'f')), M = L.filter(r => free(r, 'm')), b = M.length && M[Math.floor(roll(2) * M.length)];
      const a = b && W.filter(w => Math.abs(b.age - w.age - 2) < 12 && !(w.ma && w.ma === b.ma) && !(w.pa && w.pa === b.pa) && w.home !== b.home).sort((x, y) => Math.abs(b.age - x.age - 2) - Math.abs(b.age - y.age - 2))[0];
      if (a) this.wedPlan(t, a, b, d + 2, d);
    }
    // doğum: kasabada yer varken; yer dolunca seyrekleşir, çocuk çoksa hiç olmaz (js/growth.js)
    let alive = 0, small = 0; for (const r of L) if (!r.dead) { alive++; if (r.occ === 'baby' || OCCS[r.occ].kid) small++; }
    const room = small >= alive * POP.KIDS ? 0 : alive < this.popCap(t) ? 1 : POP.FULL;
    const kids = new Map(); for (const r of L) for (const p of [r.ma, r.pa]) if (p && !r.dead) kids.set(p, (kids.get(p) || 0) + 1);
    for (const m of [...L]) {
      if (m.dead || m.sex !== 'f' || m.age < KIN.MOM[0] || m.age > KIN.MOM[1] || (kids.get(m.id) || 0) >= KIN.KIDS || m.record?.to) continue;
      const f = this.kinMate(m); if (!f || L.some(q => q.occ === 'baby' && q.ma === m.id && q.age < 1.5) || hash2(this.kinSeed(m), d, 53) >= KIN.P_BABY * room / Y) continue;
      const c = { id: 'b:' + d + ':' + i + ':' + K.b.length, t: t.id, ma: m.id, pa: f.id, d, n: f.name.split(' ').pop(), hr: f.look0 || f.look.hair }, k = this.kinChild(c, t, this.kinIx(t));
      c.s = k.sex; K.b.push(c); L.push(k); this.kinStage(k, d);
      if (this.kinKnown(m)) { const x = k.sex === 'f' ? Tr`${this.firstName(m)} ile ${f.name} ailesinin bir kızı oldu: ${this.firstName(k)}.` : Tr`${this.firstName(m)} ile ${f.name} ailesinin bir oğlu oldu: ${this.firstName(k)}.`; this.lifeSay(x, d); if (near && this.kinKnown(m, 40)) UI.feed('👶 ' + x); }
    }
  },
  kinMate(r) { if (!r.sp) return null; const o = this.kinIx(r.t).get(r.sp); return o && !o.dead ? o : null; },
  /* çocuk büyüdü: ekrandaki hâli de yetişkin olur */
  kinGrown(r) { r.kk = undefined; const e = r.ent; if (e && !e.remove && !e.dead) { e.child = false; e.kk = undefined; e.maxHp = 100; e.hp = 100; e.planKey = null; } },
  kinJob(r, t, jobs, h) {
    const own = [r.ma, r.pa].map(id => id && this.kinIx(t).get(id)).find(p => p && p.occ === 'keeper' && p.work && !p.work.shut); if (own && h < 0.75) return { o: 'employee', w: this.bKey(own.work) };
    if (jobs.length && h < 0.5) return { o: 'employee', w: this.bKey(jobs[Math.floor(h * 2 * jobs.length)]) };
    const has = (ty) => t.buildings.some(b => b.type === ty && !b.shut), L = r.sex === 'f' ? ['farmhand', 'homemaker', 'farmhand'] : ['laborer', 'farmhand', 'laborer', ...(has('mine') ? ['miner', 'miner'] : []), ...(has('docks') ? ['dockhand'] : []), ...(has('lumber') ? ['lumberman'] : [])];
    return { o: L[Math.floor(h * 977) % L.length] };
  },
  /* işi bırakır; esnafsa dükkân çocuğuna, eşine ya da çalışanına kalır (kimse yoksa bir yıl daha çalışır) */
  kinRetire(r, t, d, L) {
    const K = this.kin, b = r.occ === 'keeper' ? r.work : null;
    if (b) {
      const s = this.kinHeir(r, b, L); if (!s) return;
      const kin = this.kinOf(r).find(q => q.r === s); this.kinTake(s, b, d);
      const x = kin ? Tr`${r.name} yaşlandı, ${b.name} artık ${this.kinWord(kin, 0)} ${this.firstName(s)} elinde.` : Tr`${r.name} işi bıraktı, ${b.name} artık ${s.name} elinde.`;
      if (this.visited.has(t.id) || this.kinKnown(r)) this.lifeSay(x, d); if (this.kinKnown(r, 30)) UI.feed('🗝 ' + x);
    }
    K.p[r.id] = Object.assign(K.p[r.id] || {}, { o: 'elder', w: undefined, r: d }); r.occ = 'elder'; r.work = undefined; this.kinStage(r, d);
    if (r.ent && !r.ent.staffOf) r.ent.planKey = null;
  },
  kinHeir(r, b, L) {
    const ok = (q) => q && !q.dead && !q.temp && q.age >= 18 && q.age < KIN.OLD[0] && q.occ !== 'keeper' && q.occ !== 'elder' && !q.record?.retired && !q.record?.to;
    return this.kinOf(r).filter(q => ['evlat', 'es', 'kardes'].includes(q.k) && ok(q.r)).map(q => q.r)[0] || L.find(q => ok(q) && q.occ === 'employee' && q.work === b) || L.find(q => ok(q) && (q.occ === 'laborer' || q.occ === 'employee'));
  },
  kinTake(s, b, d) {
    this.kin.p[s.id] = Object.assign(this.kin.p[s.id] || {}, { o: 'keeper', w: this.bKey(b), k: d }); s.occ = 'keeper'; s.work = b; if (s.ent) s.ent.planKey = null;
    const n = b.staffNpc; if (n && !n.remove && !n.dead && !this.onScreen(n.x, n.y, 40)) { n.remove = true; b.staffNpc = null; }   // tezgâhtaki yüz değişir
  },
  /* eceliyle ölüm: oyuncunun gözü önünde olmaz (ertesi güne kalır) */
  kinDie(r, t, d) {
    const e = r.ent; if ((e && !e.remove && (this.onScreen(e.x, e.y, 80) || e.talk)) || this.stowedAll().some(o => o && o.res === r) || (e && e.bound)) return false;
    if (r.occ === 'keeper' && r.work) { const s = this.kinHeir(r, r.work, this.residents(t)); if (!s) return false; this.kinTake(s, r.work, d); }
    const seen = this.visited.has(t.id), known = this.kinKnown(r), fam = this.kinOf(r); const m = this.mem(r);
    m.dead = d; m.nat = 1; r.dead = r.nat = true; if (e) { e.remove = true; r.ent = null; }
    for (const q of fam) this.mem(q.r).lost = { n: r.name, k: this.kinBack(q.k), s: r.sex, d };
    if (seen || known) {
      this.recordDeath({ dead: true, natural: 1, name: r.name, res: r, x: t.cx, y: t.cy, town: t.id }, false);
      this.lifeSay(Tr`${r.name} ${Math.floor(r.age)} yaşında öldü.`, d);
      if (this.kinKnown(r, 30)) UI.feed('🕯 ' + Tr`${r.name} öldü. Cenaze yarın sabah.`);
    }
    return true;
  },
  kinBack(k) { return { es: 'es', evlat: 'ana', ana: 'evlat', ata: 'evlat', kardes: 'kardes', dede: 'torun', torun: 'dede' }[k] || 'es'; },   // onun gözünden
  /* Oyuncu birini öldürdü: gören olduysa ve maskesizse ailesi unutmaz */
  kinSlain(r, byPlayer) {
    if (!r || !r.t || !this.kin) return; const e = r.ent, x = e ? e.x : this.player.x, y = e ? e.y : this.player.y;
    const face = byPlayer && !this.anonymous() && this.ents.some(o => o.kind === 'npc' && o !== e && !o.dead && !o.remove && !o.hostile && o.role !== 'bandit' && dist2(o.x, o.y, x, y) < 400 * 400 && this.witnessSees(o, x, y));
    if (byPlayer) this.rumAdd('kill', { t: r.t, x, y, v: r.name, who: face ? 1 : 0 });
    for (const q of this.kinOf(r)) {
      const m = this.mem(q.r), k = this.kinBack(q.k); m.lost = { n: r.name, k, s: r.sex, d: this.day, v: 1 };
      if (face) { m.slain = Object.assign({}, m.lost, { a: Math.floor(q.r.age || 30) }); m.op = Math.min(m.op || 0, -70); }
    }
  },

  /* ---------------- sözler ---------------- */
  /* bu kişinin yasını, sevincini anlatan söz (dayLine'dan önce) */
  kinLine(r) {
    const m = this.resMem && this.resMem[r.id], K = this.kin, d = this.day; if (!K) return null;
    if (m && m.slain) {
      const w = this.kinWord({ k: m.slain.k, r: { sex: m.slain.s } }, 2), yrs = Math.floor(this.yearsBetween(m.slain.d, d));
      if (yrs >= 1 && m.slain.a < 14) return capFirst(Tr`${w} vurduğunda ${m.slain.a} yaşındaydım. Unuttum mu sandın?`);
      return yrs >= 1 ? Tr`${yrs} yıl oldu. ${w} öldürdüğünü dün gibi hatırlıyorum.` : capFirst(Tr`${w} sen öldürdün. Çekil karşımdan.`);
    }
    if (m && m.lost && d - m.lost.d <= this.dpy) return capFirst(Tr`${this.kinWord({ k: m.lost.k, r: { sex: m.lost.s } }, 1)} ${m.lost.n.split(' ')[0]} öldü. Ev bomboş kaldı.`);
    if (m && m.missWed !== undefined && d - m.missWed <= this.dpy) return Tr('Düğüne gelmedin. Gözümüz yolda kaldı.');
    const E = K.ev.find(e => e.k === 'wed' && e.t === r.t.id && e.d >= d && (e.a === r.id || e.b === r.id)); if (E) return E.d > d ? Tr('Evleniyorum! Kilisede, öğleden önce. Sen de gel.') : Tr('Bugün evleniyorum. Elim ayağım birbirine dolandı.');
    const w = K.w.find(w => (w[0] === r.id || w[1] === r.id) && d - w[2] <= this.dpy); if (w) { const o = this.kinMate(r); if (o) return Tr`${this.firstName(o)} ile yeni evlendik. Herkes tebrik ediyor.`; }
    const p = K.p[r.id];
    if (p) { if (p.g !== undefined && d - p.g <= this.dpy) return r.work ? Tr`Artık çocuk değilim. ${r.work.name} beni işe aldı.` : Tr('Artık çocuk değilim. Kendi ekmeğimi kazanıyorum.'); if (p.k !== undefined && d - p.k <= this.dpy && r.work) return Tr`${r.work.name} artık benim elimde. İdare ediyoruz.`; if (p.r !== undefined && d - p.r <= this.dpy) return Tr('İşi gençlere bıraktım. Sırtım rahat etti.'); }
    const baby = K.b.find(c => (c.ma === r.id || c.pa === r.id) && d - c.d <= this.dpy); if (baby) { const k = this.kinIx(r.t).get(baby.id); if (k) return Tr`${this.firstName(k)} geceleri uyutmuyor. Yine de sevincimiz büyük.`; }
    return null;
  },
  /* Sohbet Et: ailesini de anlatır */
  kinTalk(r) {
    const F = this.kinOf(r), out = [], q = (k) => F.filter(x => x.k === k), es = q('es')[0], ev = q('evlat'), an = q('ana')[0] || q('ata')[0];
    if (OCCS[r.occ].kid) { const p = q('ata')[0] || q('ana')[0]; if (p && p.r.work) out.push([Tr('Baban annen ne iş yapar?'), Tr`${p.r.work.name} bizim. Yani ${this.kinWord(p, 1)} orada çalışıyor.`]); const k = q('kardes')[0]; if (k) out.push([Tr('Kardeşin var mı?'), Tr`Var, ${this.firstName(k.r)}. Oyunda hep o kazanıyor.`]); return out; }
    if (es) out.push([Tr('Evde işler nasıl?'), es.r.work ? Tr`${this.firstName(es.r)} bütün gün ${es.r.work.name} dükkânında. Akşamı bekliyorum.` : Tr`${this.firstName(es.r)} iyi. Akşam erken dönmemi istiyor.`]);
    if (ev.length) { const n = ev.map(x => this.firstName(x.r)); out.push([Tr('Çocuklar nasıl?'), n.length > 1 ? Tr`${n.slice(0, -1).join(', ')} ve ${n[n.length - 1]}... Ev hiç susmuyor.` : ev[0].r.age >= KIN.WORK ? Tr`${n[0]} koca insan oldu. Ne ara büyüdü?` : Tr`${n[0]} her gün biraz daha büyüyor.`]); }
    if (an) out.push([Tr('Ailen burada mı?'), capFirst(Tr`${this.kinWord(an, 1)} ${this.firstName(an.r)} bizimle oturuyor. ${Math.floor(an.r.age)} yaşında, hâlâ herkese karışır.`)]);
    if (r.occ === 'elder' && ev.length) out.push([Tr('Günler nasıl geçiyor?'), Tr`${this.firstName(ev[0].r)} yanımda. Bir ihtiyar daha ne ister?`]);
    return out;
  },

  /* ---------------- günlük ---------------- */
  /* Günlük → İnsanlar: oyuncunun tanıdıkları ve aileleri */
  kinJournal() {
    const P = [], mem = this.resMem || {};
    for (const t of this.world.towns) if (this.visited.has(t.id)) for (const r of this.residents(t)) { const m = mem[r.id]; if (m && !r.dead && (m.op >= 15 || m.slain)) P.push([m, r]); }
    const EV = this.kin.ev.filter(e => e.d >= this.day && (e.inv || e.kn)); let h = '';
    if (EV.length) h += `<ul class="jr-news">${EV.map(e => `<li><b>${e.d === this.day ? Tr('Bugün') : Tr('Yarın')}</b>${escapeHtml(this.cerText(e))}</li>`).join('')}</ul>`;
    if (!P.length) return h;
    P.sort((a, b) => !!b[0].slain - !!a[0].slain || b[0].op - a[0].op);
    h += `<h3 class="jr-sub">${Tr('Tanıdıklar')}</h3><table class="jr-biz jr-kin">`;
    for (const [m, r] of P.slice(0, 24)) {
      const F = this.kinOf(r).filter(q => q.k !== 'dede' && q.k !== 'torun').slice(0, 5).map(q => this.kinWord(q, 0) + ' ' + this.firstName(q.r)).join(', ');
      h += `<tr><td>${escapeHtml(r.name)}, ${Math.floor(r.age)}<div class="jr-sm">${escapeHtml(this.occName(r))} · ${r.t.n}${F ? `<br>${escapeHtml(F)}` : ''}</div></td><td class="${m.slain ? 'dv-dn' : m.op >= 40 ? 'dv-up' : 'dv-eq'}">${m.slain ? Tr`${m.slain.n.split(' ')[0]} için seni affetmiyor` : m.op >= 60 ? Tr('dost') : m.op >= 40 ? Tr('Yakın') : Tr('Tanıdık')}</td></tr>`;
    }
    return h + '</table>';
  },
};
