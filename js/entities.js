'use strict';
/* ==========================================================
   FRONTIER'S END — varlıklar: oyuncu, at, hayvan, NPC, tren,
   mermiler, parçacıklar
   ========================================================== */

/* plain: kesim ve desen eklenmez (oyuncunun kendisi: giysisini dükkândan alır) */
function randomLook(sex, R, plain) {
  const r = R || { pick, chance, next: Math.random };
  const p = a => (R ? R.pick(a) : pick(a));
  sex = sex || (Math.random() < 0.55 ? 'm' : 'f');
  const E = lookEra(typeof G !== 'undefined' && G.year > 0 ? G.year : START_YEAR);   // o yılın modası (data.js LOOK_ERAS)
  return (plain ? (l) => l : dressLook)({
    sex,
    skin: p(LOOKS.skin), hair: p(LOOKS.hair), hairStyle: sex === 'f' ? p([1, 2, 4, 0, 3, 5, 6, 7, 8, 9, 2, 1]) : p([0, 0, 3, 4, 1, 5, 6, 7, 2, 8, 9, 0]),
    beard: sex === 'm' ? p([0, 1, 2, 3, 4, 0, 5, 6, 7, 8, 0, 3]) : 0, beardLen: 0.6,
    hat: p(sex === 'f' ? E.hatF : E.hatM),
    hatCol: p(LOOKS.hatCol), coat: p(E.coat), shirt: p(E.shirt), pants: p(E.pants), eyes: p(LOOKS.eyes), coatLen: Math.random() < E.long ? 0.7 : 0,
  }, typeof G !== 'undefined' && G.year > 0 ? G.year : START_YEAR);   // kesim, desen, boyun: js/wardrobe.js
}
function randomName(sex) { return pick(NAMES[sex]) + ' ' + pick(NAMES.last); }

/* ---------------- Parçacıklar ---------------- */
class Particles {
  constructor() { this.list = []; this.pool = []; }
  add(type, x, y, vx, vy, life, size, col) {
    // Ayarlar → Grafik → Parçacıklar: doğma oranı ve aynı anda en çok (mermi izi hep çizilir)
    const own = (typeof G !== 'undefined' && G.settings && GFX.PARTS[G.settings.parts]) || GFX.PARTS[1], PL = typeof Pace !== 'undefined' && Pace.lite() && own[0] > GFX.PARTS[0][0] ? GFX.PARTS[0] : own;   // telefon zorlanıyorsa en az tanecik
    if (this.list.length > PL[1]) return;
    if (PL[0] < 1 && type !== 'tracer' && Math.random() > PL[0]) return;
    const p = this.pool.pop() || {};
    p.type = type; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.col = col; p.z = 0; p.vz = 0; p.x2 = 0; p.y2 = 0;
    this.list.push(p);
    return p;
  }
  burst(type, x, y, n, spd, life, size, col) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * spd; this.add(type, x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size, col); }
  }
  tracer(x1, y1, x2, y2) { const p = this.add('tracer', x1, y1, 0, 0, 0.07, 1, '#fff4c0'); if (p) { p.x2 = x2; p.y2 = y2; } }
  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) { L[i] = L[L.length - 1]; L.pop(); this.pool.push(p); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'smoke' || p.type === 'steam') { p.vx = p.vx * 0.98 + FX.wind.x * 9 * dt; p.vy = p.vy * 0.98 - 6 * dt + FX.wind.y * 5 * dt; p.size += dt * 6; }
      else if (p.type === 'dust') { p.vx = p.vx * 0.92 + FX.wind.x * 6 * dt; p.vy *= 0.92; p.size += dt * 5; }
      else if (p.type === 'breath') { p.vx = p.vx * 0.94 + FX.wind.x * 10 * dt; p.vy = p.vy * 0.94 - 3 * dt; p.size += dt * 3.2; }
      else if (p.type === 'chip' || p.type === 'casing' || p.type === 'drop' || p.type === 'bile') {
        // basit zıplama: z yukarı, yerçekimi, yere çarpınca sekme
        p.vz -= 240 * dt; p.z += p.vz * dt;
        if (p.z <= 0) {
          p.z = 0;
          if (p.type === 'drop') { p.life = 0; continue; }
          if (p.type === 'bile') { p.vx = p.vy = p.vz = 0; continue; }   // safra sekmez: yere yapışır, solarak kaybolur
          if (p.vz < -18) { p.vz = -p.vz * 0.35; p.vx *= 0.5; p.vy *= 0.5; if (p.type === 'casing' && p.vz > 12 && Math.random() < 0.6) Audio_.play('casing', { x: p.x, y: p.y }); }
          else { p.vz = 0; p.vx *= 0.8; p.vy *= 0.8; }
        }
      }
      else if (p.type === 'blood' || p.type === 'spark' || p.type === 'debris') { p.vx *= 0.9; p.vy *= 0.9; }
      else if (p.type === 'ember') { p.vy -= 10 * dt; p.vx += ((Math.random() - 0.5) * 20 + FX.wind.x * 7) * dt; p.vy += FX.wind.y * 3 * dt; }
      else if (p.type === 'feather') { p.vx *= 0.96; p.vy = p.vy * 0.96 + 4 * dt; }
      else if (p.type === 'splash') { p.vx *= 0.9; p.vy *= 0.9; }
    }
  }
  draw(ctx, cx0, cy0, cx1, cy1) {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (p.x < cx0 - 40 || p.x > cx1 + 40 || p.y < cy0 - 40 || p.y > cy1 + 40) continue;
      const a = p.life / p.max;
      switch (p.type) {
        case 'smoke': ctx.fillStyle = `rgba(${p.col || '200,200,200'},${a * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
        case 'steam': ctx.fillStyle = `rgba(240,240,240,${a * 0.25})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
        case 'dust': ctx.fillStyle = `rgba(${p.col || '170,140,100'},${a * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
        case 'blood': ctx.fillStyle = `rgba(140,10,10,${Math.min(1, a * 2)})`; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
        case 'spark': ctx.fillStyle = `rgba(255,220,120,${a})`; ctx.fillRect(p.x, p.y, 1.2, 1.2); break;
        case 'ember': ctx.fillStyle = `rgba(255,${120 + a * 100 | 0},40,${a})`; ctx.fillRect(p.x, p.y, 1, 1); break;
        case 'debris': ctx.fillStyle = p.col || '#6a5a4a'; ctx.globalAlpha = a; ctx.fillRect(p.x, p.y, p.size, p.size); ctx.globalAlpha = 1; break;
        case 'feather': ctx.fillStyle = p.col || '#e8e0d0'; ctx.globalAlpha = a; ctx.fillRect(p.x, p.y, 2, 1); ctx.globalAlpha = 1; break;
        case 'splash': ctx.strokeStyle = `rgba(200,230,240,${a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.5 - a), 0, TAU); ctx.stroke(); break;
        case 'flash': ctx.fillStyle = `rgba(255,230,150,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a), 0, TAU); ctx.fill(); break;
        case 'ring': ctx.strokeStyle = `rgba(255,200,120,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.2 - a), 0, TAU); ctx.stroke(); break;
        case 'tracer': ctx.strokeStyle = `rgba(255,240,190,${a * 0.9})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x2, p.y2); ctx.stroke(); break;
        case 'breath': ctx.fillStyle = `rgba(236,241,248,${a * 0.3})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
        case 'chip': ctx.fillStyle = p.col; ctx.globalAlpha = Math.min(1, a * 3); ctx.fillRect(p.x, p.y - p.z, p.size, p.size); ctx.globalAlpha = 1; break;
        case 'drop': ctx.fillStyle = `rgba(210,232,244,${a})`; ctx.fillRect(p.x, p.y - p.z, 1, 1); break;
        case 'bile': ctx.fillStyle = `rgba(148,166,52,${Math.min(0.9, a * 1.8)})`; ctx.fillRect(p.x, p.y - p.z, p.size, p.size); break;
        case 'casing': ctx.fillStyle = p.col; ctx.globalAlpha = Math.min(1, a * 4); ctx.fillRect(p.x, p.y - p.z, p.size, 1); ctx.globalAlpha = 1; break;
        case 'text': ctx.fillStyle = p.col; ctx.globalAlpha = Math.min(1, a * 2); ctx.font = '7px monospace'; ctx.textAlign = 'center'; ctx.fillText(p.size, p.x, p.y); ctx.globalAlpha = 1; break;
      }
    }
  }
}

/* ---------------- Temel varlık ---------------- */
// Yalnız çizim için. Aynı varlığın binicisi ve atı farklı izler kullanır.
// Önbellek kayda girmez ve oyun durunca aynı zaman örneği tekrar kullanılır.
const ActorMotion = {
  tracks: new WeakMap(),
  lootDuration: 1.25,
  ease(q) { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); },
  // Bir tam adım çiftinin boyu. Koşuda (hız 1'in üstünde) adım uzar: yalnızca tempo artsaydı ayaklar yerde kayardı.
  stride(speed, horse) {
    return horse ? 32 + 22 * this.ease(speed / 2.6) : 13 + 8 * this.ease(speed) + 10.5 * this.ease((speed - 1) / 0.4);
  },
  sample(owner, slot, t, x, y, ang, st, scale = 1) {
    let slots = this.tracks.get(owner);
    if (!slots) this.tracks.set(owner, slots = Object.create(null));
    const horse = slot.startsWith('horse'), animal = slot === 'animal';
    const speed = clamp(st.mv || 0, 0, horse ? 3 : 1.52);
    const seated = st.sit !== undefined, low = seated || st.riding || st.kneel || st.lying || st.dead;
    const target = low ? 0 : speed;
    let m = slots[slot];
    if (!m || t < m.t || t - m.t > 0.25 || dist2(x, y, m.x, m.y) > 32 * 32) {
      m = slots[slot] = { t, x, y, ang, turn: 0, mv: target, pivot: 0,
        phase: st.walk || st.phase || 0, head: st.head || 0, graze: +!!st.graze,
        seat: +seated, shiftX: 0, shiftY: 0, chair: !!st.chair, crouch: +!!st.crouch, kneel: +(!!st.kneel && !st.ground) };
    }
    const dt = (t - m.t) * scale;
    if (dt > 0) {
      const follow = (a, b, hz) => b + (a - b) * Math.exp(-dt * hz);
      const dx = x - m.x, dy = y - m.y, distance = Math.hypot(dx, dy);
      // Dönüş kısa yayı izler. Ani yön değişiminde gövdeyi ayaklar taşır.
      const da = angDiff(m.ang, ang), limit = (horse ? 4.8 : animal ? 7 : 16) * dt;
      const step = st.aim || st.dead || st.lying || st.riding ? da : clamp(da, -limit, limit);
      m.ang += step;
      m.turn = follow(m.turn, clamp(step / dt / (horse ? 1.8 : 4), -1, 1), 14);
      const pivot = (low || st.aim ? 0 : Math.abs(m.turn)) * (1 - this.ease(speed / 0.45));
      m.pivot = follow(m.pivot, pivot, 19);
      m.mv = follow(m.mv, target, target > m.mv ? 16 : 13);
      if (m.mv < 0.002) m.mv = 0;
      const stride = this.stride(m.mv, horse);
      const reverse = dx * Math.cos(m.ang) + dy * Math.sin(m.ang) < -0.45 * distance;
      if (animal) {
        // Küçük ve büyük türlerin ayrı tempo bilgisini koru.
        m.phase += angDiff(m.phase, st.phase || 0);
      } else {
        const travel = low || !target ? 0 : Math.min(distance / stride * TAU, dt * (horse ? 23 : 18));
        m.phase += (reverse ? -travel : travel) + dt * m.pivot * (horse ? 10 : 9);
      }
      m.head = follow(m.head, st.head || 0, 10);
      m.graze = follow(m.graze, st.graze && speed < 0.05 && pivot < 0.1 ? 1 : 0, 6);
      const approach = (a, b, dur) => a + clamp(b - a, -dt / dur, dt / dur);
      // Hedefe varışta mantıksal konum sandalye merkezine taşınabilir.
      // Görsel son adımı oturma hareketinin ilk yarısına yay.
      if (seated && !m.seat && distance < 16) { m.shiftX = -dx; m.shiftY = -dy; }
      if (!seated) { m.shiftX = 0; m.shiftY = 0; }
      if (seated) m.chair = !!st.chair;
      m.seat = approach(m.seat, +seated, 0.42);
      m.crouch = approach(m.crouch, +!!st.crouch, 0.22);
      if (st.kneel) m.low = st.low || null; else if (!m.kneel) m.low = null;   // hangi iş için çöktü (js/lowpose.js): doğrulurken de aynı duruştan çıkar
      m.kneel = st.ground ? 0 : approach(m.kneel, +!!st.kneel, m.low ? m.low.k === 'roll' ? LOW.LAY : LOW.DOWN : 0.3);
      m.t = t; m.x = x; m.y = y;
    }
    if (st.seatK !== undefined) m.seat = st.seatK;
    if (m.seat >= 0.55) m.shiftX = m.shiftY = 0;
    return m;
  },
};

// Aynı eşikler iki çizicide de kullanılır. Süreyi adım sayacından bağımsız
// tutarak hareketsizken de su üstünde kalma hareketini sürdür.
const Swimming = {
  blend(depth, level) {
    const f = clamp((depth / level - 0.62) / 0.38, 0, 1);
    return f * f * (3 - 2 * f);
  },
  animalLevel(d) {
    if (d.shape === 'horse') return 22;
    if (d.shape === 'snake') return 0.85;
    if (d.shape === 'bird') return d.len * 0.62;
    return Math.max(2.4, d.len * (d.shape === 'small' ? 0.225 : 0.525)) + Math.max(1.6, d.wid * 0.47) * 0.8;
  },
  // Gerçek aks aralığı ve iz genişliği. Sıra: arka sol/sağ, ön sol/sağ.
  wheels(w) {
    const W = G.world, c = Math.cos(w.bang), s = Math.sin(w.bang);
    const dx = c * 8 * WAGON_K, dy = s * 8 * WAGON_K, rx = -s * 6.2 * WAGON_K, ry = c * 6.2 * WAGON_K;
    const d = [];
    for (const axle of [-1, 1]) for (const side of [-1, 1]) {
      const x = w.bx + axle * dx + side * rx, y = w.by + axle * dy + side * ry;
      d.push({ x, y, depth: Math.min(9, W.waterDepth(x, y)) });
    }
    return d;
  },
  tooDeep(w, x, y) {
    const W = G.world, depth = W.waterDepth(x, y);
    return depth > 10 && depth > W.waterDepth(w.x, w.y);
  },
};

class Ent {
  constructor(x, y) {
    this.x = x; this.y = y; this.ang = 0; this.r = 4; this.hp = 100; this.maxHp = 100;
    this.dead = false; this.remove = false; this.phase = Math.random() * 6; this.mv = 0; this.kind = 'ent';
    this.id = Ent.nextId++;
  }
  /* move için: gövde (x, y)'de durabilir mi. Kapanış yaratmamak için yöntem (her varlık her adımda çağırır).
     inSolid: içinde kalınan katı; araba ise pen0'dan derine gidilmez. c, s: uzun gövdenin (at) yön kosinüs ve sinüsü */
  moveOk(x, y, inSolid, pen0, c, s) {
    const W = G.world, r = this.r;
    // 3B'den kayalıkta çıkılırsa ayak izi tamamen kurtulana kadar inişe izin ver.
    const climb = this.kind === 'player' && !this.riding && !this.driving &&
      ((typeof D3 !== 'undefined' && D3.on3D?.()) || W.touchesRidge(this.x, this.y, r));
    if (W.blocked(x, y, r, this.canSwim, climb)) return false;
    if (this.kind === 'wagon' && Swimming.tooDeep(this, x, y)) return false;
    if (this.len && Traffic.noseHit(this, x, y, c, s)) return false;   // atın burnu arabaya girmez
    if (inSolid) { if (inSolid.kind === 'wagon' && inSolid.penAt(x, y, r) > pen0 + 1e-6) return false; }
    else if (G.solidAt && G.solidAt(x, y, r, this)) return false;
    if (this.noIndoor) {
      if (W.indoorPx(x - r, y) || W.indoorPx(x + r, y) || W.indoorPx(x, y - r) || W.indoorPx(x, y + r)) return false;
      if (this.len && (W.indoorPx(x + c * this.len, y + s * this.len) || W.indoorPx(x - c * this.len * 0.8, y - s * this.len * 0.8))) return false;
    }
    return true;
  }
  /* Hareket: tek karedeki yol gövde yarıçapından uzunsa (dörtnala at, otomobil, savrulma, düşük kare hızı) ara adımlara
     bölünür; her adım çarpışma denetiminden geçer, ince duvar bandı ya da direk atlanıp içinden geçilmez */
  move(dx, dy) {
    const L = Math.abs(dx) + Math.abs(dy), st = Math.max(2, (this.r || 4) * 0.9);
    if (L <= st) return this.move1(dx, dy);
    const n = Math.min(10, Math.ceil(Math.hypot(dx, dy) / st)), sx = dx / n, sy = dy / n;
    let any = false;
    for (let k = 0; k < n; k++) { if (this.move1(sx, sy)) any = true; else break; }
    return any;
  }
  move1(dx, dy) {
    // noIndoor: bina içine giremez; uzun gövdeliler (at) için burun ve sağrı da denetlenir, baş kapıdan içeri uzanmasın
    const ba = this.mounted && this.hAng !== undefined ? this.hAng : this.ang;   // atlı NPC'de gövde atın baktığı yöndedir
    const c = this.len ? Math.cos(ba) : 0, s = this.len ? Math.sin(ba) : 0;
    // trenin vagonları ve arabalar katıdır; içinde kalmış biri (çarpışma anı, üstüne gelen araba) dışarı çıkabilir. Arabanın
    // içine düşen hayvan ya da at yalnız dışarı doğru gidebilir: daha derine (gövdenin altından karşıya) geçemez
    const inSolid = G.solidAt ? G.solidAt(this.x, this.y, this.r, this) : null;
    const pen0 = inSolid && inSolid.kind === 'wagon' ? inSolid.penAt(this.x, this.y, this.r) : 0;
    if (this.moveOk(this.x + dx, this.y + dy, inSolid, pen0, c, s)) { this.x += dx; this.y += dy; this._slide = 0; return true; }
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return false;
    // Engelin etrafından akıcı kay: yönü giderek artan açılarla saptır. Bir kez seçilen taraf
    // kısa süre korunur (_slide), böylece gövdelerin çevresinde titremeden dönülür.
    const a = Math.atan2(dy, dx);
    const px = -Math.sin(a), py = Math.cos(a), f = this.r + 6;
    const l = this.moveOk(this.x + Math.cos(a) * f * 0.5 - px * f, this.y + Math.sin(a) * f * 0.5 - py * f, inSolid, pen0, c, s);
    const r = this.moveOk(this.x + Math.cos(a) * f * 0.5 + px * f, this.y + Math.sin(a) * f * 0.5 + py * f, inSolid, pen0, c, s);
    const side = this._slide || (l && !r ? -1 : r && !l ? 1 : (this.id & 1 ? 1 : -1));
    // iki yan da kapalıysa düz bir duvar: dik itişte yana sürüklenme olmasın (en fazla 80°)
    const nOff = l || r ? 5 : 4;
    for (let i = 0; i < nOff; i++) {
      const off = MOVE_OFFS[i], k = Math.cos(off) * 0.25 + 0.75;           // sapınca hız hafifçe düşer
      for (let q = 0; q < 2; q++) {
        const sd = q ? -side : side;
        const nx = Math.cos(a + sd * off) * len * k, ny = Math.sin(a + sd * off) * len * k;
        if (this.moveOk(this.x + nx, this.y + ny, inSolid, pen0, c, s)) { this.x += nx; this.y += ny; this._slide = sd; return true; }
      }
    }
    // son çare: eksen boyunca kay (duvar kenarı)
    let moved = false;
    if (this.moveOk(this.x + dx, this.y, inSolid, pen0, c, s)) { this.x += dx; moved = true; }
    else if (this.moveOk(this.x, this.y + dy, inSolid, pen0, c, s)) { this.y += dy; moved = true; }
    this._slide = 0;
    // gövde katının içinde kalmışsa (eşikteyken kapı kilitlendi, üstüne bölme duvar ya da engel geldi) küçük adımların
    // hiçbiri kurtaramaz: gitmek istediği yana en yakın boş yere çıkar
    if (!moved && (this.kind === 'npc' || this.kind === 'animal' || this.kind === 'horse') && G.world.blocked(this.x, this.y, this.r, this.canSwim)) moved = this.unpin(a, inSolid, pen0, c, s);
    return moved;
  }
  /* katıya gömülü gövdeyi çıkar (koltuktan kalkan da öyle): gitmek istediği yönün en çok 92° yanına, en yakın (12 px'e dek)
     boş yere. Geri çekilmez; bulunduğu yapının duvarından öbür yana (içeriden dışarı ya da dışarıdan içeri) geçmez, kapı
     eşiğindeyse (kapı üstüne kapandı) iki yana da çıkabilir */
  unpin(a, inSolid, pen0, c, s) {
    const W = G.world, B = W.solid[(this.y >> 4) * WW + (this.x >> 4)] === 3 ? undefined : W.buildingAtPx(this.x, this.y);
    for (const d of UNPIN_R) for (const o of UNPIN_A) for (let q = 0; q < (o ? 2 : 1); q++) {
      const b = a + (q ? -o : o), x = this.x + Math.cos(b) * d, y = this.y + Math.sin(b) * d;
      if ((B === undefined || W.buildingAtPx(x, y) === B) && this.moveOk(x, y, inSolid, pen0, c, s)) { this.x = x; this.y = y; return true; }
    }
    return false;
  }
  get canSwim() { return this.kind === 'player' || this.kind === 'npc' || this.kind === 'horse' || this.kind === 'animal'; }
  slow() {
    const W = G.world, t = W.tileAtPx(this.x, this.y);
    if (!isWaterT(t)) return TINFO[t].slow || 1;
    const d = W.waterDepth(this.x, this.y);
    return this.type === 'gator' ? 1 : 1 - 0.65 * Math.min(1, d / 17);
  }
  dTo(e) { return dist(this.x, this.y, e.x, e.y); }
}
Ent.nextId = 1;
const MOVE_OFFS = [0.35, 0.7, 1.05, 1.4, 1.57];   // engelin çevresinden kayarken denenen sapma açıları (Ent.move)
const UNPIN_R = [1.5, 3, 4.5, 6, 8, 10, 12.5], UNPIN_A = [0, 0.4, 0.8, 1.2, 1.6];   // katıya gömülü gövdeyi çıkarırken denenen uzaklık ve sapmalar (Ent.unpin)

/* ---------------- At ---------------- */
/* Atın dayanıklılığı (saniyede puan). RUN: dörtnalda tükenen (bağ düzeyi başına BOND, yolda ROAD, binicilik ve başarım
   azaltır, yokuş yukarı HILL artırır); tırısta, adımda ve dururken dolan. Tükenen at sürünmez: soluklanır, dayanıklılığı BLOWN payına dolana dek
   tırısta gider, dörtnala kalkmaz (h.blown) */
