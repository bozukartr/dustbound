'use strict';
/* ==========================================================
   FRONTIER'S END — dürbün (G nesnesine eklenir)
   - Çantadan ya da eşya çarkından kullanılır. Oyuncu durur, görüş
     bakılan yöne 420 piksele kadar kayar (fare, yön tuşları ya da çubuk).
   - Görüşteki hayvanların ve dikkat çeken insanların üstünde adları
     yazar; aranan hedefler ve haydutlar kırmızıyla işaretlenir.
   - Uzakta görülen yerler haritada işaretlenir, bakılan yerin
     çevresindeki harita sisi açılır.
   - Esc, sağ tık, etkileşim ya da hasar almak dürbünü indirir.
   - Gözcülük: çevresinden yüksekte (tepede, gözetleme tepesinde) dürbün
     daha uzağa bakar (en çok BINOC_R × 2,2), bakılan yerin çevresinde
     haritanın daha geniş bir kısmı açılır; tepede dürbünü kaldırınca
     çevre bir anda görünür. Görüşe giren hayvanlar, haydutlar, kanun
     adamları ve yolcular SCOUT.T saniye işaretli kalır: radarda, haritada
     ve başlarının üstünde (yırtıcı ve haydut kırmızı).
   ========================================================== */

const BINOC_R = 420;
const SCOUT = { T: 180, R: 260, LOOK: 120, K: 1.2 };   // işaretin süresi; yüksekliğin ölçüldüğü çevre; gözetleme tepesi yakınlığı; menzil artışı

