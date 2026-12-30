'use strict';
/* ==========================================================
   FRONTIER'S END — otomobil çağında genişleyen yollar (G nesnesine eklenir)
   Atlı arabaya göre açılmış yollar otomobillere dar gelir. 1912'den sonra:
   - Kasaba sokakları iki yana birer karo açılır (2 → 4, 3 → 5 karo): önce en gelişmiş kasabalar, sonra küçükler; sokağı
     asfaltlanan kasaba hemen. Kaldırım, lambalar ve direkler dışa kayar. Duvara, arsaya, bağlama direğine ve suya
     dayanan kıyı yerinde kalır; altı karo ve üstü geniş caddeye dokunulmaz.
   - Kır yolları 3 karodan 5 karoya çıkar: önce büyük kasabaları bağlayanlar. Köprüde, rayda ve sarp yerde yol eski
     genişliğindedir.
   Görünmeden: yakındaki yol bekler, oyuncu uzaklaşınca açılır (js/devworld.js gibi).
   Kayıt: kasabanınki gelişim kayıtlarının arasında (['w', kasaba, yol, kaldırım, taşınanlar]).
   Kır yollarınınki yazılmaz: yıldan ve haritadan her yüklemede aynı sonuç çıkar.
   ========================================================== */
const ROADW = { FROM: 1912, TIER: [1932, 1926, 1920, 1916, 1912], FULL: 6, FAR: 640 };
const ROADW_NAT = new Set([T.GRASS, T.DRY, T.DESERT, T.SAND, T.SNOW, T.ROCK, T.REDROCK, T.FOREST, T.SWAMP, T.MUD]);