const HORSE_STA = { RUN: 3.4, BOND: 0.06, ROAD: 0.8, HILL: 1.6, TROT: 6, WALK: 9, REST: 14, BLOWN: 0.25 };
class Horse extends Ent {
  constructor(x, y, breed, opts = {}) {
    super(x, y);
    this.kind = 'horse'; this.noIndoor = true;
    this.breed = breed;
    const B = HORSE_BREEDS[breed];
    this.def = B;
    this.name = opts.name || pick(HORSE_NAMES);
    this.look = opts.look || horseCoat(breed);   // don, akıtma, seki (js/horses.js)
    this.maxHp = B.hp; this.hp = opts.hp || B.hp;
    this.maxSta = B.sta; this.sta = this.maxSta;
    this.owner = opts.owner || null;
    this.load = [];             // eyere yüklenmiş cesetler, leşler, postlar
    this.bond = opts.bond || 0;
    this.r = 5; this.len = 11;   // len: gövdenin merkezden buruna uzunluğu
    this.spd = 0;
    this.state = 'idle';
    this.t = 0;
    this.saddle = this.owner !== null;
    this.rider = null;
    this.dirty = 0;
  }
  get bondLv() { return this.bond >= 300 ? 4 : this.bond >= 150 ? 3 : this.bond >= 50 ? 2 : 1; }
  addBond(v) {
    const before = this.bondLv;
    this.bond += v * (G.hasPerk('tamer') ? 2 : 1);
    if (this.bondLv > before) UI.feed(Tr`🐴 ${this.name} ile bağın gelişti: Seviye ${this.bondLv}`);
  }
  /* Bir şekilde bina içinde kalmışsa (eski kayıt, ışınlanma) kapının dışına çıkar */
  outdoorCheck() {
    const W = G.world, c = Math.cos(this.ang) * this.len, s = Math.sin(this.ang) * this.len;
    const b = W.indoorPx(this.x, this.y) ? W.buildingAtPx(this.x, this.y) : W.indoorPx(this.x + c, this.y + s) ? W.buildingAtPx(this.x + c, this.y + s) : null;
    if (!b) return;
    for (let k = 0; k < 12; k++) {
      const x = b.door.x + rnd(-8, 8), y = b.door.y + 18 + k * 3;
      if (!W.blocked(x, y, this.r) && !W.indoorPx(x, y) && !W.indoorPx(x, y - this.len)) { this.x = x; this.y = y; this.ang = Math.PI / 2; this.spd = 0; if (this.rider) { this.rider.x = x; this.rider.y = y; } return; }
    }
  }
  update(dt) {
    if (this.dead) return;
    this.t -= dt; if (this.fire && !this.rider) G.blzBeast(this, dt);   // üstü yanıyor (js/blaze.js)
    if ((this.inT = (this.inT || 0) - dt) <= 0) { this.inT = 0.5; this.outdoorCheck(); }
    if (this.rider) { Juice.idle(this, dt, this.spd > 3 || this.rearT > 0); return; }
    const P = G.player;
    // yaklaşan tren: raydan kaçar; çağrıldıysa rayın kenarında bekler
    const rail = G.railShy(this);
    if (rail === 'wait') { this.graze = false; this.spd = lerp(this.spd, 0, 1 - Math.exp(-dt * 4)); this.mv = this.spd / 60; this.phase += dt * 4; Juice.idle(this, dt, false); return; }
    // otlama yalnız boşta: ıslıkla çağrılan ya da ürken at başını kaldırıp yürür (3B'de otlama duruşu bacakları durdururdu)
    if (this.state === 'come' || this.state === 'flee') this.graze = false;
    if (this.state === 'come') {
      // oyuncu bir binanın içindeyse at kapının yanındaki boş yere gelip bekler (duvara yürümez)
      const B = G.world.buildingAtPx(P.x, P.y);
      let T = P;
      if (B && B.door) { if (this._doorB !== B) { this._doorB = B; this._doorT = G.horseSpot(B, this); } T = this._doorT; }
      const d = dist(this.x, this.y, T.x, T.y);
      if (d < (T === P ? 26 : 12)) { this.state = 'idle'; this.spd = 0; this.mv = 0; this.cnav = null; return; }
      // rotayla gelir: engelin (bina, çit, kaya, ağaç, su) etrafından dolaşır; dümdüz üstüne yürümez
      const a = this.comeAim(dt, T, d);
      if (a === null) { this.spd = lerp(this.spd, 0, 1 - Math.exp(-dt * 4)); this.mv = this.spd / 60; this.phase += dt * 4; Juice.idle(this, dt, false); return; }
      const turn = Math.abs(angDiff(this.ang, a));
      this.ang = turnTo(this.ang, a, (turn > 1 ? 5 : 3.5) * dt);
      // keskin dönüşte yavaşlar; rotanın son ayağında oyuncuya yaklaşırken de
      const N = this.cnav, near = N && N.route && N.ri >= N.route.length - 1 ? d : Infinity;
      const target = (d > 200 ? 150 * this.def.spd : d > 80 ? 90 : 45) * (turn > 1.2 ? 0.3 : turn > 0.6 ? 0.65 : 1) * (near < 60 ? 0.6 : 1);
      this.spd = lerp(this.spd, target, 1 - Math.exp(-dt * (target > this.spd ? 1.2 : 2.5)));
      this.move(Math.cos(this.ang) * this.spd * dt * this.slow(), Math.sin(this.ang) * this.spd * dt * this.slow());
    } else if (this.state === 'flee') {
      this.spd = lerp(this.spd, 130, 1 - Math.exp(-dt * 1.5));
      const step = this.spd * dt * this.slow();
      this.move(Math.cos(this.ang) * step, Math.sin(this.ang) * step);
      if (this.t <= 0) { this.state = this.after || 'idle'; this.after = null; }
    } else {
      // otlarken birkaç adım yürür: hız yavaşça çıkar, yavaşça iner
      if ((this.ambleT = (this.ambleT || 0) - dt) > 0) this.spd = lerp(this.spd, 20, 1 - Math.exp(-dt * 2));
      else this.spd = lerp(this.spd, 0, 1 - Math.exp(-dt * 2.2));
      if (this.spd > 1) {
        const step = this.spd * dt * this.slow();
        this.move(Math.cos(this.ang) * step, Math.sin(this.ang) * step);
      }
      if (this.t <= 0) {
        this.t = rnd(3, 8);
        if (chance(0.4) && !this.hitch) { this.ang += rnd(-1.2, 1.2); this.ambleT = rnd(0.8, 1.6); }
      }
      // otlama nöbet nöbet: çimende, bağlı ve yüklü değilken; oyuncu atının yanına gelince başını kaldırıp ona bakar
      if ((this.gzT = (this.gzT === undefined ? rnd(2, 9) : this.gzT) - dt) <= 0) { this.gz = !this.gz; this.gzT = this.gz ? rnd(10, 22) : rnd(7, 15); }
      const pd = this.owner === 'player' ? dist(this.x, this.y, P.x, P.y) : 1e9, pa = pd < 90 ? angDiff(this.ang, Math.atan2(P.y - this.y, P.x - this.x)) : 9;
      this.lookA = lerp(this.lookA || 0, Math.abs(pa) < 2.3 ? clamp(pa, -1.15, 1.15) : 0, 1 - Math.exp(-dt * 2.2));
      const gt = G.world.tileAtPx(this.x + Math.cos(this.ang) * 16, this.y + Math.sin(this.ang) * 16);
      this.graze = this.spd < 3 && !!this.gz && pd > 40 && !this.hitch && !this.load.length && (gt === T.GRASS || gt === T.FOREST || gt === T.DRY);
    }
    this.mv = this.spd / 60;
    this.phase += dt * (4 + this.spd * 0.09);
    this.sta = Math.min(this.maxSta, this.sta + dt * (this.spd > 60 ? HORSE_STA.TROT : HORSE_STA.REST));
    if (this.blown && this.sta >= this.maxSta * HORSE_STA.BLOWN) this.blown = false;
    Juice.idle(this, dt, this.spd > 3 || this.state !== 'idle');
  }
  /* Çağrılan atın gideceği yön (rota izleme). Kasabada sokaklardan (TownPath), dışarıda kaya, ağaç, çit ve suyun
     etrafından (WildPath); oyuncu yer değiştirince ya da 3 sn'de bir yenilenir. İlerleme yoksa rota yeniden kurulur; üç
     denemede de olmazsa (oyuncu kapalı bir yerde, nehrin öbür yakasında) at görünmüyorsa oyuncunun yakınına gelir,
     görünüyorsa olduğu yerde bekler. null: bu kare durulur (karenin yol bulma bütçesi dolu ya da at bekliyor). */
  comeAim(dt, P, d) {
    let N = this.cnav;
    // yakın ve arası açık: rota gerekmez
    if (d < 90 && TownPath.walkable([this.x, this.y], [P.x, P.y], this.r)) { if (N) N.route = null; return Math.atan2(P.y - this.y, P.x - this.x); }
    if (!N) N = this.cnav = { route: null, ri: 0, tx: 0, ty: 0, t: 0, ax: this.x, ay: this.y, noProg: 0, fails: 0, wait: 0, partial: false };
    if (N.route && (dist2(N.tx, N.ty, P.x, P.y) > 48 * 48 || (N.t -= dt) <= 0)) N.route = null;
    if (!N.route) {
      if (TownPath.busy() && ++N.wait <= 8) return null;
      N.wait = 0;
      const W = G.world, t = W.townAt(this.x, this.y, 10) || W.townAt(P.x, P.y, 10);
      // bir kez takıldıysa duran atların ve arabaların etrafından giden rota; onlarla yol çıkmazsa engelsiz
      const av = N.jam ? Traffic.blocks(this.x, this.y, 220, this) : null;
      let R = t ? (av && TownPath.find(t, this.x, this.y, P.x, P.y, 5, av)) || TownPath.find(t, this.x, this.y, P.x, P.y, 5) : null;
      if (!R) R = (av && WildPath.find(this.x, this.y, P.x, P.y, 4.6, av)) || WildPath.find(this.x, this.y, P.x, P.y, 4.6);
      N.route = R && R.length ? R : [[P.x, P.y]]; N.partial = !R || !!R.partial;
      N.ri = 0; N.tx = P.x; N.ty = P.y; N.t = 3;
    }
    const L = N.route;
    // ara noktaya varınca ya da bir sonrakine düz yol açılınca ilerle (köşe yuvarlanır)
    while (N.ri < L.length - 1) {
      const p = L[N.ri], d2 = dist2(this.x, this.y, p[0], p[1]);
      if (d2 < 14 * 14 || (d2 < 40 * 40 && TownPath.walkable([this.x, this.y], L[N.ri + 1], this.r))) { N.ri++; N.fails = 0; }
      else break;
    }
    const last = N.ri >= L.length - 1, wp = last && !N.partial ? [P.x, P.y] : L[N.ri];
    const wd = Math.hypot(wp[0] - this.x, wp[1] - this.y);
    // takılma: atın kendisi yerinden kıpırdamıyorsa (engele dayanmış). Oyuncuya uzaklığa bakılmaz: oyuncu koşup
    // uzaklaşırken at ilerliyordur, vazgeçmez
    if (dist2(N.ax, N.ay, this.x, this.y) > 6 * 6) { N.ax = this.x; N.ay = this.y; N.noProg = 0; } else N.noProg += dt;
    // takıldı ya da ulaşılamayan oyuncunun en yakınına vardı: yeniden rota; üçüncüsünde yakına gel ya da bekle
    if (N.noProg > 1.2 || (last && N.partial && wd < 18)) {
      // önünü at ya da araba kesmiş: etrafından dolanacağı ara nokta (js/traffic.js); sonra yoluna yeniden bakar
      const by = N.noProg > 1.2 && N.fails < 4 && (N.by = (N.by || 0) + 1) <= 6 ? Traffic.around(this, wp[0], wp[1]) : null;
      N.noProg = 0; N.ax = this.x; N.ay = this.y; N.route = null; N.jam = true;
      if (by) { N.fails++; N.route = [by, [P.x, P.y]]; N.partial = true; N.ri = 0; N.tx = P.x; N.ty = P.y; N.t = 1.6; return Math.atan2(by[1] - this.y, by[0] - this.x); }
      if (++N.fails >= 3) {
        N.fails = 0;
        if (!N.thru) { N.thru = true; this.ghostB = G.t + 1.6; return Math.atan2(wp[1] - this.y, wp[0] - this.x); }   // çıkış yok: bir kez sıyrılır
        const f = !G.onScreen(this.x, this.y, 40) ? G.horseNear(P, this) : null;
        if (f) { this.x = f[0]; this.y = f[1]; this.ang = f[2]; this.spd = 0; return null; }
        this.state = 'idle'; this.spd = 0; this.cnav = null; return null;
      }
    }
    return Math.atan2(wp[1] - this.y, wp[0] - this.x);
  }
  hurt(dmg, by, how) {
    if (this.dead) return;
    this.hp -= dmg;
    if (how !== 'fire') G.parts.burst('blood', this.x, this.y, 5, 30, 0.5, 1.5); else this._how = how;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; if (this.owner === 'player' && this.breed === 'nag') G.qEvent('horseDead');   // seni çiftliğe getiren yaşlı kısrak (js/tale.js)
      if (this.load && this.load.length) G.dropHorseLoad(this);
      if (this.rider === G.player) G.player.dismount(true);
      if (this === G.horse) { UI.help(Tr`${this.name} yere düştü. At Diriltici kullan ya da ahırdan yeni at al.`, 8); Audio_.neigh(); }
    } else if (!this.rider && this.owner !== 'player') { this.state = 'flee'; this.t = 4; }
  }
  draw(ctx) {
    Spr.horse(ctx, this.x, this.y, this.ang, this.look, { phase: this.phase, mv: this.mv, saddle: this.saddle, dead: this.dead, graze: this.graze && !this.rider, bags: this.owner === 'player', rear: Juice.rearK(this), nod: this.nod || 0, look: this.rider || this.spd > 6 ? 0 : this.lookA || 0 });
    // eyerin arkasına yüklenmiş cesetler, leşler ve postlar
    if (this.load && this.load.length && !this.dead) {
      const c = Math.cos(this.ang), s = Math.sin(this.ang);
      this.load.forEach((e, k) => { const b = -6.5 - k * 2.8; Spr.carried(ctx, e, this.x + c * b, this.y + s * b, this.ang + Math.PI / 2, e.kind === 'pelt' ? 0.8 : 0.68); });
    }
  }
}

/* ---------------- Oyuncu ---------------- */
// İki çizici de aynı hedefi, adımı ve elin temas anını kullanır.
// İleri eksen x, y yerden yükseklik, z oyuncunun sağıdır.
const SWIM_D = 12.5;   // bu derinlikten sonra ayak yere değmez
const GroundMotion = {
  tap: .42,
  recover: .46,
  kinds: new Set(['pick','pluck','crop','fruit','inspect','chest','place','pan','work','look','loot','wash']),
  sample(kind, distance, elapsed, duration, release = 0) {
    const ease = ActorMotion.ease;
    const high = kind === 'fruit', waist = kind === 'crop', leaf = kind === 'pluck';
    // Yakındaki dala uzan, ağacın merkezine kadar adım atma.
    const d = high ? clamp(distance-5,3,18) : clamp(distance,0,26);
    const both = ['work','chest','pan','lift','loot','scoop'].includes(kind);
    const inspect = kind === 'inspect' || kind === 'look';
    const height = high ? 19 : waist ? 10 : kind === 'chest' ? 7 : kind === 'loot' ? 4 :
      kind === 'lift' || kind === 'work' ? 3.2 : leaf ? 1.8 : 1.05;
    const approach = clamp(elapsed / Math.min(duration,.54),0,1);
    const down = ease(approach/.84) * (1-ease((release-.15)/.85));
    const bend = ease((approach-.08)/.82) * (1-ease((release-.14)/.8));
    const grip = ease((approach-.23)/.69) * (1-ease((release-.68)/.32));
    const pull = ease(release/.66);
    const sway = Math.sin(elapsed*12) * ease((elapsed-.47)/.23) * (1-pull);
    const offset = clamp(d-(high ? 5 : waist ? 6 : 8.6),-4.5,16.3);
    // Uzak hedefe önce kısa bir hazırlık adımı at. Bir ayak basmadan diğeri kalkmaz.
    const stride = Math.max(0,offset-(high ? 1.2 : waist ? 4.2 : 5.7));
    const start = .29*ease(stride/5), stop = 1-.26*ease(stride/5);
    const prep = start ? ease(down/start) : 0;
    const step = ease((down-start)/(stop-start));
    const follow = stop<1 ? ease((down-stop)/(1-stop)) : 0;
    const hip = offset*down;
    const low = high ? .03 : waist ? .39 : kind === 'chest' ? .7 : kind === 'loot' ? .87 : 1;
    const front = (offset+(high ? .3 : 1.5))*step, back = stride*(.69*prep+.31*follow);
    const arc = Math.sin(Math.PI*step)*Math.min(1,Math.abs(offset+1.5));
    const rearArc = (Math.sin(Math.PI*prep)+Math.sin(Math.PI*follow))*ease(stride/4);
    // Dizlerin erişimine göre ağırlığı indir. İki taban aynı anda havada kalmasın.
    const limit = (x,h) => Math.sqrt(Math.max(.04,8.35**2-(x-hip)**2))+h-8.27;
    const drop = Math.min(-5.2*low*down,limit(front,arc*1.05),limit(back,rearArc*.72));
    const lean = (high ? -.08 : waist ? .51 : kind === 'chest' ? .76 : kind === 'loot' ? 1.04 : 1.17)*bend;
    const twist = (leaf ? .28*Math.sin(approach*Math.PI*2) : 0) + (kind==='pan' ? 1.6*sway : 0);
    const reach = kind==='loot' ? sway*.9 : kind==='work' ? .62*sway : 0;
    const lift = kind==='scoop' ? 20 : inspect ? 16 : kind==='lift' ? 15 : kind==='place' ? 7 : 10;
    const end = kind==='scoop' || inspect ? 3 : 1.5;
    const right = [lerp(d+reach,hip+end,pull),lerp(height,lift,pull)+Math.sin(pull*Math.PI)*(leaf ? 3 : 1.6),
      lerp((both ? 1.75 : .18)+twist,inspect || kind==='scoop' ? .65 : 3.5,pull)];
    const left = both ? [lerp(d-reach,hip+end,pull),lerp(height,lift,pull),lerp(-1.75+twist,-2,pull)] :
      [hip+3.1,10.2+drop+(high ? 2 : 0),-2.4];
    return { kind, d, down, bend, grip, pull, hip, drop, lean, right, left, front, back, arc, rearArc, both };
  },
  // Önce dizler bükülür. Eller suya birlikte iner, başa yaklaşırken gövde doğrulur.
  // depth: suyun derinliği. Bele kadar suda eller yüzeye kısa eğilişle iner, diz çökülmez.
  water(wash, t, dur, release, depth = 0) {
    const u = clamp(t/dur,0,1), deep = clamp(depth/8,0,1);
    const q = Juice.actQ({ k:'scoop', t, dur });
    const f = this.sample('scoop',8,Math.min(t,.46),.46,release);
    f.drop *= 1 - .93*deep; f.hip *= 1 - .8*deep; f.lean *= 1 - .55*deep;
    if (deep) { f.front *= 1 - .7*deep; f.back *= 1 - .7*deep; }
    f.lean *= 1 - .78*q;
    const face = f.hip + Math.sin(f.lean)*11 + 2.6;
    const lower = ActorMotion.ease((u-.73)/.27);
    const rub = wash ? q * Math.sin((u-.47)*Math.PI*13) : 0;
    for (const side of [-1,1]) {
      const hand = side < 0 ? f.left : f.right;
      hand[0] = lerp(lerp(8,face,q),3.4,lower);
      hand[1] = lerp(lerp(1.1 + Math.min(depth,9),20.2 + f.drop + .85*side*rub,q),10 + f.drop,lower);
      hand[2] = side*lerp(lerp(1.55,wash ? 1.36 : .83,q),3.6,lower);
    }
    return f;
  },
  // Arama sonunda el cepten çekilir. NPC de oyuncuyla aynı iskelet çözümünü kullanır.
  search(e) {
    const f=e.feud, q=f.searchT/ActorMotion.lootDuration;
    const d=f.v ? dist(e.x,e.y,f.v.x,f.v.y) : 8;
    return { kneel:'loot', kneelQ:q, ground:this.sample('loot',d,f.searchT,.47,clamp((q-.68)/.32,0,1)) };
  },
};

class Player extends Ent {
  constructor(x, y, profile) {
    super(x, y);
    this.kind = 'player';
    this.r = 3.6;
    this.vx = 0; this.vy = 0;   // yaya hız vektörü (yumuşak ivmelenme)
    this.name = profile.name;
    this.look = plainLook(profile.look);
    this.sex = profile.look.sex;
    this.inv = {};
    this.weapons = new Set(['fists']);
    this.ammo = { pistol: 0, repeater: 0, rifle: 0, shotgun: 0, arrow: 0 };
    this.clip = {};
    this.weapon = 'fists';
    this.heldTool = null;
    this.money = 0;
    this.hp = 100; this.maxHpBase = 100;
    this.sta = 100; this.de = 60;
    this.hunger = 85; this.thirst = 85; this.energy = 90; this.clean = 90; this.drunk = 0; this.warmBuff = 0;
    this.deCore = 70;
    this.sick = 0; this.poison = 0;   // poison: zehrin kalan süresi (oyun dakikası)
    this.faintCd = 0;   // bayıldıktan sonra yeniden bayılamama süresi (oyun dakikası)
    this.retchT = 0; this.retchCd = 3; this.sweatT = 0;   // zehir görüntüsü: öğürme süresi/arası, ter damlası
    this.poisonBy = null;   // zehirleyen hayvan türü (ölüm ekranı için)
    this.immuneT = 0; this.painT = 0; this.limberT = 0; this.coolT = 0;   // ilaçların süreli etkileri (oyun dakikası)
    this.canteen = 6;
    this.coat = null; this.wear = {};   // wear: alınmış gömlek, pantolon ya da etek, boyun (js/wardrobe.js)
    this.mask = null;
    this.lantern = false;
    this.crouch = false;
    this.riding = null;
    this.aiming = false;
    this.aimAng = 0; this.aimDist = 60;
    this.fireCd = 0; this.reloadT = 0; this.meleeCd = 0; this.swing = 0;
    this.draw_ = 0;
    this.deadeye = false;
    this.stepT = 0;
    this.hurtT = 0;
    this.lastPos = { x, y };
    this.greeted = new Set();
    this.carry = null;      // omuzda taşınan ceset, bağlı kişi, leş ya da post
    this.rope = null;       // kementle yakalanmış kişi
  }
  /* ---- envanter ---- */
  count(id) { return this.inv[id] || 0; }
  has(id, n = 1) { return (this.inv[id] || 0) >= n; }
  /* Taşıma sınırı: eşyanın sınırı, terzinin büyüttüğü heybeyle (js/legends.js) */
  cap(id) { return G.itemCap ? G.itemCap(id) : ITEMS[id] ? ITEMS[id].max : 0; }
  addItem(id, n = 1, silent) {
    const it = ITEMS[id];
    if (!it) return 0;
    const cur = this.inv[id] || 0;
    const add = Math.max(0, Math.min(n, this.cap(id) - cur));
    if (add > 0) this.inv[id] = cur + add;
    if (!silent) {
      if (add > 0) UI.gainItem(id, add);
      if (add < n) UI.feed(Tr`Çantada yer yok: ${it.n}`, 'warn');
    }
    if (add > 0 && it.c === 'collect') G.stat('collectibles', add);
    return add;
  }
  removeItem(id, n = 1) {
    const cur = this.inv[id] || 0;
    const r = Math.min(cur, n);
    if (cur - r <= 0) {
      delete this.inv[id];
      if (this.heldTool === id) this.heldTool = null;
    } else this.inv[id] = cur - r;
    return r;
  }
  giveWeapon(w, silent) {
    if (!this.weapons.has(w)) {
      this.weapons.add(w);
      const W = WEAPONS[w];
      if (W.clip) this.clip[w] = W.clip;
      if (!silent) { UI.gain({ key: 'w:' + w, ic: Icons.weapon(w, 'ic wpn'), n: W.n, v: 1, f: () => '', s: Tr('Yeni silah'), k: 'wpn' }); setTimeout(() => UI.coachWheel(), 1500); }
    }
  }
  get maxHp() {
    const age = G.age;
    let m = this.maxHpBase;
    if (age > 50) m *= 1 - Math.min(0.35, (age - 50) * (G.hasPerk('age65') ? 0.007 : 0.012));
    if (G.hasPerk('bear')) m += 15;
    return Math.round(m - (G.scars || 0));
  }
  set maxHp(v) {}
  get maxSta() {
    const age = G.age;
    let m = 100;
    if (age > 32) m *= 1 - Math.min(0.5, (age - 32) * (G.hasPerk('age65') ? 0.007 : 0.011));
    if (G.hasPerk('walker')) m *= 1.15;
    if (G.hasPerk('parent')) m *= 1.05;
    if (this.energy < 10) m *= 0.6;
    return m;
  }
  get W() { return WEAPONS[this.weapon]; }
  get isArmed() { const w = this.W; return !this.heldTool && w && !w.melee; }
  // Alet kuşanırken son silah kılıfta kalır. Kısa Tab ile o silaha geri dönülür.
  equipTool(id) {
    if (!this.has(id) || this.rope || typeof D3 === 'undefined' || !D3.want3D?.()) return;
    this.heldTool = id;
    this.pendingShot = this.lockTarget = this.autoT = this.tapLock = null;
    this.aiming = this.rsAim = this.deadeye = false;
    this.reloadT = this.draw_ = 0;
  }
  /* silah elinde mi: dinamit, molotof ve meşale çantadaki eşyadır */
  owns(id) { const W = WEAPONS[id]; return !!W && (W.item ? this.has(W.item) : this.weapons.has(id)); }
  equipWeapon(id) {
    this.heldTool = null;
    this.weapon = id;
    this.pendingShot = null;
    this.reloadT = this.draw_ = 0;
    if (UI.workTarget?.toolJob) UI.workTarget = null;
  }

  /* Ata ya da arabaya bin: kısa bir sıçrama animasyonuyla eyere/koltuğa geçer (instant: yükleme vb.) */
  mount(h, instant) {
    if (h.dead || this.mountAnim || (h.kind === 'wagon' && !h.ridable)) return;
    if (this.carry && h.motor) { UI.feed(Tr('Omzundaki yükle direksiyona geçemezsin. Önce yükü bırak.'), 'warn'); return; }
    if (this.carry && !(h.kind === 'wagon' ? G.stowOnWagon(h) : G.stowOnHorse(h))) return;
    this.riding = h; h.rider = this; h.state = 'idle'; if (h.kind === 'horse' && h !== G.horse) h.wasRid = 1;   // bırakırsan bir süre oralarda otlar (js/remains.js)
    this.crouch = false; h.spd *= 0.3; h.back = false;
    // otomobilde yön gövdeye oturur (yolda sürüklenen gövdenin açısı ön noktanınkinden biraz farklı olabilir)
    if (h.motor && h.bx !== undefined) { h.ang = h.bang; h.x = h.bx + Math.cos(h.bang) * CAR_DIM.l; h.y = h.by + Math.sin(h.bang) * CAR_DIM.l; }
    const d = dist(this.x, this.y, h.x, h.y);
    if (instant || d < 2 || G.world.waterDepth(h.x, h.y) > 10) { this.x = h.x; this.y = h.y; this.ang = h.ang; }
    else if (h.kind === 'wagon') this.boardOn(h);   // basamağa yürür, çıkar, oturur (js/boarding.js)
    else this.mountAnim = { on: true, h, t: 0, dur: h.kind === 'horse' ? 0.7 + Math.min(0.2, d / 140) : 0.34 + Math.min(0.3, d / 140), fx: this.x, fy: this.y, fa: this.ang };
    if (!G.world.isWaterPx(this.x, this.y)) Audio_.step(0.2, true);
  }
  boardOn(h) {
    const q = Board.way(h, this.x, this.y), P = this; h.spd = 0; if (h.vf !== undefined) h.vf = 0;
    if (!q || q.len > 150) { this.x = h.x; this.y = h.y; this.ang = h.ang; return; }
    const sp = clamp(q.len / 0.9, 58, 130), wk = q.len < 2 ? 0 : q.len / sp, e = q.pts[q.pts.length - 1];
    this.mountAnim = { on: true, h, t: 0, dur: Board.TIME[Board.kindOf(h)][0] * (G.law.level > 0 ? 0.82 : 1), wk, w0: wk, pts: q.pts, len: q.len, sp, side: q.s, fx: e[0], fy: e[1], fa: this.ang }; h.boarder = P;
  }
  /* İn: eyerden yana atlar. fall: düşerek (anında, hasarlı); anim: etkileşimle inerken sıçrama */
  dismount(fall, anim) {
    const h = this.riding;
    if (!h || this.mountAnim) return;
    h.rider = null; this.riding = null;
    const side = (h.kind === 'wagon' ? h.bang : h.ang) + Math.PI / 2;
    const cx = h.kind === 'wagon' ? h.seat.x : h.x, cy = h.kind === 'wagon' ? h.seat.y : h.y;
    const off = h.kind === 'wagon' ? (h.motor ? CAR_DIM.w * 0.5 + 9 : WAGON_HW + 6) : 10, ox = Math.cos(side) * off, oy = Math.sin(side) * off;
    const fx = this.x, fy = this.y;
    const bs = h.kind === 'wagon' && anim && !fall ? (h.motor ? [-1, 1] : [1, -1]).find(s => Board.free(h, s, this.r)) : 0;
    if (bs) [this.x, this.y] = Board.spot(h, bs);
    else if (!G.world.blocked(cx + ox, cy + oy, this.r, true)) { this.x = cx + ox; this.y = cy + oy; }
    else if (!G.world.blocked(cx - ox, cy - oy, this.r, true)) { this.x = cx - ox; this.y = cy - oy; }
    if (G.world.waterDepth(this.x, this.y) > 10) {
      FX.ripple(this.x, this.y, 3, 12, 0.8);
      anim = false;
    }
    if (fall) { this.hurt(12, 'fall', true, h); UI.feed(Tr('Attan düştün!')); }
    else if (anim && bs) { this.mountAnim = { on: false, h, t: 0, dur: Board.TIME[Board.kindOf(h)][1], side: bs, fx, fy, tx: this.x, ty: this.y, fa: h.bang - bs * Math.PI / 2 }; h.boarder = this; this.x = fx; this.y = fy; }
    else if (anim) { this.mountAnim = { on: false, h, t: 0, dur: h.kind === 'horse' ? 0.62 : 0.36, fx, fy, tx: this.x, ty: this.y, fa: this.ang }; this.x = fx; this.y = fy; Audio_.step(0.2, true); }
    h.spd *= h.back ? 0 : 0.3; h.back = false;
  }
  /* Binme/inme animasyonu: yay çizen kısa sıçrama; bu sırada kontrol yok */
  mountAnimUpdate(dt) {
    const A = this.mountAnim, h = A.h;
    if (A.wk > 0) {   // basamağa yürür
      A.wk = Math.max(0, A.wk - dt); const q = Board.along(A.pts, (1 - A.wk / A.w0) * A.len); this.x = q[0]; this.y = q[1]; if (q[2] !== null) this.ang = turnTo(this.ang, q[2], dt * 13);
      this.mv = A.sp / 60; this.phase += dt * A.sp * 0.17; if (!A.wk) A.fa = this.ang; return;
    }
    A.t += dt;
    const k = Math.min(1, A.t / A.dur), e = k * k * (3 - 2 * k);
    const tx = A.on ? h.x : A.tx, ty = A.on ? h.y : A.ty;
    this.x = lerp(A.fx, tx, e); this.y = lerp(A.fy, ty, e);
    const face = A.on ? Math.atan2(h.y - A.fy, h.x - A.fx) : A.fa;
    this.ang = A.on && k > 0.6 ? turnTo(this.ang, h.kind === 'wagon' ? h.bang : h.ang, dt * 10) : turnTo(this.ang, face, dt * 12);
    this.mv = 0.6; this.phase += dt * 10;
    if (h.kind === 'wagon') { this.mv = 0; boardSounds(A, k); if (!A.on) this.ang = A.fa; }
    if (k >= 1) { this.mountAnim = null; if (h.boarder === this) h.boarder = null; if (A.on) { this.x = h.x; this.y = h.y; this.ang = h.ang; } }
  }

