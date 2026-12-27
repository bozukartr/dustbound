'use strict';
/* ==========================================================
   FRONTIER'S END — belediye başkanlığı (G nesnesine eklenir)
   Her kasaba iki yılda bir başkanını seçer. Üç gün önce afişler
   asılır, bir gün önce adaylar kürsüde konuşur, seçim günü sakinler
   sandıkta sıraya girer, akşam sonuç okunur. Adayı destekleyebilir,
   oy verebilir ya da kendin aday olabilirsin.
   Başkanın kararları kasabada görünür: okul yapılır, çocuklar oraya
   gider; şerif yardımcıları sokağa çıkar; vergi fiyatlara, işletme
   vergisine ve kasabanın büyümesine işler.
   Kayıt: G.may { day, t: { kasaba: { n: seçim günü, m: başkan,
   x: vergi, l: yardımcı, s: okul, c: kasa, a: memnuniyet, w: maaş,
   el: kampanya, res: sonuç, fr: dostun mu } } }. Sahne kaydedilmez.
   ========================================================== */
const MAYOR = {
  TERM: 2, CAMP: 3, TALK: [16.4, 18.6], VOTE: [9, 17], RES: 18, OUT: 19.4, DESK: [9, 17],
  FEE: 25, GIFT: 20, FILL: 20, PAY: 0.02, DEP: 0.6, LAW: 2, SCHOOL: [45, 20],   // okul: taban + basamak başına
  TAX: [0.04, 0.08, 0.14], PRICE: [0.96, 1, 1.05], FIRM: [0.6, 1, 1.5], FRIEND: 0.7,
  MOOD: [0.9, 0, -0.9], NEAR: 1000, LINE: 3,
};
const MAY_B = ['county', 'post', 'bank', 'church', 'hotel', 'general', 'saloon', 'cantina', 'land', 'mill', 'doctor'];

