'use strict';
/* ==========================================================
   FRONTIER'S END — yol olayları (G nesnesine eklenir; spawnEvent'ten başlar, js/systems.js)
   Kırda ve yolda karşına çıkan, dünyayı canlandıran rastgele olaylar:
   - Kaçırılan yolcu: haydutların sürdüğü açık kasalı bir arabanın kasasında bağlı bir yolcu, yanında bir iki atlı
     haydut. Yaklaşınca yolcu imdat diye bağırır. Çok yaklaşırsan ya da ateş edersen haydutlar saldırır, sürücü atları
     kamçılar. Sürücüyü vurup (ya da durmuş arabadan indirip) arabayı durdurursun, kasadaki yolcunun iplerini
     çözersin (iş tuşu): teşekkür eder, ödül verir, şerefin artar. Karışmazsan araba yoluna gider, gözden kaybolur.
   - Kamp ateşindeki yabancı (gece): yol kenarında çadırlı bir kampta ateş başında oturan yalnız yolcu seni çağırır.
     Ateşin başına oturunca sohbet eder; dört sonuçtan biri:
       * söylenti: efsane bir hayvanın ya da bilinmeyen bir yerin söylentisi haritaya işlenir;
       * takas: heybesinden bir şey satar (kimi zaman bir hazine haritası);
       * kahve ve hikâye: kahvesini paylaşır (yorgunluğun ve üşümen azalır, zaman geçer);
       * tuzak: arkadaşları karanlıktan çıkar, kendisi de silahını çeker.
   - Devrilmiş yük arabası (kasaba yakınında): yolun kenarında yan yatmış bir yük arabası, koşumlu iki at, yere
     saçılmış sandıklar ve yaralı sürücü. Sürücüye yardım edip arabayı doğrultursun (iş tuşu), sandıkları omzunla
     kasaya koyarsın: sürücü ödeme yapar, kasabaya gider. Ya da sandıkları açıp yağmalarsın (sürücü görürse suç).
   Olaylar saniyede bir izlenir (roadEvTick); oyuncu uzaklaşınca toplanır.
   ========================================================== */
const ROADEV = {
  FAR: 1500,                                    // oyuncu bu kadar uzaklaşınca olay toplanır (px)
  KID: { SPD: 48, ROAD: [300, 780], ESC: [1, 2], CALL: 340, ALARM: 170, PAY: [3, 8], HONOR: 10 },   // ROAD: arabanın önü; kasası ~40 px geride
  CAMP: { CALL: 180, SEAT: [3, 13], LOG: [-11, 3], TRAP: 0.22, RUMOR: 0.42, TRADE: 0.3, LINE: 2.6 },
  WRECK: { NEAR: 1100, ROAD: [270, 860], CRATES: [2, 4], PAY: [0.75, 1.25], HONOR: 6 },
};
// kamp ateşindeki yabancının heybesi: [eşya, fiyat katı]
const CAMP_TRADE = [['herbal_tonic', 0.8], ['antidote', 0.8], ['whiskey', 0.9], ['fine_coffee', 0.8], ['tobacco', 0.9], ['jerky', 0.8], ['cig_card', 1.2]];

