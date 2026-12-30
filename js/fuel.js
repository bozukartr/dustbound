'use strict';
/* ==========================================================
   FRONTIER'S END — otomobilin benzini ve benzin istasyonları (G nesnesine eklenir)
   - Oyuncunun sürdüğü otomobil yol aldıkça benzin yakar; gaza basınca daha çok. Kalan benzin radarın yanındaki
     madalyonda durur. Biterse motor susar, araba yavaşlayıp kalır. Kasabalıların otomobillerine karışılmaz.
   - Kasabalara benzin istasyonu açılır: önce en gelişmişlere (1912), sonra küçüklere (1926'ya kadar). Pompalar sokağın
     kıyısındadır, araba yanına çekilip doldurulur. İstasyona yer bulunamayan kasabada pompa ahırın ya da bakkalın
     önüne konur. Kurduğun kasabaya istasyonu sen yaptırırsın.
   - Bidon: bakkalda, ahırda ve istasyonda satılır; yolda kalan arabaya boşaltılır. Seyis de arabayı getirirken az koyar.
   - Benzinin fiyatı ham petrole bağlıdır (js/tycoon.js); rafinerisi olan yarısını öder.
   - İstasyon işletme olarak alınır ya da arsana kurulur (js/bizdata.js gas): kendi pompandan ücretsiz, deponun fıçılarından
     doldurursun; benzin fıçısı toptancıda ve limanda satılır.
   Kayıt: arabanın benzini araçla (w.fuel, 0..1), pompalar gelişim kayıtlarının arasında (['g', kasaba, bina, karolar]).
   Görünmeden: bakılan kasabaya istasyon dikilmez (js/devworld.js gibi).
   ========================================================== */
/* RANGE bir depoyla gidilen yol (px); FULL gaza basınca kaç kat yakar; IDLE rölantinin saniyelik payı; CAN bidonun, SPARE
   seyisin koyduğu pay; LOW uyarı sınırı; REACH hortumun boyu (px); RATE saniyede dolan pay; TANK deponun fiyatı (varil
   fiyatının katı), BARREL deponun yediği benzin fıçısı payı (js/bizdata.js); TIER kasabanın basamağına göre istasyonun yılı */
const FUEL = { RANGE: 50000, FULL: 1.35, IDLE: 1 / 2600, CAN: 0.4, SPARE: 0.15, LOW: 0.2, REACH: 54, RATE: 0.28, TANK: 6.5, BARREL: 0.16, TIER: [1926, 1921, 1916, 1912, 1912] };

