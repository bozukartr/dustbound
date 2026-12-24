'use strict';
/* ==========================================================
   FRONTIER'S END — trenle ve posta arabasıyla yolculuk (G nesnesine eklenir)
   Bilet alınınca oyuncu istasyondaki yolcu trenine biner. Tren rayda gerçekten yol alır: dünyadaki trenler gibi
   istasyonda bekler, düdük çalıp kalkar, hızlanır, varış durağına yaklaşınca yavaşlar ve durur. Oyuncu yolcu
   vagonunun içindedir (görünmez); kamera treni izler, zaman normal akar. Aktarmalı yolculukta hatlar uç uca eklenir.
   E basılı tutulunca kısa bir tren sinematiği oynar (js/storycine.js trip_train) ve kalan yolun süresi kadar zaman
   geçip varılır. Raylar bağlı değilse (ayrı hat) tren, varışa en yakın istasyona kadar gider; yolun gerisi (aktarma)
   sinematikle geçilir. Oradan yakın istasyon yoksa yolculuk doğrudan sinematiktir.
   Posta arabası (stage*): postaneden bilet alınınca durakta bekleyen kapalı arabaya binilir; araba faytonun sürüşüyle
   (js/estate.js rideTick) yollardan gider, yolcu kabinin içindedir. Atlama, kayıt ve sinematik trendeki gibidir.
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
  /* Rayı bağlı olmayan istasyona: hattın varışa en yakın istasyonuna kadar olan yol { line, X, rest } (rest: kalan yolun
     boyu); A'dan daha yakını yoksa null */
  railVia(A, B) {
    let best = null, bd = dist(A.cx, A.cy, B.cx, B.cy) * 0.92;
    for (const X of this.world.towns) {
      if (!X.station || X === A || X === B) continue;
      const d = dist(X.cx, X.cy, B.cx, B.cy);
      if (d >= bd) continue;
      const line = this.railRoute(A, X);
      if (line) { bd = d; best = { line, X, rest: d * 1.25 }; }
    }
    return best;
  },
  /* Biletteki süre (oyun dakikası): rayın boyu seyir hızıyla, biniş ve kalkış-varış payıyla; ray yoksa kuş uçuşu */
  trainMins(A, B) {
    const R = this.railRoute(A, B), V = R ? null : this.railVia(A, B), len = R ? R.len : V ? V.line.len + V.rest : dist(A.cx, A.cy, B.cx, B.cy) * 1.25;
    return (len / TRAIN_RIDE.SPD + TRAIN_RIDE.BOARD + 8) * MIN_PER_SEC;
  },
  /* Bilet alındı: istasyondaki yolcu trenine bin. resume: kayıttan dönüş ({ s }: trenin rayda aldığı yol) */
  trainStart(A, B, resume) {
    const P = this.player;
    if (this.trainRide || !A || !B || !B.station) return false;
    if (P.riding) P.dismount();
    let line = this.railRoute(A, B);
    const via = line ? null : this.railVia(A, B);
    if (via) line = via.line;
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
    this.trainRide = { from: A, to: B, line, tr, t: 0, via: via ? via.X : null, rest: via ? via.rest : 0 };
    P.passenger = tr; P.vx = P.vy = 0; P.aiming = false; P.crouch = false;
    this.trainSeat(); this.camSnap();
    if (!resume) this.qEvent('trainRide', B);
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
    if (!R.skip && tr.wait > 0 && tr.s >= R.line.len - 5) {
      if (R.via) { UI.feed(Tr`🚂 ${R.via.n}: hat burada bitiyor, aktarmayla sürüyor.`); this.trainSkip(); }
      else this.trainArrive(R.to, 0);
    }
  },
  /* E basılı: kısa tren sinematiği; kalan yolun süresi kadar zaman geçer ve varılır */
  trainSkip() {
    const R = this.trainRide;
    if (!R || R.skip) return;
    R.skip = true;
    const mins = ((Math.max(0, R.line.len - R.tr.s) + R.rest) / TRAIN_RIDE.SPD + Math.max(0, R.tr.wait)) * MIN_PER_SEC;
    this.trainCine(R.to, mins, (m) => this.trainArrive(R.to, m));
  },
  /* Kısa tren sinematiği (3B): varış yerinin doğası ve varış saati. Yolculuğun rayı yoksa varış istasyonunun hattında */
  trainCine(B, mins, cb) {
    let line = this.trainRide && !this.trainRide.via && this.trainRide.line;
    if (!line) for (const l of this.world.lines) if (l.stops.length > 1 && l.stops.some(s => s.town === B.id)) { line = l; break; }
    this.tripCine(line ? 'tren' : '', { line, sub: Tr('Trenle Yolculuk') }, B.n, mins, cb);
  },
  /* Yolun atlanması: kısa sinematik (id: 'tren', 'araba'; js/tale_film.js). Oynatılamıyorsa (WebGL yok, testler) karartma.
     Sinematik boyunca dünya bekler; bitince ya da geçilince cb(mins) */
  tripCine(id, o, name, mins, cb) {
    const run = () => { try { cb(mins); } catch (e) { console.warn(e); } };
    if (!id || !Film.can() || !Film.has(id)) { UI.fade(run, Tr`${name} yolunda...`); return; }
    this.cine = true; Bubbles.clear(); const fin = (ok) => { this.cine = false; if (ok === false) UI.fade(run, Tr`${name} yolunda...`); else run(); };
    Film.play(id, Object.assign({ hour: (((this.clock + mins) / 60) % 24 + 24) % 24, name }, o)).then(fin, fin);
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
      q = R.via ? null : tr.pos[TRAIN_RIDE.CAR];   // aktarmalı: hattın sonunda değil, varış istasyonunun önünde
      P.passenger = null;   // iniş yeri aşağıda (istasyon tarafı)
      this.trainEnd();
    }
    if (P.riding) P.dismount();
    P.passenger = null; P.vx = P.vy = 0;
    this.trainStepOff(q, B.station);
    if (this.horse && !this.horse.dead && !this.horse.rider) { this.horseBeside(this.horse, P.x, P.y); this.horse.state = 'idle'; }
    if (mins > 1 || !R) { this.camSnap(); this.prefetch(true); }   // atlanan yol: dünya oyuncunun yanında hazır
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

  /* ---------------- posta arabası ---------------- */
  /* Durak: postanenin (yoksa ahırın ya da otelin) önündeki kaldırım */
  stageStop(t) {
    const F = (k) => t.buildings.find(x => x.type === k), b = F('post') || F('stable') || F('hotel');
    return b ? this.curbSpot(b) : { x: t.spawn.x, y: t.spawn.y, ang: 0 };
  },
  /* Kapalı posta arabası (kiralık: soyulmaz, sürücüsü indirilmez) */
  stageAt(p) {
    if (this.stageW) { this.stageW.remove = true; this.stageW = null; }
    const w = new Wagon(null, 0, 1, true, { x: p.x, y: p.y, ang: p.ang || 0 });
    Object.assign(w, { coach: true, hired: true, keep: true, cargo: false, max: 0 });
    w.trail(true);
    return this.addEnt(w) || w;
  },
  /* Bilet alındı: durakta bekleyen arabaya bin */
  stageStart(A, B) {
    if (this.ride || this.trainRide || !A || !B) return false;
    const w = this.stageAt(this.stageStop(A)), q = this.stageStop(B);
    if (!this.rideStart(w, { n: B.n, x: q.x, y: q.y, icon: 'store', town: B.id }, { stage: true, late: chance(0.15) ? rndi(1, 3) : 0 })) { w.remove = true; return false; }
    UI.feed(Tr`🐴 ${B.n} arabasına bindin. Yolu atlamak için ${Input.glyph('interact')} basılı tut.`);
    return true;
  },
  /* Yolcusunu indiren araba durakta bekler, gözden çıkınca kalkmış sayılır */
  stageTick(dt) {
    const w = this.stageW;
    if (!w) return;
    w.leaveT = (w.leaveT || 0) + dt;
    if (w.remove || dist2(w.x, w.y, this.player.x, this.player.y) > 900 * 900 || (w.leaveT > 25 && !this.onScreen(w.bx, w.by, 90))) { w.remove = true; this.stageW = null; }
  },
};
