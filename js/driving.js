'use strict';
/* =====================================================================
   OTOMOBİL SÜRÜŞÜ — iki dingilli, arkadan itişli araç modeli (bütün çizimlerde aynı)
   Gövdenin hızı arka dingilde tutulur: boyuna (h.vf) ve yana (h.vs). Direksiyon ön tekerleği kırar, burun dönüşün içine
   girer; lastik yana kaymayı zeminin tutuşu kadar önler. Tutuş yetmezse (ıslak çimen, çamur, kar, el freni, sert dönüş)
   arka dışa savrulur, lastik iz ve toz bırakır; ters direksiyonla toparlanır. Gaz vitesle açılır, fren ağırlığı buruna
   yığar (gövdenin yaylanması: js/physics3d.js susp), gaz kesilince otomobil süzülerek yavaşlar. Duvara çarpınca hız yok
   olur, burun hafifçe geri seker.
   Tuşlar: W gaz (Shift tam gaz), S fren ve geri vites, A/D direksiyon, Boşluk ya da çömelme tuşu el freni.
   Kol ve dokunmatik çubuk mutlak yöndür: otomobil çubuğun gösterdiği yöne döner.
   ===================================================================== */
const DRIVE = {
  WB: 17.8 * CAR_K,          // dingiller arası
  LOCK: 0.62,                // direksiyonun son açısı (radyan)
  CRUISE: 95, FULL: 165,     // olağan ve tam gaz üst hızı (def.spd ile çarpılır)
  ACC: 105, ACC_FULL: 128, BRAKE: 250, HAND: 95,
  GEARS: [0, 34, 78, 132, 1e9],   // vites aralıkları (hız)
  // zeminin yana tutuşu (px/sn²), yuvarlanma direnci ve üst hız payı
  SURF: {
    asphalt: [430, 0.35, 1.06], road: [330, 0.5, 1.05], turf: [270, 0.75, 1], sand: [205, 1.1, 0.9], mud: [150, 1.5, 0.78], snow: [125, 1.0, 0.85], water: [150, 3, 1],
  },
};
function driveSurface(t) {
  const S = DRIVE.SURF;
  if (isWaterT(t)) return S.water;
  if (t === T.ASPHALT || t === T.PAVE || t === T.COBBLE) return S.asphalt;
  if (t === T.ROAD || t === T.TOWN || t === T.GRAVEL || t === T.BRIDGE || t === T.PLANK) return S.road;
  if (t === T.SAND || t === T.DESERT) return S.sand;
  if (t === T.MUD || t === T.SWAMP || t === T.FARM) return S.mud;
  if (t === T.SNOW) return S.snow;
  return S.turf;
}

