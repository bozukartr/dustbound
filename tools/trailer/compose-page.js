'use strict';
/* Son kare: sinema bandı (1920x1080 içinde 1920x816), yazılar, başlık, geçişler. CP.frame(k, src) JPEG döndürür. */
(() => {
  const cv = document.getElementById('c'), W = cv.width = 1920, H = cv.height = 1080, x = cv.getContext('2d'), PH = 816, PY = (H - PH) / 2, FPS = 30;
  const TXT = {
    tr: { year: 'AMERİKA, 1890', date: '1 MART’TA ÇIKIYOR', cta: 'İSTEK LİSTENE EKLE' },
    en: { year: 'AMERICA, 1890', date: 'COMING MARCH 1', cta: 'WISHLIST NOW' },
  };
  // Valve'ın marka kılavuzundaki zorunlu satır (partner.steamgames.com/doc/marketing/branding)
  const LEGAL = '©2026 Valve Corporation. Steam and the Steam logo are trademarks and/or registered trademarks of Valve Corporation in the U.S. and/or other countries.';
  // [başlangıç, bitiş, yazı, x, y (resmin oranı), boy, izleme (em)]
  const CARDS = [[5.95, 8.80, 'year', 0.5, 0.235, 62, 0.30]];
  const cl = (v) => Math.max(0, Math.min(1, v)), es = (k) => { k = cl(k); return k * k * (3 - 2 * k); }, eo = (k) => 1 - Math.pow(1 - cl(k), 3);
  const SER = '"Playfair Display SC"', OLD = '"Old Standard TT"', RYE = '"Rye"';
  function spaced(s, cx, cy, size, tr, font, fill, g = x) {
    // rakamlar: Playfair'in rakamları alçak yazılır, büyük harflerin yanında Old Standard'ın düz rakamları (hafif kalınlaştırılmış)
    const NUM = `400 ${Math.round(size * 1.04)}px "Old Standard TT"`, isN = (c) => c >= '0' && c <= '9' && font.includes('Playfair'); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; cy += size * 0.35;
    const ws = [...s].map(c => { g.font = isN(c) ? NUM : font; return g.measureText(c).width; }), gap = size * tr; let w = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1), px = cx - w / 2;
    g.fillStyle = fill; [...s].forEach((c, i) => { g.font = isN(c) ? NUM : font; g.fillText(c, px, cy); if (isN(c)) { g.lineWidth = size * 0.045; g.lineJoin = 'round'; g.strokeStyle = fill; const sh = g.shadowColor; g.shadowColor = 'transparent'; g.strokeText(c, px, cy); g.shadowColor = sh; } px += ws[i] + gap; }); return w;
  }
  function card(t, L) {
    for (const [a, b, id, fx, fy, size, tr] of CARDS) {
      if (t < a || t > b) continue; const s = TXT[L][id], al = es((t - a) / 0.45) * es((b - t) / 0.4), k = (t - a) / (b - a), cx = W * fx, cy = PY + PH * fy;
      x.save(); x.globalAlpha = al; x.shadowColor = 'rgba(10,5,2,0.85)'; x.shadowBlur = 26; const f = `700 ${size}px ${SER}`;
      spaced(s, cx, cy, size, tr + k * 0.035, f, 'rgba(0,0,0,0.35)'); x.shadowBlur = 10; const w = spaced(s, cx, cy, size, tr + k * 0.035, f, '#f6ead0');
      const rw = (w * 0.34) * eo((t - a) / 0.9); x.shadowBlur = 6; x.fillStyle = '#d8b068'; x.fillRect(cx - rw / 2, cy + size * 0.80, rw, 2); x.restore();
    }
  }
  let ttl = null;
  function titleLayer() { // oyunun ana menüsündeki başlık: Rye, altın geçiş, koyu alt kenar
    if (ttl) return ttl; const c = document.createElement('canvas'); c.width = W; c.height = 420; const g = c.getContext('2d'), size = 158, f = `${size}px ${RYE}`, cy = 190;
    const gr = g.createLinearGradient(0, cy - size * 0.42, 0, cy + size * 0.40); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.46, '#f0dcae'); gr.addColorStop(0.54, '#c9a45c'); gr.addColorStop(1, '#e8cf98');
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 46; g.shadowOffsetY = 12; spaced("FRONTIER'S END", W / 2, cy, size, 0.035, f, '#2a1208', g); g.restore();
    for (let i = 7; i > 0; i--) spaced("FRONTIER'S END", W / 2, cy + i, size, 0.035, f, i > 5 ? '#1e0d06' : '#3a1a0e', g);
    spaced("FRONTIER'S END", W / 2, cy, size, 0.035, f, gr, g); return (ttl = c);
  }
  /* bitiş kartı: oyunun adı vurur, yukarı çekilir; altına tarih, resmî Steam logosu (kendi boşluğunda, değiştirilmeden)
     ve istek listesi çağrısı sırayla gelir */
  let steam = null;
  const T1 = 68.15, OUT = [74.85, 0.75], FXY = (f) => PY + PH * f;
  function title(t, L) {
    const T0 = 66.80; if (t < T0) return; const u = t - T0, c = titleLayer(), out = 1 - es((t - OUT[0]) / OUT[1]), mv = es((t - T1) / 1.1), al = cl(u / 0.07) * out;
    const veil = es((t - 67.6) / 1.6) * out; if (veil > 0) { const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, `rgba(10,8,16,${0.62 * veil})`); g.addColorStop(0.62, `rgba(12,8,12,${0.50 * veil})`); g.addColorStop(0.86, `rgba(10,6,6,${0.12 * veil})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, PY, W, PH); }
    const sc = (1.0 + 0.035 * (1 - Math.min(1, u / 6.4)) + 0.10 * Math.pow(1 - cl(u / 0.34), 3)) * (1 - 0.22 * mv), cy = FXY(0.300 - 0.108 * mv);
    x.save(); x.globalAlpha = al; x.translate(W / 2, cy); x.scale(sc, sc); x.drawImage(c, -W / 2, -190);
    const k = (u - 0.9) / 1.6; if (k > 0 && k < 1) { const o = document.createElement('canvas'); o.width = W; o.height = 420; const g = o.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; const X = -300 + k * (W + 600), gr = g.createLinearGradient(X - 170, 0, X + 170, 60); gr.addColorStop(0, 'rgba(255,250,230,0)'); gr.addColorStop(0.5, 'rgba(255,250,230,0.55)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 268); x.globalCompositeOperation = 'lighter'; x.drawImage(o, 0, 0, W, 268, -W / 2, -190, W, 268); x.globalCompositeOperation = 'source-over'; }
    x.restore();
    const rise = (t0, d, fn) => { const v = es((t - t0) / d) * out; if (v <= 0) return; x.save(); x.globalAlpha = v; x.translate(0, 16 * (1 - eo((t - t0) / (d * 1.4)))); fn(v); x.restore(); };
    { const v = es((t - 68.75) / 0.7) * out; if (v > 0) { const y = FXY(0.338), w = 560 * eo((t - 68.75) / 1.1); x.save(); x.globalAlpha = v; const g = (a, b) => { const q = x.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(216,176,104,0)'); q.addColorStop(1, 'rgba(216,176,104,1)'); return q; }; x.fillStyle = g(W / 2 - w / 2 - 14, W / 2 - 14); x.fillRect(W / 2 - w / 2 - 14, y - 1, w / 2, 2); x.fillStyle = g(W / 2 + 14 + w / 2, W / 2 + 14); x.fillRect(W / 2 + 14, y - 1, w / 2, 2); x.fillStyle = '#d8b068'; x.translate(W / 2, y); x.rotate(Math.PI / 4); x.fillRect(-5, -5, 10, 10); x.restore(); } }
    rise(69.20, 0.55, () => { x.shadowColor = 'rgba(8,4,2,0.9)'; x.shadowBlur = 20; spaced(TXT[L].date, W / 2, FXY(0.430), 58, 0.20, `700 58px ${SER}`, '#fff3d6'); });
    if (steam) rise(70.25, 0.55, () => { const h = 88, w = h * steam.width / steam.height; x.imageSmoothingQuality = 'high'; x.drawImage(steam, W / 2 - w / 2, FXY(0.580) - h / 2, w, h); });
    rise(71.25, 0.6, () => { const s = TXT[L].cta, size = 27, y = FXY(0.735), f = `700 ${size}px ${SER}`; x.font = f; const w = [...s].reduce((a, c) => a + x.measureText(c).width, 0) + size * 0.24 * (s.length - 1), pw = w + 92, ph = 62; x.strokeStyle = 'rgba(216,176,104,0.95)'; x.lineWidth = 2; x.fillStyle = 'rgba(14,8,6,0.42)'; x.beginPath(); x.roundRect(W / 2 - pw / 2, y - ph / 2, pw, ph, 4); x.fill(); x.stroke(); spaced(s, W / 2, y, size, 0.24, f, '#f6e3b8'); });
    { const v = es((t - 70.25) / 0.8) * out; if (v > 0) { x.save(); x.globalAlpha = 0.8 * v; x.fillStyle = '#cfc4b0'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `400 17px ${OLD}`; x.fillText(LEGAL, W / 2, PY + PH + 76); x.restore(); } }
  }
  /* anlatıcının altyazısı: resmin altındaki siyah bantta */
  function sub(t, L, V) { for (const [t0, t1, tr, en] of V || []) { if (t < t0 - 0.12 || t > t1 + 0.42) continue; const s = L === 'tr' ? tr : en; if (!s) continue; const a = es((t - t0 + 0.12) / 0.22) * es((t1 + 0.42 - t) / 0.28); x.save(); x.globalAlpha = a; x.fillStyle = '#efe6d2'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `400 37px ${OLD}`; x.fillText(s, W / 2, PY + PH + 79); x.restore(); } }
  window.CP = {
    async ready() { await Promise.all([document.fonts.load(`700 60px ${SER}`, 'AİŞĞ1'), document.fonts.load(`150px ${RYE}`, "FRONTIER'S END"), document.fonts.load('400 60px "Old Standard TT"', '1890 ğşıİÖçü…’©'), fetch('/__steam').then(r => r.ok ? r.text() : null).then(async (q) => { if (!q) return; const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q); await i.decode(); steam = i; }).catch(() => {})]); await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + f.weight).join(', ') + (steam ? ', Steam logosu' : ', STEAM LOGOSU YOK'); },
    async frame(k, src, L, V, q = 0.97) {
      const t = k / FPS; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
      if (src) { const im = await createImageBitmap(await (await fetch(src)).blob()); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, PY, W, PH); im.close(); }
      // geçişler: açılış, siyaha düşüş, silahın parlaması, kapanış
      const dark = (a) => { if (a > 0) { x.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; x.fillRect(0, PY, W, PH); } };
      dark(1 - es((t - 0.05) / 1.1)); if (t > 4.4 && t < 4.7) dark(es((t - 4.42) / 0.2)); if (t >= 5.28 && t < 5.7) dark(0.55 * (1 - (t - 5.28) / 0.42));
      if (t > 28.0 && t < 28.7) dark(t < 28.31 ? es((t - 28.0) / 0.3) * 0.9 : 0.9 * (1 - es((t - 28.31) / 0.39)));
      if (t > 31.1 && t < 31.9) dark(t < 31.52 ? es((t - 31.1) / 0.4) : 1 - es((t - 31.52) / 0.3));
      const fl = t >= 66.68 && t < 67.5 ? (t < 66.80 ? 0.55 + (t - 66.68) * 3.7 : Math.pow(1 - (t - 66.80) / 0.7, 2.2)) : 0; if (fl > 0) { x.fillStyle = `rgba(255,244,222,${Math.min(1, fl)})`; x.fillRect(0, PY, W, PH); }
      card(t, L); sub(t, L, V); title(t, L); if (t > 75.0) { const a = es((t - 75.0) / 0.7); x.fillStyle = `rgba(0,0,0,${a})`; x.fillRect(0, 0, W, H); }
      return cv.toDataURL('image/jpeg', q);
    },
  };
})();
