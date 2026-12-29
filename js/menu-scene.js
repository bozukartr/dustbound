'use strict';
/* ==========================================================
   FRONTIER'S END — ana menünün sahnesi
   Arkadaki resim oyunun kendi dünyasıdır (Harlow; tools/menu-art.js). Günün dört hâli vardır (şafak, gündüz, akşam, gece);
   gün akar: hâller birbirine erir, güneş ve ay göğü geçer. Sahne son kaydın saatinde açılır.
   Öndeki kişi ve at canlıdır (js/menu-life.js), her karede mürekkeple çizilir (js/inklive.js): kayıt varsa son oynanan kişi,
   giysisi, atı, atındaki yük; çevresindeki eşya varlığına, kuşlar itibarına göredir. Sigaranın dumanı ayrı tuvaldedir.
   Düğmeler sırta dikili yol tabelasının tahtalarıdır; yazıları tahtaya oyulmuştur. Online'ın tahtası boyanmamış, yazısı yarım
   kalmış bir oymadır.
   Yükü: resimler CSS ile üst üste durur, saniyede birkaç kez saydamlığı değişir (her biri kendi katmanında: ekran yeniden boyanmaz);
   kişi telefonda saniyede 30, bilgisayarda en çok 60 karedir, yetişemezse çözünürlüğü düşer. Ekran kartı yoksa arada bir çizilir.
   Tabela yazı tipi inince bir kez, karelere yayılarak çizilir; ölçü değişmedikçe çizimler yeniden kullanılır.
   ========================================================== */