  /* by: saldıran (varsa), weapon: silahı; ölüm ekranının "Son anlar" dökümü için kaydedilir */
  hurt(dmg, src, silent, by, weapon) {
    if (G.state !== 'play' || this.hp <= 0) return;
    // zehir içten içe tüketir: kan fışkırmaz, ekran sarsılmaz, ata da geçmez (görüntüsü poisonFx'te)
    const inner = src === 'zehir', hot = src === 'yangin';   // alev: kan yok, sarsıntı yok, kızaran ekran (js/fx.js heat)
    if (this.riding && src && src !== 'fall' && !inner && !hot && Math.random() < 0.25) { this.riding.hurt(dmg); return; }
    if (G.godMode) return;
    if (this.painT > 0) dmg *= 0.6;   // laudanum: acıyı uyuşturur
    if (G.fishing && (by || hot)) G.fishing.stop = 1;   // yaralandı: oltayı bırakır (js/ui.js startFishing)
    G.logHurt(src, Math.min(dmg, this.hp), by, weapon);
    if (by && !hot) this.hitT = G.t;   // birinin saldırısı (faytondaki yolculuk durur)
    this.hp -= dmg;
    if (hot) { this.hurtT = 0.2; G.fx.flash = Math.min(0.22, G.fx.flash + dmg / 60); }
    else if (!inner) {
      this.hurtT = 0.4;
      if (by && by.x !== undefined && this.hp > 0) Juice.flinch(this, Math.atan2(this.y - by.y, this.x - by.x), dmg / 25, by.state === 'fightFist' ? 'fist' : '');   // isabet tepkisi
      G.fx.flash = Math.min(0.6, G.fx.flash + dmg / 40);
      G.fx.shake = Math.min(6, G.fx.shake + dmg / 8);
      G.parts.burst('blood', this.x, this.y, 4 + dmg / 6, 30, 0.5, 1.4);
    }
    if (!silent) { Audio_.play('punch', { vol: 0.8 }) || Audio_.thud(0.3); Input.rumble(Math.min(1, dmg / 30), 0.5, 180); }
    if (this.hp <= 0) { this.hp = 0; G.playerDied(src, by); }
  }
  /* Zehrin görüntüsü (kan yerine): solgun ten (lookNow), alından damlayan ter, sendeleme (updateFoot) ve ara ara
     öğürme. Öğürürken iki büklüm olup neredeyse durur, gövde iki kez öne kasılır ve her kasılmada safra çıkar (sessiz). */
  poisonFx(dt) {
    if (this.retchT > 0) {
      const k0 = 1 - this.retchT / Player.RETCH;
      this.retchT = Math.max(0, this.retchT - dt);
      const k1 = 1 - this.retchT / Player.RETCH;
      if ((k0 < 0.25 && k1 >= 0.25) || (k0 < 0.75 && k1 >= 0.75)) this.spitBile();
    }
    if (!(this.poison > 0)) { this.retchCd = 3; return; }
    this.sweatT -= dt;
    if (this.sweatT <= 0) {
      this.sweatT = rnd(0.3, 0.75);
      const p = G.parts.add('drop', this.x + rnd(-2.2, 2.2), this.y + rnd(-2.2, 2.2), rnd(-5, 5), rnd(-5, 5), 1, 1);
      if (p) { p.z = rnd(8, 11); p.vz = rnd(2, 12); }
    }
    this.retchCd -= dt;
    if (this.retchCd <= 0) {
      // atta, nişan alırken, yük taşırken, doldururken ya da bir pencere açıkken öğürmez; biraz sonra yeniden dener
      if (this.riding || this.mountAnim || this.aiming || this.carry || this.reloadT > 0 || this.swing > 0 || G.uiBlocksMove) this.retchCd = rnd(1, 2);
      else { this.retchCd = rnd(5, 8) / (0.4 + 0.6 * this.poisonK); this.retchT = Player.RETCH; }   // zehir zayıfladıkça daha seyrek
    }
  }
  spitBile() {
    const a = this.ang, mx = this.x + Math.cos(a) * 4.5, my = this.y + Math.sin(a) * 4.5;
    for (let i = 0; i < 5; i++) {
      const sp = rnd(5, 15), b = a + rnd(-0.5, 0.5);
      const p = G.parts.add('bile', mx, my, Math.cos(b) * sp, Math.sin(b) * sp, rnd(2.5, 4), Math.random() < 0.5 ? 1 : 1.5);
      if (p) { p.z = rnd(5, 7); p.vz = rnd(-8, 10); }
    }
  }
  /* ayağı yere değmiyor, yüzüyor: silah, nişan, çömelme, olta ve elek yok (çizimde Swimming.blend ile aynı eşik) */
  get swims() { return !this.riding && !G.skiff?.aboard && !!G.world && G.world.waterDepth(this.x, this.y) > SWIM_D; }
  /* zehrin gücü (0-1): kalan süre ilk sokmanınkine eşit ya da fazlaysa tam */
  get poisonK() { return this.poison > 0 ? Math.min(1, this.poison / SURV.POISON_MIN) : 0; }
  /* Diz çök: k duruş ('work', 'look', 'pray', 'mouth'), (x, y) hedef; ttl saniye içinde tazelenmezse kalkar */
  kneelAt(k, x, y, ttl) {
    if (this.riding || this.carry) return;
    if (this.kneel && this.kneel.k === k) { this.kneel.x = x; this.kneel.y = y; this.kneel.hold = Math.max(this.kneel.hold, ttl); }
    else this.kneel = { k, x, y, t: 0, hold: ttl };
  }
  reachAt(kind,x,y,t,duration) {
    this.kneelAt(kind,x,y,.11);
    const k=this.kneel;
    if (!k || k.k!==kind) return;
    if (kind === 'wash' && (k.elapsed || 0) < .43*duration && t >= .43*duration)
      Juice.splashHands(this,Math.atan2(y-this.y,x-this.x));
    k.elapsed=Math.min(t,duration); k.duration=duration;
    k.release=0; k.hold=.11;
    if (t>=duration) { k.returning=true; k.hold=GroundMotion.recover; }
    else k.returning=false;
  }
  /* Doldururken çizilecek duruş (js/juice.js reloadSt); yoksa null */
  reloadPose() { return this.reloadT > 0 && !this.swing ? Juice.reloadSt(this, this.weapon, this.reloadDur) : null; }
  /* Diz çökmüş duruş: basılı tutulan yer işi (bağlama, arama, deri yüzme...), yerden alma ya da avuçla su; hedefe döner.
     Yürürken ya da atlıyken yoktur. Dönen nesne her çağrıda yeni değil (tek nesne). */
  kneelPose() {
    if (this.riding || this.carry || this.mv > 0.15) return null;
    const K = this.kneel, A = this.act && (this.act.k === 'scoop' || this.act.k === 'rinse') ? this.act : null;
    if (!K && !A) return null;
    const o = this._kp || (this._kp = { ang: 0, st: { kneel: '', kneelT: 0, kneelQ: 0 } });
    o.st.ground = null;
    if (A) {
      o.ang = this.ang; o.st.kneel = 'mouth'; o.st.kneelQ = A.q; o.st.kneelT = A.t;
      o.st.ground = GroundMotion.water(A.k === 'rinse', A.t, A.dur, clamp((A.t/A.dur-.75)*4,0,1), G.world.waterDepth(this.x,this.y));
      o.st.ground.wq = Juice.actQ({ k:'scoop', t:A.t, dur:A.dur }); o.st.ground.wt = A.t; o.st.ground.wash = A.k === 'rinse';
      return o;
    }
    o.ang = dist2(K.x, K.y, this.x, this.y) > 4 ? Math.atan2(K.y - this.y, K.x - this.x) : this.ang;
    if (K.k === 'wash') {
      const w = o.st.ground = GroundMotion.water(true,K.elapsed,K.duration,K.release,G.world.waterDepth(this.x,this.y));
      w.wq = Juice.actQ({ k:'scoop', t:K.elapsed, dur:K.duration }) * (1 - (K.release || 0)); w.wt = K.elapsed; w.wash = true;   // yüzerken: iki el yüzde (js/view3d.js)
    }
    else if (K.duration) o.st.ground = GroundMotion.sample(K.k,dist(this.x,this.y,K.x,K.y),K.elapsed,K.duration,K.release);
    o.st.low = K.k === 'pray' ? (K.low || (K.low = { k: 'bow', t: 0, v: 1 })) : K.k === 'roll' || K.k === 'light' || K.k === 'lightlow' ? (K.low || (K.low = { k: K.k, t: 0, v: 0 })) : null;   // mezar başında tek diz; yanarken yerde
    if (K.low && K.low.k === K.k) K.low.t = K.t;
    if (K.k === 'roll') { if (K.a0 === undefined) { K.a0 = this.ang; K.low.sd = this._rollSd = -(this._rollSd || 1); } o.ang = K.a0; }   // yuvarlanırken yönü sabittir, her seferinde öbür yana
    o.st.kneel = K.k; o.st.kneelT = K.t; o.st.kneelQ = K.k === 'loot' ? Math.min(1, K.t / ActorMotion.lootDuration) : K.k === 'mouth' ? Math.abs(Math.sin(K.t * Math.PI * 1.4)) : 0;
    return o;
  }
  /* öğürürken gövdenin öne kasılması (çizimde bakış yönüne kayma, px) */
  get heave() {
    const r = this.retchT > 0 ? Math.abs(Math.sin((1 - this.retchT / Player.RETCH) * Math.PI * 2)) * 1.3 : 0;
    return r + (this.yank ? Player.yankOff(Math.min(1, this.yank.t / this.yank.dur)) : 0) + (this.bash ? Player.bashOff(Math.min(1, this.bash.t / this.bash.dur)) : 0);
  }
  /* kapıya omuz atma (G.breakDoor): gövde hızla öne atılır, çarpınca yavaşça geri çekilir */
  static bashOff(k) { return k < 0.35 ? 5 * Math.sin(k / 0.35 * Math.PI / 2) : 5 * Math.pow(1 - (k - 0.35) / 0.65, 2); }
  /* Uzanıp çekme (atlıyı eyerden indirirken): öne uzanır, kolları uzanmış yakalar, geriye asılır, toparlanır. Bu sürede
     yürümez. Gövde baktığı yönde kayar (heave), kol duruşu yumruk duruşudur (elinde silah olsa da). */
  startYank(ang, dur = 0.42) { this.yank = { t: 0, dur, ang }; this.ang = ang; this.vx = this.vy = 0; this.mv = 0; this.aiming = false; }
  static yankOff(k) {
    if (k < 0.25) return 3 * Math.sin(k / 0.25 * Math.PI / 2);
    if (k < 0.6) { const q = (k - 0.25) / 0.35; return 3 - 6 * q * q * (3 - 2 * q); }
    const q = (k - 0.6) / 0.4; return -3 * (1 - q * (2 - q));
  }
  static yankArm(k) { return k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.3); }

  update(dt) {
    const I = Input, W = G.world;
    const age = G.age;
    this.fireCd -= dt; this.meleeCd -= dt; this.hurtT -= dt;
    if (this.pendingShot && (this.mountAnim || this.rise || this.yank || this.lift || this.lower || this.carry || G.wheelOpen)) this.pendingShot = null;
    if (this.mountAnim) { if (this.mountAnim.on && (!this.riding || this.riding.dead)) this.mountAnim = null; else { this.mountAnimUpdate(dt); return; } }
    if (this.yank) { if ((this.yank.t += dt) >= this.yank.dur || this.riding) this.yank = null; else { this.mv = 0; this.ang = this.yank.ang; return; } }
    if (this.bash && (this.bash.t += dt) >= this.bash.dur) this.bash = null;
    if (G.doorBash) { this.mv = 0; this.vx = this.vy = 0; return; }   // kapı kırılırken yürümez
    if (this.rise) { Juice.riseTick(this, dt); this.vx = this.vy = 0; this.aiming = false; return; }   // bayıldıktan sonra yerden kalkıyor
    if (this.bury) { G.buryTick(this, dt, G.uiBlocksMove ? null : Input.moveVec()); return; }   // mezar kazıyor (js/groundwork.js)
    if (this.lift || this.lower) { Juice.liftTick(this, dt); this.vx = this.vy = 0; this.mv = 0; this.aiming = false; return; }   // yükü omzuna alıyor ya da yere koyuyor
    if (this.act) Juice.actTick(this, dt);   // yiyor, içiyor (js/juice.js)
    // basılı tutulan yer işinde diz çöker (UI her karede tazeler); anlık yerden almada kısa bir eğilme
    if (this.kneel) {
      const k = this.kneel;
      k.t += dt; k.hold -= dt;
      if (k.returning) k.release = clamp(1-k.hold/GroundMotion.recover,0,1);
      // Tuş erken bırakıldıysa eşya çekmeden başladığı hareketi geri sar.
      const interrupted=k.duration && !k.returning && k.hold<=0;
      if (interrupted) k.elapsed=Math.max(0,Math.min(.54,k.elapsed)-dt*1.6);
      if ((interrupted ? !k.elapsed : k.hold<=0) || this.riding || this.carry || (k.duration && (this.mv>.15 || this.aiming))) { if (k.k === 'roll' && k.a0 !== undefined) { this.rollUp = G.t + Math.min(0.5, k.t); this.ang = k.a0; } this.kneel=null; }
    }
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 4);
    // yeniden doldurma
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) this.finishReload();
    }
    // takip (js/scenario.js): kontroller bırakılınca at akıl hocasının yanında gider
    const lay = !!(this.kneel && this.kneel.k === 'roll') || this.rollUp > G.t;   // yerde yuvarlanırken ve kalkarken yürümez (js/lowpose.js)
    const mv = G.uiBlocksMove || lay ? { x: 0, y: 0, m: 0 } : I.moveVec();
    // ateşin başında oturuyor (js/roadevents.js): yürümek, nişan almak, yara almak ya da yük kalkmaktır
    if (this.sitAt) {
      const S0 = this.sitAt;
      if (S0.hp === undefined) S0.hp = this.hp;
      // başka bir yere taşındı (yolculuk, ölüm, ışınlanma) ya da kamp kalktı: oturuş biter
      if (dist2(this.x, this.y, S0.x, S0.y) > 64 || !S0.ev || S0.ev.gone || this.dead) this.sitAt = null;
      else if (mv.m > 0.3 || (!G.uiBlocksMove && I.down('aim')) || this.riding || this.carry || this.hp < S0.hp - 0.5) G.campStand();
      else { this.vx = this.vy = 0; this.mv = 0; this.aiming = false; this.x = S0.x; this.y = S0.y; this.ang = turnTo(this.ang, S0.ang, dt * 6); return; }
    }
    // nişan
    this.aiming = !this.heldTool && !lay && !G.uiBlocksMove && I.down('aim') && this.weapon !== 'fists' && !this.carry && !this.swims &&
      !(this.rope?.kind === 'animal' && dist2(this.x,this.y,this.rope.x,this.rope.y) <= 30*30);
    this.updateAim(dt, mv);
    this.steadyUpdate(dt);
    if (this.riding) this.updateRiding(dt, mv);
    else this.updateFoot(dt, mv, age);
    Juice.idle(this, dt, !!this.riding || mv.m > 0.1 || this.reloadT > 0 || this.swing > 0 || this.fireCd > -1.5 || this.crouch || !!this.act || !!this.kneel);
    this.ropeUpdate(dt);
    // saldırılar
    if (!G.uiBlocksMove && !G.wheelOpen) this.updateCombat(dt);
    // fener ışığı
    if (I.pressed('lantern') && !G.wheelOpen && !G.fishing) this._lampT = 0;
    if (this._lampT >= 0 && I.down('lantern')) {
      if ((this._lampT += dt) >= 0.42) { this._lampT = -1; G.dropLantern(); }   // basılı tutunca yere koyar (js/groundwork.js)
    } else if (this._lampT >= 0) {   // kısa basış: yakar ya da söndürür
      this._lampT = -1;
      if (this.has('lantern')) { this.lantern = !this.lantern; G.bystanderRemark('lantern'); Audio_.ui('pick'); UI.feed(this.lantern ? Tr('🏮 Fener yakıldı') : Tr('🏮 Fener söndürüldü')); if (this.lantern) G.hintOnce('lampdrop', Tr`${I.glyph('lantern')} basılı tut: feneri yere bırak.`, 6); }
      else UI.feed(Tr('Fenerin yok. Genel mağazadan alabilirsin.'), 'warn');
    }
    if (!G.wheelOpen && !G.fishing) {   // balık tutarken tuşlar oltanındır
      if (I.pressed('crouch') && !this.riding && !G.skiff?.aboard) { this.crouch = !this.crouch; G.bystanderRemark('squat'); }
      if (I.pressed('mask')) G.toggleMask();
      if (I.pressed('whistle')) { if (this.riding && this.riding.motor) this.riding.honk(); else G.whistle(); }   // otomobilde korna
    }
    // Haritanın dışına doğru ısrarla yürüyen ya da yüzen oyuncu.
    const edge = 10;
    if ((this.x < edge && mv.x < -.5) || (this.y < edge && mv.y < -.5) ||
        (this.x > WW*TS-edge && mv.x > .5) || (this.y > WH*TS-edge && mv.y > .5)) {
      this.edgeTime = (this.edgeTime || 0) + dt;
      if (this.edgeTime >= 3) {
        this.edgeTime = 0;
        const line = G.oddLine('edge',0,1,Tr('Haritacı burada kâğıdın sonuna gelmiş. Sen de öyle.'));
        if (line) UI.feed(line);
      }
    } else this.edgeTime = 0;
    // mesafe istatistikleri
    const dd = dist(this.x, this.y, this.lastPos.x, this.lastPos.y);
    if (dd > 0 && dd < 50) {
      if (this.riding) { G.stat('rideMiles', dd / 1609 * 3.2); if (this.riding === G.horse) this.riding.addBond(dd * 0.002); }
      else if (!G.skiff?.aboard) G.stat('walkMiles', dd / 1609 * 3.2);
    }
    this.lastPos.x = this.x; this.lastPos.y = this.y;
  }
  updateAim(dt, mv) {
    const I = Input;
    this.rsAim = false;
    if (G.wheelOpen) return; // çark açıkken sağ analog yalnızca çarkı kontrol eder
    const sx = G.cam.sx(this.x), sy = G.cam.sy(this.y);
    if (I.device === 'kb') {
      this.lockTarget = null; this.autoT = null;
      // tuval CSS ile ölçeklenmiş olabilir (iç mekân yakınlaşması): ekran → tuval pikseli
      const r = G.canvasRect(), k = G.vw / r.width;
      const mx = (I.mouse.x - r.left) * k, my = (I.mouse.y - r.top) * k;
      this.aimAng = Math.atan2(my - sy, mx - sx);
      this.aimDist = clamp(Math.hypot(mx - sx, my - sy), 14, this.W && this.W.range ? this.W.range : 200);
    } else this.padAim(dt,mv);
  }
  /* ---- Kol ile nişan: ölü bölge + yumuşatma, L2 ile kilitlenme,
     sağ analogu savurarak hedef değiştirme, hedef üzerinde sürtünme ---- */
  angTo(e) { return Math.atan2(e.y - this.y, e.x - this.x); }
  targetClass(e) {
    if (e.kind === 'npc') { if (e.state === 'surrender') return 0; if (e.hostile && (e.aggro !== false || e.isLaw)) return 3; return e.role === 'bandit' || e.role === 'target' ? 3 : 0; }
    if (e.kind === 'animal') { if (e.def.owned) return 0; return e.state === 'attack' ? 2.5 : 1.5; }
    return -1;
  }
  validTarget(e, range) {
    if (!e || e.dead || e.remove || e === this.riding || e.kind === 'prop' || G.floorHid(e)) return false;
    if (e.kind === 'horse' || e.kind === 'camp') return false;
    const d = dist(this.x, this.y, e.x, e.y);
    return d >= 6 && d <= range * 1.05 && G.los(this.x, this.y, e.x, e.y);
  }
  /* dir yönüne en uygun hedef: açı + mesafe + tehdit önceliği. minCls: yalnız bu sınıf ve üstü (ör. 2.5: saldıran) */
  pickTarget(dir, cone, exclude, neutralOk, minCls) {
    const range = (this.W && this.W.range) || 200;
    let best = null, bs = Infinity;
    for (const e of G.ents) {
      if (e === exclude) continue;
      const cls = this.targetClass(e);
      if (cls < 0 || (cls === 0 && !neutralOk && !this.deadeye) || (minCls && cls < minCls)) continue;
      if (Math.abs(e.x - this.x) > range || Math.abs(e.y - this.y) > range) continue;
      const da = Math.abs(angDiff(dir, this.angTo(e)));
      const c = cls === 0 ? Math.min(cone, 0.3) : cone;
      if (da > c || !this.validTarget(e, range)) continue;
      const sc = da / c + dist(this.x, this.y, e.x, e.y) / range * 0.6 - cls * 0.18;
      if (sc < bs) { bs = sc; best = e; }
    }
    return best;
  }
  padAim(dt,mv) {
    const I = Input, S = G.settings || {};
    const assist = S.aimAssist === undefined ? 2 : S.aimAssist;   // 0 kapalı, 1 hafif, 2 standart, 3 tam kilit
    const sens = [0.65, 1, 1.45][S.aimSens === undefined ? 1 : S.aimSens];
    const W = this.W || {}, range = W.range || 200;
    const raw = I.aimVec(), DZ = 0.2;
    const m = raw.m > DZ ? Math.min(1, (raw.m - DZ) / (1 - DZ)) : 0;
    const stick = m > 0 ? Math.atan2(raw.y, raw.x) : null;
    const flick = raw.m > 0.85 && !((this._prevM || 0) > 0.85);
    this._prevM = raw.m;
    const justAimed = this.aiming && !this._wasAiming;
    this._wasAiming = this.aiming;
    const touch = I.device === 'touch';
    if (touch && this.aiming) return Touch.track(this,dt,mv,stick,flick);
    if (justAimed) { this.acqT = 0.3; this.lockSnap = 0; this.breakT = 0; }
    if (stick !== null) { this.rsAim = this.isArmed || !!W.melee; this._stickT = G.t; }
    const aimingNow = this.aiming || this.rsAim;
    const facing = this.riding ? this.riding.ang : this.ang;
    // --- kilit (L2 ile nişan alırken): L2'ye basınca en uygun hedefe kilitlenir ---
    let L = this.lockTarget;
    if (!this.aiming || (assist < 2 && L !== this.tapL)) L = null;
    const TL = this.tapLock;
    if (TL) {
      if (TL.e.dead || TL.e.remove || G.t - TL.t > 0.6) this.tapLock = null;
      else if (this.aiming) { L = this.tapL = TL.e; this.tapLock = null; this.lockSnap = 0; this.acqT = 0; Input.rumble(0.12, 0.08, 40); }
    }
    if (L && L === this.tapL && assist < 2 && (L.dead || L.remove || !this.validTarget(L, range))) L = null;
    if (this.aiming && assist >= 2) {
      const cone = assist >= 3 ? 1.25 : 0.9;
      // basıştan sonraki kısa sürede hedef aranmaya devam eder (tam basış anında görünmüyor olabilir)
      if (!L && this.acqT > 0) {
        L = this.pickTarget(stick !== null ? stick : facing, cone, null, stick !== null);
        if (L) { this.lockSnap = 0; Input.rumble(0.12, 0.08, 40); }
      }
      this.acqT -= dt;
      // hedef bir an ağacın arkasına geçerse kilit hemen düşmez
      if (L && (L.dead || L.remove)) { L = null; this.relockT = 0.15; }
      else if (L && !this.validTarget(L, range)) { this.lostT = (this.lostT || 0) + dt; if (this.lostT > 0.4) { L = null; this.relockT = 0.15; } }
      else this.lostT = 0;
      // hedef düşünce/öldüğünde L2 basılıysa en yakın sıradaki hedefe geçer
      if (!L && this.relockT > 0) {
        this.relockT -= dt;
        if (this.relockT <= 0) { L = this.pickTarget(this.aimAng, 1.6, this.lockTarget, false); if (L) { this.lockSnap = 0; Input.rumble(0.1, 0.05, 30); } }
      }
      // sağ analogu savur: o yöndeki hedefe geç
      if (L && flick && stick !== null && !justAimed) {
        const n = this.pickTarget(stick, 1.1, L, true);
        if (n) { L = n; this.lockSnap = 0; Audio_.play('gun_handle', { vol: 0.35, rate: 1.3 }); Input.rumble(0.1, 0.05, 30); }
      }
      // bilerek başka yöne itmek (standart yardımda): kısa bir basılı tutmadan sonra kilit bırakılır
      if (L && assist === 2 && stick !== null && m > 0.6 && Math.abs(angDiff(stick, this.angTo(L))) > 0.7) { this.breakT = (this.breakT || 0) + dt; if (this.breakT > 0.3) { L = null; this.acqT = 0; } }
      else this.breakT = 0;
      if (!L && assist >= 2 && this.deadeye) L = this.pickTarget(this.aimAng, 0.7, null, true);
    }
    this.lockTarget = L;
    if (L !== this.tapL) this.tapL = null;
    // dokunmatik, nişan kapalı: Ateş'in döneceği hedef (yumuşak kilit; çevresinde soluk köşe işareti). Önündeki geniş
    // konide en uygunu, yoksa menzildeki saldırgan; kasabalı (tarafsız) seçilmez
    if (touch && !this.aiming && !this.rsAim && assist >= 1 && this.isArmed) {
      if (!((this.autoChk -= dt) > 0)) {
        this.autoChk = 0.15;
        const A = this.autoT && !this.autoT.dead && this.validTarget(this.autoT, range) && Math.abs(angDiff(facing, this.angTo(this.autoT))) < 1.7 ? this.autoT : null;
        this.autoT = this.pickTarget(facing, 1.4, null, false) || this.pickTarget(facing, Math.PI, null, false, 2.5) || A;
      }
    } else this.autoT = null;
    if (L) {
      // hızlı yaklaşma, ardından hedefi birebir takip (hareketli hedefte gecikme yok)
      const ta = this.angTo(L);
      this.lockSnap = (this.lockSnap || 0) + dt;
      if (this.lockSnap < 0.12 && Math.abs(angDiff(this.aimAng, ta)) > 0.02) this.aimAng = turnTo(this.aimAng, ta, dt * (assist >= 3 ? 40 : 28));
      else this.aimAng = ta;
      this.aimDist = lerp(this.aimDist, dist(this.x, this.y, L.x, L.y), Math.min(1, dt * 14));
      return;
    }
    // --- serbest nişan: yumuşatılmış sağ analog ---
    if (stick !== null) {
      let rate = (10 + 24 * m) * sens;
      const fr = assist >= 1 && aimingNow ? this.pickTarget(this.aimAng, this.aiming ? 0.16 : 0.09, null, false) : null;
      if (fr) rate *= 0.45;                                          // sürtünme
      this.aimAng = turnTo(this.aimAng, stick, dt * rate);
      if (fr) this.aimAng = turnTo(this.aimAng, this.angTo(fr), dt * (this.aiming ? 2.6 : 1.4));   // hafif çekim
    } else if (!this.aiming) this.aimAng = facing;
    else if (assist >= 1) { const fr = this.pickTarget(this.aimAng, 0.16, null, false); if (fr) this.aimAng = turnTo(this.aimAng, this.angTo(fr), dt * 2.6); }
    if (this.deadeye) { const t = this.pickTarget(this.aimAng, 0.7, null, true); if (t) this.aimAng = turnTo(this.aimAng, this.angTo(t), dt * 12); }
    const base = clamp(range * 0.3, 55, 130);
    this.aimDist = lerp(this.aimDist, base + m * 40, Math.min(1, dt * 5));
  }
  /* Dokunmatikte nişansız ateşin hedefi (padAim seçer): ateş edilince nişan ona döner */
  hipTarget() { const A = this.autoT; return A && !A.dead && !A.remove && !this.aiming && !this.rsAim && Input.device === 'touch' ? A : null; }
  /* Atış açısı: kilitliyken ve nişangah hedefin üstündeyse tam hedefe */
  /* Nişan oturması: L2 basılıyken nişangah fazla oynamazsa artar */
  steadyUpdate(dt) {
    // kilitliyken nişangahın hedefe göre oynaması ölçülür: hareketli hedefi takip etmek nişanı bozmaz
    const ref = this.lockTarget && !this.lockTarget.dead ? angDiff(this.angTo(this.lockTarget), this.aimAng) : this.aimAng;
    const d = Math.abs(angDiff(ref, this._lastAim === undefined ? ref : this._lastAim));
    this._lastAim = ref;
    if (!this.aiming) { this.aimSteady = 0; return; }
    this.aimSteady = d / Math.max(dt, 0.001) > 2.2 ? Math.max(0, (this.aimSteady || 0) - dt * 2) : (this.aimSteady || 0) + dt;
  }
  shotAng() {
    const L = this.lockTarget;
    if (L && !L.dead && Math.abs(angDiff(this.aimAng, this.angTo(L))) < 0.12) return this.angTo(L);
    return this.aimAng;
  }
  updateFoot(dt, mv, age) {
    if (G.skiff?.aboard && this === G.player) return Harbor.row(this,dt,mv);
    const I = Input;
    let speed = 58;
    if (this.crouch && this.swims) this.crouch = false;   // yüzerken çömelinmez
    const terrain = typeof D3 !== 'undefined' && D3.on3D?.();
    const rise = terrain && mv.m > 0.05 ? G.world.gradeAt(this.x, this.y, Math.atan2(mv.y, mv.x)) : 0;
    const steep = rise > 0.27;
    if (steep && this.sta < 10) speed *= 0.7;
    const wantSprint = !steep && I.down('sprint') && mv.m > 0.2 && !this.aiming && !this.carry && !(this.retchT > 0);
    if (mv.m > 0 && mv.m < 0.55 && !mv.kb) speed = 32;
    if (this.crouch) speed = 26;
    this.sprinting = false;
    if (wantSprint && this.sta > 1 && !this.crouch) {
      speed = 88; this.sprinting = true;
      this.sta -= dt * 16 * (this.energy < 20 ? 1.5 : 1) * (this.limberT > 0 ? 0.4 : 1) * G.coatFx('sta');
      if (this.sta < 0) this.sta = 0;
    } else {
      const regen = 14 * (this.energy < 15 ? 0.4 : 1) * (1 - 0.4 * Math.max(G.coldness, G.hotness)) * (this.limberT > 0 ? 1.5 : 1);   // sıcakta ve soğukta yavaş dolar
      if (!steep) this.sta = Math.min(this.maxSta, this.sta + dt * regen);
    }
    if (this.aiming) speed = Math.min(speed, 32);
    // Yük taşırken koşulamaz; kilosu kadar yavaşlatır, ağır yükle yürüdükçe nefes tükenir (tükenince iyice ağırlaşır, durunca toplanır)
    const hv = this.carry ? G.carryLoad() : 0;
    if (hv) {
      speed = Math.min(speed, 58 * (1 - 0.74 * hv));
      if (hv > 0.34 && mv.m > 0.2) this.sta = Math.max(0, this.sta - dt * (14 + 4.6 * hv) * (this.energy < 15 ? 0.4 : 1));   // 14: yürürken dolan pay geri alınır
      if (this.sta < 1) this.bent = true; else if (this.sta > 28) this.bent = false;
      if (this.bent) speed *= 0.72;
    } else this.bent = false;
    if (this.pail === 1) speed = Math.min(speed, 82);   // dolu kova (js/townfire.js)
    if (age > 60) speed *= 1 - Math.min(0.25, (age - 60) * 0.012);
    if (this.hp < this.maxHp * 0.2) speed *= 0.85;
    if (G.worn) speed *= SURV.STAGE2_SPD;   // sıcaktan ya da soğuktan bitkin
    speed *= this.slow();
    if (this.reloadT > 0) speed *= 0.8;
    if (this.retchT > 0) speed *= 0.3;   // öğürürken iki büklüm: neredeyse durur
    let dx = mv.x * mv.m, dy = mv.y * mv.m;
    if (this.drunk > 20) { const w = Math.sin(G.t * 2.3) * this.drunk / 100; const c = Math.cos(w), s = Math.sin(w); const nx = dx * c - dy * s; dy = dx * s + dy * c; dx = nx; }
    // zehirliyken hafif sendeleme (sarhoşluktan yumuşak, en çok ~11°)
    if (this.poison > 0) { const w = (Math.sin(G.t * 1.9) + Math.sin(G.t * 0.73 + 1.3)) * 0.1 * (0.5 + 0.5 * this.poisonK); const c = Math.cos(w), s = Math.sin(w); const nx = dx * c - dy * s; dy = dx * s + dy * c; dx = nx; }
    if (dx || dy) speed *= G.slopeMul(this.x, this.y, Math.atan2(dy, dx));   // yokuş yukarı yavaş, aşağı biraz hızlı
    // Hızın büyüklüğü bir anda değişmez: kalkışta yumuşak ivmelenme, koşuya geçerken daha ağır hızlanma, bırakınca kısa bir
    // yavaşlama (ağırlık hissi). Yönü ise ayakların bastığı yere döner: sağa sola kırınca eski yöndeki hız yana süzülmez,
    // gövdeyle birlikte yeni yöne çevrilir (keskin dönüş koşudan biraz yer); geri dönüşte önce topuk basılır, sonra yeni
    // yöne çıkılır. Yüzerken su kaydırır: dönüş ve duruş yumuşak kalır
    const tvx = dx * speed, tvy = dy * speed, tgt = Math.hypot(tvx, tvy), swim = G.world.waterDepth(this.x, this.y) > 10;
    let cur = Math.hypot(this.vx, this.vy), va = Math.atan2(this.vy, this.vx), plant = false;
    if (tgt > 1) {
      const ta = Math.atan2(tvy, tvx), off = angDiff(va, ta);
      if (cur < 14) va = ta;
      else if (Math.abs(off) > 2 && !swim) { cur *= Math.exp(-dt * 22); plant = true; }
      else { const r = off * (1 - Math.exp(-dt * (swim ? 5 : 18 * (1 - 0.72 * hv)))); va += r; cur *= Math.exp(-0.16 * Math.abs(r)); }
    }
    if (!plant) cur += (tgt - cur) * (1 - Math.exp(-dt * (1 - 0.6 * hv) * (tgt < cur - 1 ? (tgt < 1 ? (swim ? 5 : 11) : 6) : cur > 62 ? 3 : 6.5)));   // yüklüyken ağır kalkar, ağır durur
    this.vx = Math.cos(va) * cur; this.vy = Math.sin(va) * cur;
    if (tgt === 0 && Math.hypot(this.vx, this.vy) < 1.5) this.vx = this.vy = 0;
    const ox = this.x, oy = this.y;
    this.move(this.vx * dt, this.vy * dt);
    // Bir duvara dayanırken veya yamaca paralel giderken tırmanış bedeli yok.
    if (terrain && rise > 0.12) {
      const gain = G.world.groundZ(this.x, this.y) - G.world.groundZ(ox, oy);
      this.sta = Math.max(0, this.sta - Math.max(0, gain) * (this.carry ? 0.33 : 0.22));
    }
    // engele dayanınca hız birikmesin: gerçekleşen harekete doğru çekilir
    if (dt > 0) { const ax = (this.x - ox) / dt, ay = (this.y - oy) / dt; if (Math.hypot(ax, ay) < Math.hypot(this.vx, this.vy) * 0.6) { this.vx += (ax - this.vx) * 0.5; this.vy += (ay - this.vy) * 0.5; } }
    const vs = Math.hypot(this.vx, this.vy);
    this.mv = vs / 58;
    if (vs > 4) {
      this.phase += dt * vs * 0.2;
      if (!this.aiming && !this.rsAim) this.ang = turnTo(this.ang, mv.m > 0.1 ? Math.atan2(mv.y, mv.x) : Math.atan2(this.vy, this.vx), dt * 16 * (1 - 0.72 * hv));
      this.stepT -= dt * vs;
      if (this.stepT <= 0) {
        this.stepT = 22 * (1 - 0.25 * hv);
        const t = G.world.tileAtPx(this.x, this.y);
        if (!isWaterT(t)) Audio_.step((this.crouch ? 0.03 : this.sprinting ? 0.09 : 0.05) * (1 + 1.5 * hv));
        if (hv > 0.4 && (t === T.DESERT || t === T.SAND || t === T.ROAD || t === T.DRY || t === T.GRAVEL)) G.parts.add('dust', this.x, this.y + 3, rnd(-4, 4), rnd(-3, 3), 0.5, 1.6);
        if ((t === T.DESERT || t === T.SAND || t === T.ROAD || t === T.DRY || t === T.GRAVEL) && this.sprinting) G.parts.add('dust', this.x, this.y + 3, rnd(-5, 5), rnd(-5, 5), 0.6, 2);
        if (t === T.MUD || t === T.SWAMP) this.clean = Math.max(0, this.clean - 0.3);
      }
    }
    if (this.aiming) this.ang = this.aimAng;
    else if (this.rsAim) this.ang = turnTo(this.ang, this.aimAng, dt * 16);
  }
  updateRiding(dt, mv) {
    const I = Input, h = this.riding;
    this.vx = this.vy = 0;   // yaya hızı attan inince sıfırdan başlar
    if (h.dead) { this.dismount(true); return; }
    if (h.motor) { this.updateCar(dt, mv); return; }   // otomobil: js/driving.js
    const B = h.def;
    let ov0 = 0;
    if (h.kind === 'wagon') { Traffic.save(h); ov0 = Traffic.touch(h); }   // sürülen araba da katıdır (js/traffic.js)
    let target = 0;
    const riding = G.skill('riding');
    if (h.rearT > 0) {   // şahlanırken kontrol yok
      h.rearT -= dt; h.spd = 0; h.mv = 0; this.galloping = false;
      if (h.rearT <= 0) { h.rearT = 0; Audio_.step(0.12, true); Juice.hoof(h, G.world.tileAtPx(h.x, h.y)); }
      this.x = h.x; this.y = h.y; this.ang = (this.aiming || this.rsAim) ? this.aimAng : h.ang; this.mv = 0;
      return;
    }
    const sBonus = (1 + riding * 0.02) * (h.shod > G.clock ? 1.06 : 1);   // yeni nallı at daha hızlı
    // Klavyede dizginle sürülür: W (ileri) gaz verir, A/D atın başını sola/sağa çevirir (dururken yerinde döner), S
    // frendir; durunca basılı tutulursa at (araba) geri geri gider (h.back). Kol analoğu mutlak yöndür: at analoğun
    // gösterdiği yöne döner, eğim hızı belirler. urge: binici atı sürüyor (dörtnaldan sert duruşta şahlanma için)
    let urge = false, brake = false, gal = false;
    if (h.blown && h.sta >= h.maxSta * HORSE_STA.BLOWN) h.blown = false;
    const wantGal = I.down('sprint') && !h.blown;
    if (mv.kb && mv.m > 0.1) {
      const fwd = mv.y < -0.1 ? 1 : mv.y > 0.1 ? -1 : 0, turn = mv.x > 0.1 ? 1 : mv.x < -0.1 ? -1 : 0;
      // dönüş hızı: dörtnalda geniş, adımda ve tırısta keskin, dururken yerinde; araba daha ağır döner
      if (turn) h.ang += turn * (h.spd > 130 ? 1.35 : h.spd > 12 ? 1.9 : 1.6) * (h.kind === 'wagon' ? 0.75 : 1) * dt;
      if (fwd > 0 && !(h.back && h.spd > 2)) {
        h.back = false; urge = true; gal = wantGal;
        target = (gal ? 165 * B.spd * sBonus : 95 * B.spd) * (turn ? 0.85 : 1);
      } else if (fwd < 0 && (h.back || h.spd <= 2)) { h.back = true; target = 24 * B.spd; }
      else if (fwd) brake = true;                       // ileri giderken S, geri giderken W: önce durur
    } else if (mv.m > 0.1) {
      if (h.back && h.spd > 2) brake = true;
      else {
        h.back = false; urge = true; gal = mv.spd !== undefined ? mv.spd > 92 * B.spd && !h.blown : wantGal;
        const want = Math.atan2(mv.y, mv.x);
        h.ang += angDiff(h.ang, turnTo(h.ang, want, (h.spd > 130 ? 2.4 : 3.6) * dt));
        const align = Math.max(0, Math.cos(angDiff(h.ang, want)));
        target = (gal ? 165 * B.spd * sBonus : mv.m > 0.6 ? 95 * B.spd : mv.m > 0.25 ? 60 : 36) * (0.4 + 0.6 * align);
        if (mv.spd !== undefined) target = Math.min(mv.spd, gal ? 165 * B.spd * sBonus : 95 * B.spd) * (0.35 + 0.65 * align);   // takipte hız akıl hocasına uyar
      }
    }
    this.galloping = gal;
    const t = G.world.tileAtPx(h.x, h.y);
    if (gal && mv.spd === undefined) {
      const ease = (G.hasPerk('rider') ? 0.75 : 1) * (1 - riding * 0.03) * (1 - HORSE_STA.BOND * ((h.bondLv || 1) - 1)) * (t === T.ROAD || t === T.BRIDGE || isStoneT(t) ? HORSE_STA.ROAD : 1)
        * (typeof D3 !== 'undefined' && D3.on3D?.() ? 1 + clamp(G.world.gradeAt(h.x, h.y, h.ang), -0.25, 0.5) * HORSE_STA.HILL : 1);   // yokuş yukarı daha çok, aşağı daha az yorulur
      h.sta = Math.max(0, h.sta - dt * HORSE_STA.RUN * ease);
      if (h.sta <= 0 && !h.blown) {
        h.blown = true;
        if (h.kind === 'horse') G.hintOnce('horseblown', Tr`${h.name} soluksuz kaldı. Tırısta kendini toparlar.`, 8);
      }
    } else h.sta = Math.min(h.maxSta, h.sta + dt * (h.spd > 70 ? HORSE_STA.TROT : h.spd > 8 ? HORSE_STA.WALK : HORSE_STA.REST));
    if (this.aiming) target = Math.min(target, 70);
    // sağrıdaki yük kilosuyla ağırlaştırır (bir kişi ~%11); atlı araba yükünü kasasıyla taşır
    let hl = 0;
    if (h.load && h.load.length) {
      if (h.kind === 'wagon') target *= 1 - 0.012 * G.loadWeight(h.load);
      else { let kg = 0; for (const e of h.load) kg += G.loadKg(e); hl = Math.min(0.26, kg / 680); target *= 1 - hl; }
    }
    // ivme de bir anda değişmez: kalkışta yavaş başlar, hız oturdukça açılır, hedefe yaklaşırken söner; frende daha sert
    const want = clamp((target - h.spd) * 2, brake ? -260 : -160, target > h.spd ? (h.spd < 40 ? 80 : 100) * (1 - hl * 1.4) : 0);
    h.acc = (h.acc || 0) + (want - (h.acc || 0)) * (1 - Math.exp(-dt * (want < (h.acc || 0) ? 6 : 4.5)));
    h.spd = Math.max(0, h.spd + h.acc * dt);
    if (target === 0 && h.spd < 2) { h.spd = 0; h.acc = 0; h.back = false; }
    // dörtnaldan sert duruş: at bazen şahlanır
    if (h.spd > 120) h.brk = true;
    else if (urge && h.spd < 90) h.brk = false;
    if (h.brk && !urge && h.spd < 25) { h.brk = false; if (Math.random() < 0.6) Juice.rear(h); }
    const dir = h.back ? -1 : 1;
    const sl0 = (isWaterT(t) ? h.slow() : t === T.SWAMP || t === T.MUD ? 0.8 : t === T.SNOW ? 0.85 : (t === T.ROAD || isStoneT(t) ? 1.05 : 1)) * (h.spd > 1 ? G.slopeMul(h.x, h.y, h.back ? h.ang + Math.PI : h.ang) : 1);
    const sl = h._sl = h._sl === undefined ? sl0 : h._sl + (sl0 - h._sl) * (1 - Math.exp(-dt * 5));   // yolun kıyısında hız karodan karoya sıçramaz
    const vx = Math.cos(h.ang) * h.spd * sl * dt * dir, vy = Math.sin(h.ang) * h.spd * sl * dt * dir;
    const ox = h.x, oy = h.y;
    h.move(vx, vy);
    if (h.kind === 'wagon') Traffic.hold(h, ov0, dt);
    const actual = dist(ox, oy, h.x, h.y);
    if (actual < Math.hypot(vx, vy) * 0.3 && h.spd > 100) { h.spd *= 0.3; G.fx.shake = 3; Audio_.thud(0.3); h.brk = false; Juice.rear(h, true); }
    h.mv = h.spd / 60;
    h.phase += dt * (3 + h.spd * 0.1);
    // toynak sesi yürüyüş biçimine göre (adım, tırıs, eşkin, dörtnala); her vuruşta toz
    if (!isWaterT(t) && Audio_.hoofTick(h, dt, h.spd)) Juice.hoof(h, t);
    if (h.kind === 'wagon') Audio_.wheelTick(h, h.spd);
    // atla çarpma (NPC ve hayvanlara)
    if (h.spd > 110) {
      for (const e of G.ents) {
        if (e.dead || e === h || e.kind === 'horse') continue;
        if (dist2(e.x, e.y, h.x + Math.cos(h.ang) * 8, h.y + Math.sin(h.ang) * 8) < 100) {
          if (e.kind === 'npc') {
            // kanun adamına ya da sivile çarpmak ilk iki seferde uyarıdır; üçüncüsü saldırı sayılır
            if (e.tale === 'silas' || e.tale === 'edith') continue;   // hikâyenin yaşlı adamı ve kadını: at yanlarından geçer
            if (!e.hostile && !e.bound && !['bandit', 'hunter', 'target'].includes(e.role) && G.npcBump(e, h)) continue;
            G.trampled(e, h, 18);   // düşer ya da savrulur (js/driving.js)
          }
          else if (e.kind === 'animal') e.hurt(12, 'player');
        }
      }
    }
    this.x = h.x; this.y = h.y; this.ang = (this.aiming || this.rsAim) ? this.aimAng : h.ang;
    this.mv = 0;
  }
  /* ---- savaş ---- */
  // Tetiğe bir kare erken basılırsa yalnızca aynı silah ve nişan durumunda
  // tek atış sakla. Bekleme, duraklama ve Odak etkisinden bağımsızdır.
  queueShot() {
    if (this.swims || this.heldTool || !this.W?.clip || this.W.projectile || !this.clip[this.weapon] || this.carry || this.reloadT > 0 ||
        this.fireCd > 0.09 * (G.timeScale || 1) || this.mountAnim || this.rise || this.yank) return;
    this.pendingShot = { weapon: this.weapon, aiming: Input.down('aim'), until: performance.now() + 100 };
  }
  updateCombat(dt) {
    if (this.heldTool) return;
    const I = Input, Wp = this.W, pending = this.pendingShot;
    if (pending && (pending.weapon !== this.weapon || pending.aiming !== I.down('aim') ||
        performance.now() > pending.until || this.reloadT > 0 || this.carry || I.pressed('melee') || I.pressed('reload'))) this.pendingShot = null;
    if (this.rope && this.weapon !== 'lasso') this.releaseRope();
    if (this.swims) {   // yüzerken iki kol da suda
      if (I.pressed('fire') || I.pressed('aim')) G.hintOnce('swimgun', Tr('Yüzerken silah kullanamazsın.'), 6);
      this.pendingShot = null;
      return;
    }
    if (this.carry) {
      if (I.pressed('fire') || I.pressed('melee')) UI.feed(Tr('Omzunda yük varken silah kullanamazsın. Önce yükü bırak.'), 'warn');
      return;
    }
    if (I.pressed('reload') && !(UI.curInteract && UI.curInteract.alt)) this.startReload();
    // dokunmatik: nişan kapalıyken Ateş yumuşak kilitteki hedefe döner (oyuncu da ona döner)
    const hip = !Wp.melee && (I.pressed('fire') || I.released('fire') || (I.device === 'touch' && I.down('fire'))) ? this.hipTarget() : null;
    if (hip) { this.aimAng = this.angTo(hip); this.aimDist = dist(this.x, this.y, hip.x, hip.y); if (!this.riding) this.ang = this.aimAng; }
    if (Wp.melee) {
      if ((I.pressed('melee') || (I.pressed('fire') && !this.riding)) && this.meleeCd <= 0) {
        this.melee();
        // yumrukla dövüşüyor ama heybesinde silah var: çark hatırlatılır
        if (I.pressed('fire') && [...this.weapons].some(w => !WEAPONS[w].melee && !WEAPONS[w].item)) UI.coachWheel();
      }
      return;
    }
    if (Wp.lasso) {
      if (I.pressed('fire') && this.fireCd <= 0) { if (this.rope) this.releaseRope(true); else this.throwLasso(); }
      return;
    }
    if (I.pressed('melee') && this.meleeCd <= 0 && !this.riding) { this.melee(true); return; }
    if (Wp.throw) {
      if (I.pressed('fire') && this.fireCd <= 0) { if (this.weapon === 'molotov') G.molotovFire(this); else this.throwDynamite(); }
      return;
    }
    if (this.weapon === 'bow') {
      if (I.down('fire') && this.reloadT <= 0 && this.ammo.arrow > 0) this.draw_ = Math.min(1, this.draw_ + dt * 1.4);
      else if (I.released('fire') && this.draw_ > 0.15) { this.shootBow(); this.draw_ = 0; }
      else if (!I.down('fire')) this.draw_ = 0;
      return;
    }
    // dokunmatikte Ateş basılı tutulunca seri atış (silahın hızında, biraz ağır)
    const rep = I.device === 'touch' && I.down('fire') && !I.pressed('fire') && this.fireCd <= -0.08;
    if (I.pressed('fire') && this.fireCd > 0) this.queueShot();
    if ((I.pressed('fire') || this.pendingShot || rep) && this.fireCd <= 0 && this.reloadT <= 0 && !(rep && !(this.clip[this.weapon] > 0))) {
      this.pendingShot = null;
      this.shoot();
    }
  }
  startReload() {
    const Wp = this.W;
    if (!Wp.clip || this.reloadT > 0) return;
    const have = this.ammo[Wp.ammo];
    G.qEvent('reload', this.weapon);
    if ((this.clip[this.weapon] || 0) >= Wp.clip || have <= 0) return;
    let t = Wp.reload * (G.hasPerk('gunslinger') ? 0.75 : 1);
    this.reloadT = t; this.reloadDur = t;
    Audio_.play('reload_' + (this.weapon === 'shotgun' ? 'shotgun' : Wp.kind === 'long' ? 'repeater' : 'pistol'), { rate: Math.min(1.4, Wp.reload / t) });
    if (Wp.kind === 'pistol' || Wp.clip <= 2) {
      const spent = Math.min(6, (this.spent && this.spent[this.weapon]) || 0);
      for (let i = 0; i < spent; i++) FX.casing(this.x + rnd(-1, 1), this.y + rnd(-1, 1), this.ang + rnd(-1, 1), this.weapon === 'shotgun');
      if (this.spent) this.spent[this.weapon] = 0;
    }
  }
  finishReload() {
    const Wp = this.W;
    if (!Wp.clip) return;
    const need = Wp.clip - (this.clip[this.weapon] || 0);
    const take = Math.min(need, this.ammo[Wp.ammo]);
    this.ammo[Wp.ammo] -= take;
    this.clip[this.weapon] = (this.clip[this.weapon] || 0) + take;
  }
  gunSpread(lvl, hip) {
    const Wp = this.W;
    let spread = Wp.spread * (1 - lvl * 0.05) * (this.aiming ? 1 : this.rsAim || hip ? 1.7 : 2.6) * (this.riding && this.riding.spd > 60 ? 1.8 : 1) * (this.drunk > 30 ? 1.8 : 1) * (G.worn ? SURV.STAGE2_AIM : 1);   // bitkinken el titrer
    if (this.deadeye) spread *= 0.1;
    spread *= 1 - 0.45 * clamp((this.aimSteady || 0) / 0.7, 0, 1);   // nişan oturdukça dağılım daralır
    return spread;
  }
  shoot() {
    const Wp = this.W;
    const c = this.clip[this.weapon] || 0;
    if (c <= 0) { if (this.ammo[Wp.ammo] > 0) this.startReload(); else { Audio_.play('gun_dry'); UI.feed(Tr('Mermin kalmadı!'), 'warn'); } this.fireCd = 0.3; return; }
    this.clip[this.weapon] = c - 1;
    this.spent = this.spent || {}; this.spent[this.weapon] = (this.spent[this.weapon] || 0) + 1;
    this.fireCd = Wp.rate;
    const lvl = G.skill('shooting');
    const hip = this.hipTarget();
    let spread = this.gunSpread(lvl, hip);
    // nişan almadan ateş eden oyuncuya sağ tık (kolda L2) hatırlatılır; nişanla ateş edince öğrenilmiş sayılır
    if (this.aiming || this.deadeye) UI.coachLearn('aim');
    else if (!hip && ((this.hipN = (this.hipN || 0) + 1) === 1 || this.hipN % 3 === 0)) UI.coachAim();
    const n = Wp.pellets || 1;
    const sa = this.shotAng();
    const ox = this.x + Math.cos(sa) * 8, oy = this.y + Math.sin(sa) * 8;
    // yüksek zemin (js/highground.js): nişan noktasından yüksekteysen dağılım daralır, menzil uzar; aşağıdaysan tersi
    const hk = G.hgAim(this);
    spread *= G.hgSpreadMul(hk);
    if (hk > 0.5) G.hintOnce('highground', Tr('Yukarıdan isabetin ve menzilin artar (▲).'), 8);
    const firstParticle = G.parts.list.length;
    let shotHit = null;
    for (let i = 0; i < n; i++) {
      const a = sa + (Math.random() - 0.5) * spread * 2;
      const hit = G.fireRay(ox, oy, a, Wp.range * G.hgRangeK(hk), Wp.dmg * (1 + lvl * 0.03), this, { weapon: this.weapon, gd: (this.aiming || this.rsAim || hip) ? this.aimDist + rnd(6, 60) : 0 });
      if (hit) shotHit = hit;
    }
    G.parts.add('flash', ox, oy, 0, 0, 0.06, 4);
    FX.gunSmoke(ox, oy, sa, Wp.kind === 'long');
    // kollu tüfekler her atışta kovan fırlatır; toplu tabanca, av tüfeği ve tek atımlık tüfek dolumda boşaltır
    if (Wp.kind === 'long' && Wp.clip > 2) FX.casing(this.x + Math.cos(sa) * 3, this.y + Math.sin(sa) * 3, sa, false);
    this.gunShot = { t: G.t, weapon: this.weapon, ang: sa, hit: !!shotHit, x: ox, y: oy };
    if (typeof D3 !== 'undefined' && D3.on3D()) {
      for (let i = firstParticle; i < G.parts.list.length; i++) {
        const p = G.parts.list[i];
        if (p.type === 'tracer' || p.type === 'flash' || p.type === 'smoke' && dist2(p.x, p.y, ox, oy) < 100) p.muzzleShot = this.gunShot;
      }
    }
    // Tek yönlü geri tepme yeterli. Ek rastgele sarsıntı nişangâhı titretir.
    Juice.recoil(this, sa, Wp.pellets ? 2.2 : Wp.kind === 'long' ? 1.7 : 1.1);   // yönlü geri tepme
    G.fx.muzzle = 0.06;
    Audio_.shot(Audio_.gunKind(this.weapon), 0.9);
    Input.rumble(Wp.kind === 'long' ? 0.7 : 0.45, 0.3, Wp.kind === 'long' ? 140 : 90);
    G.noise(this.x, this.y, 620, 'gun');
    G.onPlayerFire();
    G.skillXp('shooting', 0.6);
    if ((this.clip[this.weapon] || 0) <= 0 && this.ammo[Wp.ammo] > 0) this.startReload();
  }
  shootBow() {
    if (this.ammo.arrow <= 0) return;
    this.ammo.arrow--;
    this.fireCd = 0.5;
    const lvl = G.skill('shooting');
    const spread = 0.03 * (1 - lvl * 0.05) * (this.deadeye ? 0.1 : 1) * (G.worn ? SURV.STAGE2_AIM : 1);
    const a = this.shotAng() + (Math.random() - 0.5) * spread;
    const sp = 260 + 260 * this.draw_;
    G.projs.push({ type: 'arrow', x: this.x + Math.cos(a) * 8, y: this.y + Math.sin(a) * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4, dmg: WEAPONS.bow.dmg * (0.4 + 0.6 * this.draw_), owner: this, ang: a });
    Audio_.shot('bow', 0.6);
    G.onPlayerFire();
    G.noise(this.x, this.y, 50, 'bow');
    G.skillXp('shooting', 0.5);
  }
  throwDynamite() {
    if (!this.has('dynamite')) { UI.feed(Tr('Dinamitin yok.'), 'warn'); return; }
    this.removeItem('dynamite', 1);
    this.fireCd = 1;
    const d = Math.min(this.aimDist, 140), a = this.aimAng;
    G.projs.push({ type: 'dynamite', x: this.x, y: this.y, sx: this.x, sy: this.y, tx: this.x + Math.cos(a) * d, ty: this.y + Math.sin(a) * d, t: 0, dur: 0.8, fuse: 2.4, wait: 0.11, owner: this });
    this.swing = 1;   // kol arkadan öne savrulur; çubuk elden kolun önüne gelince çıkar (wait)
    this.tossAt = G.t; this.tossId = 'dynamite';
    Audio_.play('swing', { vol: 0.9, rate: 0.85 });
    if (!this.has('dynamite')) { this.weapon = 'fists'; }
  }
  /* ---- kement ---- */
  throwLasso() {
    this.fireCd = WEAPONS.lasso.rate;
    const a = this.shotAng(), sp = 300;
    const R = WEAPONS.lasso.range * (1 + G.skill('riding') * 0.03);
    // atış yönüne yakın bir kişi varsa ilmek ona yönelir (nişan yardımı)
    const tg = this.pickTarget(a, 0.35, null, true);
    // ip sesi ilmekle birlikte biter (ilmek değince ya da düşünce kısılır): kayıttaki dönen ip animasyondan sonra sürmez
    const snd = Audio_.play('lasso');
    // ilmek baş üstünden yay çizerek uçar (js/rope.js): hedefin gövde hizasına iner; ip elden arkasından açılır
    const tgt = tg && (tg.kind === 'npc' || tg.kind === 'animal') ? tg : null, hand = Rope.hand(this);
    const td = tgt ? Math.max(20, dist(this.x, this.y, tgt.x, tgt.y)) : R, A = tgt && Rope.anchor(tgt);
    G.projs.push({ type: 'lasso', x: this.x + Math.cos(a) * 6, y: this.y + Math.sin(a) * 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: R / sp, owner: this, ang: a, t: 0, tg: tgt, snd,
      z: hand.z, z0: hand.z, z1: A ? A.z : 3, dur: td / sp, rope: Rope.make(hand) });
    this.swing = 1;
    this.sta = Math.max(0, this.sta - 4);
  }
  /* elden çıkan ipin gövdeye göre yönü (sağa +): kementteki canlı, uçan ilmek ya da geri sarılan ip; ip yoksa null.
     ba: gövdenin çizildiği açı (verilmezse ang) */
  ropeRel(ba) {
    let tx, ty;
    if (this.rope && this.ropeSim) { tx = this.rope.x; ty = this.rope.y; }
    else for (const p of G.projs) {
      if (p.owner !== this || !p.rope) continue;
      if (p.type === 'lasso') { tx = p.x; ty = p.y; break; }
      if (p.type === 'lassoback') { tx = p.bx !== undefined ? p.bx : p.x; ty = p.by !== undefined ? p.by : p.y; break; }
    }
    if (tx === undefined || (Math.abs(tx - this.x) < 0.5 && Math.abs(ty - this.y) < 0.5)) return tx === undefined ? null : 0;
    return angDiff(ba === undefined ? this.ang : ba, Math.atan2(ty - this.y, tx - this.x));
  }
  releaseRope(say) {
    const e = this.rope;
    this.rope = null;
    if (this.ropeSim && e) G.ropeBack({ rope: this.ropeSim, x: e.x, y: e.y, owner: this });   // bırakılan ip ele geri sarılır
    this.ropeSim = null;
    if (say && e) UI.feed(Tr`Kementi bıraktın. ${e.name} kurtuluyor.`);
  }
  /* Kementteki kişi ip boyundan uzaklaşamaz: oyuncu (ya da atı) onu peşinden sürükler */
  ropeUpdate(dt) {
    const e = this.rope;
    if (!e) { this.ropeSim = null; return; }
    if (e.dead || e.remove || e.state !== 'lassoed') { this.rope = null; this.ropeSim = null; return; }
    const animal = e.kind === 'animal';
    if (animal && e.strainMax) {   // iri hayvan: ip kısalmaz, koparana kadar asılır (js/carry.js)
      G.strainStep(e, dt);
      this._ropeX = this.x; this._ropeY = this.y;
      if (this.rope === e && this.ropeSim) { this.ropeCatchT = (this.ropeCatchT || 0) + dt; Rope.step(this.ropeSim, Rope.hand(this), Rope.anchor(e), ROPE.HOLD, dt); }
      return;
    }
    const d = dist(this.x, this.y, e.x, e.y);
    // İp kısaldıkça boşluk geri verilmez. Yaklaşan oyuncudan kaçış döngüsü oluşmaz.
    if (animal) {
      const rest = this.riding ? 25 : 15;
      e.leadLength = Math.max(rest, Math.min(e.leadLength ?? d, d) - dt * 48);
      e.leadStep = 0;
    }
    const L = animal ? e.leadLength : 44;
    if (d > 150) { if (this.ropeSim) G.ropeBack({ rope: this.ropeSim, x: e.x, y: e.y, owner: this }); this.rope = null; this.ropeSim = null; UI.feed(Tr('Kement koptu!'), 'warn'); return; }
    // oyuncu (ya da atı) bu karede ne kadar hareket etti: yalnız gerçekten sürüklerken kurtulma süresi dolmaz
    const pulled = this._ropeX !== undefined && dist(this.x, this.y, this._ropeX, this._ropeY) > 12 * dt;
    this._ropeX = this.x; this._ropeY = this.y;
    if (d > L) {
      const k = (animal ? Math.min(d - L, 165 * dt) : d - L) / d;
      const x = e.x, y = e.y;
      e.move((this.x - x) * k, (this.y - y) * k);
      if (animal) e.leadStep = dist(x, y, e.x, e.y);
      else e.ang = Math.atan2(e.y - this.y, e.x - this.x);
      if (pulled) e.lasT = Math.max(e.lasT, 2);           // sürüklenirken kurtulamaz (ipi kendisi germesi sayılmaz)
      if (this.riding && this.riding.spd > 90) { e.dragT = (e.dragT || 0) + dt; if (e.dragT > 0.5) { e.dragT = 0; e.hurt(4, 'player', 'drag'); } }
    }
    // ip fiziği: yakındayken yere sarkar, çekince gerilir; ilmek gövdede sıkılır (js/rope.js)
    if (this.ropeSim) { this.ropeCatchT = (this.ropeCatchT || 0) + dt; Rope.step(this.ropeSim, Rope.hand(this), Rope.anchor(e), ROPE.HOLD, dt); }
  }
  melee(bash) {
    this.meleeCd = 0.5;
    this.swing = 1; Strike.start(this, bash ? (this.W.kind === 'long' ? 'long' : this.W.kind === 'pistol' ? 'pistol' : 'fists') : this.weapon === 'knife' || this.weapon === 'torch' ? this.weapon : 'fists');   // js/strike.js
    const Wp = bash ? WEAPONS.fists : this.W;
    let dmg = (bash ? 14 : Wp.dmg) * (1 + G.skill('strength') * 0.05) * (G.hasPerk('arm') ? 1.3 : 1);
    const reach = (Wp.range || 14) + 4;
    let hitAny = false;
    const ang = this.aiming ? this.aimAng : this.ang;
    for (const e of G.ents) {
      if (!e.hurt || e.dead || e.remove || e.hide || e === this.riding || e.kind === 'horse' && e.owner === 'player' || G.floorHid(e)) continue;   // kapı, kan lekesi, eşya vuruşu yemez ve yerinden oynamaz; otelin üst katından alttakine uzanılmaz
      const d = dist(this.x, this.y, e.x, e.y);
      if (d > reach + (e.r || 4)) continue;
      const da = Math.abs(angDiff(ang, Math.atan2(e.y - this.y, e.x - this.x)));
      if (da > 1.1 || !G.los(this.x, this.y, e.x, e.y)) continue;   // duvarın ardındakine bıçak da yumruk da değmez
      if (e.hurt) e.hurt(dmg, 'player', this.weapon === 'knife' && !bash ? 'knife' : this.weapon === 'fists' && !bash ? 'fist' : 'melee');
      if (e.kind === 'npc' && !e.dead) Juice.flinch(e, ang, bash ? 1.1 : 0.9, 'fist');
      if (e.kind === 'npc' || e.kind === 'animal' || e.kind === 'horse') {   // canlı geri sekler: ağırlığına göre, duvarın içine girmeden
        const p = e.kind === 'npc' ? 5 : clamp(60 / ((e.r || 6) * (e.r || 6)), 0.4, 4), x = e.x + Math.cos(ang) * p, y = e.y + Math.sin(ang) * p;
        if (!e.held && !e.bound && !G.world.blocked(x, y, Math.min(4, e.r || 4))) { e.x = x; e.y = y; }
      }
      hitAny = e;
      break;
    }
    if (this.weapon === 'torch' && !bash) G.torchHit(this, hitAny, ang);   // js/firetools.js
    Audio_.play('swing', { rate: this.weapon === 'knife' && !bash ? 1.25 : 1 });   // kol savuruşu: kol animasyonu kadar
    if (hitAny) { if (!Audio_.play(this.weapon === 'knife' && !bash ? 'hit_flesh' : 'punch')) Audio_.thud(0.5); G.fx.shake = 2; G.skillXp('strength', 1); }
    this.sta = Math.max(0, this.sta - 5);
  }
  draw(ctx) {
    if (this.rec) { ctx.save(); ctx.translate(this.rec.x, this.rec.y); this.drawBody(ctx); ctx.restore(); return; }
    this.drawBody(ctx);
  }
  drawBody(ctx) {
    const D = Juice.playerDrop(this);
    if (D) {
      const p = Juice.diePose(this, D);
      Spr.human(ctx, this.x, this.y, p.ang, this.lookNow(), Juice.dieSt(p));
      return;
    }
    const A = this.mountAnim;
    if (this.rise) { const p = Juice.risePose(this); Spr.human(ctx, this.x, this.y, p.ang, this.lookNow(), Juice.riseSt(p)); return; }
    if (this.sitAt) { Spr.human(ctx, this.x, this.y, this.ang, this.lookNow(), { sit: 1, chair: !!this.sitAt.chair, lift: this.sitAt.lift || 0 }); return; }   // ateşin başında yerde, sandalyede, bankta
    if (A && A.wk > 0) { Spr.shadow(ctx, this.x + 1, this.y + 2.5, 5, 3, 0.25); Spr.human(ctx, this.x, this.y, this.ang, this.lookNow(), { walk: this.phase, mv: Math.min(1.4, this.mv) }); return; }
    if (A) {
      // sıçrarken yerden yükselir; eyere yaklaşınca binici duruşuna geçer
      const k = Math.min(1, A.t / A.dur), hop = Math.sin(k * Math.PI) * (A.on ? 6 : 5), seated = A.on ? k > 0.7 : k < 0.3;
      Spr.shadow(ctx, this.x + 1, this.y + 2.5, 5, 3, 0.25);
      ctx.save(); ctx.translate(0, -hop);
      Spr.human(ctx, this.x, this.y, this.ang, this.lookNow(), seated ? { riding: true } : { walk: this.phase, mv: 0.5, crouch: k > 0.85 && !A.on });
      ctx.restore();
      return;
    }
    if (this.riding) {
      const rb = 1 + Juice.rearK(this.riding) * 3, fo = Juice.flinchOff(this), rl = this.reloadPose(), ak = this.aimKind(), thr = ak === 'throw' || ak === 'lasso';   // şahlanınca binici geriye yaslanır
      const rx = this.x - Math.cos(this.riding.ang) * rb + (fo ? fo[0] : 0), ry = this.y - Math.sin(this.riding.ang) * rb + (fo ? fo[1] : 0), ra = this.ang + (fo ? fo[2] : 0), ra2 = !rl && (this.aiming || (thr && this.swing > 0));
      const rh = this.weapon === 'lasso' ? this.ropeRel(ra) : null;   // aimKind ipte biri varken boş döner
      Spr.human(ctx, rx, ry, ra, this.lookNow(), { riding: true, mount: this.riding, aim: ra2, wk: ak, swing: thr ? this.swing : 0, draw: this.draw_, reload: rl, act: this.act, rope: rh });
      if (thr && ra2 && rh === null) Juice.throwOver(ctx, rx, ry, ra, ak, this.swing, this.lookNow().skin);
      return;
    }
    if (this.lift || this.lower) {
      // yükü omzuna alıyor ya da yere koyuyor: yerdeyken yük altta, omza yakınken üstte
      const lo = Juice.liftH(this) < 0.5;
      if (lo) Juice.liftDraw(ctx, this);
      Spr.human(ctx, this.x, this.y, this.ang, this.lookNow(), Juice.liftSt(this));
      if (!lo) Juice.liftDraw(ctx, this);
      return;
    }
    const kn = this.kneelPose();
    if (kn) { Spr.human(ctx, this.x, this.y, kn.ang, this.lookNow(), kn.st); return; }
    const hv = this.heave, Y = this.yank, yk = Y ? Player.yankArm(Math.min(1, Y.t / Y.dur)) : 0, fo = Juice.flinchOff(this), rl = !Y && this.reloadPose();
    const ak = Y ? 'fists' : this.aimKind(), thr = ak === 'throw' || ak === 'lasso', aim = Y ? true : !rl && (this.aiming || this.swing > (thr ? 0 : 0.2));   // fırlatışta kol sonuna dek savrulur
    const fish = G.fishing && !this.carry;   // balık tutuyor: olta elde (kamış ve misina dünyada ayrı)
    const bx = this.x + Math.cos(this.ang) * hv + (fo ? fo[0] : 0), by = this.y + Math.sin(this.ang) * hv + (fo ? fo[1] : 0), ba = this.ang + (fo ? fo[2] : 0);
    const rh = this.weapon === 'lasso' && !this.carry && !Y ? this.ropeRel(ba) : null;   // kement ipi elde: kol ipin yönüne uzanır
    Spr.human(ctx, bx, by, ba, this.lookNow(), {
      walk: this.phase, mv: Math.min(1, this.mv), aim, wk: ak, crouch: this.crouch || this.retchT > 0, swing: Y ? yk : this.swing, draw: this.draw_, head: this.idleA || 0, hatK: this.hatK || 0, rope: rh,
      reload: rl || null, act: !Y && !rl ? this.act : null, hold: fish ? 'rod' : this.pail || this.pour ? 'pail' : null, pail: this.pail, pour: this.pour ? this.pour.t : null,
      hasGun: this.weapons.has('cattleman') || this.weapons.has('schofield'), backGun: this.weapons.has('repeater') || this.weapons.has('winchester') || this.weapons.has('rifle') || this.weapons.has('shotgun'),
    });
    if (thr && aim && !this.carry && rh === null) Juice.throwOver(ctx, bx, by, ba, ak, this.swing, this.lookNow().skin);
    if (fish && !G._capture3D) Juice.fishDraw(ctx, this, G.fishing);
    // omuzdaki yük omuz hattı boyunca yatar
    if (this.carry) Spr.carried(ctx, this.carry, this.x - Math.cos(this.ang) * 0.8, this.y - Math.sin(this.ang) * 0.8, this.ang + Math.PI / 2, this.carry.kind === 'pelt' ? 0.9 : 0.8);
  }
  aimKind() {
    const w = this.W;
    if (!w) return null;
    if (w.melee) return this.weapon === 'knife' || this.weapon === 'torch' ? 'knife' : 'fists';
    if (w.throw) return 'throw';
    if (w.lasso) return this.rope ? null : 'lasso';   // ipte biri varken ilmek dönmez
    return w.kind;
  }
  get masked() { return !!this.mask && !!this.inv[this.mask]; }
  lookNow() {
    const age = G.age;
    const L = this.look;
    if (G.jail && G.jail.me && G.jail.me.pl === 'prison') return G.inmateLook(L);   // çizgili mahkûm giysisi (js/prison.js)
    const mask = this.masked ? ITEMS[this.mask].mask : null, wk = G.wearKey(this) + '|' + (mask ? this.mask : '');
    if (!this._lk || this._lkAge !== age || this._lkCoat !== this.coat || this._lkHat !== L.hat || this._lkMask !== wk) {
      const grey = clamp((age - 42) / 30, 0, 1);
      const coat = this.coat ? ITEMS[this.coat].coat : null;
      this._lk = Object.assign({}, L, { hairNow: grey > 0 ? mixHex(L.hair, '#d8d4cc', grey) : L.hair, coat: coat && coat.col ? coat.col : L.coat, coatLen: coat ? coat.len : 0, outfit: coat?.style || 'jacket', mask, maskV: mask ? maskV(this.mask) : 0, cp: coat?.cp || 0, vestC: coat?.vestC || 0, vestP: coat?.vestP || 0 }, G.wearLook(this, L));
      this._lkAge = age; this._lkCoat = this.coat; this._lkHat = L.hat; this._lkMask = wk; this._lkP = null;
    }
    // küvette (js/hotel.js): şapkasız, ceketsiz
    if (this.sitAt && this.sitAt.ev && this.sitAt.ev.bath) return this._lkB && this._lkB._of === this._lk ? this._lkB : (this._lkB = Object.assign({}, this._lk, { hat: 'none', coat: this._lk.skin, coatLen: 0, outfit: 'linen', shirt: this._lk.skin, mask: null, _of: this._lk }));
    // zehirliyken ten solgun yeşile çalar (ayrı ve kalıcı bir nesne: melez çizicinin sprite önbelleği bozulmaz)
    if (this.poison > 0) return this._lkP || (this._lkP = Object.assign({}, this._lk, { skin: mixHex(this._lk.skin, '#a3b87a', 0.42) }));
    return this._lk;
  }
}
Player.RETCH = 0.9;   // bir öğürmenin süresi (sn)

