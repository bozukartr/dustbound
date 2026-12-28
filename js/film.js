'use strict';
/* ==========================================================
   FRONTIER'S END — film yönetmeni (sinematikler)
   Sinematikler oyunun kendi 3B dünyasında, fragmanın kamerası ve ışığıyla (js/film3d.js) canlı oynar.
     Film.add(ad, kur)            sahne tanımı: kur(S, o) çekimleri, oyuncuları ve sesleri hazırlar
     await Film.play(ad, o)       oynatır; bitince (ya da geçilince) oyun kaldığı yerden sürer
     Film.finish()                menü sahnesini (o.menu, js/horseshow.js) bitirir: süresiz tek çekim, girdi ve ses oyunun
     Film.warm(ad, o, ms, key)    sahneyi arka planda önceden hazırlar (her çağrıda ms kadar iş; bitince doğru döner)
   Geçişler: enter/exit 'game' olunca siyah perde yoktur. Kamera oyunun kamerasından süzülerek inip sahneye girer, sonunda
   aynı yoldan oyuncunun üstüne döner; film görüntüsü oyunun görüntüsüyle erir (S.gameCam, S.glide). 'black' olunca
   kararır ve açılır (2B çizimlerde hep böyledir); ses resimden önce başlar, sonra susar.
   Oyunun durumu korunur: film kendi canlıları, kendi saati ve kendi havasıyla oynar; bitince hepsi yerine konur (keep).
   Ses: konuşma yankısız ve kurudur (Audio_.voice rev 0), altında sahnenin doğa sesleri sürer (S.amb), konuşurken kısılır.
   Oyuncular: S.actor() oyunun kendi NPC'sidir; duruşu, jesti, bakışı ve ağzı js/cineactors.js oyunculuğundan gelir.
   Karşılıklı konuşma: S.dialog(düğümler, { who, cams, acts, tail }) aynı sözleri (js/tale_text.js) çekimlere çevirir. Çekim,
   söz söylendikçe eklenir; seçenekte kamera dinleyende bekler, seçilen yol oradan sürer. Kısa basınca söz geçer, basılı
   tutunca bir sonraki seçeneğe atlanır; seçim hiç atlanmaz.
   Kurgulu sahne: çekim kendi oyuncularını ve sözlerini taşır.
     S.shot(en az süre, kamera, { say: [[bekleme, kim, söz, { name, dir }], ...], tail, block: { anahtar: { at, look, base, ... } }, cues, cards })
     say: söz, çekimin başından ya da bir önceki söz bittikten 'bekleme' kadar sonra başlar; çekim son sözden sonra tail kadar sürer
     (eksi tail: söz bir sonraki çekimin üstüne taşar). Süreler kaydın gerçek boyundan çıkar; dil değişince kurgu bozulmaz.
     block: çekimde görünen oyuncular ve atlar, yalnız o çekimdeki yolları (at) ve oyunculuklarıyla. Listede olmayan kadrajda yoktur;
     böylece hiç kimse bir çekimin ortasında kaybolmaz ya da yer değiştirmez. Çekimin içindeki zaman S.u.
   Zaman saniye, uzunluk dünya pikseli (insan ~24, at sırtı ~20).
   ========================================================== */
