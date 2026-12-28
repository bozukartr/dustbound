'use strict';
/* ==========================================================
   FRONTIER'S END — trenle, posta arabasıyla ve faytonla yolculuk (G nesnesine eklenir)
   Bilet alınınca (ya da faytona binince) yolculuk doğrudan kısa bir filmdir (js/tripcine.js): saat yolun süresi kadar ilerler,
   oyuncu varış yerinde hazır olur, film onun yanında oyuna döner. Bekleme, yolu atlama ve canlı sürüş yoktur.
   Tren: hatlar uç uca eklenir (railRoute); rayı bağlı olmayan istasyona en yakın durağa kadar trenle gidilir (railVia).
   Varışta yolcu treni istasyonda durur, birkaç saniye sonra geri çıkıp gider (trainTick).
   Posta arabası ve fayton (js/estate.js) kır yollarından gider (js/roadbed.js) ve durakta, kaldırımın kenarında durur.
   ========================================================== */
const TRAIN_RIDE = {
  SPD: 95,          // seyir hızı (px/sn; Train.update'teki trenlerle aynı)
  BOARD: 3,         // biniş payı (sn)
  CAR: 2,           // oyuncunun indiği vagon (ilk yolcu vagonu)
  STAY: 6,          // varışta trenin istasyonda bekleme süresi (sn)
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
    return { pts, cum, len, stops: [{ town: A.id, i: 0, d: 0 }, { town: B.id, i: pts.length - 1, d: len }], lines };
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
  /* Bilet alındı: yolculuğun filmi, sonra varış istasyonunun peronu */
  trainStart(A, B) {
    const P = this.player; if (this.cine || !A || !B || !B.station) return false;
    if (P.riding) P.dismount();
    const R = this.railRoute(A, B), V = R ? null : this.railVia(A, B), mins = this.trainMins(A, B); let end = null;
    this.tripGo('tren', () => ({ line: R || (V && V.line) || (end && end.line), end, sub: Tr('Trenle Yolculuk') }), B.n, mins, () => { end = this.trainArrive(B, R); }, () => {
      this.stat('trainRides', 1); UI.feed(Tr`🚂 ${B.n} istasyonuna vardın.`); this.qEvent('train', B);
    });
    return true;
  },
  /* Yolculuk: önce saat ilerler ve oyuncu varış yerine konur (arrive), film eski görüntünün üstünden başlar, bitince kamera
     oyuncunun yanına iner (done). Film oynatılamıyorsa (WebGL yok, testler) karartma */
  /* Bilet penceresi açıkken seçili yolculuğun filmi arka planda hazırlanır (UI.warmWhile): bilet alınınca beklenmez. Doğru: hazır */
  tripWarm(id, A, B, d) {
    if (typeof Film === 'undefined' || !Film.has(id) || Film.on) return true; const h = (this.clock / 60) % 24, o = { h0: h, h1: h + 2, name: '' }; let at, key;
    if (id === 'tren') {
      const R = this.railRoute(A, B), V = R ? null : this.railVia(A, B), line = R || (V && V.line); if (!line) return true;
      const tr = new Train(line, 0), s = line.len; at = [B.station.door.x, B.station.door.y + 30]; key = A.id + B.id; Object.assign(o, { line, end: { line, s, dir: 1, car: tr.at(s) } });
    } else { const w = d.w, p = w || d.from, pts = this.tripRoute(p, d); at = [d.x, d.y]; key = [p.x, p.y, d.x, d.y].map(Math.round).join(); Object.assign(o, { pts, stage: !w, body: w && w.body, hc: w && w.hc, driver: w && w.driver, end: [d.x, d.y, 0] }); }
    return Film.warm(id, o, 12, key, at);
  },
  /* arabanın yolu: pencere açıkken bulunan yol bilet alınca yeniden aranmaz */
  tripRoute(p, d) {
    const k = [p.x, p.y, d.x, d.y].map(Math.round).join(), C = this._tripR; if (C && C.k === k) return C.pts;
    const pts = [[p.x, p.y], ...this.haulRoute(p.x, p.y, d.x, d.y, { r: 6 })]; this._tripR = { k, pts }; return pts;
  },
  tripGo(id, film, name, mins, arrive, done) {
    const run = (f) => { try { f(); } catch (e) { console.warn('yolculuk', e); } }, h0 = (this.clock / 60) % 24;
    const go = () => run(() => { if (mins > 1) { this.advanceClock(mins); this.survivalUpdate(mins, false, true); } arrive(); this.insideB = this.exitB = null; this.camSnap(); });
    if (typeof Film === 'undefined' || !Film.has(id) || !Film.can()) { UI.fade(() => { go(); this.prefetch(true); run(done); }, Tr`${name} yolunda...`); return; }
    this.cine = true; Bubbles.clear(); Audio_.play(id === 'tren' ? 'train_whistle' : 'horse_neigh', { vol: 0.5 }); go();   // düdük sahne hazırlanırken duyulur
    const o = film(), end = (ok) => { this.cine = false; if (ok === false) UI.fade(() => { this.prefetch(true); run(done); }, Tr`${name} yolunda...`); else { this.prefetch(true); run(done); } };
    if (this.state !== 'play' || (id === 'tren' && !(o.line && o.end))) { end(false); return; }
    Film.play(id, Object.assign(o, { name, h0, h1: h0 + mins / 60 })).then(end, end);
  },
  /* Varış: yolcu treni durakta durur, oyuncu vagonundan perona (istasyon tarafına) iner; atı yanında. Döner: { line, s, dir, car }
     (trenin durduğu yer, oyuncunun indiği vagon; istasyondan geçen hat yoksa null) */
  trainArrive(B, R) {
    const P = this.player, own = R ? R.lines : new Set(this.world.lines.filter(l => l.stops.some(x => x.town === B.id)).slice(0, 1)); let end = null, q = null;
    P.vx = P.vy = 0;
    for (const t of this.trains.filter(t => t.ride)) this.trainGone(t);
    if (own.size) {
      const line = R || [...own][0], s0 = R ? R.len : line.stops.find(x => x.town === B.id).d, tr = new Train(line, 0), O = tr.at(s0); let best = null;
      // hat bazı istasyonların önünde küçük bir ilmek çizer: vagonların üst üste binmediği ve yolcu vagonunun perona en yakın olduğu yerde durur
      for (const dir of R ? [1] : [1, -1]) for (let s = s0; Math.abs(s - s0) < 420 && s >= 0 && s <= line.len; s -= dir * 12) {
        const L = tr.cars.map((_, i) => tr.at(s - dir * i * tr.gap)); let v = dist(L[TRAIN_RIDE.CAR][0], L[TRAIN_RIDE.CAR][1], O[0], O[1]);
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) v += Math.max(0, tr.gap - 6 - dist(L[i][0], L[i][1], L[j][0], L[j][1])) * 12;
        if (!best || v < best.v - 1) best = { v, s, dir };
      }
      const s = best.s;
      Object.assign(tr, { ride: true, s, dir: best.dir, spd: 0, wait: 9, idleT: 0, parked: this.trains.filter(t => own.has(t.line)) });   // aynı rayda iki tren üst üste binmesin
      this.trains = this.trains.filter(t => !tr.parked.includes(t)).concat(tr);
      P.x = tr.at(s)[0]; P.y = tr.at(s)[1]; tr.update(0); q = tr.pos[TRAIN_RIDE.CAR]; end = { line, s, dir: tr.dir, car: q.slice() };
    }
    this.trainStepOff(q, B.station);
    if (this.horse && !this.horse.dead && !this.horse.rider) { this.horseBeside(this.horse, P.x, P.y); this.horse.state = 'idle'; }
    return end;
  },
  /* Yolcusunu bırakan tren birkaç saniye sonra geldiği yöne geri geri çıkar; gözden çıkınca hattın kendi treni sürer */
  trainTick(dt) {
    for (const t of this.trains.slice()) {
      if (!t.ride) continue;
      t.wait = 9; t.idleT += dt; if (t.idleT < TRAIN_RIDE.STAY) continue;
      if (!t.v) { const q = t.pos[0]; if (dist2(q[0], q[1], this.player.x, this.player.y) < 700 * 700) Audio_.train(q[0], q[1]); }
      t.v = Math.min(80, (t.v || 0) + dt * 16); t.s -= t.dir * t.v * dt; t.spd = t.v;
      const near = t.pos.some(q => this.onScreen(q[0], q[1], 200));
      if (!near || t.idleT > 90) this.trainGone(t);
    }
  },
  trainGone(t) { this.trains = this.trains.filter(x => x !== t); for (const o of t.parked || []) if (!this.trains.includes(o)) this.trains.push(o); },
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
  /* Eski kayıtlarda yolda yakalanmış yolculuk: varılmış sayılır */
  trainLoad(d) { const B = d && this.world.towns.find(t => t.id === d.to), A = d && this.world.towns.find(t => t.id === d.from); if (B && B.station) this.trainArrive(B, A && this.railRoute(A, B)); },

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
  /* Biletteki süre (oyun dakikası) */
  stageMins(A, B) { return dist(A.cx, A.cy, B.cx, B.cy) * 1.3 / CARRIAGE_SPD * MIN_PER_SEC; },
  /* Bilet alındı. Yolda tekerlek kırılabilir: birkaç saat gecikme */
  stageStart(A, B) {
    if (this.cine || !A || !B) return false;
    const p = this.stageStop(A), q = this.stageStop(B);
    return this.rideStart(null, { n: B.n, x: q.x, y: q.y, icon: 'store', town: B.id }, { stage: true, from: p, mins: this.stageMins(A, B), late: chance(0.15) ? rndi(1, 3) : 0 });
  },
  /* Yolcusunu indiren araba durakta bekler, gözden çıkınca kalkmış sayılır */
  stageTick(dt) {
    const w = this.stageW;
    if (!w) return;
    w.leaveT = (w.leaveT || 0) + dt;
    if (w.remove || dist2(w.x, w.y, this.player.x, this.player.y) > 900 * 900 || (w.leaveT > 25 && !this.onScreen(w.bx, w.by, 90))) { w.remove = true; this.stageW = null; }
  },
};
