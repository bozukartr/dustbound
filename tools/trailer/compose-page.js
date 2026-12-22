'use strict';
/* Son kare: sinema bandı (1920x1080 içinde 1920x816), yazılar, başlık, geçişler. CP.frame(k, src) JPEG döndürür. */
(() => {
  const cv = document.getElementById('c'), W = cv.width = 1920, H = cv.height = 1080, x = cv.getContext('2d'), PH = 816, PY = (H - PH) / 2, FPS = 30;
  const TXT = {
    tr: { year: "AMERİKA, 1890", a: 'BİR AT.', b: 'BİR İSİM.', c: 'BİR SİLAH.', d: 'GERİSİ SANA KALMIŞ.', date: "1 MART'TA STEAM'DE" },
    en: { year: 'AMERICA, 1890', a: 'A HORSE.', b: 'A NAME.', c: 'A GUN.', d: 'THE REST IS UP TO YOU.', date: 'ON STEAM MARCH 1' },
  };
  // [başlangıç, bitiş, yazı, x, y (resmin oranı), boy, izleme (em)]
  const CARDS = [
    [5.95, 8.75, 'year', 0.5, 0.245, 62, 0.30], [9.30, 10.92, 'a', 0.79, 0.30, 66, 0.24], [15.75, 17.30, 'b', 0.185, 0.80, 66, 0.24], [26.15, 28.05, 'c', 0.205, 0.44, 66, 0.24], [28.80, 31.10, 'd', 0.5, 0.40, 62, 0.26],
  ];
  const cl = (v) => Math.max(0, Math.min(1, v)), es = (k) => { k = cl(k); return k * k * (3 - 2 * k); }, eo = (k) => 1 - Math.pow(1 - cl(k), 3);
  const SER = '"Playfair Display SC"', RYE = '"Rye"';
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
  function title(t, L) {
    const T0 = 66.80; if (t < T0) return; const u = t - T0, c = titleLayer(), sc = 1.0 + 0.035 * (1 - Math.min(1, u / 6.4)) + 0.10 * Math.pow(1 - cl(u / 0.34), 3), al = cl(u / 0.07) * (1 - es((t - 72.1) / 0.75)), cy = PY + PH * 0.275;
    x.save(); x.globalAlpha = al; x.translate(W / 2, cy); x.scale(sc, sc); x.drawImage(c, -W / 2, -190);
    // harflerin üstünden geçen ışık
    const k = (u - 0.9) / 1.6; if (k > 0 && k < 1) { const o = document.createElement('canvas'); o.width = W; o.height = 420; const g = o.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; const X = -300 + k * (W + 600), gr = g.createLinearGradient(X - 170, 0, X + 170, 60); gr.addColorStop(0, 'rgba(255,250,230,0)'); gr.addColorStop(0.5, 'rgba(255,250,230,0.55)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 268); x.globalCompositeOperation = 'lighter'; x.drawImage(o, 0, 0, W, 268, -W / 2, -190, W, 268); x.globalCompositeOperation = 'source-over'; }
    x.restore();
    const v = es((t - 67.75) / 0.8) * (1 - es((t - 72.1) / 0.75)); if (v > 0) { const cy2 = PY + PH * 0.418, w = 520 * eo((t - 67.75) / 1.1); x.save(); x.globalAlpha = v; x.fillStyle = '#d8b068'; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 8; x.fillRect(W / 2 - w / 2 - 14, cy2 - 1, w / 2, 2); x.fillRect(W / 2 + 14, cy2 - 1, w / 2, 2); x.translate(W / 2, cy2); x.rotate(Math.PI / 4); x.fillRect(-5, -5, 10, 10); x.restore(); }
    const d = es((t - 69.22) / 0.45) * (1 - es((t - 72.35) / 0.7)); if (d > 0) { x.save(); x.globalAlpha = d; x.shadowColor = 'rgba(10,5,2,0.9)'; x.shadowBlur = 22; spaced(TXT[L].date, W / 2, PY + PH * 0.515, 60, 0.20 + (t - 69.2) * 0.006, `700 60px ${SER}`, '#fff3d6'); x.restore(); }
  }
  window.CP = {
    async ready() { await Promise.all([document.fonts.load(`700 60px ${SER}`, 'AİŞĞ1'), document.fonts.load(`150px ${RYE}`, "FRONTIER'S END"), document.fonts.load('400 60px "Old Standard TT"', '1890')]); await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + f.weight).join(', '); },
    async frame(k, src, L, q = 0.97) {
      const t = k / FPS; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
      if (src) { const im = await createImageBitmap(await (await fetch(src)).blob()); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, PY, W, PH); im.close(); }
      // geçişler: açılış, siyaha düşüş, silahın parlaması, kapanış
      const dark = (a) => { if (a > 0) { x.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; x.fillRect(0, PY, W, PH); } };
      dark(1 - es((t - 0.05) / 1.1)); if (t > 4.4 && t < 4.7) dark(es((t - 4.42) / 0.2)); if (t >= 5.28 && t < 5.7) dark(0.55 * (1 - (t - 5.28) / 0.42));
      if (t > 28.0 && t < 28.7) dark(t < 28.31 ? es((t - 28.0) / 0.3) * 0.9 : 0.9 * (1 - es((t - 28.31) / 0.39)));
      if (t > 31.1 && t < 31.9) dark(t < 31.52 ? es((t - 31.1) / 0.4) : 1 - es((t - 31.52) / 0.3));
      const fl = t >= 66.68 && t < 67.5 ? (t < 66.80 ? 0.55 + (t - 66.68) * 3.7 : Math.pow(1 - (t - 66.80) / 0.7, 2.2)) : 0; if (fl > 0) { x.fillStyle = `rgba(255,244,222,${Math.min(1, fl)})`; x.fillRect(0, PY, W, PH); }
      card(t, L); title(t, L); if (t > 72.3) { const a = es((t - 72.3) / 0.8); x.fillStyle = `rgba(0,0,0,${a})`; x.fillRect(0, 0, W, H); }
      return cv.toDataURL('image/jpeg', q);
    },
  };
})();
