'use strict';
/* ==========================================================
   FRONTIER'S END — sokakta panayır (G nesnesine eklenir)
   Panayır haberi çıkan kasabada (firm.fair, js/bizfirm.js) iki gün
   boyunca boş bir alana tezgâhlar kurulur, bando çalar, sakinler
   işlerinden sonra oraya gelir. Bilek güreşi ve dart turnuvası
   vardır; kasabanın çıkışında at yarışı koşulur: yol boyunca bayrağa
   kadar gidilir, bayrağın çevresinden dönülüp çizgiye gelinir.
   Sahne kaydedilmez: panayır sürdükçe yeniden kurulur; katıldığın
   yarış ve turnuvalar firm.fair içinde kalır.
   ========================================================== */
const FAIR = {
  H: [9, 20.5], NEAR: 1150, W: 17, D: 12,
  RACES: [11, 14, 17], FEE: 1, PRIZE: [12, 5, 2], CUP: 6, MAX: 3,
  LEN: 2300, MIN: 1200,                 // bayrağa kadar yol (px)
  RIDE: [141, 149, 157, 165],           // yarışçıların hızı (oyuncunun atı dörtnalda 165 × cinsin hızı)
  SLOT: [[-12, -21], [-12, 21], [-46, -11], [-46, 11]],
};
const FAIR_ST = [['fairPie', 'Turtacı'], ['fairDeli', 'Kavanozcu'], ['fairToy', 'Şekerci'], ['fairCup', 'Kahveci']];

