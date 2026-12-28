'use strict';
/* ==========================================================
   FRONTIER'S END — ana menünün sahnesi
   Arkadaki resim oyunun kendi dünyasıdır (Harlow; tools/menu-art.js pişirir: gök, bulut, ova, sırt). Öndeki kişi ve at burada,
   oyunun modellerinden çizilir (js/inkmodel.js): kayıt varsa son oynanan kişi, kendi giysisi ve atıyla. Düğmeler sırta dikili
   yol tabelasının tahtalarıdır; yazıları tahtaya oyulmuştur. Online'ın
   tahtası boyanmamış, yazısı yarım kalmış bir oymadır.
   Yükü azdır: bulut CSS ile süzülür, çizimler bir kez yapılır; geniş ekranda at birkaç kareyle kıpırdanır.
   ========================================================== */
class MenuScene {
  constructor(root) {
    this.root = root; this.el = root.querySelector('#mm-scene'); this.who = root.querySelector('#mm-who'); this.sign = root.querySelector('#mm-sign'); this.time = 0; this.key = ''; this.life = null; this.frames = []; this.fi = 0; this.ft = 0; this.px = this.py = 0; this.queue = [];
    addEventListener('resize', () => { clearTimeout(this._rz); this._rz = setTimeout(() => this.layout(true), 160); });
    // geniş ekranda imleçle hafif derinlik; dokunmatikte yok
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && this.shown) { this.px = e.clientX / innerWidth - 0.5; this.py = e.clientY / innerHeight - 0.5; } }, { passive: true });
  }
  get shown() { return !this.root.classList.contains('hidden'); }
  /* çizimin sıklığı: telefonda ekranın noktası çoktur, resim iki katta yeter */
  get dpr() { return Math.min(2, window.devicePixelRatio || 1); }
  /* info: G.saveInfo(). Eski sürümün kayıt özetinde görünüş yoktur, kayıt dosyasından okunur */
  setLife(info) {
    this.life = info || null; this.face = info && info.face; if (!info || this.face) return;
    try { const d = JSON.parse(Platform.get(slotKey(info.slot, info.kind))), P = d.player || d.P; if (P && P.look) this.face = G.saveFace(P, d.horse); } catch (e) { /* kayıt okunamadı: örnek kişi çizilir */ }
  }
  /* sahneyi pencereye oturt: 16:9 resim, sağ alta dayalı (kişi hep görünür), boşluk kalmaz */
  layout(redraw) {
    if (!this.shown) return; const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const w = Math.max(W, H * 16 / 9), h = w * 9 / 16;
    this.w = w; this.el.style.width = w + 'px'; this.el.style.height = h + 'px'; const k = `${W}x${H}x${this.dpr}|${I18N.lang}`; if (redraw || k !== this._lay) { this._lay = k; this.boards(); this.person(); }
  }
  open() { this._lay = ''; for (const i of this.el.querySelectorAll('img[data-src]')) { i.src = i.dataset.src; i.removeAttribute('data-src'); } this.layout(true); document.fonts.load('40px Rye', 'AĞİŞÇ').then(() => { if (this.shown) this.layout(true); }, () => {}); }

  /* oyun başladı: çizimler bellekten iner */
  close() { this.frames = []; this.queue = []; this.key = this._lay = ''; this._on = null; this.who.width = this.who.height = 1; this.who.classList.remove('in'); InkModel.free(); }

  /* ---------------- tabela ---------------- */
  static get GAP() { return 0.035; }
  /* büyük harf: Türkçede i → İ. Yabancı kelimede ve adda (Online, Wiki, Quinn) i → I */
  static caps(n) { const t = n.textContent, tr = I18N.lang === 'tr' && !n.closest('.locked, #mm-wiki') && (!n.classList.contains('mm-s') || /[ğışçöüİĞŞÇÖÜ]/.test(t)); return t.toLocaleUpperCase(tr ? 'tr' : 'en'); }
  boards() {
    const s = this.dpr, u = parseFloat(getComputedStyle(this.sign).fontSize) / 16, put = (host, cls, w, h, ox, oy, cv) => { let c = host.querySelector(':scope > .' + cls); if (c) c.remove(); c = cv; c.className = cls; c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: ox + 'px', top: oy + 'px', width: w + 'px', height: h + 'px' }); host.prepend(c); };
    const COL = ['#87552f', '#94613a', '#7c4e2b', '#8f5a30', '#845631'], cx = document.createElement('canvas').getContext('2d'), T9 = [...this.sign.querySelectorAll('.mm-n, .mm-s'), ...this.root.querySelectorAll('#mm-wiki .mm-wb b')];
    // yazılar tahtaya büyük harfle oyulur (InkArt.carve): önce her yazının eni verilir, tahta ona göre uzar
    for (const n of T9) { const px = parseFloat(getComputedStyle(n).fontSize), t = n._cut = MenuScene.caps(n); let q = px; cx.font = px + 'px Rye'; const w = cx.measureText(t).width + [...t].length * MenuScene.GAP * px, max = n.classList.contains('mm-s') ? 15.5 * 16 * u : 1e9; if (w > max) q = Math.max(px * 0.62, px * max / w); n._px = q; n.style.width = Math.ceil(w * q / px) + 'px'; }
    let i = 0; for (const n of this.sign.querySelectorAll('.mm-board')) {
      const w = n.offsetWidth, h = n.offsetHeight; if (!w) continue; const M = 5 * u, raw = n.classList.contains('locked'), hero = n.classList.contains('mm-hero'), nx = parseFloat(getComputedStyle(n).getPropertyValue('--nx')) || 3.6;
      put(n, 'mm-bd', w + M * 2, h + M * 2, -M, -M, InkArt.plank(Math.round((w + M * 2) * s), Math.round((h + M * 2) * s), { s: s * u, seed: i + 2, col: raw ? '#7d766a' : hero ? '#a03a24' : COL[i % COL.length], raw, cut: n.classList.contains('arrow') ? 26 : 0, nail: [(M + nx * 16 * u - 6 * u) / u, (M + nx * 16 * u + 6 * u) / u] })); i++;
    }
    // Online yarım kalmış bir oymadır: ilk harfler açılmış, L yarıda, gerisi yalnız çizilmiş
    for (const n of T9) { const o = n.previousElementSibling, k = InkArt.carve(n._cut, n._px * s, { space: MenuScene.GAP, done: n.closest('.locked') ? [1, 1, 0.55, 0, 0, 0] : null }), c = k.c; if (o && o.classList.contains('mm-cv')) o.remove(); c.className = 'mm-cv'; c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: n.offsetLeft - k.x / s + 'px', top: n.offsetTop + n.offsetHeight / 2 + n._px * 0.365 - k.y / s + 'px', width: c.width / s + 'px', height: c.height / s + 'px' }); n.before(c); n.classList.add('cut'); }
    const P = this.sign.querySelector('.mm-post'); if (P) { const w = P.offsetWidth, h = P.offsetHeight; if (w) put(P, 'mm-bd', w, h, 0, 0, InkArt.post(Math.round(w * s), Math.round(h * s), s * u)); }
    const T = this.root.querySelector('#mm-logo'); if (T) { const px = parseFloat(getComputedStyle(T).fontSize), c = InkArt.title("FRONTIER'S END", Math.round(px * s)); c.setAttribute('aria-hidden', 'true'); c.style.width = c.width / s + 'px'; c.style.height = c.height / s + 'px'; const o = T.querySelector('canvas'); if (o) o.remove(); T.append(c); }
    const K = this.root.querySelector('#mm-wiki .mm-wb'); if (K) { const w = K.offsetWidth, h = K.offsetHeight, k = w / 74; if (w) put(K, 'mm-bd', w, h, 0, 0, InkArt.plank(Math.round(w * s), Math.round(h * s), { s: s * k, seed: 9, col: '#94613a' })); }
  }

  /* ---------------- kişi ve at ---------------- */
  static get BLANK() { return { sex: 'm', skin: '#d2a47e', hair: '#2e1e14', hairStyle: 0, beard: 6, beardLen: 0.5, hat: 'cowboy', hatCol: '#8a5f3a', coat: '#8a4a2e', outfit: 'vest', shirt: '#e6dcc4', pants: '#4a5468', eyes: '#5a4a3a', tie: 3, tieC: '#a8281f' }; }
  person() {
    const F = this.face, look = (F && F.look) || MenuScene.BLANK, hs = F ? F.horse : { col: '#8a5a34', mane: '#1a1410', blaze: true }, wide = matchMedia('(pointer: fine)').matches, size = Math.min(1100, Math.round(this.w * 0.6125 * this.dpr)), age = Math.floor((this.life && this.life.age) || 24), key = JSON.stringify([look, hs, size, age]);
    if (key === this.key) return; this.key = key; this.frames = []; this.queue = []; const n = hs && wide && G.settings.gfx > 0 ? 4 : 1; for (let i = 0; i < n; i++) this.queue.push([look, hs, size, 3.1 + i * 0.42, age]); this.wait = 0.05;
  }
  /* kamera ve kişinin sırttaki yeri tools/menu-art-paint.js'deki sırt biçimiyle aynıdır */
  shot([look, hs, size, t, age]) {
    const parts = [InkModel.human(look, null, -Math.PI / 2 - 0.55, age)]; if (hs) parts.push(InkModel.horse(hs, Math.PI - 0.30, 3.5, -11, t, (p) => { p[2] = [0, 0.05 + (t - 3.1) * 0.02, 0.16 + (t - 3.1) * 0.012]; p[3] = [0, 0.25, -0.02 - (t - 3.1) * 0.02]; }));
    const k = size / 980, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size;
    // ayakların altındaki gölge
    g.fillStyle = 'rgba(42,26,18,.30)'; for (const [x, y, rx, ry] of hs ? [[352, 806, 96, 15], [560, 770, 130, 13], [330, 770, 40, 8]] : [[352, 806, 96, 15]]) { g.beginPath(); g.ellipse(x * k, y * k, rx * k, ry * k, 0.02, 0, 7); g.fill(); }
    const F = InkModel.picture(parts, { eye: [8, 17, 112], at: [8, 15.5, -4], fov: 24, mid: [6, 12, -6], box: 36 }, size, size, { pen: 1.1 * k, sun: [-0.5, 0.8, 0.62], ss: size > 800 ? 1.5 : 1.8 }); if (F) g.drawImage(F, 0, 0); return c;
  }
  put(i) { const c = this.frames[i]; if (!c || c === this._on) return; const g = this.who.getContext('2d'); if (this.who.width !== c.width) this.who.width = this.who.height = c.width; else g.clearRect(0, 0, c.width, c.width); g.drawImage(c, 0, 0); this._on = c; this.who.classList.add('in'); }

  update(dt) {
    this.time += dt; if (!this.w) this.layout();
    if (this.queue.length && (this.wait -= dt) <= 0) { const q = this.queue.shift(); this.wait = 0.7; try { this.frames.push(this.shot(q)); if (this.frames.length === 1) { this._on = null; this.put(0); } } catch (e) { this.queue = []; console.warn('menü çizimi', e); } }
    const n = this.frames.length; if (n > 1 && !this.queue.length && (this.ft += dt) > 0.36) { this.ft = 0; const m = 2 * (n - 1); this.fi = (this.fi + 1) % (m + 5); const j = Math.max(0, this.fi - 5); this.put(j < n ? j : m - j); }
    if (matchMedia('(pointer: fine)').matches) { this.ax = (this.ax || 0) + (this.px - (this.ax || 0)) * Math.min(1, dt * 3); this.el.style.setProperty('--px', this.ax.toFixed(4)); }
  }
}
