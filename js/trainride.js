'use strict';
/* ==========================================================
   FRONTIER'S END — trenle yolculuk (G nesnesine eklenir)
   Bilet alınınca oyuncu istasyondaki yolcu trenine biner. Tren rayda gerçekten yol alır: dünyadaki trenler gibi
   istasyonda bekler, düdük çalıp kalkar, hızlanır, varış durağına yaklaşınca yavaşlar ve durur. Oyuncu yolcu
   vagonunun içindedir (görünmez); kamera treni izler, zaman normal akar. Aktarmalı yolculukta hatlar uç uca eklenir.
   E basılı tutulunca kısa bir tren sinematiği oynar (js/storycine.js trip_train) ve kalan yolun süresi kadar zaman
   geçip varılır. Raylar bağlı değilse (ayrı hat) yolculuk doğrudan sinematikle olur.
   Rota üstündeki hatların kendi trenleri yolculuk boyunca kenara alınır (aynı rayda iki tren üst üste binmesin);
   yolculuk treni varıştan sonra istasyonda bir süre durur, gözden çıkınca kaldırılır ve hatların trenleri geri gelir.
   Yolculuk kayda yazılır; yüklenince kaldığı yerden sürer.
   ========================================================== */
const TRAIN_RIDE = {
  SPD: 95,          // seyir hızı (px/sn; Train.update'teki trenlerle aynı)
  BOARD: 3,         // binişte istasyonda bekleme (sn): düdük çalınca kalkar
  SKIP: 1,          // yolu atlamak için E'yi basılı tutma süresi (sn)
  CAR: 2,           // oyuncunun oturduğu vagon (ilk yolcu vagonu)
  KEEP: 20,         // varıştan sonra yolculuk treni gözden çıkınca en erken bu kadar sn sonra kaldırılır (en geç 90 sn)
};