const Film = (() => {
  const SCENES = {}, PXM = 13.6;   // bir metre kaç dünya pikseli (oyunculuğun metre ölçüleri için)
  let cur = null, el = null, hand = null;
  const stores = new Map();   // kurulmuş yerler: anahtar → parça deposu (js/view3d.js swapStream)
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
  const ease5 = (k) => { k = cl(k); return k * k * k * (k * (k * 6 - 15) + 10); };
  const lerpA = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len: (a) => Math.hypot(a[0], a[1], a[2]), mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
  /* iki eklemli kol: el (gövdenin çerçevesinde) H noktasına gider, dirsek pole yönüne açılır, gövdenin içinden geçmez. Omuz ve
     dirsek açıları iskeletin yazdığı sırayla (Ry·Rz·Rx, js/models3d.js skelPose) */
  function armTo(p, side, H, pole) {
    const S = [-0.1, 16.9, side * 4.1], a0 = [0.35, -3.7, side * 0.35], b0 = [0.35, -3.95, side * 0.1], la = V.len(a0), lb = V.len(b0), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const D = V.sub(H, S), d = Math.min(V.len(D), la + lb - 0.03), n = V.norm(D), k = (la * la - lb * lb + d * d) / (2 * d), w = V.norm(V.sub(pole, V.mul(n, dot(pole, n)))), h = Math.sqrt(Math.max(0, la * la - k * k));
    const up = V.add(V.mul(n, k), V.mul(w, h)), fore = V.sub(V.mul(n, d), up);
    // u → v dönüşü; z ekseni t'ye olabildiğince yakın kalır (dirseğin menteşesi)
    const turn = (u, v, t) => {
      const base = (e, q) => { const x = V.norm(e), z = V.norm(V.sub(q, V.mul(x, dot(q, x)))); return [x, V.cross(z, x), z]; }, E = base(u, [0, 0, 1]), F = base(v, t);
      return [0, 1, 2].map(c => [0, 1, 2].map(r => F[0][r] * E[0][c] + F[1][r] * E[1][c] + F[2][r] * E[2][c]));   // sütunlar
    };
    const ang = (M) => [Math.atan2(-M[2][1], M[1][1]), Math.atan2(-M[0][2], M[0][0]), Math.asin(cl(M[0][1], -1, 1))];
    const R = turn(a0, up, V.cross(up, fore)), i = side < 0 ? 4 : 6; p[i] = ang(R); p[i + 1] = ang(turn(b0, R.map(c => dot(c, fore)), [0, 0, 1]));
  }
  /* tüfeğin tutuşu, gövdenin çerçevesinde (x ileri, y yukarı, z sağ): taşırken kabza ve yön; nişanda dipçiğin yeri, dipçikten
     kabzaya uzaklık, kabzadan kundağa (taşırken, nişanda); BLADE: nişanda gövde hedefe göre sağa döner, sol omuz öne geçer */
  const RIFLE = { CARRY: [3.5, 12.1, 2.3], CARRY_D: V.norm([0.10, 0.56, -0.82]), BUTT: [2.3, 16.7, 3.5], STOCK: 4.2, FORE: [4.2, 3.7], BLADE: 0.92 };
  const FR = () => (typeof D3 !== 'undefined' ? D3.film : null);
  const ACTF = { mouth: 14, eye: 15, brow: 16, iris: 17, upperLip: 18, lowerLip: 19, upperLid: 20, lowerLid: 21 };   // film oyuncusunun yüz kemikleri (gövde 0-13)

  /* ---------------- ekran ---------------- */
  function dom() {
    if (el) return el;
    const d = document.createElement('div'); d.id = 'film';
    d.innerHTML = '<div class="fm-in"><canvas class="fm-a"></canvas><canvas class="fm-b"></canvas></div><div class="fm-bar t"></div><div class="fm-bar b"></div><div class="fm-black"></div><div class="fm-card"></div><div class="fm-sub"></div><div class="fm-skip"></div>';
    document.body.appendChild(d);
    const q = (s) => d.querySelector(s);
    el = { d, box: q('.fm-in'), a: q('.fm-a'), b: q('.fm-b'), t: q('.fm-bar.t'), bt: q('.fm-bar.b'), black: q('.fm-black'), sub: q('.fm-sub'), card: q('.fm-card'), skip: q('.fm-skip') };
    el.ax = el.a.getContext('2d', { alpha: false }); el.bx = el.b.getContext('2d', { alpha: false });
    return el;
  }
  /* görüntü 2,2:1 sinema oranında, siyah şeritlerin arasında; çizim boyu kaliteye ve ölçülen kare süresine göre */
  function fit(S) {
    const F = FR(), W = innerWidth, H = innerHeight, asp = S.menu ? W / H : Math.max(2.2, W / H), h = Math.round(W / asp), bar = Math.round((H - h) / 2);
    S.bar = bar; S.band = h / H;
    el.box.style.top = bar + 'px'; el.box.style.height = h + 'px';
    el.t.style.height = el.bt.style.height = bar + 1 + 'px';
    el.sub.style.bottom = Math.max(10, bar * 0.5) + 'px'; el.skip.style.height = Math.max(28, bar) + 'px';
    const w = Math.max(320, Math.min(Math.round(W * (window.devicePixelRatio || 1)), F.q.w)) * S.res;
    F.OW = Math.round(w / 2) * 2; F.OH = Math.round(w / asp / 2) * 2;
    if (el.a.width !== F.OW || el.a.height !== F.OH) { el.a.width = F.OW; el.a.height = F.OH; }
  }

  /* ---------------- hazırlık ---------------- */
  /* kalite: telefon ve zayıf ekran kartı 0, düşük gölge ayarı 1, öbürleri 2; geçen filmde kare süresi yetmediyse bir düşük */
  function tier() {
    if (window.__filmTier !== undefined) return window.__filmTier;
    const s = G.settings; let k = (typeof Touch !== 'undefined' && Touch.on) || s.gfxMobile ? 0 : s.shadows <= 1 ? 1 : 2;
    if (s.filmMax !== undefined) k = Math.min(k, s.filmMax);
    return k;
  }
  /* film çizilebilir mi: WebGL2 ve geniş ışık aralığı gerekir; 2B çizim seçiliyken de film kendi çizicisini açar */
  function can() {
    if (window.__testNoCine || !FR() || typeof Cinema === 'undefined') return false;
    if (Film.off) return false;
    try { const F = FR(); F.tier = tier(); F.warm(); return true; } catch (e) { console.warn('film açılamadı', e); Film.off = true; return false; }
  }
  /* ---------------- hazırlık: yalnız görülecek olan, sırasıyla ----------------
     Film ilk çekimin gördüğü parçalar ve çimen kurulunca başlar; gerisi film oynarken kurulur (feed): her çekim, öncekiler
     oynarken hazırlanır, kesmede hazır olur; hiçbir çekimin görmediği yer hiç kurulmaz. Oyunun sahnesinde kurulu parçalar yeniden
     kurulmaz, ödünç alınır (js/view3d.js borrow): oturulan yer, yolculuğun varışı. */
  const keyOf = (q) => `${Math.round(q.at[0] / 64)},${Math.round(q.at[1] / 64)}`;
  const gameStore = () => (cur && cur.phase === 'play' && cur.swap) || D3.streamStore();
  /* bir yeri ({ at, lod }) filmin kendi deposunda kur; o: { budget, pri, only, hold }, at: çizimin ortası. Dönen: deponun kendisi */
  function store(q, o, S, at = q.at) {
    if (stores.size && stores.gl !== (D3.renderer && D3.renderer.gl)) { for (const s of stores.values()) { s.terr = null; try { D3.dropStream(s); } catch (e) {} } stores.clear(); }   // çizici yeniden kuruldu: eski yerlerin ağları öldü
    const F = FR(), key = keyOf(q), NT = F.nature, st = stores.get(key), game = gameStore();
    const back = D3.swapStream(st), now = D3.streamStore(); if (!st) stores.set(key, now);
    now.film = true; now.fine = !!(NT && F.q.trees); if (now !== game) now.donor = game;
    if (S && now.S !== S) { const o = now.touch; now.S = S; now.touch = S.touch; if (!o || !same(o, S.touch)) D3.staleJobs(new Set([...(o || []), ...S.touch])); }   // arka planda önceden kurulmuş yer: sahnenin kaldırdığı nesneler
    const on0 = NT ? NT.on : false, lod0 = NT && NT.lod; if (NT) { NT.on = now.fine; NT.lod = q.lod || [q.at]; }
    try { D3.filmStream(G, at[0], at[1], Math.min((S && S.radius) || 1e9, F.q.radius), o); } finally { if (NT) { NT.on = on0; NT.lod = lod0; } D3.swapStream(back); }
    stores.gl = D3.renderer && D3.renderer.gl; return now;
  }
  /* parçanın sırası: çekimin kameralarından birinin gördüğü (ya da gölgesi düşebilecek kadar yakın) parça uzaklığıyla, ötekiler
     1e6'dan sonra. ph: oyunun sade ağaçlı bloğunun yettiği uzaklık (filmin ağaçları yakında daha ayrıntılıdır); far: bundan uzaktaki
     parça beklenmez (film eriyerek açılırken gelir) */
  const seen = (cams, ph, far = 1e9) => (j) => {
    const r = j.kind === 'b' ? Math.hypot(j.b.w, j.b.h) * 8 + 70 : j.kind === 'r' ? 380 : 235, y = j.gz === undefined ? (j.gz = G.world.groundZ(j.x, j.y) + 25) : j.gz; let best = 1e9, v = 0;
    for (const c of cams) {
      const dx = j.x - c.eye[0], dz = j.y - c.eye[2], dy = y - c.eye[1], d = Math.max(0, Math.hypot(dx, dz) - r); let in_ = d < 60 || Math.hypot(j.x - c.at[0], j.y - c.at[2]) < r + 90;
      if (!in_) { in_ = true; for (const p of c.planes) if (p[0] * dx + p[1] * dy + p[2] * dz + p[3] < -r * (p.n || (p.n = Math.hypot(p[0], p[1], p[2])))) { in_ = false; break; } }
      if (in_) v = 1; best = Math.min(best, in_ ? d : d + 4000);
    }
    return !v ? 1e6 + best : best > far || (j.ph && best > ph) ? 5e5 + best : best;
  };
  /* çizilen alanın ortası: kameranın biraz önü (yerin ortasından en çok yarıçapın beşte biri kadar uzakta) */
  function middle(S, c, P) {
    const F = FR(), ov = c.over || 0, f = V.norm(V.sub(F.at, F.eye)), rd = Math.min(S.radius || 1e9, F.q.radius), w = c.center || [F.eye[0] + f[0] * rd * 0.35, F.eye[2] + f[2] * rd * 0.35].map((v, i) => v + (F.at[i * 2] - v) * ov);
    return [P[0] + cl(w[0] - P[0], -rd * 0.2, rd * 0.2), P[1] + cl(w[1] - P[1], -rd * 0.2, rd * 0.2)];
  }
  /* filmin çekimleri ve her birinin birkaç anındaki kamerası (konuşmada bütün kameraları) */
  function groups(S) {
    if (S.gs) return S.gs; const F = FR(), keep = [F.look, F.fov, F.roll, F.eye, F.at, F.near, F.far], t0 = S.t; let pi = 0; S.gs = [];
    const add = (c, L) => {
      const g = { pi, c, cams: [] };
      for (const [cam, t, u] of L) try {   // kamera sahnenin sürmesine bağlıysa o an atlanır: çekim oynarken tamamlanır
        S.t = (c.t0 || 0) + t; const q = cam.call(S, t, u, S); F.look = Object.assign({}, F.LOOK, S.look || {}, c.look || {}, q.look || {}); F.fov = q.fov || 34; F.roll = q.roll || 0; F.eye = q.eye.slice(); F.at = q.at.slice(); F.near = q.near || 5; F.far = q.far || 9000; F.begin();
        if (F.planes.every(p => p.every(isFinite))) if (!g.at) g.at = middle(S, q, S.places[pi].at); g.cams.push({ eye: F.eye, at: F.at, planes: F.planes, fov: F.fov, look: F.look });
      } catch (e) {}
      S.gs.push(g);
    };
    for (const c of S.shots) { if (c.place !== undefined) pi = c.place; add(c, [0, 0.5, 1].map(u => [c.cam, u * c.d, u])); }
    if (S.dg) { pi = S.pi; for (const k in S.dg.cams) add(S.dg, [0, 3].map(t => [S.dg.cams[k], t, S.dg])); }
    S.t = t0; [F.look, F.fov, F.roll, F.eye, F.at, F.near, F.far] = keep; return S.gs;
  }
  const near2 = (q) => Math.hypot(q.at[0] - G.player.x, q.at[1] - G.player.y) < 700;
  /* filmden sonra oyunun açılacağı yer (S.noCam: oyuncu film sırasında yer değiştirdi): oyunun kendi sahnesi. Sahnenin geçici olarak
     kaldırdığı nesneler bu sırada yerlerindedir */
  function buildGame(S, ms, g) {
    if (!S.noCam || S.gameOk || !D3.want3D()) return true;
    const W = G.world, L = S.objs, back = D3.swapStream(gameStore()); for (const q of L) W.obj[q[0]] = q[2];
    try { const st = D3.streamStore(); D3.filmStream(G, G.player.x, G.player.y, 460, { budget: ms, pri: g && seen(g.cams, 0) }); if (!st.stats.pend) S.gameOk = true; return S.gameOk || !!(g && st.terr && !st.stats.need); }
    finally { for (const q of L) W.obj[q[0]] = q[1]; D3.swapStream(back); }
  }
  /* bir çekimin göreceği her şey: önce sahne, sonra çimen. until: bu karede sürenin bittiği an; first: film başlamadan, ilk çekimin
     yakını; fine: sade kurulan uzak ağaçların ayrıntılısı */
  const FAR = 460;
  function buildGroup(S, g, until, first, fine) {
    const F = FR(), q = S.places[g.pi], left = () => until - performance.now();
    if (!g.scene || fine) {
      if (S.noCam && near2(q) && !g.game) { if (!buildGame(S, left(), g)) return false; g.game = true; if (left() < 0.3) return false; }   // varış: önce oyunun sahnesi, film ondan ödünç alır
      const st = store(q, { budget: Math.max(0.3, left()), pri: seen(first ? g.cams.slice(0, 1) : g.cams, fine ? 1500 : FAR, first ? FAR : 1e9), quick: fine ? 0 : FAR * 0.8, only: true, hold: !first && S.phase === 'play' && g.pi === S.pi }, S, g.at || q.at);
      if (!st.terr || st.stats.need) return false; if (first) g.near = true; else g.scene = true;
    }
    if (!g.grass && !fine) {
      const N = F.nature; if (N && N.prime && !(first && S.real > 6)) {
        const st = stores.get(keyOf(q)), keep = [F.look, F.fov, F.eye, F.planes]; g.k = g.k || 0;
        try { while (g.k < (first ? Math.min(1, g.cams.length) : g.cams.length)) { const c = g.cams[g.k]; F.look = c.look; F.fov = c.fov; F.eye = c.eye; F.planes = c.planes; if (!N.prime(st && st.pal, until, first ? 330 : 1e9)) return false; g.k++; } } finally { [F.look, F.fov, F.eye, F.planes] = keep; }
      }
      if (!first) g.grass = true;
    }
    return true;
  }
  /* oyuncuların ağları: ilk çekimde görünenler (first) film başlamadan, ötekiler çekimleri gelmeden, karede bir tane */
  function buildCast(S, until, first) {
    const L = S.cast || (S.cast = S.ents.slice()), b = first && S.shots[0] && S.shots[0].block, has = (c, e) => !c.block || !e.fk || !!c.block[e.fk];
    if (!first && L.length > 1 && !S.castO) { S.castO = 1; const n = (e) => { const i = S.shots.findIndex((c, k) => k > S.si && has(c, e)); return i < 0 ? 999 : i; }; L.sort((x, y) => n(x) - n(y)); }
    for (let i = 0; i < L.length;) { const e = L[i]; if (b && e.fk && !b[e.fk]) { i++; continue; } if (performance.now() > until) return false; L.splice(i, 1); try { D3.warmActor(e); } catch (x) { console.warn(x); } if (!first) return !L.length; }
    return true;
  }
  /* film oynarken: sıradaki çekimler, sonra oyunun açılacağı yer. Kesme yaklaşırken eksik varsa bütçe büyür */
  function feed(S) {
    if (S.fed) return; const F = FR(), t0 = performance.now(), L = groups(S), base = cl(S.dt * 220, F.tier === 0 ? 5 : 6, 24);   // yavaş çizen ekranda kare uzundur: pay da büyür
    let i = 0; while (i < L.length && (L[i].grass || (S.shots.indexOf(L[i].c) >= 0 && S.shots.indexOf(L[i].c) < S.si))) i++;
    const c = L[i] && L[i].c, cut = c && c.t0 !== undefined && !L[i].scene ? c.t0 - S.t : 9, open = S.enter === 'game' && S.t < 0.5, ms = S.blk > 0.97 ? 40 : open || (cut > 0 && cut < 0.9) ? base * 2 : base, until = t0 + ms;
    const dark = S.blk > 0.97; if (dark && G._late && G.lateRun(true)) return;   // karanlıkta görünmeyecek işler: ertelenenler, oyunun ilk karesi
    if (dark && S.gameOk && S.raw && !S.dried && S.t > 3) { S.dried = true; dry(S); return; }
    for (; i < L.length; i++) if (!L[i].grass && !buildGroup(S, L[i], until, false)) break;
    if (i >= L.length && F.q.trees) for (const g of L) if (!g.fine) { const k = S.shots.indexOf(g.c); if ((k < 0 || k > S.si) && !buildGroup(S, g, until, false, true)) { i = -1; break; } g.fine = true; }   // süren çekimde değişmez: gelecek kesmeler için
    const cast = performance.now() < until && (S.t > 0.9 || dark) && (dark || S.t > (S.castT || 0)) ? ((S.castT = S.t + 0.25), buildCast(S, until, false)) : S.cast && !S.cast.length;
    if (i >= L.length && cast && buildGame(S, Math.max(1, until - performance.now()))) S.fed = !G._late && (S.dried || !S.raw || S.t > S.total - 2);
    S.tm.feed = (S.tm.feed || 0) + performance.now() - t0;
  }
  function drop(keep) {
    for (const [k, st] of stores) { if (keep && keep.includes(k)) continue; try { D3.dropStream(st); } catch (e) {} stores.delete(k); }
  }

  /* ---------------- sahne nesnesi ---------------- */
  class Stage {
    constructor(id, o) {
      this.id = id; this.o = o; this.shots = []; this.lines = []; this.cards = []; this.cues = []; this.amb = {}; this.places = [{ at: [G.player.x, G.player.y] }]; this.pi = 0;
      this.enter = 'black'; this.exit = 'black'; this.actors = []; this.ents = []; this.undo = []; this.objs = []; this.touch = new Set(); this.extra = []; this.res = 1; this.t = -1; this.phase = 'prep'; this.real = 0; this.si = -1; this.hour = 12; this.wx = { type: 'clear', i: 0, cloud: 0.1 };
    }
    get at() { return this.places[this.pi].at; }
    set at(v) { this.places[this.pi].at = v; }
    get lod() { return this.places[this.pi].lod; }
    set lod(v) { this.places[this.pi].lod = v; }
    /* yeni yer: çekim { place: i } ile oraya geçer; hepsi film başlamadan kurulur */
    place(at, lod) { this.places.push({ at, lod }); return this.places.length - 1; }
    z(x, y) { return G.world.groundZ(x, y); }
    pt(x, y, h = 0) { return [x, this.z(x, y) + h, y]; }
    ease(k) { return ease(k); }
    /* görüntü bir sonraki kareye d saniyede erir (menü sahnesinde seçilen değişince) */
    blend(d) { if (this.phase !== 'play' || !el) return; el.b.width = el.a.width; el.b.height = el.a.height; el.bx.drawImage(el.a, 0, 0); this.cross = { t: 0, d }; el.b.style.opacity = 1; FR().resetHistory(); FR().again = true; }
    mix(a, b, k) { return lerpA(a, b, k); }
    pol(x, y, a, d) { return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }
    /* çekim: d saniye, cam(t, u) → { eye, at, fov, roll, hand, look }; o: enter, tick, cut ('hard', 'cross', 'dip'), hour, look */
    shot(d, cam, o = {}) {
      const s = Object.assign({ d, cam, cut: 'hard' }, o); s.min = d;
      if (s.say) s.say = s.say.map(([gap, who, text, q]) => Object.assign(this.line(0, who, text, q || {}), { wait: gap, shot: s }));
      this.shots.push(s); return s;
    }
    get cur() { return this.shots[Math.max(0, this.si)]; }
    get dur() { let a = 0; for (const s of this.shots) { s.t0 = a; a += s.d; } return a; }
    /* konuşma satırı: at (sn), who (oyuncu anahtarı; null: anlatıcı), text; o: dir (jest, bakış), sex, name */
    line(at, who, text, o = {}) { const l = Object.assign({ at, who, text }, o); this.lines.push(l); return l; }
    /* karşılıklı konuşma: who: { harf: oyuncu anahtarı }, cams: { ad: (t) => kamera }, order: { harf: [kamera adları] }, ask: beklerken
       kamera, acts: { ad: (S, t0, süre) }, tail(S): bitince eklenecek çekimler */
    dialog(nodes, o) { this.dg = Object.assign({ q: nodes.slice(), n: {}, asked: {}, until: this.dur, cam: null }, o); }
    card(at, d, html, cls = '') { this.cards.push({ at, d, html, cls }); }
    cue(at, name, o = {}) { this.cues.push({ at, name, o }); }
    add(e) { this.ents.push(e); return e; }
    /* sinema oyuncusu: oyunun NPC'si, yüzü hareketli. fn(a, t, dt): her karede konumu ve hâli */
    actor(key, look, x, y, ang = 0, o = {}) {
      const n = new NPC(x, y, o.role || 'town', { look: Object.assign({}, look, { faceRig: ACTF }), name: key, money: 0, weapon: o.weapon || null, mounted: false });
      n.ang = ang; if (o.age) n.age = o.age; n.quest = 'film'; n.keep = true; n.asP = key === 'P'; n.id = 9000 + this.actors.length * 7; n.fk = key; if (o.horse) { n.mounted = Object.assign({ mane: '#1a1410', blanket: '#5a4a3a', saddle: true }, o.horse); n.hAng = ang; }
      const H = Object.create(Cinema.kit.Human.prototype); H.look = look; H.sk = Cinema.kit.humanSk(); H.seed = (key.charCodeAt(0) * 31 + this.actors.length * 17) % 997; H.W = new Array(20); H.blinkPh = H.seed % 10; H.head = null; H.eyeOf = (B) => D3.M4.xform(B.subarray(48, 64), [0.9, 22, 0]);   // baş büyütülünce göz de yer değiştirir
      let P3 = null; H.draw = function (D, R, p) { this.R = R; Cinema.kit.bones(this.sk, p, this.W); this.head = this.eye(R, this.W); P3 = p; return this.W; };
      const S = this, a = { key, n, H, scale: o.scale || 1, headK: o.headK || 0, headY: o.headY || 0, x, y, ang, act: {}, fn: o.fn || null, get head() { return H.head || [n.x, S.z(n.x, n.y) + 22 * a.scale, n.y]; } };
      n.update = function (dt) {
        if (S.blocked && !blocked(S, a, this, dt)) return;
        const x0 = this.x, y0 = this.y; if (a.b) put(S, a, a.b, S.u); else if (a.fn) a.fn.call(S, a, S.t, dt);
        this.x = a.x; this.y = a.y; this.ang = a.ang; if (this.mounted) this.hAng = a.hAng === undefined ? a.ang : a.hAng;
        const v = dt > 0 ? Math.hypot(this.x - x0, this.y - y0) / dt : 0; this.spd = this.wspd = v; this.mv = Math.min(1.6, v / (this.mounted ? 60 : 58)); this.phase = (this.phase || 0) + dt * (this.mounted ? 3 + v * 0.1 : v * 0.2);
      };
      n.act3 = (pose, root, t, st) => {
        if (a.raw) return;   // oyunun kendi duruşu (yerde yatan)
        if (a.scale !== 1) { const k = a.scale; for (let i = 0; i < 12; i++) if (i % 4 !== 3) root[i] *= k; }
        if (a.root) a.root.call(S, root, t);
        const A = a.act, foot = [pose[12], pose[13]], base = Object.assign({}, A.base ? A.base.call(S, S.t, a) : pose); delete base[12]; delete base[13];
        H.act(null, S.t, { R: root, base, arms: A.arms, armsK: A.armsK, talk: S.talk, key: a.key, other: A.other ? A.other.H : null, otherKey: A.other ? A.other.key : null, away: A.away, lookK: A.lookK, gest: A.gest, reach: A.reach ? A.reach.call(S, S.t) : null, blink: A.blink, eyesShut: A.eyesShut, brow: A.brow, browAdd: A.browAdd, pose: A.pose ? (p, tt) => A.pose.call(S, p, tt) : null,
          look: (tt, to) => { const f = [root[0], root[1], root[2]], l = Math.hypot(f[0], f[2]) || 1, e = a.head; if (A.look) { const q = typeof A.look === 'function' ? A.look.call(S, tt, to) : A.look; if (q) return q; } if (to === 'down') return [e[0] + f[0] / l * 1.5 * PXM, e[1] - 0.62 * PXM, e[2] + f[2] / l * 1.5 * PXM]; return null; } });
        for (let i = 0; i < 12; i++) pose[i] = P3[i]; pose.t = Object.assign({}, pose.t || {}); if (P3.t) for (let i = 0; i < 12; i++) if (P3.t[i]) pose.t[i] = P3.t[i]; pose[12] = foot[0]; pose[13] = foot[1];
      };
      n.face3 = (B, out) => { if (a.raw) { faceBones(B, P3); return; } if (a.headK) { headScale(B, a.headK, a.headY); H.head = H.eyeOf(B); } faceBones(B, P3); if (a.props) for (const q of a.props) if (!q.on || q.on.call(S, S.t)) out.push({ mesh: q.mesh, bones: q.at(B, a) }); };
      this.actors.push(a); this.ents.push(n); return a;
    }
    /* oyuncunun eline ya da kemiğine bağlı eşya. key: önbellek adı, build(m, D3): ağ; o: { bone, m: yerel matris } ya da at(B, a) → 16 sayı */
    prop(a, key, build, o = {}) {
      const g = D3.meshFor('film|' + key, () => { const m = new D3.Mesh(900); m.set({ bone: 0, mat: D3.MAT.SOLID, flags: 0, wind: 0 }); build(m, D3); return m; }), M = D3.M4, L = o.m || M.ident(), i = (o.bone === undefined ? 7 : o.bone) * 16;
      const q = { mesh: g, on: o.on, at: o.at || ((B) => M.mul(B.subarray(i, i + 16), L)) }; (a.props = a.props || []).push(q); return q;
    }
    /* uzun silah. up 0: göğsün önünde çapraz taşınır (namlu sol omuzun üstünde); 1: dipçik sağ omuzda, namlu hedefte. İki el her an
       silahın üstündedir: kabza sağ avuçta, sol el kundakta; kollar bu iki noktaya uzanır, gövdeye girmez. a.aimAt() nişan
       alınan yer [x, z, y]. Gövde nişanda yan döner (RIFLE.BLADE): duruşu çekimin at işlevi verir (S.blade) */
    rifle(a, upFn) {
      const M = D3.M4, S = this, R = RIFLE, mesh = D3.meshFor('firearm|rifle', () => D3.firearm('rifle')), K = () => ease(upFn.call(S, S.t));
      const g = { d: R.CARRY_D };   // silahın yönü, gövdenin çerçevesinde (x ileri, y yukarı, z sağ)
      a.act.pose = (p) => {
        const k = K(), q = a.aimAt ? a.aimAt.call(S) : [a.x + Math.cos(a.ang) * 200, S.z(a.x, a.y) + 17, a.y + Math.sin(a.ang) * 200], dx = q[0] - a.x, dy = q[1] - S.z(a.x, a.y) - 17, dz = q[2] - a.y, c = Math.cos(a.ang), s = Math.sin(a.ang);
        const da = V.norm([dx * c + dz * s, dy, dz * c - dx * s]), d = g.d = V.norm(lerpA(R.CARRY_D, da, k)), at = lerpA(R.CARRY, V.add(R.BUTT, V.mul(da, R.STOCK)), k), up = 1.2 * Math.sin(Math.PI * k);
        at[0] += up; p[2] = [0, 0, (p[2] ? p[2][2] : 0) * (1 - k)];
        armTo(p, 1, at, [-0.4, -1, 0.9]); armTo(p, -1, V.add(at, V.mul(d, R.FORE[0] + (R.FORE[1] - R.FORE[0]) * k)), [-0.2, -1, -0.8]);
        p[3] = lerpA(p[3] || [0, 0, 0], [0.16, p[3] ? p[3][1] : 0, -0.10], k);   // yanak dipçikte
      };
      a.props = a.props || []; a.props.push({ mesh, at: (B) => {
        const h = M.xform(B.subarray(112, 128), D3.HAND_R), t = B.subarray(32, 48), w = V.norm([0, 1, 2].map(i => t[i] * g.d[0] + t[4 + i] * g.d[1] + t[8 + i] * g.d[2])), z = V.norm(V.cross(w, [0, 1, 0])), y = V.cross(z, w);
        return new Float32Array([w[0], w[1], w[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, h[0], h[1], h[2], 1]);
      } });
    }
    /* nişanda gövdenin yana dönüşü: hedefin yönü (açı) ve nişan payı → bakış açısı */
    blade(ang, k) { return ang + RIFLE.BLADE * ease(k); }
    /* at: oyunun atı; fn(h, t, dt) */
    horse(look, x, y, ang, fn) {   // fn: işlev ya da kurgulu sahnede atın anahtarı
      const h = new Horse(x, y, 'mustang', { look: Object.assign({ mane: '#1a1410', blanket: '#5a4a3a' }, look), owner: 'npc' }); h.ang = ang; h.saddled = true; if (typeof fn === 'string') h.fk = fn; const S = this, a = { key: fn, x, y, ang, act: {} };
      h.update = function (dt) { if (S.blocked && typeof fn === 'string') { if (!blocked(S, a, this, dt)) return; } const x0 = this.x, y0 = this.y; if (a.b) { put(S, a, a.b, S.u); this.x = a.x; this.y = a.y; this.ang = a.ang; } else if (typeof fn === 'function') fn.call(S, this, S.t, dt); const v = dt > 0 ? Math.hypot(this.x - x0, this.y - y0) / dt : 0; this.spd = v; this.mv = Math.min(1.6, v / 60); this.phase = (this.phase || 0) + dt * (3 + v * 0.1); };
      this.ents.push(h); return h;
    }
    /* sahneye özel ağ (çit, kapı, battaniye...): oyunun 3B parçalarıyla kurulur, film bitince atılır */
    mesh(fn) { this.meshFns = this.meshFns || []; this.meshFns.push(fn); }
    /* çevredeki nesneyi kaldır ya da koy (yalnız film süresince; bitince eski hâline döner) */
    obj(x, y, o, solid = 0) { const W = G.world, tx = x >> 4, ty = y >> 4, i = ty * WW + tx, o0 = W.obj[i], s0 = W.solid[i]; if (o0 === o) return; W.obj[i] = o; W.solid[i] = solid; this.objs.unshift([i, o, o0]); this.touch.add('o' + (tx & ~15) + ',' + (ty & ~15)); this.undo.push(() => { W.obj[i] = o0; W.solid[i] = s0; }); }
    clear(x, y, r) { const W = G.world; for (let ty = (y - r) >> 4; ty <= (y + r) >> 4; ty++) for (let tx = (x - r) >> 4; tx <= (x + r) >> 4; tx++) { const X = tx * 16 + 8, Y = ty * 16 + 8; if ((X - x) ** 2 + (Y - y) ** 2 <= r * r && W.obj[ty * WW + tx]) this.obj(X, Y, 0, 0); } }
    clearLine(a, b, r) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / r) + 1; for (let i = 0; i <= n; i++) this.clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r); }
    /* ışık: her karede eklenen nokta ışık (ateş, fener) */
    light(x, y, h, o = {}) { const S = this, L = { p: [x, h, y], r: o.r || 130, c: o.c || [1.0, 0.70, 0.36], k: o.k || 1 }; this.extra.push(() => { const f = o.flick === 0 ? 1 : 0.90 + 0.10 * Math.sin(S.t * 11 + x) * Math.sin(S.t * 7.3); FR().xl.push({ p: typeof o.at === 'function' ? o.at.call(S) : L.p, r: L.r, c: L.c, k: (typeof o.k === 'function' ? o.k.call(S, S.t) : L.k) * f }); }); }
    /* oyunun kamerası perspektifle: çok uzaktan, çok dar açıyla; görüntü oyunun dik izdüşümüyle bir iki piksel içinde örtüşür */
    gameCam() {
      const K = D3.state, d3 = D3.want3D(), pit = d3 ? K.pitch : 1.15, yaw = d3 ? K.yaw : 0, st = Math.sin(pit), ct = Math.cos(pit), s = Math.sin(yaw), c = Math.cos(yaw), P = G.player, D = 15000, vh = G.vh, C = K.cam;
      const la = 0.13 * vh / st, own = d3 && C && C.ok && !this.noCam, cx = own ? C.cx : P.x - s * la, cy = own ? C.cy : P.y - c * la, z = G.floorZ ? G.floorZ(P.x, P.y) : 0, at = [cx, z, cy];
      return { game: 1, eye: [at[0] + s * ct * D, at[1] + st * D, at[2] + c * ct * D], at, fov: 2 * Math.atan(innerHeight / (G.scale * zoomOut()) * this.band / 2 / D) * 180 / Math.PI };   // tuval pencereden biraz büyüktür (OVERSCAN) ve yakınlaşır: ekranda görünen boy
    }
    /* iki kamera arasında süzülme: bakılan nokta, yön, görüntüdeki boy ve uzaklık ayrı ayrı yumuşar (sıçrama ve yalpa olmaz) */
    glide(A, B, k) {
      k = ease5(k); const da = V.sub(A.eye, A.at), db = V.sub(B.eye, B.at), Da = V.len(da), Db = V.len(db), a = V.norm(da), b = V.norm(db), f = (q) => Math.tan((q.fov || 34) * Math.PI / 360);
      const w = cl(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), th = Math.acos(w), dir = th < 1e-3 ? b : V.norm(V.add(V.mul(a, Math.sin((1 - k) * th) / Math.sin(th)), V.mul(b, Math.sin(k * th) / Math.sin(th))));
      const size = Math.exp(Math.log(Da * f(A)) * (1 - k) + Math.log(Db * f(B)) * k), D = Math.exp(Math.log(Da) * (1 - k) + Math.log(Db) * k), at = lerpA(A.at, B.at, k);
      const far = cl((D - 260) / 700);   // oyun kamerası çok uzaktadır: sis ve bulanıklık uzaklıkla çekilir
      return { land: B.game ? k : A.game ? 1 - k : 0, over: ease(far), near: Math.max(5, D - 1800), far: Math.max(9000, D + 4000), eye: V.add(at, V.mul(dir, D)), at, fov: 2 * Math.atan(size / D) * 180 / Math.PI, hand: 0.5 * (1 - far), look: { fogD: 2100 * (1 + (D / 240) ** 1.6), dof: 0.4 * (1 - cl((D - 120) / 200)), focus: D, shutter: 0.5 - 0.38 * far, grain: 0.022 * (1 - far * 0.6), vig: 0.3 * (1 - far * 0.5) } };
    }
  }
  /* kurgulu sahnede oyuncunun bu çekimdeki yeri (block): çekim değişince oyunculuğu da değişir. Çekimin ilk karesinde bir önceki
     an da hesaplanır: adım ve hız doğru başlar, kesmede sıçrama yürüyüş sanılmaz. Çekimde yoksa görünmez */
  function put(S, a, b, u) { if (typeof b.at === 'function') b.at.call(S, a, u); else if (b.at) { a.x = b.at[0]; a.y = b.at[1]; if (b.at.length > 2) a.ang = b.at[2]; } }
  function blocked(S, a, e, dt) {
    const i = Math.max(0, S.si), c = S.shots[i], b = c.block && c.block[a.key]; e.hide = !b; if (!b) { a.b = null; a.bi = -1; return false; }
    if (a.bi !== i) { a.bi = i; a.b = b; a.act0 = a.act0 || a.act; a.act = Object.assign({}, a.act0, b); put(S, a, b, S.u - dt); e.x = a.x; e.y = a.y; e.ang = a.ang; }
    return true;
  }
  /* çocuğun başı gövdesine göre iridir: baş kemiği boyundan büyür */
  function headScale(B, k, dy = 0) { const o = 48; for (let r = 0; r < 3; r++) B[o + 12 + r] += B[o + 4 + r] * dy; const p = [0, 18.4, 0]; for (let r = 0; r < 3; r++) { const s = B[o + r] * p[0] + B[o + 4 + r] * p[1] + B[o + 8 + r] * p[2]; B[o + 12 + r] += s * (1 - k); for (let c = 0; c < 3; c++) B[o + c * 4 + r] *= k; } }
  /* oyun tuvalinin CSS yakınlaşması (js/fx.js) */
  const zoomOut = () => (G.camZoom ? G.camZoom.out || G.camZoom.z || 1 : 1);
  /* yüz kemikleri: baş kemiğine (3) bağlı; ağız ve kapaklar kendi dayanaklarında ölçeklenir */
  const FPIV = { 12: [2.3, 20.36, 0], 13: [2.15, 22, 0], 14: [2.2, 22.5, 0], 15: [2.15, 22, 0], 16: [2.3, 20.36, 0], 17: [2.3, 20.36, 0], 18: [2, 22.47, 0], 19: [2, 21.48, 0] };
  function faceBones(B, p) {
    if (!p) return;
    const H = B.subarray(48, 64);
    for (let i = 12; i < 20; i++) {
      const o = (i + 2) * 16, q = FPIV[i], t = (p.t && p.t[i]) || [0, 0, 0], s = i === 13 || i > 17 ? [1, 1, 1] : (p.s && p.s[i]) || [1, 1, 1];   // göz kapanması gölgelendiricide (uBlink)
      const tx = q[0] + t[0] - q[0] * s[0], ty = q[1] + t[1] - q[1] * s[1], tz = q[2] + t[2] - q[2] * s[2];
      for (let r = 0; r < 3; r++) { B[o + r] = H[r] * s[0]; B[o + 4 + r] = H[4 + r] * s[1]; B[o + 8 + r] = H[8 + r] * s[2]; B[o + 12 + r] = H[r] * tx + H[4 + r] * ty + H[8 + r] * tz + H[12 + r]; }
      B[o + 3] = B[o + 7] = B[o + 11] = 0; B[o + 15] = 1;
    }
  }

  /* ---------------- oynatma ---------------- */
  function make(id, o) {
    const S = new Stage(id, o || {});
    SCENES[id].call(S, S, S.o); S.blocked = S.shots.some(c => c.block); plan(S); void S.dur;
    return S;
  }
  /* Arka planda hazırlık (bekleme penceresi, bilet gişesi açıkken): sahne bir kez kurulur, dünyada yaptığı geçici değişiklikler hemen
     geri alınır; her çağrıda ms kadar iş görülür: çekimlerin göreceği parçalar, çimen, oyuncuların ağları. Film başlarken hepsi
     hazırdır. key: aynı film için başka bir yer seçilince değişir; at: sahne oyuncuyu burada sanır (yolculuğun varışı) */
  let pre = null, preT = 0, heatT = 0;
  /* film çizicisinin gölgelendiricileri menüde ya da oyunun başında, arka planda derlenir */
  function heat() { clearTimeout(heatT); if (cur || !can()) return; try { if (FR().step()) return; } catch (e) { return; } heatT = setTimeout(heat, 90); }
  const same = (a, b) => a.size === b.size && [...a].every(k => b.has(k));
  function warm(id, o, ms = 4, key = '', at = null) {
    if (cur || !SCENES[id] || !can()) return true;
    clearTimeout(preT); preT = setTimeout(() => { if (!cur) { pre = null; drop(); const N = FR().nature; if (N) N.reset(); } }, 60000);   // kullanılmadıysa bellek boşalır
    const gl = D3.renderer && D3.renderer.gl, until = performance.now() + ms, P = G.player;
    if (!pre || pre.id !== id || pre.key !== key || pre.gl !== gl || pre.W !== G.world) {
      const k = [P.x, P.y, P.ang]; let S; if (at) { P.x = at[0]; P.y = at[1]; }
      try { S = make(id, o); groups(S); } catch (e) { console.warn(e); return true; } finally { [P.x, P.y, P.ang] = k; }
      for (const u of S.undo) u(); S.undo = []; pre = { id, key, gl, W: G.world, S, i: 0, e: 0 }; drop(S.places.map(keyOf)); return false;
    }
    const S = pre.S, L = S.gs, W = G.world; if (pre.ok) return true; if (!FR().step()) return false;
    for (const q of S.objs) W.obj[q[0]] = q[1];
    try {
      for (; pre.i < L.length; pre.i++) { const g = L[pre.i]; if (S.noCam && (at ? Math.hypot(S.places[g.pi].at[0] - at[0], S.places[g.pi].at[1] - at[1]) < 700 : near2(S.places[g.pi]))) continue; if (!buildGroup(S, g, until, false)) return false; }   // varış yeri filmde kurulur (oyunun sahnesi orada daha yok)
    } finally { for (const q of S.objs) W.obj[q[0]] = q[2]; }
    for (; pre.e < S.ents.length; pre.e++) { if (performance.now() > until) return false; try { D3.warmActor(S.ents[pre.e]); } catch (e) {} }
    return pre.ok = true;
  }
  function keepState(only) {   // only: durum yalnız saklanır, oyununki boşaltılmaz
    const P = G.player, k = { ents: G.ents, clock: G.clock, weather: G.weather, env: G.envCache, trains: G.trains, camp: G.camp, inB: G.insideB, parts: G.parts.list, smoke: FX.smoke, leaves: FX.leaves, projs: G.projs, lantern: P.lantern, treeFall: G.treeFall, skiff: G.skiff, cine: G.cine, amb: G.amb, extra: D3.extraParts, hit: G.hitStopT, flies: Juice.flies, ghosts: Juice.ghosts };
    if (!only) { G.ents = []; G.trains = []; G.camp = null; G.insideB = null; G.parts.list = []; FX.smoke = []; FX.leaves = []; G.projs = []; P.lantern = false; G.treeFall = null; G.skiff = null; G.amb = {}; D3.extraParts = null; Juice.flies = []; Juice.ghosts = []; }
    return () => {
      Object.assign(G, { ents: k.ents, clock: k.clock, weather: k.weather, trains: k.trains, camp: k.camp, insideB: k.inB, projs: k.projs, treeFall: k.treeFall, skiff: k.skiff, amb: k.amb, hitStopT: k.hit });
      G.parts.list = k.parts; FX.smoke = k.smoke; FX.leaves = k.leaves; P.lantern = k.lantern; D3.extraParts = k.extra; Juice.flies = k.flies; Juice.ghosts = k.ghosts; if (k.env) G.envCache = k.env;
    };
  }
  function weather(S, w) { const c = Object.assign({ type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }, w); G.weather = c; for (let k = 0; k < 40; k++) G.envTick(0.5); }
  function setHour(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; }

  function play(id, o = {}) {
    const T0 = performance.now(), tm = { id, T0, wait: 0, busy: 0, worst: 0, n: 0 }, mark = (k) => { tm[k] = Math.round((performance.now() - T0) * 10) / 10; };   // hazırlığın süreleri (ms, Film.stat; ölçüm ve test)
    if (cur || !SCENES[id] || !can()) return Promise.resolve(false);
    mark('can');
    // film sırasında dünya geçici olarak değişir (kamp, tekne, canlılar, saat): kayıt şimdi alınır, filmde kaydedilmez.
    // Telefonda film oynarken uygulama kapanırsa oyun filmden hemen öncesinden sürer
    if (G.state === 'play' && G.player && !o.saved) try { G.saveGame(true); } catch (e) { console.warn(e); }
    let S; mark('save');
    try { S = make(id, o); } catch (e) { console.warn('film sahnesi kurulamadı', id, e); return Promise.resolve(false); }
    // 2B çizimlerde (Klasik, Melez) dünyanın bakış açısı başkadır: film karesi oyunun karesine oturmaz, erirken evler çift görünür.
    // Orada kamera yükselirken görüntü kararır, oyun karanlıktan açılır
    mark('make'); S.tm = Film.stat = tm; S.mark = mark;
    if (!D3.want3D()) { if (S.exit === 'game') S.exit = 'black'; if (S.enter === 'game') S.enter = 'black'; }
    dom(); if (hand) handEnd(); if (D3.flat) D3.flat(); cur = S; Film.on = true; Film.cur = S; if (!S.menu) Audio_.cineHush();   // oyunun müziği film hazırlanırken söner
    S.cine0 = G.cine; G.cine = true;
    const F = FR(); if (F.tier === 0) S.res = 1; else S.res = G.settings.filmK || 1;
    fit(S);
    if (typeof Bubbles !== 'undefined') Bubbles.clear(); if (typeof UI !== 'undefined' && UI.el && UI.el.sub) UI.el.sub.classList.add('hidden');
    el.d.className = 'on'; el.box.style.opacity = ''; el.a.style.opacity = 0; el.b.style.opacity = 0; el.sub.innerHTML = ''; el.card.innerHTML = ''; el.card.style.opacity = 0;
    // oyunun ortasında karanlığa kesilmez: ekran hazırlık sürerken yumuşakça kararır (CSS geçişi: ağır karelerde de akıcı)
    S.dim = S.enter === 'black' && (G.state === 'play' || G.state === 'dead'); el.black.style.transition = 'none'; el.black.style.opacity = S.enter === 'black' && !S.dim ? 1 : 0; S.blk = S.enter === 'black' ? 1 : 0;
    el.skip.innerHTML = '<svg class="cn-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle class="p" cx="18" cy="18" r="15"/></svg>' + Tr`${Input.glyph('confirm')} Geçmek için basılı tut`;
    S.ring = el.skip.querySelector('.p');
    document.body.classList.add('film'); document.body.classList.toggle('film-menu', !!S.menu);
    if (S.menu) UI.el.modals.before(el.d); else if (el.d.parentNode !== document.body) document.body.appendChild(el.d);   // menü sahnesi pencerelerin altında durur
    void el.d.offsetWidth; if (!S.menu) el.d.classList.add('bars'); if (S.dim) { el.black.style.transition = 'opacity 0.5s ease-in-out'; el.black.style.opacity = 1; }
    else if (S.wait && S.enter === 'game') { el.black.style.transition = 'opacity 1.8s ease-in-out'; el.black.style.opacity = S.wait; }   // S.wait: hazırlık sürerken oyunun donan karesi hafifçe kararır, film oradan açılır
    S.p = new Promise((res) => { S.done = res; });
    hookInput(S);
    /* sesler: satırların kayıtları önceden yüklenir, süreleri ve şiddet zarfları (ağız) hazır olur */
    S.voT = performance.now(); S.voReady = false;
    Promise.race([Promise.all(S.lines.map(l => Audio_.voPreload(tSex(Tr(l.text)), I18N.lang, l.sex)).concat(S.dg ? texts(S.dg.q).map(x => Audio_.voPreload(x, I18N.lang)) : [])), new Promise(r => setTimeout(r, 4000))]).catch(() => {}).then(() => { S.voReady = true; });
    if (o.test) S.test = o.test;
    frame(0);   // hazırlığın ilk adımı hemen
    return S.p;
  }
  const talkOf = (S) => { S.talk = Cinema.kit.talk(S.lines.map(l => ({ t: l.t, d: l.d, k: l.who || '~', x: l.x, env: l.env, dir: l.dir })), new Proxy({}, { get: (_, k) => (typeof k === 'string' ? k : undefined) })); };

  /* ---------------- karşılıklı konuşma ---------------- */
  /* düğümlerdeki bütün sözler (ses önyüklemesi) */
  function texts(L, out = [], d = 0) { for (const n of L || []) { if (Array.isArray(n)) { if (n[0] !== '-') out.push(tSex(n[1])); } else if (n && d < 6) { if (n.menu) texts(TALE_TALK[n.menu](), out, d + 1); if (n.ask) for (const o of n.ask) texts(o.go, out, d + 1); if (n.go) texts(n.go, out, d + 1); } } return out; }
  /* kamera: aynı kamerada kalınıyorsa çekim uzar, değişiyorsa kesme olur */
  function cutTo(S, name, d) { const D = S.dg, L = S.shots[S.shots.length - 1]; if (D.cam === name && L && L.dg) L.d = D.until + d - L.t0; else { S.shots.push({ d, cam: (t) => D.cams[name].call(S, t, D), cut: 'hard', dg: 1, look: D.look }); D.cam = name; } S.total = S.dur; }
  function flow(S) {
    const D = S.dg; if (!D || D.done || S.leaving) return;
    while (!D.done && !D.ask && S.t >= D.until - 1e-3) {
      const n = D.q.shift();
      if (n === undefined) { D.done = 1; const c = S.shots[S.shots.length - 1]; if (D.tail) { S.dur; D.tail.call(S, S); } else c.d += 0.9; S.total = S.dur; return; }
      if (typeof n === 'function') { n.call(G); continue; }
      if (n.menu) { D.q.unshift({ ask: TALE_TALK[n.menu]().filter(o => !D.asked[o.k]), of: n.menu }); continue; }
      if (n.ask) {
        const L = n.ask.filter(o => !o.if || o.if()); if (!L.length) continue; D.until = S.t; cutTo(S, D.askCam || D.cam, 1e6);
        D.askT = S.t; D.sel = Input.device === 'pad' ? 0 : -1; D.ask = L.map(o => ({ t: tSex(o.t), fn: () => pickAsk(S, o, n.of) })); return;
      }
      const [w, x, o = {}] = n, at = Math.max(D.until, S.t);
      if (w === '-') { D.until = at; const d = x; cutTo(S, o.cam || (o.act && D.actCam && D.actCam[o.act]) || D.cam || Object.keys(D.cams)[0], d); if (o.act && D.acts && D.acts[o.act]) D.acts[o.act].call(S, S, at, d); D.until = at + d; continue; }
      const text = tSex(x), L = I18N.lang, vd = Audio_.voDur(text, L), d = Math.max(vd ? vd + 0.35 : 0, vd ? 0 : Math.max(1.7, 0.8 + text.length * 0.058)), k = (D.who || {})[w] || null, ord = (D.order && D.order[w]) || Object.keys(D.cams), i = D.n[w] = (D.n[w] || 0) + 1;
      D.until = at; const held = D.cam && ord.includes(D.cam) && S.shots[S.shots.length - 1].dg ? at - S.shots[S.shots.length - 1].t0 : 1e9; cutTo(S, o.cam || (held < 5.5 && !o.cut ? D.cam : ord[i % ord.length]), d + 0.4);
      if (o.act && D.acts && D.acts[o.act]) D.acts[o.act].call(S, S, at, d);
      S.lines.push({ at, t: at + 0.12, d, who: k, text, vt: text, x: text, env: Audio_.voEnv(text, L), dir: o.dir || {}, name: D.names === false ? null : G.taleName(w) }); talkOf(S); D.until = at + d + (o.gap === undefined ? 0.42 : o.gap);
      S.shots[S.shots.length - 1].d = D.until - S.shots[S.shots.length - 1].t0; S.total = S.dur;
    }
  }
  function pickAsk(S, o, menu) { const D = S.dg; if (!D.ask) return; D.ask = null; UI.taleAsk(null); Audio_.ui('ok'); const c = S.shots[S.shots.length - 1]; c.d = S.t - c.t0 + 0.5; S.total = S.dur; D.until = S.t + 0.5; if (menu) { D.asked[o.k] = 1; if (!o.end) D.q.unshift({ menu }); } D.q.unshift(...(o.go || [])); }
  /* sözü geç (kısa basış) ya da bir sonraki seçeneğe atla (basılı tutma); seçim kalmadıysa doğru değil */
  function passLine(S) { const D = S.dg; if (!D || D.done || D.ask) return; Audio_.voiceStop(); for (const l of S.lines) if (l.t + l.d > S.t) l.d = Math.max(0.01, S.t - l.t); const c = S.shots[S.shots.length - 1]; if (c.dg) { c.d = S.t - c.t0; S.total = S.dur + 1e-3; } D.until = S.t; }
  function skipFlow(S) { const D = S.dg; if (!D || D.done) return false; if (D.ask) return true; passLine(S); while (D.q.length && !D.q[0].ask && !D.q[0].menu) { const n = D.q.shift(); if (typeof n === 'function') n.call(G); } if (!D.q.length) D.done = 1; return !D.done; }
  function askUI(S) { const D = S.dg; if (D && D.ask && !S.leaving) { UI.taleAsk(D.ask, 0, D.sel !== D.sel0 ? D.sel : undefined); D.sel0 = D.sel; } }

  /* satırın süresi: kaydın boyu, kayıt yoksa okuma süresi */
  function timeLine(l) {
    const L = I18N.lang, v = l.vt = tSex(Tr(l.text)), x = l.show ? l.show(l.text) : v, vd = Audio_.voDur(v, L, l.sex), rd = Math.max(1.5, 0.7 + x.length * 0.055);
    l.x = x; l.d = Math.max(vd ? vd + 0.45 : rd, l.min || 0); l.vd = vd || l.d; l.env = Audio_.voEnv(v, L, l.sex); return l;
  }
  /* çekimlere bağlı sözler, sesler ve yazılar: çekimin süresi sözlerinden çıkar (son: sesler bir kez takvime yazılır) */
  function plan(S, last) {
    let t = 0, free = 0;
    for (const c of S.shots) {
      c.t0 = t;
      if (c.say) { for (const l of c.say) { timeLine(l); l.at = l.t = Math.max(t, free) + l.wait; free = l.t + l.vd; } c.d = Math.max(c.min, free - t + (c.tail === undefined ? 0.7 : c.tail)); }
      if (last) { const at = (q) => t + (typeof q === 'function' ? q(c) : q); for (const q of c.cues || []) S.cue(at(q[0]), q[1], q[2]); for (const q of c.cards || []) S.card(at(q[0]), q[1], q[2], q[3]); }
      t += c.d;
    }
  }
  /* satırlar oynatma takvimine: kaydın süresi, zarfı; talk: ağız ve jestler (cineactors K.talk) */
  function schedule(S) {
    let free = 0; plan(S, true);
    S.lines.sort((a, b) => a.at - b.at);
    for (const l of S.lines) { if (l.shot) continue; timeLine(l); l.t = Math.max(l.at, free); free = l.t + l.vd + (l.gap === undefined ? 0.25 : l.gap); }
    talkOf(S);
    if (S.stretch) S.stretch.call(S);   // sahne çekimlerini satırlara göre uzatabilir
    void S.dur;
  }
  /* yeni oyunun açılışında oyunun kendi görüntüsü henüz hiç çizilmemiştir. İlk karesi (gölgelendiriciler, ağlar, dokular) filmin iki
     bölümü arasındaki karanlıkta çizilir: film bitince oyun takılmadan açılır. O an oyunun durumu yerine konur, sonra filminki döner */
  function dry(S) {
    if (!G.world || !G.player || !D3.want3D()) return; const F = FR(), N = F.nature, back = keepState(true), sw = D3.swapStream(S.swap), on = N && N.on; S.restore(); F.on = false; if (N) N.on = false;
    try { dry0(); } finally { back(); D3.swapStream(sw); F.on = true; if (N) N.on = on; F.resetHistory(); }
  }
  function dry0() {
    const st = G.state, P = G.player;
    try { G.world.setSeason(G.season); D3.state.la = null; D3.state.cam.ok = false; G.cam.x = P.x; G.cam.y = P.y; G.cam.qx = undefined; G.state = 'play'; for (let i = 0; i < 2; i++) G.render(1 / 60); } catch (e) { console.warn(e); } finally { G.state = st; }
  }
  function begin(S) {   // S.gl: film bitince oyunun ışığı (kamera inerken ona yumuşar)
    const F = FR(); S.phase = 'play'; if (S.wait && S.enter === 'game') S.k0 = +getComputedStyle(el.black).opacity || 0; el.black.style.transition = 'none'; try { const c0 = G.clock; if (S.endHour !== undefined) setHour(S.endHour); S.gl = D3.gameLight(G); G.clock = c0; } catch (e) {} S.restore = keepState(); S.pi = 0; S.swap = D3.swapStream(stores.get(keyOf(S.places[0]))); G.ents = S.ents; S.hour0 = null;
    F.on = true; F.budget = 1e9; F.pri = null; F.only = true; F.hold = true; F.xl = []; F.extra = []; F.shFix = false; F.inB = S.inB || null; F.resetHistory();
    if (F.nature) { F.nature.on = !!F.q.trees; F.nature.lod = S.lod || [S.at]; }
    weather(S, S.wx); setHour(S.hour);
    if (S.meshFns) { D3.extraParts = []; const gl = D3.renderer.gl; for (const fn of S.meshFns) { const m = new D3.Mesh(4096); fn.call(S, m, D3); D3.extraParts.push({ mesh: new D3.GPUMesh(gl, m, gl.TRIANGLES) }); } S.props = D3.extraParts; }
    schedule(S); S.total = S.dur; S.t = 0; S.u = 0; S.si = -1; S.fps = []; S.cueI = 0; S.cues.sort((a, b) => a.at - b.at);
    if (!S.menu) Audio_.cineStart(S.amb, S.music || { start: 0 });
    if (S.start) S.start.call(S);
    for (const e of G.ents) e.update(0);
  }
  function shotAt(S, t) { let i = 0; for (; i < S.shots.length - 1; i++) if (t < S.shots[i].t0 + S.shots[i].d) break; return i; }
  /* kamera oyunun kamerasına inerken ışık da oyununkine iner: güneş yerine kayar, gök ve gölge rengi, pus, taşma ve gren çekilir.
     k: 0 filmin ışığı, 1 oyunun ışığı */
  const LAND = { exposure: 0.76, contrast: 0, sat: 0.84, bloom: 0.02, thr: 1.3, vig: 0, grain: 0, ca: 0, rays: 0, ev: 1, gamma: 1, fade: 0, white: 0, motes: 0, shutter: 0.1 };
  function land(q, k, gl) {
    const m = (a, b) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
    for (const n in LAND) if (q[n] !== undefined) q[n] = m(q[n], LAND[n]);
    q.sh = m(q.sh, [0, 0, 0]); q.hi = m(q.hi, [0, 0, 0]);
    const s0 = q.sun || gl.sun; let d = gl.sun[0] - s0[0]; d = ((d + 540) % 360) - 180; q.sun = [s0[0] + d * k, m(s0[1], gl.sun[1])]; if (q.sky2 && k > 0.02) q.sky2 = [q.sky2[0], q.sky2[1]];
    const e = gl.env, o = q.env || e, r = {}; for (const n of ['sunCol', 'sunK', 'ambK', 'sky', 'ground', 'nightMul']) r[n] = o[n] === undefined ? e[n] : m(o[n], e[n]); r.night = k > 0.5 ? e.night : o.night === undefined ? e.night : o.night; q.env = r;
  }
  /* gölge haritasının kapsadığı yarıçap çekime göredir: yakın planda küçük kutu, yüze düşen gölge pikseli de küçük (telefonda
     bir yüze sekiz piksel yerine kırk). Çekimin ilk karesinde seçilir, kamera yürürken değişmez */
  function shadowBox(q, c) { if (q.shR0 === undefined) q.shR0 = c.land !== undefined || c.over !== undefined ? 420 : cl(V.len(V.sub(c.at, c.eye)) * 3.2, 110, 420); return q.shR0; }
  function applyCam(S, c, dt) {
    const F = FR(), q = F.look = Object.assign({}, F.LOOK, S.look || {}, S.shots[S.si].look || {}, c.look || {}); if (c.land > 0 && S.gl) land(q, c.land, S.gl);
    F.fov = c.fov || 34; F.roll = c.roll || 0; F.eye = c.eye.slice(); F.at = c.at.slice(); F.shR = c.shR || S.shR || shadowBox(S.shots[S.si], c); F.shFix = false; F.near = c.near || 5; F.far = c.far || 9000; F.nocut = true; F.mow = c.mow || S.shots[S.si].mow || null;   // mow: kameranın önünde yatan ot [x, y, yarıçap]
    const h = c.hand === undefined ? 0.5 : c.hand;   // omuz kamerası: yavaş, küçük salınım
    if (h > 0) { const t = S.t, d = V.len(V.sub(F.at, F.eye)) * 0.0035 * h, n = (a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.17 + b * 1.7) * 0.4; F.at[0] += n(0.83, 1) * d; F.at[1] += n(1.07, 4) * d * 0.8; F.at[2] += n(0.71, 2) * d; F.eye[0] += n(0.53, 7) * 0.10 * h; F.eye[1] += n(0.61, 3) * 0.10 * h; }
    const ov = c.over || 0; if (ov < 1) F.eye[1] = Math.max(F.eye[1], S.z(F.eye[0], F.eye[2]) + (c.low === undefined ? 4 : c.low));
    // kaliteye göre kapatılan geçişler kendiliğinden atlanır; sahne ortası kameranın önünde
    const f = V.norm(V.sub(F.at, F.eye)); F.radius = Math.min(S.radius || 1e9, F.q.radius); F.center = middle(S, c, S.at);
    F.xl = []; for (const fn of S.extra) fn();
    // gölge kutusu: yakında kameranın önü, yükselen kamerada bakılan yer
    if (ov > 0) { const h = V.norm([f[0], 0, f[2]]), d = F.shR * 0.78; F.shC = [0, 2].map(i => Math.round((F.eye[i] + h[i] * d + (F.at[i] - F.eye[i] - h[i] * d) * ov) / 16) * 16); F.shFix = true; }
    F.begin();
    return q;
  }
  function draw(S, dt) {
    const F = FR(), c = S.shots[S.si], u = cl((S.t - c.t0) / c.d), cam = () => applyCam(S, c.cam.call(S, S.t - c.t0, u, S), dt);
    feed(S); cam(); const all = S.cut || F.sync; F.budget = all ? 1e9 : F.tier === 0 ? 6 : 9; F.hold = !all; F.quick = F.sync ? 0 : FAR * 0.8; F.pri = seen([F], F.sync ? 1e9 : 300); S.cut = false;   // kesmenin ilk karesinde eksik kalmaz; çekim sürerken görüşe giren parça karenin bir bölümünde kurulur
    F.late = cam;   // yüzü izleyen kamera, oyuncular bu karede yerlerini aldıktan sonra bir kez daha kurulur: kesmede kayma olmaz
    try { D3.filmDraw(G, dt); } finally { F.late = null; }
    el.ax.drawImage(D3.renderer.cv, 0, 0);
  }
  function step(S, dt) {
    G.t += dt; G.timeScale = 1; const c = S.shots[S.si]; S.u = S.t - c.t0;
    if (c && c.tick) c.tick.call(S, S.t - c.t0, dt, S);
    if (S.tick) S.tick.call(S, S.t, dt);
    for (const e of G.ents) if (!e.remove) e.update(dt);
    G.parts.update(dt); try { FX.update(dt, dt); } catch (e) { if (!S.fxe) { S.fxe = 1; console.warn(e); } }
  }
  function enterShot(S, i) {
    const c = S.shots[i], F = FR(), first = S.si < 0; S.si = i;
    if (!first && c.cut === 'cross') { el.b.width = el.a.width; el.b.height = el.a.height; el.bx.drawImage(el.a, 0, 0); S.cross = { t: 0, d: c.crossD || 1.2 }; el.b.style.opacity = 1; }
    if (c.res) fit(S);
    let pi = S.pi; for (let j = i; j >= 0; j--) if (S.shots[j].place !== undefined) { pi = S.shots[j].place; break; }
    if (pi !== S.pi) { S.pi = pi; if (!stores.has(keyOf(S.places[pi]))) store(S.places[pi], { budget: 0.1, pri: seen([], 0), only: true }, S); D3.swapStream(stores.get(keyOf(S.places[S.pi]))); if (F.nature) F.nature.lod = S.lod || [S.at]; }
    D3.commitUps(); S.cut = !first;   // arka planda kurulan ayrıntılı ağaçlar kesmede yerine geçer
    F.resetHistory(); F.again = true;
    if (c.hour !== undefined) setHour(c.hour); if (c.wx) weather(S, c.wx);
    S.u = S.t - c.t0; if (c.enter) { c.enter.call(S, S); for (const e of G.ents) e.update(0); }
  }
  /* kare: G.frame çağırır (oyunun güncellemesi ve çizimi yerine) */
  function frame(dt) {
    const S = cur; if (!S) return;
    S.real += dt; const F = FR();
    if (D3.state.lost) { if (!document.hidden) { S.failed = true; end(S); } return; }   // ekran kartı bağlantısı koptu (telefon arka plandan döndü): film biter, oyun 3B'yi yeniden kurup sürer
    try {
      if (S.phase === 'prep') {
        const f0 = performance.now(), g = groups(S)[0], ok = (!g || buildGroup(S, g, f0 + 50, true)) && buildCast(S, f0 + 50, true), rdy = F.ready();
        if (ok && !S.tm.scene) S.mark('scene'); if (rdy && !S.tm.shader) S.mark('shader'); if (S.voReady && !S.tm.voice) S.mark('voice');
        const w = performance.now() - f0; S.tm.n++; S.tm.busy += w; S.tm.worst = Math.max(S.tm.worst, w);
        if ((ok && rdy && S.voReady && S.real > (S.dim ? 0.5 : 0.04) && (!S.dim || S.real > 1.4 || +getComputedStyle(el.black).opacity > 0.97)) || S.real > 14) { clearTimeout(preT); pre = null; F.compile(); S.raw = G.state !== 'play'; S.mark('wait'); begin(S); S.mark('begin'); } else return;
      }
      if (S.phase === 'play') {
        if (S.test) { S.test(S); return; }
        // menü sahnesi telefonda saniyede 30 kare: duran at için ısınma ve pil boşuna harcanmaz
        if (S.menu && Touch.on && S.t > 1.2 && !S.cross) { S.acc = (S.acc || 0) + dt; if (S.acc < 0.03) return; dt = S.acc; S.acc = 0; }
        S.dt = dt; skipTick(S, dt); S.t += dt; flow(S); askUI(S);
        if (S.t >= S.total && !S.leaving) leave(S, false);
        if (S.phase !== 'play') return;
        const i = shotAt(S, Math.min(S.t, S.total - 1e-3)); if (i !== S.si) enterShot(S, i);
        sound(S); step(S, dt); draw(S, dt); if (!S.tm.first) S.mark('first'); overlay(S, dt); measure(S, dt);
      }
    } catch (e) { console.error('film', e); if (!S.failed) { S.failed = true; end(S); } }
  }
  /* kare süresi yetmiyorsa çözünürlük bir sonraki kesmede düşer; çok yetmezse sonraki film bir kademe hafif başlar */
  function measure(S, dt) {
    S.fps.push(dt); if (S.fps.length < 50) return;
    const a = S.fps.slice().sort((x, y) => x - y)[25] * 1000; S.fps = []; S.ms = a;
    if (window.__filmTier !== undefined) return;
    if (a > 26 && S.res > 0.55) { S.res = Math.max(0.55, S.res * (a > 40 ? 0.7 : 0.82)); G.settings.filmK = S.res; const n = S.shots[S.si + 1]; if (n) n.res = true; else fit(S); }
    else if (a > 34 && F0() > 0) G.settings.filmMax = F0() - 1;
  }
  const F0 = () => FR().tier;
  function sound(S) {
    while (S.cueI < S.cues.length && S.cues[S.cueI].at <= S.t) { const c = S.cues[S.cueI++]; if (S.t - c.at < 0.6) typeof c.name === 'function' ? c.name.call(S) : Audio_.cineSfx(c.name, c.o); }
    for (const l of S.lines) if (!l.on && S.t >= l.t) { l.on = true; if (S.t - l.t < 0.8) Audio_.voice(l.vt || l.text, I18N.lang, { sex: l.sex, rev: 0, vol: l.vol || 1 }); }
    if (S.ambAt) { const A = S.ambAt.call(S, S.t); if (A) for (const k of Audio_.CINE_LOOPS) { const v = A[k] || 0; if (Audio_.cineL && Math.abs((Audio_.cineL[k] || 0) - v) > 0.004) { Audio_.cineL[k] = v; Audio_.setLoop(k, v); } } }
    if (S.music && S.music.at !== undefined && !S.mus && S.t >= S.music.at) { S.mus = true; Audio_.cineTheme(S.music.from || 0, S.music.vol === undefined ? 1 : S.music.vol, S.music.fade || 3); }
  }
  function overlay(S, dt) {
    // görüntü erimesi: ilk karelerde oyunun son karesinin üstüne
    const inD = S.menu ? 0.35 : S.enter === 'game' ? 0.9 : 0.01; el.a.style.opacity = ease(S.t / inD).toFixed(3);
    if (S.cross) { S.cross.t += dt; const k = 1 - ease(S.cross.t / S.cross.d); el.b.style.opacity = k.toFixed(3); if (k <= 0) S.cross = null; }
    // kararma: başta ve sonda, 'dip' kesmelerinde, sahnenin istediği yerde (S.black(t))
    let k = S.k0 ? S.k0 * (1 - ease(S.t / inD)) : 0; if (S.enter === 'black') k = Math.max(k, 1 - ease(S.t / (S.fadeIn || 1.6))); if (S.exit === 'black') k = Math.max(k, ease((S.t - S.total + (S.fadeOut || 1.4)) / (S.fadeOut || 1.4)));
    for (let i = 1; i < S.shots.length; i++) if (S.shots[i].cut === 'dip') { const a = Math.abs(S.t - S.shots[i].t0), d = S.shots[i].dipD || 0.6; k = Math.max(k, 1 - ease(a / d)); }
    if (S.black) k = Math.max(k, S.black.call(S, S.t)); if (S.skipK) k = Math.max(k, S.skipK);
    if (Math.abs(k - S.blk) > 0.002 || k === 0 || k === 1) { S.blk = k; el.black.style.opacity = k.toFixed(3); }
    let ln = null; for (const l of S.lines) if (S.t >= l.t && S.t < l.t + l.d) ln = l;
    if (ln !== S.ln) { S.ln = ln; el.sub.innerHTML = ln ? `<span class="fm-x${ln.who ? '' : ' vo'}">${ln.name ? `<b>${escapeHtml(ln.name)}</b>` : ''}${escapeHtml(ln.x)}</span>` : ''; }
    let cd = null; for (const c of S.cards) if (S.t >= c.at && S.t < c.at + c.d) cd = c;
    if (cd !== S.cd) { S.cd = cd; if (cd) { el.card.className = 'fm-card ' + cd.cls; el.card.innerHTML = cd.html; } }
    el.card.style.opacity = cd ? Math.min(ease((S.t - cd.at) / 1.1), ease((cd.at + cd.d - S.t) / 1.1)).toFixed(3) : 0;
  }
  /* bitiş: 'game' ise film görüntüsü oyunun canlı görüntüsüne erir; 'black' ise karanlıktan açılır */
  function leave(S, skipped) { S.leaving = true; S.skipped = skipped; end(S); }
  function end(S) {
    if (S.phase === 'end') return; const was = S.phase; S.phase = 'end'; UI.taleAsk(null);
    if (S.dg) for (const n of S.dg.q) if (typeof n === 'function') try { n.call(G); } catch (e) { console.warn(e); }
    const F = FR(); F.on = false; F.xl = []; F.inB = null; F.mow = null; if (F.nature) F.nature.on = false;
    try { if (S.props) for (const p of S.props) p.mesh.dispose(); } catch (e) {}
    for (const u of S.undo.reverse()) try { u(); } catch (e) { console.warn(e); }
    if (was === 'play') { if (S.swap) D3.swapStream(S.swap); S.restore(); }
    if (S.noCam) { D3.state.la = null; D3.state.cam.ok = false; G.cam.x = G.player.x; G.cam.y = G.player.y; G.cam.qx = undefined; }   // oyunun kamerası oyuncunun (yeni) yerinden başlar
    drop(); F.free(); unhook(S);
    if (!S.menu) Audio_.cineEnd();
    G.cine = S.cine0; cur = null; Film.on = false; Film.cur = null; G.last = performance.now(); Pace.w = null;   // filmde geçen süre kare temposuna yavaş oyun gibi görünmesin
    const black = S.exit === 'black' || S.skipped || S.failed; el.sub.innerHTML = ''; el.card.style.opacity = 0; el.b.style.opacity = 0;
    if (black) { el.black.style.opacity = 1; el.a.style.opacity = 0; }
    el.d.className = S.menu ? 'on out' : 'on bars out';
    hand = { black, band: S.band, stage: 0, n: 0, wait: 0, t: 0, last: performance.now(), D: S.menu ? 0.3 : black ? 1.0 : 1.6, M: black || S.menu ? 0 : 4.2, menu: S.menu }; hand.p = new Promise((r) => { hand.done = r; });
    clearTimeout(handT); handT = setTimeout(handEnd, 9000);   // oyun hiç çizilmezse de perde kalkar
    S.done(true);
    if (G._saveDue) { G._saveDue = false; setTimeout(() => { if (G.state === 'play' && !Film.on) G.saveGame(true); }, 60); }   // film sırasında istenen kayıt
  }

  /* ---------------- devir: filmden oyuna ----------------
     Filmin son karesi (ya da karanlık) ekranda durur; altında oyun çizilmeye başlar. Oyunun ilk kareleri ağırdır (sahne, dokular,
     göstergeler): görüntü ancak oyun akıcı çizince kalkar, takılma görülmez. Oyunun rengi filmin son karesinin renginden başlar
     (D3.state.match, son 3B geçişinde), birkaç saniyede kendine döner: ışık bir anda değişmez. Göstergeler erimenin ortasında gelir,
     bildirimler bitince. Zaman çizilen karelerle yürür. handTick: G.frame her çizimden sonra çağırır. */
  let handT = 0, probe = null;
  /* görüntünün kanal başına ortalaması ve yayılımı (0-1) */
  function tint(c, w = 1, h = 1) {   // w, h: ortadan alınan pay
    if (!probe) { probe = document.createElement('canvas'); probe.width = 48; probe.height = 24; } const x = probe.getContext('2d', { willReadFrequently: true }); x.drawImage(c, c.width * (1 - w) / 2, c.height * (1 - h) / 2, c.width * w, c.height * h, 0, 0, 48, 24);
    const d = x.getImageData(0, 0, 48, 24).data, n = d.length / 4, m = [0, 0, 0], v = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const q = d[i + k] / 255; m[k] += q / n; v[k] += q * q / n; }
    return { m, s: v.map((q, k) => Math.sqrt(Math.max(1e-6, q - m[k] * m[k]))) };
  }
  function matchOf(H) {
    const k = G.scale * zoomOut(), f = tint(el.a), g = tint(G.canvas, Math.min(1, innerWidth / (G.vw * k)), Math.min(1, innerHeight * H.band / (G.vh * k))); if (Math.max(...g.m) < 0.02) return null;
    const a = g.s.map((s, k) => cl(f.s[k] / s, 0.6, 1.6)); return { a, b: a.map((q, k) => f.m[k] - g.m[k] * q) };
  }
  function handTick(g) {
    const H = hand; if (!H) return; const now = performance.now(), gap = (now - H.last) / 1000, dt = Math.min(gap, 0.1); H.last = now;
    if (H.stage === 0) {
      H.wait += gap; if (G.state === 'play' || G.state === 'dead' || G.state === 'faint') H.n++; else if (H.wait < 4) return; const d3 = D3.on3D && D3.on3D(), st = d3 ? D3.streamStore().stats : null;
      if (!(H.n > 2 && gap < 0.07 && (!st || !st.pend)) && !(H.n > 2 && H.wait > 1.5) && H.wait < 4) return;
      if (!H.black && d3 && !H.menu) try { H.m = matchOf(H); } catch (e) {}
      H.stage = 1; el.d.classList.remove('bars'); if (H.m) D3.state.match = H.m; return;   // erime bir sonraki kareden: oyun artık filmin renginde
    }
    H.t += dt; (H.black ? el.black : el.box).style.opacity = (1 - ease(H.t / H.D)).toFixed(3);
    if (!H.hud && H.t > H.D * 0.5) { H.hud = true; document.body.classList.remove('film', 'film-menu'); }
    if (H.m) { const w = 1 - ease((H.t - H.D * 0.35) / (H.M - H.D * 0.35)); D3.state.match = w > 0.002 ? { a: H.m.a.map(v => 1 + (v - 1) * w), b: H.m.b.map(v => v * w) } : null; }
    if (H.t >= H.D && !H.seen) { H.seen = true; el.d.className = ''; el.a.width = el.b.width = 2; H.done(); }
    if (H.t >= H.D && (!H.m || H.t >= H.M)) handEnd();
  }
  function handEnd() {
    const H = hand; if (!H) return; clearTimeout(handT); hand = null; D3.state.match = null; document.body.classList.remove('film', 'film-menu');
    if (!H.seen) { el.d.className = ''; el.a.width = el.b.width = 2; } el.box.style.opacity = ''; el.black.style.opacity = 0; H.done();
  }

  /* ---------------- geçme (basılı tut) ---------------- */
  const KEYS = ['Enter', 'NumpadEnter', 'Space', 'Escape'];
  function hookInput(S) {
    if (S.menu) { S.ev = [['resize', () => fit(S)]]; for (const [n, f] of S.ev) window.addEventListener(n, f, true); return; }   // tuşlar ve dokunuş menünündür
    S.held = new Set(); S.hold = 0; S.pad = false;
    const is = (e) => KEYS.includes(e.code) || e.key === 'Escape' || e.key === 'Enter' || e.key === ' ';
    S.ev = [['keydown', (e) => { const D = S.dg; if (D && D.ask) { const i = /^(Digit|Numpad)([1-9])$/.exec(e.code || ''), L = D.ask; if (i && L[+i[2] - 1]) { e.preventDefault(); e.stopImmediatePropagation(); L[+i[2] - 1].fn(); return; } if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { D.sel = (Math.max(D.sel, e.code === 'ArrowDown' ? -1 : 0) + (e.code === 'ArrowDown' ? 1 : -1) + L.length) % L.length; e.preventDefault(); e.stopImmediatePropagation(); return; } if (is(e) && D.sel >= 0 && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); L[D.sel].fn(); return; } } if (!is(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) S.held.add(e.code || e.key); }], ['keyup', (e) => { if (S.held.delete(e.code || e.key)) { e.preventDefault(); e.stopImmediatePropagation(); } }],
      ['pointerdown', (e) => { if (e.target && e.target.closest && e.target.closest('#tale-ask, #tale-card')) return; e.preventDefault(); e.stopImmediatePropagation(); S.held.add('p' + e.pointerId); }], ['pointerup', (e) => { if (S.held.delete('p' + e.pointerId)) e.stopImmediatePropagation(); }], ['pointercancel', (e) => { S.held.delete('p' + e.pointerId); }], ['blur', () => S.held.clear()], ['resize', () => fit(S)]];
    for (const [n, f] of S.ev) window.addEventListener(n, f, true);
  }
  function unhook(S) { for (const [n, f] of S.ev || []) window.removeEventListener(n, f, true); S.ev = null; }
  function skipTick(S, dt) {
    if (S.menu) return;
    const D = S.dg; if (D && D.ask) { if (Input.padTap(PS.DOWN)) D.sel = (D.sel + 1) % D.ask.length; else if (Input.padTap(PS.UP)) D.sel = (D.sel - 1 + D.ask.length) % D.ask.length; else if (Input.padTap(PS.X) && S.t > D.askT + 0.3) D.ask[Math.max(0, D.sel)].fn(); S.hold = 0; el.skip.classList.add('off'); return; } el.skip.classList.remove('off');
    const pad = !!(Input.pad && (Input.btn[PS.X] > 0.5 || Input.btn[PS.O] > 0.5 || Input.btn[PS.OPT] > 0.5)); if (!pad) S.pad = true;
    const dn = S.held.size || (S.pad && pad); if (!dn && S.dnT > 0 && S.dnT < 0.32 && D && !D.done && !S.skipT) passLine(S); S.dnT = dn ? (S.dnT || 0) + dt : 0;
    S.hold = dn ? Math.min(1, S.hold + dt) : Math.max(0, S.hold - dt * 3);
    S.ring.style.strokeDashoffset = (94.25 * (1 - S.hold)).toFixed(2); el.skip.classList.toggle('hold', S.hold > 0);
    if (S.hold >= 1 && !S.skipT && skipFlow(S)) { S.hold = 0; S.held.clear(); S.pad = false; S.dnT = 0; }
    if (S.hold >= 1 && !S.skipT) { S.skipT = 1e-6; Audio_.voiceStop(); }
    if (S.skipT) { S.skipT += dt; S.skipK = ease(S.skipT / 0.45); if (S.skipT > 0.5) leave(S, true); }   // geçince de yumuşakça kararır
  }
  /* testler ve kare kare çekim: sahneyi t anına kadar sabit adımla yürütür ve o kareyi çizer */
  function seek(t, dt = 1 / 30, each = null) {   // each: çizmeden yürütür, her adımda çağrılır (süreklilik testi)
    const S = cur; if (!S || S.phase !== 'play') return false; FR().sync = true;
    while (S.t < t - 1e-6) { S.t = Math.min(t, S.t + dt); flow(S); if (S.dg && S.dg.ask && S.auto) { const a = S.auto.shift(); (S.dg.ask.find(q => a && a.test(q.t)) || S.dg.ask[S.dg.ask.length - 1]).fn(); } const i = shotAt(S, Math.min(S.t, S.total - 1e-3)); if (i !== S.si) enterShot(S, i); step(S, dt); if (each) { each(S); continue; } if (S.t > t - dt * 2.5 && S.t < t - 1e-6) draw(S, dt); }
    if (each) { FR().sync = false; return true; }
    if (S.si < 0) enterShot(S, 0); draw(S, dt); overlay(S, dt); FR().sync = false; return true;
  }
  return { on: false, off: false, cur: null, handTick, get handing() { return !!hand; },
    /* devir sürüyor mu (görüntü daha oyuna kalkmadı) ve bitince çözülen söz */
    get hand() { return hand && !hand.seen ? hand : null; }, settled: () => (hand && !hand.seen ? hand.p : Promise.resolve()), add: (id, fn) => { SCENES[id] = fn; }, has: (id) => !!SCENES[id], can, play, warm, heat, finish() { if (cur && cur.menu) leave(cur, false); }, get pre() { return pre; }, frame, drop, make, ease, V, PXM, get el() { return el; }, seek, _end: end };
})();