/* ---------------- Hayvan ---------------- */
class Animal extends Ent {
  constructor(x, y, type) {
    super(x, y);
    this.kind = 'animal'; this.noIndoor = true;
    this.type = type;
    this.def = ANIMALS[type];
    this.hp = this.maxHp = this.def.hp;
    this.r = Math.max(2.5, this.def.wid * 0.45);
    this.male = Math.random() < 0.5;
    this.state = 'idle';
    this.t = rnd(1, 4);
    this.spd = 0;
    this.ang = Math.random() * TAU;
    this.atkCd = 0;
    this.deadT = 0;
    this.skinned = false;
    if (this.def.shape === 'horse') this.look = horseCoat('mustang');
  }
  /* Kementte ya da bağlı: kaçamaz, saldıramaz */
  get bound() { return this.state === 'lassoed' || this.state === 'tied'; }
  hurt(dmg, by, how) {
    if (this.dead) return;
    if (this.tale === 'silas' || this.tale === 'edith') return;   // hikâyenin yaşlı adamı ve kadını vurulamaz (js/tale.js)
    this.hp -= dmg;
    if (by === 'player') this.hits = (this.hits || 0) + 1;
    if (how !== 'fire') G.parts.burst('blood', this.x, this.y, 3 + dmg / 15, 35, 0.5, 1.4); else this._how = how;
    if (this.def.shape === 'bird') G.parts.burst('feather', this.x, this.y, 5, 30, 1, 1, this.def.col);
    const src = this.hurtBy; this.hurtBy = null;   // vuran ya da ısıran (oyuncu değilse: NPC ya da yırtıcı, js/npcfeud.js)
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.state = 'dead'; this.deadT = 0; this.mv = 0;
      // temiz vuruş: tek kurşunla ya da okla, ilk isabette düştü (post kusursuz çıkar)
      this.clean = by === 'player' && this.hits === 1 && (how === 'gun' || how === 'arrow');
      if (G.player.rope === this) G.player.rope = null;
      if (this.legend) G.legendKilled(this);   // efsane kim vurursa vursun bir daha gelmez (js/legends.js)
      if (by === 'player') { G.onAnimalKill(this, how); if (this.prey) G.preyKilled(this); }
      return;
    }
    if (this.bound) { if (this.def.owned && by === 'player') G.crime('livestockHurt', this.x, this.y); return; }
    if (this.legend && G.legendHurt(this)) return;   // efsanenin huyu: kudurur, saldırır ya da çekilir
    const foe = by !== 'player' && src && !src.dead ? src : null;
    if (this.def.beh === 'flee' || this.def.beh === 'passive') { this.state = 'flee'; this.t = rnd(5, 9); this.threat = foe; this.fleeFrom(foe || G.player); }
    else if (foe && foe.kind === 'npc' && FEUD.PRED[this.type] && this.def.beh === 'hostile') { this.prey = foe; this.state = 'hunt'; this.t = 20; }   // ateş eden NPC'ye döner
    else if (foe && this.def.beh === 'skittish') { this.state = 'flee'; this.t = 8; this.threat = foe; this.fleeFrom(foe); }
    else { this.state = 'attack'; this.t = 20; }
    if (this.def.owned && by === 'player') G.crime('livestockHurt', this.x, this.y);
  }
  fleeFrom(e) { this.ang = Math.atan2(this.y - e.y, this.x - e.x) + rnd(-0.4, 0.4); }
  /* Kemente yakalanınca ya da bağlanınca */
  boundUpdate(dt) {
    const P = G.player;
    this.spd = 0;
    if (this.state === 'lassoed') {
      if (P.rope !== this) { this.freeUp(); return; }
      const step = this.leadStep || 0;
      this.leadStep = 0;
      if (this.strainMax) {   // asılıyor: ayakları olduğu yerde de işler (ipin gerisi: js/carry.js strainStep)
        this.mv = Math.min(1, Math.max(step / Math.max(0.001, dt * this.def.spd), 0.25 + 0.6 * (this.dig || 0)));
        this.phase += Math.max(step * 0.19, dt * 7 * (this.dig || 0));
        this.waterTick(dt);
        return;
      }
      this.ang = turnTo(this.ang, Math.atan2(P.y-this.y, P.x-this.x) + .12*Math.sin(G.t*5 + this.id), dt*6);
      this.mv = Math.min(1, step / Math.max(.001, dt * this.def.spd));
      this.phase += step * .19;
      // Başlamış ve hâlâ geçerli olan bir etkileşim bitmeden süre dolmasın.
      if ((UI.workTarget?.key !== this && UI.autoSearch?.key !== this) || dist2(P.x,P.y,this.x,this.y) > 30*30) this.lasT -= dt;
      if (this.lasT <= 0) { P.rope = null; UI.feed(Tr`${this.def.n} kementten kurtuldu!`, 'warn'); this.freeUp(); }
    } else {
      this.mv = 0; this.tieT -= dt;
      if (this.tieT <= 0) this.freeUp();
    }
    this.waterTick(dt);
  }
  freeUp() {
    const P = G.player;
    if (P.rope === this) P.rope = null;
    if (this.def.beh === 'hostile') { this.state = 'attack'; this.t = 12; }
    else { this.state = 'flee'; this.t = 8; this.fleeFrom(P); }
  }
  /* Bağlı hayvan suda boğulur */
  waterTick(dt) {
    const t = G.world.tileAtPx(this.x, this.y);
    if (t !== T.WATER && t !== T.DEEP) { this.drownT = 0; return; }
    this.drownT = (this.drownT || 0) + dt;
    if (Math.random() < dt * 3) G.parts.add('splash', this.x + rnd(-3, 3), this.y + rnd(-3, 3), 0, 0, 0.4, 2);
    if (this.drownT > 6) this.hurt(9999, 'player', 'drown');
  }
  update(dt) {
    if (this.dead) { this.parade = null; this.deadT += dt; return; }
    if (this.bound) { this.parade = null; this.boundUpdate(dt); return; }
    if (this.fire) G.blzBeast(this, dt);   // üstü yanıyor: gözü dönmüş kaçar (js/blaze.js)
    const P = G.player, d = this.def;
    const pd = dist(this.x, this.y, P.x, P.y);
    this.t -= dt; this.atkCd -= dt; this.railT = (this.railT || 0) - dt;
    G.railShy(this);   // yaklaşan tren: raydan kaçar, raya doğru gidiyorsa yön değiştirir
    let sense = d.sense * (P.crouch ? 0.5 : 1) * (P.sprinting ? 1.3 : 1) * (P.riding ? 1.2 : 1) * (G.hasPerk('hunt100') ? 0.7 : 1) * (1 - G.skill('hunting') * 0.03) * G.coatFx('scent');
    if (G.isNight) sense *= 0.8;
    // rüzgâr kokunu taşır: oyuncudan hayvana doğru esiyorsa (rüzgârın üstündeysen) çok daha uzaktan sezer
    const sc = d.beh === 'flee' || d.beh === 'skittish' ? G.scentK(this) : 1;
    sense *= sc;
    if (d.tame && P.crouch && !P.riding) sense = 16;
    const paradeSpeed = this.parade ? Antics.follow(G,this,dt) : null;
    if (paradeSpeed === null && (this.state === 'idle' || this.state === 'wander')) {
      if (d.beh === 'hostile' && pd < d.aggro * (G.isNight && d.night ? 1.3 : 1) * G.coatFx('aggro')) { this.state = 'attack'; this.t = 25; if (this.type === 'bear' || this.type === 'wolf' || this.type === 'cougar') Audio_.growl(this.type, this.x, this.y); }
      else if (d.beh === 'skittish' && pd < d.aggro && (P.hp < P.maxHp * 0.35 || G.isNight)) { this.state = 'attack'; this.t = 12; }
      else if ((d.beh === 'flee' || d.beh === 'skittish') && pd < sense) { this.state = 'flee'; this.t = rnd(5, 9); this.fleeFrom(P); }
      else if (d.beh === 'passive' && pd < 20) { this.state = 'flee'; this.t = 2; this.fleeFrom(P); }
      else if (this.t <= 0) {
        if (this.state === 'idle') { this.state = 'wander'; this.t = rnd(2, 5); this.ang += rnd(-1.5, 1.5); if (this.leader && !this.leader.dead) this.ang = Math.atan2(this.leader.y - this.y, this.leader.x - this.x) + rnd(-0.6, 0.6); if (this.home && dist(this.x, this.y, this.home.x, this.home.y) > this.home.r) this.ang = Math.atan2(this.home.y - this.y, this.home.x - this.x); }
        else { this.state = 'idle'; this.t = rnd(2, 6); }
      }
    }
    let target = 0;
    if (paradeSpeed !== null) target = paradeSpeed;
    else if (this.state === 'wander') target = d.spd * 0.25;
    else if (this.state === 'flee') {
      target = d.spd;
      const th = this.threat && !this.threat.dead && !this.threat.remove ? this.threat : null;
      if (th) {
        // yırtıcıdan kaçar (js/npcfeud.js): peşindeyken kaçış sürer, hafifçe zikzak çizer
        const td = dist(this.x, this.y, th.x, th.y);
        if (td < 420 && !(this.railT > 0)) this.ang = turnTo(this.ang, Math.atan2(this.y - th.y, this.x - th.x) + Math.sin(G.t * 1.7 + this.id) * 0.35, dt * 3.5);
        if (this.t <= 0 && td < 260) this.t = 1.5;
      }
      if (this.t <= 0) { this.state = 'idle'; this.t = 2; this.threat = null; }
      if (!th && pd < sense * 1.2 && pd > 1 && !(this.railT > 0)) this.ang = turnTo(this.ang, Math.atan2(this.y - P.y, this.x - P.x), dt * 3);
    } else if (this.state === 'hunt') {
      // av (js/npcfeud.js): yırtıcı avının peşinde; yetişince ısırır, av düşünce başında yer. Oyuncu yaklaşırsa ona döner
      const tg = this.prey;
      if (d.beh === 'hostile' && pd < d.aggro * 0.6 && P.hp > 0 && !P.riding) { this.state = 'attack'; this.t = 20; this.prey = null; }
      else if (!tg || tg.remove || tg.hide || (tg.kind === 'npc' && (tg.mounted || tg.bound))) { this.prey = null; this.state = 'idle'; this.t = 2; }
      else if (tg.dead) { this.state = 'eat'; this.t = rnd(FEUD.EAT[0], FEUD.EAT[1]); }
      else {
        const td = dist(this.x, this.y, tg.x, tg.y), a = Math.atan2(tg.y - this.y, tg.x - this.x);
        this.ang = turnTo(this.ang, a, dt * 5);
        target = d.spd * (td > 60 ? 1 : 0.85);
        if (td < this.r + (tg.r || 4) + 6) {
          target = 0;
          if (this.atkCd <= 0) {
            this.atkCd = 1.1;
            tg.hurtBy = this;
            tg.hurt(d.dmg * (tg.kind === 'npc' ? 0.8 : 1.3), 'animal', 'bite');
            if (this.type === 'bear' || this.type === 'wolf' || this.type === 'cougar') Audio_.growl(this.type, this.x, this.y);
          }
        }
        if (this.t <= 0 || td > 560) { this.prey = null; this.state = 'idle'; this.t = 3; this.huntCd = 20; }
      }
    } else if (this.state === 'eat') {
      // düşürdüğü avın başında yer; yaklaşan oyuncuya avını korumak için saldırır
      const tg = this.prey;
      if (tg && !tg.remove) { const td = dist(this.x, this.y, tg.x, tg.y); if (td > this.r + (tg.r || 4) + 5) { target = d.spd * 0.3; this.ang = turnTo(this.ang, Math.atan2(tg.y - this.y, tg.x - this.x), dt * 3); } }
      if (d.beh === 'hostile' && pd < d.aggro * 0.8 && P.hp > 0 && !P.riding) { this.state = 'attack'; this.t = 20; this.prey = null; }
      else if (d.beh === 'skittish' && pd < d.aggro * 1.5) { this.state = 'flee'; this.t = 6; this.prey = null; this.fleeFrom(P); }
      else if (this.t <= 0 || !tg || tg.remove) { this.state = 'idle'; this.t = 4; this.prey = null; this.huntCd = 60; }
    } else if (this.state === 'attack') {
      const tgt = P;
      const a = Math.atan2(tgt.y - this.y, tgt.x - this.x);
      this.ang = turnTo(this.ang, a, dt * 5);
      target = d.spd * 0.95;
      if (pd < this.r + 9) {
        target = 0;
        if (this.atkCd <= 0) {
          this.atkCd = 1.1;
          Juice.hurtFrom(this.x, this.y);
          P.hurt(d.dmg * (G.difficulty === 'hard' ? 1.2 : 1) * G.coatFx('guard'), this.type, false, this);
          if (d.venom && !G.player.riding && !G.coatFx('venom', 0)) {
            P.poison = Math.min(SURV.POISON_MAX, Math.max(P.poison + SURV.POISON_MORE, SURV.POISON_MIN)); P.poisonBy = this.type;   // zehirliyken her yeni sokma uzatır
            const msg = Tr('Yılan soktu! Zehirlendin. <b>Panzehir</b> ya da <b>Yılan Yağı</b> kullan.');
            if (!G.hintOnce('poison', msg, 6)) UI.help(msg, 6);
          }
          if (this.type === 'bear' || this.type === 'wolf' || this.type === 'cougar' || this.type === 'gator') Audio_.growl(this.type, this.x, this.y);
          if (this.legend) G.legendStrike(this);
        }
      }
      if (this.t <= 0 || pd > 420) { this.state = 'idle'; this.t = 3; }
      if (d.beh === 'skittish' && this.hp < this.maxHp * 0.5) { this.state = 'flee'; this.t = 8; this.fleeFrom(P); }
    }
    // hız yumuşak değişir: kaçışta birkaç sıçrayışta hızlanır, gezinirken ağır ağır kalkar ve durur
    const ar = target > this.spd ? (this.state === 'flee' || this.state === 'attack' ? 3 : 1.6) : 2.4;
    this.spd = lerp(this.spd, target, 1 - Math.exp(-dt * ar));
    this.turnCd = (this.turnCd || 0) - dt;
    if (this.spd > 0.5) {
      const vx = Math.cos(this.ang) * this.spd * dt, vy = Math.sin(this.ang) * this.spd * dt;
      const W = G.world;
      const nt = W.tileAtPx(this.x + vx * 4, this.y + vy * 4);
      const avoid = isWaterT(nt) && !W.isWaterPx(this.x, this.y) && this.type !== 'gator' && this.state !== 'attack' && this.state !== 'flee';
      const drag = W.isWaterPx(this.x, this.y) ? this.slow() : 1;
      if (avoid || !this.move(vx * drag, vy * drag)) {
        // engelde her karede yön değiştirmek hayvanı pervane gibi döndürür: bir kez yeni yön seç, kısa süre koru
        this.spd *= 0.5;
        if (this.turnCd <= 0) {
          this.ang += (Math.random() < 0.5 ? -1 : 1) * rnd(1.2, 2.4); this.turnCd = 0.6;
          // sıkışıp kaldıysa bir süre dursun (gezinirken)
          if ((this.stuckN = (this.stuckN || 0) + 1) > 5 && this.state === 'wander') { this.state = 'idle'; this.t = rnd(2, 4); this.stuckN = 0; }
        }
      } else if (this.stuckN && this.turnCd <= 0) this.stuckN = 0;
    }
    this.mv = this.spd / 30;
    this.phase += dt * (2 + this.spd * 0.18);
  }
  draw(ctx) {
    if (this.dead && this.rot > 3 && !G._capture3D && G.rotStage(this) > 2) { G.remDraw2(ctx, this); return; }   // kemik (js/remains.js)
    Spr.animal(ctx, this);
    // boynundaki ilmek, bağlıysa arka bacaklarında da ip: 2B'de enine şerit; 3B'de kemiğe bağlı model (js/view3d.js)
    if (this.bound && !this.dead && !(typeof D3 !== 'undefined' && D3.on3D && D3.on3D())) Rope.neck2D(ctx, this);
  }
}

