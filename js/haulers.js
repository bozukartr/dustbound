'use strict';
/* ==========================================================
   FRONTIER'S END — nakliyeciler (G nesnesine eklenir)
   - Ahırdan ya da posta ofisinden nakliyeci tutulur: peşin
     ücret + günlük maaş (önce bankadan, sonra cüzdandan).
   - Nakliyeci kendi yük arabasıyla mal kaynağı "Nakliyecilerim" olan işletmelerini dolaşır: en çok eksiği olandan
     başlar, eksiklerin çoğunu tek yerden toplayabileceği satıcıyı ya da kendi deponu seçer, karışık yük taşır. Mal
     parası işletmenin kasasından, yetmezse bankadan ödenir. Defterden kendisine verilen sözleşmenin malını da
     toplayıp müşteriye götürür. Oyuncu yakındayken araba yolda gerçekten görünür.
   - Kasaba dışında haydut baskınına uğrayabilir. Yetişirsen
     haydutları dağıtıp yükü ve adamını kurtarırsın; yetişmezsen
     yük gider, adamın yaralanabilir. Korkak nakliyeci yükü
     bırakıp kaçar. Fırtınada (güvenilir olan hariç) yol kenarında
     bekler.
   ========================================================== */

const HAUL_SPD = 16;   // oyun dakikası başına piksel (≈ yol arabası hızı)