const FairSystems = {
  /* ---------------- yer ---------------- */
  fairNow(t) { const F = this.firm && this.firm.fair; return F && F.until > this.bday && (!t || F.t === t.id) ? F : null; },
  fairHour(h = this.hour) { return h >= FAIR.H[0] && h < FAIR.H[1]; },
  fairOn(t) { return !!this.fairNow(t) && this.fairHour(); },
  /* merkeze en yakın boş alan: yolun, binanın ve bahçenin dışında, önünde bina olmayan 17 × 12 karo */
  fairSite(t) {
    const F = this.fairNow(t); if (!F) return null; if (t._fair && t._fair.u === F.until) return t._fair;
    const W = this.world, w = FAIR.W, h = FAIR.D, x0 = t.x - 14, y0 = t.y - 14, X = t.w + 28, Y = t.h + 28, N = X + 1, S = new Int32Array(N * (Y + 1)), cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    const lots = new Set(); for (const l of W.lots) if (Math.abs(l.x - t.x) < 200 && Math.abs(l.y - t.y) < 200) for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) lots.add((l.y + j) * WW + l.x + i);
    const ok = new Set([T.DRY, T.GRASS, T.TOWN, T.DESERT, T.SNOW, T.REDROCK, T.SAND, T.PAVE, T.COBBLE, T.SWAMP, T.FOREST]);
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const tx = x0 + x, ty = y0 + y, px = tx * TS + 8, py = ty * TS + 8, b = lots.has(ty * WW + tx) || !ok.has(W.t(tx, ty)) || W.blocked(px, py, 7) || W.buildingAtPx(px, py) ? 1 : 0; S[(y + 1) * N + x + 1] = b + S[y * N + x + 1] + S[(y + 1) * N + x] - S[y * N + x]; }
    // güneyinde bina varsa kamerayı kapatır; araba yolunun üstüne kurulmaz
    const near = W.roads.flatMap(r => r.pts.filter(p => W.townAt(p[0], p[1], 30) === t)), south = (x, y) => { for (let j = 1; j < 6; j += 2) for (let i = 1; i < w; i += 5) if (W.buildingAtPx((x + i) * TS, (y + h + j) * TS)) return 1; return 0; }, road = (x, y) => near.some(p => p[0] > (x - 1) * TS && p[0] < (x + w + 1) * TS && p[1] > (y - 1) * TS && p[1] < (y + h + 1) * TS);
    let best = null;
    for (let y = 0; y + h <= Y; y++) for (let x = 0; x + w <= X; x++) {
      if (S[(y + h) * N + x + w] - S[y * N + x + w] - S[(y + h) * N + x] + S[y * N + x]) continue;
      const d0 = Math.hypot(x0 + x + w / 2 - cx, y0 + y + h / 2 - cy); if (best && d0 >= best.d) continue;
      const z = (i, j) => W.groundZ((x0 + x + i) * TS, (y0 + y + j) * TS), a = [z(0, 0), z(w, 0), z(0, h), z(w, h), z(w / 2, h / 2)], d = d0 + (Math.max(...a) - Math.min(...a)) * 1.5; if (best && d >= best.d) continue; const e = d + south(x0 + x, y0 + y) * 14 + (road(x0 + x, y0 + y) ? 26 : 0); if (!best || e < best.d) best = { d: e, x: x0 + x, y: y0 + y };
    }
    return t._fair = best ? { u: F.until, x: (best.x + w / 2) * TS, y: best.y * TS } : { u: F.until, none: 1 };
  },
  /* yarış yolu: kasabadan çıkan yollardan uzunu; demiryoluna, suya ya da başka kasabaya gelmeden biter */
  fairRoute(t) {
    const F = this.fairNow(t); if (!F) return null; if (t._race && t._race.u === F.until) return t._race.no ? null : t._race;
    const W = this.world, site = this.fairSite(t); let best = null;
    for (const R of W.roads) for (const rev of [0, 1]) {
      const P = rev ? R.pts.slice().reverse() : R.pts, a = P[0]; if (!W.townAt(a[0], a[1], 24) || W.townAt(a[0], a[1], 24) !== t) continue;
      let i = 0; while (i < P.length - 1 && W.townAt(P[i][0], P[i][1], 2)) i++; i += 3; if (i > P.length - 20) continue;
      const pts = [P[i].slice(0, 2)], c = [0]; let L = 0;
      for (let k = i + 1; k < P.length && L < FAIR.LEN; k++) { const [x, y] = P[k], q = pts[pts.length - 1], d = dist(x, y, q[0], q[1]); if (d < 10) continue; const n = W.townAt(x, y, 20); if ((n && n !== t) || W.railNear(x, y, 60) || W.isWaterPx(x, y) || W.blocked(x, y, 9)) break; L += d; pts.push([x, y]); c.push(L); }
      if (L < FAIR.MIN) continue; const s = L - (site && !site.none ? dist(pts[0][0], pts[0][1], site.x, site.y) * 0.7 : 0); if (!best || s > best.s) best = { s, pts, c, L };
    }
    return (t._race = best ? Object.assign(best, { u: F.until }) : { u: F.until, no: 1 }).no ? null : t._race;
  },
  /* yol üstünde s uzaklıktaki nokta ve yön */
  raceAt(R, s) {
    const c = R.c; s = clamp(s, 0, R.L); let i = R._i || 1; if (i >= c.length || c[i - 1] > s) i = 1; while (i < c.length - 1 && c[i] < s) i++; R._i = i;
    const a = R.pts[i - 1], b = R.pts[i], k = (s - c[i - 1]) / Math.max(1, c[i] - c[i - 1]); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
  },
  raceSlot(R, x, y) { const a = this.raceAt(R, 0), p = this.raceAt(R, 40), g = Math.atan2(p[1] - a[1], p[0] - a[0]), c = Math.cos(g), s = Math.sin(g); return [a[0] + c * x - s * y, a[1] + s * x + c * y, g]; },

  /* ---------------- sakinler ---------------- */
  fairFolk(t) {
    const F = this.fairNow(t), S = this.fairSite(t), blk = this.hour < 12.5 ? 0 : this.hour < 16 ? 1 : 2, turn = Math.floor(this.hour * 0.8), key = F.until + ':' + this.day + ':' + blk + ':' + turn, C = this._fairF; if (C && C.key === key && C.t === t.id) return C.by;
    const by = new Map(); this._fairF = { key, t: t.id, by }; if (!S || S.none) return by;
    const h = this.hour, L = this.residents(t).filter(r => !r.dead && !r.temp && r.occ !== 'baby' && r.occ !== 'keeper' && r.occ !== 'employee' && !r.record?.to && (!OCCS[r.occ].kid || h > 12.5) && hash2(this.kinSeed(r), this.day * 7 + blk, 11) < [0.42, 0.55, 0.78][blk]);
    const Q = this.fairSpots(S), ang = (x, y, a, b) => Math.atan2(b - y, a - x); L.sort((a, b) => hash2(this.kinSeed(a), blk, 3) - hash2(this.kinSeed(b), blk, 3));
    // akşamüstü bandonun önünde iki çift
    if (h > 16) { const F_ = L.filter(r => r.sex === 'f' && !OCCS[r.occ].kid), M = L.filter(r => r.sex !== 'f' && !OCCS[r.occ].kid); [[-22, 140], [24, 146]].forEach(([dx, dy], i) => { const a = F_[i], b = M[i]; if (!a || !b) return; const c = [S.x + dx, S.y + dy]; [a, b].forEach((r, k) => by.set(r.id, { act: 'cer', k: 'pd' + i, x: c[0] + (k ? -5 : 5), y: c[1], dc: c, dp: k * Math.PI, pt: [a, b][1 - k].id, fair: 1 })); }); }
    let n = 0; for (const r of L) { if (by.has(r.id)) continue; if (n >= Q.length) break; const i = (n++ + turn * 5) % Q.length, q = Q[i]; by.set(r.id, { act: 'cer', k: 'p' + i, x: q[0], y: q[1], ang: ang(q[0], q[1], q[2], q[3]), fair: 1 }); }
    return by;
  },
  fairSpots(S) {
    const L = [], X = [-102, -34, 34, 102];
    for (const k of [0, 1, 2]) for (const x of X) L.push([[S.x + x - 10, S.y + 54], [S.x + x + 11, S.y + 55], [S.x + x + 1, S.y + 70]][k].concat([S.x + x, S.y + 24]));
    for (const [dx, dy] of [[-27, 6], [26, -10], [-17, 27], [18, 28]]) L.push([S.x - 84 + dx, S.y + 116 + dy, S.x - 84, S.y + 116]);
    for (const [dx, dy] of [[-28, 20], [28, 26], [-24, 46]]) L.push([S.x + 88 + dx, S.y + 98 + dy, S.x + 88, S.y + 98]);
    for (const [dx, dy] of [[-48, 112], [48, 120], [0, 168]]) L.push([S.x + dx, S.y + dy, S.x, S.y + 100]);
    return L;
  },
  fairPlan(r) { if (!r.t || !this.fairOn(r.t)) return null; return this.fairFolk(r.t).get(r.id) || null; },

  /* ---------------- sahne: saniyede bir (lifeTick) ---------------- */
  fairTick() {
    const F = this.fairNow(), P = this.player, t = F && this.world.towns.find(q => q.id === F.t), site = t && this.fairSite(t); let S = this._fairS;
    const R = t && this.fairRoute(t), near = !!site && !site.none && (dist2(P.x, P.y, site.x, site.y + 80) < FAIR.NEAR ** 2 || (R && dist2(P.x, P.y, R.pts[0][0], R.pts[0][1]) < FAIR.NEAR ** 2) || !!this._race);
    if (S && (S.f !== F || !near)) { if (!near || (S.late = (S.late || 0) + 1) > 45 || !S.props.some(p => this.onScreen(p.x, p.y, 30))) this.fairClean(); S = this._fairS; if (S && S.f !== F) { this.fairFolkOff(S); return; } }
    if (!near) return;
    if (!S) { if (this.t > 5 && (this._fairW = (this._fairW || 0) + 1) < 60 && this.onScreen(site.x, site.y + 80, 120)) return; this._fairW = 0; S = this.fairBuild(F, t, site, R); }
    const on = this.fairHour(), dusk = on && this.hour > 18; for (const p of S.props) if (p.type === 'stall') p.glow = dusk;
    if (on && !S.open) this.fairOpen(S); else if (!on && S.open) this.fairFolkOff(S);
    if (on && !F.seen && this.curTown === t.id) { F.seen = 1; UI.toast(Tr('Panayır'), Tr('Tezgâhlar kuruldu, bando çalıyor.'), 'biz'); }
    if (S.route) this.fairRiders(S, on);
  },
  fairBuild(F, t, s, R) {
    const S = this._fairS = { e: { k: 'fair' }, f: F, t, site: s, route: R, props: [], ppl: [], rid: [], hits: [], gone: new Set() }, add = (type, x, y, n, hw, hd) => { const p = this.cerProp(S, type, s.x + x, s.y + y, n); if (hw) { p.hit = [hw, hd]; S.hits.push(p); } return p; };
    [-102, -34, 34, 102].forEach((x, i) => add('stall', x, 24, i, 17, 11));
    for (const x of [-136, 0]) add('flags', x, 6, 136); add('poster', -132, 74, 0, 3, 3); add('table', -84, 116, 0, 10, 7); add('dartstand', 88, 84, 0, 9, 3);
    if (R) { const a = this.raceSlot(R, 0, 0), b = this.raceAt(R, R.L); this.cerProp(S, 'gate', a[0], a[1], 1, a[2] + Math.PI / 2); S.pole = this.cerProp(S, 'pole', b[0], b[1], 0); }
    return S;
  },
  fairOpen(S) {
    const s = S.site, t = S.t, B = t.buildings.filter(b => b.door && !b.shut).sort((a, b) => dist2(a.door.x, a.door.y, s.x, s.y + 60) - dist2(b.door.x, b.door.y, s.x, s.y + 60)).slice(0, 4), gate = (k) => { const b = B[k % B.length], [dx, dy] = Facade.vector(b.facing, 0, 14); return [b.door.x + dx, b.door.y + dy]; }; let w = 0;
    S.open = true; const until = FAIR.H[1], R = new RNG(this.personalSeed('panayir:' + t.id + S.f.until)), who = (x, y, k, sex, ang = Math.PI / 2, o = {}) => { const out = B.length ? gate(w++) : null, far = out && this.t > 5 && this.onScreen(x, y, 30), n = this.cerNpc(S, far ? out[0] : x, far ? out[1] : y, Object.assign({ look: Object.assign(randomLook(sex, R), o.look || {}) }, o.o || {}), Object.assign({ k, x, y, ang, until, out }, o.cer || {})); n.ang = ang; n.town = t.id; return n; };
    [-102, -34, 34, 102].forEach((x, i) => who(s.x + x, s.y + 25, 'tezgah', i === 1 ? 'm' : 'f', Math.PI / 2, { cer: { st: i } }));
    who(s.x - 84, s.y + 104, 'bilek', 'm', Math.PI / 2, { look: { hat: 'none', beard: 2, coat: '#7a5638' } }); who(s.x + 62, s.y + 92, 'dart', 'm');
    if (S.route) { let h = null; for (const [dx, dy] of [[14, -34], [14, 34], [26, -28], [26, 28], [-26, -34], [-26, 34], [8, -26]]) { h = this.raceSlot(S.route, dx, dy); if (!this.world.blocked(h[0], h[1], 6)) break; } who(h[0], h[1], 'hakem', 'm', h[2] + Math.PI / 2, { look: { hat: 'top', hatCol: '#1c1a1a', coat: '#2a2624', coatLen: 0.9 } }); }
  },
  fairFolkOff(S) { S.open = false; for (const n of S.ppl) if (!n.dead && n.cer) n.cer.until = -1; if (!this._race) for (const n of S.rid) if (!n.dead) { this.raceGo(n, S.route); if (!this.onScreen(n.x, n.y, 40)) n.remove = true; } if (!this._race) S.rid = []; },
  fairClean() { const S = this._fairS; if (!S) return; if (this._race) this.raceEnd(); this.fairFolkOff(S); for (const p of S.props) p.remove = true; for (const n of [...S.ppl, ...S.rid]) if (!n.dead && !this.onScreen(n.x, n.y, 40)) n.remove = true; this._fairS = null; },
  /* çalan bando (js/bizfirm.js) */
  fairBand() { const S = this._fairS; return S && S.open ? { id: 'fair' + S.f.until, town: S.t.id, b: S.t.buildings[0], at: [S.site.x, S.site.y + 96], party: 1 } : null; },
  /* tezgâh, masa ve tahta katıdır: gövde giremez, yaya rotası etrafından geçer */
  propBlock(x, y, r, self) { const m = this._mayS && this.mayBlock(x, y, r, self); if (m) return m; const S = this._fairS; if (!S || (self && self.cer && self.cer.k === 'tezgah')) return null; if (Math.abs(x - S.site.x) > 190 || y < S.site.y - 40 || y > S.site.y + 220) return null; for (const p of S.hits) if (Math.abs(x - p.x) < p.hit[0] + r && Math.abs(y - p.y) < p.hit[1] + r) return p; return null; },
  propAvoid(AV, x, y, gx, gy) {
    if (this._mayS) { const b = this._mayS.box; AV = (AV || []).concat([{ x: b.x - 6, y: b.y, r: 7 }, { x: b.x + 6, y: b.y, r: 7 }]); } const S = this._fairS; if (!S) return AV; const s = S.site, a = 260; if (Math.max(x, gx) < s.x - a || Math.min(x, gx) > s.x + a || Math.max(y, gy) < s.y - 60 || Math.min(y, gy) > s.y + 260) return AV;
    if (!S.av) { S.av = []; for (const p of S.hits) for (let k = p.hit[0] > 12 ? -1 : 0; k <= (p.hit[0] > 12 ? 1 : 0); k++) S.av.push({ x: p.x + k * 10, y: p.y, r: p.hit[1] + 1 }); } return AV ? AV.concat(S.av) : S.av;
  },

  /* ---------------- at yarışı ---------------- */
  fairRiders(S, on) {
    const R = S.route, P = this.player, a = R.pts[0]; for (const n of S.rid) if (n.dead || n.remove || !n.mounted) S.gone.add(n.race0); S.rid = S.rid.filter(n => !n.remove && !n.dead && n.race);
    if (on && !this._race && S.rid.length < 4 && this.hour < 19.8 && dist2(P.x, P.y, a[0], a[1]) < 1000 ** 2) {
      const used = new Set(S.rid.map(n => n.race.k)); for (let k = 0; k < 4; k++) {
        if (used.has(k) || S.gone.has(k)) continue; const [x, y, g] = this.raceSlot(R, ...FAIR.SLOT[k]); if (this.world.blocked(x, y, 5) || (S.rode && this.onScreen(x, y, 20))) continue;
        const q = new RNG(this.personalSeed('binici:' + S.t.id + S.f.until + k)), n = new NPC(x, y, 'town', { mounted: 1, look: Object.assign(randomLook('m', q), { hat: 'cowboy', coat: TP_COL[k][0] }), money: rnd(0.5, 2) }); n.name = q.pick(NAMES.m) + ' ' + q.pick(NAMES.last); n.race0 = k; n.ang = n.hAng = g; n.town = S.t.id; n.keepTown = true; n.smk = false;
        n.mounted = Object.assign({}, n.mounted, { col: q.pick(HORSE_BREEDS[['nag', 'morgan', 'mustang', 'standardbred'][k]]?.cols || HORSE_BREEDS.mustang.cols), blanket: TP_COL[k][0] }); n.race = { k, s: 0, v: 0, arc: 0, vm: FAIR.RIDE[k] + q.range(-3, 3) }; this.addEnt(n); S.rid.push(n);
      } S.rode = 1;
    }
    // saatli yarış: oyuncu yazılmadıysa kendi aralarında koşarlar
    const h = Math.floor(this.hour); if (on && !this._race && FAIR.RACES.includes(h) && S.auto !== this.day * 24 + h && this.hour - h < 0.4 && this.raceReady(S) > 1 && dist2(P.x, P.y, a[0], a[1]) < 700 ** 2) { S.auto = this.day * 24 + h; this.raceCall(S, Tr('Yarış başlıyor! Yolu boşaltın!')); this._race = { S, R, st: 'count', t: 4.6, me: null, ord: [] }; }
  },
  /* çizgide hazır duran biniciler */
  raceAtLine(S, n) { const [x, y] = this.raceSlot(S.route, ...FAIR.SLOT[n.race.k]); return dist2(n.x, n.y, x, y) < 90 * 90; },
  raceReady(S) { return S.rid.filter(n => n.race && !n.dead && !n.remove && this.raceAtLine(S, n)).length; },
  raceCall(S, line) { const n = S.ppl.find(n => n.cer && n.cer.k === 'hakem' && !n.dead && !n.remove); if (n) { Bubbles.add(n, line, 3); this.setAnim(n, 'point'); } },
  raceJoin(e) {
    const S = this._fairS, F = S.f, P = this.player, on = P.riding && P.riding.kind === 'horse', h = on ? P.riding : this.horse; if (!h || h.dead) return e.say(Tr('Atın nerede? Yarışı yaya koşturmuyoruz.'), 3);
    if (this._race) return e.say(Tr('Koşu sürüyor. Bitsin, seni de yazarım.'), 3); if ((F.rc || 0) >= FAIR.MAX) return e.say(Tr('Bu panayırlık yeter. Atın da öyle diyor.'), 3); if (this.raceReady(S) < 2) return e.say(Tr('Biniciler daha gelmedi. Biraz bekle.'), 3);
    if (!this.spend(FAIR.FEE)) return; F.rc = (F.rc || 0) + 1; const s = this.raceSlot(S.route, -12, 0); this._race = { S, R: S.route, st: 'line', t: 90, me: { p: 0, back: false, tot: 0, off: 0 }, ord: [], s };
    e.say(on ? Tr('Çizgide yerini al. Bayrağın çevresinden dönüp buraya geleceksin.') : Tr('Atına bin, çizgide yerini al. Bayrağın çevresinden dönüp buraya geleceksin.'), 4.6); this.raceMark(s[0], s[1], Tr('Başlangıç çizgisi'));
  },
  raceMark(x, y, n) { const Z = this._race; if (Z.wp === undefined) Z.wp = this.waypoint && !this.waypoint.race ? this.waypoint : null; this.waypoint = { x, y, n, race: 1 }; this.computeGps(); },
  raceSay(big, sub = '') {
    let el = document.getElementById('hud-race'); if (!big && !sub) { if (el) el.classList.add('hidden'); return; }
    if (!el) { el = document.createElement('div'); el.id = 'hud-race'; el.innerHTML = '<b></b><span></span>'; (document.getElementById('hud') || document.body).appendChild(el); }
    el.classList.remove('hidden'); UI.setT(el.firstChild, String(big)); UI.setT(el.lastChild, sub);
  },
  /* her kare (js/game.js) */
  raceTick(dt) {
    const Z = this._race, P = this.player, me = Z.me; if (!Z.S.open && Z.st !== 'run') return this.raceEnd(); Z.t += Z.st === 'run' ? dt : -dt;
    const h = P.riding && P.riding.kind === 'horse' ? P.riding : null;
    if (Z.st === 'line') {
      this.raceSay('', Tr`Çizgide yerini al · ${Math.max(0, Math.ceil(Z.t))}`);
      if (h && dist2(h.x, h.y, Z.s[0], Z.s[1]) < 30 * 30 && h.spd < 14) { Z.st = 'count'; Z.t = 3.9; Z.n = 0; return; }
      if (Z.t <= 0 || P.dead) { this.raceCall(Z.S, Tr('Beklemeyiz. Sensiz başlıyoruz!')); this.raceDrop(); Z.st = 'count'; Z.t = 3.9; }
      return;
    }
    if (Z.st === 'count') {
      const n = Math.ceil(Z.t - 0.9); if (me) this.raceSay(n > 0 ? n : '', ''); if (n !== Z.n && n > 0 && n < 4) { Z.n = n; if (me) Audio_.ui('move'); }
      if (me && (!h || dist2(h.x, h.y, Z.s[0], Z.s[1]) > 46 * 46)) { Z.st = 'line'; Z.t = 40; UI.feed(Tr('Erken çıktın. Yerine dön.'), 'warn'); return; }
      if (Z.t <= 0.9) { Z.st = 'run'; Z.t = 0; for (const n of Z.S.rid) if (n.race && !this.raceAtLine(Z.S, n)) n.race.fin = 2;   // çizgiye yetişemeyen binici koşmaz
        const a = Z.R.pts[0]; Audio_.shot('pistol', clamp(1 - dist(P.x, P.y, a[0], a[1]) / 900, 0, 0.8)); if (me) { const b = Z.R.pts[Z.R.pts.length - 1]; this.raceMark(b[0], b[1], Tr('Dönüş bayrağı')); this.raceSay(Tr('Git!')); } }
      return;
    }
    // koşu
    const L2 = Z.R.L * 2, live = Z.S.rid.filter(n => n.race && !n.dead && !n.remove && !n.hostile && n.state !== 'flee' && n.mounted);
    if (me) {
      if (P.dead) return this.raceEnd(); this.raceMe(Z, P, dt); if (Z.me && (h ? me.off > 420 : 1)) { me.lost = (me.lost || 0) + dt; if (me.lost > 5) { UI.feed(Tr('Yarıştan çekildin.'), 'warn'); this.raceDrop(); } } else me.lost = 0;
      if (Z.me && Z.t > 0.9) { const rank = 1 + Z.ord.length + live.filter(n => !n.race.fin && n.race.s > me.tot).length; me.rank = rank; this.raceSay(Tr`${rank}. sıra`, me.back ? Tr`Bitişe ${fmtDist(Math.max(0, L2 - me.tot))}` : Tr`Bayrağa ${fmtDist(Math.max(0, Z.R.L - me.tot))}`); }
      if (Z.me && me.back && me.tot >= L2 - 14) this.raceWin(Z);
    }
    if (!Z.me && (live.every(n => n.race.fin) || Z.t > 120 || !live.length)) this.raceEnd();
  },
  /* oyuncunun yol üstündeki yeri: yalnız çevresindeki noktalara bakar, kestirmeden gidemez */
  raceMe(Z, P, dt) {
    const R = Z.R, me = Z.me; let bi = me.i || 0, bd = 1e12; const n = R.pts.length; for (let i = Math.max(0, bi - 8), e = Math.min(n - 1, bi + 8); i <= e; i++) { const d = dist2(P.x, P.y, R.pts[i][0], R.pts[i][1]); if (d < bd) { bd = d; me.i = i; } }
    me.off = Math.sqrt(bd); const i = me.i, a = R.pts[Math.max(0, i - 1)], b = R.pts[Math.min(n - 1, i + 1)], l = Math.max(1, dist(a[0], a[1], b[0], b[1])), p = clamp(R.c[i] + ((P.x - R.pts[i][0]) * (b[0] - a[0]) + (P.y - R.pts[i][1]) * (b[1] - a[1])) / l, 0, R.L); me.p = p;
    if (!me.back && p > R.L - 40 && me.off < 90) { me.back = true; const s = R.pts[0]; Audio_.ui('ok'); this.raceMark(s[0], s[1], Tr('Bitiş çizgisi')); } me.tot = me.back ? R.L * 2 - p : p;
  },
  raceWin(Z) {
    const k = Z.ord.length, F = Z.S.f, v = FAIR.PRIZE[k] || 0; Z.ord.push('me'); if (v) this.earn(v, Tr('At yarışı')); if (this.horse) this.horse.addBond(k ? 3 : 8);
    this.raceCall(Z.S, k ? Tr`${k + 1}. oldun! Atına iyi bak.` : Tr('Kazandın! Şapkalar havaya!')); UI.toast(k ? Tr`Yarış: ${k + 1}. sıra` : Tr('Yarışı kazandın'), v ? fmtMoney(v) : Tr('Ödül ilk üçe'), k ? '' : 'biz');
    if (!k) { F.win = 1; this.stat('raceWins', 1); this.addHonor(1); this.rumAdd('race', { t: Z.S.t, x: this.player.x, y: this.player.y }); this.cerJoy({ door: { x: this.player.x, y: this.player.y } }, 260); }
    this.raceDrop();
  },
  raceDrop() { const Z = this._race; if (!Z) return; Z.me = null; this.raceSay(); if (!this.waypoint?.race) return; const w = Z.wp; this.setWaypoint(null); if (w) { this.waypoint = w; this.computeGps(); } },   // eski hedefin geri gelir
  raceEnd() { const Z = this._race; if (!Z) return; this.raceDrop(); for (const n of Z.S.rid) if (n.race) Object.assign(n.race, { fin: 0, s: 0, arc: 0, v: 0, home: 1 }); this._race = null; },
  /* yarışçının hareketi (NPC.update): yol üstünde kendi şeridinde sürer, bayrağın çevresinden döner */
  /* panayır bitti: binici yarış yolundan kasabanın dışına sürer, gözden uzaklaşınca dünyadan çıkar */
  raceGo(e, R) { e.race = null; const p = R && R.pts[Math.min(R.pts.length - 1, 60)], a = e.hAng || 0; e.target = p ? { x: p[0], y: p[1] } : { x: e.x + Math.cos(a) * 600, y: e.y + Math.sin(a) * 600 }; e.state = 'walk'; e.goHome = true; e.t = 12; },
  raceStep(e, dt) {
    const S = this._fairS, q = e.race, Z = this._race; if (!S || !S.route) { this.raceGo(e); return; } const R = S.route, go = (x, y, a, v) => { const d = Math.hypot(x - e.x, y - e.y), m = Math.max(v * 1.35, 26) * dt, k = d > m ? m / d : 1; e.x += (x - e.x) * k; e.y += (y - e.y) * k; e.hAng = turnTo(e.hAng === undefined ? a : e.hAng, a, dt * 4.5); e.ang = e.hAng; e.wspd = v; e.mv = v / 50; e.phase += dt * v * 0.2; };
    if (!Z || Z.st !== 'run' || Z.S !== S || q.fin) {
      const [x, y, g] = this.raceSlot(R, ...FAIR.SLOT[q.k]), d = Math.hypot(x - e.x, y - e.y); q.v = lerp(q.v, 0, 1 - Math.exp(-dt * 1.6));
      if (d > 5) { const a = Math.atan2(y - e.y, x - e.x), v = Math.min(70, 18 + d); e.hAng = turnTo(e.hAng, a, dt * 3); const m = v * Math.max(0.25, Math.cos(angDiff(e.hAng, a))), x0 = e.x, y0 = e.y; e.move(Math.cos(a) * m * dt, Math.sin(a) * m * dt); q.stuck = Math.hypot(e.x - x0, e.y - y0) < m * dt * 0.3 ? (q.stuck || 0) + dt : 0; if (q.stuck > 1.5) { e.x += Math.cos(a) * m * dt; e.y += Math.sin(a) * m * dt; } e.ang = e.hAng; e.mv = m / 50; e.phase += dt * m * 0.2; }
      else { e.hAng = turnTo(e.hAng, g, dt * 2); e.ang = e.hAng; e.mv = 0; if (!e.anim && Math.random() < dt * 0.06) this.setAnim(e, 'tiphat'); } return;
    }
    const lane = 7 + q.k * 7.5, me = Z.me, turn = q.arc > 0 && q.arc < Math.PI, near = Math.abs(q.s - R.L) < 110; let want = q.vm * (1 + 0.045 * Math.sin(q.k * 2.1 + q.s / 260)) * (me ? clamp(1 + (me.tot - q.s) / 9000, 0.95, 1.05) : 1); if (turn) want = 64 + lane; else if (near) want = 105;
    q.v += (want - q.v) * (1 - Math.exp(-dt * (want > q.v ? 1.1 : 2.4))); const v = q.v;
    if (q.s < R.L || turn) {
      if (q.s < R.L) { q.s += v * dt; const [x, y, a] = this.raceAt(R, q.s), w = this.raceSide(x, y, a, lane, e); go(x - Math.sin(a) * w, y + Math.cos(a) * w, a, v); if (q.s >= R.L) { q.s = R.L; q.arc = 0.001; } return; }
      q.arc += v * dt / lane; const [x, y, a] = this.raceAt(R, R.L), c = Math.cos(q.arc) * lane, s = Math.sin(q.arc) * lane; go(x - Math.sin(a) * c + Math.cos(a) * s, y + Math.cos(a) * c + Math.sin(a) * s, a - q.arc, v); return;
    }
    q.s += v * dt; const p = R.L * 2 - q.s, [x, y, a] = this.raceAt(R, p), w = this.raceSide(x, y, a + Math.PI, lane, e); go(x + Math.sin(a) * w, y - Math.cos(a) * w, a + Math.PI, v); if (q.s >= R.L * 2 - 4) { q.fin = 1; Z.ord.push(q.k); }
  },
  /* ağaç, kaya ya da yoldaki araba: şerit yolun ortasına yaklaşır, gerekirse öbür yanına geçer */
  raceSide(x, y, a, w, e) {
    const W = this.world, c = Math.cos(a), s = Math.sin(a), free = (q) => { if (W.blocked(x - s * q, y + c * q, 6)) return false; for (const f of [0, 34, 68]) { const px = x - s * q + c * f, py = y + c * q + s * f; if (this.wagonBlock(px, py, 11, e)) return false; } return true; };
    for (const q of [w, w * 0.55, w * 0.3, 0, -w * 0.5, w + 14 * Math.sign(w), -w, w + 28 * Math.sign(w), -w - 16 * Math.sign(w)]) if (free(q)) return q; return 0;
  },

  /* ---------------- turnuvalar ve tezgâhlar ---------------- */
  fairFoe(S, k, n) { const L = this.residents(S.t).filter(r => !r.dead && r.sex !== 'f' && !OCCS[r.occ].kid && r.occ !== 'baby' && r.occ !== 'elder'), r = L.length ? L[Math.floor(hash2(S.f.until, n * 7 + (k === 'arm' ? 1 : 5), 9) * L.length)] : null; return r ? { name: r.name, sex: r.sex, age: Math.floor(r.age || 35) } : { name: randomName('m'), sex: 'm', age: 35 }; },
  fairCup(e, k) {
    const S = this._fairS, C = S.f[k] || (S.f[k] = { n: 0 }); if (!C.in) { if (!this.spend(FAIR.FEE)) return; C.in = 1; } e.pauseT = 3;
    const cup = { n: C.n, foe: this.fairFoe(S, k, C.n), str: [0.9, 1.1, 1.3][C.n], sd: [24, 18, 13][C.n], done: (win) => {
      if (!win) { C.out = 1; e.say(Tr('Elendin. Yine de iyi dayandın.'), 3); return; } C.n++; if (C.n < 3) { e.say(Tr`Geçtin! Sırada ${this.fairFoe(S, k, C.n).name} var.`, 3.4); return; }
      this.earn(FAIR.CUP, Tr('Turnuva')); this.addHonor(1); e.say(Tr('Turnuvanın galibi! Bir alkış!'), 3.4); this.cerJoy({ door: { x: e.x, y: e.y } }, 220); for (const r of this.residents(S.t)) if (r.ent && dist2(r.ent.x, r.ent.y, e.x, e.y) < 260 * 260) this.resOpinion({ res: r }, 4);
    } };
    if (k === 'arm') UI.openArmWrestle(cup); else UI.openDarts(null, cup);
  },
  /* at üstünden yazılma (js/systems.js) */
  fairRide() { const S = this._fairS, P = this.player; if (!S || !S.open || this._race || !P.riding || P.riding.kind !== 'horse') return null; const e = S.ppl.find(n => n.cer && n.cer.k === 'hakem' && !n.dead && !n.remove && dist2(n.x, n.y, P.x, P.y) < 54 * 54); return e ? { n: Tr`Yarışa Yazıl (${fmtMoney(FAIR.FEE)})`, fn: () => this.raceJoin(e) } : null; },
  /* npcActions: panayırın çalışanları. null: olağan seçenekler */
  fairActs(e) {
    const S = this._fairS, c = e.cer; if (!S || !c || !S.ppl.includes(e) || e.hostile) return null; const hi = { n: Tr('Selamla'), mt: 1, fn: () => { e.pauseT = 2; e.say(sayPick([Tr('Hoş geldin! Gez, bak, ye.'), Tr('Akşama kadar buradayız.')]), 2.6); } };
    if (c.until < 0) return [{ n: Tr('Selamla'), mt: 1, fn: () => e.say(Tr('Topluyoruz artık. Yarın gel.'), 2.4) }];
    if (c.k === 'tezgah') return [{ n: Tr('Tezgâha Bak'), fn: () => UI.openShop(FAIR_ST[c.st][0], SHOPS[FAIR_ST[c.st][0]].n) }, hi];
    if (c.k === 'hakem') return [{ n: Tr`Yarışa Yazıl (${fmtMoney(FAIR.FEE)})`, mt: 1, fav: 1, fn: () => this.raceJoin(e) }, { n: Tr('Ödülü Sor'), mt: 1, fn: () => e.say(Tr`Birinciye ${fmtMoney(FAIR.PRIZE[0])}, ikinciye ${fmtMoney(FAIR.PRIZE[1])}, üçüncüye ${fmtMoney(FAIR.PRIZE[2])}.`, 4) }];
    const k = c.k === 'bilek' ? 'arm' : 'dart', C = S.f[k] || { n: 0 }, name = k === 'arm' ? Tr('Bilek Güreşi') : Tr('Dart');
    if (C.out || C.n >= 3) return [{ n: Tr('Selamla'), mt: 1, fn: () => e.say(C.out ? Tr('Bir dahaki panayıra. Bileğini dinlendir.') : Tr('Kupayı aldın, masayı da mı alacaksın?'), 3) }];
    return [{ n: C.in ? Tr`Sıradaki Rakip (${C.n + 1}/3)` : Tr`${name} Turnuvası (${fmtMoney(FAIR.FEE)})`, fn: () => this.fairCup(e, k) }, hi];
  },
};