/* ---------------- NPC ---------------- */
class NPC extends Ent {
  constructor(x, y, role, opts = {}) {
    super(x, y);
    this.kind = 'npc';
    this.role = role;
    this.look = opts.look || dressRole(randomLook(opts.sex), role);
    this.sex = this.look.sex;
    this.name = opts.name || randomName(this.sex);
    this.r = 3.6;
    this.hp = this.maxHp = opts.hp || (role === 'law' ? 110 : role === 'bandit' ? 90 : 70);
    this.hostile = !!opts.hostile;
    this.weapon = opts.weapon || (role === 'law' ? pick(['cattleman', 'repeater']) : role === 'bandit' ? pick(['cattleman', 'cattleman', 'repeater', 'shotgun']) : null);
    this.state = opts.state || 'idle';
    this.t = rnd(1, 3);
    this.spd = 0;
    this.home = opts.home || null;
    this.cool = rnd(1, 2);
    this.strafe = 1; this.strafeT = 0;
    this.money = opts.money !== undefined ? opts.money : rnd(0.05, 1.5);   // 1890'da cepteki para: birkaç kuruş ile bir iki dolar
    this.looted = false;
    this.mounted = opts.mounted ? horseCoat(MOUNT_BREEDS[Math.floor(Math.random() * MOUNT_BREEDS.length)]) : null;
    this.path = opts.path || null; this.pi = opts.pi || 0; this.pdir = opts.pdir || 1;
    this.event = opts.event || null;
    this.panic = 0;
    Object.assign(this, opts.extra || {});
  }
  get isLaw() { return this.role === 'law'; }
  /* Atlı binaya giremez: at kapıdan geçmez, burnu da içeri uzanmaz (at gibi) */
  get noIndoor() { return !!this.mounted; }
  get len() { return this.mounted ? 10 : 0; }
  /* Atlının atının başı ya da sağrısı (a yönünde) bir binanın içinde mi */
  noseIn(a) { const W = G.world, c = Math.cos(a) * this.len, s = Math.sin(a) * this.len; return W.indoorPx(this.x + c, this.y + s) || W.indoorPx(this.x - c * 0.8, this.y - s * 0.8); }
  /* Atından in: at olduğu yerde kalır, kendisi kovaladığı oyuncunun tarafına (atın yanından, önünü kesmeden) yere
     sıçrar (js/juice.js hop), sonra yürüyerek devam eder */
  alight() {
    if (!this.mounted) return;
    const P = G.player, a = Math.atan2(P.y - this.y, P.x - this.x), ha = this.hAng === undefined ? this.ang : this.hAng;
    const hp = G.horseFree(this.x, this.y, ha) ? [this.x, this.y] : G.horseDrop(this.x, this.y, ha);
    const h = G.mountDrop(this, hp);
    h.ang = ha; h.state = 'idle'; h.t = rnd(20, 40);
    G.addEnt(h);
    const side = ha + (Math.cos(a - ha - Math.PI / 2) >= 0 ? Math.PI / 2 : -Math.PI / 2), land = G.fallSpot(hp[0], hp[1], side, 11);
    this.mounted = null; this.hAng = undefined; this.wspd = 0; this.stuck = 0;
    this.x = land[0]; this.y = land[1];
    Juice.hop(this, false, { hx: hp[0], hy: hp[1] });
  }
  /* Kementte, bağlı ya da yaralı yerde: savaşamaz, kaçamaz, tanıklık edemez */
  get bound() { return this.state === 'lassoed' || this.state === 'tied' || this.state === 'downed'; }
  hurt(dmg, by, how) {
    if (this.dead) return;
    if (this.tale === 'silas' || this.tale === 'edith') return;
    if (by === 'player' && this.state === 'surrender') G.shotSurrendered(this);   // teslim olanı vurmak onurdan götürür (js/npcmorale.js)
    this.hp -= dmg;
    if (how !== 'drown') this.hitAt = G.t;   // vuruldu: fark etmemişse atışın geldiği yöne alarm (js/npcsense.js)
    if (how !== 'drown' && how !== 'fire') G.parts.burst('blood', this.x, this.y, 3 + Math.min(dmg, 200) / 12, 35, 0.6, 1.4);
    const src = this.hurtBy; this.hurtBy = null;   // vuran ya da ısıran (oyuncu değilse, js/npcfeud.js)
    if (by === 'player' && this.feud) this.feud.player = true;
    if (by !== 'player' && this.hp > 0 && src) G.feudHurt(this, src);   // başka bir NPC ya da yırtıcı: kaçar ya da karşılık verir
    if (by === 'player' && this.guard) G.guardHit(this);   // kendi korumanı vurdun (js/guards.js)
    else if (by === 'player') {
      // yumruk kavgası: kasabalıya yumruk hemen suç sayılmaz, karakterine göre karşılık verir (brawl.js)
      const fair = (how === 'fist' && G.brawlHit(this)) || (this.fistOK && how === 'melee' && this.state === 'fightFist');
      if (this.role === 'hunter') G.hunterFight();   // ödül avcısını vurmak suç değildir
      if (this.gc !== undefined && !this.hostile && !this.gduel) G.gangTurn(this);   // dost çeteye el kaldırdın
      else if (!this.hostile && this.role !== 'bandit' && !fair && !G.outlawed(this)) {
        // yumrukla ya da dipçikle bayıltmak da saldırıdır: bayılan ölmez (cinayet yazılmaz), vuruş da suçsuz kalmasın
        if ((this.hp > 0 || how === 'fist' || how === 'melee') && !this.assaulted) { this.assaulted = true; G.crime(this.isLaw ? 'assaultLaw' : 'assault', this.x, this.y, this); }
      }
      if (this.isLaw) this.hostile = true;
      if (this.role === 'bandit' || this.role === 'target') this.hostile = true;
      if (!this.hostile && this.hp > 0 && !this.bound && !fair && !(this.nc && this.nc.r === 'crim') && !(how === 'fire' && this.state === 'flee')) { this.state = this.witness ? 'report' : 'flee'; this.t = 10; this.say(sayPick(LINES.flee)); }
    }
    if (this.mounted && (dmg > 25 || this.hp <= 0)) {
      const ha = this.hAng === undefined ? this.ang : this.hAng, hp = G.horseFree(this.x, this.y, ha) ? [this.x, this.y] : G.horseDrop(this.x, this.y, ha);
      const h = G.mountDrop(this, hp);
      h.state = 'flee'; h.t = 6; h.ang = Math.random() * TAU;
      G.addEnt(h);
      this.mounted = null;
      // vurulan binici eyerden düşer: vuruşun geldiği yönün tersine savrulur (bir anda yerde belirmez)
      const src = by === 'player' ? G.player : by && by.x !== undefined ? by : null;
      const a = src ? Math.atan2(hp[1] - src.y, hp[0] - src.x) : Math.random() * TAU, land = G.fallSpot(hp[0], hp[1], a, 14);
      Juice.fall(this, { x0: hp[0], y0: hp[1], x1: land[0], y1: land[1], dur: 0.45, peak: 5, then: (n) => { if (!n.dead && !n.bound) Juice.rise(n, 0.8); } });
    }
    // yumrukla bayılır; ödül hedefi ağır yaralanınca çoğunlukla ölmez, yere yığılır (canlı yakalanabilsin)
    if (this.hp <= 0 && by === 'player') {
      const ko = how === 'melee' || how === 'fist';
      if (this.state === 'downed' || this.state === 'tied') {
        if (ko) { this.hp = 1; if (this.state === 'downed') this.downT = Math.max(this.downT, 20); return; }
      } else if (ko || (this.role === 'target' && dmg < 90 && chance(0.65)) || (this.quest === 'rival' && dmg < 130 && chance(0.75))) {
        this.hp = 1;
        if (!this.bound && !this.asleep && this.state !== 'sleep' && this.state !== 'sit') Juice.unconscious(this, G.player);
        this.down(ko ? rnd(30, 45) : rnd(70, 100), ko);
        return;
      }
    }
    if (this.hp <= 0) {
      if (G.player.rope === this) G.player.rope = null;
      const ps = this.state;
      this.hp = 0; this.dead = true; this.state = 'dead'; this.deadT = 0; this._how = how; this.held = false;
      if (UI.subBy === this) UI.subCut();   // sözü yarım kalır
      G.recordDeath(this, by === 'player');
      Juice.die(this, how, ps, by === 'player' ? G.player : src);   // sendeleyip dizlerine çöker, yığılır (js/juice.js)
      G.dropNpcWeapon(this);
      G.feudDied(this, by === 'player');   // soyguncu öldü: kurtarılan teşekkür eder (js/npcfeud.js)
      if (by === 'player') G.onNpcKill(this, how);
      else if (this.event && this.event.onDeath) this.event.onDeath(this);
    }
  }
  down(t, ko) {
    if (G.player.rope === this) G.player.rope = null;
    this.state = 'downed'; this.downT = t; this.aggro = false; this.wrig = 0;
    this.say(ko ? pick([Tr('Ugh...'), Tr('Yıldızları görüyorum...')]) : pick([Tr('Ahh... vuruldum...'), Tr('Yeter... Teslim oluyorum...'), Tr('Bacağım... Ateş etme!')]), 2);
    if (this.bountyId) G.bountyTargetDown(this);
  }
  /* Kementten, iplerden ya da baygınlıktan kurtulunca */
  recover() {
    this.wrig = 0; if (this.lawMem) G.lawFreed(this);   // bağladığın kanun adamı kurtuldu (js/lawword.js)
    // yerde yatıyordu (kement, ip, baygınlık): doğrulup kalkar (js/juice.js rise)
    if (!this.dead && (this.state === 'lassoed' || this.state === 'tied' || this.state === 'downed')) {
      Juice.rise(this);
      this.rise.fromDown = this.state === 'downed';
      this.collapse = null;
    }
    if (this.role === 'bandit' || this.role === 'target' || this.isLaw && this.hostile) { this.state = 'idle'; this.hostile = true; this.aggro = true; }
    else if (this.brawl && this.brawl.fought && !this.brawl.crime && this.state === 'downed') { this.brawl.yielded = true; this.state = 'glare'; this.t = 5; this.say(sayPick([Tr('Başım... Neyle vurdun sen?'), Tr('Tamam, kazandın.')]), 2); }
    else { this.state = 'flee'; this.t = 10; this.say(sayPick(LINES.flee), 2); }
  }
  boundUpdate(dt) {
    this.mv = 0;
    if (this.state === 'lassoed') {
      this.wrig = (this.wrig || 0) + dt;
      if (G.player.rope !== this) { this.recover(); return; }
      this.lasT -= dt;
      if (this.lasT <= 0) { G.player.rope = null; UI.feed(Tr`${this.name} kementten kurtuldu!`, 'warn'); this.recover(); }
    } else if (this.state === 'tied') {
      this.tieT -= dt;
      this.wrig = this.tieT < 15 ? (this.wrig || 0) + dt : 0;
      if (this.tieT <= 0) {
        if (dist(this.x, this.y, G.player.x, G.player.y) < 400) UI.feed(Tr`${this.name} iplerini çözüp kurtuldu!`, 'warn');
        this.say(sayPick([Tr('Bu ipler beni tutamaz!'), Tr('Sonunda!')]), 2);
        this.recover();
      }
    } else if (this.state === 'downed') {
      this.downT -= dt;
      if (this.downT <= 0) { this.hp = Math.max(this.hp, this.maxHp * 0.3); this.recover(); }
    }
  }
  say(text, dur = 3) {
    if (this.dead) return;   // ölü konuşmaz
    if (G.floorHid(this)) return;   // oyuncu otelin üst katında, bu kişi altta
    const d = dist(this.x, this.y, G.player.x, G.player.y);
    if (d < 180) { UI.subtitle(this.name, text, dur); UI.subBy = this; Bubbles.add(this, '', dur, true); }
  }
  /* yaptığın iyiliği görüp teşekkür edebilecek durumda mı: sağ, ayakta, bağlı değil, sana düşman olmamış, kaçmıyor */
  get grateful() { return !this.dead && !this.remove && !this.bound && !this.hostile && this.state !== 'downed' && this.state !== 'flee'; }
  canSee(tx, ty, range) {
    const d = dist(this.x, this.y, tx, ty);
    if (d > range) return false;
    return G.los(this.x, this.y, tx, ty);
  }
  /* Su: bağlı ya da baygın kişi boğulur; suda ölen ya da suya bırakılan ceset dibe batar */
  waterTick(dt) {
    const t = G.world.tileAtPx(this.x, this.y);
    this.inWater = t === T.WATER || t === T.DEEP;
    if (!this.inWater) { this.drownT = 0; this.sinkT = 0; return; }
    if (this.dead) {
      if (G.isBountyTarget(this)) return;   // ödül hedefi batmaz: yüzer, şerife götürülebilir
      this.sinkT = (this.sinkT || 0) + dt;
      if (this.sinkT > 1.2 && !this.remove) {
        this.remove = true; this.sunk = true;
        G.parts.burst('splash', this.x, this.y, 8, 22, 0.7, 3);
        if (dist2(this.x, this.y, G.player.x, G.player.y) < 300 * 300) UI.feed(Tr`${this.name} suyun dibini boyladı.`);
      }
      return;
    }
    this.drownT = (this.drownT || 0) + dt;
    if (Math.random() < dt * 4) G.parts.add('splash', this.x + rnd(-3, 3), this.y + rnd(-3, 3), 0, 0, 0.4, 2);
    if (this.drownT > 1 && !this.gurgled) { this.gurgled = true; this.say(sayPick([Tr('Blub... Çıkar beni!'), Tr('Boğuluyorum!'), Tr('Hhh... blub...')]), 2); }
    if (this.drownT > 7) this.hurt(9999, 'player', 'drown');
  }
  update(dt) {
    if (this.held && this.state !== 'report') this.held = false;   // silahla durdurulan tanıktı: vuruldu, bağlandı ya da kaçtı
    if (this.low) LowPose.tick(this, dt);
    Juice.seatTrack(this);   // oturdu, uzandı, kalkıyor: kısa geçiş (js/juice.js)
    if (this.fall) { Juice.fallTick(this, dt); return; }   // eyerden ya da koltuktan düşüyor (js/juice.js)
    if (this.rise) { if (this.dead || this.bound) this.rise = null; else { Juice.riseTick(this, dt); return; } }   // yerden kalkıyor
    if (this.hop) { if (this.dead || this.bound) this.hop = null; else { Juice.hopTick(this, dt); return; } }   // ata biniyor ya da iniyor
    if (this.dead) { this.deadT = (this.deadT || 0) + dt; this.waterTick(dt); return; }
    if (this.bound) { this.boundUpdate(dt); if (!this.dead) this.waterTick(dt); return; }
    if (this.fire && G.blzNpc(this, dt)) return;   // üstü yanıyor (js/blaze.js)
    if (this.hide) { if (this.job) G.jobUpdate(this, dt); else if (this.nc) G.ncNpc(this, dt, 999); return; }   // dükkânın içinde (sandık taşıyor), soyduğu evde (js/npccrime.js)
    if (this.jail) { G.animTick(this, dt); if (!Reflex.held(this, dt)) G.jailNpc(this, dt, dist(this.x, this.y, G.player.x, G.player.y)); return; }   // hücrede (js/jail.js)
    if (G.floorHid(this)) { this.mv = 0; return; }   // oyuncu otelin üst katındayken alt kattakiler bekler
    if (this.mounted) {
      // binaya kaçan oyuncunun peşindeki atlı, kasabaya girince ya da yaklaşınca atından iner, sokaklardan yürüyerek
      // kapıya gelir (atlı yol bulamaz, duvara takılırdı); at olduğu yerde kalır. Bir şekilde içeride kalmış atlı da iner.
      const P = G.player, W = G.world, chase = G.insideB && (this.hostile || this.role === 'hunter') && dist2(this.x, this.y, P.x, P.y) < 500 * 500;
      this.blockT = chase && (this.mv || 0) < 0.3 ? (this.blockT || 0) + dt : 0;   // atlı bir engele dayanıp kaldı
      if (W.indoorPx(this.x, this.y) || (chase && (dist2(this.x, this.y, P.x, P.y) < 200 * 200 || W.townAt(this.x, this.y, 10) || this.blockT > 0.8))) this.alight();
    }
    G.animTick(this, dt);
    if (Reflex.held(this, dt)) return;   // irkildi, vuruldu, itildi: bir an olduğu yerde (js/reflex.js)
    if (this.getUp > 0 && !this.low && (this.getUp -= dt) > 0 && (this.state !== 'flee' || this.rollUp > G.t) && !this.hostile) { this.mv = 0; return; }   // diz üstünden doğruluyor
    if (G.railDodge(this, dt)) return;   // yaklaşan tren: raydan çekil ya da geçmeden bekle
    if (this.guard && G.guardNpc(this, dt)) return;   // koruman (js/guards.js)
    this.t -= dt; this.cool -= dt;
    const P = G.player;
    const pd = dist(this.x, this.y, P.x, P.y);
    if (this.feud && G.feudNpc(this, dt, pd)) return;   // soygun, kurban, savunma (js/npcfeud.js)
    if (this.post && G.postNpc(this, dt, pd)) return;   // asker, gardiyan, mahkûm (js/compound.js)
    if (this.nc && G.ncNpc(this, dt, pd)) return;   // suç işleyen, gören, kovalayan (js/npccrime.js)
    if (this.gc !== undefined && G.gangNpc(this, dt, pd)) return;   // çetenin kampında yaşayan (js/gang.js)
    if (this.wl && G.wlNpc(this, dt, pd)) return;   // kendi kararıyla bir işin peşinde (js/npcdaily.js)
    if (this.evAI && G.eventAI(this, dt, pd)) return;   // yol olaylarının kişileri: kaçıranların atlıları (js/roadevents.js)
    // aranırken kanun adamı seni ancak görür ya da duyarsa düşman olur: ışık, bakış yönü, duruş ve örtü (js/npcsense.js)
    if (this.isLaw && !this.hostile) { if (G.law.level > 0 && G.suspect()) G.senseTick(this, dt); else if (this.awState || this.lkp) G.senseReset(this); }
    if (this.isLaw && this.hostile && (G.law.level === 0 || !G.suspect()) && !this.personal) { if (G.law.level > 0 && pd < 300) this.say(sayPick([Tr('Nereye kayboldu bu maskeli?'), Tr('Onu gördün mü? Maskeli biri!'), Tr('İzini kaybettik!')]), 2); this.hostile = false; this.state = 'idle'; G.senseReset(this); }
    if (this.isLaw && !this.hostile && this.awState === 'suspect') { G.suspectStep(this, dt); return; }
    if (this.state === 'surrender') { G.surrenderStep(this, dt, pd); return; }   // ellerini kaldırmış (js/npcmorale.js)
    if (this.state === 'report') { this.reportUpdate(dt, pd); return; }
    if (this.role === 'hunter') { G.hunterUpdate(this, dt, pd); return; }
    if (this.hostile && P.hp > 0) {
      // uzaktaki haydut boşta gezer; arkadaşından haber bekliyor ya da şüphelenmişse algısı sürer
      if (this.role === 'bandit' && pd > 520 && !this.aggro && !this.awPend && this.awState !== 'suspect') { if (!G.campLife(this, dt)) this.idleUpdate(dt, pd); return; }
      if (this.role === 'bandit' || this.role === 'target') {
        // fark etme (js/npcsense.js): görünce, duyunca ya da vurulunca; uzaktan ya da duvarın ardından yerini bilmez
        if (!this.aggro) {
          if (this.hitAt !== undefined && G.t - this.hitAt < 0.6) G.senseAlert(this, G.senseGuess(this, P.x, P.y), 'hurt');
          else G.senseTick(this, dt);
        }
        // sakin: kampında gece ateş başı, uyku ve nöbet (js/npccamp.js); gündüz çevrede dolaşır
        if (!this.aggro) { if (this.awState === 'suspect') G.suspectStep(this, dt); else if (!G.campLife(this, dt)) this.idleUpdate(dt, pd); return; }
      }
      if (this.isLaw && G.canArrest()) { this.arrest(dt, pd); return; }
      this.fight(dt, pd);
      return;
    }
    if (this.state === 'flee') {
      // tehditten kaçar: oyuncu ya da (js/npcfeud.js) haydut, yırtıcı
      const th = this.threat && !this.threat.dead && !this.threat.remove ? this.threat : P;
      G.fleeStep(this, th.x, th.y, dt, this.mounted ? 140 : 80);   // atlı da kasabada yol bularak kaçar (binaya dalmaz)
      if (this.t <= 0) { this.state = 'idle'; this.t = 2; this.fleePt = null; this.nav = null; this.threat = null; if (this.res) this.goal = null; }
      return;
    }
    if (this.state === 'cower' || this.state === 'hurt' || this.state === 'sit' || this.state === 'static' || this.state === 'sleep') {
      this.mv = 0;
      if (this.state === 'cower') Reflex.hands(this, dt);
      if (this.state === 'cower' && this.cowerT !== undefined && (this.cowerT -= dt) <= 0) { this.cowerT = undefined; this.state = 'idle'; this.t = 2; }
      if (this.state === 'static' && pd < 60 && !(this.event && this.event.face !== undefined && !this.event.done)) this.ang = turnTo(this.ang, Math.atan2(P.y - this.y, P.x - this.x), dt * 3);
      if (this.state === 'sit' && !this.hostile) G.sitTick(this, dt);
      return;
    }
    if (this.state === 'robbed') { this.mv = 0; if (this.t <= 0) { this.state = this.witness ? 'report' : 'flee'; this.t = 8; } return; }
    if (this.state === 'fightFist') { this.fistFight(dt, pd); return; }
    if (this.state === 'glare') { G.glareTick(this, dt, pd); return; }
    if (this.race) { G.raceStep(this, dt); return; }             // panayır yarışçısı (js/streetfair.js)
    if (this.role !== 'law' && G.perceive(this, dt)) return;   // atlıdan kaç, silaha el kaldır, bak
    if (this.mourning) { G.mourningStep(this, dt); return; }
    if (this.cer) { G.cerStep(this, dt); return; }               // törende duran (js/ceremony.js)
    if (this.job) { G.jobUpdate(this, dt); return; }             // araba sürücüsü, yolcu
    if (this.res) { G.drive(this, dt); return; }   // kasaba sakini: günlük programını izler
    this.idleUpdate(dt, pd);
  }
  idleUpdate(dt, pd) {
    const P = G.player;
    if (this.cityRide) { G.cityRideStep(this, dt); return; }   // şehirde atlı vatandaş: sokak ağında şeridini izler
    if (this.path) {
      const pt = this.path[this.pi];
      if (!pt) { this.remove = true; return; }
      const a = Math.atan2(pt[1] - this.y, pt[0] - this.x);
      this.ang = turnTo(this.ang, a, dt * 3);
      this.walk(dt, this.mounted ? 70 : 30);
      if (dist(this.x, this.y, pt[0], pt[1]) < 10) { this.pi += this.pdir; if (this.pi < 0 || this.pi >= this.path.length) this.remove = true; }
      if (this.stuck > 2 && !G.onScreenResident(this) && !G.onScreenResident({x:pt[0],y:pt[1]})) {
        this.x = pt[0]; this.y = pt[1]; this.stuck = 0;
      }
      return;
    }
    if (this.state === 'walk') {
      // yol bularak yürür: binaların etrafından dolaşır, kalabalıkta yol verir
      const tg = this.target; if (!tg) { this.state = 'idle'; this.t = 2; return; }
      const r = this.mounted ? (this.walk(dt, 28), dist(this.x, this.y, tg.x, tg.y) < 10 ? 'arrived' : 'moving') : G.navStep(this, tg.x, tg.y, dt, this.isLaw ? 30 : 28);
      if (this.mounted) this.ang = turnTo(this.ang, Math.atan2(tg.y - this.y, tg.x - this.x), dt * 4);
      if (this.goHome) {
        if (r === 'arrived' || (this.t <= 0 && dist(this.x, this.y, G.player.x, G.player.y) > 260)) { this.remove = true; return; }
        if (r === 'fail' && !G.onScreen(this.x, this.y, 40)) { this.remove = true; return; }
        if (this.t <= 0) this.t = 10;
        return;
      }
      if (r !== 'moving' || this.t <= 0) { this.state = 'idle'; this.t = rnd(2, 8); this.stuck = 0; this.nav = null; }
    } else {
      this.mv = 0; this.spd = 0;
      if (pd < 40 && !this.hostile) this.ang = turnTo(this.ang, Math.atan2(P.y - this.y, P.x - this.x), dt * 3);
      else if (!this.hostile && !this.mounted) G.standTick(this, dt, 0.25);   // beklerken: sigara, kol kavuşturma, saat...
      if (this.t <= 0 && this.home) {
        // yalnızca ulaşılabilir bir yer seç (kasabada A* ızgarası, dışarıda görüş hattı)
        const h = this.home, s = (this.isLaw && G.lawPatrol(this)) || G.reachSpot(h.x, h.y, h.r, this);
        if (s) { this.target = s; this.state = 'walk'; this.t = 25; this.nav = null; } else this.t = rnd(1, 3);
      }
    }
  }
  /* Tanık: en yakın kanun adamına ya da şerif ofisine koşar */
  reportUpdate(dt, pd) {
    const P = G.player, r = this.witness;
    if (!r || r.done) { this.witness = null; this.held = false; this.state = 'flee'; this.t = 6; return; }
    this.braveT = Math.max(0, (this.braveT || 0) - dt);
    const toMe = Math.atan2(this.y - P.y, this.x - P.x);
    const aimed = P.isArmed && (P.aiming || P.rsAim) && pd < 150 && this.braveT <= 0 && Math.abs(angDiff(P.aimAng !== undefined ? P.aimAng : P.ang, toMe)) < 0.4 && G.los(P.x, P.y, this.x, this.y);
    if (aimed) {
      if (!this.held) { this.held = true; this.say(sayPick(LINES.witnessHold), 2); }
      this.mv = 0; this.ang = turnTo(this.ang, toMe + Math.PI, dt * 5);
      return;
    }
    this.held = false;
    this.tgtT = (this.tgtT || 0) - dt;
    if (this.tgtT <= 0) { this.tgtT = 1.5; this.rTarget = G.reportTarget(this); }
    const tg = this.rTarget && !this.rTarget.dead ? this.rTarget : null;
    if (tg && !this.mounted && pd > 50 && G.world.townAt(this.x, this.y, 10)) {
      const gx = tg.door ? tg.door.x : tg.x, gy = tg.door ? tg.door.y + 3 : tg.y;
      G.navStep(this, gx, gy, dt, 62 * (this.fear || 1), { ignore: tg.door ? null : tg, near: tg.door ? 8 : 14 });
      this.chatT = (this.chatT || 0) - dt;
      if (this.chatT <= 0) { this.chatT = rnd(4, 7); this.say(sayPick(LINES.witness), 2); }
      if (dist(this.x, this.y, tg.x, tg.y) < (tg.door ? 14 : 22)) G.deliverReport(r, this, tg);
      return;
    }
    let a = tg ? Math.atan2(tg.y - this.y, tg.x - this.x) : toMe;
    if (pd < 50 && tg && Math.abs(angDiff(a, toMe)) > 1.6) a = toMe + (angDiff(toMe, a) > 0 ? 0.9 : -0.9);
    // engele takılırsa bir süre yan yoldan dolaş
    if (this.stuck > 0.6 && !(this.detourT > 0)) { this.detour = (chance(0.5) ? 1 : -1) * rnd(1.1, 1.8); this.detourT = rnd(0.6, 1.1); this.stuck = 0; }
    if (this.detourT > 0) { this.detourT -= dt; a += this.detour; }
    this.ang = turnTo(this.ang, a, dt * 5);
    this.walk(dt, (this.mounted ? 130 : 62) * (this.fear || 1));
    this.chatT = (this.chatT || 0) - dt;
    if (this.chatT <= 0) { this.chatT = rnd(4, 7); this.say(sayPick(LINES.witness), 2); }
    if (tg && dist(this.x, this.y, tg.x, tg.y) < (tg.door ? 14 : 22)) G.deliverReport(r, this, tg);
  }
  /* Yürü ya da (atlıysa) sür. dir verilirse o yöne gider, yüz yine this.ang'a bakar (yana kayarak ateş).
     Atlının atı yan yan gitmez: at, hedef yöne sınırlı hızla döner ve hep burnunun baktığı yöne ilerler. */
  walk(dt, sp, dir) {
    const ox = this.x, oy = this.y;
    // hız bir anda değişmez: durduktan sonra yeniden yürüyen sıfırdan kalkar; atlılar daha ağır hızlanır
    const now = G.t;
    if (this.wT === undefined || now - this.wT > 0.25) this.wspd = 0;
    this.wT = now;
    const wr = sp < this.wspd ? (this.mounted ? 2.6 : 7) : (this.mounted ? 1.4 : 4.5);
    this.wspd += (sp - this.wspd) * (1 - Math.exp(-dt * wr));
    let a = dir === undefined ? this.ang : dir, s = this.wspd * this.slow();
    if (this.mounted && this.backT > 0) {   // önü kapalı: at birkaç adım geri geri gider (js/bodies.js bodyGhost)
      this.backT -= dt; this.wspd = 0; this.stuck = 0;
      const h = this.hAng === undefined ? this.ang : this.hAng;
      if (!this.move(-Math.cos(h) * 20 * dt, -Math.sin(h) * 20 * dt)) this.backT = 0;
      this.mv = 0.35; this.phase -= dt * 4;
      return;
    }
    if (this.mounted) {
      const h0 = this.hAng === undefined ? this.ang : this.hAng, rt = dt * (s > 100 ? 2.2 : 3);
      let h1 = turnTo(h0, a, rt);
      // kapının önünde dönerken atın başı içeri uzanmaz: kısa yoldan dönüş başı bir binaya sokacaksa (duvar dibinde geri
      // dönüş) öbür yandan döner, o da olmazsa durur
      if (this.noseIn(h1) && !this.noseIn(h0)) { const h2 = h0 - Math.sign(angDiff(h0, a)) * rt; h1 = this.noseIn(h2) ? h0 : h2; }
      this.hAng = h1;
      s *= Math.max(0.3, Math.cos(angDiff(this.hAng, a)));
      a = this.hAng;
    }
    this.move(Math.cos(a) * s * dt, Math.sin(a) * s * dt);
    const moved = dist(ox, oy, this.x, this.y);
    if (moved < s * dt * 0.3) {
      this.stuck = (this.stuck || 0) + dt; this.ang += rnd(-1.5, 1.5) * dt * 4;
      if (this.mounted) { const h = this.hAng + rnd(-1.5, 1.5) * dt * 4; if (!this.noseIn(h)) this.hAng = h; }
    } else this.stuck = 0;
    this.mv = moved / Math.max(0.001, dt) / 50;
    this.phase += dt * sp * 0.2;
  }
  /* Tutuklama: silah doğrultup yaklaşır, ateş etmez */
  arrest(dt, pd) {
    const P = G.player;
    // gözler (js/npcsense.js): görmüyorsa son bilinen yere gider, gözetler, arar; şerif masasındaysa yerinden kalkmaz
    G.npcEyes(this, dt, P);
    if (this.cool < 0.15) this.cool = rnd(0.2, 1.3);   // tutuklama bozulunca etrafındakiler aynı karede ateş etmez, herkes kendi tepkisini verir
    if (!this.sees && !(this.work !== undefined && G.insideB && G.insideB.id === this.work)) { G.npcSeek(this, dt, this.mounted ? 110 : 60); return; }
    const a = Math.atan2(P.y - this.y, P.x - this.x);
    // ofisine giren oyuncuyu masasındaki şerif yerinden kalkmadan silah zoruyla tutar
    const post = this.work !== undefined && G.insideB && G.insideB.id === this.work && this.home && dist2(this.x, this.y, this.home.x, this.home.y) < 12 * 12;
    if (pd > 45 && !post) {
      // yol bularak yaklaşır: kasabada sokaklardan, dışarıda kayaların ve uçurumların etrafından. Yüzü yürüdüğü yöne
      // (silahı da), başı sana döner; açık arazide rota zaten sana doğru düz bir çizgidir
      // yol bulamazsa duvara dayanmaz: plan B (G.navGo: kasabada attan iner, engelin kenarından dolanır ya da bekler)
      G.navGo(this, P.x, P.y, dt, this.mounted ? 110 : pd > 80 ? 66 : 46, { ignore: P, near: 28, enter: !this.mounted });
      this.lookAt = a;
    } else { this.mv = 0; this.ang = turnTo(this.ang, a, dt * 6); this.lookAt = null; }
    this.arrT = (this.arrT || 0) - dt;
    if (this.arrT <= 0 && pd < 220) { this.arrT = rnd(4, 7); this.say(sayPick(LINES.arrest), 2.5); }
  }
  /* Silahlı NPC'nin mermisi sınırlıdır: şarjör silahın kapasitesi kadardır, yedek şarjörleri biter. */
  ammoInit() {
    const W = WEAPONS[this.weapon] || WEAPONS.cattleman;
    this.mag = W.clip || 6;
    this.spare = this.isLaw ? 8 : this.role === 'hunter' || this.role === 'target' ? 5 : rndi(2, 4);
  }
  npcReload(W) {
    this.reloadT = this.reloadDur = (W.reload || 2) * rnd(1.15, 1.6);
    Audio_.play('reload_' + (this.weapon === 'shotgun' ? 'shotgun' : W.kind === 'long' ? 'repeater' : 'pistol'), { x: this.x, y: this.y, vol: 0.9 });
    if (chance(0.6)) this.say(sayPick([Tr('Şarjör!'), Tr('Doldurmam lazım!'), Tr('Örtün beni!'), Tr('Mermi!')]), 1.6);
  }
  fight(dt, pd) {
    // onu vuran korumayı (js/guards.js), kanun adamını ya da direnen yolcuyu (js/npcfeud.js) bir süre hedef alır
    if (this.foe && (this.foe.dead || this.foe.remove || this.foe.bound || (this.foeT -= dt) <= 0)) this.foe = null;
    const P = this.foe || G.player, W = WEAPONS[this.weapon] || WEAPONS.cattleman;
    if (this.foe) pd = dist(this.x, this.y, P.x, P.y);
    if (this.mag === undefined) this.ammoInit();
    // gözler (js/npcsense.js): oyuncuyu gördüğü sürece izler (görüş hattı yeter); kaybedince yeniden görmek için o yöne
    // bakması gerekir, gece daha kısa mesafeden görür. Bina içindeki oyuncuyu duvarın ardından görüp nişan almaz.
    // Koruma hedefinde (foe) görüş hattı yeter.
    let T;
    if (this.foe) {
      if ((this.seeT = (this.seeT || 0) - dt) <= 0) { this.seeT = 0.2; this.sees = pd < 900 && G.los(this.x, this.y, P.x, P.y); if (this.sees || !this.lkp) this.lkp = { x: P.x, y: P.y }; }
      this.lostT = this.sees ? 0 : (this.lostT || 0) + dt;
      T = this.sees ? P : this.lkp || (this.lkp = { x: P.x, y: P.y });
    } else T = G.npcEyes(this, dt, P);
    // moral (js/npcmorale.js): düşükse geri çekilir; kırılınca haydut kaçar ya da teslim olur, kanun adamı destek çağırır
    if (!this.foe && G.moraleStep(this, dt, P)) return;
    const tx = T.x, ty = T.y, td = dist(this.x, this.y, tx, ty);
    const a = Math.atan2(ty - this.y, tx - this.x);
    // şarjör değiştirme: boşalınca (ya da hedefi göremezken yarıdan azsa) doldurur; yedeği bitince kaçar
    const clip = W.clip || 6;
    if (this.reloadT > 0) { if ((this.reloadT -= dt) <= 0) { this.mag = clip; this.spare--; } }
    else if (this.spare > 0 && (this.mag <= 0 || (!this.sees && this.mag < clip / 2))) this.npcReload(W);
    else if (this.mag <= 0 && this.spare <= 0) {
      if (!this.dry) { this.dry = true; this.say(sayPick([Tr('Mermim bitti!'), Tr('Lanet olsun, mermi yok!'), Tr('Boş! Geri çekilin!')]), 2); }
      this.ang = turnTo(this.ang, Math.atan2(this.y - P.y, this.x - P.x), dt * 4);
      G.fleeStep(this, P.x, P.y, dt, this.mounted ? 140 : 80);
      return;
    }
    const reloading = this.reloadT > 0;
    // siper (js/npccombat.js): yaya NPC görürken (ya da siperdeyken yerini bilirken) bir engelin ardına geçer, yana çıkıp
    // ateş eder. Koruma hedefinde ve atlıyken yok
    if (!this.mounted && !this.foe && (this.molA || this.molo !== 0) && G.npcMolotov(this, dt, P, pd)) return;   // js/firetools.js
    if (!this.mounted && !this.foe && (this.sees || this.cov) && G.coverStep(this, dt, T, P, W)) return;
    if (!this.sees) {
      // görmüyor: son bilinen yere yol bularak gider (kapının önü, kayanın ya da uçurumun ardı); yüzü yürüdüğü yöne,
      // başı o yere döner. Varınca birkaç saniye gözetler, sonra çevresini arar, bulamazsa vazgeçer (js/npcsense.js).
      // Koruma hedefini aramaz: son gördüğü yerde bekler
      if (this.foe) {
        if (td > 36) { G.navGo(this, tx, ty, dt, this.mounted ? 90 : 46, { near: 30, enter: !this.mounted }); this.lookAt = a; }
        else { this.mv = 0; this.ang = turnTo(this.ang, a, dt * 4); this.lookAt = null; }
        return;
      }
      G.npcSeek(this, dt, this.mounted ? 90 : 46);
      return;
    }
    this.ang = turnTo(this.ang, a, dt * 6);
    this.nav = null; this.lookAt = null;
    const pref = this.weapon === 'shotgun' ? 60 : this.mounted ? 110 : 120;
    let mx = 0, my = 0;
    if (reloading) { mx = -Math.cos(a); my = -Math.sin(a); }   // doldururken geri çekilir
    else if (pd > pref + 50) { mx = Math.cos(a); my = Math.sin(a); }
    else if (pd < pref - 40) { mx = -Math.cos(a); my = -Math.sin(a); }
    this.strafeT -= dt;
    // atlı, oyuncunun çevresinde geniş daireler çizer; yön değiştirmesi seyrek olur
    if (this.strafeT <= 0) { this.strafe = chance(0.5) ? 1 : -1; this.strafeT = this.mounted ? rnd(4, 7) : rnd(1, 2.5); }
    const tw = this.mounted ? 1.1 : 0.7;
    mx += -Math.sin(a) * tw * this.strafe; my += Math.cos(a) * tw * this.strafe;
    // yüksek zemine kayar (js/highground.js): yanlarken yokuş yukarı
    const up = !reloading && !this.mounted ? G.uphill(this.x, this.y) : null;
    if (up) { mx += up[0] * 0.55; my += up[1] * 0.55; }
    // iki yana da çıkamıyorsa (köşeye, duvarla engelin arasına sıkışmış) duvara yürüyüp durmaz: biraz yerinde durup ateş eder
    const hold = (this.holdT = (this.holdT || 0) - dt) > 0;
    if (!hold) {
      this.walk(dt, (this.mounted ? 120 : 48) * (reloading ? 0.8 : 1), Math.atan2(my, mx));
      if (this.stuck > 0.25) {
        this.strafe *= -1; this.stuck = 0;
        if (G.t - (this.flipT || -9) < 1.2) this.holdT = rnd(1.2, 2.4);
        this.flipT = G.t;
      }
    } else this.mv = 0;
    this.ang = turnTo(this.ang, a, dt * 8);
    if (!this.mounted && !hold) { this.mv = 1; this.phase += dt * 10; }
    this.npcFire(P, W, true);
  }
  /* Atış (yanlayarak çatışma ve siper ortak): yüzü hedefe dönmüş, şarjörde mermi varken. Sapma açısı G.npcSpread
     (js/npccombat.js): rol, mesafe, yürüme, nişan oturtma, hedefin hareketi, ışık, baskı */
  npcFire(P, W, moving) {
    const pd = dist(this.x, this.y, P.x, P.y), hr = G.hgRange(this, P);   // yüksek zemin: menzil (js/highground.js)
    if (this.reloadT > 0 || this.mag <= 0 || this.cool > 0 || pd >= W.range * 0.85 * hr) return false;
    // Dönüş tamamlanmadan ateş etme. Yön hatası ve rastgele sapma üst üste binmesin.
    const facing = Math.atan2(P.y - this.y, P.x - this.x);
    if (Math.abs(angDiff(this.ang, facing)) > (moving ? .15 : .085)) return false;
    // tetiği çekmeden önce bir kez daha bakar: hedef az önce duvarın ardına geçtiyse ateş etmez
    if (!G.los(this.x, this.y, P.x, P.y)) { this.sees = false; this.seeT = 0.2; this.cool = 0.3; return false; }
    this.cool = W.rate * rnd(3.75, 4.75) + (this.isLaw ? 0 : 0.3);
    this.mag--; this.shotAt = G.t;
    const acc = Math.max(0.01, G.npcSpread(this, P, pd, moving) + G.hgSpread(this, P)), n = W.pellets ? 4 : 1;
    const dmg = this.weapon === 'shotgun' ? 7 : this.weapon === 'repeater' ? 13 : this.weapon === 'rifle' ? 22 : 11;
    for (let i = 0; i < n; i++) G.fireRay(this.x + Math.cos(this.ang) * 7, this.y + Math.sin(this.ang) * 7, facing + acc * (Math.random() - Math.random()), W.range * hr, dmg * (G.difficulty === 'hard' ? 1.25 : 1), this, { npc: true, gd: pd + rnd(4, 50) });
    G.parts.add('flash', this.x + Math.cos(this.ang) * 8, this.y + Math.sin(this.ang) * 8, 0, 0, 0.06, 3.5);
    Juice.muzzle(this.x + Math.cos(this.ang) * 8, this.y + Math.sin(this.ang) * 8);
    if (pd < 500) FX.gunSmoke(this.x + Math.cos(this.ang) * 8, this.y + Math.sin(this.ang) * 8, this.ang, W.kind === 'long');
    Audio_.shot(Audio_.gunKind(this.weapon), 0.85, this.x, this.y);
    if (chance(0.15)) this.say(sayPick(this.isLaw ? LINES.law : LINES.bandit), 2);
    return true;
  }
  fistFight(dt, pd) {
    const P = G.player;
    const a = Math.atan2(P.y - this.y, P.x - this.x);
    this.ang = turnTo(this.ang, a, dt * 6); if (pd < 60) Strike.guard(this);
    if (pd > 16) this.walk(dt, 50);
    else if (pd < 12.5 && this.cool > 0.25 && !G.world.blocked(this.x - Math.cos(a) * 4, this.y - Math.sin(a) * 4, 3)) { this.x -= Math.cos(a) * dt * 18; this.y -= Math.sin(a) * dt * 18; this.mv = 0.25; }   // kol boyu açar
    else if (this.cool <= 0) {
      this.cool = rnd(0.8, 1.4); this.swing = 1; Strike.start(this, 'fists'); Juice.hurtFrom(this.x, this.y); Audio_.play('punch', { x: this.x, y: this.y }) || Audio_.thud(0.4);
      // yumruk kavgasında kimse ölmez: oyuncu yere serilince kavga biter
      const d = rndi(5, 9);
      if (P.hp - d <= 10) { P.hurt(Math.max(0, P.hp - 8), 'fist', false, this); G.brawlWin(this); return; }
      P.hurt(d, 'fist', false, this);
    }
    if (this.swing > 0) this.swing -= dt * 4;
    if (this.hp < this.maxHp * 0.4) { G.brawlYield(this); return; }
    if (G.brawlCalm(this, dt, pd)) return;
  }
  draw(ctx) {
    if (this.hide) return;
    if (this.fall) { Juice.fallDraw(ctx, this); return; }
    if (this.rise && !this.dead) { const p = Juice.risePose(this); Spr.human(ctx, this.x, this.y, p.ang, this.look, Juice.riseSt(p)); return; }
    if (this.hop && !this.dead) { Juice.hopDraw(ctx, this); return; }
    if (this.collapse || this.die && this.dead) { const p = Juice.diePose(this); if (p.stage !== 'lie') { Spr.human(ctx, this.x, this.y, p.ang, this.look, Juice.dieSt(p)); return; } }   // yığılıyor
    const fo = Juice.flinchOff(this), fx = fo ? fo[0] : 0, fy = fo ? fo[1] : 0, fa = fo ? fo[2] : 0;
    const rl = this.weapon && this.reloadT > 0 && !this.dead ? Juice.reloadSt(this, this.weapon, this.reloadDur) : null;
    if (this.mounted && !this.dead) {
      Spr.horse(ctx, this.x, this.y, this.hAng === undefined ? this.ang : this.hAng, this.mounted, { phase: this.phase, mv: this.mv, saddle: true });
      Spr.human(ctx, this.x + fx, this.y + fy, this.ang + fa, this.look, { riding: true, mount: this, aim: !rl && (this.hostile && (this.isLaw || !!this.aggro) || !!this.gAim), wk: this.weapon ? WEAPONS[this.weapon].kind : null, reload: rl });
      return;
    }
    if (this.dead && this.rot > 3 && !G._capture3D && G.rotStage(this) > 2) { G.remDraw2(ctx, this); return; }
    if (this.low && !this.dead && !this.bound) { Spr.human(ctx, this.x, this.y, this.ang, this.look, LowPose.st(this)); return; }   // dua, zar, kilit, arama (js/lowpose.js)
    if (this.feud?.st === 'loot' && this.feud.searchT && !this.dead && !this.bound) {
      Spr.human(ctx, this.x, this.y, this.ang, this.look, GroundMotion.search(this));
      return;
    }
    if (this.state === 'hurt' && !this.dead) {
      const lk = this.lieK | 0; Spr.human(ctx, this.x, this.y, this.ang, this.look, lk ? { lying: true, noPool: true, sleep: lk === 1 ? Juice.breath(this) : undefined, writhe: lk === 2 ? 1 : 0 } : { dead: true, writhe: 0.4 });
      return;
    }
    if (this.bound) {
      // kementte ya da bağlı: ip göğsü kolların üstünden sarar (2B'de sprite'ın parçası, 3B'de model)
      Spr.human(ctx, this.x, this.y, this.ang, this.look, { lying: true, tied: this.state === 'tied', lasso: this.state === 'lassoed', wriggle: this.wrig ? this.wrig : 0, noPool: this.inWater });
      if (!G._capture3D && this.state === 'downed' && this.downT > 0 && Math.sin(G.t * 3) > 0.6) { ctx.fillStyle = 'rgba(240,230,200,0.7)'; ctx.fillRect(this.x - 0.6, this.y - 9, 1.2, 1.2); ctx.fillRect(this.x + 2, this.y - 10, 1, 1); }
      return;
    }
    const seat = (this.state === 'sit' || this.state === 'sleep') && !this.held && !this.dead;
    if (seat && this.state === 'sleep') {
      // battaniyesinin altında uyur: ayakları ateşe, başı eyerde; "z"ler yükselir
      Spr.human(ctx, this.x, this.y, this.ang + Math.PI, this.look, { lying: true, sleep: Juice.breath(this), blanket: Juice.blanketCol(this) });
      Juice.sleepZ(ctx, this);
    } else if (seat) {
      Spr.human(ctx, this.x + fx, this.y + fy, this.ang + fa, this.look, {
        sit: 1, chair: Juice.seatChair(this), anim: this.anim ? this.anim.k : null, animT: this.anim ? this.anim.t : 0, animDur: this.anim && this.anim.dur,
        head: Reflex.head(this),
      });
    } else Spr.human(ctx, this.x + fx, this.y + fy, this.ang + fa, this.look, {
      walk: this.phase, mv: Math.min(1, this.mv), dead: this.dead, reload: rl, noPool: this.inWater, pool: this.dead ? Math.min(1, (this.deadT || 0) / 6) : 0, soak: this.dead ? Juice.soak(this) : 0, crouch: (this.state === 'cower' && !Reflex.standing(this)) || this.state === 'sit' || this.state === 'sleep' || this.held || (this.anim && this.anim.k === 'tie') || (this.cov && this.cov.st === 'hide' && !this.dead), cower: this.state === 'cower' && !this.dead,
      anim: this.anim && !this.dead ? this.anim.k : null, animT: this.anim ? this.anim.t : 0, animDur: this.anim && this.anim.dur, gait: Reflex.gait(this, this.walkStyle || (this.gt && this.gt.style)),
      hatK: this.anim && this.anim.k === 'tiphat' ? Math.sin(Math.min(1, this.anim.t / this.anim.dur) * Math.PI) : 0,
      aim: !rl && ((this.hostile && (this.aggro || this.isLaw) && !!this.weapon) || this.state === 'robbing' || !!this.gAim), wk: this.weapon ? WEAPONS[this.weapon].kind : (this.state === 'fightFist' ? 'fists' : null),
      swing: this.swing > 0 ? this.swing : 0, hasGun: !!this.weapon, hold: this.state === 'flee' || this.state === 'report' ? null : this.carry2,
      head: Reflex.head(this),
    });
    if (this.lantern && !this.dead && !seat) {
      // elinde fener (ör. Sully çakal gecesinde): sapı ve sıcak camı
      const hx = this.x + Math.cos(this.ang + 0.9) * 4.2, hy = this.y + Math.sin(this.ang + 0.9) * 4.2 - 3;
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(hx - 1.3, hy - 2.4, 2.6, 0.7); ctx.fillRect(hx - 1.3, hy + 1.2, 2.6, 0.7);
      ctx.fillStyle = '#ffd890'; ctx.fillRect(hx - 1, hy - 1.7, 2, 2.9);
    }
    if (this.witness && !this.dead) {
      // tanık işareti
      const bob = Math.sin(G.t * 6) * 0.8;
      ctx.fillStyle = 'rgba(20,12,6,0.8)'; ctx.fillRect(this.x - 1.6, this.y - 15 + bob, 3.2, 8.4);
      ctx.fillStyle = this.held ? '#f0e0b0' : '#f0a030'; ctx.fillRect(this.x - 0.8, this.y - 14.2 + bob, 1.6, 4.2); ctx.fillRect(this.x - 0.8, this.y - 9.2 + bob, 1.6, 1.6);
    }
  }
}