Object.assign(Player.prototype, {
  updateCar(dt, mv) {
    const h = this.riding, I = Input, W = G.world, D = DRIVE, L = CAR_DIM.l + CAR_DIM.ra, k = h.def.spd;
    // başka bir kural hızı değiştirdiyse (çarpma, sahne) model ona uyar
    if (h.vf === undefined || Math.abs(Math.abs(h.vf) - h.spd) > 0.5) { h.vf = h.back ? -h.spd : h.spd; h.vs = h.vs || 0; h.yawV = h.yawV || 0; }
    const t = W.tileAtPx(h.x, h.y), wet = Juice.wet || 0, [mu0, roll, top] = driveSurface(t);
    const mu = mu0 * (1 - 0.3 * wet) , v = Math.abs(h.vf);
    const hand = (I.keys.has('Space') || I.down('crouch')) && !UI.isModal();
    /* ---- girdi: gaz, fren, direksiyon ---- */
    let gas = 0, brake = 0, steer = 0, rev = false, lim = 1e9;
    const full = I.down('sprint');
    if (mv.kb && mv.m > 0.1) {
      const fwd = mv.y < -0.1 ? 1 : mv.y > 0.1 ? -1 : 0;
      steer = mv.x > 0.1 ? 1 : mv.x < -0.1 ? -1 : 0;
      if (fwd > 0) { if (h.vf < -3) brake = 1; else gas = 1; }
      else if (fwd < 0) { if (h.vf > 3) brake = 1; else { gas = 1; rev = true; } }
    } else if (mv.m > 0.1) {
      const want = Math.atan2(mv.y, mv.x), da = angDiff(h.ang, want);
      if (h.vf < -3) brake = 1;
      else {
        steer = clamp(da * 1.7, -1, 1);
        gas = 1;
        lim = (mv.m > 0.6 ? 1e9 : mv.m > 0.25 ? 60 : 36) * (1 - 0.5 * Math.min(1, Math.abs(da) / 1.6));   // hafif itince ağır gider, keskin dönüşte yavaşlar
        if (Math.abs(da) > 1.6) lim = Math.min(lim, 70);
        if (mv.spd !== undefined) lim = Math.min(mv.spd, lim) * (0.35 + 0.65 * Math.max(0, Math.cos(da)));   // takipte hız akıl hocasına uyar
      }
    }
    const dry = G.fuelDry(h); if (dry) gas = 0;   // benzini biten araba kendi hızıyla gider, durur (js/fuel.js)
    if (this.aiming) lim = Math.min(lim, 70);
    const boost = full && gas && !rev && mv.spd === undefined;
    this.galloping = boost;
    h.sta = Math.min(h.maxSta, h.sta + dt * 7);   // motor yorulmaz
    const load = h.load && h.load.length ? 1 - 0.035 * G.loadWeight(h.load) : 1;
    let vmax = rev ? 40 : (boost ? D.FULL * (1 + G.skill('riding') * 0.02) : D.CRUISE) * k;
    vmax = Math.min(vmax * top * load, lim);
    /* ---- direksiyon: hızlandıkça daha az kırılır, bırakınca kendiliğinden toplar ---- */
    const lock = D.LOCK * steer, s0 = h.steer || 0, rate = steer ? (Math.sign(lock - s0) !== Math.sign(s0) && s0 ? 5.2 : 2.9) : 3.4 + v * 0.02;
    h.steer = s0 + clamp(lock - s0, -rate * dt, rate * dt);
    const wheel = h.steer / (1 + (v / 140) ** 2 * 0.95);
    /* ---- boyuna kuvvet ---- */
    let g = 1; while (v > D.GEARS[g] && g < 4) g++;
    if (g !== h.gear) { if (h.gear && g > h.gear && gas) { h.shiftT = 0.16; } h.gear = g; }
    h.shiftT = Math.max(0, (h.shiftT || 0) - dt);
    const dir = rev ? -1 : 1;
    let a = 0;
    if (gas) {
      const pull = (boost ? D.ACC_FULL : D.ACC) * (rev ? 0.6 : 1) * Math.max(0, 1 - (v / Math.max(vmax, 1)) ** 2.4) * (h.shiftT > 0 ? 0.35 : 1) * load;
      if (v > vmax) a = -Math.sign(h.vf || 1) * Math.min(90, (v - vmax) * 2.4);
      else a = dir * Math.min(pull, mu * 0.62);
      h.spinW = clamp((pull - mu * 0.5) / 60, 0, 1) * (v < 90 ? 1 : 0.3);   // arka tekerlek patinaj yapar
    } else h.spinW = 0;
    // yavaş kalkış: motor hız oturdukça çeker (ağır gövde)
    if (gas && v < 26) a *= 0.55 + v / 26 * 0.45;
    let hold = 0;
    if (brake) hold += Math.min(D.BRAKE, mu * 1.05);
    if (hand) hold += D.HAND;
    if (!gas && !brake) hold += 34 + v * 0.38 * (0.6 + roll * 0.5);
    else hold += v * 0.05 * roll;
    h.vf += a * dt;
    h.vf -= Math.sign(h.vf) * Math.min(Math.abs(h.vf), hold * dt);
    if (!gas && Math.abs(h.vf) < 2) h.vf = 0;
    /* ---- dönüş ve tutuş ---- */
    const grip = mu * (hand && v > 20 ? 0.22 : 1) * (h.spinW > 0.5 ? 0.8 : 1);
    let yaw = h.vf / D.WB * Math.tan(wheel);
    const slide = Math.atan2(h.vs, Math.max(20, v));   // kayma açısı: arkanın dışa savrulması
    if (hand && v > 30) yaw *= 1.35;
    if (Math.abs(slide) > 0.5) yaw *= Math.max(0.2, 1 - (Math.abs(slide) - 0.5) * 1.6);   // takla atıp dönmesin
    h.yawV += (yaw - h.yawV) * (1 - Math.exp(-dt * (4 + mu / 32)));
    if (v < 1 && !gas) h.yawV = 0;
    let da = h.yawV * dt;
    // arka tekerlekler duvara giriyorsa gövde o yana dönmez
    if (da) {
      const rx = h.x - Math.cos(h.ang) * L, ry = h.y - Math.sin(h.ang) * L;
      const nx = h.x - Math.cos(h.ang + da) * L, ny = h.y - Math.sin(h.ang + da) * L;
      if (Math.abs(h.vs) > 25 && W.blocked(nx, ny, 6) && !W.blocked(rx, ry, 6)) { h.vs *= -0.25; h.yawV *= -0.2; da = 0; }
    }
    Traffic.save(h);
    const ov0 = Traffic.touch(h);
    const c0 = Math.cos(h.ang), n0 = Math.sin(h.ang), cd = Math.cos(da), sd = Math.sin(da);
    h.ang += da;
    const vf = h.vf * cd + h.vs * sd, vs = -h.vf * sd + h.vs * cd, fr = grip * dt, gone = clamp(vs, -fr, fr);
    h.vf = vf; h.vs = vs - gone;
    if (Math.abs(h.vs) > 6) h.vf -= Math.sign(h.vf) * Math.min(Math.abs(h.vf), Math.abs(h.vs) * 0.55 * dt);   // kayan otomobil hızından yer
    const skid = clamp((Math.abs(h.vs) - 10) / 45, 0, 1), lockup = brake && v > 70 && mu < 340 ? 0.5 : 0;
    h.skid = Math.max(skid, lockup, hand && v > 24 ? 0.7 : 0, h.spinW > 0.6 && v < 40 ? 0.45 : 0);
    /* ---- yer değiştirme: arka dingil hızla gider, ön nokta onu gövde boyunca izler ---- */
    const slow = (isWaterT(t) ? h.slow() : 1) * (v > 1 ? G.slopeMul(h.x, h.y, h.vf < 0 ? h.ang + Math.PI : h.ang) : 1);
    const c = Math.cos(h.ang), n = Math.sin(h.ang);
    const dx = (h.vf * c - h.vs * n) * dt * slow + L * (c - c0), dy = (h.vf * n + h.vs * c) * dt * slow + L * (n - n0);
    const ox = h.x, oy = h.y, want = Math.hypot(dx, dy);
    if (want > 1e-5) h.move(dx, dy);
    if (Traffic.hold(h, ov0, dt)) this.carCrash(h, Math.abs(h.vf), 0);   // başka bir araba ya da at (js/traffic.js)
    else if (want > 0.12) {
      const gx = h.x - ox - L * (c - c0), gy = h.y - oy - L * (n - n0), q = 1 / (dt * Math.max(slow, 0.05));
      const af = (gx * c + gy * n) * q, lost = Math.abs(h.vf) - Math.abs(af);
      if (Math.hypot(h.x - ox, h.y - oy) < want * 0.55 && lost > 8) this.carCrash(h, Math.abs(h.vf), af);
    }
    h.spd = Math.abs(h.vf); h.acc = a; h.back = h.vf < -0.5 || (rev && gas > 0);
    if (h.spd < 0.01 && !gas) h.back = false;
    h.mv = h.spd / 60; h.brk = false;
    h.phase += dt * (3 + h.spd * 0.1);
    // motorun devri: vites içinde yükselir, vites değişince düşer; patinajda bağırır
    const g0 = D.GEARS[h.gear - 1], g1 = h.gear < 4 ? D.GEARS[h.gear] : 210;
    h.rev = clamp(0.22 + 0.78 * (v - g0) / (g1 - g0), 0.12, 1) * (gas ? 1 : 0.6) + h.spinW * 0.35;
    if (!dry) { Audio_.engineTick(h, dt, h.spd, h.x, h.y, 1.6, h.rev); G.fuelBurn(h, dt, boost); }
    if (h.skid > 0.3) Audio_.skidTick(h, dt, h.skid, mu0 > 400, h.x, h.y);
    if (h.spd > 55) this.carHits(h);
    this.x = h.x; this.y = h.y; this.ang = (this.aiming || this.rsAim) ? this.aimAng : h.ang;
    this.mv = 0;
  },
  /* Duvara, kayaya, ağaca çarpma: hız gider, burun geri seker; sertse ses, sarsıntı, savrulan sac ve tahta parçaları */
  carCrash(h, v, af) {
    h.vf = v > 40 ? -Math.sign(h.vf) * Math.min(26, v * 0.16) : Math.abs(af) < v ? af : 0;
    h.vs *= 0.3; h.yawV *= 0.3;
    if (v < 45 || h._crashT > G.t) return;
    h._crashT = G.t + 0.35;
    const k = clamp((v - 40) / 130, 0.15, 1), x = h.x + Math.cos(h.ang) * 6, y = h.y + Math.sin(h.ang) * 6;
    Audio_.play('car_crash', { x, y, vol: 0.45 + k * 0.7 }) || Audio_.play('hit_wood', { x, y, vol: 0.7 + k * 0.6 });
    G.fx.shake = Math.max(G.fx.shake || 0, 1.5 + 4.5 * k); Input.rumble(0.8 * k, k, 180);
    if (Phys.on) { Phys.dust(x, y, 6 + Math.round(10 * k), 1); if (v > 95) Phys.debris('metal', x, (G.floorZ ? G.floorZ(x, y) : 0) + 6, y, Math.round(2 + 4 * k), 60 + 50 * k, { up: 70 }); }
    else for (let i = 0; i < 6; i++) G.parts.add('dust', x + rnd(-5, 5), y + rnd(-4, 4), rnd(-20, 20), rnd(-14, 6), rnd(0.8, 1.4), rnd(2.5, 4), '170,146,108');
    if (v > 150) this.hurt(Math.round((v - 140) * 0.25), 'kaza');
  },
  /* Önüne çıkan insan ve hayvan: hızla çarpınca savrulur (yaşıyorsa yere düşüp kalkar) */
  carHits(h) {
    const c = Math.cos(h.ang) * Math.sign(h.vf || 1), s = Math.sin(h.ang) * Math.sign(h.vf || 1), v = h.spd, hw = CAR_DIM.w / 2 + 2;
    for (const e of G.ents) {
      if (e.dead || e === h || (e.kind !== 'npc' && e.kind !== 'animal') || e.fall || e.hide) continue;
      const dx = e.x - h.x, dy = e.y - h.y, f = dx * c + dy * s, l = -dx * s + dy * c;
      if (f < -6 || f > 13 || Math.abs(l) > hw) continue;
      if (e.kind === 'animal') { if (v > 80) e.hurt(12 + (v - 80) * 0.3, 'player'); continue; }
      if (e.tale === 'silas' || e.tale === 'edith') continue;
      if (!e.hostile && !e.bound && !['bandit', 'hunter', 'target'].includes(e.role) && G.npcBump(e, h)) { h.vf *= 0.55; h.spd = Math.abs(h.vf); continue; }
      if (v < 80) continue;
      G.trampled(e, h, 14 + (v - 80) * 0.3);
      h.vf *= 0.86; h.spd = Math.abs(h.vf);
    }
  },
});