const RoadEventSystems = {
  /* ---------------- ortak ---------------- */
  /* saniyede bir (spawnTick): olayları izle, bitenleri ve uzakta kalanları topla */
  roadEvTick() {
    const P = this.player;
    for (const ev of this.events) {
      if (ev.gone) continue;
      if (ev.type === 'kidnap') this.kidTick(ev);
      else if (ev.type === 'campfire') this.cfTick(ev);
      else if (ev.type === 'wreck') this.wrTick(ev);
      else if (ev.type === 'enc') this.encTick(ev);   // js/encounters.js
      else if (ev.type === 'wagon' && ev.pr && dist2(ev.x, ev.y, P.x, P.y) > 2500 * 2500) ev.pr.remove = true;
    }
    // liste büyümesin: biten ya da çok uzakta kalan olaylar atılır (varlıkları zaten temizlenmiştir)
    this.events = this.events.filter(ev => !ev.gone && !(dist2(ev.x, ev.y, P.x, P.y) > 2600 * 2600 && (ev.done || !ev.type || !['kidnap', 'campfire', 'wreck', 'enc'].includes(ev.type))));
  },
  /* olay NPC'lerinin kendi davranışı (NPC.update'ten; true dönerse olağan davranış atlanır) */
  eventAI(e, dt) {
    const A = e.evAI;
    if (!A) return false;
    if (A.k === 'escort') return this.kidEscort(e, A, dt);
    if (A.k === 'race') return this.encRaceStep(e, A, dt);
    return false;
  },
  /* gece kampların ateşi (ışık ve ısı için): [x, y] */
  evFires() {
    const out = [];
    for (const ev of this.events) if (ev.camp && !ev.camp.remove) out.push([ev.camp.x, ev.camp.y]);
    return out;
  },
  /* olayın varlığını kaldır (oyuncunun omzundaki, eyerindeki ya da arabasındaki değilse) */
  evDrop(e) {
    if (!e || this.stowedAll().includes(e)) return;
    e.remove = true;
  },

  /* ---------------- kaçırılan yolcu ---------------- */
  /* oyuncunun önündeki yol noktalarından biri; araba oyuncudan uzaklaşan yöne gider: [yol, nokta, yön] */
  kidRoad() {
    const P = this.player, W = this.world, K = ROADEV.KID, fa = P.riding ? P.riding.ang : P.ang, fx = Math.cos(fa), fy = Math.sin(fa);
    const cands = [];
    for (const r of W.roads) {
      if (r.spur || r.pts.length < 8) continue;
      for (let i = 2; i < r.pts.length - 2; i++) {
        const [x, y] = r.pts[i];
        if (Math.abs(x - P.x) > K.ROAD[1] || Math.abs(y - P.y) > K.ROAD[1]) continue;
        const d = Math.hypot(x - P.x, y - P.y);
        if (d < K.ROAD[0] || d > K.ROAD[1] || W.townAt(x, y, 14) || this.onScreenResident({x,y}, 155)) continue;   // kasabaya yakın değil (12 karoda geri döner)
        if (((x - P.x) * fx + (y - P.y) * fy) / d < -0.2) continue;   // arkada değil
        if (this.ents.some(o => o.kind === 'wagon' && !o.remove && dist2(o.x, o.y, x, y) < 120 * 120)) continue;
        const a = r.pts[i + 1], b = r.pts[i - 1];
        cands.push([r, i, dist2(a[0], a[1], P.x, P.y) > dist2(b[0], b[1], P.x, P.y) ? 1 : -1]);
      }
    }
    return cands.length ? pick(cands) : null;
  },
  evKidnap(ev) {
    const R = this.kidRoad();
    if (!R) return false;
    const [r, i, dir] = R, K = ROADEV.KID;
    const w = new Wagon(r, i, dir, false);
    const drv = new NPC(w.x, w.y, 'bandit', {});
    w.kidnap = ev; w.event = ev; w.open = true; w.cargo = false; w.crates = []; w.max = K.SPD; w.body = '#5a3e28';
    w.name = Tr('Haydutların Arabası');
    w.driver = { look: drv.look, name: drv.name, bandit: true };
    // kasadaki bağlı yolcu (dünyada değil, arabanın yükü)
    const c = new NPC(w.bx, w.by, 'traveler', { sex: chance(0.5) ? 'f' : 'm', money: rnd(1, 4) });
    c.state = 'tied'; c.tieT = 1e9; c.wrig = 0; c.event = ev; c.eventType = 'captive';
    w.load.push(c);
    this.addEnt(w);
    // atlı haydutlar arabanın iki yanında
    ev.esc = [];
    const n = rndi(K.ESC[0], K.ESC[1]);
    for (let k = 0; k < n; k++) {
      const side = k ? -1 : 1, cs = Math.cos(w.bang), sn = Math.sin(w.bang);
      const p = this.findSpawnPos(w.bx - cs * 6 - sn * side * 16, w.by - sn * 6 + cs * side * 16, 0, 20);
      if (!p) continue;
      const b = new NPC(p[0], p[1], 'bandit', { hostile: true, mounted: true, money: rnd(2, 7), weapon: chance(0.5) ? 'repeater' : 'cattleman' });
      b.aggro = false; b.event = ev; b.evAI = { k: 'escort', w, side }; b.ang = w.ang;
      this.addEnt(b); ev.esc.push(b);
    }
    Object.assign(ev, { w, cap: c, st: 'go', x: w.x, y: w.y });
    return true;
  },
  /* atlı haydut arabanın yanında, biraz geride gider; saldırıya geçince olağan çatışma davranışı */
  kidEscort(e, A, dt) {
    const ev = e.event, w = A.w;
    if (e.aggro || e.dead || e.bound || !ev || ev.st !== 'go' || !w || w.remove) { e.evAI = null; return false; }
    const c = Math.cos(w.bang), s = Math.sin(w.bang), tx = w.bx - c * 6 - s * A.side * 16, ty = w.by - s * 6 + c * A.side * 16;
    const d = Math.hypot(tx - e.x, ty - e.y), a = d > 6 ? Math.atan2(ty - e.y, tx - e.x) : w.ang;
    e.ang = turnTo(e.ang, a, dt * 4);
    const sp = d > 6 ? Math.min(150, (w.spd || 0) + d * 1.6) : (w.spd || 0);
    if (sp > 1) e.walk(dt, sp, a); else e.mv = 0;
    return true;
  },
  kidTick(ev) {
    const P = this.player, w = ev.w, K = ROADEV.KID;
    if (!w || w.remove) { this.kidEnd(ev); return; }
    ev.x = w.x; ev.y = w.y;
    const d = Math.hypot(w.x - P.x, w.y - P.y), inCart = ev.cap && w.load.includes(ev.cap);
    if (ev.st === 'go') {
      if (!ev.called && d < K.CALL && this.los(w.bx, w.by, P.x, P.y)) {   // bağırışı duyarsın (araba ekranın biraz dışında olabilir)
        ev.called = true;
        Bubbles.add(w, sayPick([Tr('İmdat! Kurtarın beni!'), Tr('Yardım edin! Beni kaçırıyorlar!'), Tr('Hey! Buraya! Yardım edin!')]), 3);
        UI.feed(Tr('⚠ Haydutlar birini kaçırıyor!'), 'warn');
      }
      const near = d < K.ALARM || ev.esc.some(b => !b.dead && dist2(b.x, b.y, P.x, P.y) < K.ALARM * K.ALARM);
      const hit = !w.driver || ev.esc.some(b => b.dead || b.bound || b.aggro || b.hp < b.maxHp);
      if (near || hit) this.kidAlarm(ev);
      // kaçıranlar kasabaya girmez: kasabaya yaklaşan araba geri döner
      else if (w.driver && this.world.townAt(w.x, w.y, 12) && !(w.turnT > this.t)) { w.dir = -w.dir; w.turnT = this.t + 25; }
    }
    if (inCart && d > ROADEV.FAR) this.kidEnd(ev);
  },
  /* fark edildin ya da saldırdın: atlılar saldırır, sürücü atları kamçılar */
  kidAlarm(ev) {
    if (!ev || ev.st !== 'go') return;
    ev.st = 'fight';
    const P = this.player, w = ev.w;
    for (const b of ev.esc) if (!b.dead && !b.bound) { b.evAI = null; this.senseAlert(b, { x: P.x, y: P.y }, 'see'); }
    if (w && w.driver && !w.remove) { w.panicT = 40; Bubbles.add(w, sayPick([Tr('Deh! Deh! Kamçıla şunları!'), Tr('Hızlan! Peşimizde biri var!'), Tr('Deh! Kaçıyoruz!')]), 2.5); }
    if (w && ev.cap && w.load.includes(ev.cap)) setTimeout(() => { if (!w.remove && w.load.includes(ev.cap)) Bubbles.add(w, sayPick([Tr('Buradayım! Kasadayım!'), Tr('Durdurun şu arabayı!')]), 2.5); }, 1600);
  },
  /* kasadaki yolcunun iplerini çöz: kasanın yanına iner, teşekkür eder, ödül verir */
  kidFree(ev) {
    const w = ev.w, c = ev.cap, P = this.player, K = ROADEV.KID;
    const k = w ? w.load.indexOf(c) : -1;
    if (k < 0) return;
    w.load.splice(k, 1);
    const toP = Math.atan2(P.y - w.by, P.x - w.bx), side = w.bang + (Math.cos(toP - w.bang - Math.PI / 2) >= 0 ? Math.PI / 2 : -Math.PI / 2);
    const [x, y] = this.fallSpot(w.bx, w.by, side, WAGON_HW + 6, P);
    this.placeDown(c, x, y);
    c.recover();
    c.state = 'idle'; c.t = 6; c.ang = Math.atan2(P.y - y, P.x - x); c.home = { x, y, r: 30 };
    c.eventType = 'freed'; c.keep = false;
    ev.st = 'freed'; ev.done = true;
    w.owner = 'player';   // haydutların arabası: sürmek suç sayılmaz
    Audio_.play('rope', { x, y });
    setTimeout(() => {
      if (c.dead) return;
      c.say(sayPick([Tr('Tanrı seni korusun! Beni nereye götürdüklerini bilmiyordum bile.'), Tr('Hayatımı kurtardın, yabancı. Al, bu senin.'), Tr('Ellerim uyuşmuş... Sağ ol. Bunu kabul et lütfen.')]), 3.4);
      this.earn(Math.round(rnd(K.PAY[0], K.PAY[1]) * 4) / 4, Tr('Kurtarma'));
      if (chance(0.35)) P.addItem(pick(['gold_ring', 'pocket_watch', 'necklace']));
      this.addHonor(K.HONOR); this.stat('rescued', 1); this.stat('helped', 1); this.skillXp('charisma', 6);
    }, 700);
  },
  /* olay bitti: araba yolcuyla birlikte gözden kayboldu ya da oyuncu uzaklaştı */
  kidEnd(ev) {
    ev.gone = true; ev.done = true;
    const w = ev.w;
    if (ev.cap && w && w.load.includes(ev.cap)) {
      if (ev.called && ev.st !== 'freed') UI.feed(Tr('Kaçıranlar yolcuyla birlikte gözden kayboldu.'));
      w.load.splice(w.load.indexOf(ev.cap), 1);
      if (w.rider !== this.player) w.remove = true;
    }
    for (const b of ev.esc || []) if (!b.dead && !b.aggro && !b.bound) this.evDrop(b);
  },
  /* haydutların arabası için eylemler (yolcu kasadayken); null: olağan araba eylemleri */
  kidWagonActs(w) {
    const ev = w.kidnap;
    if (!ev || !ev.cap || !w.load.includes(ev.cap)) return null;
    const acts = [];
    if (w.driver) {
      if (w.spd <= 30) acts.push({ n: Tr('Sürücüyü İndir'), hold: 0.5, fn: () => { w.throwDriver(this.player); this.kidAlarm(ev); } });
    } else if (w.spd < 12) acts.push({ n: Tr('İplerini Çöz'), hold: 1.2, kneel: 'work', fn: () => this.kidFree(ev) });
    return acts;
  },

  /* ---------------- kamp ateşindeki yabancı ---------------- */
  /* kampın yeri boş mu: ateş, kütük, çadır ve oyuncunun oturacağı yer */
  cfFree(x, y) {
    const W = this.world, C = ROADEV.CAMP;
    if (W.blocked(x, y, 8) || W.blocked(x + C.LOG[0], y + C.LOG[1], 5) || W.blocked(x + 16, y - 9, 9) || W.blocked(x + C.SEAT[0], y + C.SEAT[1], 5) || W.isWaterPx(x, y) || W.indoorPx(x, y)) return false;
    if (W.railNear(x, y, 96)) return false;   // demiryolunun üstüne ya da dibine kurulmaz
    // yolun üstüne değil, kenarına kurulur (yol, köprü, döşeli zemin)
    for (const [dx, dy] of [[0, 0], [C.LOG[0], C.LOG[1]], [16, -9], [C.SEAT[0], C.SEAT[1]], [-14, -10], [26, 6]]) {
      const t = W.tileAtPx(x + dx, y + dy);
      if (t === T.ROAD || t === T.BRIDGE || t === T.TOWN || isStoneT(t)) return false;
    }
    // ağaç, çalı ya da kaya dibine kurulmaz: ateşin başında oturanlar görünsün (ağacın tacı gövdesinin üstüne taşar)
    const tx0 = Math.max(0, (x - 30) >> 4), tx1 = Math.min(WW - 1, (x + 36) >> 4), ty0 = Math.max(0, (y - 30) >> 4), ty1 = Math.min(WH - 1, (y + 48) >> 4);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const o = W.obj[W.idx(tx, ty)];
      if (o && (SOLID_O[o] || TRUNK_O[o] || o === O.BUSH || o === O.DRYBUSH || o === O.ROCK || o === O.BOULDER)) return false;
    }
    return true;
  },
  evCampfire(ev) {
    const P = this.player, W = this.world, C = ROADEV.CAMP, fa = P.riding ? P.riding.ang : P.ang, fx = Math.cos(fa), fy = Math.sin(fa);
    const ok = (x, y) => !this.onScreenResident({x,y},110) && !W.townAt(x, y, 8) && this.cfFree(x, y) && !W.pois.some(q => dist2(q.x, q.y, x, y) < 200 * 200);
    let pos = null;
    // yol kenarı: oyuncunun önündeki yol noktalarından birinin 44–72 px yanı
    const rs = [];
    for (const r of W.roads) for (let i = 1; i < r.pts.length - 1; i += 2) {
      const [x, y] = r.pts[i];
      if (Math.abs(x - P.x) > 440 || Math.abs(y - P.y) > 440) continue;
      const d = Math.hypot(x - P.x, y - P.y);
      if (d >= 280 && d <= 440 && ((x - P.x) * fx + (y - P.y) * fy) / d > -0.2) rs.push([r, i]);
    }
    for (let k = 0; k < 30 && rs.length && !pos; k++) {
      const [r, i] = rs[Math.floor(Math.random() * rs.length)], a = r.pts[i - 1], b = r.pts[i + 1];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), off = rnd(44, 72) * (chance(0.5) ? 1 : -1);
      const x = r.pts[i][0] - Math.sin(ang) * off, y = r.pts[i][1] + Math.cos(ang) * off;
      if (ok(x, y)) pos = [x, y];
    }
    // yakında yol yoksa: önde açık bir yer
    for (let k = 0; k < 40 && !pos; k++) {
      const a = fa + rnd(-1.1, 1.1), r = rnd(280, 440);
      const p = this.findSpawnPos(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, 0, 60);
      if (p && ok(p[0], p[1])) pos = p;
    }
    if (!pos) return false;
    const [x, y] = pos;
    const camp = new Camp(x, y);
    camp.stranger = ev; camp.event = ev;
    this.addEnt(camp);
    const s = new NPC(x + C.LOG[0], y + C.LOG[1], 'stranger', { state: 'sit', money: rnd(2, 8), weapon: 'cattleman', look: Object.assign(randomLook(chance(0.85) ? 'm' : 'f'), { coatLen: 1 }) });
    s.ang = 0; s.event = ev; s.eventType = 'campfire'; s.home = { x: s.x, y: s.y, r: 4 };
    this.addEnt(s);
    const d = { x0: x + 8, y0: y - 16, x1: x + 24, y1: y - 2 };   // çadır
    W.dyn.push(d); W.pathVer++;
    Object.assign(ev, { camp, s, dyn: d, x, y, st: 'wait' });
    return true;
  },
  cfTick(ev) {
    const P = this.player, s = ev.s, d = Math.hypot(ev.x - P.x, ev.y - P.y);
    if (d > ROADEV.FAR) { this.cfEnd(ev); return; }
    if (ev.st === 'wait' && !ev.greeted && s && !s.dead && d < ROADEV.CAMP.CALL && this.los(s.x, s.y, P.x, P.y)) {
      ev.greeted = true;
      s.lookAt = Math.atan2(P.y - s.y, P.x - s.x);
      s.say(sayPick([Tr('Hey yabancı! Ateşe buyur, kahve yeni demlendi.'), Tr('Gece soğuk, dostum. Gel, otur biraz.'), Tr('Yalnız yolculuk zordur. Ateşime buyur.')]), 3.2);
    }
  },
  cfEnd(ev) {
    ev.gone = true; ev.done = true;
    const P = this.player;
    if (P.sitAt && P.sitAt.ev === ev) this.campStand();
    if (ev.camp) ev.camp.remove = true;
    if (ev.s && !(ev.s.aggro && !ev.s.dead)) this.evDrop(ev.s);
    if (ev.dyn) { this.world.dyn = this.world.dyn.filter(q => q !== ev.dyn); this.world.pathVer++; }
  },
  /* yabancının ve kampın eylemleri */
  cfActs(ev) {
    const s = ev.s;
    if (!s || s.dead || s.hostile || ev.st === 'trap') return [];
    if (ev.tale) return this.taleCampActs(ev);   // hikâyenin yabancısı (js/tale.js)
    const P = this.player, sat = P.sitAt && P.sitAt.ev === ev;
    const acts = [sat ? { n: Tr('Kalk'), fn: () => this.campStand() } : { n: Tr('Ateşin Başına Otur'), fn: () => this.cfSit(ev) }];
    if (ev.offer && !ev.offer.sold) acts.push({ n: Tr`Satın Al: ${ITEMS[ev.offer.id].n} (${fmtMoney(ev.offer.price)})`, fn: () => this.cfBuy(ev) });
    return acts;
  },
  /* ateşin başına otur: oyuncu ateşin güneyinde yere oturur; ilk oturuşta sohbet ve sonucu */
  cfSit(ev) {
    const P = this.player, c = ev.camp, s = ev.s, C = ROADEV.CAMP;
    if (!c || !s || s.dead || s.hostile) return;
    if (P.riding) { UI.feed(Tr('Önce atından in.'), 'warn'); return; }
    if (P.carry) { UI.feed(Tr('Önce taşıdığını bırak.'), 'warn'); return; }
    const sx = c.x + C.SEAT[0], sy = c.y + C.SEAT[1];
    const x0 = P.x, y0 = P.y; P.x = sx; P.y = sy; P.vx = P.vy = 0; P.crouch = false; P.aiming = false; Juice.stepFrom(P, x0, y0, P.ang, 'walk');   // yerine yürüyüp oturur
    P.ang = Math.atan2(c.y - sy, c.x - sx);
    P.sitAt = { x: sx, y: sy, ang: P.ang, ev };
    s.lookAt = Math.atan2(sy - s.y, sx - s.x);
    if (ev.res) {
      s.say(sayPick([Tr('Ateş iyi geliyor, değil mi?'), Tr('Gece uzun. Acelen yoksa otur.'), Tr('Kahve bitti ama ateş hâlâ sıcak.')]), 2.6);
      if (ev.offer && !ev.offer.sold) setTimeout(() => { if (P.sitAt && P.sitAt.ev === ev && !ev.offer.sold) this.cfTradeMenu(ev); }, 900);
      return;
    }
    // sohbet (yarıda kalktıysan baştan); sonucu bir kez belirlenir
    ev.st = 'talk';
    this.cfTalk(ev, ev.kind || (ev.kind = this.cfPick()));
  },
  /* sohbetin sonucu: tuzak, söylenti, takas ya da kahve */
  cfPick() {
    const C = ROADEV.CAMP, r = Math.random();
    return r < C.TRAP ? 'trap' : r < C.TRAP + C.RUMOR ? 'rumor' : r < C.TRAP + C.RUMOR + C.TRADE ? 'trade' : 'coffee';
  },
  /* sohbet: sırayla altyazı satırları; oyuncu kalkarsa kesilir. Son satırdan sonra sonucu */
  cfTalk(ev, kind) {
    const P = this.player, s = ev.s, L = ROADEV.CAMP.LINE;
    const lines = [['S', pick([Tr('Kahve? Acı ama sıcak.'), Tr('Al, kupayı tut. Isıtır.'), Tr('Bu saatte yolda olan ya kaçar ya kovalar. Sen hangisisin?')])],
      ['P', pick([Tr('Sağ ol.'), Tr('Biraz ısınsam fena olmaz.'), Tr('Ne kaçarım ne kovalarım. Yoldayım işte.')])]];
    if (kind === 'trap') lines.push(['S', Tr('Ateş insanı rahatlatır... Fazla rahatlatır.')], ['S', Tr('Kusura bakma, yabancı. Bu gece şansın yaver gitmedi.')]);
    else if (kind === 'rumor') lines.push(['S', pick([Tr('Bu yollarda çok dolaştım. Kulağım çok şey duydu.'), Tr('Sana bir şey anlatayım, kimseye söyleme ama.')])]);
    else if (kind === 'trade') lines.push(['S', pick([Tr('Heybem ağır, yolum uzun. Belki işine yarayacak bir şey vardır.'), Tr('Benimle iş yapar mısın? Fazlam var, param az.')])]);
    else lines.push(['S', pick([Tr('Otuz yıldır bu yollardayım. Her gece başka bir ateş, başka bir gökyüzü.'), Tr('Bir zamanlar bir çiftliğim vardı. Kuraklık aldı. Şimdi yol benim evim.')])], ['S', pick([Tr('Kahven bitince yine doldururum. Acele etme.'), Tr('Yıldızlara bak. Bunu hiçbir kasaba veremez.')])]);
    const name = s.name, tok = ev.tok = (ev.tok || 0) + 1;   // kalkıp yeniden oturunca eski sohbet zinciri durur
    let k = 0;
    const next = () => {
      if (ev.tok !== tok) return;
      if (!P.sitAt || P.sitAt.ev !== ev || s.dead || s.hostile) { if (ev.st === 'talk') ev.st = 'wait'; return; }
      if (UI.isModal()) { setTimeout(next, 300); return; }   // menü ya da duraklatma açıkken sohbet bekler
      if (k < lines.length) {
        const [who, text] = lines[k++];
        if (who === 'P') UI.subtitle(P.name, text, L, true); else { UI.subtitle(name, text, L); s.say(text, L); }
        setTimeout(next, L * 1000);
        return;
      }
      ev.st = 'done'; ev.res = true;
      this.cfResult(ev, kind);
    };
    next();
  },
  cfResult(ev, kind) {
    const P = this.player, s = ev.s;
    if (kind === 'trap') { this.cfTrap(ev); return; }
    if (kind === 'rumor') {
      const r = this.cfRumor();
      if (r) {
        UI.subtitle(s.name, r.say, 3.4); s.say(r.say, 3.4);
        if (r.help) UI.help(r.help, 9); else UI.feed(r.feed);
        this.stat('rumors', 1);
        return;
      }
      kind = 'trade';   // anlatacak söylenti kalmadıysa heybesini açar
    }
    if (kind === 'trade') {
      const o = this.cfOffer();
      ev.offer = o;
      const say = o.id === 'treasure_map' ? Tr`Ölü bir madencinin üstünden çıktı bu harita. Ne işe yarar bilmem; ${fmtMoney(o.price)}, senin olsun.`
        : Tr`Heybemde fazladan ${ITEMS[o.id].n} var. ${fmtMoney(o.price)} versen yeter.`;
      UI.subtitle(s.name, say, 3.4); s.say(say, 3.4);
      setTimeout(() => { if (P.sitAt && P.sitAt.ev === ev && !o.sold && s.grateful) this.cfTradeMenu(ev); }, 900);
      return;
    }
    // kahve ve hikâye: yorgunluk ve üşüme azalır, biraz zaman geçer
    P.energy = Math.min(100, P.energy + 10);
    if (typeof P.deCore === 'number') P.deCore = Math.min(100, P.deCore + 15);
    P.warmBuff = Math.max(P.warmBuff || 0, 240);
    this.advanceClock(20);
    UI.feed(Tr('☕ Kahve ve sohbet: yorgunluğun azaldı, ısındın.'));
    this.addHonor(1); this.skillXp('charisma', 2);
  },
  /* söylenti: önce duyulmamış bir efsane; yoksa yakındaki bilinmeyen bir yer (harita: soru işareti). Anlatacak bir şey
     kalmadıysa null */
  cfRumor() {
    const lg = typeof this.legendRumor === 'function' ? this.legendRumor() : null;
    if (lg) return { say: Tr('Avcılar bir addan söz ediyor. Ben gördüm demiyorum ama duydum.'), help: lg + ' ' + Tr('Haritanda arama çemberi olarak işaretlendi.') };
    const P = this.player, W = this.world;
    const unk = W.pois.filter(p => (p.kind === 'landmark' || p.kind === 'camp') && !p.gone && !this.discovered.has(p.id) && !this.rumored.has(p.id) && dist2(p.x, p.y, P.x, P.y) < 3600 * 3600);
    if (!unk.length) return null;
    const p = pick(unk);
    this.rumored.add(p.id);
    const where = dirWord(p.x - P.x, p.y - P.y);
    return p.kind === 'camp' ? { say: Tr`Duydum ki ${where} bir haydut kampı varmış. Benden duymuş olma.`, feed: Tr`🗺 Söylenti: ${where} bir haydut kampı (haritanda işaretlendi).` }
      : { say: Tr`Duydum ki ${where} ${p.n} diye bir yer varmış. Pek bilen yoktur.`, feed: Tr`🗺 Söylenti: ${p.n} haritanda işaretlendi.` };
  },
  /* heybeden bir eşya: hazine haritası yoksa kimi zaman bir harita */
  cfOffer() {
    if (!this.treasure && !this.player.has('treasure_map') && chance(0.4)) return { id: 'treasure_map', price: 3 };
    const [id, k] = pick(CAMP_TRADE), base = ITEMS[id].p || 0.5;
    return { id, price: Math.max(0.25, Math.round(base * k * 4) / 4) };
  },
  cfTradeMenu(ev) {
    const o = ev.offer;
    if (!o || o.sold) return;
    UI.menu({ title: Tr('Yolcunun Heybesi'), cls: 'small', wallet: true, items: [
      { html: `<p>${ITEMS[o.id].i || ''} <b>${ITEMS[o.id].n}</b> — ${fmtMoney(o.price)}</p><p class="dim">${ITEMS[o.id].d || ''}</p>` },
      { label: Tr`Satın Al (${fmtMoney(o.price)})`, fn: () => { if (this.cfBuy(ev)) UI.closeAll(); } },
      { label: Tr('Hayır, sağ ol'), fn: () => UI.closeAll() },
    ] });
  },
  cfBuy(ev) {
    const o = ev.offer, P = this.player, s = ev.s;
    if (!o || o.sold || !this.spend(o.price)) return false;
    o.sold = true;
    P.addItem(o.id);
    if (o.id === 'treasure_map' && !this.treasure) { this.makeTreasure(); UI.help(Tr('Hazine haritası çantanda.'), 7); }
    Audio_.ui('cash');
    if (s && !s.dead) s.say(sayPick([Tr('Hayrını gör.'), Tr('İyi yolculuklar, yabancı.'), Tr('Bereketli olsun.')]), 2.4);
    this.skillXp('trade', 2);
    return true;
  },
  /* tuzak: oyuncu kalkar; yabancı silahını çeker, karanlıktan arkadaşları çıkar */
  cfTrap(ev) {
    const P = this.player, c = ev.camp, s = ev.s;
    this.campStand();
    ev.st = 'trap';
    if (s && !s.dead) {
      s.state = 'idle'; s.t = 0; s.role = 'bandit'; s.hostile = true; s.eventType = null; s.weapon = s.weapon || 'cattleman';
      this.senseAlert(s, { x: P.x, y: P.y }, 'see');
    }
    const n = rndi(2, 3);
    for (let k = 0; k < n; k++) {
      const a = rnd(0, Math.PI * 2), p = this.findSpawnPos(c.x + Math.cos(a) * 130, c.y + Math.sin(a) * 130, 0, 40);
      if (!p) continue;
      const b = new NPC(p[0], p[1], 'bandit', { hostile: true, money: rnd(1, 6), weapon: pick(['cattleman', 'repeater']) });
      b.event = ev; this.addEnt(b);
      this.senseAlert(b, { x: P.x, y: P.y }, 'see');
    }
    UI.feed(Tr('⚠ Tuzak! Karanlıktan silahlı adamlar çıktı.'), 'warn');
  },
  /* ateşin başından kalk */
  campStand() {
    const P = this.player;
    if (!P.sitAt) return;
    if (P.sitAt.ev && P.sitAt.ev.bath) { this.bathEnd(false); return; }   // küvetten kalkar (js/hotel.js)
    if (P.sitAt.ev && P.sitAt.ev.rest) this.restStand(P.sitAt.ev);   // oturup bekleme (js/restcine.js): oturduğu yerin önüne kalkar
    P.sitAt = null;
    Juice.rise(P, 0.5, 0, { k0: 0.45, a0: P.ang + Math.PI });   // oturuştan kalkış (yüzü ateşe dönük kalır)
  },

  /* ---------------- devrilmiş yük arabası ---------------- */
  /* yakında bir kasaba var mı (olay kasabanın çevresinde çıkar) */
  wreckNear() {
    const P = this.player, t = this.nearestTown(P.x, P.y);
    return !!t && Math.hypot(t.cx - P.x, t.cy - P.y) < ROADEV.WRECK.NEAR + Math.max(t.w || 0, t.h || 0) * TS / 2;
  },
  evWreck(ev) {
    const P = this.player, W = this.world, K = ROADEV.WRECK, t = this.nearestTown(P.x, P.y);
    if (!t) return false;
    const cands = [];
    for (const r of W.roads) for (let i = 1; i < r.pts.length - 1; i++) {
      const [x, y] = r.pts[i];
      if (Math.abs(x - P.x) > K.ROAD[1] || Math.abs(y - P.y) > K.ROAD[1]) continue;
      const d = Math.hypot(x - P.x, y - P.y);
      if (d < K.ROAD[0] || d > K.ROAD[1] || W.townAt(x, y, 5)) continue;
      cands.push([r, i]);
    }
    for (let tries = 0; tries < 8 && cands.length; tries++) {
      const [r, i] = cands.splice(Math.floor(Math.random() * cands.length), 1)[0];
      const [x0, y0] = r.pts[i], q = r.pts[i + 1], a0 = Math.atan2(q[1] - y0, q[0] - x0);
      // araba yolun kenarına yan yatmış (yola paralel, eksene oturur: çarpışma kutusu düzgün)
      const ang = Math.abs(Math.cos(a0)) > Math.abs(Math.sin(a0)) ? (Math.cos(a0) > 0 ? 0 : Math.PI) : (Math.sin(a0) > 0 ? Math.PI / 2 : -Math.PI / 2);
      const side = chance(0.5) ? 1 : -1, bx = x0 - Math.sin(ang) * 16 * side, by = y0 + Math.cos(ang) * 16 * side;
      const c = Math.cos(ang), s = Math.sin(ang), hx = bx + c * (WAGON_OFF + WAGON_HITCH), hy = by + s * (WAGON_OFF + WAGON_HITCH);
      const ok = (x, y, rr) => !W.blocked(x, y, rr) && !W.isWaterPx(x, y) && !W.indoorPx(x, y);
      if (this.onScreenResident({x:bx,y:by}, 120)) continue;
      if (!ok(bx, by, 10) || !ok(bx + c * 18, by + s * 18, 8) || !ok(bx - c * 18, by - s * 18, 8) || !ok(hx, hy, 8)) continue;
      const spill = chance(0.5) ? 1 : -1, cps = this.wrCratePos(bx, by, ang, spill, rndi(K.CRATES[0], K.CRATES[1]));
      if (cps.length < K.CRATES[0]) continue;   // sandıkların döküleceği yer yok
      return this.wrSpawn(ev, bx, by, ang, t, spill, cps);
    }
    return false;
  },
  /* saçılmış sandıkların yerleri: arabanın açık kasasının döküldüğü yanda (yer yoksa öbür yanda) */
  wrCratePos(bx, by, ang, side, n) {
    const W = this.world, c = Math.cos(ang), s = Math.sin(ang), out = [];
    for (let k = 0; k < 24 && out.length < n; k++) {
      const sd = k < 16 ? side : -side, along = rnd(-20, 20), off = sd * rnd(19, 36);
      const x = bx + c * along - s * off, y = by + s * along + c * off;
      if (W.blocked(x, y, 5) || W.isWaterPx(x, y) || W.indoorPx(x, y) || out.some(q => dist2(q[0], q[1], x, y) < 13 * 13)) continue;
      out.push([x, y]);
    }
    return out;
  },
  wrSpawn(ev, bx, by, ang, town, side, cps) {
    const W = this.world, c = Math.cos(ang), s = Math.sin(ang);
    const prop = new Prop(bx, by, 'wreck', { ang, col: pick(['#7a5436', '#6a4a2e']) });
    prop.event = ev; prop.hc = [pick(HORSE_BREEDS.morgan.cols), pick(HORSE_BREEDS.tennessee.cols)];
    this.addEnt(prop);
    // çarpışma: yan yatmış gövde (eksene oturmuş dikdörtgen)
    const hl = WAGON_HL + 3, hw = 9, ax = Math.abs(c) > 0.5;
    const dyn = ax ? { x0: bx - hl, y0: by - hw, x1: bx + hl, y1: by + hw } : { x0: bx - hw, y0: by - hl, x1: bx + hw, y1: by + hl };
    W.dyn.push(dyn); W.pathVer++;
    // saçılmış sandıklar
    const crates = [], out = prop.side = side;
    for (const [x, y] of cps) {
      const cr = new Crate(x, y, pick(['dry', 'flour', 'cloth', 'meds', 'drink']));
      cr.ang = rnd(-0.6, 0.6); cr.event = ev; cr.wreck = ev;
      this.addEnt(cr); crates.push(cr);
    }
    // yaralı sürücü arabanın yanında yerde
    // (sandıklardan ayrı dursun: yanına gelen ona yardım eder, sandığa değil)
    let dp = null;
    for (let k = 0; k < 12 && !dp; k++) {
      const q = this.findSpawnPos(bx - c * rnd(-14, 14) + s * out * 24, by - s * rnd(-14, 14) - c * out * 24, 0, 8 + k);
      if (q && !crates.some(cr => dist2(cr.x, cr.y, q[0], q[1]) < 20 * 20)) dp = q;
    }
    dp = dp || [bx + s * out * 24, by - c * out * 24];
    const d = new NPC(dp[0], dp[1], 'teamster', { state: 'hurt', money: rnd(1, 4) });
    d.event = ev; d.eventType = 'wreck'; d.home = { x: d.x, y: d.y, r: 20 };
    this.addEnt(d);
    setTimeout(() => { if (!d.dead && !ev.gone) d.say(sayPick([Tr('Ah... bacağım... Araba devrildi, yük her yere saçıldı!'), Tr('Biri yardım etsin! Tekerlek çukura girdi, araba yan yattı!')]), 3.2); }, 500);
    Object.assign(ev, { prop, dyn, crates, drv: d, town, st: 'wreck', x: bx, y: by, ang });
    return true;
  },
  wrTick(ev) {
    const P = this.player;
    if (ev.w && !ev.w.remove) { ev.x = ev.w.x; ev.y = ev.w.y; }
    if (Math.hypot(ev.x - P.x, ev.y - P.y) > ROADEV.FAR) { this.wrEnd(ev); return; }
    // başka yere götürülen sandık (kendi arabana, atına): yük eksik, sürücü ödemez
    if (ev.crates && ev.crates.length) {
      const keep = ev.crates.filter(q => !q.remove && (P.carry === q || this.ents.includes(q)));
      if (keep.length < ev.crates.length) { ev.crates = keep; ev.robbed = true; if (!keep.length && ev.st === 'righted') this.wrDone(ev); }
    }
  },
  wrEnd(ev) {
    ev.gone = true; ev.done = true;
    if (ev.prop) ev.prop.remove = true;
    if (ev.dyn) { this.world.dyn = this.world.dyn.filter(q => q !== ev.dyn); this.world.pathVer++; ev.dyn = null; }
    for (const cr of ev.crates || []) this.evDrop(cr);
    if (ev.drv) this.evDrop(ev.drv);
    if (ev.w && !ev.w.driver && ev.w.rider !== this.player) ev.w.remove = true;
  },
  /* sürücüyü ayağa kaldır: sargı ya da tonik varsa yarası sarılır (daha minnettar) */
  wrHelp(ev) {
    const d = ev.drv, P = this.player;
    if (!d || d.dead || ev.helped) return;
    const med = ['bandage', 'health_cure', 'herbal_tonic'].find(id => P.has(id));
    if (med) { P.removeItem(med); ev.dressed = true; }
    ev.helped = true;
    d.state = 'static'; d.t = 0;
    d.say(med ? Tr('Yaramı sardın, sağ ol. Şu arabayı doğrultmama da yardım eder misin?') : Tr('Sağ ol... Ayaktayım. Şu arabayı doğrultabilir miyiz?'), 3.2);
    this.addHonor(med ? 3 : 1);
  },
  /* arabayı doğrult: yan yatmış gövde kalkar, atlarıyla yolun kenarında sürücüsüz durur; sandıklar kasaya konabilir */
  wrRight(ev) {
    if (ev.st !== 'wreck' || !ev.prop) return;
    const W = this.world, p = ev.prop, c = Math.cos(ev.ang), s = Math.sin(ev.ang);
    const hx = p.x + c * (WAGON_OFF + WAGON_HITCH), hy = p.y + s * (WAGON_OFF + WAGON_HITCH);
    const w = new Wagon(null, 0, 1, false, { x: hx, y: hy, ang: ev.ang });
    w.driver = null; w.owner = 'npc'; w.cargo = false; w.open = true; w.crates = []; w.body = p.col; w.hc = p.hc;
    w.wreck = ev; w.event = ev; w.name = Tr('Yük Arabası');
    this.addEnt(w);
    p.remove = true; ev.prop = null;
    W.dyn = W.dyn.filter(q => q !== ev.dyn); W.pathVer++; ev.dyn = null;
    ev.w = w; ev.st = 'righted';
    Audio_.thud(0.6);
    for (let k = 0; k < 8; k++) this.parts.add('dust', p.x + rnd(-16, 16), p.y + rnd(-6, 6), rnd(-12, 12), rnd(-12, 4), 1.2, 3);
    this.fx.shake = Math.max(this.fx.shake, 2);
    const d = ev.drv;
    if (d && !d.dead) d.say(sayPick([Tr('İşte bu! Şimdi sandıkları kasaya koyalım.'), Tr('Sağlam kolların varmış. Yükü toplayalım.')]), 3);
    this.skillXp('strength', 3);
  },
  /* omuzdaki olay sandığını kasaya koy; hepsi yüklenince sürücü öder ve yoluna gider */
  wrStow(ev) {
    const w = ev.w, P = this.player, e = P.carry;
    if (!w || !e || e.wreck !== ev) return;
    if (!this.stowOnWagon(w)) return;
    ev.crates = ev.crates.filter(q => q !== e);
    ev.loaded = (ev.loaded || 0) + 1;
    if (!ev.crates.some(q => !q.remove)) this.wrDone(ev);
  },
  wrDone(ev) {
    if (ev.done) return;
    ev.done = true; ev.st = 'loaded';
    const d = ev.drv, w = ev.w, K = ROADEV.WRECK, n = ev.loaded || 0, ok = !!d && d.grateful;   // sürücü öldürüldüyse, kaçtıysa ödeyen de teşekkür eden de yok
    if (ok && n > 0 && !ev.robbed) {
      this.earn(Math.max(0.5, Math.round(n * rnd(K.PAY[0], K.PAY[1]) * 4) / 4), Tr('Yardım'));
      this.addHonor(K.HONOR); this.stat('helped', 1); this.skillXp('charisma', 4);
    }
    if (!ok || !w || w.remove) return;
    // Ashcombe yadigârı (js/heirlooms.js): ilk yardımda arabacı yıllardır boynunda taşıdığı madalyonu verir; bir kez
    // verildiyse bu olaydan bir daha çıkmaz
    if (n > 0 && !ev.robbed && this.heirFrom('road')) {
      d.say(Tr('Dur, al şunu. Yıllar önce yolda buldum; bana uğur getirmedi, belki sana getirir.'), 3.8);
      this.heirGive('hl_locket', Tr('Arabacı boynundaki zinciri çıkarıp avucuna armalı bir madalyon bıraktı.'));
    } else d.say(sayPick([Tr('Sağ ol dostum! Kasabaya gelirsen bir içki benden.'), Tr('Sen olmasan yük de araba da giderdi. Hakkını helal et.')]), 3.2);
    // sürücü koltuğa geçer, en yakın yoldan kasabaya gider (yol yoksa arabasının yanında kalır)
    setTimeout(() => {
      if (d.dead || d.remove || w.remove || w.rider) return;
      const R = this.wrRoadTo(w, ev.town);
      if (!R) return;
      w.driver = { look: d.look, name: d.name }; w.path = R[0].pts; w.pi = R[1]; w.dir = R[2]; w.owner = 'npc';
      d.remove = true; ev.drv = null;
      Bubbles.add(w, Tr('Deh!'), 1.6);
    }, 2600);
  },
  /* arabanın yakınındaki yoldan kasabaya giden yön: [yol, nokta, yön] */
  wrRoadTo(w, t) {
    let best = null, bd = 90 * 90;
    for (const r of this.world.roads) for (let i = 1; i < r.pts.length - 1; i++) {
      const p = r.pts[i], d2 = dist2(p[0], p[1], w.x, w.y);
      if (d2 < bd) { bd = d2; best = [r, i]; }
    }
    if (!best) return null;
    const [r, i] = best, a = r.pts[i + 1], b = r.pts[i - 1];
    const dir = !t ? 1 : dist2(a[0], a[1], t.cx, t.cy) < dist2(b[0], b[1], t.cx, t.cy) ? 1 : -1;
    return [r, i, dir];
  },
  /* sandığı aç (yağmala): içinden para ya da eşya; sürücü görürse suç */
  wrLoot(cr) {
    const ev = cr.wreck, P = this.player;
    if (!ev || cr.remove) return;
    cr.remove = true;
    ev.crates = (ev.crates || []).filter(q => q !== cr);
    const G0 = GOODS[cr.g];
    const items = { dry: ['beans', 'bread', 'coffee'], flour: ['bread'], cloth: [], meds: ['bandage', 'health_cure'], drink: ['whiskey'] }[cr.g] || [];
    const it = items.length && chance(0.75) ? pick(items) : null;
    if (it) P.addItem(it, rndi(1, 2));
    this.earn(Math.round(rnd(0.25, 0.6) * (G0 ? G0.p : 3) * 4) / 4, Tr('Yağma'));
    Audio_.thud(0.25);
    ev.robbed = true;
    const d = ev.drv;
    if (d && !d.dead && dist2(d.x, d.y, cr.x, cr.y) < 260 * 260 && this.los(d.x, d.y, cr.x, cr.y)) {
      this.crime('looting', cr.x, cr.y, d);
      this.addHonor(-4);
      d.say(sayPick([Tr('Hey! O benim yüküm! Hırsız!'), Tr('Yardım edeceğini sandım... Yağmacı!')]), 3);
    } else this.addHonor(-1);
    if (!ev.crates.some(q => !q.remove) && ev.st === 'righted') this.wrDone(ev);
  },
  /* oyuncunun yan yatmış arabanın gövdesine uzaklığı (gövde uzun: ortasına değil, boyuna ölçülür) */
  wrPoint(e) {
    const P = this.player, c = Math.cos(e.ang || 0), s = Math.sin(e.ang || 0);
    const u = clamp((P.x - e.x) * c + (P.y - e.y) * s, -WAGON_HL, WAGON_HL);
    return [e.x + c * u, e.y + s * u];
  },
  wrReach(e) { const q = this.wrPoint(e); return dist(this.player.x, this.player.y, q[0], q[1]); },
  /* yan yatmış arabanın eylemleri */
  wrPropActs(ev) {
    if (ev.st !== 'wreck') return [];
    const d = ev.drv, alone = !d || d.dead;
    if (!alone && !ev.helped) return [{ n: Tr('Sürücüye Yardım Et'), fn: () => this.wrHelp(ev) }];   // önce yaralı sürücü; arabayı birlikte doğrultursunuz
    return [{ n: Tr('Arabayı Doğrult'), hold: alone ? 4 : 2.5, kneel: 'work', fn: () => this.wrRight(ev) }];
  },
  /* doğrultulmuş arabanın eylemleri (sandıklar yüklenene dek; sürülemez) */
  wrWagonActs(w) {
    const ev = w.wreck;
    if (!ev || ev.done || w.driver) return null;
    return [{ n: Tr('Konuş'), fn: () => { const d = ev.drv; if (d && !d.dead) d.say(Tr('Sandıkları omzuna alıp kasaya koyabilir misin?'), 2.6); } }];
  },
  /* omuzda olay sandığı varken, doğrultulmuş arabanın yanında: kasaya koy (js/carry.js, carryInteraction) */
  wrCarryActs(e, acts) {
    const ev = e.wreck, w = ev && ev.w, P = this.player;
    if (!w || w.remove || ev.done || w.driver || ev.st !== 'righted') return;
    if (!w.circles().some(c => dist(c[0], c[1], P.x, P.y) < c[2] + 16)) return;
    acts.unshift({ n: Tr('Sandığı Kasaya Koy'), fn: () => this.wrStow(ev) });
  },
  /* sürücünün eylemleri */
  wrNpcActs(e) {
    const ev = e.event;
    if (!ev) return [];
    if (!ev.helped && e.state === 'hurt') return [{ n: Tr('Yardım Et'), fn: () => this.wrHelp(ev) }];
    return [{ n: Tr('Konuş'), fn: () => e.say(ev.done ? Tr('Kasabada görüşürüz, dostum.') : ev.st === 'righted' ? Tr('Sandıkları kasaya koyalım, hava kararmadan kasabaya varalım.') : Tr('Arabayı doğrultmama yardım eder misin?'), 2.8) }];
  },
};