const MayorSystems = {
  mayNew() { return { day: 0, t: {} }; },
  mayLoad(d) {
    const M = this.mayNew(); if (!d || typeof d !== 'object' || !d.t) return M; M.day = +d.day || 0;
    for (const id in d.t) { const R = d.t[id]; if (R && isFinite(R.n)) M.t[id] = Object.assign({ m: null, x: 1, l: 0, s: 0, c: 0, a: 50, w: 0, el: null, res: null, fr: 0 }, R); } return M;
  },
  /* köyden büyük, terk edilmemiş her kasabanın başkanı olur */
  mayEl(t) { const S = t && this.devOf(t); return !!S && !S.ghost && (S.tier >= 1 || !!t.fd); },
  /* kasabanın kaydı; ilk seçimler günlere yayılır */
  mayRec(t) {
    if (!this.may || !this.mayEl(t)) return null; const R = this.may.t[t.id]; if (R) return R;
    if (t.fd) return this.may.t[t.id] = { n: this.day + MAYOR.TERM * this.dpy * 2, m: { id: 'me', n: this.player ? this.player.name : '', k: 'law', d: this.day, me: 1 }, x: 1, l: 0, s: 0, c: 40, a: 62, w: 0, el: null, res: null, fr: 0 };   // kurucusu başkanıdır (js/found.js)
    const T = this.world.towns, i = T.map(q => [hash2(this.seed, this.devIdx(q), 881), q]).sort((a, b) => a[0] - b[0]).findIndex(q => q[1] === t);
    return this.may.t[t.id] = { n: this.day + 5 + Math.floor(i * (MAYOR.TERM * this.dpy - 3) / T.length), m: null, x: 1, l: 0, s: 0, c: 20, a: 50, w: 0, el: null, res: null, fr: 0 };
  },
  mayTown(id = this.curTown) { return id ? this.world.towns.find(q => q.id === id) || null : null; },
  mayPool(t) { return this.residents(t).filter(r => !r.dead && !r.temp && !OCCS[r.occ].kid && r.occ !== 'baby' && !r.record?.to); },
  /* görevdeki başkan: { id, n, k, me, d }. İlk başkan kasabanın eskilerindendir */
  mayNow(t) {
    const R = this.mayRec(t); if (!R) return null; if (R.m) return R.m;
    const L = this.mayPool(t).filter(r => r.occ !== 'keeper' && r.occ !== 'employee' && r.occ !== 'drifter').sort((a, b) => hash2(this.kinSeed(b), 3, 77) - hash2(this.kinSeed(a), 3, 77)), r = L[0];
    return r ? (R.m = { id: r.id, n: r.name, k: ['tax', 'law'][Math.floor(hash2(this.kinSeed(r), 5, 77) * 2)], d: this.day }) : null;
  },
  mayMe(t) { const R = this.may && t && this.may.t[t.id]; return !!(R && R.m && R.m.me); },
  maySchool(t) { return t.buildings.find(b => b.type === 'school') || null; },
  maySchoolP(t) { const S = this.devOf(t); return MAYOR.SCHOOL[0] + MAYOR.SCHOOL[1] * (S ? S.tier : 1); },
  mayK(k) { return k === 'school' ? Tr('Okul') : k === 'tax' ? Tr('Düşük vergi') : Tr('Daha çok şerif yardımcısı'); },

  /* ---------------- kararların etkisi ---------------- */
  mayPrice() { const R = this.may && this.may.t[this.curTown]; return R ? MAYOR.PRICE[R.x] : 1; },
  mayFirm(id) { const R = this.may && this.may.t[id]; return R ? MAYOR.FIRM[R.x] * (R.fr ? MAYOR.FRIEND : 1) : 1; },
  mayGrow(t) { const R = this.may && this.may.t[t.id]; return R ? (this.maySchool(t) ? 0.012 : 0) + [0.008, 0, -0.012][R.x] + R.l * 0.004 : 0; },
  mayLaw(t) { const R = this.may && this.may.t[t.id]; return R ? R.l : 0; },
  mayHasLaw(t) { return t.buildings.some(b => b.type === 'sheriff' && !b.shut); },
  mayPay(t) { return bizR2(Math.max(0.3, this.devPop(t) * MAYOR.PAY)); },   // başkanın gündeliği
  /* kasanın günlük geliri */
  mayFlow(t, R) { return bizR2(this.devPop(t) * MAYOR.TAX[R.x] - R.l * MAYOR.DEP - this.mayPay(t)); },

  /* ---------------- gün ---------------- */
  mayDaily() {
    const M = this.may, d = this.day, n = M.day ? clamp(d - M.day, 0, 80) : 0; M.day = d;
    for (const t of this.world.towns) {
      const R = this.mayRec(t); if (!R) { const o = M.t[t.id]; if (o) { o.el = null; if (o.n < d + 6) o.n = d + 6; } continue; }
      for (let i = 0; i < n; i++) {
        R.c = bizR2(R.c + this.mayFlow(t, R)); if (R.m && R.m.me) R.w = bizR2(R.w + this.mayPay(t));
        if (R.c < 0) { R.c = 0; if (R.l) { R.l = 0; if (this.mayMe(t)) UI.feed(Tr`🗳 ${t.n}: kasa boş, şerif yardımcıları ayrıldı.`, 'warn'); } }
        R.a = clamp(R.a + MAYOR.MOOD[R.x] + (R.l ? 0.25 : 0) + (R.s === 2 ? 0.25 : 0) + (50 - R.a) * 0.02, 0, 100);
      }
      // hapishane, uzun uyku: kaçırılan seçim görülmeden yapılır
      if (R.n < d) { if (!R.el) this.mayOpen(t, R, true); this.mayClose(t, R, true); while (R.n < d + 1) R.n += Math.max(2, MAYOR.TERM * this.dpy); }
      const m = R.m; if (m && !m.me) { const r = this.kinIx(t).get(m.id); if (!r || r.dead) { R.m = null; if (R.n > d + 4 && !R.el) R.n = d + 4; if (this.visited.has(t.id)) UI.feed(Tr`🗳 ${t.n}: başkan ${m.n} artık görevde değil. Erken seçim var.`); } }
      if (m && m.me && (this.law.bounty > 25 || this.honor < -60)) this.mayOut(t, R, Tr`🗳 ${t.n} seni başkanlıktan aldı.`);
      if (t.fd && !R.el && R.n - d <= MAYOR.CAMP && this.fndPop(t) < FND.ELECT) R.n = d + 8;   // seçime yetecek halk yok
      if (!R.el && R.n - d <= MAYOR.CAMP && R.n >= d) this.mayOpen(t, R);
    }
  },
  /* kampanya: görevdeki başkan ve bir iki rakip, her biri ayrı bir vaatle */
  mayOpen(t, R, quiet) {
    const L = [], d = R.n, now = this.mayNow(t), K = ['school', 'tax', 'law'].filter(k => (k !== 'school' || !this.maySchool(t)) && (k !== 'law' || this.mayHasLaw(t))), h = (r) => hash2(this.kinSeed(r), d, 31);
    K.sort((a, b) => hash2(this.seed + d, a.length, 7) - hash2(this.seed + d, b.length, 7)); if (K.length < 2) K.push('tax'); const take = (k) => { const i = K.indexOf(k); return i >= 0 ? K.splice(i, 1)[0] : K.shift() || 'tax'; };
    if (now && now.me) L.push({ id: 'me', n: this.player.name, k: take(now.k), me: 1, b: 0 }); else if (now && R.a >= 32 && this.kinIx(t).get(now.id)) L.push({ id: now.id, n: now.n, k: take(now.k), b: 0 });
    for (const r of this.mayPool(t).filter(r => !['keeper', 'employee', 'drifter'].includes(r.occ) && !L.some(c => c.id === r.id)).sort((a, b) => h(b) - h(a))) { if (L.length >= 2) break; L.push({ id: r.id, n: r.name, k: take(), b: 0 }); }
    R.el = { L }; R.res = null; if (L.length < 1) { R.el = null; R.n += 6; return; }
    if (!quiet && (this.curTown === t.id || this.mayCan(t))) UI.feed(d > this.day ? Tr`🗳 ${t.n}: ${d - this.day} gün sonra belediye seçimi var.` : Tr`🗳 ${t.n}: bugün belediye seçimi var.`);
  },
  mayC(t, id) { const R = this.may.t[t.id]; return R && R.el ? R.el.L.find(c => c.id === id) || null : null; },
  /* kasabanın kütüğünde adın var mı: evi, dükkânı, mülkü olan oy verir */
  mayCan(t) { return this.devInvest(t) > 0; },
  /* adaylığın önündeki engel (yoksa '') */
  mayWhy(t) {
    if (!this.mayCan(t)) return Tr('Bu kasabada evin ya da dükkânın olmalı.');
    if (this.law.bounty > 0 || this.law.level > 0) return Tr('Başında ödül varken aday olamazsın.');
    if (this.honor < -20) return Tr('Bu namla kimse sana oy vermez.');
    if (this.infLv(this.influence(t)) < 1) return Tr`Önce tanınman lazım. Nüfuzun ${this.influence(t)}, gereken ${INF_LV[1].min}.`; return '';
  },
  mayScore(t, R, c) {
    const kids = this.residents(t).filter(r => !r.dead && OCCS[r.occ].kid).length, Y = this.dev.yr[t.id] || {}; let v = c.b || 0;
    if (c.me) { const L = this.mayPool(t), op = L.reduce((s, r) => s + this.opOf(r), 0) / Math.max(1, L.length); v += 9 + this.influence(t) * 0.35 + this.honor * 0.12 + op * 0.6; }
    else { const r = this.kinIx(t).get(c.id); v += 24 + hash2(this.personalSeed(c.id), R.n, 13) * 15 + (r ? Math.min(6, this.kinOf(r).length * 1.5) : 0); }
    v += c.k === 'school' ? Math.min(8, kids * 1.4) : c.k === 'tax' ? [0, 4, 9][R.x] : Math.min(8, 2 + (Y.crime || 0) * 1.5);
    if (R.m && (c.me ? R.m.me : R.m.id === c.id)) v += (R.a - 50) * 0.35; return Math.max(2, v);
  },
  mayCount(t, R) {
    const L = R.el.L, W = L.map(c => Math.pow(this.mayScore(t, R, c), 1.7)), sum = W.reduce((a, b) => a + b, 0), N = Math.max(L.length * 3, Math.round(this.devPop(t) * 0.8)); const V = W.map(w => Math.round(N * w / sum));
    const me = L.findIndex(c => c.id === R.el.vote); if (me >= 0) V[me]++; const top = V.indexOf(Math.max(...V)); if (V.some((v, i) => i !== top && v === V[top])) V[top]++; return { V, top };
  },
  mayClose(t, R, quiet) {
    const E = R.el; if (!E) return; const { V, top } = this.mayCount(t, R), c = E.L[top], o = R.m && R.m.me ? R.m : null, again = o && c.me;
    R.m = { id: c.id, n: c.n, k: c.k, d: this.day, me: c.me ? 1 : 0 }; R.fr = !c.me && E.sup === c.id ? 1 : 0; R.res = { d: R.n, L: E.L.map((q, i) => [q.id, q.n, V[i]]), w: c.id }; R.el = null; R.n += Math.max(2, MAYOR.TERM * this.dpy); this._mayF = null;
    if (!again) R.a = 58; if (o && !c.me && o && R.w > 0) { this.earn(R.w, Tr('Başkanlık maaşı')); R.w = 0; }
    if (!c.me) { R.x = c.k === 'tax' ? 0 : c.k === 'school' ? 2 : 1; R.l = c.k === 'law' && this.mayHasLaw(t) ? MAYOR.LAW : 0; if (c.k === 'school') R.s = 1; }
    const s = R.res.L.map(q => q[2]).sort((a, b) => b - a).join('-'), mine = E.sup || E.vote || E.L.some(q => q.me);
    this.dev.log.push({ y: this.year, t: t.id, k: 'mayor', v: c.n }); this.rumAdd('mayor', { t, v: c.n }); if (c.me) { this.stat('mayor', 1); this.addHonor(3); }
    if (quiet && !mine) return;
    if (c.me) UI.toast(again ? Tr('Yeniden Başkansın') : Tr('Belediye Başkanı Oldun'), Tr`${t.n} · ${s}`, 'biz'); else if (mine || this.curTown === t.id) UI.toast(Tr('Seçim Sonucu'), Tr`${t.n}: ${c.n} kazandı, ${s}`);
    if (R.fr) UI.feed(Tr`🗳 Başkan ${c.n} seni unutmadı: bu kasabada işletme vergin üçte bir az.`, 'ok');
    if (E.sup) { const r = this.kinIx(t).get(E.sup); if (r) this.resOpinion({ res: r }, R.fr ? 8 : 4); }
  },
  /* görevden alınma ya da istifa: dört gün sonra yeni seçim */
  mayOut(t, R, text) { if (R.w > 0) { this.earn(R.w, Tr('Başkanlık maaşı')); R.w = 0; } R.m = null; R.fr = 0; R.a = 50; if (R.el) R.el.L = R.el.L.filter(c => !c.me); if (!R.el || !R.el.L.length) { R.el = null; R.n = this.day + 4; } UI.feed(text, 'warn'); },

  /* ---------------- okul ---------------- */
  maySchoolTry(t, R) {
    const b0 = this.maySchool(t), D = this.dev, S = this.devOf(t), P = this.player; if (b0) { R.s = 2; if (!b0.wip && !D.wip[this.bKey(b0)] && !R.so) { R.so = 1; if (this.curTown === t.id || this.mayMe(t)) UI.toast(Tr('Okul Açıldı'), Tr`${t.n} · Çocuklar yarın derse başlıyor`, 'biz'); } return; }
    if (R.s !== 1 || (R._st = (R._st || 0) + 1) % 6 !== 1) return; const cost = this.mayMe(t) ? 0 : this.maySchoolP(t); if (R.c < cost) return;   // seçilen başkan parayı biriktirir, senin okulun peşin ödendi
    const spot = this.devSpot(t, 'school', { x: P.x >> 4, y: P.y >> 4 }), def = BUILDINGS.school;
    if (!spot) { R.s = 0; if (this.mayMe(t)) { R.c = bizR2(R.c + this.maySchoolP(t)); UI.feed(Tr`🗳 ${t.n}: okula uygun yer yok, para kasaya döndü.`, 'warn'); } else { R.x = 1; } return; }
    if (this.devSeenB({ x: spot.x, y: spot.y, w: def.w, h: def.h })) return; const b = this.devPlace(t, 'school', S, false, { x: P.x >> 4, y: P.y >> 4 }); if (!b) return;
    if (D.hs) D.hs[t.id] = (D.hs[t.id] || 0) + 1; R.c = bizR2(R.c - cost); R.s = 2; R.so = 0; this.devWork(b, Math.max(1, bLv(b)), 0); b.wip = true; this.devRefresh(t, new Set([b])); this.unstickOwned();
    if (!this.mayMe(t)) R.x = 1; this.dev.log.push({ y: this.year, t: t.id, k: 'open', v: 'school' }); if (this.curTown === t.id || this.mayMe(t)) UI.feed(Tr`🗳 ${t.n}: okulun temeli atıldı.`);
  },
  /* sokaktaki yardımcılar kararı izler (kasaba kurulurken js/systems.js spawnTown) */
  mayDeps(t, R) {
    if (!t.spawned || t._dep === undefined || t._dep === R.l) return; const o = t.buildings.find(b => b.type === 'sheriff' && !b.shut); if (!o) return;
    if (t._dep < R.l) { t._dep++; this.mayDep(t, o); return; }
    const e = this.ents.find(e => e.mayD === t.id && !e.dead && !e.remove && !e.hostile && !this.onScreen(e.x, e.y, 40)); if (e) { e.remove = true; t._dep--; } else if (!this.ents.some(e => e.mayD === t.id && !e.dead && !e.remove)) t._dep = R.l;
  },
  mayDep(t, o) { const x = o.door.x + rnd(-26, 26), y = o.door.y + 18, n = new NPC(x, y, 'law', { home: { x, y, r: 260 } }); n.town = t.id; n.mayD = t.id; this.addEnt(n); },

  /* ---------------- meydan ---------------- */
  /* kürsü, sandık ve dinleyenler için kasabanın önemli bir binasının önü; yolun ve kapıların dışında */
  maySite(t) {
    const N = this.may.t[t.id], key = N ? (N.el ? N.n : N.res ? N.res.d : 0) : 0; if (t._mayS && t._mayS.key === key) return t._mayS.no ? null : t._mayS;
    const W = this.world, near = W.roads.flatMap(r => r.pts.filter(p => W.townAt(p[0], p[1], 6) === t)), ok = (x, y, r) => !W.blocked(x, y, r) && !W.buildingAtPx(x, y) && !W.indoorPx(x, y) && !W.isWaterPx(x, y) && !W.railNear(x, y, 30), road = (x, y, a, b) => near.some(p => Math.abs(p[0] - x) < a && Math.abs(p[1] - y) < b);
    const door = (x, y) => t.buildings.some(b => b.door && Math.abs(b.door.x - x) < 15 && y > b.door.y - 4 && y - b.door.y < 34), box = (x, y, a, b) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!ok(x + i * a, y + j * b, 5)) return false; return !door(x, y); };
    let best = null; const L = t.buildings.filter(b => b.door && !b.shut && !b.fire && !b.wip && !b.facing).map(b => [MAY_B.indexOf(b.type) < 0 ? 14 : MAY_B.indexOf(b.type), b]).sort((a, b) => a[0] - b[0]);
    for (const [q, b] of L) {
      if (best && best.s < q * 12) break;
      for (const z of [38, 46, 56, 68]) for (const u of [0, 34, -34, 50, -50, 68, -68]) {
        const x = b.door.x + u, y = b.door.y + z, s = q * 12 + z * 0.6 + Math.abs(u) * 0.35 + (road(x, y, 26, 20) ? 60 : 0); if ((best && s >= best.s) || !box(x, y, 14, 9)) continue;
        const sp = []; for (const dz of [32, 44, 56, 68, 80]) for (const dx of [-7, 8, -22, 23, -37, 38, -52, 53]) if (ok(x + dx + (dz % 24 ? 0 : 4), y + dz, 4)) sp.push([x + dx + (dz % 24 ? 0 : 4), y + dz]); if (sp.length < 12) continue;
        let tb = null; for (const [dx, dy] of [[54, 4], [-54, 4], [62, 14], [-62, 14], [54, -8], [-54, -8], [74, 6], [-74, 6], [0, 60]]) { const X = x + dx, Y = y + dy, g = dx < 0 ? -1 : 1; if (!box(X, Y, 11, 7) || !ok(X, Y - 11, 4)) continue; const Q = []; for (let k = 0; k < 6; k++) { const p = [X + g * (k > 2 ? (k - 2) * 6 : 0), Y + 13 + k * 11]; if (!ok(p[0], p[1], 4)) break; Q.push(p); } if (Q.length > 3) { tb = { x: X, y: Y, Q }; break; } }
        if (tb) best = { s, b, x, y, sp: sp.slice(0, 24), tb };
      }
    }
    t._mayS = best ? Object.assign(best, { key }) : { key, no: 1 }; return best;
  },
  /* camp: afişler ve seçim masası, talk: kürsü, vote: sandık, sum: oylar sayılırken toplanma, res: sonuç */
  mayPh(t, R) {
    if (!R) return ''; const h = this.hour, d = this.day; if (R.res && R.res.d === d && h >= MAYOR.RES && h < MAYOR.OUT) return 'res'; if (!R.el) return ''; const k = R.n - d;
    return k === 1 && h >= MAYOR.TALK[0] && h < MAYOR.TALK[1] ? 'talk' : k === 0 && h >= MAYOR.VOTE[0] && h < MAYOR.VOTE[1] ? 'vote' : k === 0 && h >= MAYOR.VOTE[1] ? 'sum' : k >= 0 && k <= MAYOR.CAMP ? 'camp' : '';
  },
  mayBusy(t) { const R = this.may && this.may.t[t.id], p = R && this._mayS && this._mayS.t === t ? this.mayPh(t, R) : ''; return p === 'talk' || p === 'vote' || p === 'sum' || p === 'res'; },
  mayTurn(R) { const L = R.el.L.filter(c => !c.me); return L.length ? L[clamp(Math.floor((this.hour - MAYOR.TALK[0]) / (MAYOR.TALK[1] - MAYOR.TALK[0]) * L.length), 0, L.length - 1)] : null; },
  /* bu andaki yerler: sakin → plan */
  mayFolk(t, R, ph) {
    const S = this._mayS, V = ph === 'vote' ? this.mayPool(t).filter(r => r.occ !== 'keeper' && r.occ !== 'employee') : null, nv = V ? clamp(Math.ceil(V.length / MAYOR.LINE), 1, 10) : 1, slot = V ? Math.min(nv - 1, Math.floor((this.hour - MAYOR.VOTE[0]) / (MAYOR.VOTE[1] - MAYOR.VOTE[0]) * nv)) : 0, on = ph === 'talk' ? (S && S.me ? 'me' : (this.mayTurn(R) || {}).id) : '', key = [t.id, this.day, ph, slot, on, S && S.line ? S.done.size + ':' + S.line.join('/') : 0].join(), F = this._mayF; if (F && F.key === key) return F.by;
    const by = new Map(); this._mayF = { key, by }; const st = this.maySite(t); if (!st) return by; const face = (x, y, a, b) => Math.atan2(b - y, a - x), put = (id, x, y, ang, o) => by.set(id, Object.assign({ act: 'cer', k: 'b' + Math.round(x) + ':' + Math.round(y), x, y, ang }, o)), g = st.tb.x > st.x ? -1 : 1;
    if (ph === 'vote') {
      const L = V.sort((a, b) => hash2(this.kinSeed(a), this.day, 3) - hash2(this.kinSeed(b), this.day, 3)), n = Math.min(Math.max(MAYOR.LINE, Math.ceil(L.length / nv)), st.tb.Q.length);
      // çağrılanlar oyunu verene dek gelir; masaya önce varan öne geçer (S.line), yoldakiler sıranın sonuna yürür
      const near = S && S.line, C = L.slice((near ? Math.min(S.s0, slot) : slot) * n, slot * n + n).filter(r => !near || !S.done.has(r.id)), Q = st.tb.Q, ln = near ? S.line : [];
      C.slice(0, Q.length + 3).forEach((r, k) => { const j = near ? ln.indexOf(r.id) : k, i = Math.min(j < 0 ? ln.length : j, Q.length - 1), q = Q[i], p = i ? Q[i - 1] : [st.tb.x, st.tb.y]; put(r.id, q[0], q[1], face(q[0], q[1], p[0], p[1]), { role: 'oy', i: j < 0 ? -1 : j }); }); by.slot = slot; return by;
    }
    const C = R.el ? R.el.L.filter(c => !c.me).map(c => c.id) : R.res.L.map(q => q[0]).filter(id => id !== 'me'), up = ph === 'talk' ? on : ph === 'res' ? R.res.w : ''; let k = 0;
    for (const id of C) { if (id === up) { put(id, st.x, st.y + 2, Math.PI / 2, { role: 'aday', up: 1 }); continue; } const x = st.x + g * (32 + k++ * 13); put(id, x, st.y + 5, Math.PI / 2, { role: 'aday' }); }
    const L = this.residents(t).filter(r => !r.dead && !r.temp && r.occ !== 'baby' && r.occ !== 'keeper' && r.occ !== 'employee' && !r.record?.to && !by.has(r.id) && hash2(this.kinSeed(r), ph === 'res' ? R.res.d : R.n, 17) < 0.72).sort((a, b) => hash2(this.kinSeed(a), 9, 3) - hash2(this.kinSeed(b), 9, 3));
    L.slice(0, st.sp.length).forEach((r, i) => { const q = st.sp[i]; put(r.id, q[0], q[1], face(q[0], q[1], st.x, st.y), { role: 'halk', fair: ph === 'sum' ? 1 : 0 }); }); return by;
  },
  mayPlan(r) {
    const R = this.may && r.t && this.may.t[r.t.id]; if (!R || (!R.el && !R.res)) return null; const ph = this.mayPh(r.t, R); if (!ph || ph === 'camp') return null;
    return this.mayFolk(r.t, R, ph).get(r.id) || null;
  },

  /* ---------------- saniyede bir (lifeTick) ---------------- */
  mayTick() {
    const M = this.may, P = this.player; if (!M || !this.world || !P) return; if (M.day !== this.day) this.mayDaily(); const h = this.hour;
    for (const t of this.world.towns) { const R = M.t[t.id]; if (!R) continue; if (R.el && (R.n < this.day || (R.n === this.day && h >= MAYOR.RES))) this.mayClose(t, R); if (R.s && !R.so) this.maySchoolTry(t, R); this.mayDeps(t, R); }
    this.mayBoard(); let S = this._mayS; const t = S ? S.t : this.mayTown(), R = t && M.t[t.id], ph = R ? this.mayPh(t, R) : '', st = ph ? this.maySite(t) : null, near = !!st && dist2(P.x, P.y, st.x, st.y) < MAYOR.NEAR ** 2;
    if (S && (!near || S.st !== st)) { if (!near && st && dist2(P.x, P.y, st.x, st.y) < (MAYOR.NEAR + 200) ** 2) return; if (!st && S.props.some(p => this.onScreen(p.x, p.y, 20)) ) { S.ph = ''; for (const n of S.ppl) if (n.cer) n.cer.until = -1; return; } this.mayClean(); S = null; }
    if (!near) return; if (!S) { if (this.t > 5 && (this._mayW = (this._mayW || 0) + 1) < 45 && this.onScreen(st.x, st.y, 60) && ph === 'camp') return; this._mayW = 0; S = this.mayBuild(t, R, st); }
    if (S.ph !== ph) { S.ph = ph; S.n = 0; S.said = 0; S.done = new Set(); S.line = null; if (ph === 'vote') { S.s0 = this.mayFolk(t, R, ph).slot || 0; S.line = []; this._mayF = null; } } S.n++; this.mayStage(S, R, ph, h);
  },
  mayBuild(t, R, st) {
    for (const o of this.ents) if (o.kind === 'wagon' && o.driver && !o.rider && !o.remove && dist2(o.x, o.y, st.x, st.y) < 110 * 110 && !this.onScreen(o.x, o.y, 60)) o.remove = true;   // kürsünün yerine park etmiş araba
    const S = this._mayS = { e: { k: 'may' }, t, st, props: [], ppl: [], n: 0 }, W = this.world, vote = R.n === this.day || !R.el, cx = st.tb.x, cy = st.tb.y;
    this.cerProp(S, 'podium', st.x, st.y); S.box = this.cerProp(S, vote ? 'ballot' : 'table', cx, cy); S.box.hit = [10, 6]; S.box.label = vote ? Tr('Seçim Sandığı') : Tr('Seçim Masası'); S.box.acts = () => this.mayBoxActs(S);
    // afişler: kürsünün yanı ve kasabanın üç dükkânının önü
    const at = [[st.x + (cx > st.x ? -26 : 26), st.y - 4]]; for (const b of t.buildings.filter(b => ['general', 'saloon', 'cantina', 'hotel', 'post', 'bank', 'station', 'stable'].includes(b.type) && !b.shut && b.door && b !== st.b).slice(0, 3)) at.push(this.frontAt(b, 24, 15));
    for (const [x, y] of at) if (!W.blocked(x, y, 3) && !W.indoorPx(x, y)) { const p = this.cerProp(S, 'poster', x, y); p.label = Tr('Seçim Afişi'); p.acts = () => [{ n: Tr('Adaylara Bak'), fn: () => this.mayPanel(t) }]; }
    return S;
  },
  mayClean() { const S = this._mayS; if (!S) return; for (const p of S.props) p.remove = true; for (const n of S.ppl) if (!n.dead) { n.cer = Object.assign(n.cer || {}, { until: -1 }); if (!this.onScreen(n.x, n.y, 40)) n.remove = true; } this._mayS = null; this._mayF = null; },
  mayStage(S, R, ph, h) {
    const t = S.t, st = S.st, P = this.player, desk = h >= MAYOR.DESK[0] && h < MAYOR.DESK[1] && !!R.el, c = S.ppl.find(n => n.cer && n.cer.k === 'katip' && !n.dead && !n.remove && n.cer.until > 0);
    if (S.box.type !== 'ballot' && R.el && R.n === this.day) { S.box.type = 'ballot'; S.box.label = Tr('Seçim Sandığı'); }
    if (desk && !c && S.lost !== this.day) {   // masanın başındaki memur
      const x = st.tb.x, y = st.tb.y - 10, b = t.buildings.filter(b => b.door && !b.shut).sort((a, b) => dist2(a.door.x, a.door.y, x, y) - dist2(b.door.x, b.door.y, x, y))[0], out = [b.door.x, b.door.y + 12], far = this.t > 5 && this.onScreen(x, y, 30), q = new RNG(this.personalSeed('katip:' + t.id)), sx = q.chance(0.5) ? 'f' : 'm';
      const n = this.cerNpc(S, far ? out[0] : x, far ? out[1] : y, { look: Object.assign(randomLook(sx, q), { hat: 'none' }), sex: sx, name: q.pick(NAMES[sx]) + ' ' + q.pick(NAMES.last) }, { k: 'katip', x, y, ang: Math.PI / 2, until: MAYOR.DESK[1], out }); n.ang = Math.PI / 2; n.town = t.id;
    } else if (c === undefined && S.ppl.some(n => n.dead)) S.lost = this.day;
    const say = (id, line, d = 3.4) => { const e = this.kinIx(t).get(id)?.ent; if (!e || e.remove || e.dead || dist2(e.x, e.y, st.x, st.y) > 40 * 40) return false; Bubbles.add(e, line, d); this.setAnim(e, pick(['gesture', 'point']), d - 0.6); return true; };
    if (ph === 'talk' && !S.me) {
      const q = this.mayTurn(R); if (!q) return; if (S.who !== q.id) { S.who = q.id; S.said = 0; S.w = 0; } const e = this.kinIx(t).get(q.id)?.ent, L = this.mayLines(q); S.w++;
      if (S.said < L.length && S.w % 5 === 2 && e && dist2(e.x, e.y, st.x, st.y) < 12 * 12) { if (say(q.id, L[S.said], 4)) S.said++; if (S.said === L.length) setTimeout(() => { if (this._mayS === S) this.mayCheer(S, 0.45); }, 2600); }
    } else if (ph === 'vote') {
      const by = this.mayFolk(t, R, ph), ix = this.kinIx(t), at = (id) => { const e = ix.get(id)?.ent; return e && !e.remove && !e.dead ? e : null; }, n0 = S.line.length; S.line = S.line.filter(id => by.has(id) && at(id));
      for (const [id, p] of by) if (p.i < 0 && S.line.length < st.tb.Q.length) { const e = at(id); if (e && dist2(e.x, e.y, p.x, p.y) < 26 * 26) S.line.push(id); } if (S.line.length !== n0) this._mayF = null;
      const first = S.line[0], e = first && at(first), d = e ? dist(e.x, e.y, st.tb.Q[0][0], st.tb.Q[0][1]) : 99; S.w = first === S.fst ? S.w + 1 : 0; S.fst = first; if (!e || (d > 9 && !(S.w > 9 && d < 28))) { S.q = 0; return; }
      S.q = (S.q || 0) + 1; if (S.q === 2) { this.setAnim(e, 'pass'); if (chance(0.3)) Bubbles.add(e, sayPick([Tr('Kime verdiğimi sormayın.'), Tr('Zarfı kapattım mı ben?'), Tr('Bu sefer doğru kişiye.')]), 2.2); } if (S.q > 3) { S.q = 0; S.done.add(first); S.line.shift(); this._mayF = null; }
    } else if (ph === 'res') {
      const Z = R.res, win = Z.L.find(q => q[0] === Z.w); if (S.n === 3 || (S.n > 3 && !S.said && S.n < 24)) { if (Z.w === 'me' || say(Z.w, pick([Tr('Sağ olun! Sözümü tutacağım.'), Tr('Kapım herkese açık. Buyurun gelin.')]))) { S.said = 1; if (dist2(P.x, P.y, st.x, st.y) < 700 * 700) Audio_.play('church_bell', { x: st.x, y: st.y, dist: 1200, vol: 0.6 }); this.mayCheer(S, 0.8, win[1]); } }
    }
  },
  mayCheer(S, p, name) { for (const o of this.ents) if (o.plan && o.plan.role === 'halk' && !o.dead && !o.remove && dist2(o.x, o.y, S.st.x, S.st.y) < 130 * 130) { this.setAnim(o, chance(p) ? 'wave' : 'cross'); if (chance(0.22)) Bubbles.add(o, sayPick(name ? [Tr`Yaşasın ${name.split(' ')[0]}!`, Tr('Hayırlısı olsun.'), Tr('Ben demiştim!')] : [Tr('Doğru söylüyor!'), Tr('Söz mü?'), Tr('Geçen sefer de öyle demiştin!')]), 2.4); } },
  mayLines(c) {
    const a = [Tr('Komşularım! Hepinizi tek tek tanıyorum.'), Tr('Sevgili komşular, uzun konuşmayacağım.'), Tr('Beni duyuyor musunuz? Arkadakiler?')][Math.floor(hash2(this.personalSeed(c.id), 2, 7) * 3)];
    return [a, c.k === 'school' ? Tr('Çocuklarımız kilisenin arka sırasında değil, kendi okulunda okuyacak!') : c.k === 'tax' ? Tr('Vergiyi indireceğim. Kazandığınız cebinizde kalacak!') : Tr('Geceleri kapınızı kilitlemeden uyuyacaksınız. Sokağa iki yardımcı daha!'), Tr('Yarın sandıkta görüşürüz.')];
  },
  /* şerif ofisi, dolayısıyla ilan panosu olmayan kasabada küçük bir pano */
  mayBoard() {
    const t = this.mayTown(), B = this._mayB; if (B && (!t || B.t !== t.id || B.p.remove)) { B.p.remove = true; this._mayB = null; } if (!t || this._mayB || !this.mayEl(t)) return;
    if (t._brd === undefined) { t._brd = 0; const W = this.world; for (let y = t.y - 4; y < t.y + t.h + 4 && !t._brd; y++) for (let x = t.x - 4; x < t.x + t.w + 4; x++) if (W.inb(x, y) && W.obj[y * WW + x] === O.BOARD) { t._brd = 1; break; } } if (t._brd) return;
    const L = t.buildings.filter(b => b.door && !b.shut && !b.facing).sort((a, b) => (MAY_B.indexOf(a.type) + 40) % 40 - (MAY_B.indexOf(b.type) + 40) % 40); for (const b of L) for (const u of [26, -26, 34, -34]) { const [x, y] = this.frontAt(b, u, 14); if (this.world.blocked(x, y, 4) || this.world.indoorPx(x, y)) continue; const p = new TownProp(x, y, 'poster', { label: Tr('Belediye Panosu'), acts: () => [{ n: Tr('Belediye'), fn: () => this.mayPanel(t) }] }); this.addEnt(p); this._mayB = { t: t.id, p }; return; }
  },
  /* seçim masası katıdır; arabalar kürsünün çevresinde durmaz, üstünden geçen yolu seçmez */
  mayBlock(x, y, r, self) { const b = this._mayS.box; return !(self && self.cer && self.cer.k === 'katip') && Math.abs(x - b.x) < b.hit[0] + r && Math.abs(y - b.y) < b.hit[1] + r ? b : null; },
  mayAt(x, y, d) { const S = this._mayS; return !!S && dist2(x, y, S.st.x, S.st.y + 20) < d * d; },
  mayCart(R) { if (!this._mayS) return false; for (let i = 1; i < R.length; i++) { const [a, b] = [R[i - 1], R[i]], n = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 16) || 1; for (let k = 0; k <= n; k++) if (this.mayAt(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 46)) return true; } return false; },
  mayStep(x, y) { const S = this._mayS; if (!S) return 0; const dx = Math.abs(x - S.st.x), dy = Math.abs(y - S.st.y); return dx < 13 && dy < 9.5 ? 5.6 : dx >= 13 && dx < 18.5 && dy < 6 && x > S.st.x ? 3.2 : 0; },

  /* ---------------- oyuncu ---------------- */
  mayBtn() { const t = this.mayTown(); return t && this.mayEl(t) ? [{ n: Tr('Belediye'), fn: () => this.mayPanel(t) }] : []; },
  mayBoxActs(S) {
    const t = S.t, R = this.may.t[t.id], E = R && R.el; if (!E) return []; const L = [{ n: Tr('Adaylara Bak'), fn: () => this.mayPanel(t) }]; if (this.mayPh(t, R) !== 'vote') return L; if (E.vote) return L;
    if (!this.mayCan(t)) return L; return E.L.map(c => ({ n: Tr`Oy Ver: ${c.me ? Tr('Kendin') : c.n}`, fn: () => { E.vote = c.id; this.setAnim(this.player, 'pass'); Audio_.play('paper') || Audio_.ui('ok'); UI.feed(Tr('🗳 Oyunu kullandın. Sonuç akşam altıda okunur.')); UI._scanT = 0; } }));
  },
  /* kürsü: aday olduysan konuşma gününde çıkarsın */
  mayScan(add) {
    const S = this._mayS, P = this.player; if (!S || S.ph !== 'talk' || S.me || P.riding) return; const R = this.may.t[S.t.id], c = R && R.el && R.el.L.find(q => q.me); if (!c || c.spk || dist2(P.x, P.y, S.st.x, S.st.y) > 44 * 44) return;
    add(S.st.x, S.st.y + 6, Tr('Kürsü'), [{ n: Tr('Konuşma Yap'), fn: () => this.maySpeak(S, c) }], 12);
  },
  maySpeak(S, c) {
    const P = this.player, st = S.st, L = this.mayLines(c), T = this.skill('charisma'), good = clamp(0.45 + T * 0.05 + this.honor * 0.004 + (P.drunk > 40 ? -0.35 : 0) + (P.clean < 20 ? -0.15 : 0), 0.1, 0.95); c.spk = 1; S.me = 1; this._mayF = null;
    P.x = st.x; P.y = st.y + 2; P.ang = Math.PI / 2; let i = 0; const next = () => {
      if (this._mayS !== S || P.dead || dist2(P.x, P.y, st.x, st.y) > 60 * 60) { S.me = 0; return; }
      if (i < L.length) { P.ang = Math.PI / 2; UI.subtitle(P.name, L[i++], 2.8, true); this.setAnim(P, 'gesture', 2.4); setTimeout(next, 3000); return; }
      const ok = chance(good); c.b += ok ? 9 : 3; this.mayCheer(S, ok ? 0.9 : 0.25); UI.feed(ok ? Tr('🗳 Konuşman beğenildi.') : Tr('🗳 Konuşman uzun geldi. Birkaç kişi esnedi.'), ok ? 'ok' : ''); S.me = 0;
    }; next();
  },
  mayAsk(e, c) { e.pauseT = Math.max(e.pauseT || 0, 3); e.say(c.k === 'school' ? Tr('Önce okul. Çocuklar öğretmeni kilisede arıyor.') : c.k === 'tax' ? Tr('Vergiyi indireceğim. Dükkânlar nefes alsın.') : Tr('Şerif tek başına yetişemiyor. İki yardımcı alacağım.'), 4); },
  maySupport(e, c) {
    const t = e.res.t, R = this.may.t[t.id], lv = this.infLv(this.influence(t)); R.el.sup = c.id; c.b += 4 + lv * 3; this.resOpinion(e, 12); for (const q of R.el.L) if (q !== c && !q.me) { const r = this.kinIx(t).get(q.id); if (r) this.resOpinion({ res: r }, -6); }
    e.pauseT = 3; e.say(lv > 1 ? Tr('Senin sözün burada geçer. Bunu unutmam.') : Tr('Her oy sayılır. Sağ ol.'), 3.2); this.setAnim(e, 'tiphat'); UI.feed(Tr`🗳 ${c.n} için söz verdin.`); UI._scanT = 0;
  },
  /* npcActions'ın başı: memur ve adaylar. null: olağan seçenekler */
  mayActs(e) {
    const S = this._mayS, P = this.player, r = e.res; if (!this.may || e.hostile || e.bound || e.dead || (P.aiming && P.isArmed)) return null; const hi = { n: Tr('Selamla'), mt: 1, fn: () => this.greet(e) };
    if (S && e.cer && e.cer.k === 'katip' && S.ppl.includes(e)) {
      const t = S.t, R = this.may.t[t.id], E = R.el; if (!E) return [hi]; const me = E.L.some(c => c.me), vote = R.n === this.day, L = [{ n: Tr('Adaylara Bak'), fn: () => this.mayPanel(t) }];
      if (vote) L.push({ n: Tr('Nasıl Oy Verilir?'), mt: 1, fn: () => { e.pauseT = 3; e.say(E.vote ? Tr('Oyunu kullandın. Akşam altıda sayarız.') : this.mayCan(t) ? Tr('Sandık önünde. Beşe kadar açık.') : Tr('Kütükte adın yok. Burada evi ya da dükkânı olan oy verir.'), 3.6); } });
      else if (!me) L.unshift({ n: Tr`Aday Ol (${fmtMoney(MAYOR.FEE)})`, fav: 1, fn: () => { const w = this.mayWhy(t); e.pauseT = 3; if (w) return e.say(w, 3.8); this.mayRun(t, e); } });
      else L.push({ n: Tr('Adaylıktan Çekil'), mt: 1, fn: () => { E.L = E.L.filter(c => !c.me); e.say(Tr('Adını çizdim. Harç geri verilmiyor.'), 3); } }); return L;
    }
    if (!r || !r.t) return null; const R = this.may.t[r.t.id], c = R && R.el && !e.staffOf ? R.el.L.find(q => q.id === r.id) : null;
    if (c && !(this.resMem[r.id] && this.resMem[r.id].slain)) {
      const E = R.el, me = E.L.some(q => q.me), L = [hi, { n: Tr('Vaadini Sor'), mt: 1, fn: () => this.mayAsk(e, c) }]; if (!me && !E.sup) L.splice(1, 0, { n: Tr('Destekle'), mt: 1, fn: () => this.maySupport(e, c) });
      else if (E.sup === c.id && !E.gift) L.splice(1, 0, { n: Tr`Bağış Yap (${fmtMoney(MAYOR.GIFT)})`, fn: () => { if (!this.spend(MAYOR.GIFT)) return; E.gift = 1; c.b += 5; this.resOpinion(e, 6); e.pauseT = 3; e.say(Tr('Afişlerin parası çıktı. Sağ ol.'), 3); } }); return L;
    }
    return null;
  },
  /* vaadini seçip aday ol */
  mayRun(t, e) {
    const R = this.may.t[t.id], E = R.el, K = ['school', 'tax', 'law'].filter(k => (k !== 'school' || !this.maySchool(t)) && (k !== 'law' || this.mayHasLaw(t)));
    UI.menu({ title: Tr('Vaadin Ne?'), sub: Tr`${t.n} seçimi`, wallet: true, build: (m) => K.map(k => ({ label: this.mayK(k), fn: () => { if (E.L.some(c => c.me) || !this.spend(MAYOR.FEE)) return; E.L.push({ id: 'me', n: this.player.name, k, me: 1, b: 0 }); E.sup = null; UI.closeAll(); if (e) e.say(Tr('Yazdım. Yarın değilse öbür gün afişlerin asılır.'), 3.4); UI.toast(Tr('Adaysın'), Tr`${t.n} · ${this.mayK(k)}`, 'biz'); } })) });
  },
  mayName(t) { const m = this.mayNow(t); return m ? (m.me ? this.player.name : m.n) : '—'; },
  /* Belediye sayfası: herkes okur, başkan karar verir */
  mayPanel(t) {
    const TX = [Tr('Düşük'), Tr('Normal'), Tr('Yüksek')], esc = escapeHtml, row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    UI.menu({ title: Tr('Belediye'), sub: t.n, wallet: true, empty: '', cls: 'may-pn', build: (m0) => {
      const R = this.mayRec(t), it = []; if (!R) return it; const me = this.mayMe(t), d = R.n - this.day, sc = this.maySchool(t), P = this.player, m = this.mayNow(t);
      let h = `<table class="may-t">${row(Tr('Başkan'), esc(this.mayName(t)))}${m && !me ? row(Tr('Vaadi'), this.mayK(m.k)) : ''}${row(Tr('Halk'), Tr`%${Math.round(R.a)} memnun`)}${row(Tr('Seçim'), d > 0 ? Tr`${d} gün sonra` : Tr('Bugün'))}`;
      if (!me) h += row(Tr('Vergi'), TX[R.x]) + row(Tr('Okul'), sc ? (sc.wip ? Tr('Yapılıyor') : Tr('Var')) : Tr('Yok')) + (this.mayHasLaw(t) ? row(Tr('Şerif yardımcısı'), 2 + R.l) : ''); else h += row(Tr('Kasa'), `${fmtMoney(R.c)} <span class="dim">(${this.mayFlow(t, R) < 0 ? '−' : '+'}${fmtMoney(Math.abs(this.mayFlow(t, R)))} / ${Tr('gün')})</span>`);
      it.push({ html: h + '</table>' });
      if (R.el) it.push({ html: `<table class="may-t"><tr><th colspan="2">${Tr('Adaylar')}</th></tr>${R.el.L.map(c => row(esc(c.me ? P.name : c.n), this.mayK(c.k))).join('')}</table>` });
      const last = !R.el && R.res ? { html: `<table class="may-t"><tr><th colspan="2">${Tr('Son seçim')}</th></tr>${R.res.L.slice().sort((a, b) => b[2] - a[2]).map(q => row(esc(q[1]), Tr`${q[2]} oy`)).join('')}</table>` } : null;
      if (!me) return last ? it.concat(last) : it; const pr = this.maySchoolP(t); it.push({ header: Tr('Kararlar') });
      it.push({ focusKey: 'tax', label: Tr('Vergi'), right: TX[R.x], fn: () => { R.x = (R.x + 1) % 3; Audio_.ui('ok'); } });
      if (this.mayHasLaw(t)) it.push({ focusKey: 'dep', label: Tr('Şerif Yardımcısı'), right: `${2 + R.l} / ${2 + MAYOR.LAW}`, fn: () => { R.l = (R.l + 1) % (MAYOR.LAW + 1); Audio_.ui('ok'); } });
      it.push({ focusKey: 'sch', label: Tr('Okul Yaptır'), right: sc ? (sc.wip ? Tr('Yapılıyor') : Tr('Var')) : R.s === 1 ? Tr('Sırada') : fmtMoney(pr), disabled: !!sc || R.s === 1 || R.c < pr, why: !sc && R.s !== 1 && R.c < pr ? Tr('Kasada yeterli para yok.') : '', fn: () => { if (R.c < pr || R.s === 1 || sc) return; R.c = bizR2(R.c - pr); R.s = 1; R.so = 0; R._st = 0; R.a = Math.min(100, R.a + 6); Audio_.ui('cash'); } });
      it.push({ focusKey: 'fill', label: Tr('Kasaya Para Koy'), right: fmtMoney(MAYOR.FILL), disabled: P.money < MAYOR.FILL, fn: () => { if (!this.spend(MAYOR.FILL)) return; R.c = bizR2(R.c + MAYOR.FILL); R.a = Math.min(100, R.a + 1); Audio_.ui('cash'); } });
      if (R.w > 0) it.push({ focusKey: 'pay', label: Tr('Maaşını Al'), right: fmtMoney(R.w), fn: () => { this.earn(R.w, Tr('Başkanlık maaşı')); R.w = 0; } });
      if (R.c >= 5) it.push({ focusKey: 'rob', label: Tr('Kasayı Cebine At'), right: fmtMoney(R.c), cls: 'danger', fn: () => UI.confirm(Tr('Kasayı Cebine At'), Tr('Kasaba parasını kimin aldığını anlar.'), () => { const v = R.c; R.c = 0; R.a = Math.max(0, R.a - 35); this.earn(v, Tr('Belediye kasası')); this.addHonor(-12); this.rumAdd('rob', { t, who: 1, x: P.x, y: P.y }); m0.render(); }) });
      it.push({ focusKey: 'out', label: Tr('İstifa Et'), fn: () => UI.confirm(Tr('İstifa Et'), Tr('Dört gün sonra yeni seçim yapılır.'), () => { this.mayOut(t, R, Tr`🗳 ${t.n} başkanlığından istifa ettin.`); m0.render(); }) }); if (last) it.push(last); return it;
    } });
  },
  /* Günlük → Kasabalar */
  mayJournal() {
    const L = this.world.towns.filter(t => this.mayEl(t) && (this.visited.has(t.id) || this.mayMe(t))).map(t => { const R = this.mayRec(t), d = R.n - this.day; return `<tr><td>${t.n}</td><td>${escapeHtml(this.mayName(t))}</td><td>${d > 0 ? Tr`${d} gün` : Tr('Bugün')}</td></tr>`; });
    return L.length ? `<h3 class="jr-sub">${Tr('Belediyeler')}</h3><table class="jr-biz"><tr><th>${Tr`Kasaba`}</th><th>${Tr('Başkan')}</th><th>${Tr('Seçime')}</th></tr>${L.join('')}</table>` : '';
  },
};