const BinocSystems = {
  toggleBinoc() {
    if (this.binoc) { this.binocOff(); return; }
    const P = this.player;
    if (P.riding) { UI.feed(Tr('At sırtında dürbün kullanamazsın.'), 'warn'); return; }
    if (P.swims) { UI.feed(Tr('Yüzerken dürbün kullanamazsın.'), 'warn'); return; }
    if (this.insideB) { UI.feed(Tr('İçeride dürbünle bakacak bir şey yok.'), 'warn'); return; }
    if (UI.isModal()) UI.closeAll();
    this.binoc = { x: 0, y: 0, hp: P.hp, mouse: false, t: 0, seen: new Set(), hk: this.binocK() };
    P.aiming = false;
    Audio_.play('cloth', { vol: 0.7, rate: 1.15 });
    this.binocEl(true);
    // tepeden bakış: çevre bir anda görünür (aynı yerden bir kez)
    const hk = this.binoc.hk, key = ((P.x / 200) | 0) + ',' + ((P.y / 200) | 0);
    if (hk > 0.3 && this._panoKey !== key) {
      this._panoKey = key;
      if (this.revealAt(P.x, P.y, 500 + 900 * hk)) UI.feed(hk >= 1 ? Tr('🔭 Gözetleme tepesinden bütün çevre ayağının altında. Haritanın büyük bir kısmı açıldı.') : Tr('🔭 Tepeden uzakları görüyorsun. Haritanın çevresi açıldı.'));
      this.skillXp('survival', 3);
    }
    this.hintOnce('binoc', Tr`Dürbünle bakıyorsun. Fareyle, yön tuşlarıyla ya da çubukla uzağa bak. Bakarken fark ettiğin yerler haritanda işaretlenir. ${Input.glyph('back')} ile indir.`, 8);
  },
  binocOff() {
    if (!this.binoc) return;
    this.binoc = null;
    this.binocEl(false);
    Audio_.play('cloth', { vol: 0.6 });
  },
  /* Her karede (oyuncu güncellemesinin yerine) */
  binocUpdate(dt) {
    const B = this.binoc, P = this.player, I = Input;
    if (P.hp < B.hp - 0.5 || P.hp <= 0 || this.state !== 'play') { this.binocOff(); return; }
    B.hp = P.hp; B.t += dt;
    if (B.t > 0.25 && ['back', 'pause', 'aim', 'interact', 'fire'].some(a => I.pressed(a))) {
      for (const a of ['back', 'pause', 'aim', 'interact', 'fire']) I.consume(a);
      this.binocOff(); return;
    }
    // yön tuşları ve sol/sağ çubuk kaydırır; fare hareket edince doğrudan fareye bakar
    const mv = I.moveVec(), av = I.aimVec();
    const vx = mv.x * mv.m + (av.m > 0.15 ? av.x : 0), vy = mv.y * mv.m + (av.m > 0.15 ? av.y : 0);
    if (vx || vy) { B.x += vx * 340 * dt; B.y += vy * 340 * dt; B.mouse = false; }
    if (I.device === 'kb' && I.mouse.moved) B.mouse = true;
    if (B.mouse) {
      const k = 2.4 / this.scale;
      B.x = (I.mouse.x - window.innerWidth / 2) * k;
      B.y = (I.mouse.y - window.innerHeight / 2) * k;
    }
    const d = Math.hypot(B.x, B.y), R = this.binocR();
    if (d > R) { B.x *= R / d; B.y *= R / d; }
    P.ang = Math.atan2(B.y, B.x) || P.ang;
    P.mv = 0; P.spd = 0;
    if ((B.scan = (B.scan || 0) - dt) <= 0) { B.scan = 0.2; this.binocScan(); }
  },
  /* Gözcülüğün yükseklik payı (0-1): gözetleme tepesinde 1; yoksa oyuncunun yükseltisinin çevresinden (SCOUT.R) farkı */
  binocK() {
    const P = this.player, W = this.world;
    if (!W || W.indoorPx(P.x, P.y)) return 0;
    if (W.pois.some(p => p.kind === 'landmark' && p.type === 'lookout' && dist2(p.x, p.y, P.x, P.y) < SCOUT.LOOK * SCOUT.LOOK)) return 1;
    const e0 = this.elevAt(P.x, P.y);
    let s = 0;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; s += this.elevAt(P.x + Math.cos(a) * SCOUT.R, P.y + Math.sin(a) * SCOUT.R); }
    return clamp((e0 - s / 8) / 28, 0, 1);
  },
  /* dürbünün bakabildiği en uzak yer (px): tepede daha uzak */
  binocR() { const B = this.binoc; return BINOC_R * (1 + SCOUT.K * (B ? B.hk || 0 : 0)); },
  /* gözcülük işareti: ne olduğuna göre simge ve renk (radar, harita, dünya) */
  spotKind(e) {
    if (e.kind === 'animal') return { ic: 'paw', bad: e.def.beh === 'hostile' || e.def.beh === 'skittish' };
    if (e.role === 'bandit' || e.role === 'target' || e.hostile) return { ic: 'skull', bad: true };
    if (e.isLaw) return { ic: 'star', bad: false };
    return { ic: 'talk', bad: false };   // sıradan biri (simge kümesinde şapka simgesi yok)
  },
  /* Görüşteki şeyleri etiketle, uzaktaki yerleri haritada işaretle */
  binocScan() {
    const B = this.binoc, P = this.player, C = this.cam, W = this.world;
    const x0 = C.ox, y0 = C.oy, x1 = x0 + this.vw, y1 = y0 + this.vh;
    const cx = P.x + B.x, cy = P.y + B.y;
    this.revealAt(cx, cy, 170 + 300 * (B.hk || 0));
    const labels = [], fresh = { bad: 0, beast: 0, law: 0, man: 0 };
    // gözcülük: görüşe giren canlı işaretlenir (yeniyse sayılır)
    const spot = (e) => {
      const was = (e.spotT || 0) > this.t;
      e.spotT = this.t + SCOUT.T;
      if (was) return;
      if (e.kind === 'animal') { if (e.def.beh === 'hostile' || e.def.beh === 'skittish') fresh.beast++; }
      else if (e.role === 'bandit' || e.role === 'target' || e.hostile) fresh.bad++;
      else if (e.isLaw) fresh.law++;
      else fresh.man++;
    };
    for (const e of this.ents) {
      if (e.dead || e.remove || e === P || e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) continue;
      if (dist2(e.x, e.y, P.x, P.y) < 70 * 70) continue;
      if (e.kind === 'animal') {
        if (e.def.tame || e.type === 'chicken' || e.type === 'cow') continue;
        labels.push({ x: e.x, y: e.y - 10, t: e.def.n, cls: e.def.beh === 'hostile' ? 'bad' : '' });
        spot(e);
      } else if (e.kind === 'npc') {
        if (e.hide) continue;
        const bounty = e.bountyId || e.role === 'target';
        const t = bounty ? Tr`Aranan: ${e.name}` : e.role === 'bandit' ? Tr('Haydut') : e.role === 'hunter' ? Tr('Ödül Avcısı') : e.isLaw ? Tr('Kanun Adamı') : e.name;
        labels.push({ x: e.x, y: e.y - 14, t, cls: bounty || e.hostile || e.role === 'bandit' || e.role === 'hunter' ? 'bad' : 'dim' });
        if (!e.res) spot(e);   // kasaba sakinleri işaretlenmez (kasabada kalabalık)
      }
    }
    for (const p of W.pois) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
      if (p.kind !== 'landmark' && p.kind !== 'camp') continue;
      labels.push({ x: p.x, y: p.y - 18, t: p.n, cls: 'poi' });
      if (!this.discovered.has(p.id) && !this.rumored.has(p.id) && !B.seen.has(p.id)) {
        B.seen.add(p.id); this.rumored.add(p.id);
        UI.feed(Tr`🔭 Uzakta ${p.n} gördün. Haritanda işaretlendi.`);
        this.skillXp('survival', 2);
      }
    }
    for (const t of W.towns) if (t.cx > x0 && t.cx < x1 && t.cy > y0 && t.cy < y1 && !this.visited.has(t.id)) labels.push({ x: t.cx, y: t.cy, t: t.n, cls: 'poi' });
    B.labels = labels;
    // yeni işaretlenenler (bir arada, en çok iki saniyede bir)
    B.fresh = B.fresh || { bad: 0, beast: 0, law: 0, man: 0 };
    for (const k in fresh) B.fresh[k] += fresh[k];
    if ((B.ft = (B.ft || 0) - 0.2) <= 0) {
      const F = B.fresh, parts = [];
      if (F.bad) parts.push(Tr`${F.bad} haydut`);
      if (F.beast) parts.push(Tr`${F.beast} yırtıcı`);
      if (F.law) parts.push(Tr`${F.law} kanun adamı`);
      if (F.man) parts.push(Tr`${F.man} yolcu`);
      if (parts.length) { UI.feed(Tr`🔭 İşaretlendi: ${parts.join(', ')}. Radarda ve haritada ${Math.round(SCOUT.T / 60)} dakika görünür.`); B.ft = 2; }
      B.fresh = { bad: 0, beast: 0, law: 0, man: 0 };
    }
  },
  /* Ekran üstü katman: iki mercekli görüş ve etiketler */
  binocEl(on) {
    let el = document.getElementById('binoc');
    document.body.classList.toggle('binoc-on', !!on);
    if (!on) { if (el) el.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'binoc';
      el.innerHTML = '<svg class="bn-mask"></svg><div class="bn-labels"></div><div class="bn-hint"></div>';
      // HUD'un ilk çocuğu: bildirimler ve altyazılar merceğin üstünde kalır
      const hud = document.getElementById('hud'); if (hud) hud.prepend(el); else document.body.appendChild(el);
    }
    el.classList.remove('hidden');
    const w = window.innerWidth, h = window.innerHeight, r = Math.min(h * 0.46, w * 0.27), dx = r * 0.78;
    el.querySelector('.bn-mask').outerHTML = `<svg class="bn-mask" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><filter id="bn-blur"><feGaussianBlur stdDeviation="${r * 0.06}"/></filter>
      <mask id="bn-m"><rect width="${w}" height="${h}" fill="#fff"/><g filter="url(#bn-blur)"><circle cx="${w / 2 - dx}" cy="${h / 2}" r="${r}" fill="#000"/><circle cx="${w / 2 + dx}" cy="${h / 2}" r="${r}" fill="#000"/></g></mask></defs>
      <rect width="${w}" height="${h}" fill="#050403" mask="url(#bn-m)"/></svg>`;
    el.querySelector('.bn-hint').innerHTML = Tr`${Input.glyph('back')} Dürbünü indir`;
  },
  /* gözcülükle işaretlenenler: başlarının üstünde küçük bir ok (yırtıcı ve haydut kırmızı); 2D ve 3B ortak (base: 3B dayanak) */
  spotDraw(ctx, x0, y0, x1, y1, base) {
    const t = this.t;
    for (const e of this.ents) {
      if (!(e.spotT > t) || e.dead || e.remove || e.hide || e.x < x0 - 20 || e.x > x1 + 20 || e.y < y0 - 30 || e.y > y1 + 20) continue;
      const K = this.spotKind(e), h = e.kind === 'animal' ? 12 : 22, b = Math.sin(t * 3 + (e.id || 0)) * 0.8, x = e.x, y = e.y - h + b;
      const fade = Math.min(1, (e.spotT - t) / 10);
      if (base) base(e.x, e.y);
      ctx.globalAlpha = 0.9 * fade;
      ctx.fillStyle = 'rgba(20,12,8,0.55)'; ctx.beginPath(); ctx.moveTo(x - 3.2, y - 2.6); ctx.lineTo(x + 3.2, y - 2.6); ctx.lineTo(x, y + 2.4); ctx.fill();
      ctx.fillStyle = K.bad ? '#ff5a40' : '#f0e0b0'; ctx.beginPath(); ctx.moveTo(x - 2.2, y - 2); ctx.lineTo(x + 2.2, y - 2); ctx.lineTo(x, y + 1.4); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (base) base(null);
  },
  /* Etiketleri ekrana yerleştir (her karede) */
  binocDraw() {
    const B = this.binoc, el = document.getElementById('binoc');
    if (!B || !el) return;
    const html = (B.labels || []).map(l => { const p = this.toScreen(l.x, l.y); return `<div class="bn-l ${l.cls}" style="left:${Math.round(p.x)}px;top:${Math.round(p.y)}px">${escapeHtml(l.t)}</div>`; }).join('');
    const box = el.querySelector('.bn-labels');
    if (box._h !== html) { box.innerHTML = html; box._h = html; }
  },
};