/* ---------------- Tren ---------------- */
class Train {
  constructor(line, idx) {
    this.line = line;
    this.s = line.stops[Math.min(idx, line.stops.length - 1)].d + 1;
    this.dir = 1;
    this.spd = 0;
    this.wait = rnd(2, 10);
    this.cars = ['loco', 'tender', 'pass', 'pass', 'freight', 'freight'];
    this.gap = 29 * TRAIN_K;   // vagon merkezleri arası (ray boyunca)
    this.smokeT = 0;
    this.pos = [];
    this.nextStop = null;
    this.whistleT = 0;
  }
  /* Ray üzerinde s mesafesindeki [x, y, açı]; out verilirse yeni dizi yaratmadan ona yazar */
  at(s, out) {
    const L = this.line, pts = L.pts, cum = L.cum;
    s = clamp(s, 0, L.len);
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const seg = cum[hi] - cum[lo] || 1, f = (s - cum[lo]) / seg;
    const A = pts[lo], B = pts[hi], ax = A[0], ay = A[1], bx = B[0], by = B[1];
    if (!out) return [lerp(ax, bx, f), lerp(ay, by, f), Math.atan2(by - ay, bx - ax)];
    out[0] = lerp(ax, bx, f); out[1] = lerp(ay, by, f); out[2] = Math.atan2(by - ay, bx - ax);
    return out;
  }
  update(dt) {
    const L = this.line;
    const maxS = 95;
    // Yakında mı: varlıklar yalnız oyuncunun çevresinde yaşar. Uzaktaki trenin önündeki arabaya, çarpacağı canlıya ve
    // tehlike koridoruna (js/rails.js) bakılmaz; kare başına tren × vagon × bütün varlıklar döngüsü yalnız yakındaki
    // tren için döner. Uzakta bırakılmış araba ya da at da treni "yakın" yapar (davranış değişmez).
    const h0 = this.pos[0];
    let near = !h0 || (Math.abs(h0[0] - G.player.x) < RAIL_NEAR && Math.abs(h0[1] - G.player.y) < RAIL_NEAR);
    if (!near) {
      const WN = G.wagonsNow, H = G.horse;
      if (H && !H.dead && Math.abs(H.x - h0[0]) < RAIL_FAR_ENT && Math.abs(H.y - h0[1]) < RAIL_FAR_ENT) near = true;
      else if (WN) for (let i = 0; i < WN.length; i++) if (Math.abs(WN[i].x - h0[0]) < RAIL_FAR_ENT && Math.abs(WN[i].y - h0[1]) < RAIL_FAR_ENT) { near = true; break; }
    }
    this.near = near;
    if (h0 && near) Audio_.trainTick(this, h0[0], h0[1]);
    if (this.wait > 0) {
      this.wait -= dt; this.spd = 0;
      if (this.wait <= 0) {
        if (this.s >= L.len - 5) this.dir = -1; else if (this.s <= 5) this.dir = 1;
        this.whistleT = 1;
        if (dist(G.player.x, G.player.y, this.pos[0] ? this.pos[0][0] : 0, this.pos[0] ? this.pos[0][1] : 0) < 600) Audio_.train();
      }
    } else {
      // sonraki istasyon
      let next = null;
      for (let k = 0; k < L.stops.length; k++) {
        const st = L.stops[k], ds = (st.d - this.s) * this.dir;
        if (ds > 2 && (!next || ds < (next.d - this.s) * this.dir)) next = st;
      }
      const toStop = next ? Math.abs(next.d - this.s) : 1e9;
      const target = toStop < 160 ? Math.max(8, toStop * 0.6) : maxS;
      this.spd = lerp(this.spd, target, dt * 0.6);
      // rayda duran araba: düdük çalar, önünde duracak biçimde fren yapar; yol açılınca yeniden hızlanır
      const ob = near ? G.trainObstacle(this) : null;
      if (ob) {
        this.spd = Math.min(this.spd, Math.sqrt(Math.max(0, 2 * 70 * (ob.d - 19 * TRAIN_K - 5))));   // mahmuzun ucu engelden önce durur
        this.blockT = (this.blockT || 0) + dt;
        // uzun süre kıpırdamayan, görünmeyen NPC arabası: yoluna gitmiş sayılır (sonsuz bekleyiş olmasın)
        if (this.blockT > 25 && !ob.o.mine && !ob.o.keep && !ob.o.loaded && !ob.o.rider && !G.onScreen(ob.o.x, ob.o.y, 60)) { ob.o.remove = true; this.blockT = 0; }
        if (!(this.honkT > 0)) {
          this.honkT = 6;
          if (this.pos[0] && dist(G.player.x, G.player.y, this.pos[0][0], this.pos[0][1]) < 600) Audio_.train();
          if (ob.o.driver && !ob.o.rider) Bubbles.add(ob.o, sayPick([Tr('Tren! Çabuk, çekilin!'), Tr('Deh! Raydan çıkın!')]), 2);
        }
      } else this.blockT = 0;
      this.honkT = (this.honkT || 0) - dt;
      this.s += this.spd * this.dir * dt;
      if (next && toStop < 3) { this.s = next.d; this.wait = 12; this.stopAt = next.town; }
      if (this.s <= 0) { this.s = 0; this.wait = 12; this.dir = 1; }
      if (this.s >= L.len) { this.s = L.len; this.wait = 12; this.dir = -1; }
    }
    // vagon konumları (lokomotif hareket yönünde önde); diziler yerinde güncellenir
    for (let i = 0; i < this.cars.length; i++) {
      const s = this.s - this.dir * i * this.gap;
      const p = this.at(s, this.pos[i] || (this.pos[i] = [0, 0, 0]));
      if (this.dir < 0) p[2] += Math.PI;
    }
    this.pos.length = this.cars.length;
    this.smokeT -= dt;
    if (this.smokeT <= 0 && this.pos[0]) {
      this.smokeT = this.spd > 20 ? 0.08 : 0.35;
      const q = this.pos[0], x = q[0], y = q[1], a = q[2];
      const P = G.player;
      if (Math.abs(x - P.x) < 700 && Math.abs(y - P.y) < 500) G.parts.add('smoke', x + Math.cos(a) * 9 * TRAIN_K, y + Math.sin(a) * 9 * TRAIN_K - 6 * TRAIN_K, rnd(-6, 6) - Math.cos(a) * this.spd * 0.3, -12 - Math.sin(a) * this.spd * 0.3, 2.2 * TRAIN_K, 3, '60,58,56');
    }
    // çarpışma (yalnız yakındaki tren; önce trenin sınır kutusuna bakılır, vagon vagon yalnız kutunun içindeki için).
    // Vagon bir kapsüldür: ekseni boyunca yarı boyu TRAIN_HL, yarı eni TRAIN_HW
    if (this.spd > 15 && near) {
      const P = G.player, E = G.ents, np = this.pos.length, m = TRAIN_HL + 8;
      let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      for (let i = 0; i < np; i++) { const q = this.pos[i]; if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < by0) by0 = q[1]; if (q[1] > by1) by1 = q[1]; }
      bx0 -= m; by0 -= m; bx1 += m; by1 += m;
      if (P.x > bx0 && P.x < bx1 && P.y > by0 && P.y < by1) for (let i = 0; i < np; i++) {
        const c = this.carNear(i, P.x, P.y, 5);
        if (c) { P.hurt(60, 'train'); const a = Math.atan2(P.y - c[1], P.x - c[0]); P.x = c[0] + Math.cos(a) * (TRAIN_HW + 14); P.y = c[1] + Math.sin(a) * (TRAIN_HW + 14); if (P.riding) { P.riding.x = P.x; P.riding.y = P.y; } break; }
      }
      for (let k = 0; k < E.length; k++) {
        const e = E[k];
        if (e.dead || !e.hurt || e.x < bx0 || e.x > bx1 || e.y < by0 || e.y > by1) continue;
        for (let i = 0; i < np && !e.dead; i++) if (this.carNear(i, e.x, e.y, e.r || 4)) e.hurt(200, null);
      }
    }
  }
  /* i. vagonun gövdesi (x, y, r) ile çakışıyor mu: çakışıyorsa eksendeki en yakın nokta (yeni dizi yaratmadan) */
  carNear(i, x, y, r) {
    const q = this.pos[i], c = Math.cos(q[2]), s = Math.sin(q[2]), dx = x - q[0], dy = y - q[1];
    const u = clamp(dx * c + dy * s, -(TRAIN_HL - TRAIN_HW), TRAIN_HL - TRAIN_HW), px = q[0] + c * u, py = q[1] + s * u, lim = TRAIN_HW + r;
    if ((x - px) * (x - px) + (y - py) * (y - py) >= lim * lim) return null;
    const o = this._near || (this._near = [0, 0]); o[0] = px; o[1] = py; return o;
  }
  draw(ctx, x0, y0, x1, y1) {
    const m = TRAIN_HL + 20;
    for (let i = this.pos.length - 1; i >= 0; i--) {
      const q = this.pos[i], x = q[0], y = q[1], a = q[2];
      if (x < x0 - m || x > x1 + m || y < y0 - m || y > y1 + m) continue;
      // vagon çizimi 26×12 px ölçüsünde: TRAIN_K katına büyütülür
      ctx.save(); ctx.translate(x, y); ctx.scale(TRAIN_K, TRAIN_K);
      Spr.trainCar(ctx, 0, 0, a, this.cars[i], G.t);
      ctx.restore();
    }
  }
}