const FuelSystems = {
  /* ---------------- depo ---------------- */
  /* Yakıttan önceki kayıtta kendi araban dolu gelir; ele geçirilen arabada ne kaldıysa o */
  fuelOf(w) { return w.fuel === undefined ? (w.mine ? 1 : 0.35 + hash2(w.id || 1, 7, 91) * 0.6) : w.fuel; },
  fuelDry(w) { return this.fuelOf(w) <= 0; },
  /* Sürerken her karede (js/driving.js) */
  fuelBurn(w, dt, boost) {
    const a = w.fuel = this.fuelOf(w); if (a <= 0) return;
    const b = w.fuel = Math.max(0, a - w.spd * dt / FUEL.RANGE * (boost ? FUEL.FULL : 1) - FUEL.IDLE * dt);
    if (b <= 0) { UI.feed(Tr('Benzin bitti.'), 'warn'); Audio_.play('hit_wood', { x: w.x, y: w.y, vol: 0.35, rate: 0.6 }); this.fuelHint(); }
    else if (a > FUEL.LOW && b <= FUEL.LOW) { const n = this.fuelNear(w.x, w.y); UI.feed(n ? Tr`Benzin azaldı. En yakın pompa: ${n.t.n}.` : Tr('Benzin azaldı.'), 'warn'); }
  },
  fuelHint() { this.hintOnce('fuel', Tr('Bakkalda ve ahırda bidonla benzin satılır. Seyis de arabanı ahıra getirir.'), 9); },
  fuelAdd(w, k) { w.fuel = clamp(this.fuelOf(w) + k, 0, 1); },

  /* ---------------- fiyat ---------------- */
  /* Dolu bir deponun bedeli */
  fuelRef() { const R = this.tycoon && this.tycoon.oil.ref; return !!(R && R.done && !R.burnt && !R.co); },   // çalışan rafinerin
  fuelPrice(p) {
    if (p && this.fuelMine(p)) return 0; const T_ = this.tycoon && this.tycoon.oil;
    return FUEL.TANK * this.oilPrice() * (T_ ? T_.mk : 1) * this.priceMul(true) * (this.fuelRef() ? 0.5 : 1);
  },
  fuelCost(w, p) { const u = this.fuelPrice(p); return u ? Math.max(0.01, Math.round((1 - this.fuelOf(w)) * u * 100) / 100) : 0; },
  /* Pompanın bağlı olduğu istasyon seninse işletmesi: ücret yok, benzin kendi deponun fıçılarından gider */
  fuelMine(p) { const b = p.k === null ? null : this.bByKey(p.k), z = b && b.type === 'gas' && this.bizOf(b); return z && !z.site ? z : null; },

  /* ---------------- pompa ---------------- */
  fuelPumps() { return this.world.pumps || (this.world.pumps = []); },
  fuelNear(x, y, r = 1e9) { let best = null, bd = r * r; for (const p of this.fuelPumps()) { const d = dist2(x, y, p.x, p.y); if (d < bd && this.fuelOpen(p)) { bd = d; best = p; } } return best; },
  /* Boşalan kasabada ve yanan, kapanan istasyonda pompa boştur */
  fuelOpen(p) { const S = this.dev && this.dev.towns && this.dev.towns[p.t.id]; if (S && S.ghost) return false; const b = p.k === null ? null : this.bByKey(p.k); return !b || !(b.shut || b.burnt); },
  /* Arabanın yanaştığı pompa (önünden ya da gövdesinden) */
  fuelPump(w) { return this.fuelNear(w.x, w.y, FUEL.REACH) || this.fuelNear(w.bx, w.by, FUEL.REACH); },
  fuelFill(w) {
    if (!w.motor || w.fire || w.charred || w.spd > 14 || this._fill || this.fuelOf(w) > 0.97) return null;
    const p = this.fuelPump(w), c = p && this.fuelCost(w, p); return p ? { n: c ? Tr`Depoyu Doldur · ${fmtMoney(c)}` : Tr('Depoyu Doldur'), fn: () => this.fuelStart(w, p) } : null;
  },
  /* Direksiyondayken pompanın yanında: E doldurur, basılı tutunca inilir (js/systems.js) */
  fuelRide() { const w = this.player.riding; return w && w.motor && w.owner === 'player' ? this.fuelFill(w) : null; },
  /* Yayayken arabanın eylemleri: pompadan doldur, bidonu boşalt. Deposu boşsa bunlar önce gelir */
  fuelActs(w, acts) {
    if (!w.motor || w.owner !== 'player' || w.driver) return acts;
    const f = this.fuelOf(w), L = [], a = this.fuelFill(w); if (a) L.push(a);
    if (f < 0.97 && this.player.has('gascan')) L.push({ n: Tr('Bidonu Boşalt'), hold: 1.8, kneel: 'work', check: () => this.player.has('gascan'), fn: () => { if (!this.player.removeItem('gascan', 1)) return; this.fuelAdd(w, FUEL.CAN); Audio_.play('pour', { x: w.bx, y: w.by }); } });
    return f < 0.03 ? L.concat(acts) : acts.concat(L);
  },
  /* Pompanın başında yaya: yakındaki araban dolar, bidon alınır */
  fuelPumpActs(x, y) {
    const p = this.fuelPumps().find(q => q.x === x && q.y === y); if (!p) return null;
    if (!this.fuelOpen(p)) return [{ n: Tr('İncele'), fn: () => UI.feed(Tr('Pompa boş.')) }];
    const acts = [], w = this.ents.find(e => e.kind === 'wagon' && e.motor && e.owner === 'player' && !e.driver && !e.rider && this.fuelPump(e) && dist2(e.x, e.y, x, y) < 90 * 90), a = w && this.fuelFill(w); if (a) acts.push(a);
    const c = ITEMS.gascan.p * this.priceMul(true); acts.push({ n: Tr`Bidon Al · ${fmtMoney(c)}`, fn: () => { const P = this.player; if (P.count('gascan') >= P.cap('gascan')) { UI.feed(Tr('Daha fazla taşıyamazsın.'), 'warn'); return; } if (this.spend(c)) { P.addItem('gascan', 1); Audio_.ui('cash'); } } });
    return acts;
  },
  fuelStart(w, p) {
    const z = this.fuelMine(p), u = this.fuelPrice(p), m = this.player.money; if (z && (z.g.fuel || 0) < 0.02) { UI.feed(Tr('Deponda benzin kalmadı.'), 'warn'); Audio_.ui('error'); return; } if (u && m < 0.01) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return; }
    this._fill = { w, p, a: this.fuelOf(w), u, z, to: Math.min(1, this.fuelOf(w) + (z ? z.g.fuel / FUEL.BARREL : m / Math.max(u, 0.01))), x: w.x, y: w.y, s: 0 }; w.fuel = this._fill.a;
  },
  /* Her karede: depo dolar; araba yürürse, yanarsa ya da oyuncu uzaklaşırsa hortum çıkar, dolan kadarı ödenir */
  fuelTick(dt) {
    const f = this._fill; if (!f) return; const w = f.w, P = this.player;
    if ((f.s -= dt) <= 0) { f.s = 1.1; Audio_.play('pour', { x: w.bx, y: w.by, vol: 0.7 }); }
    w.fuel = Math.min(f.to, w.fuel + FUEL.RATE * dt);
    if (w.fuel < f.to && !w.fire && !w.remove && !P.dead && dist2(w.x, w.y, f.x, f.y) < 20 * 20 && dist2(P.x, P.y, f.p.x, f.p.y) < 170 * 170) return;
    this._fill = null; if (f.z) f.z.g.fuel = Math.max(0, (f.z.g.fuel || 0) - (w.fuel - f.a) * FUEL.BARREL); const c = Math.min(P.money, Math.round((w.fuel - f.a) * f.u * 100) / 100); if (c > 0) { P.money -= c; Audio_.ui('cash'); UI.feed(Tr`Benzin: ${fmtMoney(c)}`); }
  },

  /* ---------------- istasyonlar ---------------- */
  fuelTowned(t) { return !!(this.dev && this.dev.ops.some(o => o[0] === 'g' && o[1] === t.id)); },
  /* İstasyonu olmalı mı: yılı gelen kasaba; kurduğun kasabada yaptırdığın istasyon */
  fuelWant(t) {
    const D = this.dev, s = D.towns[t.id]; if (!s || s.ghost) return false;
    return t.fd ? t.buildings.some(b => b.type === 'gas' && !(D.wip && D.wip[this.bKey(b)])) : D.y >= FUEL.TIER[clamp(s.tier, 0, 4)];
  },
  /* Pompaların karoları: istasyonun kapısına yakın, sokağın ya da kasabaya giren yolun düz kıyısında, araba yolda kalırken hortumun yetiştiği yer.
     Sokağı sonradan genişleyecek kasabada kıyıdan bir karo geride (js/roadwide.js) */
  fuelSpot(t, b) {
    const W = this.world, bx = b.doorI % WW, by = b.y + b.h, no = new Set(), st = [], S = new Set();
    for (let y = by - 26; y <= by + 26; y++) for (let x = bx - 26; x <= bx + 26; x++) { const i = y * WW + x; if (W.inb(x, y) && (W.tile[i] === T.ROAD || isStoneT(W.tile[i]) && W.tile[i] !== T.PAVE) && !(W.flags[i] & 10)) { st.push(i); S.add(i); } }
    for (const q of t.buildings) { const dx = q.doorI % WW; for (let y = q.y + q.h; y <= q.y + q.h + 3; y++) for (let x = dx - 1; x <= dx + 1; x++) no.add(y * WW + x); }
    for (const o of this.dev.ops) if (o[0] === 'b' && o[1] === t.id) for (const i of o[7]) no.add(i);
    if (t.fd && this.fndPlan) for (const i of this.fndPlan(t)) no.add(i);
    for (const L of t.lots || []) for (let y = L.y - 1; y <= L.y + L.h + 1; y++) for (let x = L.x - 1; x <= L.x + L.w; x++) no.add(y * WW + x);
    for (const q of this._keepOff || []) for (let y = q.y - 2; y <= q.y + 2; y++) for (let x = q.x - 2; x <= q.x + 2; x++) no.add(y * WW + x);
    const free = (i) => !S.has(i) && !no.has(i) && !(W.flags[i] & 10) && (!W.obj[i] || devVeg(W.obj[i])) && (W.obj[i] || !W.solid[i]) && (DEV_GROUND.has(W.tile[i]) || W.tile[i] === T.PAVE);
    // önce uzunca düz kıyı, yoksa kısası
    for (const [far, run] of t._wide || t.fd ? [[1, 2], [2, 2], [1, 1], [2, 1]] : [[2, 2], [1, 2], [2, 1], [1, 1]]) {
      let best = null, bs = 1e9;
      for (const s of st) for (const d of [WW, -WW, 1, -1]) {
        if (S.has(s + d)) continue; const p = Math.abs(d) === 1 ? WW : 1; let ok = (run === 2 ? [-2, -1, 1, 2] : [-1, 1]).every(q => S.has(s + q * p) && !S.has(s + q * p + d));
        for (let q = 1; q <= far && ok; q++) ok = free(s + d * q); if (!ok) continue;
        const i = s + d * far, dd = Math.hypot(i % WW - bx, ((i / WW) | 0) - by); if (dd > 26 || dd >= bs) continue; bs = dd; best = [i, p, d, far];
      }
      if (!best) continue;
      const [i, p, d] = best, ok = (j) => { for (let q = 0; q < far; q++) if (!free(j - d * q)) return false; return S.has(j - d * far); }, j = [2, -2, 3, -3].map(q => i + q * p).find(ok); return j ? [i, j] : [i];
    }
    return null;
  },
  fuelTown(t) {
    const live = (q) => !q.shut && !q.burnt; let b = t.buildings.find(q => q.type === 'gas' && live(q));
    if (!b && !t.fd) b = this.devPlace(t, 'gas', this.dev.towns[t.id], true, null);
    for (const q of [b, ...['stable', 'general', 'smith'].map(y => t.buildings.find(k => k.type === y && live(k)))]) {
      const L = q && this.fuelSpot(t, q); if (!L) continue;
      const op = ['g', t.id, this.bKey(q), L]; this.dev.ops.push(op); this.fuelApply(op); return true;
    }
    return !!b;
  },
  /* Arsana kurduğun istasyonun pompaları (inşaat bitince) */
  fuelLot(z) {
    const b = this.bizBuilding(z), k = b && this.bKey(b); if (!b || z.pmp || this.fuelPumps().some(p => p.k === k)) return; z.pmp = 1;
    const t = this.world.towns.find(q => q.id === b.town), L = t && this.fuelSpot(t, b); if (!L) return;
    const op = ['g', t.id, k, L]; this.dev.ops.push(op); this.fuelApply(op); this.devRefresh(t);
  },
  fuelApply(op) {
    const W = this.world, t = W.towns.find(q => q.id === op[1]); if (!t) return; t._gas = true;
    for (const i of op[3]) { if (W.flags[i] & 8) continue; W.obj[i] = O.GASPUMP; W.flags[i] |= 1 | 4; this.fuelPumps().push({ i, x: (i % WW) * TS + 8, y: ((i / WW) | 0) * TS + 8, t, k: op[2] }); }
  },
  /* İstasyonu eksik kasabalar; görünen kasaba bekler (kendi kurduğunda beklemez). En çok n kasaba, force: hepsi */
  fuelSync(force, n = 1) {
    const D = this.dev; if (!D || !D.towns || D.y < CAR_YEAR) return;
    for (const z of this.biz || []) if (z.type === 'gas' && !z.site) this.fuelLot(z);
    for (const t of this.world.towns) {
      if (n <= 0) return; if (t._gas || t._gasNo === D.y || !this.fuelWant(t) || (!force && !t.fd && this.devSeen(t))) continue;
      if (this.fuelTowned(t)) { t._gas = true; continue; }
      if (this.fuelTown(t)) { t._gas = true; this.devRefresh(t); n--; } else if (!t.fd) t._gasNo = D.y;
    }
  },
};