const DriveSystems = {   // G'ye katılır (js/game.js)
  /* Hızla giden atın ya da otomobilin çarptığı kişi: ölürse gövdesi çarpmanın hızıyla savrulur, yaşıyorsa düşüp kalkar */
  trampled(e, h, dmg) {
    const a = h.ang + (h.back ? Math.PI : 0), v = h.spd;
    e.hurt(dmg, 'player', 'trample');
    Audio_.thud(0.3, e.x, e.y);
    if (e.remove) return;
    if (e.dead) { e.kb = { vx: Math.cos(a) * v * 0.9, vy: Math.sin(a) * v * 0.9, t: 0.4 }; Juice.hatOff(e, a, v * 0.6); return; }
    if (e.bound || e.state === 'downed' || e.fall || e.hop) { e.x += Math.cos(a) * 10; e.y += Math.sin(a) * 10; return; }
    const side = a + (((e.x - h.x) * -Math.sin(a) + (e.y - h.y) * Math.cos(a)) < 0 ? -0.7 : 0.7);
    const land = this.fallSpot(e.x, e.y, side, 16 + v * 0.08);
    Juice.fall(e, { x0: e.x, y0: e.y, x1: land[0], y1: land[1], dur: 0.42, peak: 6, then: (n) => { if (!n.dead && !n.bound) Juice.rise(n, 0.9); } });
  },
};