const TrainRideSystems = {
  /* İki istasyon arasındaki ray yolu: hatların ardışık durakları üzerinden en kısa yol (aktarmalı da olur).
     Döner: Train'in yürüyebileceği bir hat { pts, cum, len, stops, lines } ya da null (raylar bağlı değil) */
  railRoute(A, B) {
    if (!A || !B || A === B || !this.world) return null;
    const adj = new Map(), edge = (a, b, w, seg) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push({ b, w, seg }); };
    for (const line of this.world.lines) for (let k = 0; k < line.stops.length - 1; k++) {
      const s0 = line.stops[k], s1 = line.stops[k + 1], w = Math.abs(s1.d - s0.d);
      edge(s0.town, s1.town, w, [line, s0.i, s1.i]); edge(s1.town, s0.town, w, [line, s1.i, s0.i]);
    }
    const D = new Map([[A.id, 0]]), prev = new Map(), open = new Set([A.id]);
    while (open.size) {
      let u = null;
      for (const v of open) if (u === null || D.get(v) < D.get(u)) u = v;
      open.delete(u);
      if (u === B.id) break;
      for (const e of adj.get(u) || []) { const nd = D.get(u) + e.w; if (!D.has(e.b) || nd < D.get(e.b)) { D.set(e.b, nd); prev.set(e.b, { u, seg: e.seg }); open.add(e.b); } }
    }
    if (!prev.has(B.id)) return null;
    const segs = [];
    for (let v = B.id; v !== A.id; v = prev.get(v).u) segs.unshift(prev.get(v).seg);
    const pts = [], lines = new Set();
    for (const [line, i0, i1] of segs) {
      lines.add(line);
      const st = i0 <= i1 ? 1 : -1;
      for (let i = i0; st > 0 ? i <= i1 : i >= i1; i += st) { const q = line.pts[i], l = pts[pts.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) pts.push(q); }
    }
    // hatlar her durağın iki yanında peron boyu uzanır (dünyanın trenleri istasyondan geçer): rotanın ucunda ve aktarmada
    // bu uçlar geri dönüş yaratır. Yönü 120°'den çok dönen noktalar atılır (yolcu treni peron boyunca ileri-geri gitmesin)
    for (let i = 1; i < pts.length - 1;) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      if (lu < 0.5 || lv < 0.5 || (ux * vx + uy * vy) < -0.5 * lu * lv) { pts.splice(i, 1); i = Math.max(1, i - 1); } else i++;
    }
    if (pts.length < 2) return null;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    const len = cum[cum.length - 1];
    return { pts, cum, len, stops: [{ town: A.id, i: 0, d: 0 }, { town: B.id, i: pts.length - 1, d: len }], lines, ride: true };
  },
  /* Biletteki süre (oyun dakikası): rayın boyu seyir hızıyla, biniş ve kalkış-varış payıyla; ray yoksa kuş uçuşu */
  trainMins(A, B) {
    const R = this.railRoute(A, B), len = R ? R.len : dist(A.cx, A.cy, B.cx, B.cy) * 1.25;
    return (len / TRAIN_RIDE.SPD + TRAIN_RIDE.BOARD + 8) * MIN_PER_SEC;
  },
  /* Bilet alındı: istasyondaki yolcu trenine bin. resume: kayıttan dönüş ({ s }: trenin rayda aldığı yol) */
  trainStart(A, B, resume) {
    const P = this.player;
    if (this.trainRide || !A || !B || !B.station) return false;
    if (P.riding) P.dismount();
    const line = this.railRoute(A, B);
    if (!line) { this.trainCine(B, this.trainMins(A, B), (m) => this.trainArrive(B, m)); return true; }
    const tr = new Train(line, 0);
    tr.ride = true; tr.dir = 1;
    // bütün vagonlar rayda: arka vagon istasyonda, lokomotif önde
    tr.s = resume ? clamp(resume.s, 0, line.len) : Math.min(line.len, (tr.cars.length - 1) * tr.gap + 2);
    tr.wait = resume ? 0 : TRAIN_RIDE.BOARD; tr.spd = resume ? TRAIN_RIDE.SPD * 0.6 : 0;
    tr.update(0);
    // hattın kendi trenleri kenara: yolculuk treni kaldırılınca geri gelir
    tr.parked = this.trains.filter(t => !t.ride && line.lines.has(t.line));
    this.trains = this.trains.filter(t => !tr.parked.includes(t)).concat(tr);
    this.trainRide = { from: A, to: B, line, tr, t: 0 };
    P.passenger = tr; P.vx = P.vy = 0; P.aiming = false; P.crouch = false;
    this.trainSeat();
    this.cam.x = P.x; this.cam.y = P.y;
    if (!resume) UI.feed(Tr`🚂 ${B.n} trenine bindin. Yolu atlamak için ${Input.glyph('interact')} basılı tut.`);
    return true;
  },
  /* Oyuncu yolcu vagonunun içinde: konumu vagonu izler (kamera, dünyanın akışı ve hayatta kalma onunla) */
  trainSeat() {
    const R = this.trainRide, P = this.player, q = R && (R.tr.pos[TRAIN_RIDE.CAR] || R.tr.pos[0]);
    if (!q) return;
    P.x = q[0]; P.y = q[1]; P.ang = q[2];
  },
  /* Her kare (trenler güncellendikten sonra): yolcunun yeri, varış; varıştan sonra durakta kalan yolculuk treni */
  trainTick(dt) {
    for (let i = this.trains.length - 1; i >= 0; i--) {
      const t = this.trains[i];
      if (!t.ride || (this.trainRide && t === this.trainRide.tr)) continue;
      t.idleT = (t.idleT || 0) + dt;
      const q = t.pos[0], gone = !q || !this.onScreen(q[0], q[1], 260);
      if ((t.idleT > TRAIN_RIDE.KEEP && gone) || t.idleT > 90) {
        this.trains.splice(i, 1);
        for (const o of t.parked || []) if (!this.trains.includes(o)) this.trains.push(o);
      }
    }
    const R = this.trainRide;
    if (!R) return;
    const P = this.player, tr = R.tr;
    if (P.hp <= 0 || this.state === 'dead') { this.trainEnd(); return; }
    R.t += dt;
    this.trainSeat();
    // varış durağında durdu
    if (!R.skip && tr.wait > 0 && tr.s >= R.line.len - 5) this.trainArrive(R.to, 0);
  },
  /* E basılı: kısa tren sinematiği; kalan yolun süresi kadar zaman geçer ve varılır */
  trainSkip() {
    const R = this.trainRide;
    if (!R || R.skip) return;
    R.skip = true;
    const mins = (Math.max(0, R.line.len - R.tr.s) / TRAIN_RIDE.SPD + Math.max(0, R.tr.wait)) * MIN_PER_SEC;
    this.trainCine(R.to, mins, (m) => this.trainArrive(R.to, m));
  },
  /* Kısa tren sinematiği (3B): varış yerinin doğası ve varış saati. Sinematik oynatılamıyorsa (WebGL yok, testler)
     karartma. Sinematik boyunca dünya bekler; bitince ya da geçilince cb(mins) */
  trainCine(B, mins, cb) {
    const run = () => { try { cb(mins); } catch (e) { console.warn(e); } };
    if (window.__testNoCine || typeof Cinema === 'undefined' || !Cinema.has('trip_train')) { UI.fade(run, Tr`${B.n} yolunda...`); return; }
    this.cine = true; Bubbles.clear();
    const st = B.station, env = STORY_ENV[this.storyBiome(st.door.x, st.door.y)] || 'plains';
    const h = (((this.clock + mins) / 60) % 24 + 24) % 24, tod = h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17.5 ? 'day' : h >= 17.5 && h < 20.5 ? 'dusk' : 'night';
    const fin = () => { this.cine = false; run(); };
    Cinema.play('trip_train', { look: this.player.look, seed: (this.seed || 1) + (this.day || 0) * 7, env, tod, cap: { k: Tr('Trenle Yolculuk'), n: B.n, s: '' } }).then(fin, fin);   // yazı varış çekiminde (sahnenin capAt'i)
  },
  /* Varış: tren durakta durur, oyuncu vagonundan perona (istasyon tarafına) iner; atı yanında. mins: atlanan yolun
     süresi (sinematikten sonra; 0: yol gerçekten alındı) */
  trainArrive(B, mins) {
    const P = this.player, R = this.trainRide;
    if (mins > 1) { this.advanceClock(mins); this.survivalUpdate(mins, false, true); }
    let q = null;
    if (R) {
      const tr = R.tr;
      if (tr.s < R.line.len - 5) { tr.s = R.line.len; tr.spd = 0; tr.wait = 12; tr.update(0); }
      q = tr.pos[TRAIN_RIDE.CAR];
      P.passenger = null;   // iniş yeri aşağıda (istasyon tarafı)
      this.trainEnd();
    }
    if (P.riding) P.dismount();
    P.passenger = null; P.vx = P.vy = 0;
    this.trainStepOff(q, B.station);
    if (this.horse && !this.horse.dead && !this.horse.rider) { this.horseBeside(this.horse, P.x, P.y); this.horse.state = 'idle'; }
    if (mins > 1 || !R) { this.cam.x = P.x; this.cam.y = P.y; this.prefetch(true); }   // atlanan yol: dünya oyuncunun yanında hazır
    Audio_.train(P.x, P.y);
    this.stat('trainRides', 1);
    UI.feed(Tr`🚂 ${B.n} istasyonuna vardın.`);
    this.qEvent('train', B);
  },
  /* Vagondan iner: vagonun istasyon tarafına (boşsa), yoksa istasyonun kapısının önüne */
  trainStepOff(q, st) {
    const P = this.player, W = this.world;
    if (q) {
      const off = TRAIN_HW + 9, side = [q[2] + Math.PI / 2, q[2] - Math.PI / 2];
      if (st) side.sort((a, b) => dist2(q[0] + Math.cos(a) * off, q[1] + Math.sin(a) * off, st.door.x, st.door.y) - dist2(q[0] + Math.cos(b) * off, q[1] + Math.sin(b) * off, st.door.x, st.door.y));
      for (const a of side) { const x = q[0] + Math.cos(a) * off, y = q[1] + Math.sin(a) * off; if (!W.blocked(x, y, 4) && !W.indoorPx(x, y) && !W.isWaterPx(x, y)) { P.x = x; P.y = y; return; } }
    }
    if (st) { P.x = st.door.x; P.y = st.door.y + 12; return; }
    const s = this.findSpawnPos(P.x, P.y, 20, 80); if (s) { P.x = s[0]; P.y = s[1]; }
  },
  /* Yolculuk biter: yolcu iner; yolculuk treni istasyonda kalır, gözden çıkınca kaldırılır (trainTick) */
  trainEnd() {
    const R = this.trainRide;
    if (!R) return;
    this.trainRide = null;
    R.tr.idleT = 0;
    if (this.player.passenger === R.tr) { this.player.passenger = null; if (!this.player.dead) this.trainStepOff(R.tr.pos[TRAIN_RIDE.CAR], null); }
  },
  /* Yolcu vagonunda etkileşim istemi: E basılı tutulunca yol atlanır (yerden toplama gibi E'de basılı tutulur) */
  trainRideInteraction() {
    const R = this.trainRide, P = this.player;
    return { x: P.x, y: P.y, riding: true, label: Tr`Tren · ${R.to.n}`, actions: [{ n: Tr('Yolu Atla'), hold: TRAIN_RIDE.SKIP, e: 1, fn: () => this.trainSkip() }] };
  },
  /* Kayıt: yolculuk sürüyorsa nereden nereye ve rayda alınan yol */
  trainSave() { const R = this.trainRide; return R ? { from: R.from.id, to: R.to.id, s: Math.round(R.tr.s) } : null; },
  trainLoad(d) {
    if (!d) return;
    const T = this.world.towns, A = T.find(t => t.id === d.from), B = T.find(t => t.id === d.to);
    if (A && B) this.trainStart(A, B, { s: d.s });
  },
};
