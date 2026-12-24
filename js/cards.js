'use strict';
/* ==========================================================
   FRONTIER'S END — oyun masası: kartlar, fişler, çuha (poker ve yirmi bir ortak)
   - Kart: { r: 1-13 (1 as), s: 0-3 (maça, kupa, sinek, karo) }. Çizimler img/icons/kart.webp tabakasından
     (tools/icons2d/kart.py): 13 sütun × 4 sıra kart; beşinci sırada kart sırtı, altı fiş, dağıtıcı düğmesi.
   - Felt: masadaki kartların kalıcı düğümleri. Oyun her değişiklikte "hangi kart nerede" listesini verir (put); yeni kart
     desteden kayarak gelir, yer değiştiren kayar, açılan döner, listeden çıkan toplanır. Pencere baştan yazılmaz.
   - Tutarlar sent (tam sayı).
   ========================================================== */
const CARD_R = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const CHIPS = [5, 25, 100, 500, 2500, 10000];   // fişlerin değeri (sent), tabakadaki sırayla

const Cards = {
  deck(n = 1) {
    const d = [];
    for (let k = 0; k < n; k++) for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ r, s });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  },
  text: c => CARD_R[c.r] + '♠♥♣♦'[c.s],
  bg: (col, row) => `background-position:${(col / 12 * 100).toFixed(3)}% ${row * 25}%`,
  face: c => Cards.bg(c.r - 1, c.s),
  html: (c, cls = '') => `<span class="gc ${cls}" style="${Cards.face(c)}" aria-label="${Cards.text(c)}"></span>`,
  chip: i => `<i class="gchip" style="${Cards.bg(i + 1, 4)}"></i>`,
  /* Tutarın fişleri: büyükten küçüğe, en çok max tane */
  chipsOf(c, max = 9) {
    const out = [];
    for (let i = CHIPS.length - 1; i >= 0 && out.length < max; i--) while (c >= CHIPS[i] && out.length < max) { out.push(i); c -= CHIPS[i]; }
    if (!out.length && c > 0) out.push(0);
    return out;
  },
  /* Fiş sütunu: aynı değerdekiler üst üste */
  pile(c, max) {
    const by = [];
    for (const i of Cards.chipsOf(c, max)) { const q = by.find(x => x.i === i); if (q) q.n++; else by.push({ i, n: 1 }); }
    return `<span class="gpile">${by.map(q => `<span style="--n:${q.n}">${Array.from({ length: q.n }, (_, k) => `<i class="gchip" style="${Cards.bg(q.i + 1, 4)};--k:${k}"></i>`).join('')}</span>`).join('')}</span>`;
  },
  money: c => fmtMoney(c / 100),
  /* Klavye ve kolda tuş simgesi; dokunmatikte düğmenin kendisi yeter */
  key: a => (Input.device === 'touch' ? '' : Input.glyph(a) + ' '),

  /* ---------------- çuha: ahşap kasa, mürekkep kontur, yünlü kumaş ---------------- */
  noise: null,
  cloth(cv, w, h, o = {}) {
    const q = Math.min(2, window.devicePixelRatio || 1); if (w < 20 || h < 20) return;
    cv.width = Math.round(w * q); cv.height = Math.round(h * q);
    const g = cv.getContext('2d'); g.scale(q, q);
    const small = h < 420, rail = o.rail || (small ? 9 : 20), R = o.r || Math.min(h * 0.3, small ? 40 : 84), INK = '#1c110a';
    const box = (d, r) => { g.beginPath(); g.roundRect(d, d, w - d * 2, h - d * 2, Math.max(2, r)); };
    // kasa
    box(2, R); g.fillStyle = '#5b351d'; g.fill(); g.save(); g.clip();
    for (let k = 0; k < 90; k++) {
      const y = h * k / 90; g.strokeStyle = k % 3 ? 'rgba(28,14,6,0.22)' : 'rgba(222,164,98,0.16)'; g.lineWidth = 0.6 + hash2(k, 3, 7) * 1.4;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 60) g.lineTo(x, y + (hash2(k, x, 9) - 0.5) * 5); g.stroke();
    }
    g.restore();
    box(2, R); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
    box(4.5, R - 2.5); g.lineWidth = 1.4; g.strokeStyle = 'rgba(240,196,130,0.34)'; g.stroke();
    // çuha
    const col = o.col || '#2f6240';
    box(rail, R - rail); g.fillStyle = col; g.fill(); g.save(); g.clip();
    const L = g.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.5, Math.max(w, h) * 0.62);
    L.addColorStop(0, 'rgba(255,236,176,0.17)'); L.addColorStop(0.5, 'rgba(255,236,176,0)'); L.addColorStop(0.5, 'rgba(6,14,8,0)'); L.addColorStop(1, 'rgba(6,14,8,0.55)'); g.fillStyle = L; g.fillRect(0, 0, w, h);
    if (!Cards.noise) {
      const n = Cards.noise = makeCanvas(160, 160), x = n.getContext('2d');
      for (let k = 0; k < 2600; k++) { const a = hash2(k, 1, 5), b = hash2(k, 2, 5), c = hash2(k, 3, 5) * TAU, l = 1.5 + hash2(k, 4, 5) * 3.5; x.strokeStyle = k % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,220,0.055)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(a * 160, b * 160); x.lineTo(a * 160 + Math.cos(c) * l, b * 160 + Math.sin(c) * l); x.stroke(); }
    }
    g.fillStyle = g.createPattern(Cards.noise, 'repeat'); g.fillRect(0, 0, w, h);
    // kasanın çuhaya düşen gölgesi: gravür taraması
    g.strokeStyle = 'rgba(12,20,10,0.42)'; g.lineWidth = 1.1; const sd = small ? 9 : 18;
    for (let x = -h; x < w + h; x += 4.2) { const l = sd * (0.7 + hash2(x | 0, 5, 3) * 0.6); g.beginPath(); g.moveTo(x, rail - 2); g.lineTo(x + l * 0.55, rail + l); g.stroke(); }
    for (let y = 0; y < h; y += 4.2) { const l = sd * (0.7 + hash2(y | 0, 6, 3) * 0.6); g.beginPath(); g.moveTo(rail - 2, y); g.lineTo(rail + l, y + l * 0.55); g.stroke(); }
    g.restore();
    box(rail, R - rail); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    const d = rail + (small ? 7 : 15); box(d, R - d); g.lineWidth = small ? 1 : 1.6; g.strokeStyle = 'rgba(231,200,120,0.42)'; g.stroke();
    if (o.art) o.art(g, w, h, small);
  },
  /* Çuhanın ortasına işlenmiş tekerlek (kart sırtındaki süs) */
  wheel(g, w, h, small, y = 0.52, k = 1) {
    const R = h * 0.2 * k, x = w / 2, cy = h * y, ring = (r, l) => { g.lineWidth = l; g.beginPath(); g.arc(x, cy, r, 0, TAU); g.stroke(); };
    g.save(); g.strokeStyle = g.fillStyle = 'rgba(231,200,120,0.16)'; ring(R, small ? 1.6 : 2.6); ring(R * 0.9, 1); ring(R * 0.3, small ? 1.4 : 2.2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = a + TAU / 24; g.lineWidth = small ? 2 : 3.6; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.32, cy + Math.sin(a) * R * 0.32); g.lineTo(x + Math.cos(a) * R * 0.89, cy + Math.sin(a) * R * 0.89); g.stroke(); g.beginPath(); g.arc(x + Math.cos(b) * R * 0.74, cy + Math.sin(b) * R * 0.74, small ? 1.6 : 2.6, 0, TAU); g.fill(); }
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = R * (i % 2 ? 0.1 : 0.23); g.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); g.restore();
  },
  /* Kemerli yazı (yirmi bir masasının kuralı) */
  arc(g, text, cx, cy, r, size, col) {
    g.save(); g.font = `${size}px 'Rye', 'IM Fell English SC', serif`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    const W = g.measureText(text).width * 1.06; let a = Math.PI / 2 + W / r / 2;
    for (const ch of text) { const cw = g.measureText(ch).width * 1.06 / r; a -= cw / 2; g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a - Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a -= cw / 2; }
    g.restore();
  },
};