const RoadWideSystems = {
  /* ---------------- kasaba sokakları ---------------- */
  roadWided(t) { return !!(this.dev && this.dev.ops.some(o => o[0] === 'w' && o[1] === t.id)); },
  /* Sokağı bu yıl genişlemiş olmalı mı (s: kasabanın durumu). Oyuncunun kurduğu kasabada sokağı oyuncu açar */
  roadWideWant(t, y, s) { return !t.fd && !!s && !s.ghost && (this.devStreetLv(t) >= 3 || y >= ROADW.TIER[clamp(s.tier, 0, 4)]); },
  /* karo dizisi ↔ [önceki dizinin sonundan uzaklık, uzunluk, ...] (kayıtta az yer tutar) */
  roadRuns(L) { const o = []; let e = 0; for (const i of [...L].sort((a, b) => a - b)) { if (o.length && e === i) o[o.length - 1]++; else o.push(i - e, 1); e = i + 1; } return o; },
  roadTiles(R) { const o = []; let e = 0; for (let k = 0; k < R.length; k += 2) { e += R[k]; for (let j = 0; j < R[k + 1]; j++) o.push(e++); } return o; },
  roadWideTown(t) {
    const W = this.world, K = t._dv; if (!K || !K.st.length) return false;
    const S = new Set(K.st), x0 = Math.max(1, t.x - 2), y0 = Math.max(1, t.y - 2), x1 = Math.min(WW - 2, t.x + t.w + 2), y1 = Math.min(WH - 2, t.y + t.h + 2);
    const lot = (x, y) => (t.lots || []).some(L => x >= L.x - 1 && x <= L.x + L.w && y >= L.y - 1 && y <= L.y + L.h + 1);
    const lamp = (o) => o === O.LAMP || o === O.ELAMP || o === O.UPOLE, ground = (i) => ROADW_NAT.has(W.tile[i]) || W.tile[i] === T.TOWN || W.tile[i] === T.PAVE;
    const run = (i, d) => { let n = 1; for (let j = i + d; S.has(j) && n < 12; j += d) n++; for (let j = i - d; S.has(j) && n < 12; j -= d) n++; return n; };
    const add = new Map(), tos = new Set(), D4 = [1, -1, WW, -WW], D8 = [1, -1, WW, -WW, WW + 1, WW - 1, 1 - WW, -1 - WW];
    for (const s of K.st) {
      if (Math.min(run(s, 1), run(s, WW), run(s, WW + 1) * 1.4, run(s, WW - 1) * 1.4) >= ROADW.FULL) continue;   // zaten geniş cadde
      for (const d of D4) {
        const i = s + d, x = i % WW, y = (i / WW) | 0, o = W.obj[i]; if (S.has(i) || add.has(i) || x < x0 || y < y0 || x > x1 || y > y1) continue;
        if (W.flags[i] & 10 || !ground(i) || lot(x, y) || (o && !devVeg(o) && !lamp(o)) || (!o && W.solid[i])) continue;
        if (D8.some(q => W.flags[i + q] & 8 && !S.has(i + q))) continue;   // duvarın dibinde kaldırım kalır
        let to = 0; if (lamp(o)) { const j = i + d; if (S.has(j) || W.obj[j] && !devVeg(W.obj[j]) || W.flags[j] & 10 || !ground(j) || lot(j % WW, (j / WW) | 0) || tos.has(j)) continue; to = j; tos.add(j); }
        add.set(i, to);
      }
    }
    // tek başına kalan çıkıntılar alınmaz; taşınan lambanın yeni yeri de yola düşmez
    for (let ch = true; ch;) { ch = false; for (const [i, to] of add) if (!D4.some(d => add.has(i + d)) || (to && (add.has(to) || D4.filter(d => S.has(to + d)).length))) { add.delete(i); ch = true; } }
    if (add.size < 6) return false;
    const walk = new Set(), mv = []; for (const [i, to] of add) { if (to) mv.push([i, to]); for (const d of D4) { const j = i + d; if (!S.has(j) && !add.has(j) && !(W.flags[j] & 10) && ground(j) && !lot(j % WW, (j / WW) | 0)) walk.add(j); } }
    const op = ['w', t.id, this.roadRuns(add.keys()), this.roadRuns(walk), mv]; this.dev.ops.push(op); this.roadWideApply(op); return true;
  },
  roadWideApply(op) {
    const W = this.world, t = W.towns.find(q => q.id === op[1]), K = t && t._dv; if (!K) return;
    const N = this.roadTiles(op[2]), isN = new Set(N), lv = Math.max(this.devStreetLv(t), t.modern ? 2 : 0);
    for (const [i, j] of op[4]) {
      const o = W.obj[i], L = W.lights.find(l => l.type === 'lamp' && l.x === (i % WW) * TS + 8 && l.y === ((i / WW) | 0) * TS + 2);
      W.obj[j] = o; W.obj[i] = 0; W.flags[j] |= 1 | 4; if (L) { L.x = (j % WW) * TS + 8; L.y = ((j / WW) | 0) * TS + 2; }
    }
    for (const i of N) { if (W.flags[i] & 8) continue; if (devVeg(W.obj[i])) W.obj[i] = 0; W.tile[i] = DEV_STREET[lv]; W.flags[i] |= 1 | 4; }
    const w = new Set(K.sw); for (const i of N) w.delete(i); for (const i of this.roadTiles(op[3])) { w.add(i); W.flags[i] |= 4; if (devVeg(W.obj[i])) W.obj[i] = 0; if (lv >= 2 && !(W.flags[i] & 8)) W.tile[i] = T.PAVE; }
    K.st = Int32Array.from([...K.st, ...N]); K.so = Uint8Array.from([...K.so, ...N.map(() => (t.modern ? T.COBBLE : T.ROAD))]); K.sw = Int32Array.from([...w].sort((a, b) => a - b));
    t._wide = true; t._lamps = null; W._lN = -1; if (this.dev.elec && this.dev.elec[t.id]) this.devWires(t);
  },
  /* Genişlemesi gereken kasabalar; görünen kasaba bekler. En çok n kasaba, force: hepsi */
  roadTownsSync(force, n = 1) {
    if (!this.dev || !this.dev.towns || this.dev.y < ROADW.FROM) return;
    for (const t of this.world.towns) {
      if (n <= 0) return; if (t._wide || t._wideNo === this.dev.y || !this.roadWideWant(t, this.dev.y, this.dev.towns[t.id]) || (!force && this.devSeen(t))) continue;
      if (this.roadWided(t)) { t._wide = true; continue; }
      if (this.roadWideTown(t)) { this.devRefresh(t); n--; } else t._wideNo = this.dev.y;
    }
  },

  /* ---------------- kır yolları ---------------- */
  /* Kır yolunun genişlediği yıl: büyük kasabaları bağlayan önce */
  roadYear(k) { const W = this.world, r = W.roads[k], w = (id) => { const t = W.towns.find(q => q.id === id); return !t ? 2 : t.sz === 'l' ? 0 : t.sz === 'm' ? 1 : 2; }; return ROADW.FROM + 1 + 3 * (w(r.a) + w(r.b)) + Math.floor(hash2(this.seed, k, 61) * 3); },
  /* Yolların iki kıyısındaki uygun karolar, yol yol (haritadan; kasabaların çevresi, köprü başları, ray ve sarp yer hariç) */
  roadSides() {
    const W = this.world; if (W._rside) return W._rside; const out = W._rside = (W.roads || []).map(() => []), own = new Map();
    W.roads.forEach((r, k) => { for (const p of r.pts || r) { const x = p[0] >> 4, y = p[1] >> 4; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const n = (y + j) * WW + x + i; if (W.tile[n] === T.ROAD && !own.has(n)) own.set(n, k); } } });
    const rail = RoadBed.rails(W), town = W.towns.map(t => [t.x - 5, t.y - 5, t.x + t.w + 5, t.y + t.h + 5]), seen = new Set();
    for (const [n, k] of own) if (!(W.flags[n] & 4)) for (const d of [1, -1, WW, -WW]) {
      const i = n + d; if (seen.has(i) || W.tile[i] === T.ROAD) continue; seen.add(i); const x = i % WW, y = (i / WW) | 0, o = W.obj[i];
      if (x < 4 || y < 4 || x > WW - 5 || y > WH - 5 || !ROADW_NAT.has(W.tile[i]) || W.flags[i] & 14 || (o && !devVeg(o)) || (!o && W.solid[i])) continue;
      if (town.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) || rail(x * TS + 8, y * TS + 8) < 30) continue;
      let ok = true; for (let q = -3; q <= 3 && ok; q++) for (let p = -3; p <= 3 && ok; p++) { const u = W.tile[(y + q) * WW + x + p]; if (u === T.BRIDGE || (Math.abs(p) < 2 && Math.abs(q) < 2 && (isWaterT(u) || isCliffT(u) || W.flags[(y + q) * WW + x + p] & 8))) ok = false; }
      if (ok) out[k].push(i);
    }
    return out;
  },
  /* Yılı gelen yolların kıyıları sıraya girer, sıradakiler açılır. force: hepsi, yoksa yalnız uzaktakiler; draw: kurulmuş çizim parçaları yenilenir */
  roadSync(force, draw = !force) {
    const W = this.world, y = this.dev ? this.dev.y : this.year; if (!W || !W.roads || y < ROADW.FROM + 1) return 0;
    const R = W._rw || (W._rw = { done: new Set(), todo: [] });
    if (R.y !== y) { R.y = y; for (let k = 0; k < W.roads.length; k++) if (!R.done.has(k) && this.roadYear(k) <= y) { R.done.add(k); R.todo.push(...this.roadSides()[k]); } }
    if (!R.todo.length) return 0;
    const P = this.player, f2 = ROADW.FAR * ROADW.FAR, keep = [], L = []; for (const i of R.todo) { if (!force && P && (L.length >= 500 || dist2((i % WW) * TS, ((i / WW) | 0) * TS, P.x, P.y) < f2)) keep.push(i); else L.push(i); }
    R.todo = keep; const ch = new Set();
    for (const i of L) {
      if (W.flags[i] & 8 || !ROADW_NAT.has(W.tile[i]) && W.tile[i] !== T.TOWN || (W.obj[i] && !devVeg(W.obj[i]))) continue;   // araya bir yapı girdi
      W.obj[i] = 0; W.tile[i] = T.ROAD; W.flags[i] |= 1; W.solid[i] = W.baseSolid(i); ch.add(((i / WW) >> 3) * 4096 + ((i % WW) >> 3));   // 8x8 karoluk hücre
    }
    if (L.length) { W.pathVer++; W._groundVersion = (W._groundVersion || 0) + 1; if (W._heights) if (!draw) W._heights.clear(); else for (const c of ch) { const bx = (c % 4096) >> 3, by = (c >> 12) >> 3; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) W._heights.delete((by + j) * Math.ceil(WW / 64) + bx + i); } }
    if (draw) for (const c of ch) W.invalidateChunkAt((c % 4096) * 128 + 64, (c >> 12) * 128 + 64, true);
    return L.length;
  },
  /* Ekran kararmışken ve yüklemede: bekleyen bütün yollar. Yüklemede kır yolları bütün yapılardan sonra açılır (js/game.js): kale ve
     hapishanenin patikası en yakın yola göre çizilir */
  roadForce() { this.roadTownsSync(true, 99); if (this.state === 'play') this.roadSync(true, true); },
  /* Aracın yolun ortasından sağa payı: genişlemiş yolda gidiş ve geliş arası açılır (js/townlife.js Wagon) */
  roadLane(w, base, x, y, a, dt) {
    if (!this.dev || this.dev.y < ROADW.FROM) return base;
    if ((w.rwT = (w.rwT || 0) - dt) <= 0) { w.rwT = 0.4; const W = this.world, c = Math.cos(a), s = Math.sin(a), on = (k) => { const q = W.tileAtPx(x - s * k, y + c * k); return q === T.ROAD || isStoneT(q) && q !== T.PAVE; }; w.rwTo = on(34) && on(-26) ? 7 : on(26) && on(-18) ? 4 : 0; }
    w.rwK = (w.rwK || 0) + clamp((w.rwTo || 0) - (w.rwK || 0), -5 * dt, 5 * dt); return base + w.rwK;
  },
  /* Oyun sırasında yarım saniyede bir (js/devworld.js devTick) */
  roadTick() { this.roadTownsSync(false, 1); this.roadSync(false); },
};
