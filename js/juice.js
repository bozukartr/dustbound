'use strict';
/* ==========================================================
   FRONTIER'S END — "juice": gerçekçiliği bozmayan his efektleri
   Çatışma:  isabet anında mikro duraklama, yönlü geri tepme ve kamera
             tepmesi, vuruşla savrulan cesetler, uçan şapkalar, NPC namlu
             ışığı, dinamitte yanık izi, şok dalgası ve eğilen bitkiler.
   Çevre:    toz şeytanları, ıslak zemin ve su birikintileri (gece ışık
             yansıması), suda parıltı ve sıçrayan balık, süzülen şahin
             gölgesi, ateş böcekleri, güneşe göre uzayıp dönen gölgeler.
   Kasaba:   salınan saloon kapıları, dalgalanan bayraklar ve çamaşırlar,
             gece ilerledikçe sönen pencereler, titreyen lambalar.
   Arayüz:   hasar yönü göstergesi (ekran kenarında kırmızı iz).
   Ayarlar > Ekran sarsıntısı kapalıysa duraklama ve tepme de kapalıdır.
   ========================================================== */

/* Tuval ekrandan bu oranda büyük çizilir (dörtnala uzaklaşma payı) */
const OVERSCAN = 1.08;

const Juice = {
  hats: [], decals: [], flashes: [], blasts: [], devils: [], fish: [], flies: [], hits: [], ghosts: [],
  hawk: null, wet: 0, sunDx: 0, sunLen: 0, sunOn: false,

  reset() {
    this.hats.length = 0; this.decals.length = 0; this.flashes.length = 0; this.blasts.length = 0;
    this.devils.length = 0; this.fish.length = 0; this.flies.length = 0; this.hits.length = 0; this.ghosts.length = 0;
    this.hawk = null; this.wet = 0;
  },
  get motion() { return G.settings.shake !== false; },

  /* ================= çatışma ================= */
  hitStop(t) { if (this.motion) G.hitStopT = Math.max(G.hitStopT || 0, t); },
  /* Ateş edenin tersine kısa tepme: oyuncu sprite'ı ve kamera */
  recoil(e, ang, k) {
    e.rec = { x: -Math.cos(ang) * k, y: -Math.sin(ang) * k };
    if (e === G.player && this.motion) {
      const impulse = k * (e.aiming ? 0.72 : 1.1);
      G.fx.kx = (G.fx.kx || 0) - Math.cos(ang) * impulse;
      G.fx.ky = (G.fx.ky || 0) - Math.sin(ang) * impulse;
    }
  },
  /* Vuruş yönünde savrulma (ölen kişi/hayvan kayarak düşer, kan izi bırakır) */
  knock(e, ang, pow) {
    if (!e || !e.dead || e.kind === 'horse' || e.kind === 'wagon') return;
    if (e.kind === 'animal') { if (e.def.len > 14) return; pow *= 0.5; }
    e.kb = { vx: Math.cos(ang) * pow, vy: Math.sin(ang) * pow, t: 0.4 };
    if (e.kind === 'npc') e.ang = ang + rnd(-0.35, 0.35);   // baş, vuruş yönüne düşer
  },
  /* ================= eyerden ve koltuktan düşüş =================
     Attan indirilen, kementle çekilen ya da vurulan binici ve arabadan atılan sürücü bir anda yerde belirmez: eyerden ya
     da koltuktan kalkar (önce oturur duruşta yükselir), havada yay çizip dönerek yatar duruşla yere iner (toz, tok ses,
     yakındaysa hafif sarsıntı) ve düştüğü yönde biraz yuvarlanır. Bu sürede yapay zekâsı bekler, etkileşim istemi
     çıkmaz; yere inince then(e) çalışır (ör. sersemleyip yerde kalma). e.x, e.y her an zemindeki yerdir. */
  ROLL_T: 0.24,
  fall(e, o) {
    const W = G.world, x0 = o.x0 !== undefined ? o.x0 : e.x, y0 = o.y0 !== undefined ? o.y0 : e.y;
    const dir = Math.atan2(o.y1 - y0, o.x1 - x0);
    // yuvarlanma payı: düştüğü yön kapalıysa (duvar, su) yuvarlanmaz
    let roll = o.roll === undefined ? 6 : o.roll;
    const rx = o.x1 + Math.cos(dir) * roll, ry = o.y1 + Math.sin(dir) * roll;
    if (roll && (W.blocked(rx, ry, 4) || W.indoorPx(rx, ry) || W.isWaterPx(rx, ry) || (o.avoid && dist2(rx, ry, o.avoid.x, o.avoid.y) < 11 * 11))) roll = 0;
    e.fall = { t: 0, dur: o.dur || 0.5, delay: o.delay || 0, x0, y0, x1: o.x1, y1: o.y1, dir, roll, a0: e.ang, a1: dir + rnd(-0.6, 0.6),
      spin: (Math.random() < 0.5 ? -1 : 1) * rnd(0.8, 1.5), peak: o.peak || 6, then: o.then || null, landed: false };
    e.x = x0; e.y = y0; e.mv = 0; e.kb = null; e.path = null; e.rise = null; e.hop = null;
  },
  /* Düşüşün o anki görünümü (tek nesne, kare başına çöp yok): zemindeki yer, yükseklik, açı ve duruş */
  fallPose(e) {
    const F = e.fall, p = this._fp || (this._fp = { gx: 0, gy: 0, z: 0, ang: 0, riding: false });
    if (F.delay > 0) { p.gx = F.x0; p.gy = F.y0; p.z = 0; p.ang = F.a0; p.riding = true; return p; }
    const k = Math.min(1, F.t / F.dur);
    if (k < 1) {
      const m = 1 - (1 - k) * (1 - k);   // yavaşlayarak
      p.gx = F.x0 + (F.x1 - F.x0) * m; p.gy = F.y0 + (F.y1 - F.y0) * m;
      if (k < 0.28) { const q = k / 0.28; p.z = F.peak * 0.85 * Math.sin(q * Math.PI / 2); p.ang = F.a0 + angDiff(F.a0, F.a1) * q * 0.3; p.riding = true; }
      else { const q = (k - 0.28) / 0.72; p.z = F.peak * 0.85 * (1 - q * q); p.ang = F.a1 - F.spin * (1 - q); p.riding = false; }
    } else {
      const q = Math.min(1, (F.t - F.dur) / this.ROLL_T), r = 1 - (1 - q) * (1 - q);
      p.gx = F.x1 + Math.cos(F.dir) * F.roll * r; p.gy = F.y1 + Math.sin(F.dir) * F.roll * r;
      p.z = 0; p.ang = F.a1 + (F.roll ? F.spin * 0.25 * r : 0); p.riding = false;
    }
    return p;
  },
  fallTick(e, dt) {
    const F = e.fall;
    e.kb = null; e.mv = 0;
    if (F.delay > 0) { F.delay -= dt; return; }
    F.t += dt;
    if (!F.landed && F.t >= F.dur) {
      F.landed = true;
      const col = DUST_C[G.world.tileAtPx(F.x1, F.y1)];
      if (col) for (let i = 0; i < 7; i++) G.parts.add('dust', F.x1 + rnd(-5, 5), F.y1 + rnd(-3, 3), rnd(-18, 18), rnd(-12, 4), rnd(0.7, 1.2), rnd(2.5, 4), col);
      Audio_.play('body_fall', { x: F.x1, y: F.y1 }) || Audio_.thud(0.32, F.x1, F.y1);
      if (this.motion && dist2(F.x1, F.y1, G.player.x, G.player.y) < 200 * 200) G.fx.shake = Math.max(G.fx.shake || 0, 1.6);
    }
    const p = this.fallPose(e);
    e.x = p.gx; e.y = p.gy;
    if (F.t >= F.dur + this.ROLL_T) { e.ang = p.ang; e.fall = null; if (F.then) F.then(e); }
  },
  /* Klasik çizici: zemindeki gölge, yükseklik kadar yukarıda gövde */
  fallDraw(ctx, e) {
    const p = this.fallPose(e), z = p.z;
    Spr.shadow(ctx, p.gx + 1, p.gy + 2.5, 4.6 - z * 0.12, 2.9 - z * 0.08, 0.28 - z * 0.012);
    ctx.save(); ctx.translate(0, -z);
    Spr.human(ctx, p.gx, p.gy, p.ang, e.look, p.riding ? { riding: true } : { lying: true, dead: e.dead, noPool: true });
    ctx.restore();
  },
  /* ================= yerden kalkma =================
     Yatan kişi (baygın, kementten ya da iplerden kurtulan, düşüp yerde kalan) bir anda ayağa dikilmez: sırtüstü yatıştan
     doğrulup oturur, dizine gelir (bir eli yerde, biri dizde), çömelip kalkar. Kalkınca yüzü ayaklarının yönüne döner.
     Bu sürede yapay zekâsı bekler (oyuncu da kıpırdamaz). */
  RISE_T: 0.95,
  // o: { a0 (yatış açısı; kalkınca yüz a0+π), k0, k1 }: yalnız bir bölümü oynatır (0 yatış, 0.5 oturuş, 0.76 çömelme,
  // 1 ayakta); k1 < k0 tersine: oturur ya da uzanır
  rise(e, dur, delay, o) {
    e.rise = { t: -(delay || 0), dur: dur || this.RISE_T, a0: o && o.a0 !== undefined ? o.a0 : e.ang, k0: o && o.k0 || 0, k1: o && o.k1 !== undefined ? o.k1 : 1 };   // delay: önce bir süre yatar (bayılıp ayılan oyuncu)
    e.mv = 0; e.kb = null; e.path = null;
  },
  /* o anki aşama (tek nesne): lie (yatış), sit (q: doğrulma), kneel, crouch (q: kalkış); ang çizim açısı */
  risePose(e) {
    const R = e.rise, u = Math.min(1, R.t / R.dur), k = R.k0 === undefined ? u : u < 0 ? R.k0 : R.k0 + (R.k1 - R.k0) * u, p = this._rp || (this._rp = { stage: '', ang: 0, q: 0 }), face = R.a0 + Math.PI;
    // Oturma geçişini kesikli yatış aşamalarına bölme.
    if (R.seat) {
      p.stage = 'seat'; p.ang = face; p.q = R.k1 < R.k0 ? Math.max(0, u) : 1 - Math.max(0, u);
      p.chair = R.seat === 'chair';
      return p;
    }
    if (k < 0.14) { p.stage = 'lie'; p.ang = R.a0; p.q = 0; }
    else if (k < 0.5) { p.stage = 'sit'; p.ang = face; p.q = (k - 0.14) / 0.36; }
    else if (k < 0.76) { p.stage = 'kneel'; p.ang = face; p.q = 0; }
    else { p.stage = 'crouch'; p.ang = face; p.q = (k - 0.76) / 0.24; }
    return p;
  },
  /* Spr.human / melez human duruş seçenekleri */
  riseSt(p) {
    if (p.stage === 'seat') return { sit: 1, chair: p.chair, seatK: p.q };
    return p.stage === 'lie' ? { lying: true, noPool: true } : p.stage === 'sit' ? { sit: p.q } : p.stage === 'kneel' ? { kneel: 'rise' } : p.q < 0.6 ? { crouch: true } : {};
  },
  riseTick(e, dt) {
    const R = e.rise;
    e.mv = 0; e.kb = null;
    if ((R.t += dt) >= R.dur) { if (!(R.k1 < 1)) e.ang = R.a0 + Math.PI; e.rise = null; }
  },

  /* ================= oturma ve uyku (NPC) =================
     Oturan gerçekten oturur: kampta ateşe dönük yerde (bacaklar önde), kasabada bankta ya da sandalyede (dizler kırık);
     otururken de jest yapar. Uyuyan battaniyesinin altında yatar (başı eyerde, şapkası yüzünde, ayakları ateşe), göğsü
     nefesle iner kalkar, başından "z" yükselir. Duruş değişince kısa geçiş: oturur, uzanır, doğrulur ya da kalkar. */
  seatChair(e) { return !e.camp && !e.floorSit; },
  breath(e) { return Math.sin(G.t * 1.7 + e.id * 1.3); },
  BLANKETS: ['#7a3424', '#4a5a72', '#6a5434', '#3c5a3a', '#6a3a5a', '#5a4a3a'],
  blanketCol(e) { return this.BLANKETS[e.id % this.BLANKETS.length]; },
  // NPC.update başında: oturma/uyku durumu değişti mi (kendi geçişi sürerken bakılmaz, bitince bakılır)
  seatTrack(e) {
    if (e.rise || e.fall || e.hop) return;
    const s = e.state === 'sit' || e.state === 'sleep' ? e.state : null, p = e._seat;
    e._seat = s;
    if (p === s || p === undefined) return;
    if (e.dead || e.bound || e.hide || e.mounted || e.held || e.remove || e.state === 'hurt' || !this.near(e)) return;
    const a = e.ang + Math.PI, ch = this.seatChair(e);
    if (p === 'sleep' && s === 'sit') this.rise(e, 0.6, 0, { a0: a, k1: 0.5 });            // uyanıp doğrulur, oturur
    else if (p === 'sit' && s === 'sleep') this.rise(e, 0.7, 0, { a0: a, k0: 0.5, k1: 0 });   // uzanır
    else if (p === 'sleep') this.rise(e, this.RISE_T, 0, { a0: a });                        // uyanıp kalkar
    else if (p === 'sit') this.rise(e, ch ? 0.35 : 0.55, 0, { a0: a, k0: ch ? 0.76 : 0.5 });  // oturduğu yerden kalkar
    else if (s === 'sit') this.rise(e, ch ? 0.35 : 0.6, 0, { a0: a, k0: 1, k1: ch ? 0.76 : 0.5 });   // oturur
    else this.rise(e, 0.9, 0, { a0: a, k0: 1, k1: 0 });
    if ((p === 'sit' && !s) || (!p && s === 'sit')) e.rise.seat = ch ? 'chair' : 'ground';
  },
  near(e) { const P = G.player; return Math.abs(e.x - P.x) < 700 && Math.abs(e.y - P.y) < 500; },

  /* ================= omuza alma ve bırakma =================
     Yükü alırken yüke dönüp diz çöker, iki eliyle kavrar; doğrulurken yük yay çizerek yerden omzuna kalkar. Bırakırken
     omuzdan indirip önüne koyar, doğrulur. Kısa sürer, bu sürede oyuncu kıpırdamaz. Yük bırakıldığı an yerdedir (yalnız
     çizimi iner); kaldırırken bırakılırsa o yükseklikten iner. */
  LIFT_T: 0.86, LOWER_T: 0.74,
  lift(P, e) {
    P.lift = { t: 0, dur: this.LIFT_T * this.heft(e), x: e.x, y: e.y, a: e.ang || 0 }; P.lower = null;
    if (dist2(e.x, e.y, P.x, P.y) > 9) P.ang = Math.atan2(e.y - P.y, e.x - P.x);
  },
  /* ağır yük ağır kalkar: tavşan 0,7, insan ve geyik ~1,3 katı sürer */
  heft: (e) => typeof G.loadKg === 'function' && (e.kind || e.g) ? clamp(0.68 + G.loadKg(e) / 125, 0.68, 1.45) : 1,
  lower(P, e, h0) { P.lower = { t: 0, dur: this.LOWER_T * Math.min(1.2, this.heft(e)), e, h0: h0 === undefined ? 1 : h0 }; P.lift = null; },
  liftU(P) { const L = P.lift || P.lower; return clamp(L.t / L.dur, 0, 1); },
  // yükün yüksekliği: 0 yerde, 1 omuzda
  liftH(P) {
    const u = this.liftU(P), ez = (x) => x * x * (3 - 2 * x);
    if (P.lift) return u < 0.35 ? 0 : u < 0.8 ? ez((u - 0.35) / 0.45) : 1;
    return u < 0.7 ? P.lower.h0 * (1 - ez(u / 0.7)) : 0;
  },
  // Yükün yere değdiği karede iki el de kavrama noktasında.
  liftSt(P) {
    const u = this.liftU(P), dest = P.lift || P.lower.e;
    const down = P.lift ? u/.35 : u/.7;
    const up = P.lift ? this.liftH(P) : clamp((u-.7)/.3,0,1);
    return { kneel:'lift', ground:GroundMotion.sample('lift',dist(P.x,P.y,dest.x,dest.y),Math.min(1,down)*.4,.4,up) };
  },
  liftTick(P, dt) {
    const L = P.lift || P.lower, h1 = this.liftH(P);
    L.t += dt;
    if (P.lower && h1 > 0 && this.liftH(P) <= 0) {   // yere değdi: kilosu kadar tok
      const e = P.lower.e, kg = G.loadKg(e), k = clamp(kg / 90, 0.1, 1.4);
      Audio_.thud(0.12 + 0.16 * k);
      if (kg > 30) { if (typeof Phys !== 'undefined' && Phys.on) Phys.dust(e.x, e.y, Math.round(4 + 6 * k), 0.6 + 0.4 * k); if (kg > 55 && this.motion) G.fx.shake = Math.max(G.fx.shake || 0, 0.7 * k); }
    }
    if (L.t >= L.dur) { P.lift = null; P.lower = null; }
  },
  // inen yük, yere değene dek dünyada çizilmez (oyuncuyla birlikte çizilir)
  lowerHid(e) { const P = G.player, L = P.lower; return !!L && L.e === e && this.liftH(P) > 0; },
  // kalkan ya da inen yük (iki çizici ortak; yerdeyken oyuncudan önce, omuza yakınken sonra çizilir)
  liftDraw(ctx, P) {
    const L = P.lift || P.lower, e = P.lift ? P.carry : L.e;
    if (!e) return;
    const h = this.liftH(P), sx = P.x - Math.cos(P.ang) * 0.8, sy = P.y - Math.sin(P.ang) * 0.8;
    const gx = P.lift ? L.x : e.x, gy = P.lift ? L.y : e.y, ga = P.lift ? L.a : e.ang || 0, ta = P.ang + Math.PI / 2;
    const x = gx + (sx - gx) * h, y = gy + (sy - gy) * h - Math.sin(h * Math.PI) * 3;
    Spr.carried(ctx, e, x, y, ga + angDiff(ga, ta) * h, 1 + ((e.kind === 'pelt' ? 0.9 : 0.8) - 1) * h);
  },

  /* ================= balık tutarken olta =================
     Balık tutma paneli açıkken dünyada: oyuncu suya döner, oltayı iki eliyle tutar. Atış için gerilirken kamış geriye
     kalkar, bırakınca öne savrulur, şamandıra yay çizip suya iner; bekleyişte halkalarla yüzer, vurunca batıp çıkar,
     sararken kamış gerginlikle eğilir ve şamandıra köpük izi bırakarak yaklaşır (gergin misina düz, gevşek misina
     sarkık); tutunca misinanın ucunda balık çırpınır. Panel açıkken dünya yaşar (UI.halts); oltanın zamanı panelin saatidir (F.vt). */
  fishFace(P) {
    const W = G.world; let best = null, bn = 0;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU; let n = 0;
      for (let d = 8; d <= 40; d += 4) { if (Harbor.water(W,P.x + Math.cos(a) * d,P.y + Math.sin(a) * d)) n++; }
      if (n > bn || (n === bn && n > 0 && Math.abs(angDiff(P.ang, a)) < Math.abs(angDiff(P.ang, best)))) { bn = n; best = a; }
    }
    if (best !== null) P.ang = best;
  },
  fishDist(pw) { return 14 + 26 * pw; },   // şamandıranın düştüğü yer (atış gücüyle; sıçrama da orada)
  castRange(p,power) {
    const c = Math.cos(p.ang), s = Math.sin(p.ang);
    const max = this.fishDist(power) + (G.skiff?.aboard ? 7 : 0);
    for (let d=max; d>=(G.skiff?.aboard ? 20 : 8); d-=1) {
      if (Harbor.water(G.world,p.x+c*d,p.y+s*d)) return d;
    }
    return 0;
  },
  fishTick(F, dt) {
    const st = F.st;
    F.vt += dt;
    if (st.phase === 'reel' && st.winding) F.crank = (F.crank || 0) + dt * 13;
    if (F.ph !== st.phase) {
      F.ph = st.phase; F.p0 = F.vt;
      if (st.phase === 'end') F.caught = !!st.fish && st.dist <= 0 && st.tension < 1;
      else if (st.phase === 'cast') F.caught = false;
    }
  },
  fishDraw(ctx, P, F, project) {
    const st = F.st, ph = st.phase, u = ph === F.ph ? F.vt - F.p0 : 0, c = Math.cos(P.ang), s = Math.sin(P.ang), pw = Math.max(0.15, st.power || 0);
    const [bx, by] = this.locPt(P.x, P.y, P.ang, 5.8, 1.4);   // sap sağ elde
    // kamışın açısı (gövdeye göre) ve izdüşüm boyu: geriye kalkınca kısalır; sararken gerginlikle eğilir
    let ra = 0.15, len = 12;
    if (ph === 'cast') { ra = 0.15 + pw * 2.5; len = 12 - pw * 5; }
    else if (ph === 'wait' && u < 0.25) { const k = 1 - u / 0.25; ra = 0.15 + k * pw * 2.5; len = 12 - k * pw * 5; }
    else if (ph === 'bite') ra = 0.15 + Math.sin(u * 30) * 0.07;
    // şamandıra: atış noktası; sararken oyuncuya yaklaşır, balık sağa sola kaçar (kamışın ucu misinaya doğru eğilir)
    const dk = ph === 'reel' ? clamp(st.dist, 0, 1.2) : 1, D = Math.max(G.skiff?.aboard ? 20 : 8, (st.range || this.fishDist(pw)) * dk), sw = ph === 'reel' ? Math.sin(F.vt * 1.3) * 7 * Math.min(1, dk + 0.2) : 0;
    let fx = P.x + c * D - s * sw, fy = P.y + s * D + c * sw;
    let tx, ty;
    if (project) {
      [tx,ty] = F.tip;
      [fx,fy] = project(fx,fy,.25);
    } else {
      const bend = ph === 'reel' ? clamp(st.tension, 0, 1) : ph === 'bite' ? 0.25 : 0;
      let A = P.ang + ra;
      if (bend) A += angDiff(A, Math.atan2(fy - by, fx - bx)) * 0.7 * bend;
      const L = len * (1 - 0.18 * bend);
      tx = bx + Math.cos(A) * L; ty = by + Math.sin(A) * L - bend * 1.5;
      const mx = bx + Math.cos(P.ang + ra) * L * 0.55, my = by + Math.sin(P.ang + ra) * L * 0.55;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, (mx + tx) / 2, (my + ty) / 2); ctx.stroke();
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo((mx + tx) / 2, (my + ty) / 2); ctx.quadraticCurveTo(mx + (tx - mx) * 0.75, my + (ty - my) * 0.75, tx, ty); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    const line = (x, y, sag) => { ctx.strokeStyle = 'rgba(235,235,225,0.75)'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + x) / 2, (ty + y) / 2 + sag, x, y); ctx.stroke(); };
    const ring = (x, y, r, a) => { ctx.strokeStyle = `rgba(230,240,245,${a})`; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.ellipse(x, y + 0.4, r, r * 0.55, 0, 0, TAU); ctx.stroke(); };
    const bob = (x, y, sub) => {
      if (sub < 0.9) { ctx.fillStyle = '#f0ece0'; ctx.beginPath(); ctx.arc(x, y, 1.1 * (1 - sub), 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c8302a'; ctx.beginPath(); ctx.arc(x, y - 0.3, 0.85 * (1 - sub * 0.5), Math.PI, 0); ctx.fill();
    };
    if (ph === 'cast') { const k = Math.sin(F.vt * 3) * 0.4; line(tx + k, ty + 3, 0); bob(tx + k, ty + 3, 0); return; }   // şamandıra kamışın ucunda sallanır
    if (ph === 'wait' && u < 0.5) {
      // şamandıra yay çizip suya iner
      const k = clamp((u - 0.1) / 0.4, 0, 1), x = tx + (fx - tx) * k, y = ty + (fy - ty) * k - Math.sin(k * Math.PI) * 9;
      line(x, y, 0); bob(x, y, 0);
      return;
    }
    if (ph === 'wait' && u < .86) ring(fx,fy,1.4 + (u-.5)*12,.64*(.86-u)/.36);
    if (ph === 'end') {
      if (!F.caught) return;   // misina sarıldı ya da koptu
      // misinanın ucunda balık çırpınır
      const sw = Math.sin(F.vt * 9) * 0.5, x = tx + Math.sin(F.vt * 2.4) * 0.6, y = ty + 5;
      line(x, y - 1.4, 0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2 + sw);
      ctx.fillStyle = '#b8c4c8'; ctx.beginPath(); ctx.ellipse(0, 0, 2.4, 0.95, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a9aa0'; ctx.beginPath(); ctx.moveTo(2.2, 0); ctx.lineTo(3.4, -0.9); ctx.lineTo(3.4, 0.9); ctx.fill();
      ctx.restore();
      return;
    }
    if (ph === 'reel') {
      const tn = clamp(st.tension, 0, 1);
      line(fx, fy, (1 - tn) * 4);
      // çekilen şamandıranın ardında köpük izi
      ctx.strokeStyle = 'rgba(235,242,245,0.55)'; ctx.lineWidth = 0.5;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + c * 3.2 - s * sd * 1.6, fy + s * 3.2 + c * sd * 1.6); ctx.stroke(); }
      bob(fx + Math.sin(F.vt * 11) * 0.3, fy, 0.45);
      return;
    }
    // bekleyiş ve vuruş: yüzer, vurunca batıp çıkar
    const dip = ph === 'bite' ? (Math.sin(u * 14) > -0.2 ? 0.85 : 0.2) : 0, y = fy + Math.sin(F.vt * 2.2) * 0.35;
    line(fx, y, 3);
    const rp = (F.vt % 1.8) / 1.8; ring(fx, fy, 1.4 + rp * 3, 0.45 * (1 - rp));
    if (ph === 'bite') ring(fx, fy, 1.6 + ((u * 3) % 1) * 3.4, 0.7 * (1 - (u * 3) % 1));
    bob(fx, y, dip);
  },

  /* ================= ölürken yığılma =================
     Ayakta vurulan sendeler (savrulma kayması sürer), dizlerinin üstüne çöker (eller karnında), sırtüstü yığılır; oturan
     oturduğu yerden geriye yığılır. Kalkmanın tersi; yalnız görünüş (ceset ilk andan ceset sayılır). Patlamada savrulur,
     eyerden vurulan düşer, yerde yatan zaten yatıyor: bunlarda oynamaz. */
  DIE_T: 0.8,
  // Saldırganın tersine, yönü bilinmiyorsa sırtüstü.
  fallDirection(e, by) {
    return Number.isFinite(by?.x) && Number.isFinite(by.y) && (by.x !== e.x || by.y !== e.y)
      ? Math.atan2(e.y - by.y, e.x - by.x) : e.ang + Math.PI;
  },
  playerFall(P, mode, cause, by) {
    const soft = mode === 'faint' || ['hunger', 'thirst', 'heat', 'cold', 'sick', 'tired', 'zehir'].includes(cause);
    const k0 = P.sitAt ? 0.5 : P.rise ? clamp(P.rise.t / P.rise.dur, 0, 1) : 1;
    P.mountAnim = P.rise = P.sitAt = null;
    P.aiming = false;
    return P.lastFall = { mode, soft, start: performance.now(), t: 0, dur: soft ? 1.12 : 0.9,
      k0, face: P.ang, dir: this.fallDirection(P, by) };
  },
  playerDrop(P) {
    // Bayılmada dünya saati durur. Geçiş ve kararma aynı gerçek zamanı izler.
    const D = P.lastFall;
    if (!D || G.state !== D.mode) return null;
    D.t = Math.min(D.dur, (performance.now() - D.start) / 1000);
    return D;
  },
  unconscious(e, by) {
    if (e.fall || e.hop || e.mounted || e.held) return;
    e.collapse = { t: 0, dur: 0.95, k0: 1, face: e.ang, soft: true };
    e.ang = this.fallDirection(e, by);
    e.rise = null;
  },
  die(e, how, ps, by) {
    if (how === 'explosion' || e.fall || e.hop || e.mounted || e.bound || !this.near(e)) return;
    if (ps === 'hurt' || ps === 'sleep' || ps === 'downed' || ps === 'lassoed' || ps === 'tied') return;
    const sit = ps === 'sit';
    e.die = { t: 0, dur: sit ? 0.5 : this.DIE_T, k0: sit ? 0.5 : 1, face: e.ang };
    e.ang = this.fallDirection(e, by);   // sırtüstü düşer (baş geriye); kurşun savurursa yönü knock belirler
    e.rise = null;
  },
  diePose(e, D = e.collapse || e.die) {
    const dir = D.dir ?? e.ang, k = D.k0 * (1 - Math.min(1, D.t / D.dur)), p = this._dp || (this._dp = { stage: '', ang: 0, q: 0 }), face = dir + Math.PI;
    if (k < 0.14) { p.stage = 'lie'; p.ang = dir; p.q = 0; }
    else if (k < 0.5) { p.stage = 'sit'; p.ang = face; p.q = (k - 0.14) / 0.36; }
    else if (k < 0.76) { p.stage = 'kneel'; p.ang = face; p.q = 0; }
    else { p.stage = 'stagger'; p.q = (k - 0.76) / 0.24; p.ang = face + (1 - p.q) * 0.35 * (e.id % 2 ? 1 : -1); }   // sendelerken gövde döner
    return p;
  },
  dieSt(p) { return p.stage === 'lie' ? { lying: true, noPool: true } : p.stage === 'sit' ? { sit: p.q } : p.stage === 'kneel' ? { kneel: 'clutch' } : p.q > 0.55 ? {} : { crouch: true }; },
  // uyuyanın başından yükselen "z"ler (iki çizici ortak; dünya koordinatında)
  sleepZ(ctx, e) {
    const a = e.ang + Math.PI, hx = e.x + Math.cos(a) * 6, hy = e.y + Math.sin(a) * 6 - 3;
    ctx.strokeStyle = '#f8f0de'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      const u = (G.t * 0.42 + i / 3 + (e.id % 7) * 0.13) % 1, s = 1.3 + u * 1.7, x = hx + u * 5 + Math.sin(u * 6 + i) * 0.8, y = hy - u * 11;
      ctx.globalAlpha = Math.min(1, u * 5) * Math.min(1, (1 - u) * 2.5) * 0.95;
      ctx.beginPath(); ctx.moveTo(x - s / 2, y - s / 2); ctx.lineTo(x + s / 2, y - s / 2); ctx.lineTo(x - s / 2, y + s / 2); ctx.lineTo(x + s / 2, y + s / 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  /* ================= NPC'nin ata binip inmesi =================
     Oyuncunun binişindeki gibi yay çizen kısa bir sıçrama. on: yerden (sx, sy) eyere (hx, hy; e.x, e.y orası olur),
     değilse eyerden (hx, hy) yere (e.x, e.y). Binerken at eyeriyle beklediği yerde çizilir. ghost: at bir varlık değilse
     (koruma, Sully) binerken arkadan tırısla gelir, inince öne doğru uzaklaşıp gözden kaybolur. Bu sürede yapay zekâ bekler. */
  HOP_T: 0.72,
  hop(e, on, o) {
    e.hop = { on, t: 0, dur: o.dur || this.HOP_T, sx: o.sx, sy: o.sy, hx: o.hx, hy: o.hy, ha: o.ha === undefined ? e.ang : o.ha, fa: e.ang, ghost: !!o.ghost, h: o.h || null, side: o.side || 1, then: o.then || null, cab: !!o.cab }; if (o.t) e.hop.t = o.t; if (o.h) { if (o.cab) (o.h.fare = o.h.fare || []).push(e); else o.h.boarder = e; }
    e.mv = 0; e.path = null; e.kb = null;
    if (o.ghost && o.look) this.ghostHorse(o.look, o.hx, o.hy, e.hop.ha, on, e.hop.dur);
    if (dist2(o.hx, o.hy, G.player.x, G.player.y) < 300 * 300) Audio_.step(0.2, true);
  },
  hopPose(e) {
    const H = e.hop, k = Math.min(1, H.t / H.dur), m = k * k * (3 - 2 * k), p = this._hp || (this._hp = { x: 0, y: 0, z: 0, ang: 0, seated: false });
    const fx = H.on ? H.sx : H.hx, fy = H.on ? H.sy : H.hy, tx = H.on ? H.hx : e.x, ty = H.on ? H.hy : e.y;
    p.x = fx + (tx - fx) * m; p.y = fy + (ty - fy) * m;
    p.z = Math.sin(k * Math.PI) * (H.on ? 6 : 5);
    p.seated = H.on ? k > 0.7 : k < 0.3;
    p.ang = H.on ? (k > 0.6 ? H.ha : Math.atan2(H.hy - H.sy, H.hx - H.sx)) : H.fa;
    return p;
  },
  hopTick(e, dt) {
    const H = e.hop;
    e.mv = 0; e.kb = null; e.phase = (e.phase || 0) + dt * 10;
    if (H.h) boardSounds(H, Math.min(1, H.t / H.dur));   // arabaya biniyor ya da iniyor (js/boarding.js)
    if ((H.t += dt) >= H.dur) { e.hop = null; if (H.h && H.h.boarder === e) H.h.boarder = null; if (H.on) { e.ang = H.ha; e.hAng = H.ha; } else if (H.h) e.ang = H.ha + (H.cab ? 1 : -1) * H.side * Math.PI / 2; if (H.then) H.then(e); }
  },
  /* Klasik çizici: binerken bekleyen at (ghost değilse), gölge ve sıçrayan kişi */
  hopDraw(ctx, e) {
    const H = e.hop, p = this.hopPose(e);
    if (H.on && !H.ghost && e.mounted) Spr.horse(ctx, H.hx, H.hy, H.ha, e.mounted, { phase: 0, mv: 0, saddle: true });
    Spr.shadow(ctx, p.x + 1, p.y + 2.5, 5, 3, 0.25);
    ctx.save(); ctx.translate(0, -p.z);
    Spr.human(ctx, p.x, p.y, p.ang, e.look, p.seated ? { riding: true } : { walk: e.phase || 0, mv: 0.5 });
    ctx.restore();
  },
  /* Varlık olmayan at: binerken arkadan gelir (dur), inince öne uzaklaşıp solar. Klasikte vis dizisine girer (draw),
     melezde HY bu listeyi atlarla birlikte çizer. */
  ghostHorse(look, x, y, ang, on, dur) {
    const g = { kind: 'ghostH', look, ang, on, t: 0, dur: on ? dur : 1.15, x0: x, y0: y, x1: x, y1: y, x, y, a: on ? 0 : 1, phase: 0, mv: 0.7,
      draw(ctx) { ctx.save(); ctx.globalAlpha = this.a; Spr.horse(ctx, this.x, this.y, this.ang, this.look, { phase: this.phase, mv: this.mv, saddle: true }); ctx.restore(); } };
    if (on) { g.x0 = x - Math.cos(ang) * 26; g.y0 = y - Math.sin(ang) * 26; } else { g.x1 = x + Math.cos(ang) * 34; g.y1 = y + Math.sin(ang) * 34; }
    g.x = g.x0; g.y = g.y0;
    this.ghosts.push(g);
  },
  ghostTick(dt) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i], k = Math.min(1, (g.t += dt) / g.dur), m = g.on ? 1 - (1 - k) * (1 - k) : k * k;
      g.x = g.x0 + (g.x1 - g.x0) * m; g.y = g.y0 + (g.y1 - g.y0) * m; g.phase += dt * 9;
      g.a = g.on ? Math.min(1, k / 0.45) : k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
      if (k >= 1) this.ghosts.splice(i, 1);
    }
  },

  /* ================= yeme, içme, sigara (oyuncu) =================
     Sağ el aşağıdan ağza gelir, elinde ne varsa görünür: ekmek, şişe, matara, tas, sigara, hap. Yürürken de olur (sol kol
     sallanır, atlıyken dizginde kalır); nişan alınca, ateş edince ya da doldururken yarıda kalır. Avuçla su (scoop) ve
     sargı (bandage) gibi elleri meşgul edenlerde durulur. */
  ACT_T: { eat: 2.05, drink: 1.68, canteen: 1.86, cup: 1.6, smoke: 2.22, rinse: 2.1, subdue: .84, pill: 0.6, salts: 0.8, bandage: 2.1, rub: 1.8, scoop: 1.92 },
  act(P, k, col) {
    P.act = { k, t: 0, dur: this.ACT_T[k] || 1, col: col || null, q: 0, puff: false };
  },
  /* oyuncu bir yere geçiyor (kayığa, kıyıya, ateşin başına): konumu hemen oradadır, görüntüsü oraya adım atar ya da yürür
     (js/view3d.js). k: 'boat' büyük adım, 'walk' yürüyüş; kısa mesafede gerekmez */
  stepFrom(P, x, y, ang, k) {
    const d = dist(x, y, P.x, P.y); if (d < 3 || d > 90 || !Reflex.on3()) return; const W = G.world;
    Phys.hide(P, 'stepA', { k, x, y, ang, z: W.groundZ(x, y) - Math.min(9, W.waterDepth(x, y)), t0: G.t, dur: k === 'walk' ? clamp(d / 62, 0.25, 1.1) : 0.62 + d / 130, d });
  },
  /* elin ağza yakınlığı (0 aşağıda, 1 ağızda) */
  actQ(A) {
    const u = clamp(A.t/A.dur, 0, 1);
    const pulse = (a,b,c,d) => ActorMotion.ease((u-a)/(b-a)) * (1-ActorMotion.ease((u-c)/(d-c)));
    switch (A.k) {
      case 'eat': return pulse(0,.19,.28,.49) + pulse(.49,.67,.76,1);
      case 'smoke': return pulse(.03,.29,.54,.82);
      case 'cup': return pulse(.04,.32,.61,.94);
      case 'scoop': case 'rinse': return pulse(.24,.54,.72,.94);
      case 'subdue': return pulse(0,.41,.58,1);
      case 'pill': return Math.sin(u*Math.PI);
      default: return pulse(0,.31,.68,1);
    }
  },
  // Aynı el, soluk ve baş ritmi her iki çizicide ve kasabalılarda kullanılır.
  activity(st) {
    if (st.act) return st.act;
    const k = st.anim;
    if (k !== 'eat' && k !== 'drink' && k !== 'smoke') return null;
    const cycle = k === 'eat' ? 2.7 : k === 'smoke' ? 6 : 6.5;
    const a = { k, t:(st.animT || 0)%cycle, dur:this.ACT_T[k] };
    a.q = this.actQ(a) * ActorMotion.ease(((st.animDur || Infinity)-(st.animT || 0))/.25);
    return a;
  },
  activityFrame(a) {
    const u = clamp(a.t/a.dur,0,1), q = a.q;
    const sip = a.k === 'drink' || a.k === 'canteen' || a.k === 'cup';
    const chew = a.k === 'eat' ? Math.sin(10*Math.PI*u) * (1-q) * Math.sin(Math.PI*u) : 0;
    const tilt = sip ? q * (a.k === 'cup' ? .55 : 1) * (.92 - .08*Math.cos(8*Math.PI*u)) : 0;
    const nod = .18*tilt - .09*q*(sip ? 0 : 1) + .055*chew;
    return { q, u, tilt, nod, arc:4*q*(1-q), bite:a.k === 'eat' && u>.32 ? .73 : 1 };
  },
  /* eşyadan hareket: yiyecek, içecek (şişe, tas), sigara, hap, sargı, merhem, koku tuzu */
  actOf(id, it) {
    const e = it.e || {}, liquid = (e.thirst > 0 && !e.hunger) || e.drunk;
    if (id === 'cigar' || id === 'cigarette') return ['smoke'];
    if (id === 'bandage') return ['bandage'];
    if (id === 'liniment' || id === 'soap_bar') return ['rub'];
    if (id === 'smelling_salts') return ['salts'];
    if (id === 'antidote' || id === 'quinine') return ['pill'];
    if (/coffee|tea|soup|stew/.test(id)) return ['cup'];
    if (liquid || (it.c === 'med' && id !== 'tobacco')) return ['drink', /whisk|cognac/.test(id) ? '#6a4a2a' : id === 'beer' ? '#7a5a1a' : id === 'health_cure' ? '#9a2a2a' : /tonic|oil|laudanum/.test(id) ? '#3a5a6a' : '#4a5a3a'];
    const col = /bean|peach/.test(id) ? '#8a8a90' : /apple|berr/.test(id) ? '#a83a2a' : /jerky|game|big|bird/.test(id) ? '#7a3a22' : /fish/.test(id) ? '#9a9a8a'
      : /cheese|corn/.test(id) ? '#d8b850' : id === 'chocolate' ? '#4a2a1a' : it.c === 'herb' || id === 'tobacco' ? '#5a7a3a' : '#b07a40';
    return ['eat', col];
  },
  splashHands(p, ang) {
    const x = p.x + Math.cos(ang)*6, y = p.y + Math.sin(ang)*6;
    for (let i=0; i<6; i++) G.parts.add('splash', x, y, rnd(-9,9), rnd(-8,6), rnd(.2,.45), .65);
  },
  actTick(P, dt) {
    const A = P.act;
    if (P.aiming || P.swing > 0 || P.reloadT > 0 || P.carry || P.rise || P.mountAnim) { P.act = null; return; }
    A.t += dt; A.q = this.actQ(A);
    if ((A.k === 'scoop' || A.k === 'rinse') && !A.puff && A.q > .55) {
      A.puff = true;
      this.splashHands(P, P.ang);
    }
    if (A.k === 'smoke' && !A.puff && A.t / A.dur > 0.66) {
      // nefesi verir: ağızdan bir tutam duman
      A.puff = true;
      const a = P.ang, x = P.x + Math.cos(a) * 5, y = P.y + Math.sin(a) * 5 - 6;
      for (let i = 0; i < 3; i++) G.parts.add('smoke', x, y, Math.cos(a) * 8 + rnd(-3, 3), Math.sin(a) * 8 - rnd(4, 8), rnd(0.9, 1.4), 1 + i * 0.4, '222,218,210');
    }
    if (A.t >= A.dur) P.act = null;
  },

  /* ================= silah doldurma (oyuncu ve NPC) =================
     reloadT sürerken: tabancada tambur açık, sağ el kemerden fişek taşır (üç gidiş-geliş); karabinada tüfek çaprazlama,
     fişekler yan kapaktan; tek atımlıkta bir kez; çift namlulu av tüfeğinde namlular kırık, iki fişek; yayda sağ el sırttaki
     ok kılıfından kirişe. Doldururken nişan duruşu yerine bu çizilir. */
  reloadSt(e, wid, dur) {
    const W = WEAPONS[wid];
    if (!W || !(e.reloadT > 0)) return null;
    const wk = W.kind === 'pistol' ? 'pistol' : W.kind === 'bow' ? 'bow' : wid === 'shotgun' ? 'shotgun' : W.clip === 1 ? 'single' : 'long';
    return { wk, n: wk === 'pistol' || wk === 'long' ? 3 : wk === 'shotgun' ? 2 : 1, q: dur > 0 ? clamp(1 - e.reloadT / dur, 0, 1) : 0 };
  },

  /* ================= isabet tepkisi =================
     Vurulan ya da yumruk yiyen (ölmeyen) kişi vuruş yönünde kısa bir sarsılır: gövde geriye itilir ve yana döner, hemen
     toparlanır. Yalnızca görünüş; konumu ve yapay zekâsı değişmez. Ekran sarsıntısı kapalıysa da olur (kamera oynamaz). */
  FLINCH_T: 0.3,
  flinch(e, ang, pow = 1, how) {
    if (!e || e.dead) return;
    Reflex.hit(e, ang, clamp(pow, 0.4, 1.4), how);   // 3B: iskelette, yerine göre (js/reflex.js)
    e.flinch = { t: 0, ang, pow: clamp(pow, 0.4, 1.4), sd: Math.random() < 0.5 ? -1 : 1 };
  },
  /* [dx, dy, dönüş] (tek dizi); sarsılma yoksa null */
  flinchOff(e) {
    const F = e.flinch;
    if (!F || Reflex.on3()) return null;
    const k = F.t / this.FLINCH_T, env = k < 0.22 ? k / 0.22 : Math.max(0, 1 - (k - 0.22) / 0.78), o = this._fo || (this._fo = [0, 0, 0]);
    const d = 2.4 * F.pow * env * env * (3 - 2 * env);
    o[0] = Math.cos(F.ang) * d; o[1] = Math.sin(F.ang) * d; o[2] = F.sd * 0.32 * F.pow * env;
    return o;
  },
  flinchTick(e, dt) { if (e.flinch && (e.flinch.t += dt) >= this.FLINCH_T) e.flinch = null; },

  /* Vurulan kişinin şapkası uçar ve yerde kalır */
  /* ---- Kement ve dinamit (iki çizici ortak): nişanda başın üstünde dönen ilmek, elde yanan fitil; atınca kol
     arkadan (kementte baş üstünden) öne savrulur. Yerel koordinat: x ileri, y sağ yan ---- */
  throwHand(wk, k) {
    const e = k * k * (3 - 2 * k);
    if (wk === 'lasso') return [1.2 + 7.4 * e, 2.4 - e + Math.sin(e * Math.PI) * 1.6];
    const u = 1 - e;   // dinamit: omuz arkasından yay çizerek öne
    return [-3 * u * u + 5 * u * e + 8 * e * e, 7 * u * u + 17.2 * u * e + 2 * e * e];
  },
  locPt(x, y, ang, lx, ly) { const c = Math.cos(ang), s = Math.sin(ang); return [x + c * lx - s * ly, y + s * lx + c * ly]; },
  throwOver(ctx, x, y, ang, wk, swing, skin) {
    if (swing > 0) return;
    if (typeof D3 !== 'undefined' && D3.on3D && D3.on3D()) return;   // 3B'de dinamit elde, kement baş üstünde
    if (wk === 'lasso') {
      // ilmek eli çevresinde döner (el ilmeğin kenarında); kısa ip elden düğüme gider, düğüm dönüşü belli eder
      const [hx, hy] = this.locPt(x, y, ang, 1.2, 2.4), a = G.t * 12, R = 4.4, cx = hx + Math.cos(a) * R, cy = hy + Math.sin(a) * R;
      const na = a + Math.PI - 1.2, nx = cx + Math.cos(na) * R, ny = cy + Math.sin(na) * R;
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60,40,20,0.3)';
      ctx.beginPath(); ctx.arc(cx + 0.5, cy + 0.7, R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 0.8; ctx.strokeStyle = '#c8a870';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.moveTo(hx, hy); ctx.lineTo(nx, ny); ctx.stroke();
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(nx - 0.6, ny - 0.6, 1.2, 1.2);
      if (skin) { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, 1.1, 0, TAU); ctx.fill(); }
    } else if (wk === 'throw') {
      // fitilin ucu titreşerek yanar, çevresine kıvılcım saçar
      const [fx, fy] = this.locPt(x, y, ang, 0.5, 7.7), q = G.t * 37;
      ctx.fillStyle = 'rgba(255,190,80,0.35)'; ctx.beginPath(); ctx.arc(fx, fy, 1.7 + Math.sin(q * 0.7) * 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = Math.sin(q) > 0 ? '#fff0a0' : '#ffa040'; ctx.fillRect(fx - 0.6, fy - 0.6, 1.2, 1.2);
      ctx.fillStyle = '#fff4c0';
      ctx.fillRect(fx + Math.sin(q * 1.7) * 1.3 - 0.25, fy + Math.cos(q * 1.3) * 1.3 - 0.25, 0.5, 0.5);
      ctx.fillRect(fx + Math.cos(q * 2.3) * 1.6 - 0.25, fy + Math.sin(q * 0.9) * 1.6 - 0.25, 0.5, 0.5);
    }
  },
  hatOff(e, ang, spd = 60) {
    if (!e || e.kind !== 'npc' || !e.look || !e.look.hat || e.look.hat === 'none') return;
    const L = e.look;
    this.hats.push({ x: e.x, y: e.y, z: 7, vz: rnd(30, 55), vx: Math.cos(ang) * spd + rnd(-10, 10), vy: Math.sin(ang) * spd + rnd(-10, 10), rot: e.ang, vr: rnd(-9, 9), hat: L.hat, col: L.hatCol, age: 0 });
    e.look = Object.assign({}, L, { hat: 'none' });
    if (this.hats.length > 30) this.hats.shift();
  },
  /* Namlu ışığı (gece ortamı bir anlığına aydınlatır) */
  muzzle(x, y) { if (this.flashes.length < 24) this.flashes.push({ x, y, t: 0.07 }); },
  /* Dinamit: kalıcı yanık izi, bitkileri dışarı iten şok dalgası, uzun süren toz */
  explosion(x, y) {
    const W = G.world, t = W.tileAtPx(x, y);
    if (!isWaterT(t)) this.decals.push({ x, y, r: rnd(15, 19), seed: Math.random() * 1000, age: 0, life: 420 });
    if (this.decals.length > 20) this.decals.shift();
    this.blasts.push({ x, y, t: 0 });
    const col = DUST_C[t] || '150,130,100';
    if (!Phys.on) for (let k = 0; k < 18; k++) { const a = Math.random() * TAU, s = rnd(10, 45); G.parts.add('dust', x + Math.cos(a) * 6, y + Math.sin(a) * 6, Math.cos(a) * s, Math.sin(a) * s, rnd(2.5, 4.5), rnd(4, 7), col); }
    if (!Phys.on) for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, s = rnd(30, 120), p = G.parts.add('chip', x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(1.2, 2.4), rnd(1, 2), pick(['#4a3a2a', '#6a5a44', '#2a2018'])); if (p) p.vz = rnd(40, 110); }
    this.hitStop(0.08);
    const P = G.player, d = dist(P.x, P.y, x, y);
    if (d < 320 && this.motion) { const a = Math.atan2(P.y - y, P.x - x), k = 5 * (1 - d / 320); G.fx.kx = (G.fx.kx || 0) + Math.cos(a) * k; G.fx.ky = (G.fx.ky || 0) + Math.sin(a) * k; }
  },
  /* 3B patlama: karada ateş topu, taş ve tahta parçaları; suda su sütunu */
  blast3D(x, y) {
    const W = G.world, z = typeof G.floorZ === 'function' ? G.floorZ(x, y) : 0, wood = !!(W.buildingAtPx(x, y) || W.buildingAtPx(x + 20, y) || W.buildingAtPx(x - 20, y) || W.buildingAtPx(x, y - 20));
    Phys.fireball(x, y, z, 1);
    if (W.waterDepth(x, y) > 3) { Phys.splash(x, y, z, 1.6); return; }
    Phys.debris('rock', x, z, y, wood ? 6 : 12, 95, { up: 105 });
    Phys.debris('wood', x, z, y, wood ? 12 : 4, 105, { up: 110 });
  },
  /* Oyuncuya nereden vurulduğu: ekran kenarında kırmızı iz */
  hurtFrom(x, y) { if (this.hits.length < 6) this.hits.push({ a: Math.atan2(y - G.player.y, x - G.player.x), t: 0.9 }); },

  /* ================= at ve binici ================= */
  /* Nal başına toz: hız arttıkça bulut büyür ve geride kalır; suda sıçrama */
  hoof(h, t) {
    const c = Math.cos(h.ang), s = Math.sin(h.ang), k = clamp((h.spd - 60) / 100, 0, 1);
    if (Phys.on) { Phys.hoof(h.x, h.y, c, s, k, t); return; }   // 3B: toz bulutu, kopan toprak, suda sıçrama (js/physics3d.js)
    if (isWaterT(t)) {
      G.parts.add('splash', h.x, h.y, 0, 0, 0.5, 5);
      for (let i = 0; i < 2 + k * 5; i++) { const p = G.parts.add('drop', h.x + rnd(-4, 4), h.y + rnd(-2, 3), -c * rnd(5, 25) + rnd(-12, 12), -s * rnd(5, 25) + rnd(-8, 8), 1, 1); if (p) p.vz = rnd(30, 70) * (0.6 + k); }
      return;
    }
    const col = DUST_C[t];
    if (!col || t === T.MUD || t === T.SWAMP || this.wet > 0.5) return;
    for (let i = 0, n = 1 + Math.round(k * 2); i < n; i++) G.parts.add('dust', h.x - c * 9 + rnd(-3, 3), h.y - s * 9 + rnd(-2, 2), -c * rnd(10, 30) * k + rnd(-8, 8), -s * rnd(10, 30) * k + rnd(-8, 8), rnd(0.7, 1.2) + k * 0.6, rnd(2, 3) + k * 1.5, col);
  },
  /* Sert duruşta ya da çarpmada şahlanma */
  rear(h, big) {
    if (h.rearT > 0) return;
    h.rearT = 0.9; h.spd = 0; Audio_.neigh(h.x, h.y);
    const col = DUST_C[G.world.tileAtPx(h.x, h.y)];
    if (col) for (let i = 0; i < (big ? 7 : 4); i++) G.parts.add('dust', h.x + rnd(-6, 6), h.y + rnd(-3, 3), rnd(-14, 14), rnd(-10, 6), rnd(0.8, 1.4), rnd(2.5, 4), col);
  },
  rearK(h) { return h.rearT > 0 ? Math.sin(Math.PI * Math.min(1, (1 - h.rearT / 0.9) * 1.25)) : 0; },
  /* Bekleme hâlleri: oyuncu etrafa bakar, şapkasını düzeltir; at başını sallar, eşinir */
  idle(e, dt, moving) {
    const k = e._idle || (e._idle = { t: 0, next: rnd(4, 7), act: null, a: 0, base: 0 });
    if (moving || (e.kind !== 'horse' && (e.aiming || e.carry))) { k.t = 0; k.act = null; e.idleA = 0; e.hatK = 0; e.nod = 0; return; }
    k.t += dt;
    if (!k.act && k.t > k.next) {
      k.t = 0; k.next = rnd(5, 10);
      k.act = e.kind === 'horse' ? (Math.random() < 0.6 ? 'shake' : 'paw') : (Math.random() < 0.65 ? 'look' : 'hat');
      k.a = 0; k.base = e.ang; k.dir = Math.random() < 0.5 ? 1 : -1;
    }
    e.idleA = 0; e.hatK = 0; e.nod = 0;
    if (!k.act) return;
    k.a += dt;
    const u = k.a;
    if (k.act === 'count') { Antics.countHooves(e,k,dt); return; }
    if (k.act === 'look') { e.idleA = k.dir * Math.sin(Math.min(1, u / 2.4) * TAU) * 0.7; if (u > 2.4) k.act = null; }
    else if (k.act === 'hat') { e.hatK = Math.sin(Math.min(1, u / 0.7) * Math.PI); if (u > 0.7) k.act = null; }
    else if (k.act === 'shake') { e.nod = Math.sin(u * 22) * 1.6 * (1 - u / 0.8); if (u > 0.8) k.act = null; }
    else if (k.act === 'paw') {
      if (Math.floor(u / 0.45) !== Math.floor((u - dt) / 0.45)) {
        const c = Math.cos(e.ang), s = Math.sin(e.ang), col = DUST_C[G.world.tileAtPx(e.x, e.y)];
        if (col) G.parts.add('dust', e.x + c * 7, e.y + s * 7, c * 6 + rnd(-4, 4), s * 6 + rnd(-4, 4), 0.8, 1.8, col);
        Audio_.step(0.04, true);
      }
      if (u > 1.4) k.act = null;
    }
  },

  /* ================= güncelleme ================= */
  update(dt) {
    const P = G.player, W = G.world, C = G.cam;
    // oyuncu tepmesi ve kamera tepmesi söner
    if (P.rec) { const f = Math.exp(-dt * 18); P.rec.x *= f; P.rec.y *= f; if (Math.abs(P.rec.x) + Math.abs(P.rec.y) < 0.05) P.rec = null; }
    const kf = Math.exp(-dt * 14); G.fx.kx = (G.fx.kx || 0) * kf; G.fx.ky = (G.fx.ky || 0) * kf;
    for (let i = this.flashes.length - 1; i >= 0; i--) if ((this.flashes[i].t -= dt) <= 0) this.flashes.splice(i, 1);
    for (let i = this.blasts.length - 1; i >= 0; i--) if ((this.blasts[i].t += dt) > 1.4) this.blasts.splice(i, 1);
    for (let i = this.hits.length - 1; i >= 0; i--) if ((this.hits[i].t -= dt) <= 0) this.hits.splice(i, 1);
    for (let i = this.decals.length - 1; i >= 0; i--) if ((this.decals[i].age += dt) > this.decals[i].life) this.decals.splice(i, 1);
    this.ghostTick(dt);
    this.flinchTick(P, dt);
    Reflex.tick(dt);
    // elde yanan dinamit fitili kıvılcım saçar
    if (!Phys.on && P.weapon === 'dynamite' && P.aiming && !(P.swing > 0) && Math.random() < dt * 16) { const f = this.locPt(P.x, P.y, P.ang, 0.5, 7.7); G.parts.add('spark', f[0], f[1], rnd(-8, 8), rnd(-14, 0), 0.25, 1); }
    // savrulan cesetler
    for (const e of G.ents) {
      if (e.flinch) this.flinchTick(e, dt);
      if (e.collapse && (e.state !== 'downed' || e.dead || e.held || (e.collapse.t += dt) >= e.collapse.dur)) e.collapse = null;
      if (e.die && (e.die.t += dt) >= e.die.dur) e.die = null;
      const k = e.kb; if (!k || e.fall) continue;   // düşen kişiyi düşüş taşır
      e.move(k.vx * dt, k.vy * dt);
      const f = Math.exp(-dt * 7); k.vx *= f; k.vy *= f;
      if (Math.random() < 0.5 && e.kind === 'npc') G.parts.add('blood', e.x + rnd(-2, 2), e.y + rnd(-2, 2), 0, 0, 1.2, 1.3);
      if ((k.t -= dt) <= 0) e.kb = null;
    }
    // uçan şapkalar: zıplar, döner, yerde durur
    for (let i = this.hats.length - 1; i >= 0; i--) {
      const h = this.hats[i];
      h.age += dt;
      if (!h._b && (h.z > 0 || h.vz > 0)) {   // 3B'de gövdeyi fizik taşır (js/physics3d.js)
        h.vz -= 200 * dt; h.z += h.vz * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt;
        if (h.z <= 0) { h.z = 0; if (h.vz < -25) { h.vz = -h.vz * 0.3; h.vx *= 0.55; h.vy *= 0.55; h.vr *= 0.5; } else { h.vz = 0; h.vx = 0; h.vy = 0; h.vr = 0; } }
      }
      if (h.rd === undefined) h.rd = G.clock;
      if (G.clock - h.rd > 5 * 1440 || Math.abs(h.x - P.x) > 1100 || Math.abs(h.y - P.y) > 1100) { G.remHat(h); this.hats.splice(i, 1); }   // uzakta da yerinde kalır (js/remains.js)
    }
    // güneşin açısı: sabah gölgeler batıya uzun, öğlen kısa, akşam doğuya
    const hr = G.hour, dl = G.daylight;
    const u = clamp((hr - 6) / 13, 0, 1);
    this.sunDx = -(1 - 2 * u); this.sunLen = Math.abs(1 - 2 * u) * clamp(dl * 1.4, 0, 1);
    // ıslaklık: yağmurda artar, kesilince yavaşça kurur
    const env = G.envCache || {};
    const rain = env.rain || 0;
    if (rain > 0.15) this.wet = Math.min(1, this.wet + dt * 0.06 * rain); else this.wet = Math.max(0, this.wet - dt * 0.0035);
    if (G.insideB || G.state !== 'play') return;
    const x0 = C.ox, y0 = C.oy, vw = G.vw, vh = G.vh, biome = W.areaTile(P.x, P.y), day = dl > 0.6;
    // Ayarlar → Grafik → Çevre Ayrıntıları kapalıysa yenileri doğmaz (var olanlar biter)
    const amb = !!G.settings.ambient;
    const dryB = biome === T.DESERT || biome === T.DRY || biome === T.REDROCK || biome === T.SAND || biome === T.MESA;
    // toz şeytanı: kurak arazide, öğleden sonra, rüzgârlı ve kuru havada
    if (amb && dryB && day && hr > 11 && hr < 18 && rain < 0.1 && this.devils.length < 1 && Math.random() < dt * 0.02) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.devils.push({ x: dir > 0 ? x0 - 30 : x0 + vw + 30, y: y0 + rnd(40, vh - 20), vx: dir * rnd(10, 22), vy: rnd(-5, 5), t: 0, life: rnd(28, 45), h: rnd(22, 34) });
    }
    for (let i = this.devils.length - 1; i >= 0; i--) {
      const d = this.devils[i];
      d.t += dt; d.x += (d.vx + Math.sin(d.t * 0.7) * 6) * dt; d.y += (d.vy + Math.cos(d.t * 0.5) * 4) * dt;
      if (Math.random() < dt * 6) { const col = DUST_C[W.tileAtPx(d.x, d.y)] || '190,160,120'; G.parts.add('dust', d.x + rnd(-3, 3), d.y + rnd(-2, 2), rnd(-8, 8), rnd(-6, 2), rnd(0.8, 1.4), rnd(1.5, 3), col); }
      if (d.t > d.life || d.x < x0 - 200 || d.x > x0 + vw + 200) this.devils.splice(i, 1);
    }
    // şahin gölgesi: gündüz açık arazide daire çizer
    const open = biome === T.GRASS || biome === T.DRY || biome === T.DESERT || biome === T.REDROCK;
    if (amb && !this.hawk && open && day && rain < 0.2 && Math.random() < dt * 0.01) this.hawk = { cx: P.x + rnd(-120, 120), cy: P.y + rnd(-80, 80), r: rnd(55, 90), a: Math.random() * TAU, w: rnd(0.25, 0.4) * (Math.random() < 0.5 ? 1 : -1), vx: rnd(-8, 8), vy: rnd(-6, 6), t: 0, life: rnd(30, 60) };
    if (this.hawk) {
      const h = this.hawk; h.t += dt; h.a += h.w * dt; h.cx += h.vx * dt; h.cy += h.vy * dt;
      if (h.t > h.life || Math.abs(h.cx - P.x) > 700 || Math.abs(h.cy - P.y) > 500) this.hawk = null;
    }
    // sıçrayan balık
    if (amb && day && this.fish.length < 2 && Math.random() < dt * 0.25) {
      for (let k = 0; k < 8; k++) {
        const x = x0 + rnd(20, vw - 20), y = y0 + rnd(20, vh - 20), tx = x >> 4, ty = y >> 4;
        if (!W.inb(tx, ty) || W.tile[ty * WW + tx] !== T.WATER || (W.flags[ty * WW + tx] & 2) || !W.isWaterPx(x + 12, y) || !W.isWaterPx(x - 12, y)) continue;
        const dir = Math.random() < 0.5 ? 1 : -1;
        this.fish.push({ x, y, dir, t: 0, dur: rnd(0.45, 0.7), len: rnd(10, 16) });
        G.parts.add('splash', x, y, 0, 0, 0.45, 2); FX.ripple(x, y, 1, 8, 1); Phys.splash(x, y, null, 0.22);
        break;
      }
    }
    for (let i = this.fish.length - 1; i >= 0; i--) {
      const f = this.fish[i]; f.t += dt;
      if (f.t >= f.dur) { const ex = f.x + f.dir * f.len; G.parts.add('splash', ex, f.y, 0, 0, 0.5, 2.5); FX.ripple(ex, f.y, 1, 10, 1.2); Phys.splash(ex, f.y, null, 0.26); this.fish.splice(i, 1); }
    }
    // ateş böcekleri: yaz gecelerinde orman, bataklık ve çayırda
    const night = dl < 0.25, green = biome === T.FOREST || biome === T.SWAMP || biome === T.GRASS;
    if (amb && night && W.season === 1 && green && rain < 0.1) {
      while (this.flies.length < 22) this.flies.push({ x: x0 + rnd(0, vw), y: y0 + rnd(0, vh), vx: rnd(-6, 6), vy: rnd(-6, 6), ph: Math.random() * TAU, sp: rnd(1.2, 2.6) });
    } else if (this.flies.length) this.flies.length = 0;
    for (const f of this.flies) {
      f.vx += rnd(-12, 12) * dt; f.vy += rnd(-12, 12) * dt; f.vx *= 0.98; f.vy *= 0.98;
      f.x += f.vx * dt; f.y += f.vy * dt; f.ph += dt * f.sp;
      if (f.x < x0 - 20) f.x += vw + 40; else if (f.x > x0 + vw + 20) f.x -= vw + 40;
      if (f.y < y0 - 20) f.y += vh + 40; else if (f.y > y0 + vh + 20) f.y -= vh + 40;
    }
  },
  /* Bitkileri dışarı iten şok dalgası (FX.sway çağırır) */
  swayPush(x, y) {
    let k = 0;
    for (const b of this.blasts) {
      const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
      if (d > 110) continue;
      const wave = clamp(1 - Math.abs(d - b.t * 220) / 40, 0, 1) + clamp(1 - b.t / 1.4, 0, 1) * 0.3;
      k += (dx >= 0 ? 1 : -1) * (1 - d / 110) * wave * 0.9;
    }
    return k;
  },

  /* ================= çizim ================= */
  /* Zemin katmanı (varlıkların altında) */
  drawGround(ctx, x0, y0, x1, y1) {
    const W = G.world, t = G.t, dl = G.daylight;
    // ıslak zemin ve su birikintileri
    if (this.wet > 0.02 && !G.insideB) {
      ctx.fillStyle = `rgba(18,22,30,${this.wet * 0.13})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      const rain = (G.envCache && G.envCache.rain) || 0;
      for (let ty = Math.max(0, y0 >> 4); ty <= Math.min(WH - 1, y1 >> 4); ty++) for (let tx = Math.max(0, x0 >> 4); tx <= Math.min(WW - 1, x1 >> 4); tx++) {
        const i = ty * WW + tx, tl = W.tile[i];
        if (tl !== T.ROAD && tl !== T.TOWN && tl !== T.MUD && tl !== T.FARM && !isStoneT(tl)) continue;
        if (W.flags[i] & 8) continue;
        const h = hash2(tx, ty, 91);
        if (h > 0.07) continue;
        const cx = tx * TS + 4 + hash2(tx, ty, 92) * 8, cy = ty * TS + 4 + hash2(tx, ty, 93) * 8, rx = 3 + hash2(tx, ty, 94) * 4, ry = rx * 0.55;
        const a = clamp(this.wet * 1.4 - 0.3, 0, 1);
        if (a <= 0) continue;
        ctx.fillStyle = `rgba(62,78,96,${a * 0.75})`; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(190,210,225,${a * 0.25 * (0.4 + dl)})`; ctx.fillRect(cx - rx * 0.5, cy - ry * 0.4, rx * 0.8, 0.8);
        if (rain > 0.2 && Math.sin(t * 7 + h * 400) > 0.93) { ctx.strokeStyle = `rgba(200,220,235,${a * 0.6})`; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(cx + (h * 97 % 1) * rx - rx / 2, cy, 1.5, 0.8, 0, 0, TAU); ctx.stroke(); }
      }
    }
    if (this.hats3D) G.remGround(ctx, x0, y0, x1, y1);   // kan ve ocak izi (js/remains.js)
    // dinamit yanık izleri
    for (const d of this.decals) {
      if (d.x < x0 - 30 || d.x > x1 + 30 || d.y < y0 - 30 || d.y > y1 + 30) continue;
      const a = Math.min(1, (d.life - d.age) / 60) * 0.55;
      // dışa savrulmuş is çizgileri
      ctx.fillStyle = `rgba(30,24,16,${a * 0.45})`;
      for (let k = 0; k < 11; k++) {
        const ang = k / 11 * TAU + Math.sin(d.seed + k * 7.1) * 0.25, L = d.r * (1.15 + 0.55 * (0.5 + 0.5 * Math.sin(d.seed * 1.7 + k * 3.3))), w = 0.16;
        ctx.beginPath(); ctx.moveTo(d.x + Math.cos(ang - w) * d.r * 0.6, d.y + Math.sin(ang - w) * d.r * 0.42);
        ctx.lineTo(d.x + Math.cos(ang) * L, d.y + Math.sin(ang) * L * 0.7); ctx.lineTo(d.x + Math.cos(ang + w) * d.r * 0.6, d.y + Math.sin(ang + w) * d.r * 0.42); ctx.fill();
      }
      ctx.fillStyle = `rgba(24,18,12,${a})`;
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) { const ang = k / 16 * TAU, r = d.r * (0.75 + 0.25 * Math.sin(ang * 3 + d.seed) * Math.cos(ang * 5 + d.seed * 0.7)); const px = d.x + Math.cos(ang) * r, py = d.y + Math.sin(ang) * r * 0.7; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.fill();
      ctx.fillStyle = `rgba(10,8,6,${a * 0.6})`; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 0.5, d.r * 0.34, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(120,100,76,${a * 0.35})`; ctx.beginPath(); ctx.ellipse(d.x + 1, d.y + 1, d.r * 0.22, d.r * 0.15, 0, 0, TAU); ctx.fill();   // ortada savrulmuş taze toprak
    }
    // yerdeki şapkalar
    if (!this.hats3D) for (const h of this.hats) {
      if (h.x < x0 - 20 || h.x > x1 + 20 || h.y < y0 - 20 || h.y > y1 + 20) continue;
      Spr.shadow(ctx, h.x + 0.5, h.y + 1, 4, 2.4, 0.18);
      ctx.save(); ctx.translate(h.x, h.y - h.z); ctx.rotate(h.rot);
      Spr.hatTop(ctx, h.hat, h.col);
      ctx.restore();
    }
    // şahin gölgesi
    const hk = this.hawk;
    if (hk && !G.insideB) {
      const x = hk.cx + Math.cos(hk.a) * hk.r, y = hk.cy + Math.sin(hk.a) * hk.r * 0.7;
      const fade = Math.min(1, hk.t / 3, (hk.life - hk.t) / 3) * clamp(dl, 0, 1);
      const flap = Math.sin(hk.t * 9) > 0.7 ? 0.7 : 1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(hk.a + (hk.w > 0 ? Math.PI / 2 : -Math.PI / 2));
      ctx.fillStyle = `rgba(0,0,0,${0.16 * fade})`;
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(0, -7 * flap); ctx.lineTo(-1.5, -1); ctx.lineTo(-4, 0); ctx.lineTo(-1.5, 1); ctx.lineTo(0, 7 * flap); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },

  /* Varlıkların üstünde, cephelerden sonra: salınan saloon kapıları ve sıçrayan balık */
  drawAfterCovers(ctx, x0, y0, x1, y1, dt) {
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i], k = f.t / f.dur, x = f.x + f.dir * f.len * k, z = Math.sin(k * Math.PI) * 7;
      ctx.save(); ctx.translate(x, f.y - z); ctx.rotate(f.dir * (k - 0.5) * 1.6 + (f.dir < 0 ? Math.PI : 0));
      ctx.fillStyle = '#8a9aa4'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 1.2, 0, 0, TAU); ctx.fill();
      ctx.fillRect(-4.5, -1, 1.6, 2); ctx.restore();
    }
    const W = G.world, BS = W.buildings;
    for (let bi = 0; bi < BS.length; bi++) {
      const b = BS[bi];
      if ((b.type !== 'saloon' && b.type !== 'cantina' && b.type !== 'gambling') || b.shut) continue;
      const dx = b.door.x, by = (b.y + b.h) * TS;
      if (dx < x0 - 20 || dx > x1 + 20 || by < y0 - 20 || by > y1 + 20) continue;
      const S = b.swing || (b.swing = { a: 0, v: 0 });
      // kapıdan geçen biri kanatları iter
      for (let j = -1; j < G.ents.length; j++) {   // önce oyuncu, sonra varlıklar (yeni dizi yaratmadan)
        const e = j < 0 ? G.player : G.ents[j];
        if (e.kind !== 'npc' && e !== G.player) continue;
        if (Math.abs(e.x - dx) < 7 && Math.abs(e.y - (by - 8)) < 11) {
          const k = e._jd || (e._jd = { x: e.x, y: e.y }), vy = e.y - k.y;
          if (Math.abs(vy) > 0.05) S.v += (vy > 0 ? 1 : -1) * Math.min(40, Math.abs(vy) * 90) * dt * 6;
        }
        if (e._jd) { e._jd.x = e.x; e._jd.y = e.y; }
      }
      S.v += (-S.a * 60 - S.v * 3.2) * dt; S.a = clamp(S.a + S.v * dt, -1.35, 1.35);
      const wd = 3.6 * Math.cos(S.a), sh = S.a > 0 ? 0.15 : -0.1;
      ctx.globalAlpha = b.coverA === undefined ? 1 : b.coverA;
      const col = shadeHex('#5e3c22', sh * Math.abs(Math.sin(S.a)));
      for (let q = 0; q < 2; q++) {
        const lx = q ? dx + 4 - wd : dx - 4;
        ctx.fillStyle = col; ctx.fillRect(lx, by - 11, wd, 6);
        ctx.fillStyle = '#b08858'; ctx.fillRect(lx, by - 11, wd, 1); ctx.fillRect(lx, by - 6, wd, 0.8);   // üst ve alt kayıt
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; if (wd > 2) ctx.fillRect(lx + wd / 2 - 0.3, by - 10, 0.6, 4);   // çıta arası
      }
      ctx.globalAlpha = 1;
    }
  },
  /* Çatıların ve ağaçların üstü: bayraklar, çamaşır ipleri, toz şeytanları */
  drawHigh(ctx, x0, y0, x1, y1) {
    if (G.antics.fish) Antics.drawFish(ctx,G.antics.fish,(x,y,z) => [x,y-z]);
    const W = G.world, t = G.t, w = FX.wind, BS = W.buildings;
    for (let bi = 0; bi < BS.length; bi++) {
      const b = BS[bi], bx = b.x * TS, by = b.y * TS;
      if (bx > x1 + 40 || bx + b.w * TS < x0 - 40 || by > y1 + 60 || by + b.h * TS < y0 - 60) continue;
      if (b.type === 'sheriff' || b.type === 'county' || b.type === 'station' || b.type === 'bank') {
        // çatıda bayrak direği ve rüzgârda dalgalanan bayrak
        const px = bx + 10, py = by - 16;
        ctx.fillStyle = '#3a2a1a'; ctx.fillRect(px, py - 16, 1, 18);
        const dir = w.x >= 0 ? 1 : -1, str = 0.5 + w.s;
        for (let k = 0; k < 8; k++) {
          const wave = Math.sin(t * (5 + w.s * 4) - k * 0.9) * (0.6 + k * 0.18) * str;
          const col = b.type === 'sheriff' || b.type === 'county' ? (k % 2 ? '#e8e0d0' : '#a82a22') : (k % 2 ? '#2a4a7a' : '#d8d0c0');
          ctx.fillStyle = col; ctx.fillRect(px + 1 + dir * k * 1.1 - (dir < 0 ? 1.1 : 0), py - 16 + wave, 1.2, 5);
        }
      }
      if (b.type === 'laundry' || (b.type === 'house' && hash2(b.x, b.y, 61) < 0.35)) {
        // yan duvara gerilmiş çamaşır ipi
        const lx0 = bx + b.w * TS + 2, lx1 = lx0 + 26, ly = by + b.h * TS - 22;
        ctx.strokeStyle = '#5a4a38'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(lx0, ly); ctx.quadraticCurveTo((lx0 + lx1) / 2, ly + 3, lx1, ly); ctx.stroke();
        ctx.fillStyle = '#4a3624'; ctx.fillRect(lx1, ly, 1, 12);
        const cols = ['#e8e4d8', '#b8c8d8', '#c8a878', '#e8d8d0', '#8a9aaa'];
        for (let k = 0; k < 4; k++) {
          const cx = lx0 + 4 + k * 5.5, sag = Math.sin((k + 0.5) / 4 * Math.PI) * 2.6;
          const sw = Math.sin(t * (3 + w.s * 3) + k * 1.3 + b.x) * (0.8 + w.s * 1.6) + w.x * 2;
          ctx.save(); ctx.translate(cx, ly + sag); ctx.transform(1, 0, sw * 0.12, 1, 0, 0);
          ctx.fillStyle = cols[(k + b.x) % cols.length]; ctx.fillRect(-1.8, 0, 3.6, 4.5 + (k % 2) * 1.5);
          ctx.restore();
        }
      }
    }
    // toz şeytanları: dönen toz sütunu
    for (const d of this.devils) {
      if (d.x < x0 - 60 || d.x > x1 + 60 || d.y < y0 - 60 || d.y > y1 + 60) continue;
      const fade = Math.min(1, d.t / 4, (d.life - d.t) / 4);
      const col = DUST_C[W.tileAtPx(d.x, d.y)] || '190,160,120';
      ctx.fillStyle = `rgba(${col},${0.18 * fade})`; ctx.beginPath(); ctx.ellipse(d.x, d.y, 7, 3.2, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 16; i++) {
        const z = i / 16, r = 2 + z * 7, a = t * 7 + i * 0.8, sway = Math.sin(t * 1.3 + z * 3) * z * 4;
        const px = d.x + Math.cos(a) * r + sway, py = d.y - z * d.h + Math.sin(a) * r * 0.35;
        ctx.fillStyle = `rgba(${col},${(0.22 - z * 0.12) * fade})`;
        ctx.beginPath(); ctx.arc(px, py, 1.6 + z * 2.4, 0, TAU); ctx.fill();
      }
    }
  },
  /* Işıklandırmadan sonra: ateş böcekleri ve birikintilerde gece ışığı yansıması */
  drawGlow(ctx, x0, y0) {
    if (G.antics.swarm) Antics.drawSwarm(ctx,G.antics.swarm,(x,y,z) => [x-x0,y-y0-z]);
    const t = G.t;
    if (this.flies.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of this.flies) {
        const b = Math.max(0, Math.sin(f.ph)) ** 3;
        if (b < 0.05) continue;
        const x = f.x - x0, y = f.y - y0;
        ctx.globalAlpha = b * 0.5; ctx.drawImage(G.glowSpr, x - 4, y - 4, 8, 8);
        ctx.globalAlpha = b; ctx.fillStyle = '#e8ff90'; ctx.fillRect(x, y, 1, 1);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    if (this.wet > 0.2 && G.daylight < 0.45 && !G.insideB) {
      const W = G.world, vw = G.vw, vh = G.vh;
      ctx.globalCompositeOperation = 'lighter';
      for (const L of W.lightsIn(x0, y0, x0 + vw, y0 + vh)) {
        if ((L.type !== 'lamp' && L.type !== 'window') || L.off) continue;
        if (L.x < x0 - 60 || L.x > x0 + vw + 60 || L.y < y0 - 60 || L.y > y0 + vh + 60) continue;
        for (let ty = (L.y - 50) >> 4; ty <= (L.y + 50) >> 4; ty++) for (let tx = (L.x - 50) >> 4; tx <= (L.x + 50) >> 4; tx++) {
          if (!W.inb(tx, ty)) continue;
          const tl = W.tile[ty * WW + tx];
          if ((tl !== T.ROAD && tl !== T.TOWN && tl !== T.MUD && tl !== T.FARM && !isStoneT(tl)) || hash2(tx, ty, 91) > 0.07) continue;
          const cx = tx * TS + 4 + hash2(tx, ty, 92) * 8, cy = ty * TS + 4 + hash2(tx, ty, 93) * 8, d = dist(cx, cy, L.x, L.y);
          if (d > 55) continue;
          ctx.globalAlpha = (1 - d / 55) * this.wet * 0.55 * (0.85 + Math.sin(t * 3 + tx) * 0.15);
          ctx.drawImage(G.glowSpr, cx - x0 - 5, cy - y0 - 2.5, 10, 5);
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  },
  /* Ekran katmanı: hasar yönü */
  drawScreen(ctx) {
    if (!this.hits.length) return;
    const vw = G.vw, vh = G.vh, cx = vw / 2, cy = vh / 2, R = Math.min(vw, vh) * 0.42;
    for (const h of this.hits) {
      const a = Math.min(1, h.t / 0.4);
      ctx.strokeStyle = `rgba(200,30,20,${a * 0.75})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, R, h.a - 0.28, h.a + 0.28); ctx.stroke();
      ctx.strokeStyle = `rgba(255,90,70,${a * 0.5})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R - 3, h.a - 0.18, h.a + 0.18); ctx.stroke();
    }
  },
  /* Kumlu zeminde kan zamanla toprağa emilir (0..1) */
  soak(e) {
    const t = G.world.tileAtPx(e.x, e.y);
    return t === T.DESERT || t === T.SAND || t === T.DRY || t === T.REDROCK ? clamp(((e.deadT || 0) - 30) / 90, 0, 1) : 0;
  },
  /* Varlık gölgesi için güneş ötelemesi: [x kayması, uzama çarpanı] */
  sun(rx) { return this.sunOn ? [this.sunDx * this.sunLen * rx * 0.55, 1 + this.sunLen * 0.55] : [0, 1]; },
  /* Pencere ışıkları gece ilerledikçe tek tek söner, sabaha karşı bazıları yanar */
  windowLit(L) {
    const h = G.hour, sleep = 21 + hash2(L.x | 0, L.y | 0, 7) * 4.5, wake = 5 + hash2(L.x | 0, L.y | 0, 8) * 2.5;
    const b = G.world.buildings[L.b];
    if (b && b.shut) return false;   // tahta perdeli bina karanlık
    if (b && (b.type === 'saloon' || b.type === 'hotel' || b.type === 'cantina' || b.type === 'gambling' || b.type === 'sheriff' || b.type === 'station')) return true;
    const hh = h < 12 ? h + 24 : h;
    return hh < sleep || (h < 12 && h >= wake);
  },
  /* Lamba ve ateş ışığı: düzensiz titreme */
  flicker(seed, t, amt) { return 1 + (Math.sin(t * 11 + seed) * 0.5 + Math.sin(t * 17.3 + seed * 2.1) * 0.3 + Math.sin(t * 5.1 + seed * 0.7) * 0.2) * amt; },
};