/* Masadaki kartlar. put(liste): { k: kimlik, c: kart, up: yüzü açık mı, x, y: merkez (px), w: genişlik, r: derece, z, d: gecikme (ms),
   cls, on: kaldır (px), slot: tıklanan yuva } */
class Felt {
  constructor(host) {
    this.el = host.querySelector('.gt-cards'); this.host = host; this.M = new Map(); this.from = { x: 0, y: 0 };
    this.cv = host.querySelector('.gt-cloth'); this.w = this.h = 0;
  }
  /* boy değişti mi (dönen telefon, büyüyen pencere): çuha yeniden boyanır */
  fit(o) {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || (w === this.w && h === this.h)) return false;
    this.w = w; this.h = h; Cards.cloth(this.cv, w, h, o); return true;
  }
  tf(q, up) { return `translate3d(${(q.x - q.w / 2).toFixed(1)}px,${(q.y - q.w * 0.7 - (q.on || 0)).toFixed(1)}px,0) rotate(${(q.r || 0).toFixed(1)}deg)`; }
  put(list, still) {
    const seen = new Set(), fresh = []; let n = 0;
    for (const q of list) {
      seen.add(q.k);
      let e = this.M.get(q.k);
      const face = q.c && q.up ? q.c.r * 4 + q.c.s : -1;
      if (!e) {
        const d = document.createElement('div'); d.innerHTML = '<div><i></i><b></b></div>';
        e = { d, f: d.firstChild, i: d.firstChild.firstChild, face: -2 }; this.M.set(q.k, e); this.el.appendChild(d); fresh.push([e, q]);
        d.style.width = q.w.toFixed(1) + 'px'; if (!still) d.style.transform = this.tf({ ...q, x: this.from.x, y: this.from.y, r: -40, on: 0 });
      }
      e.d.className = 'gcard ' + (q.up ? 'up ' : '') + (q.cls || ''); e.d.style.zIndex = q.z || 1; e.d.style.width = q.w.toFixed(1) + 'px';
      if (q.slot !== undefined) e.d.dataset.i = q.slot;
      if (face !== e.face && face >= 0) { e.i.style.cssText = Cards.face(q.c); e.d.setAttribute('aria-label', Cards.text(q.c)); }
      e.face = face; e.q = q;
      e.d.style.transitionDelay = still || !q.d ? '' : q.d + 'ms'; e.f.style.transitionDelay = q.fd ? q.fd + 'ms' : e.d.style.transitionDelay;
    }
    if (fresh.length && !still) { void this.el.offsetWidth; for (const [, q] of fresh) if (n++ < 14) this.snd(q.d || 0); }
    if (still) this.el.classList.add('still');
    for (const q of list) this.M.get(q.k).d.style.transform = this.tf(q);
    if (still) { void this.el.offsetWidth; this.el.classList.remove('still'); }
    for (const [k, e] of this.M) if (!seen.has(k)) {
      this.M.delete(k); if (still) { e.d.remove(); continue; }
      e.d.style.transitionDelay = ''; e.d.classList.add('gone'); e.d.style.transform = this.tf({ ...e.q, x: this.w * 0.5, y: -this.h * 0.2, r: 50, on: 0 }); setTimeout(() => e.d.remove(), 380);
    }
  }
  snd(ms) { setTimeout(() => { if (this.el.isConnected) Audio_.play('card', { vol: 0.55, rate: rnd(0.94, 1.08) }); }, ms); }
  /* a → b fiş uçuşu (masanın içindeki noktalar) */
  chips(a, b, c, delay = 0) {
    if (!this.el.isConnected) return;
    const L = Cards.chipsOf(c, 5), sz = this.h < 420 ? 20 : 32;
    L.forEach((i, k) => {
      const d = document.createElement('i'); d.className = 'gchip fly'; d.style.cssText = Cards.bg(i + 1, 4) + `;width:${sz}px`; this.host.appendChild(d);
      const j = () => rnd(-sz * 0.3, sz * 0.3), at = (p, o) => ({ transform: `translate(${(p.x - sz / 2 + j()).toFixed(1)}px,${(p.y - sz / 2 + j()).toFixed(1)}px)`, opacity: o });
      const an = d.animate([at(a, 1), { ...at(b, 1), offset: 0.88 }, at(b, 0)], { duration: 430, delay: delay + k * 40, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'both' });
      an.onfinish = () => d.remove();
      if (k < 3) setTimeout(() => { if (d.isConnected) Audio_.play('chip', { vol: 0.7 }); }, delay + k * 40 + 360);
    });
  }
}

/* Rakiplerin yüzü: görünüşü masayla saklanır (eski kayıtlarda yoksa verilir) */
const gameFace = (o) => { if (!o.look) { o.look = randomLook(o.sex || (NAMES.f.includes(o.name.split(' ')[0]) ? 'f' : 'm')); o.age = rndi(24, 63); } return o; };
const drawFace = (cv, o) => { gameFace(o); try { Spr.portrait(cv.getContext('2d'), cv.width, cv.height, o.look, o.age || 40); } catch (e) { /* çizilemezse çerçeve boş kalır */ } };