const HaulSystems = {
  /* ---------------- rota ---------------- */
  /* İki nokta arası: kasaba içinde sokaklardan, kasabalar arasında kaba A* ile (yolları tercih eder) */
  /* o (isteğe bağlı): r → kasaba içi rota genişliği; ride → atlı yolcu: kapı, giriş ve çıkış toplamı en kısa
     olandan seçilir, yollar yalnızca hafifçe tercih edilir (araba gibi yol uğruna uzun dolanmaz) */
  haulRoute(x0, y0, x1, y1, o = {}) {
    const W = this.world;
    const t0 = W.townAt(x0, y0, 4), t1 = W.townAt(x1, y1, 4);
    const inTown = (t, ax, ay, bx, by) => (t && TownPath.find(t, ax, ay, bx, by, o.r || (o.ride ? undefined : 6))) || [[bx, by]];
    if (t0 && t0 === t1) return inTown(t0, x0, y0, x1, y1);
    const gate = (t, tx, ty, fx, fy) => {
      let best = [t.cx, t.cy], bd = 1e18;
      const cands = t.gates.map(g => [g.x * TS + 8, g.y * TS + 8, 1]);
      // atlı/yaya kasabayı yalnızca yol kapısından değil, hedefe bakan kenarından da terk edebilir
      if (o.ride) { const G_ = TownPath.grid(t); cands.push([clamp(tx, (G_.x0 + 2) * TS, (G_.x0 + G_.w - 3) * TS), clamp(ty, (G_.y0 + 2) * TS, (G_.y0 + G_.h - 3) * TS), 1.12]); }
      for (const [gx, gy, k] of cands) { const d = o.ride ? (dist(gx, gy, tx, ty) + dist(gx, gy, fx, fy)) * k : dist2(gx, gy, tx, ty); if (d < bd) { bd = d; best = [gx, gy]; } }
      return best;
    };
    // araba yolun kendi çizgisinden gider; rayın ve arazinin üstünden kestirme yapmaz (js/roadbed.js)
    const len = (p) => { let l = 0, x = x0, y = y0; for (const q of p) { l += dist(x, y, q[0], q[1]); x = q[0]; y = q[1]; } return l; };
    const R = o.ride ? null : RoadBed.route(W, x0, y0, x1, y1, t0, t1, inTown), RL = R ? len(R) : 0;
    if (R && RL < Math.max(500, dist(x0, y0, x1, y1) * 1.7)) return R;
    const out = [];
    let ax = x0, ay = y0, bx = x1, by = y1;
    if (t0) { const g = gate(t0, x1, y1, x0, y0); out.push(...inTown(t0, x0, y0, g[0], g[1])); ax = g[0]; ay = g[1]; }
    if (t1) { const g = gate(t1, ax, ay, x1, y1); bx = g[0]; by = g[1]; }
    const rail = o.ride ? null : RoadBed.railCells(W), C = W.cost, cell = (v, m) => clamp((v / TS / CG) | 0, 0, m - 1);
    const cost = o.ride ? (ni) => { const c = C[ni]; return c >= 1e5 ? 40 : c > 20 ? 60 : 0.7 + c * 0.35; } : (ni) => { const c = C[ni]; return (c >= 1e5 ? 30 : c > 20 ? 40 : c) + (rail[ni] ? 14 : 0); };
    const path = C && W.astar(cell(ax, CW), cell(ay, CHH), cell(bx, CW), cell(by, CHH), cost);
    if (path && path.length > 2) out.push(...World.chaikin(path.map(p => [p[0] * TS + 8, p[1] * TS + 8]), 2));
    out.push([bx, by]);
    if (t1) out.push(...inTown(t1, bx, by, x1, y1));
    else out.push([x1, y1]);
    return R && RL < len(out) * 1.5 ? R : out;   // yol çok dolanıyorsa (kasabanın dışındaki depo gibi) kestirme
  },
  haulGo(h, state, x, y) {
    h.state = state; h.route = this.haulRoute(h.x, h.y, x, y); h.ri = 0;
  },
  haulMove(h, m) {
    // görünen arabasının önü kapalıysa bekler; uzun sürerse yanından geçip gider
    const w = h.ent;
    if (w && !w.remove && w.bx !== undefined) {
      const A = w.scanAhead();
      if (A.o && A.d < 7 && !(h.passT > this.t)) { if ((h.holdT = (h.holdT || 0) + 1) < 60 * 8) { if (A.o.kind === 'npc') w.clearWay(A.o); return false; } h.holdT = 0; h.passT = this.t + 5; } else if (!A.o) h.holdT = 0;
    }
    let d = HAUL_SPD * HAUL_TRAITS[h.trait].spd * (h.fast ? 1.15 : 1) * m;   // fast: hikâyede işte tutulan Reyes “gecikmez”
    while (d > 0 && h.route && h.ri < h.route.length) {
      const [tx, ty] = h.route[h.ri], dd = dist(h.x, h.y, tx, ty);
      if (dd <= d) { h.x = tx; h.y = ty; d -= dd; h.ri++; }
      else { h.x += (tx - h.x) / dd * d; h.y += (ty - h.y) / dd * d; d = 0; }
    }
    return !h.route || h.ri >= h.route.length;
  },

  /* ---------------- iş planı ---------------- */
  haulPlan(h) {
    const W = this.world;
    // elde kalan yük varsa önce onu ihtiyacı olan yere götür
    if (h.cargo.length) {
      const c = h.con && this.conActive().find(q => q.id === h.con), cb = c && this.conBuilding(c);
      if (cb && h.cargo.includes(c.g)) { h.tgt = cb.id; this.haulGo(h, 'toBiz', cb.door.x, cb.door.y + 10); return; }
      h.con = null;
      const z = this.biz.filter(q => !q.site && !q.fin && h.cargo.some(g => this.bizTakes(q, g)) && this.depotFree(q) >= 1).sort((a, b) => this.haulDist(h, a) - this.haulDist(h, b))[0];
      if (z) { const b = this.bizBuilding(z); h.tgt = z.bid; this.haulGo(h, 'toBiz', b.door.x, b.door.y + 10); h.lost = 0; return; }
      // kimsenin işine yaramayan yük: bir gün sonra yarı yolda bir toptancıya satılır
      if ((h.lost = (h.lost || 0) + 1) > 40) { let v = 0; for (const g of h.cargo) v += GOODS[g].p * 0.7; h.cargo = []; h.lost = 0; this.bank += v; UI.feed(Tr`🚚 ${h.name} elinde kalan yükü sattı: ${fmtMoney(v)} hesabına yattı.`); }
      return;
    }
    const L = this.haulJobs(h); if (!L.length) return;
    let J = null, s = null; for (const q of L.slice(0, 6)) { s = this.haulSupply(h, q); if (s) { J = q; break; } }   // en acilin malı bulunmuyorsa sıradaki iş
    if (!s) { h.waitT = 90; return; }
    h.tgt = J.b.id; h.con = J.con ? J.con.id : null; h.src = s.b.id; h.list = s.list; h.g = s.list[0].g;
    this.haulGo(h, 'toSrc', s.b.door.x, s.b.door.y + 10);
  },
  /* Yapılacak işler, en acili başta: [{ b, need: [{ g, n, w }], z | con, u }] */
  haulJobs(h) {
    const busy = new Set(this.haulers.filter(o => o !== h && o.state !== 'idle' && o.state !== 'rest').map(o => o.tgt)), out = [];
    for (const c of this.conActive()) {
      const b = c.hl && this.conBuilding(c);
      if (b && !busy.has(b.id)) out.push({ b, con: c, need: [{ g: c.g, n: Math.min(HAUL_CAP, c.n - c.done), w: 2 }], u: -1 + (c.until - this.day) * 0.01 });   // nakliyeciye verdiğin sözleşme depo doldurmaktan önce gelir
    }
    for (const z of this.biz) {
      if (z.site || z.fin || z.src !== 'haul' || busy.has(z.bid)) continue;
      const b = this.bizBuilding(z);
      const L = this.bizShort(z, 2.2).map(s => ({ g: s.g, n: this.orderTarget(z, s.g, s.need), w: 1 / (0.35 + s.d), d: s.d })).filter(q => q.n > 0);
      if (b && L.length && this.depotFree(z) >= 1) out.push({ b, z, need: L, u: L[0].d });
    }
    return out.sort((a, c) => a.u - c.u);
  },
  /* İşin eksiklerini en iyi karşılayan yer: kendi depon ya da satıcı; { b, list: [{ g, n }] } */
  haulSupply(h, J) {
    const T_ = this._srcT || (this._srcT = new Set(Object.values(GOODS).flatMap(K => K.src.map(s => s[0]))));
    let best = null, bs = 0;
    for (const s of this.world.buildings) {
      const z = this.bizOf(s);
      if (s === J.b || s.shut || (!z && !T_.has(s.type)) || (z && (z.site || z.fin))) continue;
      const at = z ? null : this.goodsAt(s);
      let room = Math.min(HAUL_CAP, J.z ? Math.max(1, Math.floor(this.depotFree(J.z))) : HAUL_CAP), v = 0; const list = [];
      for (const q of J.need) {
        if (room <= 0) break;
        const it = at && at.find(x => x.g === q.g), have = z ? this.bizSpare(z, q.g) && (this.bizMakers(q.g).includes(z) ? this.bizSpare(z, q.g) : 0) : it ? 99 : 0, n = Math.min(q.n, have, room);
        if (n < 1) continue;
        list.push({ g: q.g, n }); room -= n; v += n * q.w * (z ? 1.5 : clamp(this.goodTown(q.g, J.b.town) / it.p, 0.4, 1.5));
      }
      if (!list.length) continue;
      const sc = v / (2600 + dist(h.x, h.y, s.door.x, s.door.y) * 0.5 + dist(s.door.x, s.door.y, J.b.door.x, J.b.door.y));
      if (sc > bs) { bs = sc; best = { b: s, list }; }
    }
    return best;
  },
  haulDist(h, z) { const b = this.bizBuilding(z); return b ? dist(h.x, h.y, b.door.x, b.door.y) : 1e9; },
  /* Mal parası: önce malı isteyen işletmenin kasası, sonra banka, sonra öbür kasalar */
  haulPay(v, z) {
    let paid = z ? Math.min(z.cash, v) : 0; if (z) z.cash -= paid;
    const k0 = Math.min(v - paid, Math.max(0, this.bank)); this.bank -= k0; paid += k0;
    for (const q of this.biz) { if (paid >= v - 0.001) break; if (q.fin) continue; const k = Math.min(q.cash, v - paid); q.cash -= k; paid += k; }
    return paid;
  },
  haulFunds() { return Math.max(0, this.bank) + this.biz.reduce((a, z) => a + (z.fin ? 0 : z.cash), 0); },
  haulArrive(h) {
    const W = this.world;
    if (h.state === 'toSrc') {
      const s = W.buildings[h.src], own = s && this.bizOf(s), z = this.bizOf(W.buildings[h.tgt]), at = s && !own ? this.goodsAt(s) : null;
      let poor = false;
      for (const q of h.list || []) {
        const it = at && at.find(x => x.g === q.g);
        let n = Math.min(q.n, HAUL_CAP - h.cargo.length, own ? this.bizSpare(own, q.g) : it ? (it.lim === undefined ? 99 : it.lim) : 0);
        const p = own ? (z ? this.chainPrice(z, q.g) : 0) : it ? it.p : 0;
        while (n > 0 && p * n > this.haulFunds() + 0.001) { n--; poor = true; }
        if (n < 1) continue;
        this.haulPay(p * n, z);
        if (own) { own.g[q.g] -= n; own.cash += p * n; if (p) { own.cur.bulk = bizR2(own.cur.bulk + p * n); this.bizMoved(own, q.g, n, p * n); } }
        if (z) z.cur.oth += (p - this.goodTown(q.g, z.town)) * n;
        if (it && it.lim !== undefined) this.fabTake(q.g, n);   // fabrikanın bitmiş sandığı (js/factory.js)
        for (let k = 0; k < n; k++) h.cargo.push(q.g);
      }
      if (!h.cargo.length) { h.state = 'idle'; h.waitT = poor ? 240 : 30; if (poor) UI.feed(Tr`🚚 ${h.name} mal alamadı: bankada ve kasalarda para yok.`, 'warn'); return; }
      h.state = 'wait'; h.waitT = 20; h.why = 'load'; h.next = 'toBiz';
      return;
    }
    if (h.state === 'toBiz') {
      const b = W.buildings[h.tgt], z = this.bizOf(b), c = this.conActive().find(q => q.id === h.con);
      if (c && this.conBuilding(c) === b) {
        let n = 0;
        for (let k = h.cargo.length - 1; k >= 0; k--) if (h.cargo[k] === c.g && c.done < c.n) { h.cargo.splice(k, 1); c.done++; n++; }
        if (n) this.conProgress(c, n, h.name);
      } else if (z && !z.site) {
        const got = {};
        for (let k = h.cargo.length - 1; k >= 0; k--) { const g = h.cargo[k]; if (!this.bizTakes(z, g) || this.depotFree(z) < 0.5) continue; h.cargo.splice(k, 1); z.g[g] = (z.g[g] || 0) + 1; got[g] = (got[g] || 0) + 1; }
        z._pk = 0;
        const ks = Object.keys(got);
        if (ks.length) UI.feed(Tr`🚚 ${h.name}, ${this.bizName(z)} için ${ks.map(g => got[g] + ' ' + GOODS[g].n).join(', ')} getirdi.`);
      }
      h.con = null; h.state = 'idle'; h.waitT = 10;
      return;
    }
    h.state = 'idle'; h.waitT = 10;
  },

  /* ---------------- zaman akışı ---------------- */
  haulTick(mins) {
    if (!this.haulers.length && !this.raids.length) return;
    // uzun zaman atlamaları (uyku, yolculuk) parça parça işlenir
    for (let left = mins; left > 0; left -= 15) {
      const m = Math.min(15, left);
      for (const h of this.haulers) this.haulStep(h, m);
      this.raidTick(m);
    }
    this.haulEnts();
  },
  haulStep(h, m) {
    const W = this.world;
    switch (h.state) {
      case 'idle': h.waitT = (h.waitT || 0) - m; if (h.waitT <= 0) { h.waitT = 30; this.haulPlan(h); } return;
      case 'rest': if (this.day >= h.restUntil) { h.state = 'idle'; h.waitT = 0; } return;
      case 'raid': return;
      case 'wait': h.waitT -= m; if (h.waitT <= 0) { if (h.next === 'toBiz') { const b = W.buildings[h.tgt]; if (b) this.haulGo(h, 'toBiz', b.door.x, b.door.y + 10); else h.state = 'idle'; } else { h.state = h.next; } } return;
    }
    // yolda
    const inTown = W.townAt(h.x, h.y, 2);
    if (!inTown && this.weather.type === 'storm' && this.weather.i > 0.5 && h.trait !== 'reliable') { h.storm = true; return; }
    h.storm = false;
    if (!inTown && h.trait === 'fast' && chance(m / 900)) { const cur = h.state; h.state = 'wait'; h.waitT = rnd(30, 60); h.why = 'break'; h.next = cur; return; }
    if (!inTown && h.cargo.length && chance(m / 60 * 0.03 * HAUL_TRAITS[h.trait].risk * this.haulDanger(h.x, h.y))) { this.haulStartRaid(h); return; }
    // tren geçidi: tren yaklaşıyorsa geçitten önce bekler
    if (h.ent && this.railWagon(h.ent) === 'stop') return;
    // oyuncu arabanın önündeyse bekler
    if (h.ent && dist2(h.ent.x + Math.cos(h.ent.ang) * 12, h.ent.y + Math.sin(h.ent.ang) * 12, this.player.x, this.player.y) < 16 * 16) return;
    if (this.haulMove(h, m)) this.haulArrive(h);
  },
  /* Yakında temizlenmemiş haydut kampı varsa baskın olasılığı artar */
  haulDanger(x, y) {
    let k = 1;
    for (const p of this.world.pois) if (p.kind === 'camp' && !p.gone && !this.campCleared[p.id] && dist2(p.x, p.y, x, y) < 1600 * 1600) k += 1;
    return k;
  },
  /* Günlük maaşlar: önce banka, sonra cüzdan. İki gün ödenmezse nakliyeci bırakır. */
  haulDaily() {
    for (const h of this.haulers.slice()) {
      const w = HAUL_TRAITS[h.trait].wage;
      if (this.bank >= w) { this.bank -= w; h.unpaid = 0; }
      else if (this.player.money >= w) { this.player.money -= w; h.unpaid = 0; }
      else if (++h.unpaid >= 2) { this.fireHauler(h, true); UI.feed(Tr`🚚 ${h.name} maaşını alamadığı için işi bıraktı.`, 'warn'); }
      else UI.feed(Tr`🚚 Nakliyecin ${h.name} maaşını alamadı.`, 'warn');
    }
  },

  /* ---------------- baskın ---------------- */
  haulStartRaid(h) {
    const t = this.nearestTown(h.x, h.y);
    const R = { id: 'r' + Date.now().toString(36) + rndi(0, 999), h: h.id, x: h.x, y: h.y, t: 150, g: h.cargo.slice(), coward: h.trait === 'coward', spawned: false, bandits: [] };
    this.raids.push(R);
    if (R.coward) { h.cargo = []; h.state = 'idle'; h.waitT = 120; }
    else h.state = 'raid';
    UI.toast(Tr('Nakliyecine Baskın!'), R.coward ? Tr`${h.name} ${t.n} yakınlarında yükü bırakıp kaçtı.` : Tr`${h.name} ${t.n} yakınlarında haydutlara yakalandı!`, 'bounty');
    Audio_.ui('error');
  },
  raidTick(m) {
    const P = this.player;
    for (const R of this.raids.slice()) {
      const h = this.haulers.find(x => x.id === R.h);
      const d = dist(P.x, P.y, R.x, R.y);
      if (!R.spawned && d < 750) {
        R.spawned = true;
        const n = rndi(2, 3);
        for (let k = 0; k < n; k++) {
          const p = this.findSpawnPos(R.x, R.y, 20, 70);
          if (!p) continue;
          const b = new NPC(p[0], p[1], 'bandit', { hostile: true, home: { x: R.x, y: R.y, r: 60 }, money: rnd(1, 5) });
          b.keep = true; b.raid = R.id; b.alertUntil = this.t + 600;   // baskından yeni çıkmışlar: tetikte (js/npcsense.js)
          this.addEnt(b); R.bandits.push(b);
        }
        if (R.coward) { for (const g of R.g) this.addEnt(new Crate(R.x + rnd(-14, 14), R.y + rnd(-10, 10), g)); R.g = []; }
        if (!R.bandits.length) { this.raidWin(R, h); continue; }
      }
      if (R.spawned) {
        if (!R.bandits.some(b => !b.dead && !b.remove)) { this.raidWin(R, h); continue; }
        if (d < 1400) continue;   // çatışma sürüyor ya da oyuncu yakında
      }
      R.t -= m;
      if (R.t <= 0) this.raidLose(R, h);
    }
  },
  raidWin(R, h) {
    this.raids.splice(this.raids.indexOf(R), 1);
    for (const b of R.bandits) b.keep = false;
    this.addHonor(3);
    if (h && !R.coward) { h.state = 'wait'; h.waitT = 5; h.why = 'load'; h.next = 'toBiz'; }
    UI.toast(Tr('Baskın Püskürtüldü'), R.coward ? Tr('Bırakılan sandıklar yerde.') : Tr`${h ? h.name : ''} yoluna devam ediyor. Yük kurtuldu.`, 'ok');
  },
  raidLose(R, h) {
    this.raids.splice(this.raids.indexOf(R), 1);
    for (const b of R.bandits) if (!b.dead) b.remove = true;
    if (R.coward) { UI.feed(Tr('🚚 Korkak nakliyecinin bıraktığı yük yağmalandı.'), 'warn'); return; }
    if (!h) return;
    if (chance(h.trait === 'reliable' ? 0.6 : 0.35)) { h.state = 'wait'; h.waitT = 10; h.why = 'load'; h.next = 'toBiz'; UI.feed(Tr`🚚 ${h.name} haydutları savuşturdu.`); return; }
    h.cargo = []; h.state = 'rest'; h.restUntil = this.day + 1;
    UI.feed(Tr`🚚 ${h.name} soyuldu ve yaralandı. Yük gitti; yarın işe döner.`, 'warn');
  },

  /* ---------------- dünyadaki araba ---------------- */
  haulEnts() {
    const P = this.player;
    for (const h of this.haulers) {
      if (h.ent && (h.ent.remove || !this.ents.includes(h.ent))) h.ent = null;
      const near = h.state !== 'rest' && Math.abs(h.x - P.x) < 1000 && Math.abs(h.y - P.y) < 1000;
      if (near && !h.ent) {
        const w = new Wagon(null, 0, 1, false, { x: h.x, y: h.y, ang: 0 });
        w.driver = { look: h.look, name: h.name }; w.hauler = h; w.owner = 'player'; w.keep = true; w.cargo = false;
        w.name = Tr`Nakliyecin ${h.name}`; w.body = '#6a4a30';
        const nx = h.route && h.route[h.ri]; if (nx) { w.ang = Math.atan2(nx[1] - h.y, nx[0] - h.x); w.trail(true); }
        h.ent = w; this.addEnt(w);
      } else if (!near && h.ent) { h.ent.remove = true; h.ent = null; }
      if (h.ent) h.ent.crates = h.cargo;
    }
  },
  /* Wagon.update içinden: arabayı soyut konuma bağla */
  haulSync(w, dt) {
    const h = w.hauler;
    const dx = h.x - w.x, dy = h.y - w.y, d = Math.hypot(dx, dy);
    if (d > 60) { w.x = h.x; w.y = h.y; }
    else if (d > 0.3) { w.ang = turnTo(w.ang, Math.atan2(dy, dx), dt * 4); w.x = h.x; w.y = h.y; }
    w.spd = d / Math.max(dt, 0.001); w.mv = Math.min(1, w.spd / 60); w.phase += dt * w.spd * 0.15;
    w.trail();
  },
  haulerActions(w, add) {
    const h = w.hauler;
    add(w.x, w.y, w.name, [{ n: Tr('Durumunu Sor'), mt: 1, fn: () => Bubbles.add(w, this.haulStatus(h), 3) }], 3);
  },
  haulStatus(h) {
    const W = this.world;
    switch (h.state) {
      case 'idle': return h.cargo.length ? Tr`Elimde ${h.cargo.length} sandık var, götürecek yer arıyorum.` : Tr('Boştayım patron, iş bekliyorum.');
      case 'rest': return Tr('Yaralıyım, bugün dinleniyorum.');
      case 'raid': return Tr('Haydutlar! Yardım et!');
      case 'wait': return h.why === 'break' ? Tr('Biraz mola veriyorum.') : Tr('Yükleniyoruz.');
      case 'toSrc': { const s = W.buildings[h.src]; return h.storm ? Tr('Fırtınanın dinmesini bekliyorum.') : Tr`${(h.list || [{ g: h.g }]).map(q => GOODS[q.g].n).join(', ')} almaya gidiyorum: ${s ? s.name : ''}.`; }
      case 'toBiz': { const b = W.buildings[h.tgt]; return h.storm ? Tr('Fırtınanın dinmesini bekliyorum.') : Tr`${h.cargo.length} sandık götürüyorum: ${b ? b.name : ''}.`; }
    }
    return '';
  },

  /* ---------------- işe alma ---------------- */
  haulCandidates(t) {
    const R = new RNG((this.seed ^ (hash2(t.cx | 0, t.cy | 0, 41) * 1e9) ^ (this.day * 7919)) >>> 0);
    const traits = Object.keys(HAUL_TRAITS), out = [];
    for (let k = 0; k < 3; k++) {
      const sex = R.chance(0.85) ? 'm' : 'f';
      const name = R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last);
      if (this.haulers.some(h => h.name === name)) continue;
      out.push({ name, sex, trait: traits[R.int(0, traits.length - 1)], seed: R.int(1, 1e9) });
    }
    return out;
  },
  hireHauler(c, b) {
    if (this.haulers.length >= this.haulMax()) { UI.feed(Tr`En fazla ${this.haulMax()} nakliyeci tutabilirsin.`, 'warn'); return false; }
    if (!this.spend(HAUL_HIRE)) return false;
    const h = { id: 'h' + Date.now().toString(36) + rndi(0, 999), name: c.name, look: randomLook(c.sex, new RNG(c.seed)), trait: c.trait, x: b.door.x + 20, y: b.door.y + 26, state: 'idle', waitT: 0, cargo: [], unpaid: 0, since: this.day };
    this.haulers.push(h); this.qEvent('hired', { h, b });   // ilki Mateo Reyes'tir (js/tale.js)
    UI.toast(Tr('Nakliyeci Tutuldu'), Tr`${h.name} (${HAUL_TRAITS[h.trait].n}) işe başladı.`, 'ok');
    // ilk nakliyeci: toptancının getirdiği dükkânlar artık ondan mal bekler
    if (this.haulers.length === 1) for (const z of this.biz) if (z.src === 'auto') z.src = 'haul';
    if (!this.biz.some(z => !z.fin)) UI.feed(Tr('Bir işletmen olmadıkça nakliyecinin yapacak işi yok.'), 'warn');
    this.hintOnce('hauler', Tr('Hangi dükkânın malını kimin getireceğini İşletme Defteri\'nden seçersin.'), 12);
    return true;
  },
  fireHauler(h, silent) {
    if (h.ent) { h.ent.remove = true; h.ent = null; }
    this.haulers.splice(this.haulers.indexOf(h), 1);
    this.raids = this.raids.filter(R => R.h !== h.id || R.coward);
    if (!this.haulers.length) for (const z of this.biz) if (z.src === 'haul') z.src = 'auto';   // malı yine toptancı getirir
    if (!silent) UI.feed(Tr`${h.name} ile yollarını ayırdın.`);
  },

  /* ---------------- kayıt ---------------- */
  saveHaul() {
    return {
      list: this.haulers.map(h => ({ id: h.id, name: h.name, look: h.look, trait: h.trait, x: Math.round(h.x), y: Math.round(h.y), state: h.state, tgt: h.tgt, src: h.src, g: h.g, list: h.list, con: h.con, cargo: h.cargo, waitT: h.waitT, next: h.next, why: h.why, restUntil: h.restUntil, unpaid: h.unpaid, since: h.since })),
      raids: this.raids.map(R => ({ id: R.id, h: R.h, x: Math.round(R.x), y: Math.round(R.y), t: R.t, g: R.g, coward: R.coward })),
    };
  },
  loadHaul(d) {
    if (!d) return;
    const W = this.world;
    this.haulers = (d.list || []).map(h => Object.assign({ cargo: [], unpaid: 0, list: h.g ? [{ g: h.g, n: h.n || 2 }] : [] }, h));
    for (const h of this.haulers) {
      const b = W.buildings[h.state === 'toSrc' ? h.src : h.tgt];
      if ((h.state === 'toSrc' || h.state === 'toBiz') && b) this.haulGo(h, h.state, b.door.x, b.door.y + 10);
      else if (h.state === 'toSrc' || h.state === 'toBiz') h.state = 'idle';
    }
    this.raids = (d.raids || []).map(R => Object.assign({ spawned: false, bandits: [] }, R));
  },
};