const MENU_DAYS = [[0, 'gece'], [4.7, 'gece'], [6.3, 'safak'], [8.6, 'gunduz'], [15.8, 'gunduz'], [17.7, 'aksam'], [18.9, 'aksam'], [20.5, 'gece'], [24, 'gece']];
/* kişinin ışığı: yönü (x sağ, y yukarı, z bize doğru), ışıkta ve gölgede renk, kalem, yer gölgesi, fenerin payı */
const MENU_LIGHT = {
  safak: { sun: [0.72, 0.40, 0.56], light: [1.03, 0.95, 0.92], shade: [0.88, 0.85, 0.97], ink: [0.165, 0.10, 0.08], dark: 0.95, lamp: 0.45 },
  gunduz: { sun: [-0.12, 0.86, 0.50], light: [1.04, 1.05, 1.03], shade: [0.93, 0.98, 1.05], ink: [0.165, 0.10, 0.07], dark: 0.9, lamp: 0 },
  aksam: { sun: [-0.62, 0.58, 0.60], light: [1, 1, 1], shade: [1, 1, 1], ink: [0.165, 0.10, 0.07], dark: 1, lamp: 0.12 },
  gece: { sun: [-0.50, 0.70, 0.52], light: [0.58, 0.68, 0.90], shade: [0.36, 0.42, 0.60], ink: [0.05, 0.05, 0.08], dark: 0.8, lamp: 1 },
};
class MenuScene {
  constructor(root) {
    this.root = root; this.el = root.querySelector('#mm-scene'); this.fx = root.querySelector('#mm-fx'); this.sign = root.querySelector('#mm-sign'); this.time = 0; this.key = ''; this.life = null; this.px = this.py = 0; this.shots = 0; this.hour = 17.6; this.lt = 0; this.q = 1;
    this.mouse = matchMedia('(pointer: fine)'); this.art = new Map();
    addEventListener('resize', () => { clearTimeout(this._rz); this._rz = setTimeout(() => this.layout(true), 160); });
    // geniş ekranda imleçle hafif derinlik; dokunmatikte yok
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && this.shown) { this.px = e.clientX / innerWidth - 0.5; this.py = e.clientY / innerHeight - 0.5; } }, { passive: true });
  }
  get shown() { return !this.root.classList.contains('hidden'); }
  /* çizimin sıklığı: telefonda ekranın noktası çoktur, resim iki katta yeter */
  get dpr() { return Math.min(2, window.devicePixelRatio || 1); }
  /* info: G.saveInfo(). Eski sürümün kayıt özetinde görünüş yoktur, kayıt dosyasından okunur */
  setLife(info) {
    this.life = info || null; this.face = info && info.face; if (!info || (this.face && this.face.w !== undefined)) return;
    try { const d = JSON.parse(Platform.get(slotKey(info.slot, info.kind))), P = d.player || d.P; if (P && P.look) this.face = G.saveFace(P, d.horse, d); } catch (e) { /* kayıt okunamadı: örnek kişi çizilir */ }
  }
  /* sahneyi pencereye oturt: 16:9 resim, sağ alta dayalı (kişi hep görünür), boşluk kalmaz */
  layout(redraw) {
    if (!this.shown) return; const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const w = Math.max(W, H * 16 / 9), h = w * 9 / 16;
    this.w = w; this.el.style.width = w + 'px'; this.el.style.height = h + 'px'; const k = `${W}x${H}x${this.dpr}|${I18N.lang}`; if (redraw || k !== this._lay) { this._lay = k; this.root.classList.toggle('mm-bos', !this.sign.querySelector('.mm-bd')); this.bs = this.boardSteps(); this.person(); }
  }
  open() { this._lay = ''; this.hour = this.face && isFinite(this.face.hr) ? this.face.hr : 17.6; this.skyT = 0; this.sky();
    // yazılar Rye ile oyulur: yazı tipi inmeden çizilirse tabela iki kez çizilirdi. Gelmezse beklenmez
    const n = this.wait = (this.wait || 0) + 1, go = () => { if (n === this.wait && this.shown && !this._lay) { this.inked = true; this.layout(true); } }; this.root.classList.toggle('mm-bos', !this.sign.querySelector('.mm-bd')); this.w = 0; this.inked = false;
    if (document.fonts.check('40px Rye', 'AĞİŞÇ')) go(); else { document.fonts.load('40px Rye', 'AĞİŞÇ').then(go, go); setTimeout(go, 1500); } }

  /* oyun başladı: çizici ve ağlar bellekten iner */
  close() { this.key = this._lay = ''; if (this.live) this.live.free(); if (this.who) this.who.remove(); this.who = this.live = this.person_ = null; this.smoke = []; this.shots = 0; this.bs = null; this.art.clear(); InkModel.free(); }

  /* ---------------- tabela ---------------- */
  static get GAP() { return 0.035; }
  /* büyük harf: Türkçede i → İ. Yabancı kelimede ve adda (Online, Wiki, Quinn) i → I */
  static caps(n) { const t = n.textContent, tr = I18N.lang === 'tr' && !n.closest('.locked, #mm-wiki') && (!n.classList.contains('mm-s') || /[ğışçöüİĞŞÇÖÜ]/.test(t)); return t.toLocaleUpperCase(tr ? 'tr' : 'en'); }
  /* tabela baştan sona (sınama); menüde boardSteps karelere yayılır */
  boards() { for (const _ of this.boardSteps()) void _; this.bs = null; this.root.classList.remove('mm-bos'); }
  /* aynı ölçüdeki çizim bir kez yapılır (dil, pencere boyu değişmedikçe saklanır) */
  made(key, f) { const A = this.art; let v = A.get(key); if (!v) { v = f(); A.set(key, v); } else A.delete(key), A.set(key, v); if (A.size > 44) A.delete(A.keys().next().value); return v; }
  *boardSteps() {
    const s = this.dpr, u = parseFloat(getComputedStyle(this.sign).fontSize) / 16, put = (host, cls, w, h, ox, oy, cv) => { let c = host.querySelector(':scope > .' + cls); if (c) c.remove(); c = cv; c.className = cls; c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: ox + 'px', top: oy + 'px', width: w + 'px', height: h + 'px' }); host.prepend(c); };
    const COL = ['#87552f', '#94613a', '#7c4e2b', '#8f5a30', '#845631'], cx = document.createElement('canvas').getContext('2d'), T9 = [...this.sign.querySelectorAll('.mm-n, .mm-s'), ...this.root.querySelectorAll('#mm-wiki .mm-wb b')];
    // yazılar tahtaya büyük harfle oyulur (InkArt.carve): önce her yazının eni verilir, tahta ona göre uzar
    for (const n of T9) { const px = parseFloat(getComputedStyle(n).fontSize), t = n._cut = MenuScene.caps(n); let q = px; cx.font = px + 'px Rye'; const w = cx.measureText(t).width + [...t].length * MenuScene.GAP * px, max = n.classList.contains('mm-s') ? 15.5 * 16 * u : 1e9; if (w > max) q = Math.max(px * 0.62, px * max / w); n._px = q; n.style.width = Math.ceil(w * q / px) + 'px'; }
    let i = 0; for (const n of this.sign.querySelectorAll('.mm-board')) {
      const w = n.offsetWidth, h = n.offsetHeight; if (!w) continue; const M = 5 * u, raw = n.classList.contains('locked'), hero = n.classList.contains('mm-hero'), nx = parseFloat(getComputedStyle(n).getPropertyValue('--nx')) || 3.6;
      put(n, 'mm-bd', w + M * 2, h + M * 2, -M, -M, ((W, H, o) => this.made('t' + JSON.stringify([W, H, o]), () => InkArt.plank(W, H, o)))(Math.round((w + M * 2) * s), Math.round((h + M * 2) * s), { s: s * u, seed: i + 2, col: raw ? '#7d766a' : hero ? '#a03a24' : COL[i % COL.length], raw, cut: n.classList.contains('arrow') ? 26 : 0, nail: [(M + nx * 16 * u - 6 * u) / u, (M + nx * 16 * u + 6 * u) / u] })); i++; yield;
    }
    // Online yarım kalmış bir oymadır: ilk harfler açılmış, L yarıda, gerisi yalnız çizilmiş
    for (const n of T9) { const o = n.previousElementSibling, raw = !!n.closest('.locked'), at = [...T9].indexOf(n), k = this.made(`y${at}|${n._cut}|${n._px * s}|${raw}`, () => InkArt.carve(n._cut, n._px * s, { space: MenuScene.GAP, done: raw ? [1, 1, 0.55, 0, 0, 0] : null })), c = k.c; if (o && o.classList.contains('mm-cv')) o.remove(); c.className = 'mm-cv'; c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: n.offsetLeft - k.x / s + 'px', top: n.offsetTop + n.offsetHeight / 2 + n._px * 0.365 - k.y / s + 'px', width: c.width / s + 'px', height: c.height / s + 'px' }); n.before(c); n.classList.add('cut'); yield; }
    const P = this.sign.querySelector('.mm-post'); if (P) { const w = P.offsetWidth, h = P.offsetHeight; if (w) put(P, 'mm-bd', w, h, 0, 0, this.made(`d${w * s}|${h * s}`, () => InkArt.post(Math.round(w * s), Math.round(h * s), s * u))); yield; }
    const T = this.root.querySelector('#mm-logo'); if (T) { const px = parseFloat(getComputedStyle(T).fontSize), c = this.made('b' + Math.round(px * s), () => InkArt.title("FRONTIER'S END", Math.round(px * s))); c.setAttribute('aria-hidden', 'true'); c.style.width = c.width / s + 'px'; c.style.height = c.height / s + 'px'; const o = T.querySelector('canvas'); if (o && o !== c) o.remove(); T.append(c); yield; }
    const K = this.root.querySelector('#mm-wiki .mm-wb'); if (K) { const w = K.offsetWidth, h = K.offsetHeight, k = w / 74; if (w) put(K, 'mm-bd', w, h, 0, 0, this.made(`w${w * s}|${h * s}`, () => InkArt.plank(Math.round(w * s), Math.round(h * s), { s: s * k, seed: 9, col: '#94613a' }))); }
  }

  /* ---------------- kişi ve at ---------------- */
  static get BLANK() { return { sex: 'm', skin: '#d2a47e', hair: '#2e1e14', hairStyle: 0, beard: 6, beardLen: 0.5, hat: 'cowboy', hatCol: '#8a5f3a', coat: '#8a4a2e', outfit: 'vest', shirt: '#e6dcc4', pants: '#4a5468', eyes: '#5a4a3a', tie: 3, tieC: '#a8281f' }; }
  person() {
    const F = Object.assign({ look: MenuScene.BLANK, horse: { col: '#8a5a34', mane: '#1a1410', blaze: true }, w: 1, h: 0 }, this.face), age = Math.floor((this.life && this.life.age) || 24), key = JSON.stringify([F.look, F.horse, F.load, F.w, F.h, F.gun, F.bty, age]);
    this.box = Math.min(1100, Math.round(this.w * 0.6125 * this.dpr)); if (key === this.key) return; this.key = key; this.smoke = []; this.shots = 0;
    if (this.who) this.who.classList.remove('in');
    try { this.person_ = new MenuLife.Life(F, age); } catch (e) { this.person_ = null; console.warn('menü çizimi', e); }
  }
  /* çizici ilk gerektiğinde kurulur; kaybolursa (telefon arka planda kalınca olur) yeniden */
  canvas() {
    if (this.live && !this.live.lost) return this.live; if (this.live) { this.live.free(); this.who.remove(); }
    const c = this.who = document.createElement('canvas'); c.id = 'mm-who'; this.fx.before(c); this.live = InkLive.make(c); if (!this.live) { c.remove(); this.who = null; this.person_ = null; } return this.live;
  }

  /* ilk çizimden önce: çizici kurulur, gölgelendiriciler derlenir, ağlar ekran kartına gider; her karede bir parça */
  warm(P) {
    if (P.up) return true; const had = this.live && !this.live.lost, live = this.canvas(); if (!live || !had) return false;
    try { if (!live.ready()) return false; } catch (e) { console.warn('canlı çizim', e); live.free(); this.who.remove(); this.who = this.live = this.person_ = null; return false; }
    const q = P.wait || (P.wait = [...new Set([...P.frame(this.lt).parts, P.lit, P.dim].map(p => p.mesh))]), t = performance.now(); while (q.length && performance.now() - t < 4) live.up(q.pop());
    if (!q.length) { P.wait = null; P.up = true; live.size(this.px4(live)); } return false;
  }
  px4(live) { return Math.ceil(Math.round(live.soft ? Math.min(this.box, 560) : this.box * this.q) / 4) * 4; }

  /* ---------------- günün akışı ---------------- */
  mixDay(h) { let i = 1; while (h > MENU_DAYS[i][0]) i++; const a = MENU_DAYS[i - 1], b = MENU_DAYS[i], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); return [a[1], b[1], a[1] === b[1] ? 0 : k * k * (3 - 2 * k)]; }
  light() { const [a, b, k] = this.mixDay(this.hour), A = MENU_LIGHT[a], B = MENU_LIGHT[b], o = {}; for (const q in A) o[q] = Array.isArray(A[q]) ? A[q].map((v, i) => v + (B[q][i] - v) * k) : A[q] + (B[q] - A[q]) * k; return o; }
  /* resimler: alttaki hâl tam, sıradaki onun üstünde belirir. Yalnız gereken ikisi yüklenir */
  sky() {
    const [a, b, k] = this.mixDay(this.hour), nxt = MENU_DAYS[(MENU_DAYS.findIndex(q => q[0] > this.hour) + 1) % MENU_DAYS.length][1];
    if (!this.lay) { this.lay = {}; for (const n of ['gok', 'bulut', 'ova', 'sirt']) { this.lay[n] = {}; for (const i of this.el.querySelectorAll(`.mm-${n} img`)) { i.style.opacity = 0; this.lay[n][i.dataset.d] = i; } } }
    for (const n in this.lay) { const L = this.lay[n]; for (const d of [a, b, nxt]) if (!L[d].src) { const i = L[d]; i.src = i.dataset.src; if (i.decode) i.decode().then(() => { i._ok = 1; }, () => { i._ok = 1; }); else i._ok = 1; } const ok = a === b || k < 0.004 || (L[b]._ok && L[b].complete && L[b].naturalWidth);
      for (const d in L) { const o = d === a ? (n === 'bulut' && ok ? 1 - k * 0.9 : 1) : d === b && ok ? k : 0, v = o.toFixed(3), i = L[d]; if (i._o !== v) { i._o = v; i.style.opacity = v; i.style.visibility = o > 0.003 ? '' : 'hidden'; i.style.willChange = o > 0.003 && a !== b ? 'opacity' : ''; i.style.zIndex = d === b && a !== b ? 1 : 0; } } }
    // güneş sağdan doğar, soldan batar; ay da öyle
    const h = this.hour, q = (h - 5.5) / 13.6, m = ((h + 24 - 18.6) % 24) / 11.6, put = (e, u, x0, x1, top) => { const on = u > -0.04 && u < 1.04; e.style.visibility = on ? '' : 'hidden'; if (on) e.style.transform = `translate(${((x0 + (x1 - x0) * u) * this.w).toFixed(1)}px, ${((0.575 - Math.sin(Math.PI * clamp(u, 0, 1)) * top + (u < 0 || u > 1 ? 0.03 : 0)) * this.w * 9 / 16).toFixed(1)}px)`; };
    const [S, M] = this._sm || (this._sm = [this.el.querySelector('.mm-gunes'), this.el.querySelector('.mm-ay')]); put(S, q, 0.70, 0.355, 0.50); put(M, m, 0.74, 0.40, 0.44); const low = 1 - clamp(Math.sin(Math.PI * clamp(q, 0, 1)) * 1.9, 0, 1); S.style.setProperty('--low', low.toFixed(2)); M.style.opacity = clamp(Math.min(m, 1 - m) * 9, 0, 1).toFixed(2);
  }

  /* ---------------- duman, kor, fenerin halesi, ateşböcekleri ---------------- */
  effects(f, dt, L) {
    const c = this.fx, W = Math.round(this.box * this.q * 0.62), g = this.fg || (this.fg = c.getContext('2d')), P = this.person_, live = this.live, u = W / 49.3, t = this.lt, A = (p) => { const q = live.at(p); return [q[0] * W, q[1] * W]; }; if (c.width !== W) c.width = c.height = W; else g.clearRect(0, 0, W, W);
    const Q = this.smoke, wind = -1.1 + 0.5 * Math.sin(t * 0.37) - 3.2 * (P.gust || 0), day = 1 - L.lamp * 0.55, blob = (c) => { const s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, `rgba(${c},.85)`); r.addColorStop(0.45, `rgba(${c},.42)`); r.addColorStop(1, `rgba(${c},0)`); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return s; }, sprite = this._sp || (this._sd = blob('176,142,96'), this._sp = blob('255,255,255'));
    if (P.tip) { this.em = (this.em || 0) + dt; while (this.em > 0.075) { this.em -= 0.075; Q.push({ k: 0, p: P.tip.slice(), a: 0, s: t }); } }
    if (P.blow > 0.05) { this.eb = (this.eb || 0) + dt * 34 * P.blow; while (this.eb > 1) { this.eb--; const r = Math.random; if (r() < 0.02) continue; Q.push({ k: 1, p: f.mouth.map((v, i) => v + f.mouthD[i] * 0.5), v: f.mouthD.map((v, i) => v * (5 + r() * 9) + (r() - 0.5) * 3.4 + (i === 1 ? 0.6 : 0)), a: -r() * 0.05, r: 0.25 + r() * 0.35, s: r() * 9 }); } }
    // soğukta soluk buharı (kişi ve at), yere sürtünen ayağın tozu
    for (const [i, [p, v, k]] of (f.puff || []).entries()) { const e = this.ep || (this.ep = [0, 0]); e[i] += dt * 20 * k; while (e[i] > 1) { e[i]--; const r = Math.random; Q.push({ k: 1, l: 1.5, w: 0.55, p: p.slice(), v: v.map((q, j) => q * (3 + r() * 4) + (r() - 0.5) * 2 + (j === 1 ? 0.8 : 0)), a: 0, r: 0.25 + r() * 0.3, s: 3 + r() * 6 }); } }
    for (const [p, k] of f.dust || []) { this.ed = (this.ed || 0) + dt * 46 * k; while (this.ed > 1) { this.ed--; const r = Math.random; Q.push({ k: 1, l: 1.7, w: 0.9, d: 1, p: [p[0] + (r() - 0.5) * 1.6, p[1] + 0.2, p[2] + (r() - 0.5) * 1.2], v: [(r() - 0.6) * 7, 1 + r() * 3, (r() - 0.5) * 3], a: 0, r: 0.35 + r() * 0.5, s: 3 + r() * 6 }); } }
    for (const q of Q) { q.a += dt; if (q.k) { const d = Math.exp(-dt * 2.3); for (let i = 0; i < 3; i++) { q.v[i] *= d; q.p[i] += q.v[i] * dt; } q.p[0] += (wind + Math.sin(q.s * 5 + q.a * 2.6) * 1.3) * dt * clamp(q.a, 0, 1.4); q.p[1] += (1.4 + Math.sin(q.s * 7 + q.a * 3.1) * 1.1) * dt * clamp(q.a, 0, 1); q.r += dt * (0.7 + q.s * 0.09); } else { q.p[1] += dt * 4.3; q.p[0] += (wind * 0.55 + Math.sin(q.s * 2.7 + q.a * 2.2) * 1.5 * Math.min(1, q.a)) * dt; } }
    this.smoke = Q.filter(q => q.a < (q.l || (q.k ? 3.0 : 2.7))).slice(-150);
    // üflenen duman: yumuşak öbekler, kenarlarında kıvrım çizgileri
    g.globalCompositeOperation = 'source-over'; for (const q of this.smoke) if (q.k) { const [x, y] = A(q.p), r = q.r * u * 1.5, al = clamp(q.a / 0.12, 0, 1) * (1 - q.a / (q.l || 3)) ** 1.6 * (q.w || 1); g.globalAlpha = al * (q.d ? 0.34 : 0.17) * day; g.drawImage(q.d ? this._sd : sprite, x - r, y - r, r * 2, r * 2); }
    g.lineCap = 'round'; g.strokeStyle = L.lamp > 0.6 ? 'rgba(196,206,226,1)' : 'rgba(74,56,44,1)'; g.lineWidth = Math.max(0.7, W / 760); for (const q of this.smoke) if (q.k && q.s < 2.2) { const [x, y] = A(q.p), r = q.r * u * 0.95, a0 = q.s * 2.8 + q.a * 0.9; g.globalAlpha = clamp(q.a / 0.3, 0, 1) * (1 - q.a / 3) ** 2 * 0.34; g.beginPath(); g.arc(x, y, r, a0, a0 + 2.3); g.stroke(); }
    // koru izleyen ince iplik
    const w = this.smoke.filter(q => !q.k); for (const [wd, al, of] of [[1.5, 0.30, 0], [0.8, 0.42, 0.35]]) { for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i]; if (b.s - a.s > 0.2) continue; const A0 = A([a.p[0] + of * Math.sin(a.a * 5), a.p[1], a.p[2]]), B0 = A([b.p[0] + of * Math.sin(b.a * 5), b.p[1], b.p[2]]); g.globalAlpha = al * (1 - a.a / 2.7) * day; g.strokeStyle = L.lamp > 0.6 ? '#b9c3d8' : '#f6efe2'; g.lineWidth = (wd + a.a * 1.5) * W / 620; g.beginPath(); g.moveTo(A0[0], A0[1]); g.lineTo(B0[0], B0[1]); g.stroke(); } }
    // ışıklar
    g.globalCompositeOperation = 'lighter'; const glow = (p, r, c, al) => { const [x, y] = A(p), R = r * u, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},${al})`); q.addColorStop(0.35, `rgba(${c},${al * 0.32})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }; g.globalAlpha = 1;
    if (P.tip) glow(P.tip, 1.1 + 2.2 * P.ember, '255,120,40', 0.30 + 0.5 * P.ember); if (P.sm > 4.62 && P.sm < 7.5 && f.lamps[0]) glow(f.lamps[0].slice(0, 3), 4.2, '255,176,84', 0.42);
    if (L.lamp > 0.25) { glow(P.lamp, 10 + 0.4 * Math.sin(t * 9) * Math.sin(t * 5.3), '255,176,92', 0.40 * L.lamp); if (L.lamp > 0.9) for (let i = 0; i < 7; i++) { const b = Math.max(0, Math.sin(t * (0.9 + i * 0.13) + i * 2.1)) ** 6; if (b > 0.03) glow([-13 + i * 5.3 + 2.4 * Math.sin(t * 0.31 + i * 1.7), 2.6 + 2.2 * Math.sin(t * 0.43 + i * 2.6) + (i % 3) * 1.3, 7 + 3 * Math.sin(t * 0.27 + i)], 0.75, '206,232,120', 0.75 * b); } }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  /* kişiyi çiz; L: günün ışığı */
  shoot(dt) {
    const P = this.person_, live = this.canvas(); if (!live || !P) return; P.hr = this.hour; const L = this.light(), f = P.frame(this.lt), on = L.lamp > 0.25, lamps = f.lamps.slice(0, on ? 1 : 2); if (on) lamps.push([...P.lamp, L.lamp * (0.94 + 0.06 * Math.sin(this.lt * 11) * Math.sin(this.lt * 7.3))]); f.parts.push(on ? P.lit : P.dim);
    const size = this.px4(live), cam = { eye: [8, 17, 112], at: [8, 15.5, -4], fov: 24, near: 60, far: 200, mid: [4, 10, -4], box: 34 };
    if (!live.draw(f.parts, cam, { sun: L.sun, light: L.light, shade: L.shade, ink: L.ink, dark: L.dark, lamps, lamp: [1.05, 0.74, 0.42] }, size)) return;
    this.effects(f, dt, L); this.shots++; this.who.classList.add('in');
  }
  /* sınama ve paylaşım: o anki kişinin iki boyutlu kopyası */
  snap() { if (!this.person_ || !this.person_.ready) return null; this.shoot(0); const c = document.createElement('canvas'); c.width = c.height = this.who.width; c.getContext('2d').drawImage(this.who, 0, 0); return c; }

  update(dt) {
    this.time += dt; if (!this.w && this.inked) this.layout(true); const busy = !!this.bs; if (busy) { const t = performance.now(); do if (this.bs.next().done) { this.bs = null; this.root.classList.remove('mm-bos'); break; } while (performance.now() - t < 5); }
    const d = Math.min(dt, 0.1), P = this.person_;
    this.hour = (this.hour + d * (this.hour > 20.6 || this.hour < 4.6 ? 0.19 : 0.13)) % 24; if ((this.skyT -= d) <= 0) { this.skyT = 0.12; this.sky(); }   // bir gün üç dakikaya yakın
    if (P && !busy && !P.ready) { try { P.step(); } catch (e) { this.person_ = null; console.warn('menü çizimi', e); } }
    else if (P && P.ready && this.warm(P)) {
      this.lt += d; this.acc = (this.acc || 0) + d; const live = this.live, soft = live && live.soft, gap = soft ? 1.6 : this.mouse.matches && G.settings.gfx > 0 ? 0.0162 : 0.031;
      if (!this.shots || this.acc >= gap - 0.004) { const el = this.acc; this.acc = 0; this.shoot(Math.min(el, 0.1)); if (!soft && this.shots > 30) { this.slow = (this.slow || 0) * 0.97 + (el > Math.max(gap, 0.0166) * 1.7 ? 0.03 : 0); if (this.slow > 0.55 && this.q > 0.55) { this.q *= 0.82; this.slow = 0; } } }
    }
    if (this.mouse.matches) { this.ax = (this.ax || 0) + (this.px - (this.ax || 0)) * Math.min(1, dt * 3); const v = this.ax.toFixed(3); if (v !== this._ax) this.el.style.setProperty('--px', this._ax = v); }
  }
}