/* =====================================================================
   TEKERLEK İZLERİ — bütün at arabaları (yük, posta, fayton, taşıyıcı, kaçıranların arabası) ve otomobiller
   Her tekerleğin bastığı yer yumuşak zeminde ince bir oluk bırakır: toprak yolda kahverengi, çamurda derin, karda mavi-gri.
   Taş döşeme, asfalt, köprü ve suda iz olmaz; kayan otomobil lastiği asfaltta da kara iz bırakır. İz yavaşça silinir.
   Üç çizicide aynı: FX.drawGround (3B'de zemin izleri dokusu). Tekerleğin kaldırdığı toz da burada.
   ===================================================================== */
const Ruts = {
  list: [], v: 0, LIFE: 46, SNOW: 130,
  // zemin → [renk, derinlik]; yoksa iz kalmaz
  soil(x, y) {
    const W = G.world, t = W.tileAtPx(x, y);
    if (isWaterT(t) || W.indoorPx(x, y)) return null;
    if (W.season === 3 && SNOWABLE[t] && W.snowyTile(x >> 4, y >> 4) || t === T.SNOW) return this.C.snow;
    if (t === T.MUD || t === T.SWAMP || t === T.FARM) return this.C.mud;
    if (t === T.SAND || t === T.DESERT || t === T.REDROCK || t === T.MESA) return this.C.sand;
    if (t === T.ROAD || t === T.TOWN || t === T.GRAVEL) return this.C.road;
    if (t === T.GRASS || t === T.FOREST || t === T.DRY) return this.C.turf;
    return null;
  },
  C: { snow: ['112,132,164', 0.42, 1], mud: ['34,24,14', 0.50, 0], sand: ['104,66,36', 0.38, 0], road: ['74,54,34', 0.44, 0], turf: ['66,56,28', 0.36, 0], skid: ['22,20,20', 0.42, 0] },
  /* tekerleklerin yeri (gövdeye göre ileri, yan) */
  wheels(w) {
    if (w.motor) return this.CAR || (this.CAR = [[-8.6 * CAR_K, -5.5 * CAR_K], [-8.6 * CAR_K, 5.5 * CAR_K], [9.2 * CAR_K, -5.75 * CAR_K], [9.2 * CAR_K, 5.75 * CAR_K]]);
    return this.CART || (this.CART = [[-8 * WAGON_K, -6.2 * WAGON_K], [-8 * WAGON_K, 6.2 * WAGON_K], [8 * WAGON_K, -6.2 * WAGON_K], [8 * WAGON_K, 6.2 * WAGON_K]]);
  },
  step(w, dt) {
    if (w.bx === undefined) return;
    const c = Math.cos(w.bang), s = Math.sin(w.bang), q = w._rut || (w._rut = [null, null, null, null]), L = this.wheels(w), skid = w.skid || 0;
    // ön tekerlek arkadakinin izinden gidiyorsa ayrıca iz bırakmaz (düz yolda iki çizgi, dönüşte dört)
    const turning = Math.abs(w.motor ? w.steer || 0 : angDiff(w.bang, w.ang)) > 0.09;
    let moved = 0;
    for (let i = 0; i < 4; i++) {
      const x = w.bx + c * L[i][0] - s * L[i][1], y = w.by + s * L[i][0] + c * L[i][1], o = q[i];
      if (!o) { q[i] = { x, y, seg: null }; continue; }
      const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
      if (d > 60) { o.x = x; o.y = y; o.seg = null; continue; }
      if (d < 3.5) continue;
      moved = Math.max(moved, d);
      const px = o.x, py = o.y;
      o.x = x; o.y = y;
      if (!G.settings.tracks || (i > 1 && !turning)) { o.seg = null; continue; }
      const rub = skid > 0.3 && i < 2, C = this.soil(x, y) || (rub ? this.C.skid : null);
      if (!C) { o.seg = null; continue; }
      const a = Math.atan2(dy, dx), e = o.seg, dark = rub ? 1.45 : 1, wd = w.motor ? (rub ? 2.5 : 1.9) : 1.3;
      // aynı doğrultuda uzayan iz tek parça kalır
      if (e && e.C === C && e.wd === wd && Math.abs(angDiff(e.a, a)) < 0.05 && Math.hypot(e.x1 - e.x0, e.y1 - e.y0) < 44 && e.live) { e.x1 = x; e.y1 = y; e.life = e.max; this.v++; continue; }
      if (e) e.live = false;
      const life = C[2] ? this.SNOW : this.LIFE;
      o.seg = { x0: px, y0: py, x1: x, y1: y, a, C, wd, k: dark, life, max: life, live: true };
      if (this.list.length >= (G.settings.gfxMobile ? 150 : 460)) this.list.shift();
      this.list.push(o.seg); this.v++;
    }
    if (moved > 0) this.dust(w, c, s, L, dt);
  },
  /* sürüklenen gövdenin toprakta bıraktığı iz (js/groundwork.js) */
  scuff(x, y, px, py, wd = 4.6) {
    const C = px === undefined || !G.settings.tracks ? null : this.soil(x, y);
    if (!C) return;
    if (this.list.length >= (G.settings.gfxMobile ? 150 : 460)) this.list.shift();
    this.list.push({ x0: px, y0: py, x1: x, y1: y, a: Math.atan2(y - py, x - px), C, wd, k: 0.8, life: this.LIFE, max: this.LIFE, live: false }); this.v++;
  },
  /* tekerlek tozu: hız ve kaymayla artar; çamurda ve patinajda topak, karda kar tozu, suda damla */
  dust(w, c, s, L, dt) {
    const v = w.vf !== undefined && w.rider ? Math.abs(w.vf) : w.spd || 0, slip = Math.max(w.skid || 0, w.spinW || 0);
    if (v < 16 && slip < 0.3) return;
    if (!Phys.on || (G.settings.gfxMobile && Math.random() < 0.5)) return;
    const W = G.world;
    for (const i of [0, 1]) {
      const x = w.bx + c * L[i][0] - s * L[i][1], y = w.by + s * L[i][0] + c * L[i][1], t = W.tileAtPx(x, y);
      if (isWaterT(t)) {
        const h = W.groundZ(x, y);
        for (let k = 0; k < 2 + v * 0.03; k++) Phys.bit({ x, y: h + 0.6, z: y, vx: -c * v * 0.3 + rnd(-16, 16), vy: rnd(18, 44) + v * 0.15, vz: -s * v * 0.3 + rnd(-16, 16), s: rnd(0.3, 0.6), c: [0.84, 0.92, 0.96], a: 0.8, k: 5, d: 1, floor: h - 0.3, tail: 0.02 });
        continue;
      }
      if (t === T.COBBLE || t === T.PAVE || t === T.ASPHALT || t === T.BRIDGE || t === T.PLANK) { if (slip > 0.4) Phys.dust(x, y, 1, 0.8, 0, 0, 0.16); continue; }
      const mud = t === T.MUD || t === T.SWAMP || (Juice.wet || 0) > 0.4;
      if (!mud) Phys.dust(x - c * 3, y - s * 3, (Math.random() < 0.25 + v * 0.006 ? 1 : 0) + (slip > 0.35 ? 2 : 0), 0.62 + v * 0.0035 + slip * 0.5, -c * v * 0.10, -s * v * 0.10, 0.17 + slip * 0.12);
      if (mud || slip > 0.45) { const C = Phys.soil(x, y) || [0.4, 0.3, 0.2], h = W.groundZ(x, y); Phys.dirt(x, h + 1.5, y, -c * (20 + v * 0.4), 34 + v * 0.2, -s * (20 + v * 0.4), mud ? 1 + (Math.random() < v * 0.01) : 2, 14, [C[0] * 0.55, C[1] * 0.5, C[2] * 0.45]); }
    }
  },
  update(dt, snowing) {
    const L = this.list;
    let n = 0;
    for (const e of L) { e.life -= e.C[2] ? dt * (1 + snowing * 4) : dt; if (e.life > 0) L[n++] = e; }
    L.length = n;
  },
  /* oluk: koyu şerit, bir yanında ince açık kenar (kabaran toprak) */
  draw(c, x0, y0, x1, y1) {
    if (!this.list.length) return;
    c.lineCap = 'butt';
    for (const e of this.list) {
      if (Math.max(e.x0, e.x1) < x0 || Math.min(e.x0, e.x1) > x1 || Math.max(e.y0, e.y1) < y0 || Math.min(e.y0, e.y1) > y1) continue;
      const a = e.C[1] * e.k * Math.min(1, e.life / (e.max * 0.5));
      if (a < 0.02) continue;
      const nx = -Math.sin(e.a), ny = Math.cos(e.a), ux = Math.cos(e.a) * 0.4, uy = Math.sin(e.a) * 0.4;
      c.strokeStyle = `rgba(${e.C[0]},${Math.min(0.85, a)})`; c.lineWidth = e.wd;
      c.beginPath(); c.moveTo(e.x0 - ux, e.y0 - uy); c.lineTo(e.x1 + ux, e.y1 + uy); c.stroke();
      c.strokeStyle = `rgba(255,244,220,${a * 0.30})`; c.lineWidth = 0.7;
      const o = e.wd / 2 + 0.55;
      c.beginPath(); c.moveTo(e.x0 + nx * o, e.y0 + ny * o); c.lineTo(e.x1 + nx * o, e.y1 + ny * o); c.stroke();
    }
  },
};
