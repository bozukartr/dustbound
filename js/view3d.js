'use strict';
/* =====================================================================
   FRONTIER'S END — 3B ÇİZİM (Ayarlar > Grafik > Çizim Yöntemi: 3B)

   Oyunun dünyası WebGL2 ile 3B çizilir: js/gl3d.js çizici (G-tamponu, güneş gölgesi, oyunun 5 tonu, seçici
   dış hat), js/models3d.js insan, at ve nesneler, js/fauna3d.js diğer hayvanlar, js/scene3d.js dünyadan sahne parçaları. Bu
   dosya oyunun birkaç fonksiyonunu sarar; 3B seçili değilse hepsi oyunun kendi yolunu izler.
     - Gerçek dik (ortografik) kamera; fare kendiliğinden bakış yönüdür: sağa-sola kamerayı oyuncunun çevresinde
       döndürür, ileri-geri nişanı oyuncunun önünden ekranın tepesine kadar taşır (nişan uzaklaşınca kamera öne
       kayar). İlk tuş ya da tıklama fareyi kilitler, Esc duraklat menüsünü açar; 3B oyunda imleç görünmez
     - Sahne akışlıdır: kameranın çevresindeki binalar, nesne blokları ve ray parçaları kare başına süre
       bütçesiyle kurulur, uzaklaşanlar atılır; zemin dokusu penceresi kamerayla kayar; dünya değişince (inşaat,
       gelişen kasaba, tahta perde) ilgili parça yeniden kurulur
     - Canlılar oyunun kendi çizim çağrılarından 3B modellere aktarılır; oyunun 2D çizimleri (mermi, parçacık,
       nişangâh, işaretler) 3B görüntüye yeniden izdüşürülür; duman, kuş, bayrak gibi efektler yükseklikleriyle
     - Yürüyüş ve kolun sağ çubuğu kameraya göre; radar kamerayla döner (js/ui.js, D3.radarRot)
   ===================================================================== */
(() => {
  const { M4, V3, C, Renderer, GPUMesh, Mesh, LineMesh, MAT, F, buildHuman, buildHorse, buildAnimal, animalSkel, animalPose, skelPose, HUMAN_SK, LIVE_SK, HORSE_SK, POSE, CROUCH, HPOSE, armPose, reach, ropeAttach, buildRopeBind, P3 } = D3;
  const DEG = Math.PI / 180;
  const PITCH = 38 * DEG;        // kamera eğimi (yerden yükseklik açısı)
  const LOOK_YAW = 0.0032;       // fare pikseli başına dönüş (radyan; hassasiyet ayarı ortadayken)
  const AIM_K = 0.9;             // fare pikseli başına nişan uzaklığı (birim)
  const AIM_MIN = 16, AIM_DEF = 110;   // nişan: oyuncudan en az uzaklık, açılıştaki uzaklık; en çok: ekranın tepesi
  const AHEAD = 0.13;            // oyuncu ekran merkezinin bu kadar (görüntü yüksekliği oranı) altında: önde daha çok yer
  const AIM_TOP = 0.12, P_LOW = 0.86;  // nişan ekranın tepesinden bu paydan yukarı çıkmaz; oyuncu bu çizgiden aşağı inmez
  const AIM_H = 11;              // nişan ve imleç bu yükseklikteki düzleme bakar (gövde hizası)
  const SOFT = [0, 0.5, 1];      // yumuşatma (Ayarlar → Grafik): Kapalı, Hafif, Güçlü → çizicinin yumuşatma gücü
  const S = D3.state = { ok: true, scene: null, err: null, cap: [], pool: [], relost: 0, okN: 0, meshes: new Map(), skels: new Map(), lazy: new WeakMap(), ms: 0, frames: 0, loads: [], leafK: new WeakMap(),
    yaw: 0, pitch: PITCH, aim: AIM_DEF, look: false, relock: false, vc: null, ahead: 1, la: null, wantLock: 0,
    cam: { c: 1, s: 0, st: Math.sin(PITCH), ct: Math.cos(PITCH), u: 0, w: 0, cx: 0, cy: 0, ox: 0, oy: 0, vw: 1, vh: 1, la: 0, ok: false } };
  // fare hassasiyeti (Ayarlar > Kontroller): 0..1, ortası 1×; çarpan 0,25× .. 4×
  const sensMul = () => { const v = +G.settings.d3Sens; return Math.pow(2, ((v >= 0 && v <= 1 ? v : 0.5) - 0.5) * 4); };
  /* Dünya hep 3B çizilir; oyunda eski çizimlere (Klasik, Melez) giden hiçbir yol yoktur. Tek istisna test düzeneği: ekran kartı
     olmayan makinede testler hızlı koşsun diye tests/run.js window.__test2D verir, eski çizim yalnız onunla çalışır */
  const T2D = () => !!window.__test2D;
  // on3D: 3B kamera kuruldu (yürüyüş, nişan ve 2D katmanlar onun izdüşümüne göre)
  const want3D = () => !T2D() || (G.settings.gfx === 2 && S.ok);
  const on3D = () => want3D() && S.cam.ok;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  /* ---------------- 2D kayıt bağlamı ----------------
     Varlıkların draw() çağrıları bu bağlama yapılır: insan, at ve hayvan çizimleri yakalanıp 3B'ye aktarılır,
     geri kalan her şey (ip, fener, tanık işareti, posta, silah) kaydedilir ve 3B görüntünün üstüne aynen çizilir. */
  const NOLOG = new Set(['getTransform', 'measureText', 'getImageData', 'isPointInPath', 'isPointInStroke', 'getLineDash', 'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'createImageData', 'getContextAttributes']);
  const rec = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const real = cv.getContext('2d'), log = [];
    const proxy = new Proxy(real, {
      get(t, k) {
        const v = t[k];
        if (typeof v !== 'function') return v;
        if (NOLOG.has(k)) return v.bind(t);
        return (...a) => { log.push([k, a]); return v.apply(t, a); };
      },
      set(t, k, v) { log.push(['=', k, v]); t[k] = v; return true; },
    });
    return {
      ctx: proxy, log,
      begin(x0, y0) { log.length = 0; real.setTransform(1, 0, 0, 1, -x0, -y0); real.globalAlpha = 1; real.globalCompositeOperation = 'source-over'; },
      mark(e) { log.push(['@', e]); },
      // onMark: hangi varlığın ekleri çiziliyor (dönen kamerada ekler o varlıkla birlikte kayar)
      replay(ctx, onMark) {
        for (const L of log) {
          if (L[0] === '@') { if (onMark) onMark(L[1]); continue; }
          try { if (L[0] === '=') ctx[L[1]] = L[2]; else ctx[L[0]](...L[1]); } catch (e) { /* başka bağlamda geçersiz çağrı: atla */ }
        }
      },
    };
  })();
  /* ---------------- 3B kamera ----------------
     Gerçek dik kamera: yaw fareyle sağa-sola, eğim sabit (PITCH). Görüntü merkezi oyunun kamerasının merkezinden
     (oyuncuyu izler; atta önden bakış, nişanda öne kayma, iç mekânda binanın ortası, sarsıntı) kameranın baktığı yöne
     doğru önden bakış payı kadar ileridedir: oyuncu ekranın biraz altında kalır, nişan uzaklaştıkça pay büyür.
     Dünya merkezi ve izdüşüm kesirli kalır. Yalnız ton deseninin kayması piksele oturur.
       ekran x = vw/2 + c·x − s·y − u,  ekran y = vh/2 + (s·x + c·y)·sinθ − w − h·cosθ   (x, y dünya; h yükseklik) */
  /* önden bakış payı ve nişan: nişan ekranın tepesine yaklaşınca kamera öne kayar (oyuncu ekranın altına iner); oyuncu
     alt çizgiye inince nişan daha uzağa gidemez. İçeride (kamera binaya oturur) ve dürbünde kamera kaymaz. */
  function camFrame(g, dt) {
    const K = S.cam, vw = g.vw, vh = g.vh, P = g.player;
    const reset = S.la === null;
    if (S.back !== undefined) { const q = angDiff(S.yaw, S.back); S.yaw += q * (1 - Math.exp(-dt * 5)); if (Math.abs(q) < 0.01) S.back = undefined; }   // kolda balık tutma bitince eski yönüne döner
    const c = Math.cos(S.yaw), s = Math.sin(S.yaw), st = Math.sin(S.pitch), ct = Math.cos(S.pitch);
    const fx = -s, fy = -c;                                   // kameranın baktığı yön (zeminde)
    const ahead = g.insideB || g.binoc ? 0 : 1;
    S.ahead = reset ? ahead : lerp(S.ahead, ahead, 1 - Math.exp(-dt * 4));
    // ox/oy düz çizim ve arayüz için yuvarlanmıştır. Dönüşten önce yuvarlamak çapraz yürüyüşü zikzak yapar.
    const bx = g.cam.x + (g.cam.shakeX || 0), by = g.cam.y + (g.cam.shakeY || 0);
    const off = (P.x - bx) * fx + (P.y - by) * fy;            // oyuncunun oyun kamerasına göre ileri payı
    const up = (AIM_TOP - 0.5) * -vh / st, low = (P_LOW - 0.5) * vh / st;   // merkezden tepe payı ve alt çizgi (birim)
    const laHi = (off + low) * S.ahead;
    S.aim = clamp(S.aim, AIM_MIN, Math.max(AIM_MIN, (laHi - off) + up));
    const want = Math.min(laHi, Math.max(AHEAD * vh / st * S.ahead, off + S.aim - up));
    S.la = reset ? want : lerp(S.la, want, 1 - Math.exp(-dt * 7));
    const la = S.la;
    const cx = bx + fx * la, cy = by + fy * la;
    Object.assign(K, { c, s, st, ct, la, vw, vh, ox: g.cam.ox, oy: g.cam.oy, fx, fy });
    // oyuncu merdivende ya da üst kattaysa kamera onunla yükselir (görüntüde aynı yerde kalır)
    const pz = (P.riding && typeof Phys !== 'undefined' ? Phys.rideY(P.riding) : null) ?? (typeof g.floorZ === 'function' ? g.floorZ(P.x, P.y) : 0);   // binekte bineğin yumuşatılmış boyu
    S.camZ = reset || Math.abs(pz - S.camZ) > 40 ? pz : lerp(S.camZ, pz, 1 - Math.exp(-dt * 10));
    K.cx = cx; K.cy = cy;
    K.u = c * cx - s * cy;
    K.w = (s * cx + c * cy) * st - S.camZ * ct;

    // Ton desenini harita kökenine göre döndürmek, yerinde bakarken bile her karede deseni değiştirir.
    // Sadece takip noktasının hareketini ve kadrajın dikey kaymasını biriktir.
    const lift = -la * st - S.camZ * ct;
    if (reset) {
      K.phaseX = 0; K.phaseY = 0;
    } else {
      const dx = bx - K.bx, dy = by - K.by;
      K.phaseX += c * dx - s * dy;
      K.phaseY += (s * dx + c * dy) * st + (lift - K.lift);
    }
    K.bx = bx; K.by = by; K.lift = lift;
    K.ok = true;
  }
  // iki katlı yapıda döşemenin yüksekliği (merdiven kolunda rampa, üst kattayken üst kat; js/hotel.js G.floorZ)
  const fz = (x, y) => typeof G.floorZ === 'function' ? G.floorZ(x, y) : 0;
  // dünya (x, y zemin; h yükseklik) → görüntü pikseli
  const w2s = (x, y, h) => { const K = S.cam; return [K.vw / 2 + K.c * x - K.s * y - K.u, K.vh / 2 + (K.s * x + K.c * y) * K.st - K.w - (h || 0) * K.ct]; };
  // görüntü pikseli → h yüksekliğindeki düzlemde dünya noktası
  const s2w = (sx, sy, h) => { const K = S.cam, a = sx - K.vw / 2 + K.u, b = (sy - K.vh / 2 + K.w + (h || 0) * K.ct) / K.st; return [K.c * a + K.s * b, -K.s * a + K.c * b]; };
  // oyunun düz 2D tuval noktası (oyun kamerasına göre) → 3B görüntü pikseli
  const flat2s = (fx, fy, h) => w2s(S.cam.ox + fx, S.cam.oy + fy, h);

  /* ---------------- yeniden izdüşüren 2D bağlam ----------------
     Oyunun dünya koordinatlı 2D çizimleri (mermi, parçacık, nişangâh, varlık ekleri) bu bağlamdan geçer: her çağrının
     dayanak noktası (düz 2D tuvaldeki yeri) 3B görüntüdeki yerine taşınır, şekil oraya kaydırılır (yazı ve simgeler dik
     ve aynı boyda kalır); çizgi noktaları tek tek taşınır (mermi izi doğru yöne bakar). st.base verilirse (bir varlığın
     ayak noktası) bütün çağrılar onunla kayar: başın üstündeki işaret yine başın üstünde. st.h ya da base[2]: dayanak
     noktasının yerden yüksekliği (mermi ve nişangâh gövde hizasında). */
  const RP = (() => {
    const sh = document.createElement('canvas').getContext('2d');   // oyunun dönüşüm yığını (gölge)
    let real = null;
    const st = { base: null, h: 0, snap: false };
    // dönüşüm tuval pikseliyledir (dünya pikseli başına S.D piksel): dayanak noktası dünya pikseline çevrilip izdüşürülür
    const place = (x, y) => {
      const M = sh.getTransform(), D = S.D || 1;
      let sx, sy, h = st.h;
      if (st.base) { sx = st.base[0]; sy = st.base[1]; h = st.base[2] || 0; } else { sx = (M.a * x + M.c * y + M.e) / D; sy = (M.b * x + M.d * y + M.f) / D; }
      const q = flat2s(sx, sy, h);
      // snap: dayanak piksel merkezine oturur (nişangâh ve işaretler yarım piksel payıyla çizildiğinden keskin kalır)
      if (st.snap) { q[0] = (Math.floor(q[0] * D) + 0.5) / D; q[1] = (Math.floor(q[1] * D) + 0.5) / D; }
      real.setTransform(M.a, M.b, M.c, M.d, M.e + (q[0] - sx) * D, M.f + (q[1] - sy) * D);
    };
    const XF = new Set(['translate', 'rotate', 'scale', 'transform', 'setTransform', 'resetTransform']);
    const PT = { moveTo: 0, lineTo: 0, quadraticCurveTo: 2, bezierCurveTo: 4, arcTo: 2, arc: 0, ellipse: 0, fillText: 1, strokeText: 1 };
    const RECT = new Set(['rect', 'roundRect', 'fillRect', 'strokeRect', 'clearRect']);
    const ctx = new Proxy({}, {
      get(_, k) {
        const v = real[k];
        if (typeof v !== 'function') return v;
        if (k === 'save' || k === 'restore') return () => { sh[k](); real[k](); };
        if (XF.has(k)) return (...a) => { sh[k](...a); };
        if (k === 'getTransform') return () => sh.getTransform();
        if (k in PT) return (...a) => { const i = PT[k]; place(a[i], a[i + 1]); return v.apply(real, a); };
        if (RECT.has(k)) return (...a) => { place(a[0] + (a[2] || 0) / 2, a[1] + (a[3] || 0) / 2); return v.apply(real, a); };
        if (k === 'drawImage') return (...a) => {
          const n = a.length, im = a[0];
          if (n === 3) place(a[1] + (im.width || 0) / 2, a[2] + (im.height || 0) / 2);
          else if (n === 5) place(a[1] + a[3] / 2, a[2] + a[4] / 2);
          else place(a[5] + a[7] / 2, a[6] + a[8] / 2);
          return v.apply(real, a);
        };
        return v.bind(real);
      },
      set(_, k, val) { real[k] = val; return true; },
    });
    return {
      ctx, st,
      // c: gerçek 2D bağlam (oyunun dönüşümüyle: dünya − oyun kamerası)
      begin(c) { real = c; sh.setTransform(c.getTransform()); st.base = null; st.h = 0; st.snap = false; },
      end() { if (real) real.setTransform(sh.getTransform()); real = null; st.base = null; st.h = 0; st.snap = false; },
    };
  })();

  const ORIG = {};
  function hook(on) {
    if (!on) { for (const k in ORIG) Spr[k] = ORIG[k]; return; }
    for (const k of ['human', 'horse', 'animal', 'motor', 'shadow', 'carried']) ORIG[k] = Spr[k];
    Spr.human = (ctx, x, y, ang, look, st) => { S.cap.push({ k: 'h', M: ctx.getTransform(), x, y, ang, look, st: Object.assign({}, st), e: S.curEnt }); };
    // omuzdaki, eyerdeki yük: 2D çizimi yerine 3B model (taşıyanın kemiğine bağlı, actors())
    Spr.carried = (ctx, it) => { S.cap.push({ k: 'load', M: null, it, by: S.curEnt }); };
    Spr.horse = (ctx, x, y, ang, look, st) => { S.cap.push({ k: 'horse', M: ctx.getTransform(), x, y, ang, look, st: Object.assign({}, st), e: S.curEnt }); };
    Spr.animal = (ctx, a) => { S.cap.push({ k: 'animal', M: ctx.getTransform(), x: a.x, y: a.y, ang: a.ang, a, e: S.curEnt }); };
    Spr.motor = () => {};
    Spr.shadow = () => {};
  }
  function capture(g, vis, x0, y0) {
    const P = g.player, ctx = rec.ctx;
    rec.begin(x0, y0);
    S.cap.length = 0;
    hook(true);
    g._capture3D = true;
    try {
      for (const e of vis) {
        if (e === P && P.riding) continue;
        S.curEnt = e;
        rec.mark(e);
        const mark = rec.log.length;
        S.capMark = S.cap.length;
        try {
          if (e.rider === P) { e.draw(ctx); if (e.kind === 'horse' || P.mountAnim) { S.curEnt = P; P.draw(ctx); } }
          else if (e.child) { const kk = e.kk || 0.7; ctx.save(); ctx.translate(e.x, e.y); ctx.scale(kk, kk); ctx.translate(-e.x, -e.y); e.draw(ctx); ctx.restore(); }
          else e.draw(ctx);
        } catch (err) { fault('varlık ' + e.kind, err); }
        // araba: gövdesi 3B çizilir, 2D gövde çizimi atılır (atlar ve sürücü yakalandı); yük arabasındaki sandıklar kasada
        if (e.kind === 'wagon' && !e.motor && e.bx !== undefined) {
          rec.log.length = mark;
          // 2D çizimin kasadaki yükleri (Spr.carried) atılır: kasada 3B yerleriyle (yuvasıyla) aşağıda eklenir
          for (let i = S.cap.length - 1; i >= 0 && i >= S.capMark; i--) if (S.cap[i].k === 'load' && S.cap[i].by === e) S.cap.splice(i, 1);
          S.cap.push({ k: 'wagon', e, M: null, x: e.bx, y: e.by, ang: e.bang, col: e.body, stage: e.stage, cab: e.cab });
          if (e.loaded) {
            const L = wagonItems(e), at = e.stage ? stageSpots(L) : bedSpots(L);
            L.forEach((it, k) => S.cap.push({ k: 'load', M: null, it, by: e, at: at[k] }));
          }
        }
        // devrilmiş yük arabası (js/roadevents.js): gövde 3B model, koşumlu atları yakalandı
        if (e.kind === 'prop' && e.type === 'wreck') { rec.log.length = mark; S.cap.push({ k: 'wreck', M: null, x: e.x, y: e.y, ang: e.ang, col: e.col, side: e.side || 1 }); }
        // yerdeki mal sandığı ve post: 3B model
        if (e.kind === 'crate' || e.kind === 'pelt') { rec.log.length = mark; S.cap.push({ k: 'load', M: null, it: e, by: null }); }
        // yere konmuş fener ve mezar (js/groundwork.js), yere düşen silah: 3B model
        if (e.kind === 'lamp' || e.kind === 'grave' || e.kind === 'gun') { rec.log.length = mark; S.cap.push({ k: e.kind, e, M: null, x: e.x, y: e.y, ang: e.ang }); }
        // hikâyenin küçük eşyaları (js/tale.js)
        if (e.kind === 'tale' || e.kind === 'encp') { rec.log.length = mark; S.cap.push({ k: 'tale', e, M: null, x: e.x, y: e.y, ang: e.ang }); }
        // oyuncunun kampı: taş halka, odunlar, alev, çadır ve oturak kütüğü 3B model (ışığı lightsOf'ta); çadırsız ya da sönük olabilir (js/camping.js)
        if (e.kind === 'camp') { rec.log.length = mark; S.cap.push({ k: 'campsite', M: null, x: e.x, y: e.y, tent: e.tent !== false, lit: e.lit !== false }); }
        // otomobil: gövdesi 3B; sürücü (2D'de tentenin altında gizli) ön koltukta oturur; oyuncu nişan alırken 2D çizim onu zaten verdi
        if (e.kind === 'wagon' && e.motor && e.bx !== undefined) {
          S.cap.push({ k: 'car', e, M: null, x: e.bx, y: e.by, ang: e.bang, col: e.body || '#16161a' });
          const st = e.seat, aimP = e.rider === P && (P.aiming || P.rsAim);
          const L = e.rider === P ? P.lookNow() : e.driver && e.driver.look;
          if (L && !aimP && !(e.rider === P && P.mountAnim)) S.cap.push({ k: 'h', M: null, x: st.x, y: st.y, ang: e.bang, look: L, st: { riding: true, car: true }, e });
        }
      }
      rec.mark(null);
    } finally { g._capture3D = false; hook(false); S.curEnt = null; }
  }

  /* ---------------- canlılar: yakalanan çizimlerden 3B aktörler ---------------- */
  const hatCol = (L) => (typeof hatColor === 'function' ? hatColor(L.hat, L.hatCol) : L.hatCol) || '#3a2a1e';
  function humanLook(L, st, age = 30) {
    const fem = L.sex === 'f', hs = L.hairStyle | 0;
    return {
      portrait: true, smallFace: !(L.faceRig) && S.D > 0 && S.D < 5, faceRig: L.faceRig || null,
      hatDrop: ['bowler', 'top', 'flat', 'cowboy', 'wide', 'straw', 'boss', 'fedora', 'sombrero', 'gambler', 'slouch', 'floral'].includes(L.hat) ? 0.57 : 0,
      eyes: L.eyes || '#3a2a1a', beardLen: Math.round((L.beardLen ?? 1) * 10) / 10, hairStyle: hs, age: Math.floor(age),
      skin: L.skin || '#e0b48c', hair: L.hairNow || L.hair || '#3a2618', hat: L.hat || 'none', hatCol: hatCol(L), coat: L.coat || '#5a4a3a', coatLen: L.coatLen || 0,
      outfit: L.outfit || 'jacket', shirt: L.shirt || '#d8cdb4', pants: L.pants || '#3a3024', beard: L.beard | 0, mask: L.mask || null, fem,
      longHair: L.kid ? (fem ? [0, 1, 4, 5, 7] : [1, 4, 7]).includes(hs) : fem ? [1, 4, 5].includes(hs) : [1, 4].includes(hs), bun: fem && (hs === 2 || hs === 6),
      sp: L.sp || 0, cp: L.cp || 0, pp: L.pp || 0, susp: L.susp || 0, vestC: L.vestC || 0, vestP: L.vestP || 0, tie: L.tie || 0, tieC: L.tieC || 0, tieP: L.tieP || 0, skirt: L.skirt || 0, apron: L.apron || 0, chaps: L.chaps || 0, glove: L.glove || 0, boot: L.boot || 0, badge: L.badge || 0, maskV: L.mask ? L.maskV || (L.mask === 'sack' ? 9 : 0) : 0,
      kid: L.kid || 0, wrap: L.wrap || 0, stripes: L.stripes ? 1 : 0, pick: st.hold === 'pick',
      gun: !!st.hasGun, backGun: !!st.backGun, rod: st.hold === 'rod', broom: st.hold === 'broom', paper: st.hold === 'paper', pail: st.hold === 'pail' ? (st.pail === 2 ? 2 : 1) : 0,
    };
  }
  // humanLook sabit alanlı bir kayıt verir. Görünüş değişmedikçe aynı
  // oyuncu veya kasabalı için her karede uzun bir JSON anahtarı üretme.
  const liveLooks = new WeakMap();
  function liveKey(actor, look) {
    const prev = actor && liveLooks.get(actor);
    if (prev) {
      let same = true;
      for (const field in look) {
        if (prev.look[field] !== look[field]) { same = false; break; }
      }
      if (same) return prev.key;
    }
    const key = 'live|' + JSON.stringify(look);
    if (actor) liveLooks.set(actor, { look, key });
    return key;
  }
  // canlı ağları görünüşe göre önbellekte; uzun süre görünmeyenler atılır (kasabadan gelip geçenler birikmesin)
  /* lazy: yeni ağ kurulacaksa ve bu karede kurulan ağlar 3 ms'yi doldurduysa null (canlı bu karede çizilmez, sonraki
     karelerde kurulur). Kasabaya girince her kasabalının görünüşü ayrı ağ olduğundan onlarca ağ aynı karede kuruluyordu
     (70 ms'lik takılma); şimdi birkaç kareye yayılır. Oyuncunun kendi ağı hiç bekletilmez */
  // yarım çözünürlükte (telefon) dünya birimi ekranda bir piksel: canlının ve taşıtın ağı da sadedir (adının sonunda ~; elde
  // taşınan alet ve silahınki değişmez, zaten hafiftir). Sinematik hep ayrıntılısını kurar
  const LIVING = /^(live|h|horse|an|bones|car|train|hat)\|/;
  const simple = () => !!G.settings.hyRes && !S.hi && !(D3.film && D3.film.on);
  /* make bir üreteç de döndürebilir (D3.humanSteps, horseSteps): lazy ise model parça parça kurulur, ekran kartına ayrı karede gider */
  const MJ = new Map(), lastMesh = new WeakMap();
  function meshFor(key, make, lazy) {
    if (lazy && D3.film && D3.film.on) lazy = false;   // filmde çekimin kişisi bir kare bile eksik kalmaz (ağları çekimden önce kurulur: js/film.js buildCast)
    const lod = simple() && LIVING.test(key) ? 2 : 0;
    if (lod) key += '~';
    let m = S.meshes.get(key);
    if (!m) {
      if (S.mfF !== S.frames) { S.mfF = S.frames; S.mfT = 0; S.mfC = BgWork.room(1.2, 3); }   // karenin ortak payından (js/pace.js)
      if (lazy && S.mfT > S.mfC) { BgWork.need = true; return null; }
      const t0 = performance.now(), spent = () => S.mfT + performance.now() - t0;
      D3.meshLod = lod;
      try {
        let q = MJ.get(key), src = q ? q.m || q.g : make();
        if (src && src.next) {
          if (!q && lazy) MJ.set(key, q = { g: src, m: null, f: 0 }); if (q) q.f = S.frames;
          for (;;) { const r = src.next(); if (r.done) { src = r.value; break; } if (lazy && spent() > S.mfC * 0.75) { BgWork.need = true; return null; } }
          if (q) { q.m = src; if (lazy && spent() > S.mfC * 0.4) { BgWork.need = true; return null; } }
        }
        MJ.delete(key); m = new GPUMesh(D3.renderer.gl, src, D3.renderer.gl.TRIANGLES, true, null, LIVING.test(key));
      } finally { D3.meshLod = 0; const q0 = S.mfT; S.mfT = spent(); BgWork.spend(S.mfT - q0); BgWork.mesh = S.mfT; }
      S.meshes.set(m.key = key, m);
    }
    m.used = S.frames;
    return m;
  }
  /* sinematik (js/film.js): oyuncunun ve atın ağı film başlamadan kurulur, sahnede belirince takılma olmaz */
  function warmActor(e) { S.hi = true; try { warmActor0(e); } finally { S.hi = false; } }
  function warmActor0(e) {
    if (e.kind === 'npc') { const L = humanLook(e.look, {}, e.age), mk = e.asP ? maskAsP(G.player, L) : L.mask ? { kind: L.mask } : null; if (mk) { L.cloth = true; if (mk.kind === 'sack') L.hood = true; } meshFor(liveKey(null, L), () => buildHuman(L, true)); if (e.mounted) warmHorse(e.mounted, true, false); }
    else if (e.kind === 'horse') warmHorse(e.look, !!e.saddle, false);
  }
  /* atın ağını belirleyen görünüş (js/horses.js) */
  const horseHL = (L, saddle, bags) => ({ col: L.col || '#7a5434', mane: L.mane || '#1a1410', blaze: !!L.blaze, saddle, bags, blanket: saddle ? L.blanket || L.rug || '#8a2a20' : 0, bp: saddle ? L.bp || 0 : 0, don: L.don ? 1 : 0, pts: L.pts || 0, pat: L.pat || 0, ps: L.ps || 0, pk: L.pk || 0, face: L.face || 0, sock: L.sock || 0, sockH: L.sockH || 0, feather: L.feather || 0, maneS: L.maneS || 0, gw: L.gw || 1, ear: L.ear || 1 });
  function warmHorse(L, saddle, bags) { const HL = horseHL(L, saddle, bags); meshFor('horse|' + JSON.stringify(HL), () => buildHorse(HL)); }
  function sweepMeshes() {
    if (S.frames % 600 !== 0) return;
    for (const [k, q] of MJ) if (S.frames - q.f > 900) MJ.delete(k);
    for (const [k, m] of S.meshes) if (S.frames - m.used > 1800) { m.dispose(); S.meshes.delete(k); S.skels.delete(k); }
  }
  /* ---------------- taşınan yükler ----------------
     Oyuncunun yükü gövde kemiğine bağlıdır (yürürken onunla sallanır): mal sandığı önde iki elde, ceset omza atılmış
     (kalçadan bükük, gövdesi arkada, bacakları önde sol kolun içinde), büyük leş iki omzun üstünde (ayakları önde,
     ellerde), küçük av sağ elde arka ayaklarından sarkar, post rulo hâlinde sırtta. Kaldırırken ve indirirken yük
     yerdeki yerinden omzuna yay çizer (kalkış oranı Juice.liftH), kollar yüke uzanır (D3.reach). Kasabalının elindeki
     sandık da böyle taşınır. Atın eyerindeki yükler sağrısında enine, yük arabasındaki sandıklar kasada, yerdeki sandık
     ve post yerde durur. */
  const NPC_CRATE = { it: { kind: 'crate', g: null }, h: 1, s: 0.85 };
  const SLUNG_F = 1.9, SLUNG_S = 0.9, HORSE_F = 1.0, LIFT_ARC = 2.5;
  const R_HANG = (() => { const m = M4.ident(); m[0] = 0; m[1] = -1; m[4] = -1; m[5] = 0; m[10] = -1; return m; })();   // x→-y, y→-x, z→-z
  const YOKE = M4.mul(M4.rotY(-Math.PI / 2), M4.rotX(Math.PI / 2));   // yan yatmış hayvan: boyu enine, sırtı arkaya
  const slungA = (x, y, z, yaw, f, s) => M4.mul(M4.translate(x, y, z), M4.mul(M4.rotY(yaw), M4.mul(M4.rotZ(-(Math.PI / 2 - f / 2)), M4.mul(M4.scale(s, s, s), M4.translate(0, -9.6, 0)))));
  function playerLoad(P) {
    if (P.lower) { const e = P.lower.e, h = Juice.liftH(P); return h > 0 ? { it: e, h, g: [e.x, e.y, e.ang || 0] } : null; }
    if (!P.carry) return null;
    if (P.lift) return { it: P.carry, h: Juice.liftH(P), g: [P.lift.x, P.lift.y, P.lift.a || 0] };
    return { it: P.carry, h: 1 };
  }
  function loadStyle(it) {
    if (it.kind === 'pelt') return 'back';
    if (it.kind === 'npc') return 'slung';
    if (it.kind === 'animal') { const d = it.def || {}; return (d.shape === 'small' || d.shape === 'bird') && d.len * 1.25 <= 8 ? 'hang' : 'yoke'; }
    return 'front';
  }
  // hayvan ölçüleri (js/fauna3d.js buildAnimal ile aynı): boy, en, gövde merkezinin yüksekliği, gövde yarıçapı, bacak
  const animalDims = D3.animalDims;
  /* Arabadaki yükler ve yerleri (P3.wagon yerel ölçüsü). bedSpots: açık kasa, dört sıra ve iki yan; iri hayvan iki yer
     kaplar, ortaya boyuna yatar. stageSpots: posta arabasının arka bagajında kat kat (küçükler yan yana, uzunlar enine),
     bagaj kabin boyuna ulaşınca tavanda sıra sıra */
  const wagonItems = (w) => (w.crates || []).map(g => ({ kind: 'crate', g })).concat(w.load);
  function bedSpots(L) {
    let k = 0;
    return L.map((it) => {
      const big = it.kind === 'animal' && G.heavyCarcass(it);
      if (big && k & 1) k++;
      const r = Math.min(3, k >> 1), at = { X: -8.85 + r * 5.9 + (big ? 1 : 0), Z: big ? 0 : k & 1 ? 2.35 : -2.35, y: 8 };
      k += big ? 2 : 1;
      return at;
    });
  }
  function stageSpots(L) {
    const B = P3.STAGE, X = (B.x0 + B.x1) / 2;
    let y = B.y, h = 0, half = false, rx = B.rx0, roof = false, rd = 0;
    return L.map((it) => {
      const D = it.kind === 'animal' ? animalDims(it.def || {}, it.type) : null;
      const small = it.kind === 'crate' || it.kind === 'pelt' || D && D.L * 0.55 < 5.4;
      const ih = it.kind === 'crate' ? P3.goodsH(it.g)[1] * 1.4 : it.kind === 'pelt' ? P3.peltR(it.big) * 1.5 : it.kind === 'npc' ? 2.9 : D.W * 0.55;
      const deep = it.kind === 'npc' ? 5 : it.kind === 'animal' ? Math.max(4, (D.yb + D.bodyR) * 0.4) : 5;
      if (small && half) { half = false; h = Math.max(h, ih); return { X: roof ? rx + rd / 2 : X, Z: 2.5, y: roof ? B.ry : y }; }
      // yeni kat (bagaj) ya da yeni sıra (tavan)
      if (!roof) { y += h; h = ih; if (y + ih > B.top && y > B.y) { roof = true; rd = deep; } }
      else { rx = Math.min(rx + rd, B.rx1 - 3); rd = deep; }
      half = small;
      return { X: roof ? rx + rd / 2 : X, Z: small ? -2.5 : 0, y: roof ? B.ry : y, q: small ? 0 : 1 };
    });
  }
  function animalMesh(a, lazy = false) {
    const d = a.def || ANIMALS[a.type] || ANIMALS.wolf, st = a.dead && a.rot ? G.rotStage(a) : 0;
    if (st >= 3) { const male = a.male !== false, k0 = 'bones|' + a.type + '|' + male + '|' + st + '|' + d.len + '|' + d.col + (a.skinned ? 's' : ''); let sk = S.skels.get(k0); if (!sk) S.skels.set(k0, sk = animalSkel(d, a.type)); return { mesh: meshFor(k0, () => D3.carcassBones(d, a.type, male, a.skinned ? 4 : st, sk), lazy), sk, d }; }
    const col = st ? D3.rotHide(a.skinned ? '#9a3a2a' : d.col, st) : a.skinned ? '#9a3a2a' : d.col;
    const male = (d.antler || a.type === 'pronghorn' || a.type === 'cow') ? a.male !== false : true;
    const key = 'an|' + a.type + '|' + col + '|' + d.col2 + '|' + d.len + '|' + d.wid + '|' + male + '|' + (a.legend || '');
    let sk = S.skels.get(key);
    if (!sk) { sk = animalSkel(d, a.type); S.skels.set(key, sk); }
    const mesh = meshFor(key, () => buildAnimal({ ...d, col }, a.type, male, a.legend, sk), lazy);
    return { mesh, sk, d };
  }
  // Elde sarkan küçük avın arka ayaklarını tutuş noktasına getir.
  function hangRig(d) {
    const sk = animalSkel(d), bird = sk.legs.length === 2;
    const { hip, foot } = sk.legs[bird ? 0 : 2], angle = Math.PI / 2;
    const pose = bird ? { 3: [0, 0, -angle], 4: [0, 0, -angle] } :
      { 3: [0, 0, angle], 4: [0, 0, angle], 5: [0, 0, -angle], 6: [0, 0, -angle] };
    return { pose, anchor: [(hip[0] - hip[1] + foot[1]) * sk.s, hip[1] * sk.s, 0] };
  }
  // yükün 3B modeli (iskeletliyse duruşuyla); f: omuzdaki cesedin bükülmesi
  function loadModel(it, style, f) {
    if (it.kind === 'crate') return { mesh: meshFor('goods|' + it.g, () => { const m = new Mesh(1500); P3.goods(m, it.g); return m; }) };
    if (it.kind === 'pelt') { const w = G.remWorn(it), col = w ? D3.rotHide(it.col, w) : it.col; return { mesh: meshFor('pelt|' + col + '|' + (it.big ? 1 : 0), () => { const m = new Mesh(800); P3.peltRoll(m, col, it.big); return m; }) }; }
    if (it.kind === 'npc') { const L = humanLook(it.look || {}, {}), rs = it.dead && it.rot ? Math.min(2, G.rotStage(it)) : 0; if (rs) L.rot = rs; return { mesh: meshFor('h|' + JSON.stringify(L), () => buildHuman(L)), sk: HUMAN_SK, pose: style === 'lie' ? POSE.lie() : POSE.slung(f) }; }
    const am = animalMesh(it);
    return { mesh: am.mesh, sk: am.sk, pose: style === 'hang' ? hangRig(am.d).pose : {} };
  }
  function emitLoad(K, md, M, it, by, L) {
    const B = K.bones();
    let limp = null;
    if (L) limp = Phys.limp(it, B, Object.assign(L, { OX: K.sc.OX, OZ: K.sc.OZ, by, live: !it.dead && it.state === 'tied', tied: !it.dead && it.state === 'tied' }));
    if (limp) { /* kemikleri fizik yazdı */ } else if (md.sk) skelPose(md.sk, md.pose, M, B); else B.set(M, 0);
    K.next(); K.out.push({ mesh: md.mesh, bones: B, blink: it.kind === 'npc' ? +!!it.dead : undefined });
    // çizilen yükler (dünya pikseli ve yükseklik; sınama ve hata ayıklama için)
    S.loads.push({ it, by, x: M[12] + K.sc.OX, y: M[14] + K.sc.OZ, h: M[13], limp });
  }
  /* zeminin eğimine yatıran dönüş (dünya eksenlerinde): yerdeki leş, sandık, post, silah */
  function groundTilt(x, y, k = 1) {
    const gx = clamp(G.world.gradeAt(x, y, 0), -0.8, 0.8), gz = clamp(G.world.gradeAt(x, y, Math.PI / 2), -0.8, 0.8);
    return Math.abs(gx) + Math.abs(gz) < 0.01 ? M4.ident() : M4.mul(M4.rotZ(Math.atan(gx) * k), M4.rotX(-Math.atan(gz) * k));
  }
  /* oturan gövdeyi bineğin çerçevesinde (fx öne, fz sağa) kadar eğer; gövde yana dönükse eğim dönüş çerçevesine çevrilir */
  function tiltTorso(pose, fx, fz) {
    const a = pose[2][1], c = Math.cos(a), s = Math.sin(a), u = fx * c - fz * s, w = fx * s + fz * c;
    pose[2][2] -= u; pose[2][0] += w;
    const h = pose[3] || (pose[3] = [0, 0, 0]); h[2] += u * 0.62; h[0] -= w * 0.35;   // baş ileri bakar
  }
  /* yokuşta binici: pitch bineğin burnunun kalkıklığı, roll sağa yükselen yamaçta yatışı, jerk ileri savrulma (radyan) */
  function rideBalance(pose, pitch, roll, jerk = 0) {
    tiltTorso(pose, clamp(pitch * (pitch > 0 ? 1.3 : 1.75), -0.85, 0.85) + jerk, roll * 0.95);
    // bacaklar: çıkarken baldır geriye, inerken öne (üzengi çekülde kalır); çıkarken eyerden hafif kalkar
    for (const i of [8, 10]) { pose[i][2] -= pitch * 0.22; pose[i + 1][2] -= pitch * 0.5; }
    if (pose.t && pose.t[1]) { pose.t[1][0] += clamp(pitch, -0.4, 0.5) * 1.5; pose.t[1][1] += Math.max(0, pitch) * 0.9; }
  }
  D3.balance = { groundTilt, tiltTorso, rideBalance };
  /* Taşınan bedenin fiziği (js/physics3d.js Phys.limp) için: dünya konumundaki çerçeve ve taşıyanın gövdesini kaplayan
     kapsüller. caps: kemik çerçevesinde [ax, ay, az, bx, by, bz, yarıçap] */
  const dirOf = (M, v) => [0, 1, 2].map(k => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2]);
  const inWorld = (K, M) => { const o = Float64Array.from(M); o[12] += K.sc.OX; o[14] += K.sc.OZ; return o; };
  function capsules(K, list) {
    const out = [];
    for (const [M, caps] of list) for (const c of caps) {
      const a = M4.xform(M, [c[0], c[1], c[2]]), b = M4.xform(M, [c[3], c[4], c[5]]);
      out.push(a[0] + K.sc.OX, a[1], a[2] + K.sc.OZ, b[0] + K.sc.OX, b[1], b[2] + K.sc.OZ, c[6]);
    }
    return out;
  }
  const CAP_TORSO = [[-0.1, 11, -1.5, -0.1, 15.6, -1.7, 2.1], [-0.1, 11, 1.5, -0.1, 15.6, 1.7, 2.1], [-0.1, 16.3, -2.6, -0.1, 16.3, 2.6, 1.9], [0.3, 20.6, 0, 0.3, 22.2, 0, 2.3]];
  const CAP_LEGL = [[0, 9, -1.75, 0.25, 5.2, -1.8, 1.5]], CAP_LEGR = [[0, 9, 1.75, 0.25, 5.2, 1.8, 1.5]], CAP_SHINL = [[0.25, 5.2, -1.8, 0.05, 1.4, -1.85, 1.2]], CAP_SHINR = [[0.25, 5.2, 1.8, 0.05, 1.4, 1.85, 1.2]];
  const CAP_HORSE = [[-8.4, 21.4, 0, 6, 21, 0, 5.5], [-8, 20.6, -2.1, -8, 20.6, 2.1, 4.4], [-7.8, 18.6, -2.7, -8.3, 11, -2.7, 2], [-7.8, 18.6, 2.7, -8.3, 11, 2.7, 2]];
  const CAP_RIDER = [[-0.6, 28, 0, -0.6, 38, 0, 2.7]];
  const carrierCaps = (K, B) => capsules(K, [[B.subarray(32, 48), CAP_TORSO], [B.subarray(128, 144), CAP_LEGL], [B.subarray(160, 176), CAP_LEGR], [B.subarray(144, 160), CAP_SHINL], [B.subarray(176, 192), CAP_SHINR]]);
  // hazır duruşun kemikleri (dünyada): fizik bu duruştan başlar
  const poseBones = new Float32Array(16 * 24);
  const startPose = (K, md, M) => () => { skelPose(md.sk, md.pose, M, poseBones); for (let i = 0; i < md.sk.n; i++) { poseBones[i * 16 + 12] += K.sc.OX; poseBones[i * 16 + 14] += K.sc.OZ; } return poseBones; };
  const limpSk = (it) => it.kind === 'npc' ? null : it.kind === 'animal' && (it.def || {}).shape !== 'horse' ? animalMesh(it).sk : undefined;   // undefined: fizikle taşınmaz
  // insan taşıyanın gövde çerçevesinde (dinlenme duruşu) yükün dönüşümü A, merkezi c ve ellerin hedefleri [sol, sağ]
  function carryRig(it, style, s) {
    if (style === 'front') {
      const look = P3.goodsLook(it.g), [hx, hy, hz] = P3.goodsH(it.g).map(v => v * s), c = [2.55 + hx, 13.7, 0];
      const hz2 = look === 'ties' ? 4.3 : Math.min(hz + 0.7, 5.8), hy2 = look === 'ties' ? c[1] - hy - 0.2 : c[1] - 0.3;
      return { A: M4.mul(M4.translate(c[0], c[1], c[2]), M4.scale(s, s, s)), c, hands: [[c[0] - 0.4, hy2, -hz2], [c[0] - 0.4, hy2, hz2]] };
    }
    if (style === 'back') { const c = [-2.1 - P3.peltR(it.big), 18.0, 0]; return { A: M4.translate(c[0], c[1], c[2]), c, hands: null }; }
    if (style === 'slung') {
      const c = [-0.6, 18.3 + 2.3 * s, -5.0], th = (Math.PI - SLUNG_F) / 2;
      return { A: slungA(c[0], c[1], c[2], Math.PI, SLUNG_F, s), c, hands: [[c[0] + 4.5 * s * Math.sin(th) + 1.0, c[1] - 4.5 * s * Math.cos(th), -4.6], null] };
    }
    const d = it.def || {}, D = animalDims(d, it.type);
    if (style === 'hang') {
      const c = [1.3, 9.4, 5.1], an = hangRig(d).anchor;
      return { A: M4.mul(M4.translate(c[0], c[1], c[2]), M4.mul(R_HANG, M4.translate(-an[0], -an[1], -an[2]))), c, hands: [null, c] };
    }
    const c = [-2.4 - D.bodyR * 0.9, 18.3 + D.W * 0.5, 0];
    const A = M4.mul(M4.translate(c[0], c[1], c[2]), M4.mul(YOKE, M4.translate(0, -D.yb, 0)));
    if (d.shape === 'snake') return { A, c, hands: null };
    const hx = Math.min(6.2, c[0] + D.yb - 0.4 - D.legH * 0.25), hz = Math.min(6, D.L * 0.3);
    return { A, c, hands: [[hx, c[1], -hz], [hx, c[1], hz]] };
  }
  // taşıyanın kollarını yüke uzatır, yükü çizer. B: taşıyanın kemikleri (gövde: 2), ang: taşıyanın yönü
  function carryOn(K, ld, pose, root, B, ang) {
    const it = ld.it, style = loadStyle(it), h = ld.h, s = ld.s || (style === 'slung' ? SLUNG_S : 1);
    const rig = carryRig(it, style, s);
    let W2 = B.subarray(32, 48), M, f = SLUNG_F;
    if (h >= 1) {
      if (rig.hands) {
        const key = style + '|' + (it.g || (it.def ? it.def.len + 'x' + it.def.wid : '')) + '|' + s;
        rig.hands.forEach((T, i) => T && reach(pose, i ? 1 : -1, T, key));
        skelPose(LIVE_SK, pose, root, B); W2 = B.subarray(32, 48);
      }
      M = M4.mul(W2, rig.A);
    } else {
      // kaldırma ya da indirme: yük yerdeki yerinden taşıdığı yere yay çizer, dönüşü yerdekinden taşınana kayar
      const g = ld.g, OX = K.sc.OX, OZ = K.sc.OZ, arc = Math.sin(h * Math.PI) * LIFT_ARC, gy = fz(g[0], g[1]);   // yükün yattığı yerin yüksekliği (tepe, yamaç, üst kat)
      const att = M4.mul(W2, M4.translate(rig.c[0], rig.c[1], rig.c[2])), Pa = [att[12], att[13], att[14]];
      const at = (Pg) => { const q = mix3(Pg, Pa, h); q[1] += arc; return q; };
      let ctr;
      if (style === 'slung') {
        f = SLUNG_F * h;
        ctr = at([g[0] - OX, gy + 2.4 * s, g[1] - OZ]);
        M = slungA(ctr[0], ctr[1], ctr[2], -(ang + Math.PI), f, s);
      } else if (style === 'front') {
        const k = lerp(1.2, s, h), yaw = g[2] + angDiff(g[2], ang) * h;
        ctr = at([g[0] - OX, gy + P3.goodsH(it.g)[1] * 1.2, g[1] - OZ]);
        M = M4.mul(M4.translate(ctr[0], ctr[1], ctr[2]), M4.mul(M4.rotY(-yaw), M4.scale(k, k, k)));
      } else if (style === 'back') {
        const y0 = g[2] - Math.PI / 2, yaw = y0 + angDiff(y0, ang) * h;
        ctr = at([g[0] - OX, gy + P3.peltR(it.big), g[1] - OZ]);
        M = M4.mul(M4.translate(ctr[0], ctr[1], ctr[2]), M4.rotY(-yaw));
      } else {
        // leş: yerde yan yatar (dünyadaki ölü hayvanla aynı yerde), omza enine kalkar
        const D = animalDims(it.def || {}, it.type), ga = g[2], ya = ang + Math.PI / 2, yaw = ga + angDiff(ga, ya) * h;
        ctr = at([g[0] - OX - Math.sin(ga) * D.yb, gy + ((it.def && it.def.wid) || 3) * 0.45, g[1] - OZ + Math.cos(ga) * D.yb]);
        M = M4.mul(M4.translate(ctr[0], ctr[1], ctr[2]), M4.mul(M4.rotY(-yaw), M4.mul(M4.rotX(Math.PI / 2), M4.translate(0, -D.yb, 0))));
      }
      // iki el yüke uzanır
      const q = M4.xform(M4.invert(W2), ctr), hw = style === 'front' ? Math.min(P3.goodsH(it.g)[2] * lerp(1.2, s, h) + 0.7, 5.8) : 3;
      reach(pose, -1, [q[0], q[1], q[2] - hw]); reach(pose, 1, [q[0], q[1], q[2] + hw]);
      skelPose(LIVE_SK, pose, root, B);
    }
    const md = loadModel(it, h < 1 && style === 'hang' ? 'yoke' : style, f), sk = limpSk(it);
    let L = null;
    if (sk !== undefined) {
      // kolların tuttuğu yer: cesedin dizleri sol kolun içinde, leşin ayakları iki elde, küçük av sağ avuçta
      const at = (q) => { const w = M4.xform(W2, q); return [w[0] + K.sc.OX, w[1], w[2] + K.sc.OZ]; }, grip = ActorMotion.ease((h - 0.55) / 0.45), hold = [];
      L = { sk, s, M: inWorld(K, M), C: h >= 1 ? carrierCaps(K, B) : capsules(K, [[W2, CAP_TORSO.slice(0, 2)]]), hold, floor: h < 1, h: h < 1 ? h : undefined, gx: ld.g ? ld.g[0] : 0, gz: ld.g ? ld.g[1] : 0, pose: sk ? null : startPose(K, md, M) };
      if (style === 'slung' && grip) L.side = [...dirOf(W2, [-1, 0, 0]), grip];
      if (style === 'slung' && grip) for (const [i, z] of [[11, -1.2], [12, 1.2]]) hold.push([i, i, 0, ...at([rig.hands[0][0] + 0.3, rig.hands[0][1] - 0.4, rig.hands[0][2] + z]), 0.4 * grip]);
      if (style === 'yoke' && rig.hands && grip && sk.legs.length === 4) for (let j = 0; j < 4; j++) { const H = rig.hands[j < 2 ? 1 : 0], n = 6 + j * 3; hold.push([n + 1, n + 2, 0.62, ...at([H[0], H[1] + (j % 2 ? 0.55 : -0.55), H[2]]), 0.55 * grip]); }
      if (style === 'hang') { const c = at(rig.c), z = [M4.xform(W2, [0, 0, 1]), M4.xform(W2, [0, 0, 0])]; L.at = [...c, z[0][0] - z[1][0], z[0][1] - z[1][1], z[0][2] - z[1][2], h >= 1 ? 1 : h]; }
      if (sk && h < 1) L.calm = 0.35 * (1 - h) ** 2;   // hayvan yerde hazır duruşuyla yatar: ona yumuşakça döner
    }
    emitLoad(K, md, M, it, G.player, L);
  }
  // atın eyerindeki yük (atın gövde kemiği çerçevesinde): sağrısında enine; xh: eyerin gerisinde sıra, yt: sırt yüksekliği
  function horseLoadA(it, xh, yt) {
    if (it.kind === 'crate') { const s = 0.8, hy = P3.goodsH(it.g)[1]; return M4.mul(M4.translate(xh, yt + hy * s, 0), M4.scale(s, s, s)); }
    if (it.kind === 'pelt') return M4.translate(xh, yt + P3.peltR(it.big) * 0.9, 0);
    if (it.kind === 'npc') return slungA(xh, yt + 2.3 * 0.85, 0, -Math.PI / 2, HORSE_F, 0.85);
    const D = animalDims(it.def || {}, it.type);
    return M4.mul(M4.translate(xh, yt + D.W * 0.5, 0), M4.mul(YOKE, M4.translate(0, -D.yb, 0)));
  }
  /* ana menüdeki atın yükü (js/menu-life.js): L kayıt özetindeki yükler (G.saveFace), hs atın ölçeği. İnsan ve av oyundaki bez
     bebektir (Phys.loose): sağrıda enine atılı (kişinin başı ve kolları bizden yana). Küçük av yandan ayaklarıyla asılı bir sarkaçtır. Sandık ve post bağının içinde yaylanır.
     step(HB, dt, wind): HB atın gövde kemiği; dt < 0: yerine konur ve durulur; wind: esinti.
     tie: yükü saran ip [x, alt, üst, yarı boy, yükün kendi kemiğinde mi] (atın ölçüsünde) */
  function saddleLoads(L, hs = 1) {
    return L.slice(0, 4).map((d, k) => {
      const it = d.k === 'crate' ? { kind: 'crate', g: d.g } : d.k === 'pelt' ? new Pelt(0, 0, d.id, d.q || 1) : d.k === 'animal' ? { kind: 'animal', type: d.type, def: ANIMALS[d.type], male: d.male, look: d.look, dead: true } : { kind: 'npc', look: d.look || {}, dead: true };
      if (it.kind === 'animal' && (!it.def || it.def.shape === 'horse') || it.kind === 'crate' && !GOODS[it.g]) return null;
      // ağlar ekran kartına değil belleğe kurulur: menünün çizicisi ayrıdır
      const xh = -6.5 - k * 2.8, yt = 27.1 - Math.max(0, -xh - 7.4) ** 2 * 0.1, bones = new Float32Array(24 * 16), beast = it.kind === 'animal';
      if (it.kind === 'npc' || beast) {
        const sk = beast ? animalSkel(it.def, it.type) : null, s = sk ? hs : 0.85 * hs, xb = -6.2 - k * 2.5, yb = yt + k * 1.7, D = beast && animalDims(it.def, it.type), sd = k % 2 ? 1 : -1, hang = beast && loadStyle(it) === 'hang', side = k % 2 ? 1 : -1, xs = -4.6 - (k >> 1) * 3.4;
        const mesh = beast ? buildAnimal({ ...it.def }, it.type, it.male !== false, d.legend || null, sk) : buildHuman(humanLook(it.look, {}));
        const A = !beast ? slungA(xb, yb + 1.95, 0, Math.PI / 2, HORSE_F, 0.85) : M4.mul(M4.translate(xb, yb + D.bodyR * 0.82, 0), M4.mul(M4.rotY(sd * Math.PI / 2), M4.translate(0, -D.yb, 0)));
        // küçük av: ayaklarından asılı sarkaç (a: öne arkaya, b: attan dışarı, c: kendi ekseninde); başı ve ön ayakları geriden gelir
        if (hang) {
          const pose0 = hangRig(it.def).pose, Q = { a: [0, 0], b: [0.05, 0], c: [0, 0], n: [0, 0] }, len = 6.2; let p0 = null, v0 = null;
          return { mesh, bones, tie: [xs, 27, side * 5.9, 0, false], step(HB, dt, wind = 0) {
            const c = M4.xform(HB, [xs, 25.2, side * 5.9]), ax = (v, k) => (v[0] * HB[k] + v[1] * HB[k + 1] + v[2] * HB[k + 2]) / hs; if (dt < 0) { p0 = v0 = null; Q.a[0] = Q.c[0] = Q.n[0] = 0; Q.b[0] = 0.05; for (const q in Q) Q[q][1] = 0; }
            if (dt > 0) {
              const v = p0 ? c.map((q, i) => (q - p0[i]) / dt) : [0, 0, 0], ac = v0 ? v.map((q, i) => clamp((q - v0[i]) / dt, -260, 260)) : [0, 0, 0]; v0 = v; ac[0] -= wind;
              const fa = -ax(ac, 0) / len, fb = -ax(ac, 8) * side / len, n = Math.ceil(dt * 150), h = dt / n;
              for (let i = 0; i < n; i++) { for (const [q, w, z, f] of [[Q.a, 25, 0.8, fa], [Q.b, 25, 1.1, fb], [Q.c, 7, 0.7, fa * 0.8], [Q.n, 46, 1.6, -Q.a[1] * 5]]) { q[1] += (f - w * q[0] - z * q[1]) * h; q[0] += q[1] * h; } if (Q.b[0] < 0.03) { Q.b[0] = 0.03; Q.b[1] = Math.abs(Q.b[1]) * 0.3; } }
              Q.a[0] = clamp(Q.a[0], -0.8, 0.8); Q.b[0] = Math.min(Q.b[0], 0.9); Q.n[0] = clamp(Q.n[0], -0.5, 0.5);
            }
            if (dt) p0 = c; const pose = Object.assign({}, pose0), nk = Q.n[0]; pose[2] = [Q.b[0] * 0.4, 0, -0.5 * nk]; for (const i of sk.legs.length === 4 ? [3, 4] : []) { const q = pose0[i] || [0, 0, 0]; pose[i] = [q[0], q[1], q[2] - 0.6 * nk - 0.4 * Q.a[0]]; }
            skelPose(sk, pose, M4.mul(HB, M4.mul(M4.translate(xs, 25.2, side * 5.9), M4.mul(M4.rotZ(Q.a[0]), M4.mul(M4.rotX(-side * Q.b[0]), M4.mul(M4.rotY(Q.c[0]), M4.mul(R_HANG, M4.translate(sk.legs[sk.legs.length - 1].foot[0] * -sk.s, 0, 0))))))), bones);
          } };
        }
        const body = Phys.loose(sk, s), caps = (HB) => { const o = []; for (const c of CAP_HORSE) o.push(...M4.xform(HB, [c[0], c[1], c[2]]), ...M4.xform(HB, [c[3], c[4], c[5]]), c[6] * hs); return o; };
        return { mesh, bones, body, tie: [xb, D ? yb - D.bodyR * 0.2 : yb, yb + (D ? D.bodyR * 1.86 : 4.0), D ? D.bodyR * 1.04 : 2.3, false], step(HB, dt, wind = 0) {
          const M = Float64Array.from(M4.mul(HB, A)), o = { M, C: caps(HB), sk, wig: 1.3, side: sk ? null : dirOf(HB, [0, 0, -1 / hs]) };
          if (dt < 0) {
            let B = null; if (!sk) { B = new Float32Array(16 * 24); skelPose(HUMAN_SK, POSE.slung(HORSE_F), M, B); } body.M = body.C = null; body.place(M, B);
            for (let i = 0; i < 110; i++) { body.calmT = -9; body.step(1 / 60, o); for (let j = 0; j < body.v.length; j++) body.v[j] *= 0.94; } body.v.fill(0); body.calmT = 0;
          } else { if (wind && dt > 0) { const P = body.spec.pins; for (let i = 0; i < body.spec.n; i++) if (!P.includes(i)) body.v[i * 3] += wind * dt; } if (dt > 0) body.step(dt, o); else if (!body.M) body.M = M; }
          body.write(bones, 0, 0, false);
        } };
      }
      // sandık, post, at gibi katı yük: taşıyanın ivmesiyle yatar, yaylanıp yerine döner (a: öne arkaya, b: yana, y: sekme)
      const mesh = new Mesh(1500), A = horseLoadA(it, xh, yt), crate = it.kind === 'crate', hy = crate ? P3.goodsH(it.g)[1] * 1.6 : P3.peltR(it.big) * 1.9, hx = crate ? P3.goodsH(it.g)[0] * 0.8 : P3.peltR(it.big), Q = { y: [0, 0], a: [0, 0], b: [0, 0] }; let p0 = null, v0 = null;
      if (crate) P3.goods(mesh, it.g); else P3.peltRoll(mesh, it.col, it.big);
      return { mesh, bones, tie: [xh, yt, yt + hy + 0.08, hx + 0.08, true], step(HB, dt) {
        const c = M4.xform(HB, [xh, yt + hy * 0.5, 0]); if (dt < 0) { p0 = v0 = null; for (const q in Q) Q[q][0] = Q[q][1] = 0; }
        if (dt > 0) {
          const v = p0 ? c.map((q, i) => (q - p0[i]) / dt) : [0, 0, 0], ac = v0 ? v.map((q, i) => clamp((q - v0[i]) / dt, -240, 240)) : [0, 0, 0], ax = (ac[0] * HB[0] + ac[1] * HB[1] + ac[2] * HB[2]) / hs, az = (ac[0] * HB[8] + ac[1] * HB[9] + ac[2] * HB[10]) / hs; v0 = v;
          const n = Math.ceil(dt * 150), h = dt / n; for (let i = 0; i < n; i++) for (const [q, w, z, f] of [[Q.a, 15, 0.13, ax * 0.16], [Q.b, 13, 0.13, -az * 0.16], [Q.y, 24, 0.2, -ac[1] * 0.7]]) { q[1] += (f - w * w * q[0] - 2 * z * w * q[1]) * h; q[0] += q[1] * h; }
          Q.y[0] = clamp(Q.y[0], -0.35, 0.6); Q.a[0] = clamp(Q.a[0], -0.16, 0.16); Q.b[0] = clamp(Q.b[0], -0.2, 0.2);
        }
        if (dt) p0 = c; const sq = clamp(Q.y[0] * 0.16, -0.05, 0.05), M = M4.mul(HB, M4.mul(M4.translate(xh, yt + Math.max(0, Q.y[0]), 0), M4.mul(M4.rotZ(Q.a[0]), M4.mul(M4.rotX(Q.b[0]), M4.mul(M4.scale(1 - sq, 1 + sq * 1.6, 1 - sq), M4.mul(M4.translate(-xh, -yt, 0), A)))))); for (let i = 0; i < 24; i++) bones.set(M, i * 16);
      } };
    }).filter(Boolean);
  }
  // eyerdeki, yük arabasındaki ve yerdeki yükler (atların kemikleri actors() içinde bulundu)
  function otherLoads(K, P) {
    const sc = K.sc;
    for (const c of S.cap) {
      if (c.k !== 'load' || c.by === P) continue;
      const it = c.it, by = c.by;
      let M, style = loadStyle(it), f = SLUNG_F;
      if (!by) {
        const X = it.x - sc.OX, Z = it.y - sc.OZ;
        // yamaçta zeminin eğimine oturur
        const base = M4.mul(M4.translate(X, fz(it.x, it.y), Z), groundTilt(it.x, it.y));
        if (it.kind === 'crate') M = M4.mul(base, M4.mul(M4.translate(0, P3.goodsH(it.g)[1] * 1.2, 0), M4.mul(M4.rotY(-(it.ang || 0)), M4.scale(1.2, 1.2, 1.2))));
        else M = M4.mul(base, M4.mul(M4.translate(0, P3.peltR(it.big), 0), M4.rotY(Math.PI / 2 - (it.ang || 0))));
      } else if (by.kind === 'wagon') {
        // kasada (bedSpots) ya da posta arabasının arka bagajında (stageSpots): sandık dik, post rulo, leş yan yatmış,
        // ceset sırtüstü. q: enine (arka bagajda ve tavanda) yatırılan
        const { X, Z, y: bed, q } = c.at;
        let A;
        if (it.kind === 'crate') { const s = 0.7; A = M4.mul(M4.translate(X, bed + P3.goodsH(it.g)[1] * s, Z), M4.mul(M4.rotY(Math.PI / 2), M4.scale(s, s, s))); }
        else if (it.kind === 'pelt') { const s = 0.75; A = M4.mul(M4.translate(X, bed + P3.peltR(it.big) * s, Z), M4.mul(M4.rotY(Math.PI / 2), M4.scale(s, s, s))); }
        else if (it.kind === 'npc') { const s = 0.55; A = M4.mul(M4.translate(X + 12 * s, bed + 2.65 * s, Z), M4.mul(M4.rotZ(Math.PI / 2), M4.scale(s, s, s))); style = 'lie'; }
        else { const s = 0.55, D = animalDims(it.def || {}, it.type); A = M4.mul(M4.translate(X, bed + D.W * 0.5 * s, Z), M4.mul(M4.scale(s, s, s), M4.mul(M4.rotX(Math.PI / 2), M4.translate(0, -D.yb, 0)))); style = 'yoke'; }
        if (q) A = M4.mul(M4.translate(X, 0, Z), M4.mul(M4.rotY(Math.PI / 2), M4.mul(M4.translate(-X, 0, -Z), A)));
        M = M4.mul(wagonFrame(K, by), M4.mul(M4.scale(WAGON_K, WAGON_K, WAGON_K), A));
      } else {
        const HB = K.hb.get(by);
        if (!HB) continue;
        const k = Math.max(0, by.load ? by.load.indexOf(it) : 0), xh = -6.5 - k * 2.8, yt = 27.1 - Math.max(0, -xh - 7.4) ** 2 * 0.1;
        const sk = Phys.on ? limpSk(it) : undefined;
        if (sk !== undefined) {   // bedenler bez bebek: kişi ve büyük av sağrıya enine atılı, küçük av yandan ayaklarıyla asılı
          // birden çok yük: her biri biraz geride ve öncekinin üstünde
          const xb = -6.2 - k * 2.5, yb = yt + k * 1.7;
          let A = horseLoadA(it, xb, yb), at;
          if (sk) {
            const D = animalDims(it.def || {}, it.type), sd = k % 2 ? 1 : -1;
            if (style === 'hang') {
              const xs = -4.6 - (k >> 1) * 3.4, ys = 25.2;   // eyerin arkasında, iki yanda
              A = M4.mul(M4.translate(xs, ys, sd * 5.9), M4.mul(R_HANG, M4.translate(sk.legs[sk.legs.length - 1].foot[0] * -sk.s, 0, 0)));
              const c = M4.xform(HB, [xs, ys, sd * 5.9]), o = M4.xform(HB, [0, 0, 0]), z = M4.xform(HB, [1, 0, 0]);
              at = [c[0] + sc.OX, c[1], c[2] + sc.OZ, z[0] - o[0], z[1] - o[1], z[2] - o[2], 1];
            } else A = M4.mul(M4.translate(xb, yb + D.bodyR * 0.82, 0), M4.mul(M4.rotY(sd * Math.PI / 2), M4.translate(0, -D.yb, 0)));
          }
          M = M4.mul(HB, A);
          const md = loadModel(it, sk ? 'yoke' : style, HORSE_F), caps = CAP_HORSE.concat(by.rider ? CAP_RIDER : []);
          emitLoad(K, md, M, it, by, { sk, s: sk ? 1 : 0.85, M: inWorld(K, M), C: capsules(K, [[HB, caps]]), at, side: sk ? null : dirOf(HB, [0, 0, 1]), pose: sk ? null : startPose(K, md, M) });
          continue;
        }
        M = M4.mul(HB, horseLoadA(it, xh, yt));
        if (style === 'hang') style = 'yoke';
        f = HORSE_F;
      }
      emitLoad(K, loadModel(it, style, f), M, it, by);
    }
  }
  /* Kement: oyuncunun sağ avucu (insan modelinde sağ ön kolun, kemik 7, ucundaki el) bu karede; ip tam buradan çıkar
     (js/rope.js Rope.hand) */
  const HAND_R = [0.6, 9.25, 4.55], HAND_L = [0.6, 9.25, -4.55];
  // Taşıma yönü karaktere, modelin başlangıç noktası ise o karede çizilen avuca bağlı.
  function carryFrame(at, ang, pose, scale) {
    const rot = M4.mul(M4.rotY(pose.yaw-ang),M4.mul(M4.rotZ(pose.pitch),M4.rotX(pose.roll)));
    return M4.mul(M4.translate(...at),scale===1 ? rot : M4.mul(rot,M4.scale(scale,scale,scale)));
  }
  function heldLantern(K, B, motion, mount, lit, ang, scale, t, timeScale) {
    const mesh = meshFor(lit ? 'gear|lantern|lit' : 'gear|lantern', () => D3.buildEquipment('lantern',lit));
    const pivot = mount === 'belt' ? M4.xform(B.subarray(16,32),[-1.6,10.1,-4.82]) :
      mount === 'left' ? M4.xform(B.subarray(80,96),HAND_L) : M4.xform(B.subarray(112,128),HAND_R);
    const base = D3.lanternFrame(motion,mount,pivot,ang,scale,t,timeScale);
    const bones = K.bones(); K.next();
    bones.set(base,0);
    if (lit) S.lamp = M4.xform(base,D3.LAMP_GLASS);
    K.out.push({mesh,bones});
  }
  function heldEquipment(K, B, P, id, ang, scale, pose) {
    const bow = id === 'bow', arrow = bow && pose.ready && P.ammo.arrow > 0;
    const lit = id === 'dynamite' ? P.aiming || G.t - (P.tossAt ?? -9) < 0.1 : id === 'molotov' ? !!P.wick || G.t - (P.tossAt ?? -9) < 0.1 : id === 'torch' ? !!P.torchOn : id === 'lighter' || id === 'matches' ? P.flick > 0 || !!(P.kneel && P.kneel.low && P.kneel.t > 0.34) : false;
    const key = 'gear|' + id + (lit ? '|lit' : arrow ? '|arrow' : '');
    const mesh = meshFor(key, () => D3.buildEquipment(id,lit,arrow));
    const hand = bow ? M4.xform(B.subarray(80,96),HAND_L) : M4.xform(B.subarray(112,128),HAND_R);
    const base = carryFrame(hand,ang,pose,scale);
    const bones = K.bones(); K.next();
    bones.set(base,0);
    if (bow) D3.bowBones(bones,base,M4.xform(B.subarray(112,128),HAND_R),pose.ready,arrow);
    if (lit) { if (id === 'dynamite') fuse(M4.xform(bones,[1.1,3.2,0]),K.sc); else Blaze.torch(P, M4.xform(bones, id === 'torch' ? [0,8.4,0] : id === 'molotov' ? [.5,3.6,0] : [0,1.6,0]), id === 'torch' ? 1 : id === 'molotov' ? .46 : .24, K.sc); }
    if (P.lightA && P.lightA.t > .24) Blaze.torch(P, M4.xform(B.subarray(80,96),[HAND_L[0]+.3,HAND_L[1]-1.1,HAND_L[2]]), .24, K.sc);
    K.out.push({mesh,bones});
  }
  // NPC'nin elindeki meşale ya da molotof (e.prop3, js/firetools.js)
  function propHand(K, B, e, ang, scale) {
    const q = e.prop3, tq = q.id === 'torch', bones = K.bones(); K.next(); bones.set(carryFrame(M4.xform(B.subarray(112,128),HAND_R), ang, { yaw: q.yaw !== undefined ? q.yaw : tq ? -.25 : 0, pitch: q.pit !== undefined ? q.pit : tq ? -.55 : -.46, roll: 0 }, scale), 0);
    K.out.push({ mesh: meshFor('gear|' + q.id + (q.lit ? '|lit' : ''), () => D3.buildEquipment(q.id, !!q.lit)), bones }); if (q.lit) Blaze.torch(e, M4.xform(bones, tq ? [0,8.4,0] : [.5,3.6,0]), tq ? 1 : .46, K.sc);
  }
  // yanan fitil: kıvılcım, ince duman, titreyen parıltı (p: yerel konum)
  function fuse(p, sc) {
    const x = p[0] + sc.OX, y = p[1], z = p[2] + sc.OZ;
    if (Phys.S.dt) {
      for (let i = 0; i < 2; i++) Phys.bit({ x, y, z, vx: rnd(-22, 22), vy: rnd(4, 40), vz: rnd(-22, 22), s: 0.34, c: [2.4, 1.6, 0.6], k: 3, d: 0.22, glow: 1, tail: 0.03 });
      if (Math.random() < 0.5) Phys.bit({ x, y, z, vy: 9, s: 0.8, c: [0.75, 0.73, 0.7], a: 0.35, d: 0.7, g: -0.02, grow: 1.8, soft: 2 });
    }
    Phys.bit({ x, y, z, s: 2.4 + rnd(0, 0.6), c: [2, 1.3, 0.6], a: 0.8, k: 2, d: 0.02, g: 0, glow: 1 });
  }
  // Eşyanın konumu çizilen sağ el kemiğinden gelir. Sadece küçük sabit ağlar önbelleğe girer.
  function heldProp(K, B, a, ang, scale) {
    const k = a.k;
    if (!['eat','smoke','drink','cup','canteen'].includes(k)) return;
    const frame = Juice.activityFrame(a);
    const mesh = meshFor('hand|' + k + (a.col || ''), () => {
      const m = new Mesh(800), metal = C('#a8a398'), rim = C('#67513c');
      if (k === 'smoke') {
        m.tube([-.4,0,0],[2.3,0,0],.125,.115,C('#efe3c9'),{seg:7});
        m.ell(2.32,0,0,.16,.135,.135,C('#ff762a'),{nu:7,nv:4});
      } else if (k === 'eat') {
        m.ell(.35,.18,0,1,.73,.66,C(a.col || '#c68a55'),{nu:12,nv:7});
      } else if (k === 'cup') {
        m.tube([.25,-.65,0],[.25,.78,0],.78,.92,metal,{seg:14});
        m.ell(.25,.8,0,.81,.05,.81,C('#432516'),{nu:14,nv:4});
      } else {
        const color = k === 'canteen' ? rim : C(a.col || '#465638');
        if (k === 'canteen') m.ell(.3,-.45,0,1.26,1.41,.79,color,{nu:14,nv:9});
        else {
          m.tube([.3,-1.85,0],[.3,.25,0],.65,.66,color,{seg:12});
          m.tube([.3,.25,0],[.3,.7,0],.66,.25,color,{seg:12});
        }
        m.tube([.3,.62,0],[.3,1.4,0],.27,.25,color,{seg:10});
        m.tube([.3,1.29,0],[.3,1.44,0],.32,.32,metal,{seg:10});
      }
      return m;
    });
    const hand = M4.xform(B.subarray(112,128),HAND_R);
    const size = scale*frame.bite, angle = frame.tilt*1.48 + (k === 'smoke' ? -.28*(1-a.q) : 0);
    const m = M4.mul(M4.translate(...hand), M4.mul(M4.rotY(-ang), M4.mul(M4.rotZ(angle), M4.scale(size,size,size))));
    const bones = K.bones(); bones.set(m,0); K.next();
    K.out.push({ mesh, bones });
  }
  /* Zar oyunu: iki zar ve ortadaki paralar. Zarlar atanın elinden çıkar, seker, yuvarlanır, gelen yüz üstte durur (js/lowpose.js) */
  const DIE_TOP = [null, [0, 0], [0, Math.PI / 2], [Math.PI / 2, 0], [-Math.PI / 2, 0], [0, -Math.PI / 2], [Math.PI, 0]];   // yüzü üste getiren [x, z] dönmesi
  function buildDie() {
    const m = new Mesh(900), r = 0.42, ivory = C('#efe6d0'), pip = C('#1c1512'), N = [[0, 1, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [0, -1, 0]];
    m.box(0, 0, 0, r * 2, r * 2, r * 2, ivory);
    const at = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
    N.forEach((n, i) => {
      const u = Math.abs(n[1]) ? [1, 0, 0] : [0, 1, 0], v = Math.abs(n[1]) ? [0, 0, 1] : [n[2], 0, n[0]];
      for (const [a, b] of at[i + 1]) { const P = [0, 1, 2].map(j => n[j] * r + (u[j] * a + v[j] * b) * r * 0.52); m.ell(P[0], P[1], P[2], n[0] ? 0.03 : 0.1, n[1] ? 0.03 : 0.1, n[2] ? 0.03 : 0.1, pip, { nu: 6, nv: 4 }); }
    });
    return m;
  }
  function diceProps(K, low, sc) {
    const D = low.dice, T = low.who; if (T.i < 0) return;
    const put = (mesh, M) => { const b = K.bones(); b.set(M, 0); K.next(); K.out.push({ mesh, bones: b }); }, floor = (x, y) => G.world.groundZ(x, y);
    const pot = meshFor('dice|pot', () => {
      const m = new Mesh(500), g = C('#d9b24a'), s = C('#c9c6bc');
      [[0, 0, g], [1.1, 0.5, s], [0.5, -0.9, g], [-0.9, 0.7, s], [-0.7, -0.6, s], [1.7, -0.5, s]].forEach(([x, z, c], i) => m.cyl(x, 0, z, 0.42, 0.12 + (i % 3) * 0.08, c, { seg: 9 }));
      return m;
    });
    const side = D.ang + Math.PI / 2, px = D.x + Math.cos(side) * 5.2, py = D.y + Math.sin(side) * 5.2;
    put(pot, M4.mul(M4.translate(px - sc.OX, floor(px, py) + 0.04, py - sc.OZ), M4.rotY(-D.ang)));
    const end = T.i >= 4, fly = D.i === T.i, held = !end && !fly && T.u > 0.27, L = D.d;
    if (!L || held) return;
    const die = meshFor('dice|die', buildDie), q = fly ? clamp((T.u - LOW.THROW) / LOW.ROLL, 0, 1) : 1;
    L.forEach((d, j) => {
      const h = D.hand || [D.x - Math.cos(D.ang) * (T.who ? -5 : 5), floor(D.x, D.y) + 2.6, D.y - Math.sin(D.ang) * (T.who ? -5 : 5)], w = 1 - (1 - q) * (1 - q), g = floor(d[0], d[1]);
      const x = lerp(h[0] + j * 0.7, d[0], w), y = lerp(h[2] + j * 0.5, d[1], w), hop = q < 0.22 ? lerp(Math.max(0, h[1] - g), 0, (q / 0.22) ** 2) : 1.7 * (1 - q) * (1 - q) * Math.abs(Math.sin((q - 0.22) * 13 + j * 0.5));
      const f = DIE_TOP[D.f[j]], left = (1 - q) * (1 - q), R = M4.mul(M4.rotY(d[2] + left * 3), M4.mul(M4.rotX(f[0] + left * d[3]), M4.rotZ(f[1] + left * d[3] * 0.8)));
      put(die, M4.mul(M4.translate(x - sc.OX, g + 0.46 + Math.max(0, hop), y - sc.OZ), R));
    });
  }
  // Bando çalgıları: boru sağ elden, trampet ve keman göğüs kemiğinden konumlanır (js/bizfirm.js bandTick)
  const BAND_PROPS = { horn: 1, drum: 1, fiddle: 1 };
  function bandProp(K, B, k, ang, scale, t) {
    const mesh = meshFor('band|' + k, () => {
      const m = new Mesh(700), brass = C('#d8a83a'), wood = C('#8a4a20'), dark = C('#2a1a10');
      if (k === 'horn') {
        m.tube([-2.1,.45,0],[3.2,.3,0],.24,.32,brass,{seg:8}); m.tube([3.2,.3,0],[4.9,.25,0],.34,1.55,brass,{seg:12}); m.tube([-2.4,.45,0],[-2.1,.45,0],.42,.3,brass,{seg:8});
        m.tube([-.6,-.75,.05],[1.9,-.8,.05],.24,.24,brass,{seg:7}); m.tube([-.6,-.75,.05],[-.7,.4,0],.22,.22,brass,{seg:7}); m.tube([1.9,-.8,.05],[2.1,.35,0],.22,.22,brass,{seg:7});
        for (const x of [-.1,.5,1.1]) m.tube([x,-.7,0],[x,1.05,0],.2,.2,C('#f0d487'),{seg:7});
      } else if (k === 'drum') {
        m.tube([0,-1.5,0],[0,1.3,0],2.5,2.5,C('#a8302a'),{seg:16}); m.tube([0,1.1,0],[0,1.5,0],2.68,2.68,brass,{seg:16}); m.tube([0,-1.7,0],[0,-1.3,0],2.68,2.68,brass,{seg:16});
        m.ell(0,1.5,0,2.45,.12,2.45,C('#efe6d2'),{nu:16,nv:4});
      } else {
        m.ell(1.1,0,-1,1.75,.42,1.05,wood,{nu:12,nv:6}); m.ell(-.6,0,-.6,1.35,.42,1.2,wood,{nu:12,nv:6}); m.tube([2.2,.2,-1.4],[5.2,.2,-2.6],.2,.17,dark,{seg:6}); m.box(5.4,.15,-2.7,.7,.45,.45,dark);
      }
      return m;
    });
    const R = M4.xform(B.subarray(112,128),HAND_R), F = B.subarray(48,64), at = k === 'horn' ? R : M4.xform(F, k === 'drum' ? [4.7,13.4,0] : [3,19,-1.4]);
    const put = (mesh, p, tilt) => { const bones = K.bones(); bones.set(M4.mul(M4.translate(...p), M4.mul(M4.rotY(-ang), M4.mul(M4.rotZ(tilt), M4.scale(scale,scale,scale)))),0); K.next(); K.out.push({ mesh, bones }); };
    put(mesh, at, k === 'horn' ? .06 + .05 * Math.sin(t * 6) : k === 'drum' ? -.12 : .06);
    if (k === 'horn') return;
    const L = M4.xform(B.subarray(80,96),HAND_L);
    if (k === 'drum') { const st = meshFor('band|stick', () => { const m = new Mesh(80); m.tube([-.6,0,0],[2.6,-.5,0],.15,.12,C('#c89a5a'),{seg:6}); m.ell(2.7,-.5,0,.26,.24,.24,C('#c89a5a'),{nu:7,nv:5}); return m; }); put(st, R, .1); put(st, L, .1); }
    else put(meshFor('band|bow', () => { const m = new Mesh(80); m.tube([-.5,.1,.6],[1.4,.35,-5],.12,.1,C('#5a3418'),{seg:6}); m.tube([-.4,-.15,.4],[1.35,.1,-4.8],.06,.06,C('#efe6d2'),{seg:5}); return m; }), R, 0);
  }
  // Baltanın sapı el kemiğini izler. İki elin tutuşu aynı savuruş evresinden gelir.
  function heldAxe(K, B, ang, scale, swing, rest) {
    const mesh = meshFor('woodaxe', () => {
      const m = new Mesh(420);
      m.tube([-1.45,0,0],[7.6,0,0],.31,.26,C('#9c5730'),{seg:8});
      m.tube([5.65,0,0],[6.55,0,0],.35,.38,C('#593924'),{seg:8});
      m.box(6.96,.05,0,1.55,1.55,.92,C('#49484a'));
      m.box(7,-1.08,0,2.08,1.24,.63,C('#788084'));
      m.box(7,-1.83,0,2.36,.34,.33,C('#d6d6ca'));
      return m;
    });
    const hand = M4.xform(B.subarray(112,128),HAND_R);
    const bones = K.bones(); K.next();
    if (swing) {
      const blade = M4.mul(M4.rotZ(.04 + swing.up * 1.85), M4.scale(scale*swing.reach/7,scale,scale));
      bones.set(M4.mul(M4.translate(...hand), M4.mul(M4.rotY(-ang),blade)),0);
    } else bones.set(carryFrame(hand,ang,rest,scale),0);
    K.out.push({mesh,bones});
  }
  // Sadece düşen ağacı, kesimden hemen önce kendi türü ve mevsimiyle ayır.
  function releaseTree() {
    if (S.falling) S.falling.mesh?.dispose();
    S.falling = null;
  }
  D3.fellTree = fall => {
    releaseTree();
    const tx = fall.x >> 4, ty = fall.y >> 4;
    const {mesh} = D3.objectsPart(D3.renderer.gl, G.world, tx, ty, tx+1, ty+1);
    S.falling = {fall, mesh};
  };
  function timber(K, g) {
    const f = g.treeFall, W = g.world, {OX,OZ} = K.sc;
    if (S.falling && S.falling.fall !== f) releaseTree();
    if (S.falling?.mesh) {
      const q = clamp((g.t - f.start) / f.duration, 0, 1);
      const z = f.y + 3, h = W.groundZ(f.x,z) + 1.6;
      const lean = 1.54*(.25*q + .75*q**3.4);   // önce ağır ağır yatar, sonra hızlanıp çarpar
      if (q > .25) Phys.shed(f, lean);
      const rot = M4.mul(M4.rotY(-f.angle),M4.mul(M4.rotZ(-lean),M4.rotY(f.angle)));
      const bones = K.bones(); K.next();
      bones.set(M4.mul(M4.translate(f.x-OX,h,z-OZ),M4.mul(rot,M4.translate(-f.x,-h,-z))),0);
      K.out.push({ mesh:S.falling.mesh, bones });
    }
    for (const [i,s] of g.woodlots) {
      const x = (i % WW) * TS + 8, z = Math.floor(i / WW) * TS + 11;
      if (!Woodcutting.clear(W,i) || dist2(g.player.x,g.player.y,x,z) > 700*700) continue;
      const n = f?.i === i ? 0 : Math.min(s.logs, 3);
      const mesh = meshFor('stump|' + n, () => {
        const m = new Mesh(740), bark = C('#71452b'), cut = C('#e5b67b');
        m.tube([0,-1,0],[0,2,0],2.8,2.15,bark,{seg:10});
        m.tube([0,2,0],[0,2.12,0],1.95,1.95,cut,{seg:10});
        m.tube([0,2.12,0],[0,2.16,0],.86,.86,C('#bd8750'),{seg:8});
        for (let j=0;j<n;j++) {
          const y = j===2 ? 2.62 : 1, dz = [3.4,5.35,4.4][j];
          m.tube([-4,y,dz],[4,y,dz],1,.95,bark,{seg:8});
          for (const u of [-4,4]) m.tube([u,y,dz],[u*1.02,y,dz],.8,.8,cut,{seg:8});
        }
        return m;
      });
      const bones = K.bones(); K.next();
      bones.set(M4.translate(x-OX,W.groundZ(x,z),z-OZ),0);
      K.out.push({mesh,bones});
    }
  }
  // Sabit tutuşu bir kez çöz. Eğilme ve tepme yalnızca o karenin pozuna eklenir.
  const gunPoses = {};
  function gunPose(kind) {
    if (gunPoses[kind]) return gunPoses[kind];
    const target = {};
    if (kind === 'long') {
      reach(target, 1, [2.8,16.1,1.1]);
      reach(target, -1, [6.2,16.45,.76]);
    } else reach(target, 1, [7.1,16.35,2.05]);
    return (gunPoses[kind] = target);
  }
  // Elde tutulan silahın ağı bir kez kurulur. Konumu, sağ avucun bu
  // karedeki dönüşümünden gelir. Atış hesabı görsel tepmeyi kullanmaz.
  const gunLen = (id) => WEAPONS[id].kind === 'long' ? (WEAPONS[id].pellets ? 9 : 11) : 5;
  // ateşli silahın modeli (elde ve yere düşünce aynı)
  function firearm(id, part = 0) {   // part: çifte kırılınca 1 gövde, 2 namlular (js/gunplay.js)
    const long = WEAPONS[id].kind === 'long', double = !!WEAPONS[id].pellets, length = gunLen(id);
    const m = new Mesh(800), iron = C('#423e3d'), steel = C('#85878a'), wood = C('#874928'), brass = C('#be9453');
    const nickel = id === 'schofield', lever = id === 'winchester';
    if (part !== 2) {
    m.tube([-.42,-1.32,0],[.06,.55,0],.45,.38,wood,{seg:7});
    m.box(.7, .67, 0, 1.25, .43, .44, lever ? brass : nickel ? steel : iron);
    m.box(.62, 1.12, 0, 1, .09, .36, steel);
    if (long) {
      m.box(-2.25, .5, 0, 1.92, .63, .47, wood);
      m.box(-4.22, .33, 0, .17, .91, .5, iron);
    }
    }
    if (part === 1) return m;
    if (long) {
      m.box(3.69, .53, 0, 2.1, .34, .45, wood);
      m.box(5.57, .7, 0, .14, .52, .48, brass);
      if (WEAPONS[id].scope) {
        m.box(.92,1.4,0,.72,.26,.18,iron);
        m.tube([-1,1.73,0],[3.2,1.73,0],.32,.42,iron,{seg:7});
      }
    } else {
      m.tube([.22,.69,0],[1.55,.69,0],.62,.62,nickel ? steel : brass,{seg:8});
    }
    for (const z of double ? [-.29,.29] : [0]) {
      m.tube([1.51,.94,z],[length,.94,z],.31,.25,nickel ? steel : iron,{seg:7});
      m.box(length-.37,1.2,z,.16,.15,.09,brass);
    }
    return m;
  }
  /* o: { id, HP: çekerken ya da koyarken elin yeri, RL: doldurma, root: kişinin kökü } (js/gunplay.js) */
  function heldGun(K, B, P, ang, lift, kick, SK, o) {
    const id = o.id, long = WEAPONS[id].kind === 'long', length = gunLen(id);
    // Yürürken namlu yere ve dışa bakar.
    const right = M4.xform(B.subarray(112,128),HAND_R);
    let yaw = long ? -.52 : -.62, pitch = long ? -.32 : -.57;
    let roll = 0, at = right; const HP = o.HP, RL = o.RL && o.RL.g ? o.RL : null;
    if (HP) { yaw = lerp(yaw, HP.yaw, HP.w); pitch = lerp(pitch, HP.pitch, HP.w); }
    if (RL) { yaw = lerp(yaw, RL.yaw, RL.w); pitch = lerp(pitch, RL.pitch, RL.w); roll = RL.roll * RL.w; at = V3.lerp(right, M4.xform(o.root, RL.g), RL.w); }   // doldururken silah sol elde durur, sağ el çalışır
    if (SK) { yaw = lerp(yaw, SK.gun.yaw, SK.w); pitch = lerp(pitch, SK.gun.pitch, SK.w); }
    const angle = (1-lift)*pitch + kick*(long ? .13 : .3);
    let root = M4.mul(M4.translate(...at), M4.mul(M4.rotY(-ang + yaw*(1-lift)), M4.rotZ(angle))); if (roll) root = M4.mul(root, M4.rotX(roll));
    const put = (part, m) => { const bones = K.bones(); bones.set(m,0); K.next(); K.out.push({ mesh: meshFor('firearm|' + id + (part ? '|' + part : ''), () => firearm(id, part)), bones }); };
    if (RL && RL.brk > 0.01 && WEAPONS[id].pellets) { put(1, root); put(2, M4.mul(root, M4.mul(M4.translate(1.4, .35, 0), M4.mul(M4.rotZ(-RL.brk), M4.translate(-1.4, -.35, 0))))); }
    else put(0, root);
    if (o.RL && o.RL.cart) { const wk = o.RL.cart, bones = K.bones(); bones.set(M4.mul(M4.translate(...M4.xform(B.subarray(112,128), [HAND_R[0] + .35, HAND_R[1] - .5, HAND_R[2]])), M4.rotY(-ang + .5)), 0); K.next(); K.out.push({ mesh: meshFor('cart|' + wk, () => cartridge(wk)), bones }); }
    if (P !== G.player) return;
    P._muzzle3D = M4.xform(root, [length,.94,0]);
    // Parlama, iz ve duman atış anındaki namludan başlar. Karakter
    // dönerken önceki merminin izi ve dumanı onunla birlikte dönmez.
    const shot = P.gunShot;
    if (kick && shot && !shot.tip) shot.tip = [P._muzzle3D[0] + K.sc.OX, P._muzzle3D[1], P._muzzle3D[2] + K.sc.OZ];
  }
  // sargı bezi: sağ elde rulo, sol kolda dolandıkça uzayan sargı
  function bandage3D(K, B, q) {
    const white = C('#e9e4d6'), put = (key, mk, m) => { const bones = K.bones(); bones.set(m, 0); K.next(); K.out.push({ mesh: meshFor(key, () => { const g = new Mesh(200); g.set({ mat: MAT.CLOTH }); mk(g); return g; }), bones }); };
    put('gear|sargi', (g) => { g.cyl(0, -.55, 0, .72, 1.1, white, { seg: 10, bottom: true, topCol: C('#cfc8b4') }); }, M4.mul(B.subarray(112, 128), M4.mul(M4.translate(...HAND_R), M4.mul(M4.translate(.35, -.3, -.2), M4.rotX(Math.PI / 2)))));
    if (q.u > 0.02) put('gear|sargili', (g) => { for (let i = 0; i < 4; i++) g.cyl(0, -.92 + i * .46, 0, 1.12 + (i & 1) * .08, .5, i & 1 ? white : C('#dcd6c4'), { seg: 9, bottom: true }); }, M4.mul(B.subarray(80, 96), M4.mul(M4.translate(.35, 11.6, -4.5), M4.scale(1, Math.max(.12, q.u) * 1.15, 1))));
  }
  // eldeki fişek: tabancada kısa, tüfekte uzun pirinç, çiftede kırmızı kartuş
  function cartridge(wk) {
    const m = new Mesh(120), b = C('#d8a848'), l = wk === 'single' ? 1.9 : wk === 'long' ? 1.4 : wk === 'shotgun' ? 1.3 : 1.0, r = wk === 'shotgun' ? .34 : .22;
    m.set({ mat: MAT.METAL }); m.tube([0, 0, 0], [l * .7, 0, 0], r, r, wk === 'shotgun' ? C('#8a2a20') : b, { seg: 6 }); m.tube([l * .7, 0, 0], [l, 0, 0], r * .9, r * .4, wk === 'shotgun' ? b : C('#8a7a70'), { seg: 6 }); return m;
  }
  // sırtta çapraz duran tüfek (silahlı kasabalı, eline almadan önce)
  function backGun3D(K, B, id) {
    const bones = K.bones(); bones.set(M4.mul(B.subarray(32, 48), M4.mul(M4.translate(-3.0, 14.5, 0), M4.mul(M4.rotX(.75), M4.mul(M4.translate(0, -3.4, 0), M4.rotZ(Math.PI / 2))))), 0); K.next();
    K.out.push({ mesh: meshFor('firearm|' + id, () => firearm(id)), bones });
  }
  function handOf(P, B, sc, g) {
    const H = M4.xform(B.subarray(112, 128), HAND_R), x = H[0] + sc.OX, y = H[2] + sc.OZ;
    P._hand3D = { x, y, z: H[1] - fz(x, y), t: g.t };
  }
  /* İpli canlı (kementte ya da bağlı): gövdeyi saran ip sargıları canlının kemiğine bağlı model olarak çizilir; ipin
     ucu halkanın oyuncuya bakan yanına bağlanır (e._ring3D: dünyada merkez ve yarı eksenler, Rope.anchor). Kementteki
     kişinin ilmeği sıkılırken sargı yerine daralan ilmek çizilir (Rope.all3D) */
  function ropeBound(K, e, kind, d, tied, B, sc, g) {
    const at = ropeAttach(kind, d), M = B.subarray(at.b * 16, at.b * 16 + 16);
    const Cw = M4.xform(M, at.C), U = M4.xdir(M, at.U), V = M4.xdir(M, at.V), x = Cw[0] + sc.OX, y = Cw[2] + sc.OZ;
    e._ring3D = { x, y, z: Cw[1] - fz(x, y), U: [U[0], U[2], U[1]], V: [V[0], V[2], V[1]], t: g.t };
    const P = g.player, TT = typeof ROPE !== 'undefined' ? ROPE.TIGHT_T : 0.28;
    if (e === P.rope && (P.ropeCatchT || 0) < TT) return;
    const key = 'ropeB|' + kind + (tied ? 't' : '') + (d ? '|' + d.len + ',' + d.wid + ',' + (d.shape || '') : '');
    K.out.push({ mesh: meshFor(key, () => buildRopeBind(kind, d, tied)), bones: B });
  }
  // Bir karede kasa, biniciler ve yükler aynı eğik düzlemi paylaşır. road: tekerleklerin bastığı düzlem; wagonFrame gövdeyi
  // yayların üstünde verir (hızlanma, dönüş ve yolun bozukluğuyla hafifçe sallanır: js/physics3d.js susp)
  function wagonFrame(K, w) { return wagonRig(K, w).body; }
  function wagonRig(K, w) {
    if (K.wagons.has(w)) return K.wagons.get(w);
    const W = G.world, q = Phys.ride(w, 'wagon', w.bx, w.by, w.bang, 8 * WAGON_K, 6.2 * WAGON_K, (x, y) => W.groundZ(x, y) - Math.min(9, W.waterDepth(x, y)));   // js/physics3d.js
    const tilt = M4.mul(M4.rotZ(q.pitch), M4.rotX(-q.roll));
    const base = M4.mul(M4.translate(w.bx - K.sc.OX, q.y, w.by - K.sc.OZ), M4.rotY(-w.bang));
    const road = M4.mul(base, tilt), rig = { road, body: M4.mul(road, Phys.susp(w, w.bx, w.by, w.bang, w.coach || w.cab ? 1.15 : 1)) };
    K.wagons.set(w, rig);
    return rig;
  }
  // otomobil: tekerlekler yerde, gövde yaylarda; direksiyon, sürücü, cam ve farlar gövdeyle gider
  function carRig(K, e) {
    if (K.wagons.has(e)) return K.wagons.get(e);
    const W = G.world, ang = e.bang, q = Phys.ride(e, 'car', e.bx, e.by, ang, DRIVE.WB / 2, 5 * CAR_K, (x, y) => W.groundZ(x, y) - Math.min(7, W.waterDepth(x, y) * 0.8));
    const road = M4.mul(M4.translate(e.bx - K.sc.OX, q.y, e.by - K.sc.OZ), M4.mul(M4.rotY(-ang), M4.mul(M4.rotZ(q.pitch), M4.rotX(-q.roll * 0.8))));
    const rig = { road, body: M4.mul(road, Phys.susp(e, e.bx, e.by, ang, 0.85)), steer: e.steer ?? angDiff(ang, e.ang), sus: e._sus };
    Phys.hide(e, '_rig', rig);
    K.wagons.set(e, rig);
    return rig;
  }
  // yön ekseni çevresinde dönme (direksiyon simidi)
  function axisRot(c, u, v, a) {
    const co = Math.cos(a), si = Math.sin(a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], t = 1 - co, m = M4.ident();
    m[0] = t * n[0] * n[0] + co; m[1] = t * n[0] * n[1] + si * n[2]; m[2] = t * n[0] * n[2] - si * n[1];
    m[4] = t * n[0] * n[1] - si * n[2]; m[5] = t * n[1] * n[1] + co; m[6] = t * n[1] * n[2] + si * n[0];
    m[8] = t * n[0] * n[2] + si * n[1]; m[9] = t * n[1] * n[2] - si * n[0]; m[10] = t * n[2] * n[2] + co;
    return M4.mul(M4.translate(c[0], c[1], c[2]), M4.mul(m, M4.translate(-c[0], -c[1], -c[2])));
  }
  /* dizginler: sürücünün ellerinden atların ağzına sarkan kayışlar (tanecik geçişinde ince çizgi) */
  function reins(K, w, B, hold) {
    S.straps = S.straps || [];
    if (!w.hc) return;
    const HAND = [[5, [0.6, 9.25, -4.55]], [7, [0.6, 9.25, 4.55]]], c = Math.cos(w.ang), s = Math.sin(w.ang), z0 = (Phys.rideY({ _rd_horse: w._rd_horse }) ?? G.world.groundZ(w.x, w.y)) - horseSink(G.world.waterDepth(w.x, w.y), G.t);
    for (const q of [0, 1]) {
      const h = M4.xform(B.subarray(HAND[q][0] * 16, HAND[q][0] * 16 + 16), HAND[q][1]), sd = q ? 1 : -1;
      const bit = [w.x - K.sc.OX + c * 17.5 - s * sd * (WAGON_TEAM + 1.2), z0 + 28.5 + Math.sin((w.phase || 0) + q) * 0.5 * Math.min(1, w.mv || 0), w.y - K.sc.OZ + s * 17.5 + c * sd * (WAGON_TEAM + 1.2)];
      S.straps.push({ a: h, b: bit, sag: 3.2 + 0.8 * Math.sin((w.phase || 0) * 2 + q), c: [0.40, 0.25, 0.14], r: 0.30, w: hold.wave || 0 });
    }
  }
  /* oyuncunun maskesi: V'ye basınca eller boyna uzanır, mendili tutup burnun üstüne çeker (çuvalı baştan geçirir); çıkarınca
     mendil boyunda kalır. up: 0 boyunda, 1 yüzde; w: ellerin tutuşu */
  const MASK_T = 0.95;
  function maskState(P, L, t) {
    const has = P.lastMask && P.has(P.lastMask) ? P.lastMask : null, u = P.maskAt === undefined ? 9 : (t - P.maskAt) / MASK_T, on = !!L.mask;
    const id = L.mask || (has && ITEMS[has].mask) || null;
    if (!id) return null;
    if (u >= 0 && u < 1) {
      const k = ActorMotion.ease((u - 0.30) / 0.38), w = ActorMotion.ease(u / 0.26) * (1 - ActorMotion.ease((u - 0.74) / 0.26));
      const up = on ? k : 1 - k;
      if (!on && id === 'sack') { if (u > 0.72) return null; L.mask = 'sack'; }
      return { kind: id, up, w };
    }
    if (!on && id === 'sack') return null;   // çıkarılan çuval çantaya girer
    return { kind: id, up: on ? 1 : 0, w: 0 };
  }
  /* filmde oyuncuyu oynayan kişi: mendil oyundaki gibi yüzde ya da boyunda (js/film.js) */
  const maskAsP = (P, L) => { const id = L.mask || (P.lastMask && P.has(P.lastMask) && ITEMS[P.lastMask].mask) || null; return !id || (id === 'sack' && !L.mask) ? null : { kind: id, up: L.mask ? 1 : 0, w: 0 }; };
  const WHEEL_TURN = 3.6;   // direksiyon simidi, ön tekerleğin açısının bu katı döner
  function horseSink(depth, t) {
    return Math.min(depth, 22) - Swimming.blend(depth, 22) * 0.45 * Math.sin(t * 3);
  }
  function wheelBone(B, base, i, ax, r, z, travel, steer = 0) {
    let spin = M4.rotZ(-travel / r);
    if (steer) spin = M4.mul(M4.rotY(-steer), spin);
    const pivot = M4.mul(M4.translate(ax, r, z), M4.mul(spin, M4.translate(-ax, -r, -z)));
    M4.mul(base, pivot, B.subarray(i * 16, i * 16 + 16));
  }
  // Segment pivots use the very same bone matrices as the rendered rod.
  function castPose(pose, f) {
    const st = f.st, u = st.phase === f.ph ? f.vt - f.p0 : 0;
    const wind = st.phase === 'cast' ? st.power : st.phase === 'wait' ? st.power * (1 - ActorMotion.ease(u/.27)) : 0;
    const load = st.phase === 'reel' ? clamp(st.tension,0,1) : st.phase === 'bite' ? .25 : 0;
    const reel = st.phase === 'reel' ? f.crank || 0 : 0;
    const lift = wind*5 + load*1.5;
    reach(pose,1,[5.5-3*wind,14.5+lift,2.2]);
    reach(pose,-1,[4-2*wind,14+lift+.7*Math.sin(reel),-.4+.6*Math.cos(reel)]);
    f.pitch = .36 + wind*1.54 + load*.42 + (st.phase === 'end' && f.caught ? .65 : 0);
    f.bend = load*.83;
  }
  function rod3D(K,p,f,ang=p.ang) {
    const mesh = meshFor('angler', () => {
      const m = new Mesh(600);
      for (let i=0; i<4; i++) {
        m.set({bone:i,mat:MAT.SOLID});
        m.tube([0,0,0],[4,0,0],.39-i*.06,.33-i*.06,C(i ? '#996237' : '#57341f'),{seg:6});
        m.tube([3.65,0,0],[3.94,0,0],.44-i*.06,.44-i*.06,C('#e6c176'),{seg:6});
        if (!i) m.tube([1,-.85,-.5],[1,-.85,.5],.86,.86,C('#ba944c'),{seg:10});
      }
      return m;
    });
    const h = p._hand3D, B = K.bones();
    let pt = [h.x-K.sc.OX,h.z+fz(h.x,h.y),h.y-K.sc.OZ];
    for (let i=0; i<4; i++) {
      const r = M4.mul(M4.rotY(-ang),M4.rotZ(f.pitch - f.bend*i/3));
      const base = M4.mul(M4.translate(...pt),r);
      B.set(base,16*i);
      pt = M4.xform(base,[4,0,0]);
    }
    K.next(); K.out.push({mesh,bones:B});
    if (f.st) f.tip = w2s(pt[0]+K.sc.OX,pt[2]+K.sc.OZ,pt[1]);
  }
  const CREW = [{ sex: 'm', hat: 'flat', hatCol: '#3a3f4c', outfit: 'vest', coat: '#3d4a5e', shirt: '#7d8ba0', pants: '#33404f', hair: '#5a4a3a', beard: 2, skin: '#d9a37c' }, { sex: 'm', hat: 'flat', hatCol: '#2c2a2a', outfit: 'vest', coat: '#4a3a2c', shirt: '#a88f6a', pants: '#2f2a26', hair: '#2a1c12', beard: 1, skin: '#b98258' }];
  const OAR = [-5.6,6.8];   // ıskarmozun yeri: kürekçinin önünde (kıça dönük oturur, js/rider.js row)
  function rowboat(K,b,t) {
    const mesh = meshFor('rowboat', () => {
      const m = new Mesh(3200), plank = C('#a86a37'), oak = C('#704125'), trim = C('#e2b779');
      m.set({mat:MAT.SOLID});
      m.box(-3, .35,0,13.5,.65,6,oak);
      m.quad([10,1,-6],[17.5,1,0],[17.5,1,0.1],[10,1,6],oak,[0,1,0]);
      for (let x=-15;x<11;x+=3) m.box(x,1,0,1.41,.22,5.8,plank);
      m.box(-16,2.2,0,.55,2.5,6.5,oak);
      for (const x of [-11,0,9]) m.box(x,4.15,0,1.95,.4,6,trim);
      for (const side of [-1,1]) {
        m.set({bone:0});
        for (let i=0;i<4;i++) {
          m.box(-3,i*1.3+.4,side*(5.65+i*.34),13,.67,.58,i===3 ? trim : i%2 ? plank : oak);
          m.tube([10,i*1.3+.4,side*(5.65+i*.34)],[17.5,i*1.5+.5,0],.95,.95,i===3 ? trim : oak,{seg:6});
        }
        m.set({bone:side<0?1:2});
        m.tube([0,0,-side*4.9],[0,0,side*11],.36,.34,trim,{seg:7});
        m.box(0,0,side*11.9,1.12,.25,2.0,plank);
        m.set({bone:0});
        for (const q of [-.62,.62]) m.tube([OAR[0]+q,4.6,side*6.7],[OAR[0]+q,7.5,side*6.7],.2,.17,C('#4a4238'),{seg:5});   // ıskarmoz
      }
      return m;
    });
    S.oars = S.oars || [];
    const B = K.bones(), base = M4.mul(M4.translate(b.x-K.sc.OX,boatBob(t),b.y-K.sc.OZ),M4.rotY(-b.ang));
    B.set(base,0);
    // k: kürek çekiyor (0: kürekler suyun üstünde dinleniyor), sh: kürekler içeri alınmış (balık tutarken, kayıkta kimse yokken)
    const R = S.rowing || (S.rowing = {t,k:0,sh:1}), dt = clamp(t-R.t,0,.1), pull = b.aboard && (b.speed > .3 || b.rv) && !G.fishing, q = Rider.stroke(b.stroke || 0);
    R.t = t; R.k += ((pull ? 1 : 0)-R.k)*(1-Math.exp(-dt*6)); R.sh += ((b.aboard && !G.fishing ? 0 : 1)-R.sh)*(1-Math.exp(-dt*5));
    for (const side of [-1,1]) {
      const pivot = M4.mul(base,M4.translate(OAR[0],OAR[1],side*6.7));
      const sweep = lerp(lerp(.1,-.85+1.7*q.u,R.k),1.47,R.sh);
      const rot = M4.mul(M4.rotY(-side*sweep),M4.rotX(side*lerp(lerp(.24,.28+.32*q.dip,R.k),0,R.sh)));
      const oar = M4.mul(pivot,rot);
      B.set(oar,side<0?16:32);
      S.oars[side<0?0:1] = M4.xform(oar,[0,.2,-side*4.4]);   // sapın ucu
    }
    K.next(); K.out.push({mesh,bones:B});
  }
  const boatBob = t => .28*Math.sin(t*2.1);
  const stillBody = POSE.collapse(1, false, false);
  // devrilen atın boynu ve bacakları (gövdeyi geriden izler)
  const fallenPose = (q) => ({ 2: [q.nk * 0.35, 0, -q.nk * 0.45], 3: [q.nk * 0.2, 0, q.nk * 0.3], 5: [0, 0, q.leg * 0.7], 6: [0, 0, -q.leg * 1.5], 7: [0, 0, q.leg * 0.4], 8: [0, 0, -q.leg * 1.1], 9: [0, 0, -q.leg * 0.5], 10: [0, 0, q.leg * 0.9], 11: [0, 0, -q.leg * 0.3], 12: [0, 0, q.leg * 0.7] });
  /* mezar: toprağa açılan çukur (zemin orada delinir: view.pit), kenarında yığın, yükselen dolgu, en sonda alçak kabarıklık */
  const pitR = (a) => { const c = Math.cos(a), s = Math.sin(a), k = (c ** 4 + s ** 4) ** -0.25; return [c * k, s * k]; };   // köşesi yuvarlak dikdörtgen
  function soilMesh(col, kind) {
    const m = new Mesh(kind === 'pit' ? 3000 : 2600), n3 = D3.noise3, c1 = (p, k) => { const q = 0.86 + 0.30 * n3(p[0] * 0.9, p[1] * 1.7, p[2] * 0.9) + k; return [col[0] * q, col[1] * q, col[2] * q]; };
    m.set({ mat: MAT.CLOTH, flags: 0, wind: 0, bone: 0 });
    if (kind === 'pit') {   // birim derinlik (y: -1..0), birim yarıçap
      const N = 40, w = (i, y) => { const [x, z] = pitR(i / N * 2 * Math.PI), r = 1.0 - 0.10 * -y + 0.03 * (n3(x * 4 + 9, y * 5, z * 4) - 0.5); return [x * r, y, z * r]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
        const a = w(i, -j / 4), b = w(i + 1, -j / 4), c = w(i + 1, -(j + 1) / 4), d = w(i, -(j + 1) / 4), n = V3.norm([-(a[0] + b[0]), 0.4, -(a[2] + b[2])]), q = c1([a[0] * 15, a[1] * 9, a[2] * 6], j ? -0.10 * j : 0.22);
        m.quad(a, b, c, d, q, n);
        if (j === 3) m.tri([0, -1, 0], c, d, [0, 1, 0], [0, 1, 0], [0, 1, 0], c1([a[0] * 9, 3, a[2] * 9], -0.38));
      }
      return m;
    }
    const heap = kind === 'pile', NU = 34, NV = 8;
    m.surf(NU, NV, (u, v) => {
      const a = u * 2 * Math.PI, [x, z] = heap ? [Math.cos(a), Math.sin(a)] : pitR(a), e = heap ? (1 - v * v) ** 0.9 : kind === 'fill' ? 0 : (1 - v ** 2.6) ** 1.1;
      const n = (n3(x * v * 5 + 3, 2, z * v * 5) - 0.5) * (heap ? 0.34 : kind === 'fill' ? 0.9 : 0.42) * (1 - v ** 5);
      return [x * v * (1 + n * 0.12), e + n - (v > 0.99 ? 0.06 : 0), z * v * (1 + n * 0.12)];
    }, (p) => c1([p[0] * 11, p[1] * 5, p[2] * 7], kind === 'fill' ? -0.12 : kind === 'mound' ? 0.16 : 0.04), [0, -3, 0]);
    return m;
  }
  function grave3D(K, e, X, h, Z) {
    const col = e.col.map(v => Math.round(v * 40) / 40), key = 'soil|' + col.join() + '|', R = M4.rotY(-e.ang), D = GRAVE.DEPTH * e.dig, sz = 0.55 + 0.45 * Math.min(1, e.dig * 1.6), L = GRAVE.HL * sz, W = GRAVE.HW * sz;
    const put = (kind, x, y, z, sx, sy, sz2) => { const mesh = meshFor(key + kind, () => soilMesh(col, kind)), B = K.bones(); K.next(); B.set(M4.mul(M4.translate(X, h, Z), M4.mul(R, M4.mul(M4.translate(x, y, z), M4.scale(sx, sy, sz2)))), 0); K.out.push({ mesh, bones: B }); };
    if (e.done || e.fill >= 1) {   // alçak kabarıklık: önce yumuşak, kürekle vurulunca oturur
      const f = e.done ? 0.55 + 0.45 * e.fade() : 1, H = lerp(2.3, 1.25, ActorMotion.ease(e.flat)) * f;
      if (f > 0.56) put('mound', 0, -0.12, 0, GRAVE.HL * 0.94, H, GRAVE.HW * 0.98);
      const q = e.pileAt();
      if (!e.done && e.pile > 0.02) put('pile', q[0], 0, q[1], 8 * e.pile, 2.4 * e.pile, 6 * e.pile);
      return;
    }
    if (e.dig > 0.02) {
      S.pit = [X, Z, Math.cos(e.ang), Math.sin(e.ang), L, W];
      put('pit', 0, 0.05, 0, L * 1.015, D, W * 1.015);
      if (e.fill > 0.01) put('fill', 0, -D + (D + 0.35) * e.fill, 0, L * 0.985, 1, W * 0.985);
      const p = Math.sqrt(e.pile);
      const q = e.pileAt();
      if (p > 0.1) put('pile', q[0], -0.1, q[1], 8.4 * p, 5.0 * p, 7.2 * p);
    }
  }
  /* yere düşen silah: sahibinin elinden savrulur, seker, yan yatar (js/physics3d.js Body) */
  // yerde kalan silah paslanır: ağın köşe renkleri pasa döner
  function rusty(m, k) {
    if (!k) return m; const R = [116, 66, 38], q = k > 1 ? 0.8 : 0.42, U = m.u8;
    for (let i = 0; i < m.count; i++) { const o = i * 32 + 24, j = q * (0.7 + 0.3 * ((i * 37 % 17) / 17)); for (let c = 0; c < 3; c++) U[o + c] += (R[c] - U[o + c]) * j; }
    return m;
  }
  function gunDrop3D(K, e, X, h, Z, t) {
    let b = e._b;
    if (!b) {
      const fly = e.age < 0.4, W = WEAPONS[e.w] || {}, L = W.kind === 'long' || W.kind === 'bow' ? 7 : 3.2;
      b = new Phys.Body(null, [L, 0.45, 0.7], [e.x, h + (fly ? 12 : 0.6), e.y], fly ? [rnd(-26, 26), rnd(18, 46), rnd(-26, 26)] : [0, 0, 0], fly ? [rnd(-5, 5), rnd(-7, 7), rnd(-5, 5)] : [0, 0, 0], { rot: [Math.PI / 2, -e.ang, 0], off: [L * 0.35, 0, 0], e: 0.22, f: 0.7 });
      b.life = 1e9; if (!fly) b.sleep = true;
      Phys.hide(e, '_b', b);
    }
    if (!b.sleep && b.f !== Phys.S.f) { b.f = Phys.S.f; b.step(Phys.S.dt); e.x = b.p[0]; e.y = b.p[2]; }
    const fire = ['long', 'pistol'].includes((WEAPONS[e.w] || {}).kind), worn = G.remWorn(e), mesh = meshFor((fire ? 'firearm|' : 'gear|') + e.w + (worn ? '|pas' + worn : ''), () => rusty(fire ? firearm(e.w) : D3.buildEquipment(e.w, false, false), worn)), B = K.bones();
    B.set(b.B.subarray(0, 16), 0); B[12] -= K.sc.OX; B[14] -= K.sc.OZ;
    if (mesh.boneMask > 1) for (let i = 1; i < 8; i++) B.copyWithin(i * 16, 0, 16);
    K.next(); K.out.push({ mesh, bones: B });
    // arada bir metalinde parıltı: yerdeki silah seçilsin
    const gl = Math.sin(t * 1.7 + e.id) - 0.94;
    if (gl > 0) Phys.bit({ x: e.x, y: h + 1.6, z: e.y, s: 1.2 + gl * 26, c: [1.6, 1.5, 1.2], a: gl * 14, k: 2, d: 0.02, g: 0, glow: 1 });
  }
  /* mezar kazan oyuncunun duruşu: kürek iki elin arasında; saplar, kaldırır, yana savurur; en sonda düz vurur */
  function buryPose(pose, B, lay) {
    const E = ActorMotion.ease, u = B.u || 0, r = (a, b) => E((u - a) / (b - a)), pat = B.ph === 'pat', side = B.ph === 'fill' ? 1 : 0;
    pose[4] = pose[5] = pose[6] = pose[7] = null;
    if (pat) {
      const up = r(0, 0.32) * (1 - r(0.34, 0.5));
      pose[2] = [0, -0.15, -0.36 + 0.16 * up]; pose[3] = [0, 0.1, 0.08]; pose[1] = [0, 0, -0.05];
      reach(pose, -1, [4.2 - 0.6 * up, 13.2 + 1.8 * up, -0.4]); reach(pose, 1, [7.0, 9.4 + 3.6 * up, 1.2]);
      B.roll = 0;
    } else {
      const dig = r(0, 0.24) * (1 - r(0.32, 0.52)), lift = r(0.32, 0.52) * (1 - r(0.86, 1)), toss = r(0.48, 0.62) * (1 - r(0.80, 1)), tw = side ? 1 - toss : toss;   // tw: sağdaki yığına dönüş
      B.roll = toss * 1.45;
      // kazarken önündeki çukura saplar, sağındaki yığına savurur; doldururken yığından alıp çukura döker
      pose[1] = [0, -0.34 * tw, -0.05 - 0.10 * dig]; pose[2] = [0.05 * lift, -0.86 * tw, -0.40 - 0.32 * dig + 0.20 * lift]; pose[3] = [0, 0.18 * tw, 0.10];
      reach(pose, -1, [3.3 + 1.4 * dig, 14.4 + 1.0 * dig - 0.5 * lift, 0.4 + 0.9 * toss]); reach(pose, 1, [6.0 - 0.4 * dig + 1.3 * toss, 10.4 - 1.5 * dig + 2.8 * lift, 2.5 - 2.0 * toss]);
      pose[8] = [0.07, 0, 0.18 + 0.12 * dig]; pose[9] = [0, 0, -0.32 - 0.22 * dig]; pose[10] = [-0.07, 0, -0.12]; pose[11] = [0, 0, -0.18 - 0.22 * dig];
    }
  }
  function buryShovel(K, B, P, W) {
    const a = M4.xform(B.subarray(80, 96), HAND_L), b = M4.xform(B.subarray(112, 128), HAND_R), x = V3.norm(V3.sub(b, a)), zz = V3.norm(V3.cross(x, [0, 1, 0])), y = V3.cross(zz, x), c = Math.cos(W.roll || 0), n = Math.sin(W.roll || 0);
    const y2 = V3.add(V3.mul(y, c), V3.mul(zz, n)), z2 = V3.cross(x, y2), k = 1.2, M = K.bones(); K.next();
    M.fill(0, 0, 16);
    for (let i = 0; i < 3; i++) { M[i] = x[i] * k; M[4 + i] = y2[i] * k; M[8 + i] = z2[i] * k; M[12 + i] = a[i] + x[i] * 2.4; }
    M[15] = 1;
    W.tip = [a[0] + x[0] * 16.5 + K.sc.OX, a[1] + x[1] * 16.5, a[2] + x[2] * 16.5 + K.sc.OZ];
    K.out.push({ mesh: meshFor('gear|shovel', () => D3.buildEquipment('shovel', false, false)), bones: M });
  }
  /* cesedi çeken oyuncu: eğilip iki bileğinden tutar, ağırlığını geri verip çeker, adım adım geri gider, sonunda savurur.
     Kollar bileklere ayrıca götürülür (haulGrip). Dönen değer kalçanın alçalması */
  const hauling = (B) => B && (B.ph === 'grab' || B.ph === 'drag' || B.ph === 'toss');
  function haulPose(pose, W) {
    const q = W.g.hb, k = W.bend || 0, low = 1 - q.up, w = W.step || 0, drag = W.ph === 'drag' ? 1 : 0, pull = q.pull || 0; let drop = 1e9;
    pose[1] = [0, 0, -0.12 * k]; pose[2] = [0, 0.05 * Math.sin(w) * drag, -(0.46 + 0.62 * low) * k + 0.20 * pull * drag]; pose[3] = [0, 0, (0.22 + 0.2 * low) * k - 0.12 * pull];
    pose[4] = [0.1, 0, 0.5 * k]; pose[6] = [-0.1, 0, 0.5 * k]; pose[5] = pose[7] = [0, 0, 0.35];
    for (const n of [0, 1]) {
      const p = w + n * Math.PI, s = Math.sin(p) * drag, up = Math.max(0, Math.cos(p)) * drag, a = (0.52 + 0.42 * low) * k + 0.30 * s + (n ? 0.16 : -0.10) * k * (1 - drag), b = -(0.92 + 0.62 * low) * k - 0.42 * up;
      pose[8 + n * 2] = [n ? -0.09 : 0.09, 0, a]; pose[9 + n * 2] = [0, 0, b]; pose[12 + n] = [0, 0, -(a + b) * 0.9]; drop = Math.min(drop, 8.35 - 4.2 * Math.cos(a) - 4.15 * Math.cos(a + b));
    }
    return drop;
  }
  /* çekilen gövdenin ayak bilekleri dünyada: [sol, sağ] (çeken kişiye göre) ve tutuşun gücü */
  function haulGrip(W, sc, scl) {
    const g = W.g, q = g.hb, h = haulLift(q, scl) + haulFloor(g, q, scl), sx = -q.dy * 1.85 * scl, sz = q.dx * 1.85 * scl, x = q.fx - sc.OX, z = q.fy - sc.OZ;
    const w = W.ph === 'grab' ? ActorMotion.ease(W.t / (GRAVE.GRAB * 0.42)) : W.ph === 'toss' ? 1 - ActorMotion.ease((g.lay - 0.40) / 0.16) : 1;
    return { w, left: [x - sx, h, z - sz], right: [x + sx, h, z + sz] };
  }
  const haulPhi = (q) => Math.asin(0.74 * q.up), haulLift = (q, scl) => (2.4 + 8.35 * Math.sin(haulPhi(q))) * scl;
  const haulFloor = (g, q) => G.world.groundZ(q.fx + q.dx * 6, q.fy + q.dy * 6) + (q.air || 0) - GRAVE.DEPTH * g.dig * (q.fall || 0);
  /* işi bekleyen kürek toprak yığınına saplı durur */
  function plantShovel(K, g) {
    const p = g.pileAt(), c = Math.cos(g.ang), s = Math.sin(g.ang), wx = g.x + c * p[0] - s * p[1], wz = g.y + s * p[0] + c * p[1], x = V3.norm([0.16 * c - 0.1 * s, -0.97, 0.16 * s + 0.1 * c]), zz = V3.norm(V3.cross(x, [c, 0, s])), y = V3.cross(zz, x), k = 1.2, M = K.bones(); K.next();
    M.fill(0, 0, 16); const t = [wx - K.sc.OX, G.world.groundZ(wx, wz) + 1.2, wz - K.sc.OZ];
    for (let i = 0; i < 3; i++) { M[i] = x[i] * k; M[4 + i] = y[i] * k; M[8 + i] = zz[i] * k; M[12 + i] = t[i] - x[i] * 14.1; }
    M[15] = 1;
    K.out.push({ mesh: meshFor('gear|shovel', () => D3.buildEquipment('shovel', false, false)), bones: M });
  }
  /* gömülen kişi: önce yattığı duruştan bilekleri kaldırılır, yerde sürüklenir (kolları başının üstüne açılır, başı arkada),
     savrulup çukurun dibine düşer; sonra çukurda sırtüstü yatar */
  const lieB = new Float32Array(224);
  function graveBody(K, e, mesh, fh, X, Z, scl) {
    const g = e.gr, sc = K.sc, B = K.bones(), q = g.lay < 1 ? g.hb : null, pose = POSE.lie(), arm = q ? q.arm : 0;
    if (q && !g.from3) {   // tutulduğu andaki duruş (bez bebek ya da hazır yatış), kişinin o anki yerine göre
      const r0 = e._rag, f3 = g.from3 = new Float32Array(224);
      if (r0) { r0.write(f3, 0, 0, 0); for (let i = 0; i < 14; i++) { f3[i * 16 + 12] -= e.x; f3[i * 16 + 14] -= e.y; } }
      else { const back = (e.ang || 0) + Math.PI, rt = M4.mul(M4.translate(0, fh, 0), M4.mul(M4.rotY(-back), M4.scale(scl, scl, scl))), T = new Float32Array(24 * 16); skelPose(LIVE_SK, stillBody, rt, T); f3.set(T.subarray(0, 224)); }
      Phys.drop(e); g.at3 = [e.x, e.y];
    }
    pose[4] = [0.1 + 2.35 * arm, 0, 0.62 - 0.5 * arm]; pose[6] = [-pose[4][0], 0, pose[4][2]]; pose[5] = [0, 0, 1.35 - 1.0 * arm]; pose[7] = [0, 0, 1.35 - 0.85 * arm];
    let a = g.ang + (g.turn || 0), ox, oz, h;
    if (q) {
      const f = haulPhi(q), sw = Math.sin((g.body === e && g.by && g.by.bury && g.by.bury.step) || 0);
      a = Math.atan2(-q.dy, -q.dx); pose[8] = [0.05, 0, f]; pose[10] = [-0.05, 0, f + 0.04]; pose[9] = [0, 0, -0.10 * q.up]; pose[11] = [0, 0, -0.16 * q.up];
      pose[2] = [0, 0.06 * sw * q.up, -0.05]; pose[3] = [0, 0.4 + 0.25 * sw * q.up, -0.12]; pose[4][0] += 0.10 * sw * arm; pose[6][0] += 0.10 * sw * arm;
      const n = (9.4 - 8.35 * Math.cos(f)) * scl; ox = q.fx - q.dx * n; oz = q.fy - q.dy * n; h = haulFloor(g, q) + 2.4 * scl;
    } else { ox = g.x + Math.cos(a) * 12.4 * scl; oz = g.y + Math.sin(a) * 12.4 * scl; h = G.world.groundZ(g.x, g.y) - GRAVE.DEPTH * g.dig + 2.4; }
    skelPose(LIVE_SK, pose, M4.mul(M4.translate(ox - sc.OX, h, oz - sc.OZ), M4.mul(M4.rotY(-a), M4.mul(M4.rotZ(Math.PI / 2), M4.scale(scl, scl, scl)))), B); K.next();
    if (q && q.k < 1) {
      lieB.set(g.from3);
      for (let i = 0; i < 14; i++) { lieB[i * 16 + 12] += g.at3[0] - sc.OX; lieB[i * 16 + 14] += g.at3[1] - sc.OZ; }
      Phys.mixBones(lieB, B, q.k, LIVE_SK.piv, 14);
    }
    K.out.push({ mesh, bones: B, blink: 1 });
  }
  // tente yağmurda ve karda kapanır; bazı otomobiller hep kapalı gezer
  const carOpen = (e) => { const v = G.envCache || {}; return !((v.rain || 0) > 0.12 || (v.snow || 0) > 0.12) && (e.mine || e.rider === G.player || e.id % 3 !== 0); };
  /* duruşu iki karede bir hesaplanabilecek kişi: ayakta duran ya da yürüyen, eline bir şey yapmayan, uzaktaki kasabalı. Düşen, vuran,
     binen, bağlı, taşıyan ve yakındaki her karede hesaplanır */
  const RFH = { l: 1, r: 1 };
  function lazyPose(c, P) {
    const e = c.e, s = c.st;
    return !!e && e.kind === 'npc' && !e.dead && !e.mounted && !e.fall && !e.rise && !e.die && !e.collapse && !e.hop && !e.held && !e.act3 && e.state !== 'downed' && !e.child &&
      !Reflex.busy(e) && !s.riding && !s.lying && !s.dead && !s.tied && !s.lasso && !s.swing && !s.kneel && !s.ground && !s.act && !s.hold && s.rope == null && s.sit === undefined &&
      Math.abs(e.x - P.x) + Math.abs(e.y - P.y) > 90;
  }
  function actors(g, sc, t) {
    const lazyOK = (Touch.on || g.busy) && !(D3.film && D3.film.on);
    const out = [], P = g.player, W = g.world;
    let pi = 0;
    const bones = () => S.pool[pi] || (S.pool[pi] = new Float32Array(24 * 16)), next = () => pi++;
    const K = { out, bones, next, sc, hb: new Map(), saddles: new Map(), wagons: new Map() };
    S.pit = null; S.loads.length = 0; S.glass = S.glass || []; S.glass.length = 0; S.straps = S.straps || []; S.straps.length = 0;
    if (g.fishing) g.fishing.tip = null;
    P._muzzle3D = null; S.lamp = null;
    const boat = g.skiff;
    if (Number.isFinite(boat?.x) && Math.abs(boat.x-P.x) < g.vw+80 && Math.abs(boat.y-P.y) < g.vh*2+80) rowboat(K,boat,t);
    // ağı bu karede kurulamayan (meshFor lazy) atların sahipleri: binicileri de bu karede çizilmez (eyersiz binici görünmesin)
    const skipH = S.skipH || (S.skipH = new Set());
    skipH.clear();
    // yananlar: çizilen modele kömürleşme işlenir, alevin yerleri kemiklerden toplanır (js/blazeview.js)
    let bE = null, bK = '', bN = 0; const seal = () => { if (bE && out.length > bN) Blaze.mark(bE, bK, out, bN, sc); bE = null; }; Blaze.begin();
    for (const c of S.cap) { const nA = out.length; try {   // birinin çizimi hata verirse yalnız o atlanır
      seal(); { const q = c.k === 'animal' ? c.a : c.e; if (q && (q.fire || q.char > 0.02) && (c.k === 'animal' || c.k === 'wagon' || c.k === 'car' || c.k === 'h' && (q === P || q.kind === 'npc') || c.k === 'horse' && q.kind === 'horse')) { bE = q; bK = c.k; bN = out.length; } }
      let wx = c.x, wy = c.y, scl = 1, rot = 0;
      if (c.M) { const M = c.M; wx = M.a * c.x + M.c * c.y + M.e + S.x0; wy = M.b * c.x + M.d * c.y + M.f + S.y0; scl = Math.hypot(M.a, M.b) || 1; rot = Math.atan2(M.b, M.a); }
      let X = wx - sc.OX, Z = wy - sc.OZ, ang = (c.ang || 0) + rot;
      // oyuncu bir yere geçiyor: konumu oradadır, görüntüsü yürür ya da adım atar (js/juice.js stepFrom)
      let SA = c.k === 'h' && c.e === P && P.stepA || null, su = 0;
      if (SA) { su = (t - SA.t0) / SA.dur; if (su < 0 || su >= 1 || P.riding || P.mountAnim || dist2(P.x, P.y, SA.x, SA.y) > 95 * 95) { P.stepA = SA = null; } else if (SA.k === 'walk') {
        const to = Math.atan2(wy - SA.y, wx - SA.x), x1 = wx, y1 = wy, q = su < 0.85 ? su / 0.85 : 1; wx = lerp(SA.x, x1, q); wy = lerp(SA.y, y1, q); X = wx - sc.OX; Z = wy - sc.OZ; ang = su < 0.75 ? to : to + angDiff(to, ang) * ActorMotion.ease((su - 0.75) / 0.25);
        c.st = Object.assign({}, c.st, { sit: undefined, chair: false, mv: q < 1 ? 0.95 : 0 });
      } }
      // canlı dört ayaklı: zemini yumuşatılmış izler (js/physics3d.js ride); eğimi ve boyu buradan
      const hoof = c.k === 'horse' && !c.st.dead ? c.e || c.look || c : c.k === 'animal' && !c.a.dead && !c.a.bound ? c.a : null, rd = hoof && Phys.ride(hoof, c.k === 'horse' && hoof.kind !== 'horse' && (wy - hoof.y) * Math.cos(ang) - (wx - hoof.x) * Math.sin(ang) > 0 ? 'horseR' : 'horse', wx, wy, ang, 7, 4, (x, y) => W.groundZ(x, y));
      const terrainZ = rd ? rd.y : c.k === 'h' ? fz(wx, wy) : W.groundZ(wx, wy);
      // telefonda ve kalabalıkta: uzaktaki kasabalının iskeleti iki karede bir hesaplanır, aradaki karede son duruşu yeni yerine
      // taşınır. Kimin hangi karede hesaplanacağı kimliğindendir: yük karelere eşit dağılır
      const LZ = lazyOK && c.k === 'h' && lazyPose(c, P) ? c.e : null, keep = LZ && S.lazy.get(LZ), n0 = out.length;
      const wait = g.busy ? 3 : 2;   // yoğun anda üç karede bir
      if (keep && (S.frames + LZ.id) % wait && S.frames - keep.f < wait && keep.ox === sc.OX && keep.oz === sc.OZ) {
        const B = bones(), dx = X - keep.x, dy = terrainZ - keep.h, dz = Z - keep.z; next(); B.set(keep.B);
        for (let i = 12; i < 14 * 16; i += 16) { B[i] += dx; B[i + 1] += dy; B[i + 2] += dz; }
        keep.mesh.used = S.frames; out.push({ mesh: keep.mesh, bones: B, blink: keep.blink }); continue;
      }
      // dört ayaklı yamaca uyar: boyuna tam eğilir, enine yarısı kadar yatar (kalanını bacakları karşılar)
      const slopeTilt = () => rd ? [rd.pitch, rd.roll * 0.55] : [Math.atan(W.gradeAt(wx, wy, ang)), Math.atan(W.gradeAt(wx, wy, ang + Math.PI / 2)) * 0.55];
      const slopeRoot = (q = slopeTilt()) => M4.mul(M4.rotY(-ang), M4.mul(M4.rotZ(q[0]), M4.rotX(-q[1])));
      if (c.k === 'h') {
        const fh = terrainZ;   // iki katlı yapıda merdiven ve üst kat
        const st = c.st, L = humanLook(c.look || {}, st, c.e === P ? g.age : c.e?.age);
        if (st.car && c.e && c.e.motor && !carOpen(c.e)) L.hat = 'none';   // tentenin altında şapka çıkarılır
        // Seçim çark kapanınca değişir. Özel animasyonlar bitince eldeki nesne geri gelir.
        const work = c.e === P && UI.workTarget && UI.wActs(UI.workTarget)[0]?.toolId;
        const canHold = c.e === P && !P.carry && !P.lift && !P.lower && !P.mountAnim && !P.lastFall && !P.rise &&
          !P.yank && !P.bash && !st.act && !st.hold && !st.lying && !st.dead && !st.car && st.sit === undefined &&
          !(boat?.aboard && boat.speed > .3) && (!st.kneel || work);
        let held = canHold ? work || P.heldTool || P.weapon : null;
        let lantern = c.e === P && (P.lantern || held === 'lantern') && P.has('lantern') &&
          !st.dead && !st.lying && !st.car && !P.mountAnim;
        if (held === 'lantern') held = null;
        const toss = c.e === P && P.tossAt !== undefined ? t - P.tossAt : 9;   // dinamit atışı (js/models3d.js tossPose)
        if (toss >= 0 && toss < 0.72) { st.toss = toss; st.wk = 'throw'; }
        if (c.e && c.e.molA) { const u = c.e.molA.go ? t - c.e.tossAt : -1; st.wk = 'throw'; st.aim = true; st.hasGun = false; if (u >= 0) st.toss = Math.min(0.719, u); }   // molotof atan haydut (js/firetools.js)
        if (toss >= 0 && toss < 0.10) held = P.tossId || 'dynamite'; else if (toss < 0.62 && WEAPONS[held]?.throw) held = null;   // yenisi, kol toparlanınca ele gelir
        // yakın dövüş (js/strike.js): gard ve vuruş; silah elde kalır, nişan ve eylem kolları karışmaz
        const SK = c.e && c.e._stk && !st.lying && !st.dead && !st.reload && !st.act && !st.kneel && st.sit === undefined && !(c.e === P && (P.carry || P.mountAnim)) && !c.e.hop && st.wk !== 'throw' ? Strike.sample(c.e, t, st.mv || 0) : null;
        if (SK) { st.aim = false; st.swing = 0; }
        if (held === 'fists' || (st.swing && held !== 'knife' && held !== 'torch' && !(toss < 0.10)) || (WEAPONS[held]?.item && !P.has(held) && !(toss < 0.10)) ||
            (held === 'lasso' && (P.rope || st.aim || g.projs.some(p =>
              p.owner === P && (p.type === 'lasso' || p.type === 'lassoback'))))) held = null;
        // silah değiştirirken: önce eldeki yerine konur, sonra yenisi çekilir (js/gunplay.js)
        const SW = c.e === P ? Gunplay.swap(P, t, held, !!canHold && !work && !(toss < 0.72) && st.rope == null && !(held === null && P.weapon !== 'fists')) : null;
        let gunOld = null; if (SW && SW.id !== held) { if (Gunplay.kind(SW.id)) { gunOld = SW.id; held = null; } else held = SW.id; }
        const gun = held && (P.W?.kind === 'pistol' || P.W?.kind === 'long') && held === P.weapon;
        const age = gun && P.gunShot?.weapon === P.weapon ? t - P.gunShot.t : Infinity;
        const firing = age >= 0 && age < 0.18;
        if (gun && !(SK && SK.hit) && (P.rsAim || firing) && (!st.reload || firing)) {
          st.aim = true;
          if (firing && !P.aiming && !P.rsAim) ang = P.gunShot.ang;
        }
        // yüzdeki mendil ya da çuval bez fiziğiyle; takarken ve çıkarırken iki el kenarından tutup çeker
        const MA = c.e === P ? maskState(P, L, t) : c.e && c.e.asP ? maskAsP(P, L) : L.mask && c.e && c.e !== P && !st.lying && !st.dead && Math.abs(c.e.x - P.x) < 300 && Math.abs(c.e.y - P.y) < 300 ? { kind: L.mask, up: 1, w: 0 } : null;
        if (MA) { L.cloth = true; if (MA.kind === 'sack' && MA.up > 0.8) L.hood = true; }   // çuvalın altında saç kabarıklığı kalmaz
        const inHand = gun ? held : gunOld;
        if (inHand && WEAPONS[inHand].kind === 'long') L.backGun = false;
        if (inHand && WEAPONS[inHand].kind === 'pistol') L.gun = false;
        const fishing = c.e === P && st.hold === 'rod' && g.fishing;
        if (fishing) L.rod = false; // dynamic rod replaces the rigid NPC prop
        const rotS = c.e && c.e.dead && c.e.rot && c.e !== P ? g.rotStage(c.e) : 0; if (rotS) L.rot = rotS;   // js/remains.js
        const key = liveKey(c.e, L);
        // görünüşü değişen (maske, şapka, giysi) kişinin yeni modeli parça parça kurulur; hazır olana kadar eskisi çizilir
        const om = c.e && lastMesh.get(c.e), old = om && S.meshes.get(om.key) === om ? om : null; let mesh = meshFor(key, () => D3.humanSteps(L, true), c.e !== P || !!old);
        if (mesh) { if (c.e && om !== mesh) lastMesh.set(c.e, mesh); } else if (old) { mesh = old; mesh.used = S.frames; }
        if (!mesh || (c.e && c.e !== P && skipH.has(c.e))) continue;
        const ph = ((c.e && c.e.id) || 0) * 1.7;
        const actor = c.e;
        if (actor && actor.gr && (actor.gr.lay > 0 || actor.gr.hb) && !actor.held && (actor.gr.body === actor || actor.remove)) { graveBody(K, actor, mesh, fh, X, Z, scl); continue; }   // sürükleniyor ya da mezarda
        const digs = actor && actor.bury && actor.bury.w >= 1 ? actor.bury : null;
        const hands = digs && (hauling(digs) || digs.ph === 'go' || digs.ph === 'back');   // kürek elinde değil
        if (digs) {   // mezar başında: kürekle çalışır ya da kişiyi bileklerinden çeker (js/groundwork.js)
          held = null; st.kneel = null; st.ground = null; st.hold = null;
        }
        const person = actor && (actor === P || actor.kind === 'npc') && !actor.held && !actor.hop;
        const fell = person && actor === P ? Juice.playerDrop(P) : person ? actor.collapse || actor.die : null;
        if (person) {
          // düşen, bayılan ya da ölen kişi: gövdeyi fizik taşır (js/physics3d.js)
          const state = actor.fall ? (actor.fall.delay > 0 ? null : 'fall') : fell ? 'drop' : actor.rise ? null : actor.state === 'downed' || actor.dead ? 'lie' : null;
          const R = Phys.person(actor, actor.rise ? 'rise' : state, { soft: fell && fell.soft, dir: fell ? fell.dir ?? actor.ang : 0 });
          if (R && !actor.rise) {
            const B = bones(), out2 = actor.state === 'downed' || (fell && fell.mode === 'faint');
            R.write(B, sc.OX, sc.OZ, out2 && R.t > 0.8 ? Math.sin(t * 2.45 + ph) : 0); next();
            out.push({ mesh, bones: B, blink: ActorMotion.ease((R.t - 0.25) / 0.3) });
            continue;
          }
        }
        if (person && !actor.fall) {
          const drop = fell;
          const rise = actor.rise?.fromDown ? actor.rise : null;
          if (drop || rise || actor.state === 'downed' || actor.dead && st.dead) {
            const u = drop ? 1 - drop.k0 * (1 - clamp(drop.t / drop.dur, 0, 1)) :
              rise ? 1 - clamp(rise.t / rise.dur, 0, 1) : 1;
            const back = (drop?.dir ?? rise?.a0 ?? actor.ang) + Math.PI;
            const face = drop && Number.isFinite(drop.face)
              ? drop.face + angDiff(drop.face, back) * ActorMotion.ease(u / 0.64) : back;
            const unconscious = actor.state === 'downed' || drop?.mode === 'faint' || rise;
            const clock = drop?.mode === 'faint' ? drop.t : t;
            const breath = unconscious ? Math.sin(clock * 2.45 + ph) : 0;
            const pose = u === 1 && !unconscious ? stillBody : POSE.collapse(u, drop?.soft, !!rise, breath);
            const root = M4.mul(M4.translate(X, fh, Z), M4.mul(M4.rotY(-face), M4.scale(scl, scl, scl)));
            const B = bones();
            skelPose(LIVE_SK, pose, root, B); next();
            if (rise) Phys.riseMix(actor, B, sc.OX, sc.OZ, LIVE_SK.piv);
            const blink = ActorMotion.ease((u - (rise ? 0.78 : 0.25)) / 0.19);
            out.push({ mesh, bones: B, blink });
            continue;
          }
        }
        const mount = c.e === P ? P.riding || P.mountAnim?.h : c.e;
        const veh = mount && mount.kind === 'wagon';
        const hop = c.e && (c.e.mountAnim || c.e.hop);
        const mounting = hop && !(hop.wk > 0), wag = mounting && hop.h && hop.h.kind === 'wagon' ? hop.h : null;   // wag: arabaya ya da otomobile biniyor, iniyor
        const saddle = !veh && !wag && (st.riding || mounting) && K.saddles.get(mount);
        // ayağı yere değmeyen (yüzen) kişi diz çökmez, eğilmez: yıkanma ve su içme yüzerken yapılır (dunk)
        const wdep = !st.riding && !mounting && !st.lying && !st.dead && st.sit === undefined && !fh && !(c.e === P && boat?.aboard) ? W.waterDepth(wx, wy) / scl : 0;
        let dunk = null;
        if ((st.kneel || st.ground) && Swimming.blend(wdep, 17) > 0.12) { dunk = st.ground && st.ground.wq !== undefined ? st.ground : null; st.kneel = null; st.ground = null; }
        const motion = ActorMotion.sample((veh ? c.look : c.e) || c.look || c, 'human', t, wx, wy, ang, st, g.timeScale || 1);
        ang = motion.ang;
        let low = null, kw = 0, pose, y = 0, lie = false, ck = 0, seatRoot, grip = 0, hold = null;   // hold: iki elin tutunduğu yerler (direksiyon, dizgin, kürek)
        // Kollar nişana yumuşak geçer, nişan doğrultusu ve tetik aynı karede yanıt verir.
        if (c.e === P) {
          const dtGun = clamp(t - (motion.gunTime ?? t), 0, .12);
          motion.gunTime = t;
          if (!gun || (SK && SK.hit) || (st.reload && !firing)) motion.raise = 0;
          else if (firing) motion.raise = 1;
          else motion.raise = clamp((motion.raise || 0) + dtGun * (st.aim ? 10 : -8), 0, 1);
        }
        // kasabalının silahı: çeker, nişan alır, doldurur, yerine koyar
        const GP = c.e && c.e !== P && c.e.kind === 'npc' && c.e.weapon && !SK && !st.lying && !st.dead && !c.e.act3 && !mounting && !c.e.bound && !st.tied && !st.lasso && !c.e.prop3 && st.wk !== 'throw' ? Gunplay.npc(c.e, st, t) : null;
        if (GP && GP.on) st.aim = false;
        const gk = gun ? P.W.kind : GP && GP.hand ? GP.kind : null, RL = st.reload && !st.act && !SK ? Gunplay.reload(st.reload) : null;
        const lift = gun ? ActorMotion.ease(motion.raise) * (SW ? 1 - SW.w : 1) : GP ? GP.lift : 0;
        const rfx = c.e && !c.e.act3 && !st.lying && !st.dead && (c.e.rf || c.e.rs || c.e.handsT > 0) ? c.e : null;
        const kick = firing ? 1 - ActorMotion.ease(age / .18) : GP && c.e.shotAt <= t && t - c.e.shotAt < .18 ? 1 - ActorMotion.ease((t - c.e.shotAt) / .18) : 0;
        const activity = !st.aim && !st.hold && !st.reload && !st.kneel && !st.lying && !mounting && Juice.activity(st);
        const handsFree = !SK && !SW && !(GP && GP.on) && !lantern && !held && !lift && !st.aim && !activity && !st.hold && !st.reload && !st.swing && st.rope == null;
        // jest: gövdeyle oynanır, eller sonra yerine gider (js/gestures.js)
        const GS = st.lying || st.dead || mounting || st.reload || SK || (c.e && c.e.act3) ? null : st.act && Gest.ACT[st.act.k] ? Gest.act(st.act) : handsFree && st.anim ? Gest.sample(st, ph) : null;
        const TW = c.e === P && work && held === work ? Gest.tool(work, UI.workT) : null;   // kazma, kürek
        if (st.lying || st.dead) {
          pose = POSE.lie(); lie = true;
          if (st.sleep !== undefined) pose.t = { 2: [0.19 * st.sleep, 0, 0] };
          if (st.writhe) POSE.writhe(pose, t, ph, st.writhe);
        } else if (wag) {
          // basamaklara basarak çıkar ya da iner (js/boarding.js)
          const kind = hop.cab ? 'cabin' : Board.kindOf(wag), car = kind === 'car', rig = car ? carRig(K, wag) : wagonRig(K, wag), u = clamp(hop.t / hop.dur, 0, 1), k = hop.on ? u : 1 - u;
          const gx = c.e === P ? (hop.on ? hop.fx : hop.tx) : hop.on ? hop.sx : c.e.x, gy = c.e === P ? (hop.on ? hop.fy : hop.ty) : hop.on ? hop.sy : c.e.y;
          const from = M4.xform(M4.invert(rig.body), [gx - sc.OX, W.groundZ(gx, gy) - Math.min(8, W.waterDepth(gx, gy)), gy - sc.OZ]);
          let seat, sitP, end;
          if (car) { const [sx, sy, sz] = P3.carSeat(CAR_K), SW = P3.carWheel(CAR_K), rim = (a) => V3.add(SW.c, V3.add(V3.mul(SW.u, Math.cos(a) * SW.R), V3.mul(SW.v, Math.sin(a) * SW.R))); seat = [sx, sy, -sz]; sitP = POSE.drive(t, ph); end = { left: rim(-1.15), right: rim(1.15) }; }
          else if (hop.cab) { seat = from; sitP = { t: { 1: [0, 0, 0] } }; }
          else { const S0 = wag.seat, dx = S0.x - wag.bx, dz = S0.y - wag.by, ca = Math.cos(wag.bang), sa = Math.sin(wag.bang); seat = [dx * ca + dz * sa, (wag.stage ? 8.6 : 6.7) * WAGON_K + 4, dz * ca - dx * sa]; sitP = POSE.coach(t, ph, 0); end = { left: [seat[0] + 5.1, seat[1] + 9.3, seat[2] - 1.5], right: [seat[0] + 5.1, seat[1] + 9.0, seat[2] + 1.5] }; }
          const q = Board.pose(t, ph, k, kind, hop.side || (from[2] >= 0 ? 1 : -1), from, seat, sitP, end);
          pose = q.p; seatRoot = M4.mul(M4.mul(rig.body, M4.translate(q.at[0], q.at[1], q.at[2])), M4.rotY(-q.yaw)); ang = wag.bang + q.yaw;
          hold = Object.assign(q.hold, { frame: rig.body, fix: 1, kl: q.hold.wl, kr: q.hold.wr, reins: !car && !hop.cab && k > 0.93 ? wag : null, wave: 0 });
        } else if (mounting && saddle) {
          // ayak üzengide, iki el eyer kaşında; bacak sağrının üstünden geçer (js/rider.js mount)
          const u = clamp(hop.t / hop.dur, 0, 1), k = hop.on ? u : 1 - u, face = saddle.ang;
          const groundX = hop.h ? (hop.on ? hop.fx : hop.tx) : hop.on ? hop.sx : c.e.x, groundY = hop.h ? (hop.on ? hop.fy : hop.ty) : hop.on ? hop.sy : c.e.y;
          const foot = Math.min(10, W.waterDepth(groundX, groundY)), side = (groundY - mount.y) * Math.cos(face) - (groundX - mount.x) * Math.sin(face) < 0 ? -1 : 1;
          const from = M4.xform(M4.invert(saddle.body), [groundX - sc.OX, W.groundZ(groundX, groundY) - foot, groundY - sc.OZ]);
          const q = Rider.mount(t, ph, k, side, from, Rider.ride(t, saddle.motion, { ph, id: c.e.id, hero: c.e === P, busy: 1 }));
          pose = q.p; grip = handsFree ? q.grip : 0;
          const turn = angDiff(face, hop.fa === undefined ? face : hop.fa) * (1 - ActorMotion.ease(k / 0.26)) * (hop.on ? 1 : 0);
          seatRoot = M4.mul(M4.mul(saddle.body, M4.translate(q.at[0], q.at[1], q.at[2])), M4.rotY(-turn)); ang = face + turn;
        } else if (mounting) {
          // 2B sıçrama ekran ekseninde yapılır. 3B'de hareketi eyer ve
          // zemin arasında kur, ekrandaki kaymayı dünya konumuna ekleme.
          const u = clamp(hop.t / hop.dur, 0, 1), k = hop.on ? u : 1 - u;
          const weight = ActorMotion.ease(k), arc = Math.sin(Math.PI * weight);
          const face = saddle ? saddle.ang : hop.h ? hop.h.ang : hop.ha;
          const groundX = hop.h ? (hop.on ? hop.fx : hop.tx) : hop.on ? hop.sx : c.e.x;
          const groundY = hop.h ? (hop.on ? hop.fy : hop.ty) : hop.on ? hop.sy : c.e.y;
          const hx = hop.h ? hop.h.x : hop.hx, hy = hop.h ? hop.h.y : hop.hy;
          const side = (groundY - hy) * Math.cos(face) - (groundX - hx) * Math.sin(face) < 0 ? -1 : 1;
          const sink = horseSink(W.waterDepth(hx, hy), t);
          const foot = Math.min(10, W.waterDepth(groundX, groundY));
          const seat = saddle ? M4.xform(saddle.body, [-0.45, 18.4, 0]) :
            [hx - sc.OX - 0.45 * Math.cos(face), W.groundZ(hx, hy) + 18.4 - sink, hy - sc.OZ - 0.45 * Math.sin(face)];
          const sideStep = 2.2 * side * arc;
          X = lerp(groundX - sc.OX, seat[0], weight) - Math.sin(face) * sideStep;
          Z = lerp(groundY - sc.OZ, seat[2], weight) + Math.cos(face) * sideStep;
          y = lerp(W.groundZ(groundX, groundY) - foot, seat[1], weight) - fh + 2.1 * arc;
          ang += angDiff(ang, face) * ActorMotion.ease((k - 0.12) / 0.65);
          const gait = saddle && saddle.motion;
          const ride = POSE.ride(t, gait ? gait.mv : 0, ph, gait ? gait.phase : 0, gait ? gait.turn : 0, saddle ? saddle.pitch : 0);
          pose = POSE.mount(t, ph, k, side, ride);
          if (saddle && handsFree) grip = ActorMotion.ease((k - 0.48) / 0.42);
        } else if (st.riding && (st.car || (mount && mount.motor))) {
          // direksiyonda: iki el simitte (nişan alırken sol el), ayaklar pedallarda; gövde aracın yaylarıyla birlikte
          const rig = carRig(K, mount), q = rig.sus || {}, [sx, sy, sz] = P3.carSeat(CAR_K), SW = P3.carWheel(CAR_K);
          const twist = clamp(angDiff(mount.bang, ang), -1.9, 1.9), turn = clamp(rig.steer * WHEEL_TURN, -1.7, 1.7) * 0.62;
          pose = POSE.drive(t, ph, rig.steer * (1 - Math.min(1, Math.abs(twist))), -(q.pitch || 0) * 1.6, -(q.roll || 0) * 1.2, mount.vf !== undefined && mount.acc < 0 ? 1 : 0);
          pose[2][1] -= twist * 0.78; pose[3][1] -= twist * 0.22;
          seatRoot = M4.mul(rig.body, M4.translate(sx, sy, -sz));
          const rim = (a) => V3.add(SW.c, V3.add(V3.mul(SW.u, Math.cos(a) * SW.R), V3.mul(SW.v, Math.sin(a) * SW.R)));
          const bk = Rider.motor(pose, mount, t);   // geri: omzunun üstünden arkaya bakar, sağ el yandaki koltukta
          hold = { frame: rig.body, left: rim(-1.15 + turn), right: bk > 0.001 ? V3.lerp(rim(1.15 + turn), [sx - 2.4, sy + 11.4, -sz + 7.6], bk) : rim(1.15 + turn), wl: 1, wr: 1 };
        } else if (st.riding) {
          if (veh) {
            // arabanın oturağında: iki elinde dizgin; yolcu oturağın kenarına tutunur
            const rig = wagonRig(K, mount), q = mount._sus || {}, dx = wx - mount.bx, dz = wy - mount.by, ca = Math.cos(mount.bang), sa = Math.sin(mount.bang);
            const drives = c.look && (mount.driver ? c.look === mount.driver.look : mount.rider === P), twist = clamp(angDiff(mount.bang, ang), -1.9, 1.9);
            const X0 = dx * ca + dz * sa, Z0 = dz * ca - dx * sa, Y0 = (mount.stage ? 8.6 : 6.7) * WAGON_K + 4;
            pose = POSE.coach(t, ph, mount.mv || 0, -(q.pitch || 0) * 1.5, -(q.roll || 0) * 1.2);
            pose[2][1] -= twist * 0.78; pose[3][1] -= twist * 0.22;
            { const R = rig.road, n = (o) => Math.hypot(R[o], R[o + 1], R[o + 2]) || 1; tiltTorso(pose, Math.asin(clamp(R[1] / n(0), -1, 1)) * 0.85, Math.asin(clamp(R[9] / n(8), -1, 1)) * 0.7); }
            seatRoot = M4.mul(rig.body, M4.translate(X0, Y0, Z0));
            const D = Rider.coach(pose, mount, t, ph, drives);
            hold = { frame: seatRoot, left: D.l, right: D.r, wl: D.wl, wr: D.wr, reins: drives ? mount : null, wave: D.wave };
          } else {
            const gait = saddle ? saddle.motion : mount || {};
            pose = Rider.ride(t, gait, { ph, id: c.e ? c.e.id : 0, hero: c.e === P, aim: st.aim || lift > 0.3, busy: !handsFree, pitch: saddle ? saddle.pitch : 0, rear: saddle ? saddle.rear : 0, shy: gait.sh || 0, shySide: gait.sd || 0 });
            y = 18.4;
            if (saddle) {
              // Kalça ve bacaklar eyerle döner. Baş ve omuzlar bağımsız bakabilir.
              seatRoot = M4.mul(saddle.body, M4.translate(-0.45, y, 0));
              const twist = clamp(angDiff(saddle.ang, ang), -1.55, 1.55);
              const H = pose.H, bodyTurn = handsFree ? 0.25 : 0.78;
              hold = { frame: saddle.body, left: H.left, right: H.right, wl: 1, wr: 1, horse: saddle, two: H.two, slack: H.slack };
              pose[2][1] -= twist * bodyTurn; pose[3][1] -= twist * (1 - bodyTurn);
              if (saddle.tilt) {
                // yokuş: at eğilir, binici dengesini korur. Çıkarken üzengiye basıp öne, inerken geriye yaslanır, yandan
                // eğimde dik kalır; hızlanırken geride kalır, sert duruşta öne savrulur
                const h = mount && mount.kind === 'horse' ? mount : null, acc = h && h.rider === P ? h.acc || 0 : 0;
                const jerk = Phys.on ? Phys.spring(motion, 'rj', clamp(-acc * 0.0008, -0.10, 0.18), 1.7, 0.42, Phys.S.dt) : 0;
                rideBalance(pose, saddle.tilt[0], saddle.tilt[1], jerk);
              }
            }
          }
        } else {
          const m = motion, walking = ActorMotion.ease((m.mv + m.pivot) / 0.38);
          pose = POSE.stand(t, ph);
          if (walking) pose = POSE.mix(pose, POSE.walk(m.phase, m.mv, m.turn, m.pivot, st.gait, !m.kneel), walking);
          ck = ActorMotion.ease(m.crouch);
          if (ck) pose = POSE.mix(pose, POSE.crouch(t, ph, m.phase, m.mv, !!st.cower), ck);
          if (st.cower && ck && c.e) Reflex.cower(pose, c.e, ck);
          if (st.kneel === 'loot') m.lootQ = st.kneelQ || 0;
          else if (!m.kneel || st.kneel) m.lootQ = null;
          if (m.kneel) {
            low = m.low && LowPose.KINDS.has(m.low.k) ? LowPose.blend(m, LowPose.make(m.low, t, ph, m), t) : null; kw = low && low.w !== undefined ? low.w : ActorMotion.ease(m.kneel);   // dua, zar, kilit (js/lowpose.js)
            pose = POSE.mix(pose, low ? low.p : m.lootQ != null ? POSE.loot(m.lootQ) : POSE.kneel(), kw, low ? LIVE_SK.n : 12);
          }
          if (m.shiftX || m.shiftY) {
            const shift = 1 - ActorMotion.ease(m.seat / 0.55);
            X += m.shiftX * shift; Z += m.shiftY * shift;
          }
          if (m.seat) {
            const an = st.anim, arms = an === 'piano' ? 'piano' : an === 'eat' || an === 'cards' || an === 'read' ? 'table' : 'lap';
            const o = W.obj[(wy >> 4) * WW + (wx >> 4)];
            y = ActorMotion.ease(m.seat) * (!m.chair ? -3.45 : st.lift ? st.lift : o === O.STOOL ? 1.8 : o === O.SOFA ? 0.8 : 0);
            pose = POSE.lower(pose, POSE.sit(t, ph, arms), m.seat, m.chair);
          }
          if (c.e && !low && !m.seat && (c.e.fire || c.e === P && (P.shield || P._sh > 0.1))) Blaze.arms(pose, c.e, ang, t, ph);   // kolları savrulur, yüzünü sıcaktan korur (js/blazeview.js)
          m.fs = 0; if (SK && !low && !m.seat && !m.kneel) Strike.body(pose, SK, m);
          if (GS) Gest.body(pose, GS, m.seat > 0.4 || m.kneel > 0.4);
          const CH = actor === P && Woodcutting.swing(); if (TW || CH) { Gest.body(pose, CH ? Gest.chop(CH.up) : TW, m.seat > 0.4 || m.kneel > 0.4); m.fs = 0.8; }
          if (rfx) Reflex.body(pose, c.e, ang, { low: m.seat > 0.4 || m.kneel > 0.4 });   // irkilme, vuruş, sendeleme: ayaklar yerinde kalır (js/reflex.js)
          if (st.ground) {
            POSE.ground(pose,st.ground);
            POSE.plant(pose,m,y,scl,st.ground);
          } else if (m.kneel < 1) {
            if (!m.kneel) {
              const grade = m.seat ? 0 : W.gradeAt(wx, wy, ang);
              const cross = m.seat ? 0 : clamp(W.gradeAt(wx, wy, ang + Math.PI / 2), -0.6, 0.6);
              // çıkarken öne, inerken geriye; dururken de biraz. Omzunda yük varken daha çok eğilir
              const lean = grade * Math.min(1, 0.35 + m.mv * 2.2) * (c.e === P && P.carry ? 1.35 : 1);
              // omzunda ağırlık: gövde öne bükülür, yükün karşı yanına yatar, dizler kırılır; her adımda biraz daha çöker. Nefesi tükenince iki büklüm
              const hv = c.e === P && P.carry && !P.lift ? G.carryLoad() : 0;
              m.heft = (m.heft || 0) + (hv * (P.bent ? 1.35 : 1) - (m.heft || 0)) * Math.min(1, Phys.S.dt * 5);
              if (m.heft > 0.05) {
                const q = m.heft, bob = Math.abs(Math.sin(m.phase)) * Math.min(1, m.mv * 1.6), br = Math.sin(t * (P.bent ? 5.2 : 2.6)) * (P.bent ? 0.035 : 0.014) * q * (1 - Math.min(1, m.mv * 2));
                pose[2][2] -= q * (0.17 + bob * 0.07) + br; pose[3][2] += q * 0.1;
                if (loadStyle(P.carry || {}) === 'slung') pose[2][0] += q * 0.07;
                y -= q * (0.75 + bob * 0.55);
              }
              if (lean) {
                const kl = handsFree ? 1 : 0.6;
                pose[2][2] -= lean * 0.62 * kl;
                pose[3][2] += lean * 0.32 * kl;
              }
              if (handsFree && lean) {
                for (const arm of [4, 6]) {
                  pose[arm][0] += (arm === 4 ? -1 : 1) * Math.abs(lean) * 0.32;
                  pose[arm + 1][2] += Math.max(0, lean) * 0.8;
                }
              }
              POSE.plant(pose, m, y, scl, null, grade, cross);
            } else {
              const kneeling = { ...pose };
              POSE.plant(pose, m, y, scl);
              pose = POSE.mix(pose, kneeling, kw, LIVE_SK.n);
            }
          }
          if (handsFree && !GS) {
            POSE.gesture(pose, st, t, ph);
          }
        }
        if (rfx && (st.riding || mounting) && !mounting) Reflex.body(pose, c.e, ang, { low: true });
        if (grip) pose[2][2] -= 0.22 * grip;
        if (gun || gunOld) D3.equipmentPose(pose,gunOld || held,st,P,work,motion.mv,t); else if (GP && GP.hand && !lie) D3.equipmentPose(pose,GP.id,st,c.e,null,motion.mv,t);
        if (lift && !lie) {
          const long = gk === 'long';
          const target = gunPose(gk);
          for (let j = long ? 4 : 6; j <= 7; j++) {
            const a = pose[j] || [0,0,0], b = target[j];
            const offset = j === 4 || j === 6 ? CROUCH.lean * ck + kick * (long ? .07 : .14) : 0;
            pose[j] = [lerp(a[0], b[0], lift), lerp(a[1], b[1], lift), lerp(a[2], b[2] + offset, lift)];
          }
          if (pose[2]) pose[2][2] += kick * .055;
          pose[3] = [0, (long ? .13 : .04) * lift, CROUCH.lean * ck * .8 - kick * .06];
        } else if (!lie && !(gun && st.aim && !st.reload)) armPose(pose, activity && !st.act ? { ...st, act:activity } : st);
        if (RL && RL.w > 0.01 && !lie) Gunplay.body(pose, RL);
        if (st.tied || st.lasso) {
          // ipli: kollar gövdeye bağlı (sargılar kolların üstünden geçer); bağlıysa bacaklar bitişik
          pose[4] = [0, 0, 0.04]; pose[6] = [0, 0, 0.04]; pose[5] = [0, 0, 0.06]; pose[7] = [0, 0, 0.06];
          if (st.tied) { pose[8] = [-0.05, 0, 0]; pose[10] = [0.05, 0, 0]; }
        }
        if (rfx && !lie && !mounting) {   // boş eller: irkilince göğse, yaraya, sıcakta yüze
          const full = st.aim || st.reload || activity || st.rope != null || st.swing > 0 || work ? 0 : 1, H = RFH;
          H.r = full && !(gun || SW || GP && GP.on || lift > 0.03 || held || st.hold) ? 1 : 0; H.l = full && !(lantern || held || (st.hold && st.hold !== 'paper')) && gk !== 'long' ? 1 : 0;
          if (st.riding && c.e !== P) H.l = 0;   // bir eli dizginde kalır
          if (H.l || H.r) Reflex.arms(pose, c.e, ang, H);
        }
        // nişan alırken kollar ve baş gövdenin öne eğimini telafi eder (namlu düz kalır)
        if (ck > 0 && st.aim && !gun) { const L = CROUCH.lean * ck; for (const i of [4, 6]) if (pose[i]) pose[i] = [pose[i][0], pose[i][1], pose[i][2] + L]; const h = pose[3] || [0, 0, 0]; pose[3] = [h[0], h[1], L * 0.8]; }
        if (Math.abs(motion.head) > 0.001 && !lie && !st.aim) {
          // baş yetmeyince omuzlar da döner
          const h = pose[3] || [0, 0, 0], hd = motion.head, tw = Math.sign(hd) * Math.max(0, Math.abs(hd) - 0.55) * 0.5;
          if (tw && pose[2]) pose[2] = [pose[2][0], pose[2][1] - tw, pose[2][2]];
          pose[3] = [h[0], h[1] * (1 - Math.min(1, Math.abs(hd) * 3)) - hd + tw, h[2]];
        }
        if (hauling(digs)) { y -= haulPose(pose, digs); lantern = false; } else if (digs && !hands) { buryPose(pose, digs); lantern = false; }
        const rowing = c.e === P && boat?.aboard;
        if (rowing) {
          ang = P.ang;
          y = boatBob(t) - .4;
          if (fishing || st.aim) pose = POSE.sit(t,ph,'table');
          else {
            ang += Math.PI;   // kürekçi kıça dönük oturur
            pose = Rider.row(t,boat.stroke || 0,ph,S.rowing ? S.rowing.k : 0);
            if (S.oars) hold = { frame: M4.ident(), left: S.oars[1], right: S.oars[0], wl: 1, wr: 1 };   // iki el küreklerin sapında
          }
        }
        if (fishing) { ang = P.ang; castPose(pose,fishing); }
        if (SA && SA.k === 'boat' && !lie) {   // büyük adım: ağırlık öne geçer, kollar dengeyi tutar, ayak yere değince toparlanır
          const E_ = ActorMotion.ease, to = Math.atan2(wy - SA.y, wx - SA.x), s = Math.sin(Math.PI * su), w = E_((su - 0.58) / 0.42), lead = su < 0.5 ? E_(su / 0.4) : 1 - E_((su - 0.5) / 0.45), end = ang;
          const st2 = POSE.stand(t, ph); st2[2] = [0.05 * Math.sin(su * 9), 0, -0.34 * s]; st2[3] = [0, 0, 0.12 * s]; st2[8] = [0.06, 0, 1.05 * lead - 0.25 * (1 - lead)]; st2[9] = [0, 0, -0.95 * lead - 0.15]; st2[10] = [-0.06, 0, -0.42 * lead + 0.55 * s * (1 - lead)]; st2[11] = [0, 0, -0.30 - 0.5 * s * (1 - lead)];
          st2[4] = [0.75 * s, 0, 0.30]; st2[5] = [0, 0, 0.5]; st2[6] = [-0.75 * s, 0, 0.30]; st2[7] = [0, 0, 0.5]; pose = POSE.mix(st2, pose, w); if (hold) { hold.wl0 = w; if (w < 0.85) hold = null; }
          const k = E_(su); X = lerp(SA.x - sc.OX, X, k); Z = lerp(SA.y - sc.OZ, Z, k); y = lerp(SA.z - fh, y, E_((su - 0.12) / 0.62)) + 2.4 * s; ang = su < 0.12 ? SA.ang + angDiff(SA.ang, to) * E_(su / 0.12) : to + angDiff(to, end) * E_((su - 0.55) / 0.45);
        }
        if (!mounting && st.riding) {
          if (mount && mount.kind !== 'wagon' && !seatRoot) y -= horseSink(W.waterDepth(mount.x, mount.y), t);
        } else if (!rowing && !fishing && !mounting && !lie && !fh && st.sit === undefined) {
          const depth = W.waterDepth(wx, wy) / scl, swim = st.kneel ? 0 : Swimming.blend(depth, 17);   // sığda diz çöken de suyun dibindedir
          if (swim) {
            held = null; lantern = false;
            pose = POSE.mix(pose, POSE.swim(t, ph, motion.mv), swim, LIVE_SK.n);
            // Omuzları yüzeye sabitle: yatay pozda kalça ile omuz arası dikey mesafe kısalır.
            y += 7.3 * (1 - Math.cos(pose[1][2])) + swim * 0.34 * Math.sin(t * 4.8 + ph);
            if (dunk) {   // yüzerken yıkanır: bacaklar suyu çiğner, iki el yüze gider, baş avuçlara eğilip bir an suya batar
              const q = dunk.wq, rub = dunk.wash ? q * Math.sin(dunk.wt * 12) : 0;
              pose[1][2] = lerp(pose[1][2], -0.1, q * 0.8);
              for (const side of [-1, 1]) {
                const goal = {}, i = side < 0 ? 4 : 6;
                reach(goal, side, [2.8, 19.9 + 0.9 * side * rub, side * (dunk.wash ? 1.36 : 0.83)]);
                for (const j of [i, i + 1]) pose[j] = V3.lerp(pose[j] || [0, 0, 0], goal[j], q);
              }
              pose[3][2] -= 0.2 * q; y -= 1.1 * q;
            }
          }
          y -= Math.min(17, depth);
        }
        const chop = actor === P && !lie && Woodcutting.swing();
        const carryPose = held && !gun && !chop && !lie && D3.equipmentPose(pose,held,st,P,work,motion.mv,t);
        if (chop) {
          ang = P.ang;
          const u = chop.up;
          reach(pose, 1, [5.6-4*u,10.8+7.5*u,1.05]);
          reach(pose,-1, [4.4-3*u,10.6+6.5*u,-.45]);
        }
        if (c.e === P && P.lightA && held && !lie) { const u = ActorMotion.ease(P.lightA.t / 0.3), q = [pose[4], pose[5]]; reach(pose, -1, P.lightA.k === 'torch' ? [6.4, 16.4, -0.9] : [5.4, 15.0, 0.4]); for (const i of [0, 1]) { const a = q[i] || [0, 0, 0], b = pose[4 + i]; pose[4 + i] = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; } }   // sol eldeki alevle meşaleyi, fitili yakar
        const lampMount = lantern && !P.lightA && D3.lanternGrip(pose,held,
          !canHold || work || chop || activity || st.reload || st.swing || st.ground || P.rope || g.binoc,
          motion.mv,ck);
        if (actor === P && !lampMount) motion.lamp = null;
        if (pose.foot && st.riding) Rider.feet(pose);   // ayaklar üzengide
        let root;
        if (lie) root = M4.mul(M4.translate(X + Math.cos(ang) * 13 * scl, 2.6 * scl + fh, Z + Math.sin(ang) * 13 * scl), M4.mul(M4.rotY(-ang), M4.mul(M4.rotZ(Math.PI / 2), M4.scale(scl, scl, scl))));
        else if (seatRoot) root = seatRoot;
        else root = M4.mul(M4.translate(X, y * scl + fh, Z), M4.mul(M4.rotY(-ang), M4.scale(scl, scl, scl)));
        if (low && low.lay && !lie) root = M4.mul(root, LowPose.layRoot(low));   // yanarken yerde yuvarlanır
        if (c.e && c.e.act3) c.e.act3(pose, root, t, st);   // sinematik oyuncusu: duruş, jest, bakış (js/film.js)
        const B = bones(); skelPose(LIVE_SK, pose, root, B); next();
        // binekte tutunma: el boşsa iki el, bir elde silah ya da fener varsa öbürü dizginde, simitte ya da kürekte kalır
        const two = (lift > 0.03 && gk === 'long') || (held && !gun && held !== 'knife') || activity || st.swing || st.reload || st.rope != null;
        if (hold && !lie) {
          const right = gun || SW || GP && GP.on || lift > 0.03 || st.aim || lampMount === 'right' || held, left = lampMount === 'left' || two;
          hold.wr = right || two ? 0 : hold.fix ? hold.kr : 1; hold.wl = left ? 0 : hold.fix ? hold.kl : 1;
          if (rfx && hold.horse && hold.wr && c.e !== P) hold.wr = 1 - Reflex.loose(c.e);   // vurulan, irkilen atlının sağ eli dizginden kopar
          if (hold.horse && !hold.wl && hold.wr) { hold.two = 1; hold.right = [hold.left[0], hold.left[1], -hold.left[2]]; }   // sol eli doluysa dizgin sağda
          if (hold.wl || hold.wr) { D3.contactHands(pose, B, hold.frame, 1, null, hold); skelPose(LIVE_SK, pose, root, B, 4, 8); }
          if (hold.reins) reins(K, hold.reins, B, hold);
          if (hold.horse && hold.horse.B && (hold.wl || hold.wr) && S.straps.length < 40 && (c.e === P || dist2(wx, wy, P.x, P.y) < 300 * 300)) {
            const HD = (s) => M4.xform(B.subarray(s < 0 ? 80 : 112, s < 0 ? 96 : 128), [0.6, 9.25, s * 4.55]), hl = hold.wl ? HD(-1) : null, hr = hold.wr > 0.6 && hold.two > 0.45 ? HD(1) : null;
            if (hl || hr) Rider.reins(S.straps, hold.horse.B, hl || hr, hr || hl, hold.slack || 0);
          }
        }
        if (SK && SK.w > 0.01 && !lie) {   // eller vuruşun yolunda; atlıda yalnız sağ el
          SK.wl = st.riding || lampMount === 'left' ? 0 : 1; D3.contactHands(pose, B, root, SK.w, null, SK); skelPose(LIVE_SK, pose, root, B, 4, 8);
          if (carryPose && (SK.kind === 'knife' || SK.kind === 'torch')) { const w = SK.w; carryPose.yaw = lerp(carryPose.yaw, SK.gun.yaw, w); carryPose.pitch = lerp(carryPose.pitch, SK.gun.pitch, w); carryPose.roll *= 1 - w; }
        }
        if (GS && !lie && (GS.wl || GS.wr)) {   // eller göğsün ekseninde; elde fener ya da eşya olan kol karışmaz
          if (st.riding && !st.act) { GS.wl = 0; if (GS.k === 'cross' || GS.k === 'hips') GS.wr = 0; } if (st.hold) GS.wr = GS.wl = 0; if (lampMount === 'left') GS.wl = 0;
          if (GS.wl || GS.wr) { const L0 = GS.wl * GS.w, R0 = GS.wr * GS.w; GS.wl = L0; GS.wr = R0; D3.contactHands(pose, B, null, 1, null, GS); skelPose(LIVE_SK, pose, root, B, 4, 8); }
          if (GS.k === 'bandage') bandage3D(K, B, GS);
        }
        if (TW && !lie) { D3.contactHands(pose, B, root, 1, null, TW); skelPose(LIVE_SK, pose, root, B, 4, 8); if (carryPose) { carryPose.yaw = TW.yaw; carryPose.pitch = TW.pitch; carryPose.roll = 0; } }
        const HP = SW || (GP && GP.w > 0.01 ? GP : null);
        if (HP && HP.w > 0.01 && !lie) { D3.contactHands(pose, B, root, HP.w, null, { left: null, right: HP.p, wl: 0, wr: 1 }); skelPose(LIVE_SK, pose, root, B, 4, 8); }   // el kılıfta ya da omzun arkasında
        if (RL && RL.w > 0.01 && !lie) { if (lampMount === 'left') RL.wl = 0; D3.contactHands(pose, B, root, RL.w, null, RL); skelPose(LIVE_SK, pose, root, B, 4, 8); }
        const search = !lie && !st.riding && !mounting && handsFree && motion.lootQ != null && motion.kneel;
        const ground = handsFree && !lie && !st.riding && !mounting && st.ground;
        if (ground || grip || search) {
          if (ground) D3.contactHands(pose,B,root,ground.grip,null,ground);
          else D3.contactHands(pose, B, grip ? saddle.body : root, grip || ActorMotion.ease(search), grip ? null : motion.lootQ);
          skelPose(LIVE_SK, pose, root, B);
        }
        if (low && !lie) {
          if ((handsFree || low.tool) && low.h) { D3.contactHands(pose, B, low.f === 'chest' ? B.subarray(32, 48) : root, ActorMotion.ease(motion.kneel), null, low.h); skelPose(LIVE_SK, pose, root, B, 4, 8); }
          if (low.who && low.who.u < LOW.THROW && motion.low.side === low.who.who) { const h = M4.xform(B.subarray(112, 128), HAND_R); motion.low.D.hand = [h[0] + sc.OX, h[1], h[2] + sc.OZ]; }   // zar bu elden çıkar
          if (low.dice && c.e.low) diceProps(K, low, sc);
        }
        if (MA) {
          if (MA.w > 0 && !lie && !hold?.reins) {
            const F = B.subarray(48, 64), y = MA.kind === 'sack' ? 17.6 + (1 - MA.up) * 6.5 : 17.6 + 4.0 * MA.up, x = MA.kind === 'sack' ? 1.6 : 2.0 + 0.9 * Math.sin(Math.PI * MA.up), z = MA.kind === 'sack' ? 2.9 : 1.9;
            D3.contactHands(pose, B, F, MA.w, null, { left: [x, y, -z], right: [x, y, z] }); skelPose(LIVE_SK, pose, root, B, 4, 8);
          }
          if (!Phys.cloth(c.e, MA.kind, MA.up, B, out, c.e === P || c.e.asP ? maskV(P.masked ? P.mask : P.lastMask) : L.maskV)) L.cloth = false;
        }
        if (c.e === P && !lie) handOf(P, B, sc, g);
        if (hauling(digs)) { const G2 = haulGrip(digs, sc, scl); if (G2.w > 0) { D3.contactHands(pose, B, M4.ident(), G2.w, null, G2); skelPose(LIVE_SK, pose, root, B, 4, 8); } }
        if (hands) { if (digs.g.pileAt) plantShovel(K, digs.g); }   // çukursuz sürüklemede kürek yok (js/npccrime.js)
        else if (digs) buryShovel(K, B, P, digs);
        else if (chop) heldAxe(K,B,ang,scl,chop);
        else if (activity && !lie) heldProp(K, B, activity, ang, scl);
        else if (BAND_PROPS[st.anim] && !lie) bandProp(K, B, st.anim, ang, scl, st.animT || 0);
        else if (fishing && !lie) rod3D(K,P,fishing);
        else if (c.e && c.e.prop3 && !lie) propHand(K, B, c.e, ang, scl);
        else if (held && !lie) {
          if (gun) heldGun(K,B,P,ang,lift,kick,SK,{ id: held, HP, RL, root });
          else if (held === 'axe') heldAxe(K,B,ang,scl,null,carryPose);
          else if (held === 'fishing_rod') rod3D(K,P,{pitch:carryPose.pitch,bend:0},ang-carryPose.yaw);
          else heldEquipment(K,B,P,held,ang,scl,carryPose);
        }
        if (gunOld && !lie) heldGun(K,B,P,ang,0,0,null,{ id: gunOld, HP, root });
        if (GP && !lie) { if (GP.hand) heldGun(K,B,c.e,ang,lift,kick,null,{ id: GP.id, HP, RL, root }); else if (GP.back) backGun3D(K,B,GP.id); }
        if (lie && (st.tied || st.lasso) && c.e) ropeBound(K, c.e, 'h', null, !!st.tied, B, sc, g);
        // yük taşıyan: oyuncunun omzundaki ya da elindeki yük, kasabalının elindeki sandık
        const ld = lie || !c.e ? null : c.e === P ? playerLoad(P) : st.hold === 'crate' ? NPC_CRATE : null;
        if (ld) carryOn(K, ld, pose, root, B, ang);
        if (lampMount) heldLantern(K,B,motion,lampMount,P.lantern,ang,scl,t,g.timeScale || 1);
        const blinkTime = (t + ph) % (3.8 + 0.85 * Math.sin(ph));
        if (person && actor.rise) Phys.riseMix(actor, B, sc.OX, sc.OZ, LIVE_SK.piv);
        if (person) Phys.keep(actor, B, sc.OX, sc.OZ, st.tied || st.lasso);
        const blink = low && low.eyes ? low.eyes * ActorMotion.ease(motion.kneel) : lie ? +(!!st.dead || st.sleep !== undefined) : 1 - ActorMotion.ease(Math.abs(blinkTime - 1.83) / 0.095);
        if (c.e && c.e.face3) c.e.face3(B, out);   // yüz: ağız, göz, kaş (js/film.js)
        out.push(c.e === P ? { mesh, bones: B, blink, hero: true } : { mesh, bones: B, blink });
        if (LZ && out.length === n0 + 1) {
          const q = keep || { B: new Float32Array(14 * 16) }; q.B.set(B.subarray(0, 14 * 16)); q.f = S.frames; q.mesh = mesh; q.blink = blink; q.x = X; q.z = Z; q.h = terrainZ; q.ox = sc.OX; q.oz = sc.OZ;
          if (!keep) S.lazy.set(LZ, q);
        }
      } else if (c.k === 'horse') {
        const st = c.st, L = c.look || {};
        const HL = horseHL(L, !!st.saddle, !!st.bags);
        const hs = st.dead && c.e && c.e.rot && c.e !== g.horse ? g.rotStage(c.e) : 0; if (hs) { HL.col = D3.rotHide(HL.col, Math.min(2, hs)); if (hs >= 2) { HL.bags = false; HL.pat = 0; } }
        const mesh = hs >= 3 ? meshFor('bones|horse|' + hs + L.col, () => D3.carcassBones(ANIMALS.whorse, 'whorse', true, hs, HORSE_SK, L.col || '#7a5434')) : meshFor('horse|' + JSON.stringify(HL), () => D3.horseSteps(HL), !!c.e && c.e !== P.riding && c.e !== g.horse);
        if (!mesh) { skipH.add(c.e); continue; }
        const ph = ((c.e && c.e.id) || 0) * 2.3;
        let pose, root, horseMotion, tilt = null;
        const tip = c.e && c.e.kind === 'horse' ? Phys.topple(c.e, true) : null;
        if (st.dead) {
          pose = tip ? fallenPose(tip) : {};
          const a = tip ? tip.a : Math.PI / 2, k = Math.sin(a);
          root = M4.mul(M4.translate(X, terrainZ, Z), M4.mul(groundTilt(wx, wy), M4.mul(M4.rotY(-ang), M4.mul(M4.translate(0, 4.6 * k, -21 * k), M4.rotX(a)))));
        } else {
          const owner = c.e || c.look || c;
          const team = owner.kind === 'wagon' || owner.kind === 'prop';
          const right = team && ((wy - owner.y) * Math.cos(ang) - (wx - owner.x) * Math.sin(ang) > 0);
          const slot = right ? 'horseR' : 'horse';
          const m = ActorMotion.sample(owner, slot, t, wx, wy, ang, st, g.timeScale || 1);
          horseMotion = Rider.track(m); ang = m.ang;
          { const q = Reflex.shy(owner); m.sh = q ? q.k : 0; if (q) m.sd = q.sd; m.back = !!owner.back; }
          const idle = owner._idle;
          const paw = idle?.act === 'count' ? Antics.paw(idle) : idle && idle.act === 'paw' ? Math.sin(Math.PI * Math.min(1.35, idle.a) / 0.45) ** 2 : 0;
          tilt = slopeTilt();
          pose = HPOSE.motion(m, t, ph + (slot === 'horseR' ? 1.8 : 0), st, paw, tilt[0]);
          const depth = W.waterDepth(wx, wy), swim = Swimming.blend(depth, 22);
          if (swim) pose = POSE.mix(pose, HPOSE.swim(t, ph), swim, HORSE_SK.n);
          root = M4.mul(M4.translate(X, terrainZ - horseSink(depth, t), Z), slopeRoot(tilt));
        }
        const B = bones(); skelPose(HORSE_SK, pose, root, B); next();
        if (c.e && !st.dead && c.e.kind !== 'wagon') {
          const body = B.subarray(16, 32);
          K.hb.set(c.e, body);
          K.saddles.set(c.e, { body, ang, pitch: pose[1] ? pose[1][2] : 0, motion: horseMotion, tilt, B, rear: st.rear || 0 });
        }
        out.push({ mesh, bones: B });
      } else if (c.k === 'animal') {
        const a = c.a, d = a.def || (typeof ANIMALS !== 'undefined' && ANIMALS[a.type]) || { len: 8, wid: 3, col: '#8a7050' };
        const depth = a.dead || a.bound ? 0 : W.waterDepth(wx, wy) / scl;
        const level = D3.animalWaterline(d, a.type), swim = Swimming.blend(depth, level);
        const m = ActorMotion.sample(a, d.shape === 'horse' ? 'horse' : 'animal', t, wx, wy, ang, a, g.timeScale || 1);
        if (!a.dead && !a.bound) ang = m.ang;
        if (d.shape === 'horse') {
          // yabani at: at modeli, eyersiz
          const hs = a.dead && a.rot ? g.rotStage(a) : 0, hc = a.skinned ? '#9a3a2a' : a.look?.col || d.col;
          const HL = horseHL(a.skinned || hs > 1 ? { col: hc, mane: d.col2 || '#2a1c14' } : Object.assign({ mane: d.col2 || '#2a1c14' }, a.look, { col: hc }), false, false); if (hs) HL.col = D3.rotHide(hc, Math.min(2, hs));
          const mesh = hs >= 3 ? meshFor('bones|horse|' + hs + hc, () => D3.carcassBones(d, a.type, true, hs, HORSE_SK, hc)) : meshFor('horse|' + JSON.stringify(HL), () => D3.horseSteps(HL), true);
          if (!mesh) continue;
          const tip = Phys.topple(a, true), ta = tip ? tip.a : Math.PI / 2, tk = Math.sin(ta);
          const pose = tip ? fallenPose(tip) : animalPose(a, t, swim, m, HORSE_SK);
          const root = a.dead ? M4.mul(M4.translate(X, terrainZ, Z), M4.mul(groundTilt(wx, wy), M4.mul(M4.rotY(-ang), M4.mul(M4.translate(0, 4.6 * tk, -21 * tk), M4.rotX(ta))))) : M4.mul(M4.translate(X, terrainZ - horseSink(depth, t), Z), slopeRoot());
          const B = bones(); skelPose(HORSE_SK, pose, root, B); next();
          out.push({ mesh, bones: B });
          if (!a.dead && (a.state === 'lassoed' || a.state === 'tied')) ropeBound(K, a, 'horse', null, false, B, sc, g);
          continue;
        }
        const { mesh, sk } = animalMesh(a, !a.dead && !a.bound && a.state !== 'lassoed');
        if (!mesh) continue;
        if (!a.dead) D3.trackAnimal(m, a, sk, wx, wy, t);
        const tip = a.type !== 'snake' && d.shape !== 'bird' ? Phys.topple(a, d.len > 14) : null;
        let root;
        if (a.dead && a.type !== 'snake') {
          const D = animalDims(d, a.type), ta = tip ? tip.a : Math.PI / 2, tk = Math.sin(ta);
          root = M4.mul(M4.mul(M4.translate(X, terrainZ, Z), groundTilt(wx, wy)), M4.mul(M4.mul(M4.translate(0, D.W * 0.5 * scl * tk, 0), M4.rotY(-ang)),
            M4.mul(M4.translate(0, 0, -D.yb * scl * tk), M4.mul(M4.rotX(ta), M4.scale(scl, scl, scl)))));
        } else {
          const sink = Math.min(depth, level) - swim * Math.min(0.28, level * 0.1) * Math.sin(t * 4 + a.id);
          root = M4.mul(M4.translate(X, terrainZ - sink * scl, Z), M4.mul(slopeRoot(), M4.scale(scl, scl, scl)));
        }
        const B = bones(); skelPose(sk, a.dead ? {} : animalPose(a, t, swim, m, sk), root, B); next();
        out.push({ mesh, bones: B });
        if (!a.dead && (a.state === 'lassoed' || a.state === 'tied' || a.ropeCut > g.t) && d.shape !== 'snake') ropeBound(K, a, 'a', d, false, B, sc, g);
      } else if (c.k === 'car') {
        const open = carOpen(c.e);
        const bd = Board.on(c.e), dk = bd ? Board.doorK(bd.k) : 0, cut = dk > 0.004 ? bd.s : 0;   // binen, inen kapıyı açtı mı (js/boarding.js)
        const mesh = meshFor('car|' + c.col + (open ? '|o' : '') + (cut ? '|k' + cut : ''), () => { const m = new Mesh(24000); P3.car(m, c.col, open, cut); return m; }, c.e.rider !== P && !cut);
        const rig = carRig(K, c.e);
        if (!mesh) continue;
        const B = bones(), steer = rig.steer, SW = P3.carWheel(CAR_K);
        B.set(rig.body, 0);
        let wheel = 0;
        for (const [ax, z] of P3.carAxles) for (const side of [-1, 1]) {
          wheelBone(B, rig.road, ++wheel, ax * CAR_K, P3.carRadius(CAR_K), side * z * CAR_K, (c.e.wheelTravel || 0) + (ax < 0 ? c.e.spinD || 0 : 0), ax > 0 ? steer : 0);
        }
        M4.mul(rig.body, axisRot(SW.c, SW.u, SW.v, steer * WHEEL_TURN), B.subarray(80, 96));
        next();
        out.push({ mesh, bones: B });
        if (cut) {   // kapı ön menteşesinde döner
          const D = bones(), hx = P3.carDoorX(CAR_K)[0], hz = cut * 6.6 * CAR_K / 1.75; D.set(M4.mul(rig.body, M4.mul(M4.translate(hx, 0, hz), M4.mul(M4.rotY(cut * dk * Board.DOOR.ang), M4.translate(-hx, 0, -hz)))), 0); next();
          out.push({ mesh: meshFor('cardoor|' + c.col + cut, () => { const m = new Mesh(2000); P3.carDoor(m, c.col, cut); return m; }), bones: D });
        }
        // ön cam: saydam iki kanat (tanecik geçişinde, sahnenin üstüne)
        const W2 = P3.carGlass(CAR_K), up = M4.xdir(rig.body, [(W2.x1 - W2.x0) / 4, (W2.y1 - W2.y0) / 4, 0]), sd = M4.xdir(rig.body, [0, 0, 1]);
        for (const f of [0.25, 0.75]) S.glass.push({ c: M4.xform(rig.body, [W2.x0 + (W2.x1 - W2.x0) * f, W2.y0 + (W2.y1 - W2.y0) * f, 0]), up, sd, hw: W2.hw, ph: c.x * 0.012 + c.y * 0.009 + ang * 0.7 });
      } else if (c.k === 'lamp') {
        const mesh = meshFor(c.e.lit ? 'gear|lantern|lit' : 'gear|lantern', () => D3.buildEquipment('lantern', c.e.lit)), B = bones();
        B.set(M4.mul(M4.translate(X, fz(wx, wy) + 5.95, Z), M4.rotY(-0.5 - (c.e.id % 7))), 0); next();
        out.push({ mesh, bones: B });
      } else if (c.k === 'grave') { grave3D(K, c.e, X, terrainZ, Z);
      } else if (c.k === 'gun') { gunDrop3D(K, c.e, X, fz(wx, wy), Z, t);
      } else if (c.k === 'tale') {
        if (c.e.rem1 === 'stain') continue;   // zemin izinde (js/remains.js remGround)
        const mesh = meshFor('tale|' + c.e.type + '|' + (c.e.n || 0), () => { const m = new Mesh(3000); c.e.build3(m, D3); return m; }), B = bones();
        B.set(M4.mul(M4.translate(X, fz(wx, wy) + (c.e.z || 0), Z), M4.rotY(-(c.e.ang || 0))), 0); next(); out.push({ mesh, bones: B });
      } else if (c.k === 'campsite') {
        const mesh = meshFor('campsite' + (c.tent ? '' : '|t') + (c.lit ? '' : '|s'), () => { const m = new Mesh(3000); P3.campsite(m, c.tent, c.lit); return m; });
        const B = bones(); B.set(M4.translate(X, terrainZ, Z), 0); next();
        out.push({ mesh, bones: B });
      } else if (c.k === 'wreck') {
        const mesh = meshFor('wreck|' + c.col + '|' + c.side, () => { const m = new Mesh(4000); P3.wagonWreck(m, c.col, c.side); return m; });
        const B = bones(); B.set(M4.mul(M4.translate(X, terrainZ, Z), M4.mul(M4.rotY(-ang), M4.scale(WAGON_K, WAGON_K, WAGON_K))), 0); next();
        out.push({ mesh, bones: B });
      } else if (c.k === 'wagon') {
        const key = 'wagon|' + c.col + '|' + (c.stage ? 1 : 0) + (c.cab ? 1 : 0);
        const mesh = meshFor(key, () => { const m = new Mesh(4000); P3.wagon(m, 0, 0, 0, 0, c.col, c.stage, false, true); return m; });
        const rig = wagonRig(K, c.e), sc3 = M4.scale(WAGON_K, WAGON_K, WAGON_K), B = bones(), base = M4.mul(rig.road, sc3);
        B.set(M4.mul(rig.body, sc3), 0);
        for (const [i, ax, r] of [[1, -8, 5], [2, 8, 4]]) {
          wheelBone(B, base, i, ax, r, 0, (c.e.wheelTravel || 0) / WAGON_K);
        }
        next();
        out.push({ mesh, bones: B });
        const fd = c.stage && Board.fare(c.e);
        if (fd) {   // kabinin kapısı açık: karanlık eşik ve menteşesinde dönen kanat
          const D = bones(), hx = Board.CAB.x + Board.CAB.w, hz = fd.s * 5.3, bd = M4.mul(rig.body, sc3); D.set(bd, 0);
          D.set(M4.mul(bd, M4.mul(M4.translate(hx, 0, hz), M4.mul(M4.rotY(fd.s * fd.k * 1.75), M4.translate(-hx, 0, -hz)))), 16); next();
          out.push({ mesh: meshFor('stagedoor|' + c.col + fd.s, () => { const m = new Mesh(400); P3.stageDoor(m, c.col, fd.s); return m; }), bones: D });
        }
      }
    } catch (e) { out.length = nA; bE = null; fault('canlı ' + c.k, e); } }
    try {
    seal();
    otherLoads(K, P);
    Phys.draw(out, meshFor, sc.OX, sc.OZ, S.nearFn || (() => true));
    // havadaki ve yerdeki dinamit: takla atarak uçar, yere değince bir iki sekip yan yatar; fitili kıvılcım saçar
    for (const p of g.projs) {
      if (p.type === 'molotov' && !(p.wait > 0)) {   // dönerek uçar, bezinin alevi arkasında iz bırakır
        const f = Math.min(1, p.t / p.dur), a = Math.atan2(p.ty - p.sy, p.tx - p.sx), B = bones(); if (!p.hand) p.hand = p.owner === P && P._hand3D ? [P._hand3D.x, P._hand3D.y, P._hand3D.z] : [p.sx, p.sy, 17];
        const k = 1 - ActorMotion.ease(f * 3.4), px = p.x + (p.hand[0] - p.x) * k, py = p.y + (p.hand[1] - p.y) * k, ph = p.z + (p.hand[2] - p.z) * k; B.set(M4.mul(M4.translate(px - sc.OX, fz(p.x, p.y) + ph, py - sc.OZ), M4.mul(M4.rotY(-a), M4.rotZ(-0.6 - f * 10.5))), 0); next();
        out.push({ mesh: meshFor('gear|molotov|lit', () => D3.buildEquipment('molotov', true)), bones: B }); const v = 1 / Math.max(0.1, p.dur); Blaze.hands.push([...M4.xform(B, [0.5, 3.7, 0]), 0.62, (p.tx - p.sx) * v, (p.ty - p.sy) * v]); continue;
      }
      if (p.type !== 'dynamite' || p.wait > 0) continue;
      const f = Math.min(1, p.t / p.dur), e = p.t - p.dur, hop = e > 0 ? Math.abs(Math.sin(e * 9)) * 5 * Math.exp(-e * 5.5) : 0;
      const h = fz(p.x, p.y) + 1 + (p.z || 0) + 19 * (1 - f) ** 1.6 + hop, a = Math.atan2(p.ty - p.sy, p.tx - p.sx), spin = e > 0 ? -Math.PI / 2 - Math.exp(-e * 6) * Math.sin(e * 14) * 0.8 : -Math.PI / 2 - (1 - f) * 11;
      if (!p.hand) p.hand = p.owner === P && P._hand3D ? [P._hand3D.x, P._hand3D.y, P._hand3D.z + fz(P.x, P.y)] : [p.sx, p.sy, 20];
      const k = 1 - ActorMotion.ease(f * 3.4), px = p.x + (p.hand[0] - p.x) * k, py = p.y + (p.hand[1] - p.y) * k, ph = h + (p.hand[2] - h) * k;   // elden çıktığı yerden yola karışır
      const B = bones(); B.set(M4.mul(M4.translate(px - sc.OX, ph, py - sc.OZ), M4.mul(M4.rotY(-a), M4.rotZ(spin))), 0); next();
      out.push({ mesh: meshFor('equipment|dynamite|lit', () => D3.buildEquipment('dynamite', true)), bones: B });
      fuse(M4.xform(B, [1.1, 3.2, 0]), sc);
    }
    if (S.falling || g.woodlots.size) timber(K,g);
    if (Blaze.TREES.size || g.blz && g.blz.length) Blaze.trees(K, g);   // yanan ağaçlar
    // evi düzenleme (js/homestead.js): elde tutulan eşya imlecin karosunda, yerden biraz yukarıda süzülür
    const HE = g.homeEdit, gh = HE && typeof g.homeEditGhost === 'function' ? g.homeEditGhost() : null;
    if (gh) {
      const mesh = meshFor('hedit|' + gh.key, () => {
        const m = new Mesh(gh.rug ? 1200 : 4000);
        if (gh.rug) D3.rugGhost(m, gh.b, gh.rug.w, gh.rug.h, gh.rug.k, gh.rug.col);
        else if (gh.wall) D3.wallGhost(m, gh.wall.t, gh.wall.v);   // bölme ya da kapı
        else D3.furnGhost(m, gh.b, W, gh.o, gh.lx, gh.ly, gh.rot);
        return m;
      });
      const B = bones(); B.set(M4.translate(gh.x - sc.OX, gh.lift, gh.z - sc.OZ), 0); next();
      out.push({ mesh, bones: B });
    }
    const near = S.nearFn || (() => true);
    // trenler: vagonlar oyunun ray üzerindeki konumlarından (lokomotif gidiş yönünde önde)
    for (const tr of g.trains || []) for (let i = 0; i < tr.pos.length; i++) {
      const q = tr.pos[i], kind = tr.cars[i];
      if (!q || !near(q[0], q[1], 30 * TRAIN_K)) continue;
      const mesh = meshFor('train|' + kind, () => { const m = new Mesh(9000); P3.trainCar(m, kind); return m; });
      const e = 12 * TRAIN_K, za = Math.max(0, Bridges.height(g.world, q[0] - Math.cos(q[2]) * e, q[1] - Math.sin(q[2]) * e)), zb = Math.max(0, Bridges.height(g.world, q[0] + Math.cos(q[2]) * e, q[1] + Math.sin(q[2]) * e));   // köprü rampasında eğilir
      const B = bones(), base = M4.mul(M4.translate(q[0] - sc.OX, (za + zb) / 2, q[1] - sc.OZ), M4.mul(M4.rotY(-q[2]), M4.mul(M4.rotZ(Math.atan2(zb - za, 2 * e)), M4.scale(TRAIN_K, TRAIN_K, TRAIN_K))));
      B.set(base, 0);
      for (const [index, ax] of P3.trainAxles.entries()) wheelBone(B, base, index + 1, ax, 2.5, 0, tr.s * tr.dir / TRAIN_K);
      next();
      out.push({ mesh, bones: B });
      const CS = S.crewSide || (S.crewSide = new WeakMap());
      if (kind === 'loco' && dist2(q[0], q[1], P.x, P.y) > 420 * 420) CS.delete(tr);
      else if (kind === 'loco') {   // makinist, kabinin bize bakan camında
        if (!CS.has(tr)) CS.set(tr, Math.cos(q[2] - (S.yaw || 0)) >= 0 ? 1 : -1);
        const look = CREW[g.trains.indexOf(tr) % CREW.length], crew = meshFor('crew|' + look.shirt, () => buildHuman(humanLook(look, {}), true));
        const s = CS.get(tr), B2 = bones();
        skelPose(LIVE_SK, Rider.engineer(t, 3.1, s, clamp(tr.whistleT || 0, 0, 1), Math.min(1, (tr.spd || 0) / 40)), M4.mul(base, M4.mul(M4.translate(-9.0, 4.7, s * 3.7), M4.scale(1 / TRAIN_K, 1 / TRAIN_K, 1 / TRAIN_K))), B2); next();
        out.push({ mesh: crew, bones: B2 });
      }
    }
    // çatı bayrakları: kumaş rüzgârın estiği yöne döner (direk binanın parçası)
    const wa = FX.wind && FX.wind.a !== undefined ? FX.wind.a : 0;
    for (const part of sc.bparts.values()) {
      const f = part.flag;
      if (!f || part.cut || !near(f[0], f[1], 40)) continue;
      const mesh = meshFor('flag|' + f[3], () => { const m = new Mesh(256); P3.flagCloth(m, f[3]); return m; });
      const B = bones(); B.set(M4.mul(M4.translate(f[0] - sc.OX, f[2], f[1] - sc.OZ), M4.rotY(-wa)), 0); next();
      out.push({ mesh, bones: B });
    }
    // saloon kapısının yarım kanatları: içinden geçen itince sallanır (salınım oyunun kuralıyla, b.swing)
    for (const part of sc.bparts.values()) {
      const sw = part.swing;
      if (!sw || part.cut || !near(sw[0], sw[1], 20)) continue;
      const a = (part.b.swing && part.b.swing.a) || 0, w = sw[2];
      const mesh = meshFor('batwing|' + w, () => { const m = new Mesh(160); P3.batwing(m, w); return m; });
      for (const sg of [-1, 1]) {
        const B = bones(); B.set(M4.mul(M4.translate(sw[0] + sg * w - sc.OX, 0, sw[1] - sc.OZ), M4.rotY(sg < 0 ? -a : Math.PI + a)), 0); next();
        out.push({ mesh, bones: B });
      }
    }
    // silah fabrikasının dönen makineleri: oyuncu içerideyken (js/factory3d.js)
    if (g.insideB && g.insideB.type === 'armsworks' && !g.insideB.burnt) { const N = g.fabNow(); if (N) Fab3D.moving((mesh, M) => { const B = bones(); B.set(M, 0); next(); out.push({ mesh, bones: B }); }, meshFor, N, t, sc.OX, sc.OZ, S.fabS || (S.fabS = {})); }
    // kapı kanatları: yapı açıkken içe açık, kapalıyken (kapanış saati, kilitli ev, tahta perde, içine girilmeyen yapı)
    // kasada; durum değişince yaklaşık yarım saniyede döner (oyunun kapı kuralı G.doorOpen; 2D'de kapı hep kapalı çizilir)
    const nowL = performance.now(), dtL = Math.min(0.25, Math.max(0, (nowL - (S.leafT || nowL)) / 1000));
    S.leafT = nowL;
    for (const part of sc.bparts.values()) {
      const L = part.leaf;
      if (!L || part.cut || !near(L.x, L.z, 30)) continue;
      const b = part.b, bl = b.fire || b.burnt || b.soot ? Burn.leaf(g, b) : 0; if (bl === 2) continue;   // yanan kapı: önce kömür, sonra boşluk
      const open = !!b.enter && !b.shut && (typeof g.doorOpen !== 'function' || g.doorOpen(b)), tgt = open ? 1 : 0;
      const sp = b.burst !== undefined && g.t - b.burst < 1.2 ? 9 : 2.2;   // kırılan kapı içe savrulur
      const k0 = S.leafK.has(b) ? S.leafK.get(b) : tgt, k = clamp(k0 + clamp(tgt - k0, -dtL * sp, dtL * sp), 0, 1);
      S.leafK.set(b, k);
      const jo = b.jolt || 0;
      if (jo) b.jolt = Math.max(0, jo - dtL * 3.5);
      const e = k * k * (3 - 2 * k) + jo * 0.12 * Math.sin(jo * 28);   // omuz atılınca kanat sarsılır
      const mesh = meshFor('leaf|' + L.w + '|' + L.h + '|' + (L.barn ? 1 : 0) + (bl ? '|k' : ''), () => { const m = new Mesh(400); P3.doorLeaf(m, L.barn ? L.w : L.w * 2, L.h, L.barn); if (bl) for (let i = 0; i < m.count; i++) for (let c = 24; c < 27; c++) m.u8[i * 32 + c] *= 0.24; return m; });
      if (L.barn) {
        // ahır: iki kanat dışa açılır
        for (const sg of [-1, 1]) {
          const B = bones(); B.set(M4.mul(M4.translate(L.x + sg * L.w - sc.OX, 0, L.z - 1 - sc.OZ), M4.rotY(sg < 0 ? -1.3 * e : Math.PI + 1.3 * e)), 0); next();
          out.push({ mesh, bones: B });
        }
      } else {
        // tek kanat: kapalıyken duvarın ortasında, açıkken içe dönük (menteşe solda)
        const [rx,rz]=Facade.vector(b.facing,-L.w,-2-e);
        const B = bones(); B.set(M4.mul(M4.translate(L.x+rx-sc.OX, 0, L.z+rz-sc.OZ), M4.rotY((b.facing||0)*Math.PI/2-1.25*e)), 0); next();
        out.push({ mesh, bones: B });
      }
    }
    // Sürüde her kuşun kanatları ve gölgesi dünyayla aynı kamerayı izler.
    for (const q of g.amb?.birds || []) {
      if (!near(q.x, q.y + 36, 80)) continue;
      const mesh = meshFor('flight', D3.flightMesh), B = bones();
      const root = M4.mul(M4.translate(q.x - sc.OX, W.groundZ(q.x, q.y + 36) + 60 + 0.4 * Math.sin(q.ph), q.y + 36 - sc.OZ), M4.rotY(-Math.atan2(q.vy, q.vx)));
      skelPose(D3.flightSkel, D3.flightPose(q.ph), root, B); next();
      out.push({ mesh, bones: B });
    }
    // leşin üstündeki akbabalar (js/remains.js vultTick)
    for (const v of g._vult || []) {
      if (!near(v.x, v.y, 120)) continue; const z = W.groundZ(v.x, v.y), B = bones(), k = 1.25;
      if (v.land) { const pk = Math.max(0, Math.sin(t * 1.9 + v.id)) ** 3; skelPose(D3.VULT_SK, { 0: [0, 0, 0], 1: [0, 0.5 * Math.sin(t * 0.7 + v.id) * (1 - pk), -1.35 * pk] }, M4.mul(M4.translate(v.x - sc.OX, z, v.y - sc.OZ), M4.mul(M4.rotY(-v.ang), M4.scale(1.1, 1.1, 1.1))), B); next(); out.push({ mesh: meshFor('vult|1', () => D3.vultMesh(true)), bones: B }); continue; }
      const glide = v.h > 66 && !v.up ? 0.22 : 1, fp = D3.flightPose(v.ph), p2 = {}; for (const i in fp) p2[i] = i === 't' ? fp[i] : fp[i].map(q => q * glide + 0); if (glide < 1) { p2[1] = [0.16, 0, 0]; p2[2] = [-0.16, 0, 0]; }
      skelPose(D3.flightSkel, p2, M4.mul(M4.translate(v.x - sc.OX, z + v.h, v.y - sc.OZ), M4.mul(M4.rotY(-v.ang), M4.mul(M4.rotX(glide < 1 ? 0.22 : 0), M4.scale(k * 1.35, k * 1.35, k * 1.35)))), B); next(); out.push({ mesh: meshFor('vult|0', () => D3.vultMesh(false)), bones: B });
    }
    // yuvarlanan çalılar (kurak yerde rüzgârla gelir)
    for (const q of (g.amb && g.amb.tumbles) || []) {
      if (!near(q.x, q.y, 10)) continue;
      const r = Math.round(q.r * 2) / 2, hop = Math.abs(Math.sin(q.bt)) * 3;
      const mesh = meshFor('tumble|' + r, () => { const m = new Mesh(2400); P3.tumble(m, r); return m; });
      const B = bones(); B.set(M4.mul(M4.translate(q.x - sc.OX, W.groundZ(q.x, q.y) + r + hop, q.y - sc.OZ), M4.rotZ(-q.rot)), 0); next();
      out.push({ mesh, bones: B });
    }
    } catch (e) { fault('sahnedeki hareketliler', e); }
    return out;
  }

  /* ---------------- ışık ve saat (js/hybrid.js sunState ve ışık kuralları) ---------------- */
  function sunState(g) {
    const h = g.hour, dl = clamp(g.daylight, 0, 1), cloud = (g.weather && g.weather.cloud) || 0, day = h > 5.2 && h < 20.3;
    const a = (h - 12) / 12 * Math.PI, e = day ? 0.36 + 0.52 * Math.sin(clamp((h - 5.2) / 15.1, 0, 1) * Math.PI) : 0.95, hz = Math.cos(e);
    let s = day ? [-Math.sin(a) * hz, (Math.cos(a) * 0.45 + 0.25) * hz, Math.sin(e)] : [0.3, 0.55, 0.78];
    const l = Math.hypot(s[0], s[1], s[2]); s = s.map(v => v / l);
    return { dir: s, day, e, cloud, dl, dark: (1 - dl) * 0.84 + cloud * 0.08 * dl };
  }
  const DAY = { sunCol: [1.0, 0.93, 0.8], sky: [0.84, 0.87, 0.95], ground: [0.92, 0.82, 0.66] };
  const DAWN = { sunCol: [1.0, 0.76, 0.59], sky: [0.62, 0.73, 0.96], ground: [0.82, 0.60, 0.55] };
  const DUSK = { sunCol: [1.0, 0.56, 0.29], sky: [0.68, 0.56, 0.84], ground: [0.84, 0.47, 0.31] };
  const NIGHT = { sunCol: [0.55, 0.66, 1.0], sky: [0.42, 0.52, 0.9], ground: [0.3, 0.3, 0.46] };
  function ramp01(x) {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function envOf(g, S0) {
    const h = g.hour, dl = S0.dl, day = S0.day;
    const { rain = 0, dust = 0, snow = 0, fog = 0, cloud = S0.cloud } = g.envCache || {};
    const cover = clamp(cloud * 0.78 + rain * 0.34 + snow * 0.25 + fog * 0.56 + dust * 0.28, 0, 1);
    // Güneş ve ay yön değiştirirken doğrudan ışık sıfırdan geçer.
    const edge = Math.min(h - 5.2, 20.3 - h);
    const fade = ramp01(Math.abs(edge) / 0.95);
    const low = 1 - ramp01(edge / 4.3), palette = h < 12 ? DAWN : DUSK;
    const n = ramp01(dl), diffuse = mix3([0.74, 0.80, 0.91], [0.55, 0.66, 0.82], rain);
    const sky = mix3(mix3(diffuse, [0.86, 0.92, 1], snow), [0.94, 0.72, 0.49], dust);
    const color = (key, overcast) => mix3(NIGHT[key], mix3(mix3(DAY[key], palette[key], low), overcast, cover), n);
    return {
      sunDir: [S0.dir[0], S0.dir[2], S0.dir[1]],
      sunCol: color('sunCol', mix3([0.9, 0.92, 0.99], [1, 0.72, 0.45], dust)),
      sky: color('sky', sky), ground: color('ground', mix3([0.53, 0.55, 0.62], sky, 0.65 * (snow + dust))),
      sunK: fade * (1 - cover * 0.84) * (day ? 0.62 * Math.max(0.3, dl) : 0.28 * (1 - dl)),
      ambK: lerp(0.22, 0.33, n) + cover * (0.065 + snow * 0.06) * n,
      nightMul: lerp(0.5, 1, n), night: S0.dark > 0.35, wind: 1 + rain * 0.35 + dust * 0.65,
      part: mix3([0.30, 0.35, 0.52], mix3([0.92, 0.92, 0.94], color('sunCol', [0.9, 0.92, 0.96]), 0.35 * fade), n),   // havadaki toz ve dumanın aldığı ışık
      wet: rain, lowSun: (day ? fade : 0) * low * n * (1 - cover),
      soft: SOFT[g.settings.smooth] !== undefined ? SOFT[g.settings.smooth] : SOFT[1],
    };
  }

  // Yağmur, kar ve toz geçişlerde birbirinin konumunu değiştirmez.
  function weather3D(g, c, dt, light) {
    if (PERF_OFF.weather || g.insideB) return;
    const { rain = 0, snow = 0, dust = 0, fog = 0 } = g.envCache || {};
    const w = g.vw, h = g.vh, K = S.cam, dl = clamp(g.daylight, 0, 1);
    const wind = clamp(K.c * FX.wind.x - K.s * FX.wind.y, -1, 1);
    const full = g.settings.weather, density = Pace.lite() ? 0.25 : full ? 1 : 0.4;
    const field = (grad, rgb, a, b) => {
      grad.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      grad.addColorStop(1, 'rgba(' + rgb + ',' + b + ')');
      c.fillStyle = grad; c.fillRect(0, 0, w, h);
    };
    c.save();
    // Işık, ekranın sabit bir köşesinden değil güneşin izdüşümünden gelir.
    if (light.lowSun > 0.001) {
      const [x,,z] = light.sunDir;
      const dx = K.c * x - K.s * z, dy = (K.s * x + K.c * z) * K.st - light.sunDir[1] * K.ct;
      field(c.createRadialGradient(w * (0.5 + dx * 0.56), h * (0.5 + dy * 0.65), 0,
        w * (0.5 + dx * 0.56), h * (0.5 + dy * 0.65), Math.max(w,h) * 0.81),
        g.hour < 12 ? '255,196,157' : '255,142,72', light.lowSun * 0.145, 0);
    }
    const haze = (fog * 0.46 + rain * 0.115 + snow * 0.19 + dust * 0.38) * (full ? 1 : 0.75);
    if (haze > 0.002) {
      const rgb = mix3([51,64,91], light.sky.map(v => v * 236), dl).map(Math.round).join(',');
      field(c.createLinearGradient(0, 0, 0, h), rgb, haze, haze * 0.16);
      if (fog + dust > 0.02) {
        const x = w * (0.5 + 0.46 * Math.sin(g.t * 0.16));
        field(c.createRadialGradient(x,h * 0.42,0,x,h * 0.42,w * 0.58), rgb, (fog + dust) * 0.13, 0);
      }
    }
    const wrap = x => x - Math.floor(x);
    const layers = S.weatherLayers || (S.weatherLayers = {});
    const slope = wind * 0.31;
    for (const kind of ['rain','snow','dust']) {
      const wet = kind === 'rain', flakes = kind === 'snow';
      const amount = wet ? rain : flakes ? snow : dust;
      if (amount < 0.01) continue;
      const particles = layers[kind] || (layers[kind] = g.rain.map(r => ({...r})));
      const count = Math.floor(particles.length * density * amount * (wet ? 0.9 : flakes ? 0.74 : 0.55));
      for (let layer = 0; layer < 3; layer++) {
        const depth = layer / 2;
        c.strokeStyle = wet ? '#c9deec' : flakes ? '#f2f6ff' : '#dfb67a';
        c.lineWidth = wet ? 0.55 + depth * 0.36 : 0.75 + depth * 0.85;
        c.globalAlpha = (wet ? 0.105 + 0.13 * depth : flakes ? 0.32 + depth * 0.38 : 0.15 + depth * 0.16)
          * (0.55 + dl * 0.45) * (full ? 1 : 0.75) * ramp01(amount * 6);
        c.beginPath();
        for (let i = layer; i < count; i += 3) {
          const r = particles[i], s = (0.65 + depth * 0.55) * r.s;
          const drift = wet ? 0 : Math.sin(i * 2.4 + g.t * 1.3);
          const vy = wet ? 425 * s : flakes ? 42 * s : 13 * drift;
          const vx = wet ? vy * slope : flakes ? wind * 35 + drift * 14 : wind * 220 * s + drift * 14;
          r.x = wrap(r.x + dt * vx / (w + 24)); r.y = wrap(r.y + dt * vy / (h + 24));
          const x = r.x * (w + 24) - 12, y = r.y * (h + 24) - 12;
          const len = wet ? (4 + amount * 2.7) * s : flakes ? s : 3 * s;
          c.moveTo(x,y);
          c.lineTo(x - (wet ? slope * len : flakes ? 0 : len), y - (wet || flakes ? len : 0));
        }
        c.stroke();
      }
    }
    c.restore();
    g.drawMotes(c, dt);
  }
  /* Sık ormanda görüş: çevredeki uzun ağaçlar sayılır; sıklaştıkça oyuncunun çevresinde açıklık büyür (22 → 92 birim), nişan
     alınan ya da yürünen yöne doğru biraz kayar. Açıklıktaki ağaçların yalnız kütüğü çizilir (gl3d uWood). Yakındaki insan ve
     hayvanların önündeki taçlar da açılır. Ormanın dışında null: ağaçlar olduğu gibi */
  const TALL = new Set([O.PINE, O.OAK, O.CYPRESS, O.BIRCH, O.SNOWPINE, O.APPLE]);
  function woodView(g, sc, dt) {
    const P = g.player, W = g.world, Q = S.wood || (S.wood = { k: 0, to: 0, t: 0, x: 0, y: 0, eyes: [], et: 0 });
    if ((Q.t -= dt) <= 0) {
      Q.t = 0.2; let n = 0;
      if (!g.insideB && !g.photo) {
        const tx = P.x >> 4, ty = P.y >> 4;
        for (let j = -4; j <= 7; j++) for (let i = -6; i <= 6; i++) { const x = tx + i, y = ty + j; if (x >= 0 && y >= 0 && x < WW && y < WH && TALL.has(W.obj[y * WW + x])) n += j > 0 ? 1 : 0.6; }
      }
      Q.to = clamp((n - 3) / 13, 0, 1);
    }
    Q.k += (Q.to - Q.k) * Math.min(1, dt * 1.8);
    if (Q.k < 0.03) return null;
    const a = P.aiming ? P.aimAng : P.ang, l = Q.k * (P.aiming ? 34 : 10 + 14 * Math.min(1, P.mv || 0)), f = Math.min(1, dt * 3);
    Q.x += (Math.cos(a) * l - Q.x) * f; Q.y += (Math.sin(a) * l - Q.y) * f;
    const y0 = fz(P.x, P.y), D = 48, R = Q;
    const gx = clamp((fz(P.x + D, P.y) - fz(P.x - D, P.y)) / (2 * D), -0.6, 0.6), gz = clamp((fz(P.x, P.y + D) - fz(P.x, P.y - D)) / (2 * D), -0.6, 0.6);
    const eyes = [];
    for (const e of g.ents) {
      if (e.kind !== 'npc' && e.kind !== 'animal' && e.kind !== 'horse' || e.remove || e === P.riding || e.held) continue;
      const d = dist2(e.x, e.y, P.x, P.y);
      if (d < 270 * 270) eyes.push([e.x - sc.OX, 9 + fz(e.x, e.y), e.y - sc.OZ, (e.kind === 'npc' ? 19 : clamp(((e.def && e.def.len) || 12) * 1.5, 13, 26)) * Math.min(1, R.k * 2.5), e.hostile ? d * 0.2 : d]);
    }
    if (eyes.length > 6) eyes.sort((a, b) => a[4] - b[4]);
    return { p: [P.x + Q.x - sc.OX, y0 + 6, P.y + Q.y - sc.OZ], r: lerp(22, P.aiming ? 104 : 92, Q.k), y: y0 + 7.5, gx, gz, eyes };
  }
  D3.woodView = woodView;
  /* yön gösteren merdiven (G.stairGlow): izlenecek yolun noktaları [x, y]; yoksa null. Yukarı: kolun dibinden sahanlığa;
     bodruma: balkondan sahanlığa, oradan kolun dibine */
  function stairPath(g) {
    const Q = g.stairGlow, b = Q && g.insideB;
    if (!b || b.id !== Q.b || b.floor) return null;
    const at = (u, v) => [Q.left ? b.x * 16 + u : (b.x + b.w) * 16 - u, b.y * 16 + v];
    return Q.to === 1 ? [at(25.5, 70), at(25.5, 48), at(25.5, 25)] : [at(11, 70), at(11, 25), at(25.5, 25), at(25.5, 60)];
  }
  /* otelin lobisindeyken bodrum merdiveninin boşluğunda zemin delinir (mezar çukuru gibi: uPit) */
  function stairPit(g, sc) {
    const b = g.insideB;
    return b && !b.floor && typeof downPlan === 'function' && downPlan(b) ? [(b.x + b.w) * 16 - (STAIR.FL + STAIR.U1) / 2 - sc.OX, b.y * 16 + (STAIR.LAND + STAIR.V1) / 2 - sc.OZ, 1, 0, 8, 19.5] : null;
  }
  // mx, my: görüntü merkezi (dünya), VR: görünen alanın yarıçapı
  function lightsOf(g, sc, mx, my, VR, S0) {
    const out = [], W = g.world, P = g.player, night = S0.dark > 0.35, nk = clamp(S0.dark * 1.4, 0, 1), IB = g.insideB;
    const inView = (x, y, r) => (x - mx) ** 2 + (y - my) ** 2 < (VR + r) ** 2;
    const add = (x, y, z, r, c, k) => { if (k > 0.01 && inView(x, y, r)) out.push({ p: [x - sc.OX, z, y - sc.OZ], r, c, k }); };
    // koni ışık (far, lokomotif feneri): yaw yönünde, pitch kadar aşağı bakar; w koninin yarı açısı
    const spot = (x, y, z, r, c, k, yaw, pitch, w) => { if (k > 0.01 && inView(x, y, r)) { const cp = Math.cos(pitch); out.push({ p: [x - sc.OX, z, y - sc.OZ], r, c, k, dir: [Math.cos(yaw) * cp, Math.sin(pitch), Math.sin(yaw) * cp], cone: Math.cos(w) }); } };
    S.beams = S.beams || []; S.beams.length = 0;
    for (const L of W.lightsIn(mx - VR, my - VR, mx + VR, my + VR)) {
      if (IB?.depth) break;
      if (L.type === 'window') { if (night && Juice.windowLit(L)) add(L.x, L.y + 16, 9, L.r * 1.5, [1.0, 0.75, 0.42], 0.9 * nk); }
      else if (L.type === 'lamp') { if (night && !L.off) { if (L.el) add(L.x, L.y + 4, 30, 110, [0.94, 0.95, 1.0], 1.5 * nk); else add(L.x, L.y + 4, 21, 92 * Juice.flicker(L.x + L.y, g.t * 0.6, 0.035), [1.0, 0.72, 0.42], 1.5 * nk); } }
      else if (L.type === 'inner') { if (IB && IB.id === L.b) add(L.x, L.y, 30 + (IB.floor === 1 ? STAIR.H : 0), L.r * 1.7, [1.0, 0.8, 0.52], night || IB.floor === -1 ? 1.25 : 0.32); }   // üst kattayken üst katın tavanında
      else if (L.type === 'hearth') { if (IB && IB.id === L.b && g.upB !== IB) add(L.x, L.y + 8, 9, L.r * 1.4 * Juice.flicker(L.x + L.y * 0.3, g.t, 0.07), [1.0, 0.6, 0.3], night ? 1.1 : 0.4); }   // üst kattayken alttaki ocak ışımaz
      else if (L.type === 'fire') add(L.x, L.y, 8 + fz(L.x, L.y), L.r * 1.2 * Juice.flicker(L.x, g.t, 0.08), [1.0, 0.6, 0.28], 0.4 + nk);
      else if (L.type === 'beacon') { if (night) add(L.x, L.y, 76, L.r, [1.0, 0.92, 0.6], nk); }
    }
    // otelin bodrumu: koridorda ve açık banyoda duvar lambaları; yön gösteren merdivenin ışığı (js/hotel.js)
    if (IB && IB.floor === -1 && typeof downPlan === 'function' && downPlan(IB)) {
      const R = downPlan(IB).rooms[IB.openRoom];
      for (const [lx, ly] of [[2.5, 4], [6.5, 4], ...(R ? [[(R.area[0] + R.area[2] + 1) / 2, (R.area[1] + R.area[3] + 1) / 2]] : [])]) add((IB.x + lx) * 16, (IB.y + ly) * 16, 22, 78 * Juice.flicker(lx * 3 + ly, g.t, 0.04), [1.0, 0.8, 0.52], 1.0);
    }
    if (stairPath(g)) { const q = stairPath(g)[1]; add(q[0], q[1], fz(q[0], q[1]) + 12, 58, [1.0, 0.82, 0.4], 1.1 + 0.5 * Math.sin(g.t * 3.4)); }
    // oyuncunun kampının ve göçebe kamplarının ateşi (Melez çizimdeki gibi; kampın ateşi kurulduğu anda yanar)
    for (const e of g.ents) if (e.kind === 'tale' && e.lit && !e.remove) add(e.x, e.y, 8 + fz(e.x, e.y), 118 * Juice.flicker(e.id, g.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);
    const kf = g.campLit(); if (kf) add(kf.x, kf.y, 8 + fz(kf.x, kf.y), (kf.stokedUntil > g.clock ? 148 : 96) * 1.2 * Juice.flicker(3.1, g.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);
    if (g.evFires) for (const [fx, fy] of g.evFires()) add(fx, fy, 8 + fz(fx, fy), 96 * 1.2 * Juice.flicker(fx * 0.37 + fy, g.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);   // yol kenarındaki yabancının ateşi
    if (g.nomads) for (const c of g.nomads) if (c.spawned) add(c.x, c.y, 8 + fz(c.x, c.y), 100 * 1.2, [1.0, 0.6, 0.28], 0.4 + nk);
    // ışıklar döşemenin yüksekliğinde (iki katlı yapının merdiveni ve üst katı)
    for (const f of Juice.flashes || []) add(f.x, f.y, 14 + fz(f.x, f.y), 80, [1.0, 0.9, 0.6], Math.min(1.6, f.t * 14));
    const pz = fz(P.x, P.y), CB = g.cellarB ? g.cellarB() : null;
    // harabe (js/ruins.js): mahzende kapaktan merdivenin dibine sızan gün ışığı; gündüz harabenin çatı deliklerinden düşen ışık
    if (CB) {
      const H = CB.depth?.hatch || RUIN_PLANS[CB.rk].hatch, dl = 1 - S0.dark;
      add((CB.x + H[0]) * 16 + 8, (CB.y + H[1]) * 16 + 10, 46, 64, [0.96, 0.92, 0.84], 0.15 + 0.85 * dl);
    } else if (IB && IB.type === 'ruin' && S0.dark < 0.6) {
      for (let k = 0; k < 2; k++) add((IB.x + 1.5 + hash2(IB.id, k, 5) * (IB.w - 3)) * 16, (IB.y + 1.5 + hash2(IB.id, k, 9) * (IB.h - 3)) * 16, 60, 44, [1.0, 0.93, 0.78], 0.9 * (1 - S0.dark / 0.6));
    }
    // yere konmuş yanan fenerler (js/groundwork.js)
    g.lampsIn(e => e.c ? add(e.x, e.y, e.h + fz(e.x, e.y), e.r * Juice.flicker(e.id * 9, g.t, e.fl), e.c, (e.k[0] + (e.k[1] - e.k[0]) * nk) * Juice.flicker(e.id * 5, g.t, e.fl))   // yanan bina
      : add(e.x, e.y, 3.6 + fz(e.x, e.y), (CB ? 104 : 116) * Juice.flicker(e.x + e.y, g.t, 0.035), [1.0, 0.82, 0.52], 1.35 * Math.max(CB ? 1.15 : 0.3, nk)));
    if (P.lantern && P.has && P.has('lantern')) {
      const l = S.lamp;
      add(l ? l[0]+sc.OX : P.x + Math.cos(P.ang)*6, l ? l[2]+sc.OZ : P.y + Math.sin(P.ang)*6,
        l ? l[1] : 16+pz, CB ? 96 : 110, [1.0, 0.82, 0.52], 1.2 * Math.max(CB ? 1.15 : 0.3, nk));
    } else if (CB) add(P.x, P.y, 14, 22, [0.9, 0.8, 0.65], 0.35);   // fenersiz: gözün karanlığa alışınca seçtiği kadar
    if (g.fx && g.fx.muzzle > 0) {
      const tip = P._muzzle3D, a = P.aimAng ?? P.ang;
      add(tip ? tip[0] + sc.OX : P.x + Math.cos(a)*10, tip ? tip[2] + sc.OZ : P.y + Math.sin(a)*10,
        tip ? tip[1] : 14 + pz, 90, [1.0, 0.9, 0.6], Math.min(1.6, g.fx.muzzle * 14));
    }
    if (night) {
      // lokomotifin feneri, motorlu taşıtların farları (motoru çalışırken), elinde fenerli NPC, Ak Hayalet'in soluk ışığı
      for (const tr of g.trains || []) if (tr.pos[0]) { const [x, y, a] = tr.pos[0]; spot(x + Math.cos(a) * 14.5 * TRAIN_K, y + Math.sin(a) * 14.5 * TRAIN_K, 11 * TRAIN_K, 300, [1.0, 0.95, 0.8], 2.2 * nk, a, -0.13, 0.30); }
      for (const e of g.ents) {
        if (e.dead || e.remove) continue;
        if (e.motor && (e.driver || e.rider) && !e.driverEnt) carLights(e, spot, add, nk, sc, g);
        else if (e.lantern) add(e.x + Math.cos(e.ang + 0.9) * 4, e.y + Math.sin(e.ang + 0.9) * 4, 14 + fz(e.x, e.y), 100 * Juice.flicker(e.x, g.t, 0.04), [1.0, 0.82, 0.52], 1.1 * Math.max(0.3, nk));
        else if (e.legend === 'ghost') add(e.x, e.y, 10, 50, [0.74, 0.82, 1.0], 0.6 * nk);
      }
    }
    return out;
  }

  /* otomobilin farları: iki koni yolu aydınlatır (tümsekte ve frende gövdeyle birlikte oynar), havada tozlu huzme, camda
     parıltı, arkada kırmızı lamba (frende parlar) */
  function carLights(e, spot, add, nk, sc, g) {
    const rig = e._rig, a = e.bang, [lx, ly, lz] = P3.carLamp(CAR_K), env = g.envCache || {}, P = g.player;
    const near = Math.abs(e.x - P.x) < 420 && Math.abs(e.y - P.y) < 420, M = rig && rig.body;
    const fx = M ? Math.atan2(M[2], M[0]) : a, pit = (M ? Math.asin(clamp(M[1], -1, 1)) : 0) - 0.115;
    const at = (z) => M ? M4.xform(M, [lx + 0.6, ly, z]) : [e.bx + Math.cos(a) * lx - Math.sin(a) * z - sc.OX, ly, e.by + Math.sin(a) * lx + Math.cos(a) * z - sc.OZ];
    const col = [1.0, 0.90, 0.66];
    if (near) for (const sd of [-1, 1]) {
      const p = at(sd * lz);
      spot(p[0] + sc.OX, p[2] + sc.OZ, p[1], 250, col, 2.1 * nk, fx + sd * 0.035, pit, 0.40);
      S.beams.push({ p, d: [Math.cos(fx + sd * 0.035), Math.sin(pit) * 0.8, Math.sin(fx + sd * 0.035)], k: nk * (0.75 + (env.fog || 0) * 1.6 + (env.rain || 0) * 0.7 + (env.dust || 0)) });
    } else { const p = at(0); spot(p[0] + sc.OX, p[2] + sc.OZ, p[1], 210, col, 2.4 * nk, fx, pit, 0.46); }
    add(e.bx + Math.cos(a) * (lx + 7), e.by + Math.sin(a) * (lx + 7), 8, 34, col, 0.2 * nk);
    const stop = e.vf !== undefined && e.rider && e.acc <= 0 && Input.down('moveDown');
    add(e.bx - Math.cos(a) * 23, e.by - Math.sin(a) * 23, 9, stop ? 44 : 24, [1.0, 0.22, 0.12], (stop ? 0.9 : 0.4) * nk);
  }

  /* ---------------- bina kesiti ve gece pencereleri ---------------- */
  function buildingState(g, sc, night) {
    const P = g.player, IB = g.insideB;
    for (const part of sc.bparts.values()) {
      const b = part.b, bx = b.x * 16, by = b.y * 16, bw = b.w * 16;
      part.cut = !!(IB && IB.id === b.id) && !(D3.film && D3.film.on && D3.film.nocut);
      // kesit oyuncunun döşemesinin üstünden: merdivende onunla yükselir, üst kattayken üst katın duvarları alçalır
      part.cutH = 6 + (part.cut ? S.camZ || 0 : 0);
      // bina oyuncunun önüne geçerse (kamera hangi yönde olursa olsun) oyuncunun çevresinde delinir: delik yalnızca
      // ekranda oyuncunun çevresinde ve oyuncudan kameraya yakın parçaları atar (2D'de çatı saydamlaşır)
      part.holeAll = !part.cut && Math.abs(P.x - (bx + bw / 2)) < bw / 2 + 90 && Math.abs(P.y - (by + b.h * 8)) < b.h * 8 + 90;
      part.winLit = night && part.wins.some(L => Juice.windowLit(L));
      part.burn = Burn.part(g, part);   // yanan, islenen, yanmış bina (js/burning.js)
      // arka ofis: oyuncu ofisin içindeyken (ya da kapısının eşiğinde) kesitte alçalır, çatısı gizlenir
      const A = part.ann;
      if (A) {
        const a = b.off, tx = P.x >> 4, ty = P.y >> 4;
        A.cut = part.cut && !!a && (inAnnex(b, tx, ty) || (tx === a.dx && ty === b.y));
        A.cutH = 6 + (A.cut ? S.camZ || 0 : 0);
        A.holeAll = !A.cut && !!a && Math.abs(P.x - (a.x + a.w / 2) * 16) < a.w * 8 + 90 && Math.abs(P.y - (a.y + a.h / 2) * 16) < a.h * 8 + 90;
        A.winLit = part.winLit; A.burn = part.burn;
      }
    }
  }

  /* ---------------- akışlı sahne ----------------
     Dünya 3072×3072 karo: sahne yalnızca kameranın çevresinde kurulur. Dünya 32×32 karoluk parçalara bölünür;
     görünen alanın (ve gölge payının) değdiği her parça için işler planlanır: parçadaki her bina (merkezine göre),
     16×16 karoluk nesne blokları ve parçanın ray dilimi. İşler kameraya yakından uzağa, karede birkaç
     milisaniyelik bütçeyle kurulur; görünen alanda hiç hazır iş yoksa (yeni oyun, kayıt, ışınlanma) bütçe büyür,
     dünya boş görünmez. Uzaklaşan parçaların işleri atılır. Zemin, kamerayı ortalayan 256×256 karoluk bir
     dokudan okunur; kamera 40 karo kayınca ya da zemin değişince yeni doku arka planda satır satır kurulur (64 karoyu aşınca
     beklenmeden). Dünya değişince (World.invalidateChunkAt, World.buildingDirty: inşaat, yıkım, gelişen kasaba, tahta
     perde) ilgili iş yeniden kurulur; yenisi hazır olana dek eskisi çizilir. Koordinatlar dünya pikseli (sahne kökü 0). */
  const CH = 32, BLK = 16, TWIN = 256, TSHIFT = 64, TSOFT = 40;
  /* sinematik (js/film3d.js) kendi parça deposunu kurar: oyunun parçaları yerinde kalır, film bitince oyuna dönüşte
     hiçbir şey yeniden kurulmaz (swapStream) */
  const newStore = () => ({ world: null, jobs: new Map(), planned: new Map(), byChunk: null, nB: -1, terr: null, terrT: 0, terrStale: false, terrV: 0, terrJob: null, terrUrgent: false, pal: null, dirty: new Map(), list: null, scene: null, stats: { built: 0, ms: 0 } });
  let SC = newStore();
  const LIVE = new Set([SC]);   // yaşayan depolar: dünya değişince hepsinin parçası bayatlar (önceden kurulan film yerleri de)
  /* depoyu değiştir: verilmezse boş bir depo açılır; öncekini döndürür */
  function swapStream(next) { const old = SC; SC = next || newStore(); LIVE.add(SC); return old; }
  const dropStream = (st) => { const old = swapStream(st); try { streamReset(); } finally { SC = old; LIVE.delete(st); } };
  const ckey = (cx, cy) => cy * 4096 + cx;
  /* Ağların sahipliği: film, oyunun kurulu parçalarını yeniden kurmaz, ödünç alır (borrow). Ağ, son sahibi bırakınca silinir */
  const keepMesh = (m) => { if (m) m._h = (m._h || 1) + 1; return m; };
  const freeMesh = (m) => { if (!m) return; if (m._h > 1) { m._h--; return; } m.dispose(); };
  const freeTex = (t) => { if (t._h > 1) { t._h--; return; } D3.renderer.gl.deleteTexture(t); };
  function dropJob(j) {
    if (j.part) { freeMesh(j.part.mesh); if (j.part.ann) freeMesh(j.part.ann.mesh); }
    if (j.mesh) freeMesh(j.mesh);
    if (j.up) { const u = j.up; j.up = null; dropJob(u); }
    j.part = j.mesh = null; j.ready = false; j.gen = null; j.tj = null;
  }
  const JF = ['part', 'mesh', 'subs', 'fires', 'leafy', 'herbs', 'arts', 'steam', 'regrow', 'nat'];
  /* filmin işi oyunun deposunda hazırsa alınır. Filmin yakın ağaçları daha ayrıntılıdır (SC.fine): o bloklar yer tutar, arka planda
     yenilenir. Sahnenin geçici olarak değiştirdiği bloklar (SC.touch) alınmaz */
  function borrow(j) {
    const D = SC.donor; if (!D || D === SC || D.world !== SC.world || D.lod > SC.lod) return;   // oyununki daha sadeyse alınmaz
    if (j.kind === 'o' && SC.touch && SC.touch.has(j.key)) return;
    const q = D.jobs.get(j.key); if (!q || !q.ready || q.stale) return;
    for (const k of JF) j[k] = q[k];
    if (j.part) { keepMesh(j.part.mesh); if (j.part.ann) keepMesh(j.part.ann.mesh); } keepMesh(j.mesh);
    j.ready = true; if (SC.fine && j.kind === 'o' && j.nat) { j.stale = true; j.ph = true; }
  }
  /* arka planda kurulan ayrıntılı blok yerine geçer (çekim değişirken: göz önünde ağaç değişmez) */
  function commitUps() {
    let n = 0;
    for (const j of SC.jobs.values()) { const u = j.up; if (!u) continue; j.up = null; const p = j.part, m = j.mesh; for (const k of JF) j[k] = u[k]; if (p && p !== j.part) { freeMesh(p.mesh); if (p.ann) freeMesh(p.ann.mesh); } if (m && m !== j.mesh) freeMesh(m); j.stale = j.ph = false; n++; }
    if (n) SC.list = null; return n;
  }
  /* etkin depoda bu anahtarların parçaları yeniden kurulur (sahne nesne kaldırdı ya da koydu) */
  function staleJobs(keys) { for (const k of keys) { const j = SC.jobs.get(k); if (j && j.ready) markStale(j); } }
  // iş bayatladı (dünya değişti): yeniden kurulur; yarım kalmış kurulum eski veriyle sürmesin, baştan başlar
  function markStale(j) { j.stale = true; j.gen = null; j.ph = false; j.tj = null; if (j.up) { const u = j.up; j.up = null; dropJob(u); } }
  // zemin değişti: pencere yeniden kurulur (sürüm: o sırada süren kurulum bitince bayat sayılıp yeniden kurulsun)
  // urgent: mevsim değişti, pencere beklemeden (o karede) yeniden kurulur; sık olan küçük değişiklikler arka planda
  function terrDirty(urgent, st = SC) { st.terrStale = true; st.terrV++; if (urgent) st.terrUrgent = true; }
  function streamReset() {
    releaseTree();
    for (const j of SC.jobs.values()) dropJob(j);
    SC.jobs.clear(); SC.planned.clear(); SC.dirty.clear();
    SC.byChunk = null; SC.nB = -1; SC.list = null;
    if (SC.terr) { freeMesh(SC.terr.mesh); freeTex(SC.terr.tex); SC.terr = null; }
    SC.terrJob = null;
    if (SC.wires) { SC.wires.dispose(); SC.wires = null; }
    SC.wireSig = null;
    SC.world = null;
  }
  function indexWorld(W) {
    const by = new Map();
    for (const b of W.buildings) { const k = ckey(Math.floor((b.x + b.w / 2) / CH), Math.floor((b.y + b.h / 2) / CH)); let a = by.get(k); if (!a) by.set(k, a = []); a.push(b); }
    SC.byChunk = by; SC.nB = W.buildings.length;
  }
  function addJob(key, kind, x, y, extra, ck) {
    if (SC.jobs.has(key)) return;
    const j = Object.assign({ key, kind, x, y, ck, ready: false, stale: false, part: null, mesh: null }, extra); SC.jobs.set(key, j); if (SC.donor) borrow(j);
    SC.planned.get(ck).push(key);
    SC.list = null;
  }
  function plan(W, cx, cy) {
    const ck = ckey(cx, cy);
    if (SC.planned.has(ck)) return;
    SC.planned.set(ck, []);
    const x0 = cx * CH, y0 = cy * CH;
    for (const b of SC.byChunk.get(ck) || []) addJob('b' + b.id, 'b', (b.x + b.w / 2) * 16, (b.y + b.h / 2) * 16, { b }, ck);
    for (let by = 0; by < CH; by += BLK) for (let bx = 0; bx < CH; bx += BLK) addJob('o' + (x0 + bx) + ',' + (y0 + by), 'o', (x0 + bx + BLK / 2) * 16, (y0 + by + BLK / 2) * 16, { tx: x0 + bx, ty: y0 + by }, ck);
    if (W.rails && W.rails.length) addJob('r' + ck, 'r', (x0 + CH / 2) * 16, (y0 + CH / 2) * 16, { px: x0 * 16, py: y0 * 16 }, ck);
  }
  function unplan(ck) {
    for (const key of SC.planned.get(ck) || []) { const j = SC.jobs.get(key); if (j) { dropJob(j); SC.jobs.delete(key); } }
    SC.planned.delete(ck); SC.list = null;
  }
  /* until: bu karenin kurulum süresinin bittiği an. Nesne bloğu karo karo kurulur: süre dolarsa false döner, iş sonraki
     karede kaldığı yerden sürer (o arada eski ağ görünmeye devam eder) */
  function buildJob(gl, W, j, until = Infinity) {
    D3.meshLod = SC.lod || 0;
    try { return buildJob0(gl, W, j, until); } finally { D3.meshLod = 0; }
  }
  /* Bölünemeyen adımların (bina, bloğun ekran kartına hazırlanması) yumuşatılmış süresi: karede yer kalmadıysa sonraki kareye kalır.
     Karenin ilk işiyse her hâlde yapılır */
  const COST = { b: 3, f: 1.5 };
  const late = (k, until) => { const n = performance.now(); return until !== Infinity && n - SC.loopT > 0.35 && n + COST[k] > until; };
  const timed = (k, fn) => { const a = performance.now(), r = fn(); COST[k] += (Math.min(performance.now() - a, 12) - COST[k]) * 0.2; return r; };
  function buildJob0(gl, W, j, until) {
    const op = j.part, om = j.mesh;
    if (j.kind === 'b' && late('b', until)) return false;
    if (j.kind === 'b') timed('b', () => { j.part = D3.buildingPart(gl, W, j.b); if (j.part) j.part.depth = j.b.depth || null; });
    else if (j.kind === 'o') {
      if (!j.gen) j.gen = D3.objectsBegin(gl, W, j.tx, j.ty, j.tx + BLK, j.ty + BLK);
      const NT = D3.film && D3.film.nature; if (NT) NT.seen = false; const ok = j.gen.step(until); if (NT && NT.seen) j.gen.nat = true; if (!ok || late('f', until)) return false;
      j.nat = !!j.gen.nat; const r = timed('f', () => j.gen.finish()); j.gen = null;   // nat: ağacı, çalısı ya da kayası var (filmde ayrıntılısı kurulur)
      j.mesh = r.mesh; j.subs = r.subs; j.fires = r.fires; j.leafy = r.leafy; j.herbs = r.herbs; j.arts = r.arts; j.steam = r.steam; j.regrow = r.regrow;
    }
    else {
      if (!j.gen) j.gen = D3.railsBegin(gl, W, j.px, j.py, j.px + CH * 16, j.py + CH * 16);
      if (!j.gen.step(until) || late('f', until)) return false;
      j.mesh = timed('f', () => j.gen.finish()); j.gen = null;
    }
    if (op && op !== j.part) { freeMesh(op.mesh); if (op.ann) freeMesh(op.ann.mesh); }
    if (om && om !== j.mesh) freeMesh(om);
    j.ready = true; j.stale = j.ph = false; SC.list = null; SC.stats.built++;
    return true;
  }
  // dünya değişti: değişen yerin nesne bloğu, ray parçası ve (içine değiyorsa) binası yeniden kurulur, zemin dokusu yenilenir
  if (typeof World !== 'undefined') {
    const inv = World.prototype.invalidateChunkAt;
    World.prototype.invalidateChunkAt = function (px, py, keepCover) {
      if (!this._quiet) for (const st of LIVE) if (this === st.world) { const k = Math.floor(px / 256) + ',' + Math.floor(py / 256); if (!st.dirty.has(k)) st.dirty.set(k, [px, py, null]); }
      return inv.call(this, px, py, keepCover);
    };
    // mevsim değişti: nesneler (kışın karlı yerde otlar, çit ve süslerin karı) yeniden kurulur
    const ss = World.prototype.setSeason;
    World.prototype.setSeason = function (...a) {
      const r = ss.apply(this, a);
      if (r !== false) for (const st of LIVE) if (this === st.world) { for (const j of st.jobs.values()) if (j.kind === 'o') markStale(j); terrDirty(true, st); }
      return r;
    };
    const bd = World.prototype.buildingDirty;
    World.prototype.buildingDirty = function (b) {
      for (const st of LIVE) if (this === st.world) st.dirty.set('b' + b.id, [0, 0, b]);
      return bd.call(this, b);
    };
    // oyuncunun evi yeniden döşendi (js/homestead.js): yalnız binanın parçası
    const rf = World.prototype.refurnish;
    if (rf) World.prototype.refurnish = function (b) {
      const r = rf.call(this, b);
      for (const st of LIVE) if (this === st.world) st.dirty.set('b' + b.id, [0, 0, b]);
      return r;
    };
  }
  /* elektrik telleri (elektrik gelen kasabalar, js/devworld.js: W.wires[kasaba] = direklerin dipleri): direk traversindeki
     iki yalıtkan arasında iki sarkık tel, tek piksellik çizgi. Teller az olduğu için bütün dünyanınki tek ağda; kasaba
     elektriklenince (tel listesi değişince) yeniden kurulur */
  function wiresMesh(gl, W) {
    const WS = W.wires;
    let n = 0, sig = '';
    if (WS) for (const id in WS) { n += WS[id].length; sig += id + ':' + WS[id].length + ','; }
    if (SC.wireSig === sig && SC.wireW === WS) return SC.wires;
    if (SC.wires) SC.wires.dispose();
    SC.wires = null; SC.wireSig = sig; SC.wireW = WS;
    if (!n) return null;
    const m = new LineMesh(n * 44);
    m.set({ mat: MAT.SOLID, flags: F.NOSHADOW, param: 0, wind: 0, bone: 0 });
    const col = C('#1a1611');
    for (const id in WS) for (const [ax, ay, bx, by] of WS[id]) {
      const sag = clamp(Math.hypot(bx - ax, by - ay) * 0.05, 2, 7) * 1.4;
      const da = D3.poleDir(W, Math.floor(ax / 16), Math.floor(ay / 16)), db = D3.poleDir(W, Math.floor(bx / 16), Math.floor(by / 16));
      const f = da[0] * db[0] + da[1] * db[1] < 0 ? -1 : 1;   // iki ucun traversi ters yöndeyse teller çaprazlanmasın
      for (const [s, k] of [[-1, 1], [1, 1.25]]) m.sag([ax + da[0] * 5.5 * s, 33.6, ay + da[1] * 5.5 * s], [bx + db[0] * 5.5 * s * f, 33.6, by + db[1] * 5.5 * s * f], sag * k, col, 10);
    }
    return (SC.wires = new GPUMesh(gl, m, gl.LINES));
  }
  // only: oyuncu yeraltında, yalnız o yapı yenilenir; yüzeyin değişiklikleri çıkışı bekler
  function applyDirty(only) {
    for (const [k, [px, py, b]] of SC.dirty) {
      if (only && b !== only) continue;
      SC.dirty.delete(k);
      if (b) { const j = SC.jobs.get('b' + b.id); if (j) markStale(j); continue; }
      const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
      const oj = SC.jobs.get('o' + Math.floor(tx / BLK) * BLK + ',' + Math.floor(ty / BLK) * BLK); if (oj) markStale(oj);
      const ck = ckey(Math.floor(tx / CH), Math.floor(ty / CH)), rj = SC.jobs.get('r' + ck); if (rj) markStale(rj);
      for (const bb of (SC.byChunk && SC.byChunk.get(ck)) || []) { const R = bRect(bb); if (tx >= R[0] - 2 && tx <= R[2] + 2 && ty >= R[1] - 3 && ty <= R[3] + 2) { const j = SC.jobs.get('b' + bb.id); if (j) markStale(j); } }
      terrDirty();
    }
  }
  /* Yeraltı katları (js/underground.js) yüzeyin karolarının yerine geçici olarak kurulur. Oyuncu aşağıdayken yalnız o katın
     parçası çizilir, yüzeyin parçaları ve zemini olduğu gibi bekler: tepe galerinin üstüne binmez, çıkınca yüzey ilk
     karede hazırdır. İnince, çıkınca ve kat değişince yapının parçası beklemeden kurulur: eski kat bir kare bile görünmez */
  function belowSync(gl, W, below) {
    const d = below ? below.depth : null;
    if (SC.belowD === d) return;
    const was = SC.belowB;
    SC.belowB = below; SC.belowD = d; SC.list = null;
    for (const b of new Set([was, below])) {
      const j = b && SC.jobs.get('b' + b.id);
      if (j) try { buildJob(gl, W, j); } catch (e) { markStale(j); }
    }
    if (!below && SC.terr && SC.terr.below) terrDirty(true);   // kayıt yeraltında açıldıysa zemin dokusu o katın karolarıyla kuruldu
  }
  function stream(g, mx, my, VR, film = null) {
    const W = g.world, gl = D3.renderer.gl, now = performance.now();
    if (SC.world !== W) { streamReset(); SC.world = W; if (!SC.pal) SC.pal = D3.palette(); }
    // bina eklendi ya da yıkıldı: dizin yeniden kurulur, planlı parçalara yeni binaların işi eklenir
    if (!SC.byChunk || SC.nB !== W.buildings.length) {
      indexWorld(W);
      const live = new Set(W.buildings);
      for (const [key, j] of [...SC.jobs]) if (j.kind === 'b' && !live.has(j.b)) { dropJob(j); SC.jobs.delete(key); const a = SC.planned.get(j.ck); if (a) a.splice(a.indexOf(key), 1); }
      for (const ck of SC.planned.keys()) for (const b of SC.byChunk.get(ck) || []) addJob('b' + b.id, 'b', (b.x + b.w / 2) * 16, (b.y + b.h / 2) * 16, { b }, ck);
      SC.list = null;
    }
    const below = film ? null : W._below || null;
    if (SC.dirty.size) applyDirty(below);
    belowSync(gl, W, below);
    // yarım çözünürlükte (telefon, zayıf ekran kartı) ağaç, çalı ve boruların ağı sadedir: farkı seçilmeyen üçgenler çizilmez
    const lod = (SC.film ? D3.film.tier === 0 : g.settings.hyRes) ? 1 : 0;
    if (SC.lod !== lod) { if (SC.lod !== undefined) for (const j of SC.jobs.values()) if (j.kind !== 'r') markStale(j); SC.lod = lod; }
    if (SC.terr && !SC.terrStale && (SC.terr.version !== W._groundVersion || SC.terr.heights !== W._heights)) terrDirty();
    // otlar: toplanan ot hemen kaybolur (bloğu yeniden kurulur); gün dönünce yeniden yeşeren otların blokları yenilenir
    const day = g.day;
    if (SC.day !== day) { if (SC.day !== undefined) for (const j of SC.jobs.values()) if (j.regrow) markStale(j); SC.day = day; }
    for (const j of SC.jobs.values()) {
      if (!j.herbs || !j.herbs.length || j.stale || !j.ready) continue;
      for (const h of j.herbs) { const hv = W.harvested.get(h[2]); if (hv !== undefined && hv > day) { markStale(j); break; } }
    }
    // görünen alan (gölge ve uzun nesneler için payla) değen parçalar planlanır, uzaklaşanlar atılır
    const R = VR + 320, P = CH * 16, NC = WW / CH;
    for (let cy = Math.floor((my - R) / P); cy <= Math.floor((my + R) / P); cy++) for (let cx = Math.floor((mx - R) / P); cx <= Math.floor((mx + R) / P); cx++) {
      if (cx < 0 || cy < 0 || cx >= NC || cy >= NC) continue;
      const nx = clamp(mx, cx * P, (cx + 1) * P), ny = clamp(my, cy * P, (cy + 1) * P);
      if ((nx - mx) ** 2 + (ny - my) ** 2 <= R * R) plan(W, cx, cy);
    }
    for (const ck of [...SC.planned.keys()]) {
      const cx = ck % 4096, cy = Math.floor(ck / 4096), nx = clamp(mx, cx * P, (cx + 1) * P), ny = clamp(my, cy * P, (cy + 1) * P);
      if ((nx - mx) ** 2 + (ny - my) ** 2 > (R + 640) ** 2) unplan(ck);
    }
    // kurulacak işler: yakından uzağa; görünen alanda hazır iş yoksa (dünya boş görünür) bütçe büyük
    const pend = [];
    let visReady = false;
    for (const j of SC.jobs.values()) {
      if (below && j.b !== below) continue;
      if (!j.ready || j.stale) pend.push(j);
      else if (!visReady && inV(j.x, j.y, mx, my, VR)) visReady = true;
    }
    const pri = film && film.pri;   // filmde öncelik: çekimin göreceği parçalar önce (js/film.js); 1e6'dan büyüğü bu çekimde görünmez
    // zemin dokusu penceresi: kamera 40 karo kayınca ya da zemin değişince (en sık yarım saniyede bir) yeni pencere arka
    // planda satır satır kurulur (karede ~1,5 ms), bitince yer değiştirir. 64 karoyu aşınca (ışınlanma, ilk açılış) ya da
    // pencere hiç yoksa beklenmez: kalan satırlar o karede tamamlanır
    const terrain = () => {
      const ttx = Math.floor(mx / 16), tty = Math.floor(my / 16);
      if (SC.donor && !SC.terr && !SC.terrJob) {   // zemin penceresi oyununkinin içindeyse yeniden kurulmaz
        const N = SC.donor, D = N.terr;
        if (D && N.world === W && !N.terrStale && !D.below && D.version === W._groundVersion && D.heights === W._heights && Math.max(Math.abs(ttx - (D.rect[0] + TWIN / 2)), Math.abs(tty - (D.rect[1] + TWIN / 2))) <= TSHIFT) { keepMesh(D.mesh); keepMesh(D.tex); SC.terr = Object.assign({}, D); SC.terrT = now; }
      }
      const T0 = SC.terr;
      const off = T0 ? Math.max(Math.abs(ttx - (T0.rect[0] + TWIN / 2)), Math.abs(tty - (T0.rect[1] + TWIN / 2))) : Infinity;
      const hard = off > TSHIFT || SC.terrUrgent, soft = off > TSOFT || (SC.terrStale && now - SC.terrT > 500);
      let TJ = SC.terrJob;
      const hold = below && T0;   // yeraltındayken yüzeyin zemini dondurulur
      if (hard && TJ && (Math.max(Math.abs(ttx - TJ.cx), Math.abs(tty - TJ.cy)) > TSOFT || (SC.terrUrgent && TJ.v !== SC.terrV))) TJ = SC.terrJob = null;
      if (!hold && !TJ && (hard || soft)) {
        const reuse = T0 && off <= TSOFT && T0.version === W._groundVersion && T0.heights === W._heights ? T0 : null;
        const x = reuse ? T0.rect[0] : ttx - TWIN / 2, y = reuse ? T0.rect[1] : tty - TWIN / 2;
        TJ = SC.terrJob = { job: D3.terrainBegin(gl, W, x, y, TWIN, TWIN, reuse), cx: x + TWIN / 2, cy: y + TWIN / 2, v: SC.terrV };
      }
      if (!hold && TJ && TJ.job.step((off > TSHIFT || (SC.terrUrgent && (below || film || (T0 && T0.below)))) && !(film && film.budget < 100) ? Infinity : SC.terrUrgent && !film ? performance.now() + clamp((g.frameMs || 16.7) * 0.3, 2.5, 5) : film ? now + film.budget : performance.now() + clamp((g.frameMs || 16.7) * 0.1, 0.6, 1.6))) {
        SC.terr = TJ.job.finish(); SC.terrJob = null; SC.terr.below = !!below;
        // kurulum sürerken zemin yeniden değiştiyse pencere bayat kalır, yarım saniye sonra yeniden kurulur
        SC.terrT = now; SC.terrStale = TJ.v !== SC.terrV;
        if (!SC.terrStale) SC.terrUrgent = false;
        if (T0) { if (T0.mesh !== SC.terr.mesh) freeMesh(T0.mesh); freeTex(T0.tex); }
      }
    };
    if (pri) terrain();   // film: önce zemin
    if (pend.length) {
      if (pri) { for (const j of pend) j.pr = pri(j); pend.sort((a, b) => a.pr - b.pr); }
      else pend.sort((a, b) => ((a.x - mx) ** 2 + (a.y - my) ** 2) - ((b.x - mx) ** 2 + (b.y - my) ** 2));
      // bütçe ekranın kare süresine göre: 60 Hz'de görünür alanda eksik varken ~8 ms, yoksa ~3 ms; 144 Hz'de yarısı.
      // Eskiden sabit 14 ms'ydi ve bölünemeyen büyük bloklar onu da aşıp kareyi 20-50 ms'ye çıkarıyordu
      // yavaş işlemcide (telefon) karenin geri kalanından artan süreyle de sınırlıdır: kurulum kareyi taşırmaz
      const fm = g.frameMs || 16.7, left = film ? fm : Math.min(fm * 0.85 - Math.max(0, (g.jsMs || 0) - (SC.stats.ms || 0)), BgWork.left - BgWork.used - (MJ.size ? 1.2 : 0));
      let budget = film ? film.budget : visReady ? (pend.some(j => !j.ready && inV(j.x, j.y, mx, my, VR + 120)) ? clamp(Math.min(fm * 0.5, left), 2.5, 9) : clamp(Math.min(fm * 0.2, left), 1, 4)) : 600;
      // oyuncunun yanında değişen blok (toplanan ot, kesilen ağaç, evde konan eşya) beklemez: birkaç karede yenilenir
      const j0 = pend[0]; if (!film && j0.stale && j0.ready && (j0.x - mx) ** 2 + (j0.y - my) ** 2 < 220 * 220) budget = Math.max(budget, clamp(fm * 0.35, 2.5, 6));
      SC.loopT = performance.now();
      for (const j of pend) {
        if (performance.now() - now > budget) break;
        if (pri) {
          if (film.only && j.pr >= 5e5) break;   // yalnız eksikliği görünecek olanlar
          if (j.up) continue;
          if (j.ph && film.hold) {   // yer tutan blok: ayrıntılısı yanında kurulur, çekim değişince yerine geçer (commitUps)
            const t = j.tj || (j.tj = { key: j.key, kind: j.kind, x: j.x, y: j.y, tx: j.tx, ty: j.ty, ready: false, part: null, mesh: null });
            try { if (!buildJob(gl, W, t, now + budget)) break; j.up = t; j.tj = null; } catch (e) { j.tj = null; j.stale = j.ph = false; }
            continue;
          }
        }
        // film: uzaktaki blok önce oyunun sade ağaçlarıyla kurulur (çok daha çabuk), ayrıntılısı arka planda gelir
        const NT = SC.fine && film && D3.film.nature, q = NT && j.kind === 'o' && (j.gen ? j.qk : !j.ready && j.pr > (film.quick || 1e9)), on = q && NT.on; if (NT) j.qk = q;
        if (q) NT.on = false;
        try { if (!buildJob(gl, W, j, now + budget)) break; if (q && j.nat) j.stale = j.ph = true; }
        catch (e) { j.gen = null; j.ready = true; j.stale = false; if (!S.jobErr) { S.jobErr = true; console.warn('3B: sahne parçası kurulamadı', e); } }
        finally { if (q) NT.on = on; }
      }
    }
    if (!pri) terrain();
    if (!SC.list) {
      const parts = [], bparts = new Map(), fires = [], leafy = [], herbs = [], arts = [], steam = [];
      for (const j of SC.jobs.values()) {
        if (!j.ready || (below && j.b !== below)) continue;
        if (j.kind === 'b') { if (j.part && j.part.depth === (j.b.depth || null)) { parts.push(j.part); bparts.set(j.b.id, j.part); if (j.part.ann) parts.push(j.part.ann); } }
        else if (j.mesh && j.subs) for (const q of j.subs) parts.push({ mesh: q });
        else if (j.mesh) parts.push({ mesh: j.mesh, rails: j.kind === 'r' });
        if (j.fires) for (const f of j.fires) fires.push(f);
        if (j.leafy) for (const q of j.leafy) leafy.push(q);
        if (j.herbs) for (const q of j.herbs) herbs.push(q);
        if (j.arts) for (const q of j.arts) arts.push(q);
        if (j.steam) for (const q of j.steam) steam.push(q);
      }
      SC.list = { parts, bparts, fires, leafy, herbs, arts, steam };
    }
    SC.stats.ms = performance.now() - now; SC.stats.jobs = SC.jobs.size; SC.stats.pend = pend.length; if (!film) { BgWork.need = pend.length > 0; BgWork.spend(SC.stats.ms); }
    if (pri) { let n = 0; for (const j of pend) if (j.pr < 5e5 && (!j.ready || j.stale) && !j.up) n++; SC.stats.need = n; }   // bu çekim için eksik kalan
    if (!SC.terr) { SC.stats.pend++; return null; }   // sinematik deposu arka planda kuruluyor (js/film.js)
    const sc = SC.scene || (SC.scene = { OX: 0, OZ: 0, lines: null });
    sc.parts = [...(below ? [] : [SC.terr]), ...SC.list.parts, ...(D3.extraParts || [])];
    sc.bparts = SC.list.bparts; sc.fires = SC.list.fires; sc.leafy = SC.list.leafy;
    sc.herbs = SC.list.herbs; sc.arts = SC.list.arts; sc.steam = SC.list.steam;
    sc.lines = below ? null : wiresMesh(gl, W);
    sc.tiles = { tex: SC.terr.tex, rect: SC.terr.rect }; sc.pal = SC.pal;
    return (S.scene = sc);
  }

  /* ---------------- yükseklikli efektler ----------------
     2D'de yükseklik ekranda yukarı kaymayla çizilir: duman, buhar, kıvılcım ve nefes y'de "yukarı" gider, kuşlar ve
     bayraklar yerdeki noktalarının üstünde durur. 3B'de her biri yerdeki noktası ve yerden yüksekliğiyle izdüşürülür:
     parçacığın doğduğu yükseklik (h0) ve yükselme hızı (rv) kaydedilir, yükselme ayrıca toplanır (ry). */
  const PH = { smoke: 9, steam: 1, dust: 1, breath: 14, ember: 4, flash: 10, ring: 0, spark: 6, blood: 8, debris: 3, feather: 6, splash: 0, tracer: 10, text: 22 };
  const RISE_ALL = { steam: 1, ember: 1 };
  const TRAIN_SMOKE = { h: 21 * TRAIN_K, dy: 6 * TRAIN_K, rise: -12 };   // lokomotif bacası (vagon modeli TRAIN_K katı)
  if (typeof Particles !== 'undefined') {
    const padd = Particles.prototype.add, pupd = Particles.prototype.update;
    Particles.prototype.add = function (type, x, y, vx, vy, ...a) {
      const p = padd.call(this, type, x, y, vx, vy, ...a);
      if (p) {
        p.muzzleShot = null;
        const c = S.pctx;
        p.h0 = c ? c.h : (PH[type] || 0); p.dy0 = c ? c.dy : (type === 'ember' ? 4 : 0);
        p.rv = c && c.rise !== undefined ? c.rise : RISE_ALL[type] ? vy : 0; p.ry = 0;
      }
      return p;
    };
    // yükselme payı oyunun hız güncellemesiyle aynı sırada toplanır (önce konum, sonra hız)
    Particles.prototype.update = function (dt) {
      const L = this.list;
      for (let i = 0; i < L.length; i++) {
        const p = L[i], ty = p.type;
        if (p.rv === undefined) continue;
        if (ty === 'smoke' || ty === 'steam') { p.ry += p.rv * dt; p.rv = p.rv * 0.98 - 6 * dt; }
        else if (ty === 'breath') { p.ry += p.rv * dt; p.rv = p.rv * 0.94 - 3 * dt; }
        else if (ty === 'ember') { p.ry += p.rv * dt; p.rv -= 10 * dt; }
      }
      return pupd.call(this, dt);
    };
  }
  if (typeof Train !== 'undefined') {
    const tu = Train.prototype.update;
    Train.prototype.update = function (dt) { S.pctx = TRAIN_SMOKE; try { return tu.call(this, dt); } finally { S.pctx = null; } };
  }
  // baca ve kamp dumanı (FX.smoke): yükselme hızı üstel söner; doğduğu yer ve yükseklik kaydedilir
  {
    const fpuff = FX.puff;
    FX.puff = function (x, y, vx, vy, ...a) {
      const n = this.smoke.length, r = fpuff.call(this, x, y, vx, vy, ...a);
      if (this.smoke.length > n) { const p = this.smoke[this.smoke.length - 1], c = S.fctx; p.ys = y; p.vy0 = vy; p.gy = y + (c ? c.dy : 0); p.h0 = c ? c.h : 0; }
      return r;
    };
    const fireSmoke = FX.fireSmoke;
    FX.fireSmoke = function (...a) { S.fctx = { dy: 5, h: 7 }; try { return fireSmoke.apply(this, a); } finally { S.fctx = null; } };
    // fabrikanın bacası: makineler dönerken koyu ve yüksek duman, kazan sönerken incelir (js/factory.js)
    const fabSmoke = (fx, b, ch, dt, K) => {
      if (b.shut || (ch[0] - K.cx) ** 2 + (ch[1] - K.cy) ** 2 > 900 * 900) return; const N = G.fabNow(); if (!N || !(N.on || N.why === 'lunch')) return;
      if (Math.random() > (G.settings.smoke ? 6.5 : 3.2) * (N.on ? 1 : 0.35) * dt) return; S.fctx = { dy: 0, h: ch[2] };
      try { const d = N.on ? '104,98,94' : '176,172,168'; fx.puff(ch[0] + rnd(-1.5, 1.5), ch[1], rnd(-2, 3), rnd(-13, -9), rnd(2.4, 3.2), rnd(3.4, 4.8), rnd(4.6, 6.4), 0.42, d); } finally { S.fctx = null; }
    };
    // 3B'de bacalar: ocaklı binaların gerçek bacasının tepesinden (oyunun sabah, akşam ve soğuk kuralıyla)
    const chimneys = FX.chimneys;
    FX.chimneys = function (dt, ...a) {
      if (!on3D() || !S.scene) return chimneys.call(this, dt, ...a);
      const h = G.hour, IB = G.insideB, morning = h >= 5.5 && h < 10, evening = h >= 17 && h < 23, coldK = this.temp < 8;
      const rate = G.settings.smoke ? 2.6 : 1.3, K = S.cam;
      for (const part of S.scene.bparts.values()) {
        const ch = part.chimney, b = part.b;
        if (ch && b.type === 'armsworks') { fabSmoke(this, b, ch, dt, K); continue; }
        if (!ch || b.def.ruin || b === IB || b.shut) continue;
        if ((ch[0] - K.cx) ** 2 + (ch[1] - K.cy) ** 2 > 640 * 640) continue;
        const k = hash2(b.x, b.y, 11);
        const on = coldK ? k < 0.9 : (morning || evening) ? k < 0.72 : h >= 23 || h < 5.5 ? k < 0.15 : k < 0.3;
        if (!on || Math.random() > rate * dt) continue;
        S.fctx = { dy: 0, h: ch[2] };
        try { this.puff(ch[0] + rnd(-0.8, 0.8), ch[1], rnd(-1.5, 1.5), rnd(-8, -6), 1.3, rnd(1.9, 2.5), rnd(3.2, 4.2), 0.34, '212,208,204'); } finally { S.fctx = null; }
      }
    };
  }
  // kamp ateşleri (kıvılcım ve duman kaynağı) ve sonbahar yaprakları: 2D'de zemin çiziminde üretilir, 3B'de burada
  function sceneFx(g, sc, dt, near) {
    for (const f of sc.fires) {
      if (!near(f[0], f[1], 20)) continue;
      if (Math.random() < dt * 6) g.parts.add('ember', f[0], f[1] - 4, 0, -10, 1, 1);
      FX.fireSource(f[0], f[1]);
    }
    if (g.world.season === 2 && g.settings.ambient) for (const q of sc.leafy) if (near(q[0], q[1], 0)) FX.leafTree(q[0], q[1], q[2]);
    // kaplıca buharı (2D'deki sıklıkla)
    for (const q of sc.steam) if (near(q[0] + 8, q[1] + 8, 60) && Math.random() < dt * 18) g.parts.add('steam', q[0] + rnd(-40, 56), q[1] + rnd(-40, 56), rnd(-4, 4), -6, 2.5, 3);
  }
  const inV = (x, y, mx, my, R) => (x - mx) ** 2 + (y - my) ** 2 < R * R;
  // kazı yerinin parıltısı (toplanana dek) ve yakındaki otun ışıltısı (2D'deki gibi; yerde, görüntüdeki yerinde)
  function marks3D(c, g, sc, mx, my, VR) {
    const W = g.world, P = g.player, t = g.t, day = g.day;
    for (const a of sc.arts) {
      if (!inV(a[0], a[1], mx, my, VR) || W.harvested.get(a[2]) !== undefined) continue;
      const q = w2s(a[0], a[1], fz(a[0], a[1]) + 1.5);
      Spr.sparkle(c, q[0], q[1], t + (a[2] % WW));
    }
  }
  /* ---------------- tanecikler ----------------
     Oyunun parçacıkları (G.parts), baca dumanı, yapraklar, toz şeytanları ve fizik katmanının tanecikleri (js/physics3d.js)
     tek dizide ekran kartına gider: derinliğe göre çizilir, binanın arkasındaki duman görünmez, gece yakın ışıklarla
     aydınlanır. İz çizgisi ve yazı 2D katmanda kalır (parts3D). */
  const BITS = new D3.BitBuffer(2200), RGB = new Map();
  const rgbOf = (c) => {
    if (!c) return [1, 1, 1];
    let v = RGB.get(c);
    if (!v) {
      if (c[0] === '#') v = C(c); else { const m = c.match(/[\d.]+/g); v = [m[0] / 255, m[1] / 255, m[2] / 255]; }
      if (RGB.size > 400) RGB.clear();
      RGB.set(c, v);
    }
    return v;
  };
  const seedOf = (p) => p._sd === undefined ? (p._sd = Math.random() * 50) : p._sd;
  function bitsOf(g, sc, mx, my, VR, lights, env) {
    let n = 0;
    const O = sc.OX, Q = sc.OZ, put = (x, y, h, s, c, a, k, soft, seed, glow = 0, bx = 0, by = 0, bz = 0) => { if (a > 0.004) n = BITS.add(n, x - O, h, y - Q, s, c[0], c[1], c[2], a, bx, by, bz, k, soft, seed, glow); };
    const L = G.parts.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], ty = p.type;
      if (ty === 'tracer' || ty === 'text') continue;
      const ry = p.ry || 0, shot = p.muzzleShot;
      let gx = p.x, gy = p.y - ry + (p.dy0 || 0);
      if (!inV(gx, gy, mx, my, VR + 40)) continue;
      const a = p.life / p.max;
      let h = (p.h0 || 0) - ry;
      if (ty === 'chip' || ty === 'drop' || ty === 'bile' || ty === 'casing') h = p.z;
      else if (ty === 'blood' || ty === 'feather') h = (p.h0 || 6) * a;
      h += fz(gx, gy);
      if (shot?.tip) { h = shot.tip[1] - ry; gx = shot.tip[0] + gx - shot.x; gy = shot.tip[2] + gy - shot.y; }
      switch (ty) {
        case 'smoke': put(gx, gy, h, p.size * 1.35, rgbOf(p.col || '200,200,200'), a * 0.44, 0, 5, seedOf(p)); break;
        case 'steam': put(gx, gy, h, p.size * 1.4, [0.95, 0.96, 0.97], a * 0.32, 0, 6, seedOf(p)); break;
        case 'breath': put(gx, gy, h, p.size * 1.3, [0.93, 0.95, 0.98], a * 0.34, 0, 3, seedOf(p)); break;
        case 'dust': put(gx, gy, h + p.size * 0.4, p.size * 1.5, rgbOf(p.col || '170,140,100'), a * 0.40, 0, 4, seedOf(p)); break;
        case 'blood': put(gx, gy, h, p.size * 0.6, [0.5, 0.05, 0.05], Math.min(1, a * 2), 5, 0.3, 0); break;
        case 'spark': put(gx, gy, h, 0.42, [2.2, 1.5, 0.6], a, 3, 0.3, 0, 1, -p.vx * 0.028, 0.6, -p.vy * 0.028); break;
        case 'ember': put(gx, gy, h, 1.0, [2.2, 0.8 + a * 0.6, 0.25], a, 2, 0.5, 0, 1); break;
        case 'debris': put(gx, gy, h, p.size * 0.6, rgbOf(p.col || '#6a5a4a'), Math.min(1, a * 3), 1, 0.3, seedOf(p) + p.life * 1.1); break;
        case 'feather': put(gx, gy, h, 0.9, rgbOf(p.col || '#e8e0d0'), a, 1, 0.3, seedOf(p) + p.life * 0.5); break;
        case 'splash': put(gx, gy, h + 0.35, p.size * (1.5 - a) * 1.1, [0.85, 0.94, 0.98], a * 0.75, 4, 1, seedOf(p)); break;
        case 'flash': put(gx, gy, h, p.size * (0.7 + a) * 1.3, [1.9, 1.25, 0.55], a * 0.75, 2, 3, 0, 1); put(gx, gy, h, p.size * 0.6, [2.6, 2.3, 1.6], a, 2, 2, 0, 1); break;
        case 'ring': put(gx, gy, h + 1, p.size * (1.2 - a), [1.0, 0.86, 0.66], a * 0.5, 4, 1, 3, 1); break;
        case 'chip': put(gx, gy, h, p.size * 0.55, rgbOf(p.col), Math.min(1, a * 3), 1, 0.3, seedOf(p) + p.life * 0.9); break;
        case 'drop': put(gx, gy, h, 0.5, [0.84, 0.92, 0.96], a, 5, 0.3, 0, 0, -(p.vx || 0) * 0.02, -(p.vz || 0) * 0.02, -(p.vy || 0) * 0.02); break;
        case 'bile': put(gx, gy, h, p.size * 0.6, [0.58, 0.65, 0.2], Math.min(0.9, a * 1.8), 5, 0.3, 0); break;
        case 'casing': put(gx, gy, h, 0.55, rgbOf(p.col), Math.min(1, a * 4), 1, 0.3, p.life * 2.2); break;
      }
    }
    for (const p of FX.smoke) {
      const age = p.max - p.life, k = p.life / p.max, a = p.a * Math.min(1, (1 - k) * 5) * Math.sqrt(k);
      if (a < 0.005) continue;
      let gy = p.y, h = 0;
      if (p.vy0 !== undefined) { const ry = p.vy0 * (1 - Math.exp(-0.25 * age)) / 0.25; gy = p.gy + (p.y - p.ys - ry); h = p.h0 - ry; }
      if (inV(p.x, gy, mx, my, VR + 40)) put(p.x, gy, h + fz(p.x, gy), p.s * 1.35, rgbOf(p.col), a * 1.15, 0, 6, seedOf(p));
    }
    for (const q of FX.leaves) if (q.z > 0 && inV(q.x, q.y, mx, my, VR)) put(q.x, q.y, fz(q.x, q.y) + q.z, 0.5 + 0.4 * Math.abs(Math.sin(q.ph)), rgbOf(q.c), 1, 1, 0.3, q.ph * 0.2);
    for (const d of Juice.devils || []) {
      if (!inV(d.x, d.y, mx, my, VR + 60)) continue;
      const fade = Math.min(1, d.t / 4, (d.life - d.t) / 4), c = rgbOf((typeof DUST_C !== 'undefined' && DUST_C[g.world.tileAtPx(d.x, d.y)]) || '190,160,120'), z0 = fz(d.x, d.y);
      put(d.x, d.y, z0 + 2, 9, c, 0.22 * fade, 0, 5, 3);
      for (let i = 0; i < 22; i++) {
        const z = i / 22, r = 2 + z * 7, a = g.t * 7 + i * 0.8, sway = Math.sin(g.t * 1.3 + z * 3) * z * 4;
        put(d.x + Math.cos(a) * r + sway, d.y + Math.sin(a) * r, z0 + z * d.h, 2.4 + z * 3.2, c, (0.26 - z * 0.13) * fade, 0, 4, i * 2.7);
      }
    }
    // toplanabilir ot: yakındaysa çevresinde yerde hafif parıltı
    const P = g.player, day = g.day;
    for (const h of sc.herbs) {
      if ((h[0] - P.x) ** 2 + (h[1] - P.y) ** 2 > 3600) continue;
      const hv = g.world.harvested.get(h[2]);
      if (hv === undefined || hv <= day) put(h[0], h[1], fz(h[0], h[1]) + 0.3, 7.5 + Math.sin(g.t * 4), [1.0, 0.94, 0.7], 0.15, 9, 1, 0, 1);
    }
    // yön gösteren merdiven: basamaklar boyunca yürüyen altın ışıklar
    const SP = stairPath(g);
    if (SP) {
      let len = 0; const L = [0]; for (let i = 1; i < SP.length; i++) L.push(len += Math.hypot(SP[i][0] - SP[i - 1][0], SP[i][1] - SP[i - 1][1]));
      for (let k = 0; k < 9; k++) {
        const f = ((k / 9 + g.t * 0.16) % 1), d = f * len; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
        const q = (d - L[i - 1]) / (L[i] - L[i - 1]), x = SP[i - 1][0] + (SP[i][0] - SP[i - 1][0]) * q, y = SP[i - 1][1] + (SP[i][1] - SP[i - 1][1]) * q, a = Math.sin(Math.PI * f);
        put(x, y, fz(x, y) + 0.8, 6.5, [1.0, 0.84, 0.36], 0.75 * a, 9, 1, 0, 1); put(x, y, fz(x, y) + 2.4, 1.3, [1.6, 1.25, 0.5], 0.9 * a, 2, 1, k, 1);
      }
    }
    if (g._fireS) n = Burn.bits(g, BITS, n, O, Q);
    n = Blaze.bits(g, BITS, n, O, Q);
    n = Phys.pack(BITS, n, O, Q);
    n = beams(g, n, O, Q, env);
    // gece: yakındaki ışık tozu ve dumanı aydınlatır (fener, ateş, far)
    if (env.night && n && lights.length) {
      const D = BITS.data;
      for (let i = 0; i < n; i++) {
        const o = i * 16;
        if (D[o + 14] > 0.5) continue;
        let r = 0, gg = 0, b = 0;
        for (const q of lights) {
          const dx = D[o] - q.p[0], dz = D[o + 2] - q.p[2];
          if (Math.abs(dx) > q.r || Math.abs(dz) > q.r) continue;
          const dy = D[o + 1] - q.p[1], ds = Math.sqrt(dx * dx + dy * dy + dz * dz);
          let v = 1 - ds / q.r;
          if (v <= 0) continue;
          v *= v * q.k;
          if (q.dir) v *= ramp01(((dx * q.dir[0] + dy * q.dir[1] + dz * q.dir[2]) / (ds || 1) - q.cone) / ((1 - q.cone) * 0.62));
          r += v * q.c[0]; gg += v * q.c[1]; b += v * q.c[2];
        }
        if (r > 0.01) { D[o + 4] *= 1 + r * 1.9; D[o + 5] *= 1 + gg * 1.9; D[o + 6] *= 1 + b * 1.9; }
      }
    }
    BITS.n = n;
    return BITS;
  }
  // araç farlarının huzmesi ve camındaki parıltı (lightsOf doldurur)
  function beams(g, n, O, Q, env) {
    for (const b of S.beams || []) {
      n = BITS.add(n, b.p[0], b.p[1], b.p[2], 15, 1.0, 0.93, 0.74, 0.16 * b.k, b.d[0] * 74, b.d[1] * 74, b.d[2] * 74, 6, 1, 0, 1);
      n = BITS.add(n, b.p[0] + b.d[0], b.p[1], b.p[2] + b.d[2], 4.6, 1.5, 1.35, 1.0, 0.75 * Math.min(1, b.k), 0, 0, 0, 2, 2, 0, 1);
    }
    // sarkan kayışlar (dizgin) ve otomobil camı
    for (const q of S.straps || []) {
      let x = q.a[0], y = q.a[1], z = q.a[2];
      for (let i = 1, N = q.n || 6; i <= N; i++) {
        const u = i / N, X = q.a[0] + (q.b[0] - q.a[0]) * u, Y = q.a[1] + (q.b[1] - q.a[1]) * u - Math.sin(u * Math.PI) * q.sag + (q.w ? 1.8 * Math.exp(-(((q.w * 1.5 - 0.3 - u) / 0.16) ** 2)) : 0), Z = q.a[2] + (q.b[2] - q.a[2]) * u;
        n = BITS.add(n, x, y, z, q.r, q.c[0], q.c[1], q.c[2], 1, X - x, Y - y, Z - z, 8, 0.3, 0, 0);
        x = X; y = Y; z = Z;
      }
    }
    const day = env.night ? 0.42 : 1;
    for (const q of S.glass || []) { n = BITS.add(n, q.c[0], q.c[1], q.c[2], q.hw, 0.66 * day, 0.80 * day, 0.88 * day, 1, q.up[0], q.up[1], q.up[2], 7, q.sd[0], q.sd[2], 0); BITS.data[(n - 1) * 16 + 15] = q.ph; }
    return n;
  }
  // 2D katmanda kalan parçacıklar: merminin izi ve yükselen yazı
  function parts3D(c, mx, my, VR) {
    const L = G.parts.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (p.type !== 'tracer' && p.type !== 'text') continue;
      const ry = p.ry || 0, gx = p.x, gy = p.y - ry + (p.dy0 || 0);
      if (!inV(gx, gy, mx, my, VR + 40)) continue;
      const a = p.life / p.max, h = (p.h0 || 0) - ry + fz(gx, gy), shot = p.muzzleShot;
      const [X, Y] = shot?.tip ? w2s(shot.tip[0] + gx - shot.x, shot.tip[2] + gy - shot.y, shot.tip[1] - ry) : w2s(gx, gy, h);
      if (p.type === 'tracer') { const e = w2s(p.x2, p.y2, h - fz(gx, gy) + fz(p.x2, p.y2)); c.strokeStyle = `rgba(255,240,190,${a * 0.9})`; c.lineWidth = 1; c.beginPath(); c.moveTo(X, Y); c.lineTo(e[0], e[1]); c.stroke(); }
      else { c.fillStyle = p.col; c.globalAlpha = Math.min(1, a * 2); c.font = '7px monospace'; c.textAlign = 'center'; c.fillText(p.size, X, Y); c.globalAlpha = 1; }
    }
  }
  // ok (gövde hizasında uçar) ve atılan dinamit (havada yay çizer, gölgesi yerde)
  function projs3D(c, g) {
    if (typeof Rope !== 'undefined') Rope.all3D(c, g, w2s, fz);   // kement: baş üstünde dönen ilmek, uçan ilmek, ip fiziği
    for (const p of g.projs) {
      if (p.type === 'arrow') {
        const h = 10 + fz(p.x, p.y), a = w2s(p.x, p.y, h), b = w2s(p.x - Math.cos(p.ang) * 7, p.y - Math.sin(p.ang) * 7, h);
        c.strokeStyle = '#6a4a2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        c.fillStyle = '#e8e0d0'; c.fillRect(b[0] - 1, b[1] - 1, 2, 2);
      }
    }
  }
  // baca dumanı, yaprak ve toz şeytanı ekran kartında (bitsOf); burada yalnız düşen yaprağın yerdeki gölgesi
  function fxHigh3D(c, mx, my, VR) {
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (const q of FX.leaves) { if (q.z <= 0 || !inV(q.x, q.y, mx, my, VR)) continue; const sh = w2s(q.x, q.y, fz(q.x, q.y)); c.fillRect(sh[0], sh[1], 1, 1); }
  }
  function juiceHigh3D(c) { if (G.antics.fish) Antics.drawFish(c, G.antics.fish, w2s); }
  // ateş böcekleri (iki tür): yerden biraz yukarıda
  function flies3D(c, mx, my, VR) {
    c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(16,12,10,0.8)'; G.remFlies((x, y, h) => { if (!inV(x, y, mx, my, VR)) return; const s = w2s(x, y, h + fz(x, y)); c.fillRect(s[0] - 0.5, s[1] - 0.5, 1, 1); });   // leşin sinekleri
    c.globalCompositeOperation = 'lighter';
    for (const q of G.amb.flies) {
      const a = Math.max(0, Math.sin(q.t * 3 + q.life)) * Math.min(1, q.life - q.t);
      if (a <= 0.05 || !inV(q.x, q.y, mx, my, VR)) continue;
      const s2 = w2s(q.x, q.y, 5 + fz(q.x, q.y));
      c.fillStyle = `rgba(200,255,120,${a * 0.25})`; c.beginPath(); c.arc(s2[0], s2[1], 3, 0, TAU2); c.fill();
      c.fillStyle = `rgba(240,255,180,${a})`; c.fillRect(s2[0] - 0.5, s2[1] - 0.5, 1, 1);
    }
    c.globalCompositeOperation = 'source-over';
  }
  function glow3D(c, mx, my, VR) {
    if (G.antics.swarm) Antics.drawSwarm(c,G.antics.swarm,w2s);
    const F = Juice.flies;
    if (!F || !F.length || !G.glowSpr) return;
    c.globalCompositeOperation = 'lighter';
    for (const f of F) {
      const b = Math.max(0, Math.sin(f.ph)) ** 3;
      if (b < 0.05 || !inV(f.x, f.y, mx, my, VR)) continue;
      const q = w2s(f.x, f.y, 6 + fz(f.x, f.y));
      c.globalAlpha = b * 0.5; c.drawImage(G.glowSpr, q[0] - 4, q[1] - 4, 8, 8);
      c.globalAlpha = b; c.fillStyle = '#e8ff90'; c.fillRect(q[0], q[1], 1, 1);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  /* ---------------- zemin izleri ve bulut gölgesi ----------------
     Oyunun kendi 2D zemin çizimleri (ayak/toynak izi, kardaki iz, sudaki halka, yere düşen yaprak, ıslak zemin ve
     birikinti, dinamit yanığı, yere düşen şapka, şahin gölgesi) görünen alanın çevresindeki 1024 px'lik bir tuvale
     dünya koordinatıyla çizilir; 3B zemin bu dokudan okur (binaların ve canlıların arkasında kalan iz görünmez).
     Saniyede ~15 kez ya da pencere kayınca yenilenir. */
  const DEC = { cv: null, ctx: null, x0: NaN, y0: NaN, t: 0, sig: -1, empty: false };
  function decals(g, sc, mx, my) {
    // tuval görünen alanın köşegeni kadar (64'ün katı): telefonda 1024 yerine 704, yüklenen bayt yarı yarıya az
    const N = clamp(Math.ceil((Math.hypot(g.vw, g.vh / S.cam.st) + 128) / 64) * 64, 640, 1024), slow = Touch.on ? 1.8 : 1;
    // telefonda bu tuval işlemcide durur: dokuya yüklenirken ekran kartından geri okunup kareyi bekletmez
    if (!DEC.cv) { DEC.cv = document.createElement('canvas'); DEC.ctx = DEC.cv.getContext('2d', { willReadFrequently: Touch.avail }); }
    if (DEC.cv.width !== N) { DEC.cv.width = DEC.cv.height = N; DEC.x0 = NaN; DEC.empty = false; }
    const x0 = Math.round(mx / 64) * 64 - N / 2, y0 = Math.round(my / 64) * 64 - N / 2, now = performance.now();
    // 1024×1024'lük tuval her yenilemede baştan çizilip ekran kartına yüklenir (4 MB). Eskiden içerik olmasa da saniyede 15
    // kez yükleniyordu: şimdi çizilecek iz yoksa hiç (boş doku kalır), yalnız sönen izler varken saniyede 4, yeni iz düşünce
    // ya da kıpırdayan halka ve yağmur varken saniyede 15 kez
    const J = Juice, wet = J.wet > 0.02 && !g.insideB;
    const RS = g.remStains(), rs = RS.length ? g.remSig(RS) + 1 : 0;   // kan, çürüme ve ocak lekeleri: durağan
    const live = Ruts.list.length || FX.tracks.length || FX.snowTracks.length || FX.ripples.length || (J.decals && J.decals.length) || wet, busy = live || rs;
    const sig = ((FX.tracks.length * 31 + FX.snowTracks.length) * 31 + ((J.decals && J.decals.length) || 0)) * 31 + Ruts.v + rs * 0.5;
    const anim = FX.ripples.length > 0 || (wet && ((g.envCache && g.envCache.rain) || 0) > 0.2);
    const moved = x0 !== DEC.x0 || y0 !== DEC.y0, age = now - DEC.t;
    if (!busy && DEC.empty) return [x0 - sc.OX, y0 - sc.OZ, N, N];   // boş doku: kamera kaysa da boş
    if (!moved && !live && DEC.live === false && sig === DEC.sig) return [x0 - sc.OX, y0 - sc.OZ, N, N];   // yalnız durağan leke var: yeniden yüklenmez
    if (!moved && (age < 66 * slow || (age < 250 * slow && !anim && sig === DEC.sig && busy))) return [x0 - sc.OX, y0 - sc.OZ, N, N];
    // telefonda (yavaş işlemci: bir yenileme ~10-20 ms) at ya da araba iz bırakırken saniyede en çok 4 kez; kare taşmasın. Tuval
    // görünenden her yana 64 birim geniş: arada eski yerinde kalması görünmez
    if (Touch.on && !anim && age < 240 && DEC.x0 === DEC.x0 && Math.max(Math.abs(x0 - DEC.x0), Math.abs(y0 - DEC.y0)) <= 64) return [DEC.x0 - sc.OX, DEC.y0 - sc.OZ, N, N];
    DEC.t = now; DEC.x0 = x0; DEC.y0 = y0; DEC.sig = sig; DEC.empty = !busy; DEC.live = !!live;
    const c = DEC.ctx, C = g.cam, sv = [C.ox, C.oy, g.vw, g.vh];
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
    c.setTransform(1, 0, 0, 1, -x0, -y0);
    try {
      // FX.drawGround penceresini oyunun kamerasından alır: çizim süresince kamera bu tuvali gösterir
      C.ox = x0 + 10; C.oy = y0 + 10; g.vw = N - 20; g.vh = N - 20;
      FX.drawGround(c);
      J.hats3D = true;   // şapkalar 3B gövde (js/physics3d.js)
      Juice.drawGround(c, x0, y0, x0 + N, y0 + N);
    } catch (e) { fault('zemin izleri', e); }
    finally { J.hats3D = false; C.ox = sv[0]; C.oy = sv[1]; g.vw = sv[2]; g.vh = sv[3]; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    D3.renderer.decalUpload(DEC.cv);
    return [x0 - sc.OX, y0 - sc.OZ, N, N];
  }
  // bulut gölgesi: oyunun bulut ayarı, gün ışığı, örtü ve sisiyle (FX.drawClouds) aynı güç; desen rüzgârla kayar
  function cloudOf(g, sc) {
    if (!g.settings.clouds || g.insideB || (typeof PERF_OFF !== 'undefined' && PERF_OFF.clouds)) return null;
    const dl = g.daylight;
    if (dl < 0.3) return null;
    const cover = (g.weather && g.weather.cloud) || 0, env = g.envCache || {};
    const alpha = 0.2 * clamp((dl - 0.3) / 0.4, 0, 1) * (1 - clamp((cover - 0.45) / 0.4, 0, 1) * 0.85) * (1 - (env.fog || 0) * 0.8);
    if (alpha < 0.03) return null;
    return [FX.cloudOff.x - sc.OX, FX.cloudOff.y - sc.OZ, alpha / 0.2 * 0.55, clamp(0.28 + cover * 0.45, 0, 1)];
  }

  /* ---------------- çizim ---------------- */
  /* ---------------- hata dayanıklılığı ----------------
     Hiçbir hata 3B'yi kapatmaz. Çizimin bir parçası hata verirse (bir kasabalı, bir iz, bir parıltı) yalnız o parça o karede
     atlanır; karenin tamamı hata verirse ekranda önceki kare kalır, sonraki kare yeniden denenir. Her hata bir kez konsola
     yazılır, sayısı hata ayıklama bilgisinde görünür (D3.faults) */
  const FLT = D3.faults = new Map();
  function fault(where, e) {
    const k = where + ': ' + ((e && e.message) || e), q = FLT.get(k);
    if (q) { q.n++; q.f = S.frames; return; }
    if (FLT.size > 60) return;
    FLT.set(k, { n: 1, f: S.frames, at: String((e && e.stack) || '').split('\n').slice(1, 4).map(x => x.trim()).join(' < ') });
    console.error('3B ' + k, e);
  }
  const safe = (where, fn, def) => { try { return fn(); } catch (e) { fault(where, e); return def; } };
  const clean = (c) => { for (let i = 0; i < 16; i++) c.restore(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingEnabled = false; };
  function broken(g, e) {
    clean(g.ctx);
    const gl = D3.renderer && D3.renderer.gl;
    if (gl && gl.isContextLost()) { S.lost = true; return; }
    fault('kare', e);
    if ((S.bad = (S.bad || 0) + 1) % 90 === 0) rebuild();   // arka arkaya 90 kare: önbellekler ve çizici baştan kurulur
  }
  /* Bağlam koptu (telefonda uygulama arka plana geçince, bellek darlığında, ekran kartı sürücüsü yenilenince): eski bağlamın
     bütün GL nesneleri (model ağları, akan sahne parçaları, zemin dokusu) bırakılır, çizici ve sahne baştan kurulur. Kaç kez
     koparsa kopsun yeniden kurulur */
  function rebuild() {
    try { streamReset(); } catch (e) {}
    S.meshes.clear(); S.skels.clear(); S.lazy = new WeakMap();
    const R = D3.renderer; D3.renderer = null; S.lost = false;
    if (R) try { const x = R.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}   // eski bağlam ekran kartında yer tutmasın
  }
  /* Çizici şu an kurulamıyor (sürücü yenileniyor ya da WebGL2 kapalı): oyun durur, kendiliğinden yeniden denenir; birkaç saniye
     sürerse ne yapılacağını söyleyen bir kart çıkar. 3B açılınca oyun kaldığı yerden sürer */
  const DOWN = { on: false, n: 0, t0: 0, el: null };
  function goDown(e) {
    if (DOWN.on) return;
    DOWN.on = true; DOWN.n = 0; DOWN.t0 = performance.now(); console.warn('3B çizici kurulamadı, yeniden denenecek', e);
    const again = () => {
      if (!DOWN.on) return;
      let ok = false; if (!document.hidden) try { openRenderer(); ok = true; } catch (x) {}
      if (ok) { DOWN.on = false; if (DOWN.el) { DOWN.el.remove(); DOWN.el = null; } G.mapBack = true; return; }
      if (!DOWN.el && performance.now() - DOWN.t0 > 2500) downCard();
      setTimeout(again, Math.min(3000, 200 * 2 ** DOWN.n++));
    };
    setTimeout(again, 120);
  }
  function downCard() {
    const el = DOWN.el = document.createElement('div'); el.id = 'gl-down';
    el.innerHTML = `<div class="gd-in"><div class="gd-t">${Tr('3B çizim başlatılamadı')}</div><div class="gd-s">${Tr('Tarayıcının donanım hızlandırmasını aç ya da ekran kartı sürücüsünü güncelle. Oyun kendiliğinden yeniden deniyor.')}</div><button type="button">${Tr('Yenile')}</button></div>`;
    el.querySelector('button').onclick = () => { try { if (G.state === 'play') G.saveGame(true); } catch (x) {} location.reload(); };
    document.body.appendChild(el);
  }
  D3.down = () => DOWN.on;
  /* yalnız test düzeneği (T2D): yazılım çiziminde 3B açılmadı, eski çizimle sürer */
  function testFlat(g, e) {
    S.ok = false; S.soft = e && typeof e === 'object' ? !!e.soft : !!S.soft; S.err = String((e && e.message) || e);
    g.settings.gfx = 0; if (g.player) g.player.heldTool = null;
    try { g.saveSettings(); } catch (x) {}
    g.resize();
  }
  function openRenderer() {
    if (D3.renderer) return;
    D3.renderer = new Renderer();
    const cv = D3.renderer.cv;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (D3.renderer && D3.renderer.cv === cv) S.lost = true; });   // bırakılan eski bağlam sayılmaz
  }
  /* ---------------- telefonda doğrudan görüntü ----------------
     3B görüntü ekrana kendi tuvalinden (#glc) gelir, oyunun tuvali (#game) onun üstünde saydam bir katmandır: işaretler, yağmur,
     nişangâh. Eskiden 3B görüntü her karede oyunun tuvaline kopyalanıyordu; Safari'de bu kopya ekran kartının kareyi bitirmesini
     bekletebilir. Oyunun tuvalinde birleşik görüntü gereken karelerde (küçük resim, filmden dönüş, çift görme, sayfa süzgeçleri:
     Odak, duraklatma, ölüm) eski yol sürer: kopyalanır, alttaki tuval görünmez. Masaüstünde hep eski yol */
  const FLAT = /(?:^| )(?:deadeye|paused|fall-death|dying|fall-faint|scn-failfx|drunk|film)(?: |$)/, DIR = { css: '', till: 0, grab: -1e9 };
  function mount(g) {
    const cv = D3.renderer.cv, old = document.getElementById('glc');
    if (!g.canvas.parentNode || old === cv) return;
    if (old) old.remove();
    cv.id = 'glc'; g.canvas.before(cv); DIR.css = '';
  }
  const canDirect = (g) => !!g.alphaCv && Touch.on && !!D3.renderer.cv.parentNode;
  function present(g, ctx) {
    const now = performance.now(), f = FX.g;
    if (S.flatOnce || FLAT.test(document.body.className) || Film.handing || f.drunk > 0.02 || f.poison > 0.02) DIR.till = now + (S.flatOnce ? 0 : 500);   // süzgeç 0,4 sn'de söner
    // kayıt yuvasının küçük resmi: her sessiz kayıttan sonraki karede ve 45 saniyede bir, birleşik görüntüden küçük bir kopya
    const due = g._thumbDue && g._thumbDue !== DIR.due, grab = S.flatOnce || due || now - DIR.grab > 45000;
    S.direct = canDirect(g) && now > DIR.till && !grab;
    DIR.shoot = canDirect(g) && grab;
    if (S.direct) ctx.clearRect(0, 0, g.canvas.width, g.canvas.height); else ctx.drawImage(D3.renderer.cv, 0, 0);
  }
  function presented(g) {
    if (DIR.shoot) { DIR.shoot = false; DIR.grab = performance.now(); DIR.due = g._thumbDue; g.thumbGrab(); }
    const c = D3.renderer.cv, css = g.canvas.style.cssText;   // yakınlaşma ve ekran boyu iki tuvalde aynı
    if (c.parentNode && css !== DIR.css) c.style.cssText = DIR.css = css;
  }
  /* birleşik görüntü oyunun tuvalinde şimdi gerekiyor (film başlıyor, elle kayıt): son kare yeniden, kopyalanarak çizilir */
  D3.flat = () => {
    if (!S.direct || S.lost || document.hidden || !on3D() || !G.world || !G.player) return false;
    S.flatOnce = true;
    try { G.render(0); } finally { S.flatOnce = false; }
    return true;
  };
  const render2D = G.render;
  G.render = function (dt) {
    if (T2D()) {
      if (this.settings.gfx === 2 && !S.ok) { if (S.soft && window.__d3Soft) { S.ok = true; S.soft = false; } else testFlat(this, S.err || '3B çizim yok'); }
      if (!want3D() || !this.world || !this.player) { if (S.gt) { S.gt = false; document.body.classList.remove('gltone'); } Phys.off(); return render2D.call(this, dt); }
    }
    if (!this.world || !this.player || DOWN.on) return;
    if (S.lost) { if (document.hidden) return; rebuild(); }
    try { openRenderer(); } catch (e) { if (T2D() && e && e.soft) { testFlat(this, e); return render2D.call(this, dt); } goDown(e); return; }
    try {
      if (this.alphaCv) mount(this);
      if (D3.renderer.soft && this.ds === 2) this.resize();   // ekran kartı yok: yarı çözünürlük
      draw(this, dt);
      S.bad = 0;
      if (this.binoc) this.binocDraw();
    } catch (e) { broken(this, e); }
  };
  // Telefonda uzaktaki canlıları iskelet ve ekipman kurmadan önce ele.
  // Gövde ve gölgenin ekrana değebileceği dikdörtgeni koru. Işıklar,
  // simülasyon, araçlar ve bağlı karakterler bu elemeden bağımsızdır.
  function mobileActorVisible(e, K, env, shadows) {
    if ((e.kind !== 'npc' && e.kind !== 'animal') || e.rider || e.mounted || e.held || e.hop) return true;
    const h = e.kind === 'animal' ? G.world.groundZ(e.x,e.y) : fz(e.x,e.y);
    const x = K.c*e.x - K.s*e.y - K.u;
    const y = K.st*(K.s*e.x + K.c*e.y) - h*K.ct - K.w;
    const w = K.vw/2 + 56, v = K.vh/2 + 58;
    if (Math.abs(x) < w && Math.abs(y) < v) return true;
    if (!shadows || env.sunK <= .01) return false;
    const [sx,sy,sz] = env.sunDir;
    const drop = Math.max(0,h + 58);
    const dx = -(K.c*sx - K.s*sz)*drop/sy;
    const dy = (K.ct - K.st*(K.s*sx + K.c*sz)/sy)*drop;
    return x+Math.min(0,dx) < w && x+Math.max(0,dx) > -w &&
      y+Math.min(0,dy) < v && y+Math.max(0,dy) > -v;
  }
  /* Telefon: renk tonu ve köşe karartması sayfanın tuval süzgeci ve tam ekran katmanı yerine son 3B geçişinde uygulanır.
     İkisi de ekranın gerçek çözünürlüğünde (telefonda 3 milyon piksel) her karede yeniden karıştırılıyordu; burada görüntünün
     kendi çözünürlüğünde (100 bin piksel). css/style.css: body.gltone, --tone, #fx-vignette */
  function gradeOf(g, ds, lh) {
    const on = Touch.on, bc = document.body.classList;   // ana menü gövde sınıflarını sıfırlar: her karede denetlenir
    if (bc.contains('gltone') !== on) bc.toggle('gltone', on);
    S.gt = on;
    if (!on) return null;
    const st = g.settings, live = st.tone === 1, V = S.grade || (S.grade = [1, 1, 1, 0, 0, 0, 0]);
    V[0] = live ? 1 : 0.93; V[1] = live ? 1 : 0.96; V[2] = GFX.BRIGHT[st.bright] || 1; V[5] = V[6] = 0;
    if (st.vignette) {
      const k = ds / g.scale, zo = g.camZoom && g.camZoom.out > 0 ? g.camZoom.out : 1, cw = (g.winW || innerWidth) / 2, ch = (g.winH || innerHeight) / 2;
      V[3] = (cw - (g.cvL || 0)) * k; V[4] = lh - (ch - (g.cvT || 0)) * k; V[5] = zo / (cw * Math.SQRT2 * k); V[6] = zo / (ch * Math.SQRT2 * k);
    }
    return V;
  }
  function draw(g, dt) {
    const t0 = performance.now();
    const ctx = g.ctx, P = g.player, Cm = g.cam, vw = g.vw, vh = g.vh;
    const x0 = Cm.ox, y0 = Cm.oy, x1 = x0 + vw, y1 = y0 + vh;
    const lw = g.canvas.width, lh = g.canvas.height, ds = lw / vw;
    S.x0 = x0; S.y0 = y0; S.D = ds;
    // yeni dünya (yeni oyun, kayıt): sahne baştan kurulur; oyuna girişte fare kilidi bir kez kendiliğinden denenir
    if (S.world !== g.world) { S.world = g.world; S.autoTried = false; S.la = null; }
    const FM = D3.film && D3.film.on ? D3.film : null;   // sinematik kare (js/film3d.js)
    if (!FM || !S.cam.ok) camFrame(g, dt);
    const K = S.cam;
    HY.beat();
    FX.beginFrame();
    // görünen alan: dönmüş ve derinliği uzamış zemin dikdörtgenini (ve kameraya yakın uzun canlıları) kapsayan çember
    const vis = [], mx = FM ? FM.center[0] : K.cx, my = FM ? FM.center[1] : K.cy, VR = FM ? FM.radius : Math.hypot(vw, vh / K.st) / 2 + 150;
    const sc = stream(g, mx, my, VR, FM);
    const S0 = sunState(g), env = envOf(g, S0), shq = Pace.shadows();
    const near = (e) => Math.abs(e.x - mx) < VR && Math.abs(e.y - my) < VR && (e.x - mx) ** 2 + (e.y - my) ** 2 < VR * VR;
    for (const e of g.ents) {
      if (!near(e) || (FM && e.hide) || e.rider === P || (!FM && (g.floorHid(e) || Juice.lowerHid(e)))) continue;
      if (!FM && Touch.on && !mobileActorVisible(e,K,env,shq)) continue;
      vis.push(e);
    }
    if (P.riding && !FM) vis.push(P.riding);
    if (!FM) vis.push(P);
    for (const gh of Juice.ghosts || []) if (near(gh)) vis.push(gh);
    capture(g, vis, x0, y0);
    S.nearFn = (x, y, pad) => inV(x, y, mx, my, VR + pad);
    safe('sahne efektleri', () => sceneFx(g, sc, dt || 1 / 60, S.nearFn));
    if (typeof Juice.drawAfterCovers === 'function') {
      const dc = S.dummy || (S.dummy = document.createElement('canvas').getContext('2d'));
      try { Juice.drawAfterCovers(dc, mx - VR, my - VR, mx + VR, my + VR, dt || 1 / 60); } catch (e) { fault('üst katman', e); }
    }
    safe('fizik', () => Phys.begin(g, dt || 1 / 60, S.nearFn));
    let act = actors(g, sc, g.t);
    if (FM) {   // film: kesmenin ilk karesinde yüzler bir kez daha hesaplanır (bakışlar birbirinin yeni yerine göre), kamera en son kurulur
      if (FM.again) { FM.again = false; act = actors(g, sc, g.t); }
      if (FM.late) FM.late();
    }
    if (Pace.lite()) env.soft = 0;
    safe('binalar', () => buildingState(g, sc, env.night));
    const lights = safe('ışıklar', () => lightsOf(g, sc, mx, my, VR - 10, S0), []);
    if (FM) { FM.render(g, sc, act, lights, env, dt); S.frames++; sweepMeshes(); return; }
    const IB = g.insideB, ip = IB && sc.bparts.get(IB.id);
    const indoor = ip ? [IB.x * 16 - sc.OX + 3, IB.y * 16 - sc.OZ + 12, (IB.x + IB.w) * 16 - sc.OX - 3, (IB.y + IB.h) * 16 - sc.OZ - 2, ip.Hw - 1] : null;
    // arka ofisteyken ofisin içi de iç mekân (gün ışığı ve bulut gölgesi yok)
    const IA = ip && ip.ann && ip.ann.cut ? IB.off : null;
    if (indoor && IA) indoor.push(IA.x * 16 - sc.OX + 3, IA.y * 16 - sc.OZ + 12, (IA.x + IA.w) * 16 - sc.OX - 3, IB.y * 16 - sc.OZ + 15);
    // çiziciye kamera yerel birimle (sahne kökü OX, OZ)
    const cam = { c: K.c, s: K.s, st: K.st, ct: K.ct, u: K.u - (K.c * sc.OX - K.s * sc.OZ), w: K.w - (K.s * sc.OX + K.c * sc.OZ) * K.st, cx: K.cx - sc.OX, cz: K.cy - sc.OZ };
    cam.zc = K.s * cam.cx + K.c * cam.cz;
    // ton titreşiminin kayması: kamera bir piksel kayınca desen de kayar (gl_FragCoord y aşağıdan yukarı)
    const m4 = (v) => ((Math.round(v * ds) % 4) + 4) % 4;
    cam.px = m4(K.phaseX); cam.py = m4(-K.phaseY);
    // harabenin mahzeni: yapının dışı karanlık (gl3d uCel)
    // (otelin bodrumunda da dışı karanlık, içi lambalarla aydınlık: beşinci sayı)
    const CBv = g.upB && g.upB.floor === -1 ? g.upB : null;
    const cellar = CBv ? [CBv.x * 16 - sc.OX + 1, CBv.y * 16 - sc.OZ + 1, (CBv.x + CBv.w) * 16 - sc.OX - 1, (CBv.y + CBv.h) * 16 - sc.OZ - 1, g.cellarB() ? 1 : 0.7] : null;
    const view = { lw, lh, ds, cam, wheel: g.wheelOpen, indoor, cellar, hole: { p: [P.x - sc.OX, 13 + fz(P.x, P.y), P.y - sc.OZ], r: 22 }, wood: safe('orman açıklığı', () => woodView(g, sc, dt || 1 / 60), null), decal: safe('zemin izleri', () => decals(g, sc, mx, my), null), cloud: safe('bulutlar', () => cloudOf(g, sc), null), shadows: shq };
    S.view = view;
    view.grade = gradeOf(g, ds, lh); view.match = S.match || null;
    // 3B'de hedef hücre başına uygulanır. Hareket ederken hiçbir lamba sıra kaybetmez.
    view.lightTarget = Pace.lights();
    view.pit = S.pit || safe('merdiven', () => stairPit(g, sc), null);
    view.bits = safe('parçalar', () => bitsOf(g, sc, mx, my, VR, lights, env), null);
    D3.renderer.render(sc, view, act, lights, env, g.t);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    present(g, ctx);
    ctx.restore();
    // 2D: varlıkların ek çizimleri, mermiler (gövde hizasında), parçacıklar; dünya koordinatından 3B görüntüye izdüşürülür
    // (tuval dünya pikseli başına ds piksel: Ayarlar → Grafik → Çözünürlük)
    ctx.save();
    ctx.setTransform(ds, 0, 0, ds, 0, 0);
    ctx.translate(-x0, -y0);
    RP.begin(ctx);
    try {
      rec.replay(RP.ctx, (e) => { RP.st.base = e ? [e.x - x0, e.y - y0, fz(e.x, e.y)] : null; });
      RP.st.base = null;
      RP.ctx.globalAlpha = 1; RP.ctx.globalCompositeOperation = 'source-over';
      // kement ve kementteki kişiye uzanan ip (ok ve dinamit aşağıda, yükseklikleriyle)
      RP.st.h = 9;
      const PJ = g.projs, keep = PJ.slice();
      try { g._rope3D = true; g.projs = keep.filter(q => q.type !== 'arrow' && q.type !== 'dynamite' && q.type !== 'molotov'); g.drawProjs(RP.ctx); } finally { g.projs = PJ; g._rope3D = false; }
      RP.st.h = 0;
    } catch (e) { fault('ek çizimler', e); } finally { RP.end(); }
    ctx.restore();
    ctx.save(); ctx.setTransform(ds, 0, 0, ds, 0, 0);
    try {
      projs3D(ctx, g);
      if (g.fishing?.tip) Juice.fishDraw(ctx,P,g.fishing,w2s);
    } catch (e) { fault('mermiler', e); } finally { ctx.restore(); }
    // parçacıklar: yerdeki noktaları ve yükseklikleriyle (ekran pikseliyle çizilir)
    ctx.save(); ctx.setTransform(ds, 0, 0, ds, 0, 0);
    try { parts3D(ctx, mx, my, VR); marks3D(ctx, g, sc, mx, my, VR); } catch (e) { fault('parçacıklar', e); } finally { ctx.restore(); }
    // oyunun üst katmanı: arayüz, hava (2D ışık, parıltı ve teller 3B'de). Dünyaya bağlı çizimler yeniden izdüşüren
    // bağlamla, nişangâh ve işaretler dayanak noktasıyla çizilir; ekran efektleri olduğu gibi
    FX.glTint = true;
    const swaps = [];
    const swap = (obj, k, fn) => { swaps.push([obj, k, obj[k]]); obj[k] = fn; };
    const scr = (fn) => function (c) { c.save(); c.setTransform(ds, 0, 0, ds, 0, 0); try { fn(c, mx, my, VR); } finally { c.restore(); } };
    swap(g, 'drawWires', () => {});
    swap(FX, 'drawHigh', scr(fxHigh3D));
    swap(Juice, 'drawHigh', scr(juiceHigh3D));
    swap(g, 'drawBirds', () => {});
    swap(g, 'drawFlies', scr(flies3D));
    swap(FX, 'drawClouds', () => {});
    swap(g, 'drawWorldUI', function (c, dt2) { worldUI(this, c, dt2, vis); });
    swap(Juice, 'drawGlow', scr(glow3D));
    ctx.setTransform(ds, 0, 0, ds, 0, 0);
    try { g.renderTail(ctx, dt, x0, y0, x1, y1, [], false, weather3D, env); } catch (e) { clean(ctx); fault('üst görüntü', e); } finally { for (let i = swaps.length - 1; i >= 0; i--) { const [o, k, f] = swaps[i]; o[k] = f; } ctx.setTransform(1, 0, 0, 1, 0, 0); }
    presented(g);
    S.frames++;
    sweepMeshes();
    S.ms = S.ms * 0.9 + (performance.now() - t0) * 0.1;
  }

  /* ---------------- fareyle bakış ----------------
     Fare kendiliğinden bakış yönüdür: 3B oyun sürerken her fare hareketi kamerayı döndürür (sağa-sola) ve nişanı
     uzaklaştırıp yaklaştırır (ileri-geri); tıklamak gerekmez. İmleç 3B oyunda görünmez. Tarayıcı fareyi yalnızca bir
     tuş ya da tıklamadan sonra kilitler: ilk tuş ya da tıklama (oyuna da gider) fareyi kilitler, kilitliyken dönüş
     sınırsızdır (imleç ekran kenarına dayanmaz). Esc kilidi bırakır; menü, harita ya da konuşma açılınca kilit bırakılır,
     kapanınca geri gelir. Silah çarkı açıkken fare çarka gider (ortadan başlayan sanal imleç). */
  const TAU2 = Math.PI * 2;
  // hikâye sinematiği oynarken (js/cinema.js, #cinema.on) fare kamerayı döndürmez, kilit bırakılır; bitince geri gelir
  const cineOn = () => { const e = document.getElementById('cinema'); return !!e && e.classList.contains('on') && !e.classList.contains('out'); };
  // evi düzenlerken (G.homeEdit) fare imleçtir: kilit bırakılır, bakış dönmez (sağ tuşla sürükleyince kamera döner)
  // bakışı açık bırakan pencere (freeLook: balık tutma, js/ui.js startFishing): dünya sürer, fare yine kameranındır
  const lookModal = () => { const m = UI.isModal && UI.isModal() ? UI.top() : null; return !!m && !!m.opts.freeLook; };
  const playing = () => typeof G !== 'undefined' && G.state === 'play' && want3D() && !!G.world && (!(UI.isModal && UI.isModal()) || lookModal()) && !cineOn() && !G.homeEdit;
  const locked = () => !!G.canvas && document.pointerLockElement === G.canvas;
  function lookBy(dx, dy) {
    const k = sensMul(); S.back = undefined;
    S.yaw -= dx * LOOK_YAW * k;
    if (S.yaw > Math.PI) S.yaw -= TAU2; else if (S.yaw <= -Math.PI) S.yaw += TAU2;
    S.aim = Math.max(AIM_MIN, S.aim - dy * AIM_K * k);   // üst sınır kamera karesinde (ekranın tepesi)
  }
  function lockNow() {
    S.lockReqT = performance.now();
    try { const r = G.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
  function vcStart() { S.vc = [innerWidth / 2, innerHeight / 2]; Input.mouse.x = S.vc[0]; Input.mouse.y = S.vc[1]; }
  // kilit isteği: tuş ya da tıklama (bir sonraki karede; o tuş bir pencere açtıysa istenmez). Esc basılıyken kilit hiç
  // istenmez: menüyü Esc ile kapatınca kilit hemen geri alınırsa tarayıcı aynı tuşun bırakılışını kilidi bırakma sayar ve
  // oyun bunu duraklatma isteği sanırdı (menü kapanır kapanmaz duraklat menüsü açılırdı)
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Escape') { S.escDown = true; return; }
    if (!locked() && !ev.repeat) S.wantLock = performance.now();
  }, true);
  window.addEventListener('keyup', (ev) => { if (ev.code === 'Escape') { S.escDown = false; S.escUpT = performance.now(); } }, true);
  window.addEventListener('blur', () => { S.escDown = false; }, true);
  // dokunuşun taklit fare olayı fareyi kilitlemez (telefonda kilit yok; js/touch.js)
  window.addEventListener('mousedown', (ev) => { if (!locked() && ev.target === G.canvas && !(typeof Touch !== 'undefined' && Touch.fromTouch(ev))) S.wantLock = performance.now(); }, true);
  window.addEventListener('mousemove', (ev) => {
    if (typeof Touch !== 'undefined' && Touch.fromTouch(ev)) return;   // dokunuşun taklit fare olayı kamerayı döndürmez
    const HE = typeof G !== 'undefined' && G.homeEdit;
    if (HE && want3D() && Input.mouse.b[2] && !(UI.isModal && UI.isModal())) {   // evi düzenlerken sağ tuşla sürükle: kamera döner
      const dx = ev.movementX || 0;
      if (Math.abs(dx) < 400) { lookBy(dx, 0); HE.rdrag = (HE.rdrag || 0) + Math.abs(dx); }
      return;
    }
    const lk = locked();
    if (!lk && !(playing() && S.cam.ok && !(ev.target && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(ev.target.tagName)))) return;
    const dx = ev.movementX || 0, dy = ev.movementY || 0;
    // Kilit sıçraması bile normal fare işleyicisine ulaşırsa sabit clientX/Y çarkın sanal imlecini ezer.
    if (lk) ev.stopPropagation();
    if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;   // bazı sistemlerde kilit anında görülen sıçrama
    if (lk) {
      Input.device = 'kb';
      if (G.wheelOpen) {
        Input.mouse.moved = true;
        if (!S.vc) vcStart();
        S.vc[0] = clamp(S.vc[0] + dx, 0, innerWidth); S.vc[1] = clamp(S.vc[1] + dy, 0, innerHeight);
        Input.mouse.x = S.vc[0]; Input.mouse.y = S.vc[1];
        return;
      }
      S.vc = null;
    }
    if (playing() && !G.wheelOpen) lookBy(dx, dy);
  }, true);
  document.addEventListener('pointerlockchange', () => {
    const was = S.look;
    S.look = locked();
    if (S.look) { S.relock = false; S.wantLock = 0; S.lockT = performance.now(); }
    // kilidi oyuncu bıraktı (Esc ya da pencere değişti): oyun birkaç kare içinde bir pencere açmazsa duraklat menüsü
    // açılır (imleç orada görünür); menü kapanınca kilit geri gelir
    else if (was && Input.device !== 'touch') S.lostN = 1;   // ekrana dokunulunca bırakılan kilit (js/touch.js) duraklatmaz
    S.vc = null;
    if (D3.onLock) D3.onLock();
  });
  document.addEventListener('pointerlockerror', () => { S.look = false; S.relock = false; if (D3.onLock) D3.onLock(); });
  if (typeof UI.openWheel === 'function') {
    const openWheel = UI.openWheel;
    UI.openWheel = function (...a) { if (locked()) vcStart(); return openWheel.apply(this, a); };
  }
  // dürbün: kameranın baktığı yöne, nişan uzaklığına göre (ileri itince daha uzağa) bakar
  if (typeof G.binocUpdate === 'function') {
    const binocUpdate = G.binocUpdate;
    G.binocUpdate = function (dt) {
      const r = binocUpdate.call(this, dt);
      const B = this.binoc;
      if (B && on3D() && Input.device === 'kb') {
        const K = S.cam, RB = typeof this.binocR === 'function' ? this.binocR() : 420, d = clamp(S.aim * 1.6 * RB / 420, 40, RB);   // tepede daha uzağa (gözcülük)
        B.x = K.fx * d; B.y = K.fy * d; B.mouse = false;
        this.player.ang = Math.atan2(B.y, B.x);
      }
      return r;
    };
  }
  // 3B oyunda imleç görünmez (nişan işareti onun yerinde); pencere, menü ve 2D'de görünür
  let cursorOff = false;
  function cursorState() {
    const off = playing() && S.cam.ok && !(G.wheelOpen && !locked());
    if (off === cursorOff || !G.canvas) return;
    cursorOff = off; G.canvas.style.cursor = off ? 'none' : '';
  }

  /* yürüyüş kameraya göre: W ekranda yukarı, yani kameranın baktığı yön (atta ve arabada sürüş zaten atın yönüne göre) */
  const rotVec = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return Object.assign({}, v, { x: v.x * c - v.y * s, y: v.x * s + v.y * c }); };
  const updFoot = Player.prototype.updateFoot;
  Player.prototype.updateFoot = function (dt, mv, ...a) {
    if (on3D() && this === G.player && mv && mv.m > 0) mv = rotVec(mv, -S.yaw);
    return updFoot.call(this, dt, mv, ...a);
  };
  /* atta ve arabada analog (kol, dokunmatik çubuk) da kameraya göre: çubuk ekranda yukarı → kameranın baktığı yön; çubuk
     sabit tutulup kamera döndürülünce at yeni yöne döner. Klavyenin dizgini (W gaz, A/D atın başını çevirir) atın yönüne
     göredir; hikâyedeki takip (mv.spd) zaten dünya yönündedir: ikisi de döndürülmez */
  const updRide = Player.prototype.updateRiding;
  Player.prototype.updateRiding = function (dt, mv, ...a) {
    if (on3D() && this === G.player && mv && mv.m > 0 && !mv.kb && mv.spd === undefined) mv = rotVec(mv, -S.yaw);
    return updRide.call(this, dt, mv, ...a);
  };
  // Fareyle nişan doğrudan kamera yönündedir. DOM ölçümü veya sanal
  // imleç dönüşümü gerekmez. Kol ve dokunmatikte çubuk kamerayla döner.
  const updAim = Player.prototype.updateAim;
  Player.prototype.updateAim = function (dt, mv) {
    if (!on3D() || this !== G.player) return updAim.call(this, dt, mv);
    if (G.wheelOpen || this.heldTool) { this.rsAim = false; return; }
    if (Input.device === 'kb') {
      this.rsAim = false;
      this.lockTarget = this.autoT = null;
      this.aimAng = Math.atan2(-Math.cos(S.yaw), -Math.sin(S.yaw));
      this.aimDist = clamp(S.aim, 14, this.W?.range || 200);
      return;
    }
    const av = Input.aimVec;
    Input.aimVec = function () { return rotVec(av.call(this), -S.yaw); };
    // Dokunmatik hedef konisi yürüyüşle aynı dünya yönünü kullanır.
    if (Input.device === 'touch' && mv?.m && mv.spd === undefined) mv = rotVec(mv, -S.yaw);
    try { return updAim.call(this, dt, mv); } finally { Input.aimVec = av; }
  };

  /* dünya arayüzü (G.drawWorldUI'nin 3B kamera hâli): nişangâh ve kilit köşeleri gövde hizasında, etkileşim ve hikâye
     işaretleri hedefin başının üstünde, yapı önizlemesi zemindeki eğik dikdörtgen */
  function worldUI(g, c, dt, vis) {
    const P = g.player, x0 = g.cam.ox, y0 = g.cam.oy, K = S.cam;
    RP.begin(c);
    RP.st.snap = true;
    const X = RP.ctx, base = (x, y, h) => { RP.st.base = x === null ? null : [x - x0, y - y0, (h || 0) + fz(x, y)]; };
    // imleç görünmediğinden nişan işaretleri bir piksellik koyu payla çizilir (açık zeminde de seçilir); önce bütün
    // paylar, sonra işaretler (paylar üst üste binip koyulaşmasın)
    const marks = (col, R) => {
      X.fillStyle = G.player && G.player.deadeye ? 'rgba(20,12,8,0.85)' : 'rgba(20,12,8,0.45)';   // Odak: soluk süzgeçte de seçilsin
      for (const r of R) X.fillRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2);
      X.fillStyle = col;
      for (const r of R) X.fillRect(r[0], r[1], r[2], r[3]);
    };
    const onView = (x, y, pad) => { const q = w2s(x, y, fz(x, y)); return q[0] > -pad && q[0] < K.vw + pad && q[1] > -pad && q[1] < K.vh + pad; };
    try {
      const it = UI.hintTarget;
      if (it && !it.riding) {
        const bb = Math.sin(g.t * 5) * 1.5;
        base(it.x, it.y);
        X.fillStyle = 'rgba(255,255,255,0.9)';
        X.beginPath(); X.moveTo(it.x - 3, it.y - 16 + bb); X.lineTo(it.x + 3, it.y - 16 + bb); X.lineTo(it.x, it.y - 12 + bb); X.fill();
        base(null);
      }
      // imleç yok: nişan alınmıyorsa bakılan nokta küçük bir artıyla (oyunun soluk noktası yerine); nişan alınca oyunun
      // dağılım çizgileri aynı noktada
      const mouseAim = Input.device === 'kb' && g.state === 'play' && !UI.isModal() && !g.wheelOpen;
      const shot = P.gunShot, age = shot && shot.weapon === P.weapon ? g.t - shot.t : Infinity;
      const pulse = 1 - ActorMotion.ease(age / 0.19);
      const lookDot = mouseAim && !(P.aiming || P.rsAim);
      if (lookDot) {
        const lx = P.x + K.fx * S.aim, ly = P.y + K.fy * S.aim;
        base(lx, ly, AIM_H);
        marks('rgba(255,248,230,0.85)', [[lx - 0.5, ly - 0.5, 1, 1], [lx - 3.5, ly - 0.5, 2, 1], [lx + 1.5, ly - 0.5, 2, 1], [lx - 0.5, ly - 3.5, 1, 2], [lx - 0.5, ly + 1.5, 1, 2]]);
        base(null);
      }
      if (!g.wheelOpen && (P.aiming || (P.rsAim && P.isArmed) || (mouseAim && pulse > 0))) {
        const d = mouseAim ? S.aim : (P.aiming || P.rsAim) ? P.aimDist : Math.min(P.aimDist, 60);
        const rx = mouseAim ? P.x + K.fx * d : P.x + Math.cos(P.aimAng) * d, ry = mouseAim ? P.y + K.fy * d : P.y + Math.sin(P.aimAng) * d;
        const gun = P.W?.kind === 'pistol' || P.W?.kind === 'long';
        const hk = gun ? g.hgAim(P) : g.hgK(P, { x: rx, y: ry });
        const far = mouseAim && P.W?.range && d > P.W.range * (gun ? g.hgRangeK(hk) : 1) + 4;   // menzil dışı: mermi oraya ulaşmaz
        let enemy = false;
        const L = P.lockTarget;
        if (L && !L.dead && (P.aiming || P.rsAim)) {
          const hostile = P.targetClass(L) >= 2.5, r = (L.r || 4) + (Touch.on ? 6 : 4) + Math.sin(g.t * 8) * 0.6;
          base(L.x, L.y, AIM_H);
          X.fillStyle = hostile ? '#ff4a3a' : 'rgba(255,255,255,0.95)';
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { X.fillRect(L.x + sx * r - (sx > 0 ? 2 : 0), L.y + sy * r - (sy > 0 ? 0.6 : 0), 2.6, 0.9); X.fillRect(L.x + sx * r - (sx > 0 ? 0.6 : 0), L.y + sy * r - (sy > 0 ? 2 : 0), 0.9, 2.6); }
          enemy = hostile;
        } else {
          for (const e of vis) {
            if (!e.dead && (e.kind === 'animal' || e.kind === 'npc') && dist2(e.x, e.y, rx, ry) < 64) { enemy = true; break; }
          }
        }
        // dokunmatik: silahtan nişan noktasına kesik çizgi (parmak düğmedeyken yön ekranda okunsun)
        if (Touch.on && P.aiming) {
          const n = Math.min(26, Math.floor((d - 10) / 6)), ca = Math.cos(P.aimAng), sa = Math.sin(P.aimAng);
          X.fillStyle = enemy ? '#ff6a50' : 'rgba(255,248,226,0.9)'; X.globalAlpha = 0.75;
          for (let k = 0; k < n; k++) { const q = 12 + k * 6, lx = P.x + ca * q, ly = P.y + sa * q; base(lx, ly, AIM_H); X.fillRect(lx - 0.7, ly - 0.7, 1.4, 1.4); }
          X.globalAlpha = 1;
        }
        base(rx, ry, AIM_H);
        // menzil dışında soluk
        const col = P.deadeye ? '#ff3b26' : enemy ? '#ff5040' : 'rgba(255,255,255,0.92)';
        X.fillStyle = col;
        if (far) X.globalAlpha = 0.7;
        if (pulse > 0 && shot.hit) {
          const r = 3 + 2 * pulse;
          X.globalAlpha = pulse;
          marks('#ffe8ad', [[rx-r-1,ry-r-1,1.5,1.5],[rx+r-.5,ry-r-1,1.5,1.5],
            [rx-r-1,ry+r-.5,1.5,1.5],[rx+r-.5,ry+r-.5,1.5,1.5]]);
          X.globalAlpha = far ? 0.7 : 1;
        }
        if (P.aiming || P.rsAim) {
          const spread = gun ? P.gunSpread(g.skill('shooting'), false) :
            P.W?.spread * (P.deadeye ? 0.2 : 1) * (P.aiming ? 1 : 1.7) * (1 - 0.45 * clamp((P.aimSteady || 0) / 0.7, 0, 1));
          const sp = spread ? spread * d * g.hgSpreadMul(hk) + 2 + pulse * 2.4 : 3;
          marks(col, [[rx - 0.5, ry - 0.5, 1, 1], [rx - sp - 2.5, ry - 0.5, 2, 1], [rx + sp + 0.5, ry - 0.5, 2, 1], [rx - 0.5, ry - sp - 2.5, 1, 2], [rx - 0.5, ry + sp + 0.5, 1, 2]]);
          g.hgMark(X, rx, ry, sp, hk); X.fillStyle = col;
          if (P.W && P.W.throw) {
            // dinamit en çok 140 birim atılır: çember düşeceği yerde, zeminde
            base(null); X.globalAlpha = 1;
            const dd = Math.min(P.aimDist, 140), ex = P.x + Math.cos(P.aimAng) * dd, ey = P.y + Math.sin(P.aimAng) * dd;
            X.strokeStyle = 'rgba(255,200,100,0.6)'; X.lineWidth = 1; X.beginPath();
            for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU2, qx = ex + Math.cos(a) * 20, qy = ey + Math.sin(a) * 20; RP.st.h = fz(qx, qy) + 0.4; X[k ? 'lineTo' : 'moveTo'](qx, qy); }   // araziye oturur
            RP.st.h = 0; X.stroke();
          }
        } else { X.globalAlpha = far ? 0.35 : 0.5; X.fillRect(rx - 0.5, ry - 0.5, 1, 1); }
        X.globalAlpha = 1;
        base(null);
      }
      // dokunmatik, nişan kapalı: Ateş'in döneceği hedef (yumuşak kilit) soluk köşe işaretiyle
      const HT = Input.device === 'touch' && g.state === 'play' && P.hipTarget ? P.hipTarget() : null;
      if (HT && onView(HT.x, HT.y, 10)) {
        const r = (HT.r || 4) + 5;
        base(HT.x, HT.y, AIM_H);
        X.globalAlpha = 0.8; X.fillStyle = P.targetClass(HT) >= 2.5 ? '#ff6a50' : 'rgba(255,255,255,0.92)';
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { X.fillRect(HT.x + sx * r - (sx > 0 ? 2 : 0), HT.y + sy * r - (sy > 0 ? 0.6 : 0), 2.6, 0.9); X.fillRect(HT.x + sx * r - (sx > 0 ? 0.6 : 0), HT.y + sy * r - (sy > 0 ? 2 : 0), 0.9, 2.6); }
        X.globalAlpha = 1;
        base(null);
      }
      // gözcülükle işaretlenenler (js/binoculars.js): başlarının üstünde ok
      if (typeof g.spotDraw === 'function') g.spotDraw(X, P.x - 1000, P.y - 1000, P.x + 1000, P.y + 1000, (x, y) => base(x, y));
      if (g.homeEdit && typeof g.homeEditDraw === 'function') g.homeEditDraw(X, true);   // evi düzenleme: imlecin karoları
      const HP = g.homePreview;
      if (HP) {
        if (HP.t !== undefined && (HP.t -= dt) <= 0) g.homePreview = null;
        X.strokeStyle = HP.bad ? 'rgba(230,80,60,0.9)' : 'rgba(240,220,140,0.9)'; X.lineWidth = 1; X.setLineDash([3, 2]);
        const ax = HP.tx * TS + 0.5, ay = HP.ty * TS + 0.5, bx = ax + (HP.w || HOME_FW) * TS - 1, by = ay + (HP.h || HOME_FH) * TS - 1;
        X.beginPath(); X.moveTo(ax, ay); X.lineTo(bx, ay); X.lineTo(bx, by); X.lineTo(ax, by); X.closePath(); X.stroke(); X.setLineDash([]);
      }
      const wp = g.waypoint;
      if (wp && onView(wp.x, wp.y, 0)) {
        base(wp.x, wp.y);
        X.fillStyle = '#e8c860'; X.beginPath(); X.moveTo(wp.x, wp.y); X.lineTo(wp.x - 4, wp.y - 8); X.lineTo(wp.x + 4, wp.y - 8); X.fill();
        base(null);
      }
    } finally { RP.end(); }
  }

  /* DOM işaretleri (etkileşim belirteci, fark edilme işareti, konuşma balonu): modül konumunu düz 2D'ye göre yazar;
     3B'de her işaret, bağlı olduğu varlığın ayak noktasının görüntüdeki yerine kaydırılır (başın üstündeki pay korunur).
     Modül bir karede konumu yeniden yazmadıysa son kaydırma tekrar uygulanmaz. */
  function shiftEl(el, bx, by) {
    if (!el) return;
    const cur = el.style.transform;
    const orig = el._d3 && cur === el._d3.out ? el._d3.orig : cur;
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(orig);
    if (!m) return;
    const r = G.canvasRect(), k = r.width / G.vw, fx = bx - G.cam.ox, fy = by - G.cam.oy;
    const [rx, ry] = w2s(bx, by, fz(bx, by));
    const out = orig.replace(m[0], `translate(${(+m[1] + (rx - fx) * k).toFixed(1)}px, ${(+m[2] + (ry - fy) * k).toFixed(1)}px)`);
    el._d3 = { orig, out };
    if (cur !== out) el.style.transform = out;
  }
  const after = (obj, k, fn) => { if (!obj || typeof obj[k] !== 'function') return; const o = obj[k]; obj[k] = function (...a) { const r = o.apply(this, a); try { if (on3D()) fn.call(this); } catch (e) {} return r; }; };
  if (typeof InteractMarks !== 'undefined') after(InteractMarks, 'update', function () {
    for (const sm of this.st.values()) {
      if (!sm.el) continue;
      const kk = sm.c && sm.c.key;
      const [bx, by] = kk && kk.kind ? [kk.x, kk.y] : kk && kk.door ? [kk.door.x, kk.door.y] : [sm.c.x, sm.c.y];
      shiftEl(sm.el, bx, by);
    }
  });
  // konuşma balonu ve fark edilme işareti kaymayı kendisi ekler (konum bir kez yazılır): düz 2D yerinden 3B görüntüdeki yerine, CSS pikseli
  D3.markShift = (bx, by) => { if (!on3D()) return null; const r = G.canvasRect(), k = r.width / G.vw, q = w2s(bx, by, fz(bx, by)); return [(q[0] - bx + G.cam.ox) * k, (q[1] - by + G.cam.oy) * k]; };
  // ekran kenarı okları: hedef noktaları kısa süre 3B görüntüdeki yerlerine (düz 2D karşılığına) konur, ok o yöne bakar
  if (typeof Nav !== 'undefined' && typeof Nav.edge === 'function') {
    const edge = Nav.edge;
    Nav.edge = function (...a) {
      if (!on3D()) return edge.apply(this, a);
      const keep = [];
      const put = (o, kx, ky) => { if (!o || o[kx] === undefined || o[kx] === null) return; keep.push([o, kx, ky, o[kx], o[ky]]); const q = w2s(o[kx], o[ky]); o[kx] = G.cam.ox + q[0]; o[ky] = G.cam.oy + q[1]; };
      put(G.waypoint, 'x', 'y');
      if (this.q) { put(this.q, 'tx', 'ty'); put(this.q, 'tx2', 'ty2'); }
      try { return edge.apply(this, a); } finally { for (const [o, kx, ky, vx, vy] of keep) { o[kx] = vx; o[ky] = vy; } }
    };
  }

  const uiUpdate = UI.update;
  UI.update = function (...a) {
    const r = uiUpdate.apply(this, a);
    const now = performance.now(), md = !!(UI.isModal && UI.isModal()); if (lookModal()) S.lookT = now;
    if (S.md && !md) S.closeT = now;   // pencerenin kapandığı an
    S.md = md;
    // fare kilidi: menü, harita, konuşma ya da 2D'de bırakılır; yalnız oyun içi pencere kapanınca kendiliğinden geri gelir
    // (Esc bırakılınca: yukarıdaki keyup)
    if (S.look && !playing()) {
      S.relock = G.state === 'play' && want3D();
      S.look = false;
      if (locked()) document.exitPointerLock();
    } else if (!S.look && S.lostN && !playing()) {
      S.relock = G.state === 'play' && want3D();
      S.lostN = 0;
    } else if (!S.look && playing() && Input.device !== 'touch' && !document.pointerLockElement && now - (S.lockReqT || 0) > 700 && !S.escDown && now - (S.escUpT || 0) > 150
      && (S.relock || (S.wantLock && now - S.wantLock < 4000) || !S.autoTried)) {
      // pencere kapandı, tuşa basıldı ya da tıklandı (oyuna ilk girişte de bir kez denenir: yeni oyun tıklaması sayılabilir)
      S.relock = false; S.wantLock = 0; S.autoTried = true; lockNow();
    }
    if (!S.look && S.relock && (G.state !== 'play' || !want3D())) S.relock = false;
    cursorState();
    if (S.lostN && ++S.lostN > 4) {
      S.lostN = 0;
      // pencere kapandıktan hemen sonra geri alınan kilit hemen düştüyse (aynı Esc basışı) duraklatılmaz: kilit bir
      // sonraki tuşta ya da tıklamada geri gelir
      if (playing() && !locked()) {
        if (lookModal()) { S.relock = true; UI.pop(); }   // Esc oltayı bıraktırır, duraklatmaz
        else if (now - (S.lookT || 0) < 500) S.relock = true;
        else if (now - (S.lockT || 0) < 450 && now - (S.closeT || 0) < 1500) S.relock = false;
        else { S.relock = true; try { UI.openPause(); } catch (e) {} }
      }
    }
    // 3B'ye ilk geçişte kontrollerin kısa hatırlatması (oturum başına bir kez)
    if (playing() && S.cam.ok && !S.hinted) { S.hinted = true; try { UI.feed(Input.device === 'touch' ? Tr('3B: ekranın sağ yarısında sürükle: kamerayı döndür') : Tr('3B: fare bakış yönü ve nişan · Esc duraklatır')); } catch (e) {} }
    if (D3.onUiUpdate) D3.onUiUpdate();
    return r;
  };


  /* dünya arayüzü dışındaki bütün 2D katmanlarda (ayarlar, testler) kullanılanlar */
  /* oyunun şu anki ışığı: film son çekiminde buna yumuşar (js/film.js) */
  const gameLight = (g) => { const S0 = sunState(g), d = S0.dir; return { env: envOf(g, S0), sun: [Math.atan2(d[0], -d[1]) * 180 / Math.PI, Math.asin(d[2]) * 180 / Math.PI] }; };
  Object.assign(D3, { gameLight, camFrame, w2s, s2w, lookBy, sensMul, AIM_H, AIM_MIN, LOOK_YAW, AIM_K, want3D, on3D, streamReset, openRenderer, warmActor, humanLook, horseHL, saddleLoads, meshFor, firearm, gunPose, HAND_R, HAND_L, filmDraw: draw, filmStream: stream, dropStream, commitUps, staleJobs, swapStream, streamStore: () => SC,
    radarRot: () => (on3D() ? S.yaw : 0) });
  Object.defineProperty(D3, 'stream', { get: () => SC, configurable: true });   // etkin sahne deposu (sinematik kendi deposunu takar: swapStream)
})();