/* ---------------- Göçebe kamp dekoru (çadır, ateş, araba) ---------------- */
class Prop extends Ent {
  constructor(x, y, type, opts = {}) {
    super(x, y); this.kind = 'prop'; this.type = type; this.r = 0; this.col = opts.col || '#c8b890'; this.ang = opts.ang || 0;
  }
  update(dt = 1 / 60) {
    if (this.type === 'fire') { if (Math.random() < dt * 3) G.parts.add('ember', this.x + rnd(-2, 2), this.y - 3, rnd(-3, 3), -10, 1.5, 1); FX.fireSource(this.x, this.y); }
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    if (this.type === 'tent') {
      const c = this.col, d = shadeHex(c, -0.22);
      Spr.shadow(ctx, x + 3, y + 2, 14, 5, 0.28);
      ctx.fillStyle = d; ctx.beginPath(); ctx.moveTo(x - 13, y + 3); ctx.lineTo(x, y - 17); ctx.lineTo(x + 13, y + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 13, y + 3); ctx.lineTo(x, y - 17); ctx.lineTo(x - 1, y + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a1c12'; ctx.beginPath(); ctx.moveTo(x - 3, y + 3); ctx.lineTo(x, y - 6); ctx.lineTo(x + 3, y + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 0.6, y - 20, 1.2, 4);
    } else if (this.type === 'tipi') {
      Spr.shadow(ctx, x + 3, y + 3, 12, 5, 0.28);
      ctx.fillStyle = this.col; ctx.beginPath(); ctx.moveTo(x - 11, y + 4); ctx.lineTo(x, y - 20); ctx.lineTo(x + 11, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(120,40,30,0.8)'; ctx.fillRect(x - 8, y - 4, 16, 2); ctx.fillStyle = 'rgba(40,60,90,0.8)'; ctx.fillRect(x - 6, y - 9, 12, 1.5);
      ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 2, y - 3, 4, 7);
      ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 2, y - 20); ctx.lineTo(x + 3, y - 25); ctx.moveTo(x + 2, y - 20); ctx.lineTo(x - 3, y - 25); ctx.stroke();
    } else if (this.type === 'fire') {
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; Spr.circ(ctx, x + Math.cos(a) * 5, y + Math.sin(a) * 3.5, 1.5, '#6a6660'); }
      Spr.fire(ctx, x, y, G.t);
    } else if (this.type === 'chain') {
      // kapının önünde çapraz zincir ve asma kilit
      ctx.strokeStyle = '#5a5a5e'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - 6, y - 12); ctx.lineTo(x + 6, y - 2); ctx.moveTo(x + 6, y - 12); ctx.lineTo(x - 6, y - 2); ctx.stroke();
      ctx.fillStyle = '#8a7a3a'; ctx.fillRect(x - 2, y - 8, 4, 4);
      ctx.strokeStyle = '#6a6a6e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y - 8, 1.6, Math.PI, 0); ctx.stroke();
    } else if (this.type === 'wagon') {
      Spr.object(ctx, ctx, O.WAGON, x, y, 0.3, G.world);
    } else if (this.type === 'wreck') {
      // devrilmiş yük arabası (js/roadevents.js): gövde yan yatmış, yukarıda kalan iki tekerleğin yüzü gökyüzüne bakar,
      // çeki oku yerde; koşumlu iki at önünde bekler (3B'de at modelleri yakalanır, gövde 3B model)
      const c = Math.cos(this.ang), s = Math.sin(this.ang), hd = WAGON_OFF + WAGON_HITCH, hx = x + c * hd, hy = y + s * hd;
      for (const k of [-1, 1]) Spr.horse(ctx, hx - s * k * WAGON_TEAM, hy + c * k * WAGON_TEAM, this.ang, G.teamLook(this, k < 0 ? 0 : 1), { phase: k, mv: 0 });
      ctx.save(); ctx.translate(x, y); ctx.rotate(this.ang); ctx.scale(WAGON_K, WAGON_K);
      Spr.shadow(ctx, 0.5, 2.2, 12.5, 5, 0.3);
      const b = this.col, sd = this.side || 1;
      ctx.fillStyle = '#4a3020'; ctx.fillRect(10.5, -0.5 + sd * 1.2, 7, 1);                      // çeki oku yerde
      ctx.fillStyle = shadeHex(b, -0.3); ctx.fillRect(-11, -4.5, 22, 9);                          // yukarı bakan yan tahta
      ctx.fillStyle = shadeHex(b, -0.05); ctx.fillRect(-11, -4.5, 22, 1.6); ctx.fillRect(-11, 2.9, 22, 1.6);
      ctx.fillStyle = shadeHex(b, -0.45); for (let k = -11; k < 11; k += 3.6) ctx.fillRect(k, -2.9, 0.5, 5.8);
      ctx.fillStyle = 'rgba(20,12,6,0.55)'; ctx.fillRect(-11, sd > 0 ? 3.8 : -4.5, 22, 0.8);      // kasanın döküldüğü ağız
      for (const [wx, r] of [[-6.5, 4.4], [6.5, 3.6]]) {                                          // tekerlekler (yüzleri yukarı)
        ctx.fillStyle = '#2e2014'; ctx.beginPath(); ctx.arc(wx, 0, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6a4a2c'; ctx.beginPath(); ctx.arc(wx, 0, r - 0.9, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a2818'; ctx.lineWidth = 0.45; ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; ctx.moveTo(wx, 0); ctx.lineTo(wx + Math.cos(a) * (r - 0.9), Math.sin(a) * (r - 0.9)); }
        ctx.stroke();
        ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(wx, 0, 0.9, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (this.type === 'rack') {
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 8, y - 10, 1.5, 12); ctx.fillRect(x + 7, y - 10, 1.5, 12); ctx.fillRect(x - 8, y - 10, 16.5, 1.5);
      ctx.fillStyle = '#a0703e'; ctx.fillRect(x - 6, y - 8, 5, 7); ctx.fillStyle = '#7a5236'; ctx.fillRect(x + 1, y - 8, 5, 8);
    } else if (this.type === 'log') {
      Spr.shadow(ctx, x + 1, y + 2, 9, 2.5, 0.25); ctx.fillStyle = '#6a4428'; ctx.fillRect(x - 9, y - 2, 18, 4); ctx.fillStyle = '#8a6040'; ctx.fillRect(x - 9, y - 2, 18, 1); Spr.circ(ctx, x + 9, y, 2, '#b08a5a');
    } else if (this.type === 'sluice') {
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 10, y - 3, 20, 5); ctx.fillStyle = '#5a7a8a'; ctx.fillRect(x - 9, y - 2, 18, 2); ctx.fillStyle = '#4a3020'; for (let k = -8; k < 10; k += 4) ctx.fillRect(x + k, y - 3, 1, 5);
    } else if (this.type === 'rock' || this.type === 'boulder') {
      // raya düşmüş kaya: küçüğü kazmayla, büyüğü dinamitle kırılır
      const s = this.type === 'boulder' ? 1.9 : 1;
      Spr.shadow(ctx, x + 1.5 * s, y + 2.5 * s, 7 * s, 2.6 * s, 0.3);
      ctx.fillStyle = '#6a6460'; ctx.beginPath(); ctx.moveTo(x - 7 * s, y + 2 * s); ctx.lineTo(x - 5 * s, y - 4 * s); ctx.lineTo(x + 1 * s, y - 7 * s); ctx.lineTo(x + 6 * s, y - 3 * s); ctx.lineTo(x + 7 * s, y + 2 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a847c'; ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 4 * s); ctx.lineTo(x + 1 * s, y - 7 * s); ctx.lineTo(x + 2 * s, y - 2 * s); ctx.lineTo(x - 3 * s, y - 1 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a4440'; ctx.fillRect(x + 2 * s, y - 1 * s, 4 * s, 1); ctx.fillRect(x - 4 * s, y + 0.5 * s, 3 * s, 1);
    } else if (this.type === 'chest') {
      Spr.shadow(ctx, x + 1, y + 2.5, 7, 2.4, 0.3);
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 6, y - 4, 12, 7); ctx.fillStyle = '#6a4628'; ctx.fillRect(x - 6, y - 5.5, 12, 2.5);
      ctx.fillStyle = '#9a8a5a'; ctx.fillRect(x - 6, y - 1.5, 12, 1); ctx.fillRect(x - 0.8, y - 3, 1.6, 3); ctx.fillStyle = '#d8c070'; ctx.fillRect(x - 0.5, y - 2.4, 1, 1.4);
    } else if (this.type === 'tracks') {
      // nal izleri: birkaç çift hilal
      ctx.strokeStyle = 'rgba(60,40,24,0.55)'; ctx.lineWidth = 0.9;
      const c = Math.cos(this.ang), s = Math.sin(this.ang);
      for (let k = -1; k <= 1; k++) for (const o of [-2.2, 2.2]) {
        const px = x + c * k * 6 - s * o, py = y + s * k * 6 + c * o;
        ctx.beginPath(); ctx.arc(px, py, 1.5, this.ang + 0.6, this.ang + TAU - 0.6); ctx.stroke();
      }
    } else if (this.type === 'ties') {
      Spr.shadow(ctx, x + 1, y + 3, 10, 2.6, 0.28);
      for (let k = 0; k < 3; k++) { ctx.fillStyle = k & 1 ? '#6a4a2c' : '#7a5634'; ctx.fillRect(x - 10 + k, y - 1 - k * 2.4, 20 - k * 2, 2.6); ctx.fillStyle = '#9a7448'; ctx.fillRect(x - 10 + k, y - 1 - k * 2.4, 20 - k * 2, 0.8); }
    } else if (this.type === 'paw') {
      // hayvan izi: geyikte çatal toynak, ayıda iri pençe (this.big)
      const c = Math.cos(this.ang), s = Math.sin(this.ang), b = this.big ? 1.8 : 1;
      ctx.fillStyle = 'rgba(48,32,20,0.62)';
      for (let k = -1; k <= 1; k++) for (const o of [-2.4 * b, 2.4 * b]) {
        const px = x + c * (k * 7 * b + (o > 0 ? 2 : 0)) - s * o, py = y + s * (k * 7 * b + (o > 0 ? 2 : 0)) + c * o;
        if (this.big) {
          ctx.beginPath(); ctx.ellipse(px, py, 2.2, 1.6, this.ang, 0, TAU); ctx.fill();
          for (let t = -1; t <= 1; t++) ctx.fillRect(px + c * 2.8 - s * t * 1.3 - 0.4, py + s * 2.8 + c * t * 1.3 - 0.4, 0.9, 0.9);
        } else { ctx.fillRect(px - s * 0.7 - 0.6, py + c * 0.7 - 0.6, 1.8, 1.3); ctx.fillRect(px + s * 0.7 - 0.6, py - c * 0.7 - 0.6, 1.8, 1.3); }
      }
    } else if (this.type === 'trap') {
      Spr.shadow(ctx, x + 1, y + 1.5, 5, 1.6, 0.25);
      ctx.strokeStyle = '#4a4a4c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 4.5, 2.6, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#6a6a6c'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.stroke();
      ctx.fillStyle = '#3a3a3c'; for (let k = -3; k <= 3; k += 1.5) ctx.fillRect(x + k - 0.3, y - 1.2, 0.6, 0.9);
      ctx.strokeStyle = '#5a5048'; ctx.beginPath(); ctx.moveTo(x + 4.5, y); ctx.quadraticCurveTo(x + 8, y + 2, x + 9, y - 1); ctx.stroke();
    } else if (this.type === 'note') {
      // kütüğün üstünde bir defter
      Spr.shadow(ctx, x + 1, y + 2, 5, 1.8, 0.25);
      ctx.fillStyle = '#6a4a2c'; ctx.fillRect(x - 4, y - 2, 8, 4); ctx.fillStyle = '#8a6440'; ctx.fillRect(x - 4, y - 3, 8, 1.5);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x - 3, y - 5.5, 6, 3); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(x - 0.3, y - 5.5, 0.6, 3);
      ctx.fillStyle = 'rgba(60,50,40,0.6)'; ctx.fillRect(x - 2.4, y - 4.6, 1.8, 0.4); ctx.fillRect(x + 0.6, y - 4.6, 1.8, 0.4); ctx.fillRect(x - 2.4, y - 3.6, 1.6, 0.4);
    } else if (this.type === 'ash') {
      // sönmüş ateş: kömürleşmiş odun ve kül
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; Spr.circ(ctx, x + Math.cos(a) * 5, y + Math.sin(a) * 3.5, 1.5, '#6a6660'); }
      ctx.fillStyle = 'rgba(70,66,62,0.8)'; ctx.beginPath(); ctx.ellipse(x, y, 3.6, 2.4, 0, 0, TAU); ctx.fill();
      Spr.line(ctx, x - 3, y - 1, x + 3, y + 1, '#2a2420', 1.6); Spr.line(ctx, x - 3, y + 1, x + 2, y - 1, '#2a2420', 1.6);
    } else if (this.type === 'shack') {
      // küçük kütük kulübe: sırtı kuzeye, kapısı güneye
      Spr.shadow(ctx, x + 4, y + 3, 20, 5, 0.3);
      ctx.fillStyle = '#5a3c24'; ctx.fillRect(x - 16, y - 14, 32, 16);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k & 1 ? '#6a4a2e' : '#7a5636'; ctx.fillRect(x - 16, y - 13 + k * 3, 32, 2.4); Spr.circ(ctx, x - 16, y - 12 + k * 3, 1.3, '#9a7a52'); Spr.circ(ctx, x + 16, y - 12 + k * 3, 1.3, '#9a7a52'); }
      ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.moveTo(x - 19, y - 13); ctx.lineTo(x, y - 26); ctx.lineTo(x + 19, y - 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3624'; ctx.beginPath(); ctx.moveTo(x - 19, y - 13); ctx.lineTo(x, y - 26); ctx.lineTo(x, y - 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = this.col === 'snow' ? 'rgba(236,240,246,0.85)' : 'rgba(0,0,0,0)'; ctx.fillRect(x - 17, y - 15, 34, 2);
      ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 3, y - 8, 6, 10); ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x + 7, y - 9, 4, 3);
      ctx.fillStyle = '#4a4440'; ctx.fillRect(x + 9, y - 30, 3, 8);
    } else if (this.type === 'bones') {
      // efsanenin ini: dağınık kemikler ve bir kafatası
      Spr.shadow(ctx, x + 1, y + 1.5, 10, 2.6, 0.16);
      ctx.fillStyle = '#d8d0bc'; ctx.fillRect(x - 9, y - 1, 7, 1.4); ctx.fillRect(x - 2, y + 2.4, 6.5, 1.2); ctx.fillRect(x + 3.4, y - 4, 1.2, 5);
      for (const [bx, by] of [[-9, -0.3], [-2, -0.3], [-2, 3], [4.5, 3]]) Spr.circ(ctx, x + bx, y + by, 1, '#e8e2d0');
      ctx.fillStyle = '#e4ddca'; ctx.beginPath(); ctx.ellipse(x + 7, y - 1.4, 2.8, 2.1, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a2420'; ctx.fillRect(x + 6, y - 2, 0.9, 0.9); ctx.fillRect(x + 7.6, y - 1.6, 0.9, 0.9);
      ctx.strokeStyle = '#cfc6b0'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(x - 6 + k * 2, y + 5); ctx.quadraticCurveTo(x - 5 + k * 2, y + 3, x - 4 + k * 2, y + 5.4); } ctx.stroke();
    } else if (this.type === 'tuft') {
      // dikenli çalıya takılmış kar beyazı tüy
      Spr.shadow(ctx, x + 1, y + 2, 6, 2, 0.2);
      for (const [bx, by, r] of [[-2.5, 0, 3], [2, -1, 3.2], [0, -3, 2.6]]) Spr.circ(ctx, x + bx, y + by, r, '#4a5a34');
      ctx.strokeStyle = '#f4f4f0'; ctx.lineWidth = 0.8; ctx.beginPath();
      for (let k = 0; k < 5; k++) { const a = this.ang + k * 0.5 - 1; ctx.moveTo(x + 1, y - 2); ctx.lineTo(x + 1 + Math.cos(a) * 4, y - 2 + Math.sin(a) * 2.4); }
      ctx.stroke(); Spr.circ(ctx, x + 1, y - 2, 1.4, '#ffffff');
    } else if (this.type === 'scrape') {
      // pençe ya da boynuz izleri: toprakta üç derin çizik, yanında koparılmış kabuk
      const c = Math.cos(this.ang), s = Math.sin(this.ang);
      ctx.strokeStyle = 'rgba(46,30,18,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = -1; k <= 1; k++) { const ox = -s * k * 2.4, oy = c * k * 2.4; ctx.moveTo(x - c * 6 + ox, y - s * 6 + oy); ctx.lineTo(x + c * 6 + ox, y + s * 6 + oy); }
      ctx.stroke();
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(x + c * 8 - 1.5, y + s * 8 - 0.8, 3, 1.6); ctx.fillStyle = '#c8a878'; ctx.fillRect(x - c * 8 - 1, y - s * 8 - 0.6, 2.2, 1.2);
    } else if (this.type === 'carcass') {
      // yarısı yenmiş bir leş: kaburgalar açıkta
      Spr.shadow(ctx, x + 1, y + 2, 9, 3, 0.25);
      ctx.fillStyle = 'rgba(110,20,14,0.5)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a0703e'; ctx.beginPath(); ctx.ellipse(x - 3, y, 5, 2.6, 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e0d4bc'; for (let k = 0; k < 4; k++) ctx.fillRect(x + 1 + k * 1.8, y - 2.4, 0.9, 4.4);
      ctx.fillStyle = '#7a5236'; ctx.fillRect(x - 9, y - 1, 3, 1.4); ctx.fillRect(x + 8, y + 1, 3, 1.2);
    } else if (this.type === 'hoof') {
      // iri, yarık toynak izleri
      const c = Math.cos(this.ang), s = Math.sin(this.ang);
      ctx.fillStyle = 'rgba(48,32,20,0.62)';
      for (let k = -1; k <= 1; k++) for (const o of [-3.6, 3.6]) {
        const px = x + c * (k * 9 + (o > 0 ? 3 : 0)) - s * o, py = y + s * (k * 9 + (o > 0 ? 3 : 0)) + c * o;
        ctx.beginPath(); ctx.ellipse(px - s * 0.9, py + c * 0.9, 1.9, 1.2, this.ang, 0, TAU); ctx.ellipse(px + s * 0.9, py - c * 0.9, 1.9, 1.2, this.ang, 0, TAU); ctx.fill();
      }
    } else if (this.type === 'slide') {
      // çamurda timsahın sürünme izi: geniş bir oluk, iki yanında pençeler
      const c = Math.cos(this.ang), s = Math.sin(this.ang);
      ctx.strokeStyle = 'rgba(40,34,22,0.4)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - c * 12, y - s * 12); ctx.lineTo(x + c * 12, y + s * 12); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(40,30,18,0.6)';
      for (let k = -1; k <= 1; k++) for (const o of [-4.6, 4.6]) { const px = x + c * (k * 8 + (o > 0 ? 3 : 0)) - s * o, py = y + s * (k * 8 + (o > 0 ? 3 : 0)) + c * o; for (let t = -1; t <= 1; t++) ctx.fillRect(px + c * 1.6 - s * t, py + s * 1.6 + c * t, 0.9, 0.9); }
    } else if (this.type === 'ladder') {
      // ambar duvarına dayalı merdiven; dibinde kırık kiremit tahtaları (Sully, Bölüm 6)
      Spr.shadow(ctx, x + 1, y + 2, 6, 2, 0.25);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 4.5, y - 26, 1.4, 28); ctx.fillRect(x + 3.1, y - 26, 1.4, 28);
      ctx.fillStyle = '#9a7650'; for (let r = y - 23; r < y + 1; r += 4) ctx.fillRect(x - 3.4, r, 6.8, 1);
      ctx.fillStyle = '#4a3424'; ctx.fillRect(x + 6, y, 4, 1.4); ctx.fillRect(x + 7.5, y - 1.6, 3.5, 1.2); ctx.fillStyle = '#6a4a30'; ctx.fillRect(x - 10, y + 0.6, 3.6, 1.2);
    } else if (this.type === 'dung') {
      // hayvan dışkısı: koyu kahve topaklar (iz sürerken)
      ctx.fillStyle = 'rgba(52,36,22,0.85)';
      for (const [dx, dy] of [[-1.6, 0.4], [0.4, -0.8], [1.8, 0.6], [-0.2, 1.4], [1, 1.9]]) { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, 1.1, 0.85, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(120,96,64,0.5)'; ctx.fillRect(x - 0.4, y - 1.4, 0.8, 0.6);
    } else if (this.type === 'fencebroken') {
      // kırık çit direği: yere düşmüş direk, yanında kırık kütük ve kıymıklar
      Spr.shadow(ctx, x, y + 1.5, 7, 2, 0.22);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
      ctx.fillStyle = '#6a4a2c'; ctx.fillRect(-7, -1.2, 13, 2.6); ctx.fillStyle = '#8a6a44'; ctx.fillRect(-7, -1.2, 13, 0.8);
      ctx.restore();
      ctx.fillStyle = '#5a3e26'; ctx.fillRect(x + 5, y - 4, 2.2, 5); ctx.fillStyle = '#c8a878'; ctx.fillRect(x + 5, y - 4.6, 2.2, 0.8);
      ctx.fillStyle = '#b89868'; ctx.fillRect(x - 3, y + 2.2, 1.6, 0.7); ctx.fillRect(x + 1, y + 2.8, 1.2, 0.6);
    }
  }
}

/* ---------------- Yerdeki post ---------------- */
class Pelt extends Ent {
  constructor(x, y, id, q = 1) {
    super(x, y);
    this.kind = 'pelt'; this.id = id; this.q = q; this.r = 0; this.ang = rnd(-0.5, 0.5); this.big = !!ITEMS[id].big; this.age = 0;
    const src = Object.values(ANIMALS).find(a => a.pelt && a.pelt[0] === id), L = ITEMS[id].legend && LEGENDS[ITEMS[id].legend];
    this.col = L ? L.def.col : src ? src.col : '#8a6a4a';
    if (L) this.keep = true;   // efsanevi post uzakta bırakılsa da kaybolmaz
  }
  get name() { const w = G.remWorn(this); if (w) return Tr`${ITEMS[this.id].n} · ${w > 1 ? Tr('çürümüş') : Tr('bozuluyor')}`; return this.q > 1 ? Tr`Kusursuz ${ITEMS[this.id].n}` : ITEMS[this.id].n; }
  update(dt) { this.age += dt; }
  draw(ctx) { const w = G.remWorn(this); Spr.pelt(ctx, this.x, this.y, this.ang, w ? D3.rotHide(this.col, w) : this.col, this.big); }
}

/* ---------------- Yere düşen silah ----------------
   Silahlı biri ölünce son kullandığı silah yanına düşer (G.dropNpcWeapon). n: şarjöründe kalan mermi,
   mermisiz silahta (bıçak) null. Yerden alınır; çarpışması yoktur, mermi ve patlama ona işlemez. */
class GunDrop extends Ent {
  constructor(x, y, w, n = null) {
    super(x, y);
    this.kind = 'gun'; this.w = w; this.n = n; this.r = 0; this.ang = rnd(-Math.PI, Math.PI); this.age = 0;
  }
  get name() { const w = G.remWorn(this); return w ? Tr`${WEAPONS[this.w].n} · ${w > 1 ? Tr('çürük') : Tr('paslı')}` : WEAPONS[this.w].n; }
  update(dt) { this.age += dt; }
  draw(ctx) { Spr.gunDrop(ctx, this.x, this.y, this.ang, this.w, this.age); }
}

/* ---------------- Kamp ---------------- */
class Camp extends Ent {
  /* tent: çadırı var mı; lit: ateşi yanıyor mu (js/camping.js) */
  constructor(x, y, tent = true, lit = true) { super(x, y); this.kind = 'camp'; this.r = 0; this.tent = tent; this.lit = lit; }
  update() { if (this.lit !== false) FX.fireSource(this.x, this.y); }
  draw(ctx) {
    const x = this.x, y = this.y;
    if (this.tent !== false) {
    Spr.shadow(ctx, x + 18, y - 4, 9, 4, 0.25);
    ctx.fillStyle = '#b8a880'; ctx.beginPath(); ctx.moveTo(x + 8, y - 2); ctx.lineTo(x + 16, y - 16); ctx.lineTo(x + 24, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#98885e'; ctx.beginPath(); ctx.moveTo(x + 16, y - 16); ctx.lineTo(x + 24, y - 2); ctx.lineTo(x + 18, y - 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#6a4424'; ctx.fillRect(x - 16, y + 2, 10, 4);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; Spr.circ(ctx, x + Math.cos(a) * 4.5, y + Math.sin(a) * 3.5, 1.4, '#6a6660'); }
    Spr.line(ctx, x - 3, y - 1, x + 3, y + 1, '#4a3222', 1.8); Spr.line(ctx, x - 3, y + 1, x + 3, y - 1, '#4a3222', 1.8);
    if (this.lit !== false) Spr.fire(ctx, x, y, G.t, 1);
  }
}
