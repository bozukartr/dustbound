'use strict';
/* ==========================================================
   FRONTIER'S END — işletme donanımının çizimi ve kullanımı
   Dükkâna yerleştirilen yeni eşyalar (js/bizdata.js BIZ_EQ; nesne numaraları js/world.js O, 128 ve sonrası):
   - BizArt.draw: Klasik ve Melez için 2D resim (Spr.furn buraya yönlendirir). cx, cy karonun ortası.
   - BizArt.model: 3B modeller (js/scene3d.js furnItem). x, z karonun ortası; wz arka duvara dayanan eşyanın duvar yüzü.
   - BizFurnUse: eşyanın yanında çıkan eylemler (gramofonu çal, kolu çek, kahve iç...).
   ========================================================== */
const BizArt = {
  /* ---------------- 2D ---------------- */
  draw(g, o, cx, cy, W, i, b, h) {
    const R = (c, x, y, w, k) => { g.fillStyle = c; g.fillRect(cx + x, cy + y, w, k); }, C = (x, y, r, c) => Spr.circ(g, cx + x, cy + y, r, c), E = (x, y, a, k, c) => Spr.ell(g, cx + x, cy + y, a, k, c);
    const L = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], k) => (k ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y))); g.stroke(); };
    const sh = (w = 14) => R('rgba(0,0,0,0.26)', -w / 2, 5, w + 1, 3);
    switch (o) {
      case O.TILL:   // tezgâh parçası üstünde pirinç yazar kasa
        sh(16); R('#6a4a30', -8, 1, 16, 6); R('#9a7048', -8, -5, 16, 7); R('#b88a5a', -8, -5, 16, 1);
        R('#8a6420', -5, -11, 10, 9); R('#c89a3c', -5, -11, 10, 7); R('#e8c468', -5, -11, 10, 1.2); R('#f6efd8', -3, -9.6, 6, 2);
        for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) R(y ? '#2a2018' : '#f0e8d0', -4 + x * 2.2, -6.6 + y * 1.8, 1.4, 1.1);
        R('#5a3a1e', -5.5, -2.4, 11, 2.2); R('#e8c468', -0.8, -1.8, 1.6, 0.9); R('#7a5a24', 5, -9, 1.4, 5); C(5.7, -9.4, 1, '#e8c468');
        break;
      case O.PBOARD: // sehpalı kara tahta
        E(0, 6, 6, 1.8, 'rgba(0,0,0,0.28)'); L('#5a3a22', 1.4, [-4, 6], [-1.6, -10]); L('#5a3a22', 1.4, [4, 6], [1.6, -10]);
        R('#6e4a2c', -6, -10, 12, 13); R('#22302a', -5, -9, 10, 11); R('rgba(255,255,255,0.12)', -5, -9, 10, 1.4);
        for (const [y, w] of [[-7.4, 7], [-5, 5], [-3, 6], [-1, 4.4]]) R('#e8e6d8', -4, y, w, 0.7); for (const y of [-5, -3, -1]) R('#f0cc60', 3, y, 1.4, 0.7);
        break;
      case O.ICEBOX: // meşe buz dolabı
        sh(); R('#7a5a34', -7, -10, 14, 16); R('#a8824e', -6.4, -9.4, 12.8, 14.6); R('#c8a268', -6.4, -9.4, 12.8, 1.2);
        R('#8a683c', -5.6, -7.6, 5.4, 5); R('#8a683c', 0.4, -7.6, 5.2, 12); R('#8a683c', -5.6, -1.6, 5.4, 6); R('#b8925a', -5, -7, 4.2, 3.8); R('#b8925a', 1, -7, 4, 10.8); R('#b8925a', -5, -1, 4.2, 4.8);
        for (const [x, y] of [[-1.4, -5.4], [1, -2], [-1.4, 1]]) R('#d8dce0', x, y, 1.4, 2.2); R('#d8dce0', -5.6, -6.4, 1, 0.9); R('#d8dce0', 4.8, -5.6, 1, 0.9); R('#d8dce0', 4.8, 2.4, 1, 0.9);
        R('rgba(200,230,245,0.55)', -4, 4.9, 3, 0.8);
        break;
      case O.DRACK:  // depo rafı: sandık, çuval, fıçı
        sh(16); R('#4a321e', -8, -13, 1.6, 19); R('#4a321e', 6.4, -13, 1.6, 19); for (const y of [-7.4, -0.8, 5]) R('#7a5434', -8, y, 16, 1.6);
        R('#9a7048', -6, -12.6, 5, 5.2); R('#b88a5a', -6, -12.6, 5, 1); L('#5a3a20', 0.7, [-6, -12.6], [-1, -7.4]); E(3, -9.6, 3, 2.4, '#d8c494'); R('#8a6a3a', 2.2, -12.4, 1.6, 1);
        R('#5a7a8a', -6, -5.4, 4, 4.6); R('#7a9aaa', -6, -5.4, 4, 1); R('#9a7048', -1.4, -5.8, 6.6, 5); R('#b88a5a', -1.4, -5.8, 6.6, 1); L('#5a3a20', 0.7, [-1.4, -0.8], [5.2, -5.8]);
        C(-3.4, 2.6, 2.3, '#7a4e2a'); C(-3.4, 2.6, 1.3, '#9a6a3a'); C(2.6, 2.6, 2.3, '#7a4e2a'); C(2.6, 2.6, 1.3, '#9a6a3a');
        break;
      case O.BCRADLE: // kızakta yan yatan fıçılar
        sh(16); R('#4a321e', -8, 3, 16, 2.4); for (const [x, y, r] of [[-4, 0, 4.2], [4, 0, 4.2], [0, -6.6, 4]]) { C(x, y, r, '#3a2a1a'); C(x, y, r - 0.7, '#8a5a30'); C(x, y, r - 1.5, '#a87040'); R('#6a4424', cx * 0 + x - r + 1.4, y - 0.3, (r - 1.4) * 2, 0.6); C(x, y + 1.4, 0.8, '#d8b468'); }
        break;
      case O.BOTTLES: // aynalı şişe rafı
        sh(16); R('#3a1e10', -8, -14, 16, 20); R('#5a3018', -7.2, -13.2, 14.4, 1.4); R('#8aa0a8', -5, -11.4, 10, 9); R('rgba(255,255,255,0.35)', -4.4, -11, 3, 8);
        for (let k = 0; k < 6; k++) { const x = -6.6 + k * 2.4; R(['#6a3a1a', '#3a5a2a', '#8a7a4a', '#5a2a2a', '#c8b890', '#2a4a5a'][k], x, -7.4, 1.6, 4.4); R('rgba(255,255,255,0.4)', x + 0.2, -7.2, 0.4, 3); R('#d8c8a0', x + 0.4, -8.4, 0.8, 1); }
        R('#6a3a1e', -8, -3, 16, 1.4); for (let k = 0; k < 5; k++) { const x = -6.4 + k * 2.8; R(['#8a4a2a', '#4a6a3a', '#c8a050', '#6a2a3a', '#a8b8b0'][k], x, -0.4, 1.8, 3.4); } R('#4a2614', -8, 3, 16, 3); R('#c8a040', -8, 3, 16, 0.6);
        break;
      case O.CANDY:  // küçük tezgâhta şeker kavanozları
        sh(); R('#7a5434', -7, 0, 14, 6); R('#a07648', -7, -3, 14, 4); R('#c09668', -7, -3, 14, 0.8);
        [['#d8384a', -4.6], ['#f0c040', 0], ['#4aa06a', 4.6]].forEach(([c, x], k) => { const y = k === 1 ? -9.4 : -7.6; R('rgba(220,235,240,0.55)', x - 2, y, 4, 6.4); R(c, x - 1.6, y + 2.2, 3.2, 4); R('rgba(255,255,255,0.6)', x - 1.6, y + 0.4, 0.6, 5.4); R('#c89a3c', x - 1.6, y - 1.2, 3.2, 1.4); for (let q = 0; q < 3; q++) R('rgba(255,255,255,0.55)', x - 1 + q, y + 3 + q % 2, 0.6, 0.6); });
        break;
      case O.HUMID:  // camlı puro dolabı
        sh(12); R('#3a1c0e', -6, -12, 12, 18); R('#6a3418', -5.4, -11.4, 10.8, 1.4); R('#2a1a12', -4.6, -9.4, 9.2, 11); for (const y of [-6, -2.4, 1]) { R('#8a4a24', -4.6, y, 9.2, 0.8); for (let x = -4; x < 4; x += 1.5) R('#7a4a26', x, y - 1.4, 1.2, 1.4); }
        R('rgba(200,225,235,0.22)', -4.6, -9.4, 9.2, 11); R('rgba(255,255,255,0.3)', -4, -9, 1.2, 10); R('#c8a040', 3.6, -4.6, 0.9, 2.2); R('#5a2a14', -5.4, 3, 10.8, 2.4);
        break;
      case O.MIRROR: // yaldızlı boy aynası
        E(0, 6, 5.5, 1.7, 'rgba(0,0,0,0.28)'); L('#6a3a1e', 1.6, [-5.6, 6], [-5.6, -8]); L('#6a3a1e', 1.6, [5.6, 6], [5.6, -8]); E(0, -4, 5, 9.4, '#a87a2a'); E(0, -4, 4.2, 8.6, '#e0bc62'); E(0, -4, 3.5, 7.9, '#9ab4bc'); E(-0.6, -5, 2.2, 5.6, '#c0d4da');
        L('rgba(255,255,255,0.7)', 0.8, [-2, -2], [1.2, -8]); C(0, -13.2, 1.3, '#e0bc62');
        break;
      case O.COFFEE: // kahve ocağı: bakır güğüm ve değirmen
        sh(); R('#2a2a2e', -7, -4, 14, 10); R('#44444a', -7, -4, 14, 1.6); R('#f08030', -4.6, 1, 5, 2.4); R('#ffc868', -3.4, 1.4, 2.4, 1.2); R('#1a1a1e', 1.6, -0.6, 4, 5);
        R('#8a4a24', -5.6, -12, 6.4, 8); R('#c8743c', -5.6, -12, 6.4, 6.6); R('#eaa066', -5, -11.4, 1.2, 6); R('#a85a2c', -4.4, -13.4, 4, 1.6); R('#d8b468', 0.8, -7, 1.6, 0.8);
        R('#6a4428', 2.8, -8, 4, 4); R('#8a5a34', 2.8, -8, 4, 1); L('#c8ccd0', 0.8, [4.8, -8], [4.8, -10.4], [7, -10.4]); C(7, -10.8, 0.8, '#5a3a22');
        L('rgba(255,255,255,0.35)', 0.8, [-3.4, -14], [-2.2, -16], [-3.6, -18]);
        break;
      case O.SEWING: // ayaklı dikiş makinesi
        E(0, 6, 7, 1.8, 'rgba(0,0,0,0.28)'); L('#2a2a2e', 1.2, [-5.6, 6], [-4.2, -1], [4.2, -1], [5.6, 6]); L('#2a2a2e', 0.8, [-5, 3.4], [5, 3.4]); C(4, 2.6, 2.7, '#2a2a2e'); C(4, 2.6, 1.8, '#8a6a44'); R('#7a5434', -8, -3, 16, 2.8); R('#a07648', -8, -3, 16, 0.9);
        R('#1c1c20', -5, -8.8, 9, 2.6); R('#1c1c20', 1.8, -8.8, 2.4, 6); R('#1c1c20', -5, -8.8, 1.8, 5.4); R('#d8b050', -3, -8.2, 5, 0.6); C(5, -6.6, 1.9, '#1c1c20'); C(5, -6.6, 1, '#c8ccd0'); R('#c8ccd0', -4.5, -4, 0.7, 1.2); R('#b84a5a', -7.6, -4, 5, 1.2); R('#d8384a', -1.4, -10.4, 1.4, 1.8);
        break;
      case O.MANGLE: // merdaneli çamaşır sıkma
        sh(15); R('#5a3a22', -7, -10, 1.8, 16); R('#5a3a22', 3.4, -10, 1.8, 16); R('#5a3a22', -7, 3.4, 12, 1.8); R('#c8a878', -5.4, -8, 9, 3); R('#e0c498', -5.4, -8, 9, 0.8); R('#c8a878', -5.4, -4.6, 9, 3); R('#e0c498', -5.4, -4.6, 9, 0.8);
        R('#f0f0ea', -4, -5.6, 6, 9); R('#d0d4d4', -4, -1.4, 6, 0.8); C(6, -4, 3.4, '#3a3a40'); C(6, -4, 2.4, 'rgba(0,0,0,0)'); L('#8a8e94', 0.8, [3, -4], [9, -4]); L('#8a8e94', 0.8, [6, -7], [6, -1]); R('#8a5a34', 8, -5.4, 1.2, 2.6);
        break;
      case O.COPPER: // altı ateşli bakır çamaşır kazanı
        E(0, 6, 7, 2, 'rgba(0,0,0,0.3)'); R('#5a4a44', -6.4, 1, 12.8, 5); R('#6e5c54', -6.4, 1, 12.8, 1); R('#1a1210', -3, 2.4, 6, 3.6); R('#f08030', -2.2, 3.6, 4.4, 2.4); R('#ffd070', -1, 4.4, 2, 1.6);
        E(0, -1, 7.4, 4.6, '#7a3e1e'); E(0, -3.4, 7.4, 4, '#c8743c'); E(0, -3.8, 6, 3, '#e8f0f0'); C(-2, -4.4, 1.5, '#ffffff'); C(1.8, -3.4, 1.2, '#f8fcfc'); C(3.4, -4.6, 0.9, '#ffffff'); L('#8a6a44', 1.2, [1, -4], [6, -11]); L('rgba(255,255,255,0.35)', 0.8, [-3, -8], [-2, -10.4], [-3.4, -12.6]);
        break;
      case O.STILL:  // bakır damıtma imbiği
        E(0, 6, 8, 2, 'rgba(0,0,0,0.3)'); R('#6a5048', -7, 2, 9, 4); R('#f08030', -4, 3.4, 3, 2); E(-2.4, -1.6, 5, 4.8, '#8a4420'); E(-2.4, -2.4, 4.8, 4.2, '#c8703a'); E(-3.8, -3.6, 1.6, 2, '#eaa468'); R('#a85a2c', -4, -9, 3.2, 4); C(-2.4, -9.6, 1.9, '#c8703a');
        g.strokeStyle = '#c8703a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 2.4, cy - 10.4); g.quadraticCurveTo(cx + 4, cy - 14, cx + 5, cy - 6); g.stroke(); R('#7a5030', 2.6, -5, 5, 8.6); R('#9a6a40', 2.6, -5, 5, 1.2); for (const y of [-2.4, 0.6]) R('#3a3028', 2.6, y, 5, 0.8); R('#d8b468', 6.6, 2, 1.6, 0.8); R('#e8dcc0', 6.6, 3.6, 2, 2.4);
        break;
      case O.QUERN:  // değirmen taşları ve hunisi
        E(0, 6, 8, 2.4, 'rgba(0,0,0,0.3)'); R('#5a4028', -7, 1, 14, 5); E(0, 1.4, 7.4, 4, '#7a746a'); E(0, -0.4, 7.4, 4, '#9a948a'); E(0, -2.6, 6.6, 3.6, '#837d73'); E(0, -4, 6.6, 3.6, '#b0aaa0'); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; L('rgba(60,55,50,0.5)', 0.6, [Math.cos(a) * 1.6, -4 + Math.sin(a) * 0.9], [Math.cos(a) * 5.8, -4 + Math.sin(a) * 3.1]); }
        g.fillStyle = '#8a6238'; g.beginPath(); g.moveTo(cx - 4.6, cy - 13); g.lineTo(cx + 4.6, cy - 13); g.lineTo(cx + 1.6, cy - 6); g.lineTo(cx - 1.6, cy - 6); g.fill(); E(0, -13, 4.6, 1.5, '#d8b868'); L('#f4ecd8', 1, [4.4, 0], [7, 4]); E(6.4, 5, 2.2, 1, '#f4ecd8');
        break;
      case O.BELLOWS: // demirci körüğü
        E(0, 6, 7.4, 2, 'rgba(0,0,0,0.3)'); L('#4a321e', 1.4, [-6, 6], [-5, -8]); L('#4a321e', 1.4, [6, 6], [5, -8]); g.fillStyle = '#5a3018'; g.beginPath(); g.moveTo(cx - 8, cy); g.quadraticCurveTo(cx - 6, cy - 7, cx + 4, cy - 4.4); g.lineTo(cx + 8, cy - 1.4); g.lineTo(cx + 4, cy + 1.6); g.quadraticCurveTo(cx - 6, cy + 5, cx - 8, cy); g.fill();
        L('#8a5030', 0.9, [-6.6, -3.4], [-5.4, 3]); L('#8a5030', 0.9, [-3.6, -4.8], [-2.8, 3.4]); L('#8a5030', 0.9, [-0.4, -5], [0, 3]); R('#7a5434', -7.6, -1.2, 11, 1.4); R('#a07648', -7.6, -1.2, 11, 0.5); R('#8a8e94', 6.6, -2.2, 2.4, 1.6); L('#6a4428', 1.4, [-7, -5], [-8, -11]); R('#c8a040', -5, -5.4, 0.8, 0.8);
        break;
      case O.LATHE:  // pedallı torna
        sh(16); L('#4a321e', 1.4, [-7, 6], [-7, -3]); L('#4a321e', 1.4, [7, 6], [7, -3]); R('#7a5434', -8, -4, 16, 2.6); R('#a07648', -8, -4, 16, 0.8); C(-4, 2, 3.6, '#3a3a40'); C(-4, 2, 2.6, '#6a4a2e'); C(-4, 2, 0.9, '#c8ccd0'); L('#2a2018', 0.7, [-6, 0], [-5.4, -7]); L('#2a2018', 0.7, [-2, 0], [-3, -7]);
        R('#5a5e64', -6.4, -9, 4.4, 5); R('#8a8e94', -6.4, -9, 4.4, 1); R('#5a5e64', 5, -8.4, 2.6, 4.4); R('#d8b07a', -2, -7.8, 7, 2.2); R('#f0cc98', -2, -7.8, 7, 0.7); C(1.4, -6.7, 1.5, '#d8b07a'); R('#c8ccd0', 0.4, -5, 1, 1.4); for (let k = 0; k < 5; k++) R('#e0c088', -1 + k * 1.8, 5 + (k % 2) * 0.6, 1.1, 0.7);
        break;
      case O.HOOKS:  // asılı gövdeler
        sh(15); R('#5a3a22', -8, -14, 1.6, 20); R('#5a3a22', 6.4, -14, 1.6, 20); R('#5a5e64', -8, -13.6, 16, 1.4); R('#8a8e94', -8, -13.6, 16, 0.5);
        for (const [x, c, l] of [[-4.2, '#b8433a', 10], [0.2, '#a83830', 12], [4.4, '#c05a48', 8.6]]) { L('#c8ccd0', 0.8, [x, -12.4], [x, -10.4]); E(x, -10 + l / 2, 2, l / 2, c); R('#f0d8c8', x - 1.4, -9 + l * 0.2, 0.8, l * 0.55); R('#e8c0b0', x + 0.4, -8 + l * 0.3, 0.7, l * 0.35); }
        break;
      case O.SLOT:   // kollu makine
        sh(12); R('#5a3a22', -5, 0, 10, 6); R('#7a5434', -5, 0, 10, 1); R('#7a1a1a', -5.6, -11, 11.2, 11); R('#a82a24', -5.6, -11, 11.2, 2); R('#e0b850', -5.6, -9, 11.2, 0.7); R('#f6efd8', -4.4, -7.6, 8.8, 4); for (let k = 0; k < 3; k++) { R('#2a2018', -1.7 + k * 3, -7.6, 0.4, 4); C(-3 + k * 2.95, -5.6, 1.1, ['#c83030', '#3a7a3a', '#e0a020'][(k + Math.floor(h * 3)) % 3]); }
        R('#c8a040', -3, -2.4, 6, 1.4); R('#2a1410', -1.4, -2, 2.8, 0.6); L('#c8ccd0', 1, [5.6, -4], [7.4, -5], [7.4, -9.6]); C(7.4, -10, 1.2, '#d82a24'); C(0, -12, 1.6, '#e0b850');
        break;
      case O.DARTBOARD: { // duvarda dart tahtası (js/darts.js)
        const y = -15; C(0.6, y + 0.8, 7.2, 'rgba(0,0,0,0.3)'); C(0, y, 7, '#2b1a10'); C(0, y, 5.8, '#e6d3a6');
        for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 20; g.fillStyle = '#2a211b'; g.beginPath(); g.moveTo(cx, cy + y); g.arc(cx, cy + y, 5.8, a, a + Math.PI / 10); g.fill(); }
        g.lineWidth = 0.7; for (const [r, c] of [[5.4, '#a8321f'], [3.6, '#2f6a42']]) { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy + y, r, 0, TAU); g.stroke(); } C(0, y, 1.5, '#2f6a42'); C(0, y, 0.7, '#c23a24');
        for (const [a, d, c] of [[2, -1.6, '#b3301f'], [-2.6, 1.4, '#2c4f8c']]) { L('#d8c89a', 0.6, [a, y + d], [a + 2, y + d + 2]); R(c, a + 1.6, y + d + 1.5, 1.7, 1.7); }
        break;
      }
      case O.GRAMO:  // gramofon
        sh(12); R('#5a3a22', -5.4, 0, 10.8, 6); R('#7a5434', -5.4, 0, 10.8, 1); R('#8a5a34', -5, -4.4, 10, 4.8); R('#b07a48', -5, -4.4, 10, 1); E(0, -5, 4.4, 1.7, '#1a1a1e'); E(0, -5, 1.4, 0.6, '#c83a30'); L('#c8a040', 1.1, [2.6, -5], [4.4, -7.4], [1.6, -8]);
        g.fillStyle = '#b8862c'; g.beginPath(); g.moveTo(cx + 1.6, cy - 7.4); g.quadraticCurveTo(cx - 3, cy - 9, cx - 7, cy - 6.6); g.lineTo(cx - 5.4, cy - 16); g.quadraticCurveTo(cx - 1, cy - 11, cx + 2, cy - 9); g.fill(); E(-6.2, -11.4, 2, 5, '#e8c468'); E(-6.2, -11.4, 1.1, 3.6, '#5a3a14'); L('#e8c468', 0.8, [5.2, -2], [7.2, -2], [7.2, -0.6]);
        break;
    }
  },

  /* ---------------- 3B ---------------- */
  model(m, o, x, z, wz, rng) {
    const { C, shade, MAT, F, M4, P3 } = D3, B = (c, a, y, b, sx, sy, sz, top) => m.box(x + a, y, z + b, sx, sy, sz, typeof c === 'string' ? C(c) : c, top ? { top: C(top) } : undefined);
    const Y = (c, a, y0, b, r, h, op) => m.cyl(x + a, y0, z + b, r, h, typeof c === 'string' ? C(c) : c, Object.assign({ seg: 10 }, op));
    const solid = () => m.set({ mat: MAT.SOLID, flags: 0, bone: 0, wind: 0 }), wood = (v) => m.set({ mat: v ? MAT.PLANKV : MAT.PLANKH, flags: 0, bone: 0, wind: 0 }), fire = () => m.set({ mat: MAT.FIRE, flags: F.NOSHADOW, bone: 0 });
    const T_ = (c, p, q, r = 0.35, r2 = r) => m.tube([x + p[0], p[1], z + p[2]], [x + q[0], q[1], z + q[2]], r, r2, C(c), { seg: 6, caps: true });
    // z ekseninde yatan silindir: tekerlek, fıçı, plak
    const disc = (c, a, y, b, r, h, seg = 14) => { m.push(M4.mul(M4.translate(x + a, y, z + b), M4.rotX(Math.PI / 2))); m.cyl(0, -h / 2, 0, r, h, C(c), { seg, bottom: true }); m.pop(); };
    const zb = wz - z;   // duvara dayanan eşyada arka yüz
    solid();
    switch (o) {
      case O.TILL:
        wood(1); B('#6c4c30', 0, 5.5, 0, 8, 5.5, 4.5); solid(); B('#9a7048', 0, 11.5, 0, 8, 0.55, 5.5, '#b08254');
        B('#8a5a20', 0, 13.2, 0, 4.6, 1.3, 3.8); B('#c0903a', 0, 17, -0.8, 4.2, 2.8, 2.8, '#e0b45c'); B('#e8c878', 0, 20.6, -0.8, 3.4, 1.1, 2.2); B('#f4ecd2', 0, 20.6, 1.5, 2.6, 0.7, 0.12);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) Y(r === 2 ? '#2a2018' : '#f0e8d0', -3 + k * 1.5, 15 + r * 1.1, 2.6 - r * 0.45, 0.42, 0.5, { seg: 6 });
        B('#e0b45c', 0, 13.1, 3.9, 0.9, 0.35, 0.2); T_('#c8ccd0', [4.4, 16, 0], [6, 17.6, 0.6], 0.25); T_('#c8ccd0', [6, 17.6, 0.6], [6, 15.4, 1.6], 0.25); Y('#3a2416', 6, 14.8, 1.8, 0.5, 1.1, { seg: 6 });
        break;
      case O.PBOARD:
        for (const s of [-1, 1]) { T_('#5a3a22', [s * 5, 0, 2.6], [s * 3.6, 23, -1], 0.5); } T_('#5a3a22', [0, 0, -5], [0, 21, -1.4], 0.5);
        m.push(M4.mul(M4.translate(x, 14, z + 0.9), M4.rotX(-0.16))); m.box(0, 0, 0, 6.6, 8, 0.5, C('#6e4a2c')); m.box(0, 0, 0.45, 5.7, 7.1, 0.2, C('#24322c'));
        for (const [y, w] of [[5, 4.4], [2.4, 3.2], [0, 3.8], [-2.4, 2.8], [-4.8, 3.4]]) { m.box(-1 - (4.4 - w) * 0.5, y, 0.7, w, 0.28, 0.05, C('#e8e6d8')); if (y < 5) m.box(4.4, y, 0.7, 0.7, 0.28, 0.05, C('#f0cc60')); } m.pop();
        break;
      case O.ICEBOX:
        wood(1); m.box(x, 13, wz + 5.4, 7, 12, 5, C('#a8824e'), { top: C('#c8a268') }); solid(); m.box(x, 1, wz + 5.4, 6.6, 1, 4.6, C('#5a4024'));
        for (const [a, y, w, h] of [[-3.5, 19.4, 2.9, 4.4], [-3.5, 8.6, 2.9, 5.4], [3.4, 14, 3, 10]]) { m.box(x + a, y, wz + 10.5, w, h, 0.3, C('#8a683c')); m.box(x + a, y, wz + 10.8, w - 0.7, h - 0.7, 0.15, C('#b8925a')); m.box(x + a + (a < 0 ? w - 0.6 : -w + 0.6), y, wz + 11.1, 0.35, 1.2, 0.3, C('#dfe3e6')); m.box(x + a - (a < 0 ? w - 0.4 : -w + 0.4), y + h * 0.6, wz + 11, 0.5, 0.4, 0.2, C('#dfe3e6')); }
        break;
      case O.DRACK: {
        wood(1); for (const a of [-7.4, 7.4]) for (const b of [zb + 1, zb + 9]) B('#4a321e', a, 14, b, 0.6, 14, 0.6);
        wood(); for (const y of [2, 11, 20]) B('#7a5434', 0, y, zb + 5, 7.8, 0.5, 4.8);
        P3.crate(m, x - 3.4, 2.5, wz + 5, 3.2, '#9a6e40'); P3.crate(m, x + 3.6, 11.5, wz + 5, 3, '#8a7a52'); P3.crate(m, x - 2.6, 20.5, wz + 5, 3, '#9a6e40');
        m.set({ mat: MAT.CLOTH }); m.ell(x - 3.6, 13.8, wz + 5, 3, 2.4, 3, C('#d8c494'), { nu: 9, nv: 6 }); m.ell(x + 4, 22.6, wz + 5, 2.8, 2.2, 2.8, C('#c0a878'), { nu: 9, nv: 6 }); m.set({ mat: MAT.PLANKV }); Y('#7a4e2a', 4, 2.5, zb + 5, 2.8, 6, { topCol: C('#9a6a3a') });
        break;
      }
      case O.BCRADLE:
        wood(); B('#4a321e', 0, 1.2, -4, 7.8, 0.7, 0.8); B('#4a321e', 0, 1.2, 4, 7.8, 0.7, 0.8);
        for (const [a, y] of [[-3.9, 5.6], [3.9, 5.6], [0, 12.4]]) { m.set({ mat: MAT.PLANKV }); disc('#8a5a30', a, y, 0, 3.7, 10.4); m.set({ mat: MAT.SOLID }); for (const b of [-3.6, 3.6]) disc('#2e2a26', a, y, b, 3.86, 0.8); disc('#a87040', a, y, 5.2, 3, 0.2); T_('#d8b468', [a, y - 1.6, 5.2], [a, y - 1.6, 6.8], 0.45); }
        break;
      case O.BOTTLES: {
        wood(1); m.box(x, 6, wz + 3, 7.8, 6, 3, C('#3a1e10'), { top: C('#5a3018') }); m.box(x, 21, wz + 0.8, 7.8, 9.4, 0.8, C('#3a1e10')); solid(); m.box(x, 21, wz + 1.7, 5.4, 7.4, 0.15, C('#a4bac2')); m.box(x, 31, wz + 1.6, 8.2, 0.9, 1.6, C('#5a3018')); m.box(x, 12.4, wz + 6.1, 7.8, 0.35, 0.3, C('#c8a040'));
        const co = ['#6a3a1a', '#3a5a2a', '#8a7a4a', '#5a2a2a', '#c8b890', '#2a4a5a'];
        for (const y of [12.6, 19.8]) { if (y > 13) m.box(x, y - 0.4, wz + 2.8, 7.6, 0.35, 1.5, C('#5a3018')); for (let k = 0; k < 7; k++) { const h = 3 + rng() * 1.6, c = C(co[Math.floor(rng() * 6)]), a = x - 6.4 + k * 2.13; m.cyl(a, y, wz + 3, 0.78, h, c, { seg: 6 }); m.cyl(a, y + h, wz + 3, 0.3, 1.2, c, { seg: 5 }); } }
        break;
      }
      case O.CANDY:
        wood(1); B('#7a5434', 0, 4.6, 0, 6.8, 4.6, 4.4); solid(); B('#a07648', 0, 9.6, 0, 7.4, 0.5, 5, '#b88a58');
        [['#d8384a', -4.4, 0.6], ['#f0c040', 0, -1.6], ['#4aa06a', 4.4, 0.6], ['#e88ab0', -1.8, 2.8], ['#6a4ab0', 2.4, 3]].forEach(([c, a, b], k) => { const r = k < 3 ? 1.9 : 1.3, h = k < 3 ? 5 : 3.2; Y('#dbe8ec', a, 10.1, b, r, h, { topCol: C('#eef6f8') }); Y(c, a, 10.3, b, r + 0.06, h * 0.68, { seg: 10 }); Y('#c89a3c', a, 10.1 + h, b, r * 0.86, 0.8); });
        break;
      case O.HUMID:
        wood(1); m.box(x, 13, wz + 3.6, 6.4, 13, 3.4, C('#4a2412'), { top: C('#6a3418') }); solid(); m.box(x, 15.6, wz + 7.05, 4.8, 8.4, 0.12, C('#241610')); for (const y of [9.4, 14, 18.6]) { m.box(x, y, wz + 7.3, 4.8, 0.3, 0.3, C('#8a4a24')); for (let k = -3; k <= 3; k++) m.box(x + k * 1.3, y + 0.9, wz + 7.3, 0.5, 0.5, 0.35, C(k % 2 ? '#7a4a26' : '#8a5a30')); }
        m.box(x, 15.6, wz + 7.6, 0.25, 8.4, 0.15, C('#c8a040')); m.box(x + 1, 14, wz + 7.8, 0.3, 1.1, 0.25, C('#e0bc62')); m.box(x, 26.4, wz + 3.8, 6.9, 0.6, 3.9, C('#6a3418'));
        break;
      case O.MIRROR:
        for (const s of [-1, 1]) { B('#6a3a1e', s * 5.4, 11, 0, 0.55, 11, 0.55); B('#6a3a1e', s * 5.4, 0.7, 0, 0.7, 0.7, 3); Y('#c8a040', s * 5.4, 22, 0, 0.8, 1.2, { seg: 6 }); } B('#6a3a1e', 0, 2.6, 0, 5.2, 0.5, 0.5);
        m.push(M4.mul(M4.translate(x, 14, z), M4.mul(M4.rotX(Math.PI / 2 - 0.1), M4.scale ? M4.scale(1, 1, 2.1) : M4.translate(0, 0, 0)))); m.cyl(0, -0.4, 0, 4.7, 0.8, C('#d0a448'), { seg: 20, bottom: true }); m.cyl(0, 0.42, 0, 4, 0.1, C('#b4ccd4'), { seg: 20 }); m.pop();
        break;
      case O.COFFEE:
        B('#26262a', 0, 5.6, 0, 6.8, 4.6, 5, '#3c3c42'); for (const [a, b] of [[-5.6, -4], [5.6, -4], [-5.6, 4], [5.6, 4]]) B('#26262a', a, 0.6, b, 0.6, 0.6, 0.6); fire(); B('#f08030', -2.4, 5, 5.06, 2.4, 1.3, 0.08); solid(); B('#3c3c42', 3.4, 5.4, 5.1, 2.2, 3, 0.15);
        Y('#c8743c', -2.8, 10.3, -0.4, 3, 7, { r2: 2.6, topCol: C('#a85a2c') }); Y('#c8743c', -2.8, 17.3, -0.4, 1.6, 1.3); Y('#d8b468', -2.8, 18.6, -0.4, 0.5, 0.7, { seg: 6 }); T_('#d8b468', [-2.8, 12, 2.4], [-2.8, 11.6, 4], 0.45); Y('#26262a', 5, 10.2, -3.4, 1.2, 17, { seg: 8 });
        B('#7a5030', 3.6, 12.2, 1.6, 2, 2, 2); Y('#c8a040', 3.6, 14.2, 1.6, 1.6, 1.1); T_('#c8ccd0', [3.6, 15.2, 1.6], [6.2, 15.8, 1.6], 0.22); Y('#3a2416', 6.2, 15.8, 1.6, 0.45, 1, { seg: 6 });
        break;
      case O.SEWING:
        for (const s of [-1, 1]) { T_('#26262a', [s * 6, 0, -2.6], [s * 4.6, 9, 0], 0.4); T_('#26262a', [s * 6, 0, 2.6], [s * 4.6, 9, 0], 0.4); T_('#26262a', [s * 6, 0.4, -2.6], [s * 6, 0.4, 2.6], 0.4); } B('#26262a', 0, 1.6, 0.8, 3.4, 0.25, 2); disc('#26262a', 4.4, 5, -1.6, 3.4, 0.6); disc('#8a6a44', 4.4, 5, -1.2, 2.4, 0.4);
        B('#7a5434', 0, 9.6, 0, 8, 0.6, 4.2, '#a07648'); B('#1c1c20', -0.4, 10.6, 0, 5, 0.4, 1.5); B('#1c1c20', 3, 13, 0, 1, 2.4, 1); B('#1c1c20', -0.8, 15, 0, 4.4, 0.8, 0.9); B('#1c1c20', -4.4, 13.4, 0, 0.7, 1.8, 0.7); Y('#d8dce0', -4.4, 10.8, 0, 0.14, 1.4, { seg: 4 }); B('#d8b050', -0.8, 15, 0.92, 3, 0.25, 0.05); disc('#1c1c20', 4.9, 14, 0, 1.9, 0.5); Y('#d8384a', 1.4, 15.8, 0, 0.5, 1.5, { seg: 6 });
        m.set({ mat: MAT.CLOTH }); B('#b84a5a', -5.6, 10.6, 1, 2.2, 0.35, 2.6); B('#c85a6a', -5.4, 8.4, 4.3, 1.8, 2, 0.2);
        break;
      case O.MANGLE:
        wood(); for (const s of [-1, 1]) { B('#5a3a22', s * 5.6, 10, 0, 0.8, 10, 1.4); B('#5a3a22', s * 5.6, 0.8, 0, 0.9, 0.8, 4); } B('#5a3a22', 0, 19.4, 0, 6, 0.7, 1.4); B('#5a3a22', 0, 5, 0, 5, 0.6, 1);
        solid(); for (const y of [12, 15.2]) { m.push(M4.mul(M4.translate(x, y, z), M4.rotZ(Math.PI / 2))); m.cyl(0, -4.8, 0, 1.5, 9.6, C('#d0b080'), { seg: 10, bottom: true }); m.pop(); }
        m.push(M4.mul(M4.translate(x + 7.4, 13.6, z), M4.rotZ(Math.PI / 2))); m.cyl(0, -0.4, 0, 4, 0.8, C('#3a3a40'), { seg: 14, bottom: true }); m.cyl(0, -0.6, 0, 2.9, 1.2, C('#6a6e74'), { seg: 14, bottom: true }); m.pop(); T_('#8a5a34', [7.6, 16.4, 0], [9.6, 16.4, 0], 0.5);
        m.set({ mat: MAT.CLOTH }); B('#f0f0ea', 0, 9, 1.9, 3.6, 4.6, 0.25); B('#e4e8e6', 0, 17.6, -1.6, 3.6, 2.4, 0.25); solid(); Y('#8a5a30', 0, 0, 3.4, 3.4, 4, { topCol: C('#a8d0dc') });
        break;
      case O.COPPER:
        m.set({ mat: MAT.BRICK }); Y('#6e5048', 0, 0, 0, 6.8, 7, { seg: 12 }); solid(); B('#14100e', 0, 3, 6.6, 2.4, 2.4, 0.3); fire(); B('#f08030', 0, 2.4, 6.95, 1.8, 1.5, 0.08); solid(); Y('#b8622e', 0, 7, 0, 5.8, 6, { seg: 14, r2: 6.8 }); Y('#d8854a', 0, 13, 0, 7, 0.7, { seg: 14, topCol: C('#eaf4f4') });
        for (const [a, b, r] of [[-2, 1, 1.7], [2, -1.6, 1.4], [1.6, 2.2, 1.1], [-2.6, -2.4, 1.2]]) m.ell(x + a, 13.9, z + b, r, r * 0.6, r, C('#fbffff'), { nu: 7, nv: 4 }); T_('#8a6a44', [1, 11, 0], [4.6, 23, -2], 0.45);
        break;
      case O.STILL:
        m.set({ mat: MAT.BRICK }); B('#6e5048', -3, 2, 0, 4.6, 2, 4.4); fire(); B('#f08030', -3, 1.8, 4.45, 1.6, 1.1, 0.08); solid(); m.ell(x - 3, 8.6, z, 4.6, 5, 4.6, C('#c8703a'), { nu: 14, nv: 9 }); Y('#d8854a', -3, 12.6, 0, 1.9, 4.4, { r2: 1.3 }); m.ell(x - 3, 18, z, 2, 1.9, 2, C('#c8703a'), { nu: 10, nv: 6 });
        for (const [p, q] of [[[-3, 19, 0], [0.4, 21.6, 0]], [[0.4, 21.6, 0], [4, 19, 0]], [[4, 19, 0], [4.8, 12.6, 0]]]) T_('#d8854a', p, q, 0.65); m.set({ mat: MAT.PLANKV }); Y('#7a5030', 4.8, 0, 0, 2.9, 12, { topCol: C('#8ab0b8') }); solid(); for (const y of [2.4, 9]) Y('#2e2a26', 4.8, y, 0, 3.05, 0.7); T_('#d8b468', [4.8, 3.4, 2.8], [4.8, 3, 4.6], 0.4); Y('#e8dcc0', 4.8, 0, 5.4, 1.2, 2.2, { seg: 8 });
        break;
      case O.QUERN:
        wood(); B('#5a4028', 0, 3, 0, 7.2, 3, 6.6); m.set({ mat: MAT.STONE }); Y('#8e887e', 0, 6, 0, 6.9, 2.6, { seg: 18 }); Y('#a8a298', 0, 8.9, 0, 6.6, 2.8, { seg: 18, topCol: C('#bcb6ac') }); wood(1); for (const s of [-1, 1]) B('#5a4028', s * 6.8, 13, 0, 0.5, 7, 0.5); B('#5a4028', 0, 19, 0, 7, 0.5, 0.6);
        Y('#8a6238', 0, 13, 0, 1.4, 7, { seg: 4, r2: 5 }); m.set({ mat: MAT.STRAW }); Y('#d8b868', 0, 19.6, 0, 4.2, 0.6, { seg: 4, r2: 3 }); m.set({ mat: MAT.CLOTH }); m.ell(x + 5.6, 1.6, z + 6.4, 2.6, 1.8, 2, C('#f4ecd8'), { nu: 9, nv: 5 });
        break;
      case O.BELLOWS:
        wood(1); for (const s of [-1, 1]) for (const b of [-3, 3]) B('#4a321e', s * 5, 5, b, 0.6, 5, 0.6); wood(); B('#7a5434', -0.8, 10, 0, 6, 0.5, 3.6); m.set({ mat: MAT.CLOTH }); for (let k = 0; k < 4; k++) m.box(x - 1.2 + k * 0.3, 11.2 + k * 1.1, z, 5.4 - k * 0.3, 0.5, 3.3 - k * 0.1, C(k % 2 ? '#5a3018' : '#6e3e22'));
        wood(); m.push(M4.mul(M4.translate(x - 1, 15.6, z), M4.rotZ(-0.12))); m.box(0, 0, 0, 5.8, 0.5, 3.5, C('#8a6240')); m.pop(); solid(); T_('#8a8e94', [5, 11, 0], [8, 10.4, 0], 1, 0.55); T_('#6a4428', [-6, 15, 0], [-7.4, 21, 0], 0.5); Y('#c8a040', -7.4, 21, 0, 0.7, 0.9, { seg: 6 });
        break;
      case O.LATHE:
        wood(1); for (const s of [-1, 1]) for (const b of [-2.6, 2.6]) B('#4a321e', s * 7, 5, b, 0.6, 5, 0.6); wood(); B('#7a5434', 0, 10.4, 0, 8, 0.7, 3.4, '#a07648'); solid(); disc('#3a3a40', -4, 5, -0.6, 4, 0.9); disc('#6a4a2e', -4, 5, -0.6, 3, 1.1); T_('#2a2018', [-7.4, 5.4, -0.6], [-5.6, 13.6, -0.6], 0.16); T_('#2a2018', [-0.6, 5.4, -0.6], [-3.4, 13.6, -0.6], 0.16);
        B('#5a5e64', -4.6, 13, 0, 1.9, 2.2, 1.6, '#8a8e94'); disc('#8a8e94', -4.5, 13.8, -0.6, 1.2, 3.8, 10); B('#5a5e64', 6, 12.6, 0, 1.1, 1.8, 1.4); m.push(M4.mul(M4.translate(x + 1.2, 13.8, z), M4.rotZ(Math.PI / 2))); m.cyl(0, -4, 0, 1, 8, C('#d8b07a'), { seg: 9, bottom: true }); m.cyl(0, -1, 0, 1.6, 1.4, C('#e0bc88'), { seg: 9, bottom: true }); m.pop();
        B('#26262a', 1, 1, 1.4, 4.6, 0.3, 1.6); m.set({ mat: MAT.STRAW }); for (let k = 0; k < 5; k++) m.ell(x - 1 + rng() * 6, 0.4, z + 3 + rng() * 3, 0.9, 0.4, 0.6, C('#e0c088'), { nu: 5, nv: 3 });
        break;
      case O.HOOKS:
        wood(1); for (const s of [-1, 1]) B('#5a3a22', s * 7.2, 14, zb + 4, 0.7, 14, 0.7); solid(); T_('#6a6e74', [-7.4, 27, zb + 4], [7.4, 27, zb + 4], 0.55);
        for (const [a, c, h] of [[-4.6, '#b04038', 5.4], [0, '#a03630', 6.6], [4.6, '#bc5646', 4.8]]) { T_('#c8ccd0', [a, 27, zb + 4], [a, 24, zb + 4], 0.22); m.ell(x + a, 23.6 - h, wz + 4, 1.9, h, 1.5, C(c), { nu: 9, nv: 8 }); m.box(x + a, 23.6 - h, wz + 5.3, 0.35, h * 0.6, 0.2, C('#f0d8c8')); }
        break;
      case O.SLOT:
        wood(1); B('#5a3a22', 0, 5, 0, 4.6, 5, 4.2, '#7a5434'); solid(); B('#8a1e1c', 0, 15, 0, 5, 5, 3.6, '#a82a24'); B('#e0b850', 0, 12, 3.65, 4.6, 0.25, 0.1); B('#f6efd8', 0, 16, 3.7, 3.9, 1.8, 0.1); for (let k = -1; k <= 1; k++) { B('#2a2018', k * 2.6 + 1.3, 16, 3.82, 0.12, 1.8, 0.05); B(['#c83030', '#3a7a3a', '#e0a020'][Math.floor(rng() * 3)], k * 2.6, 16, 3.85, 0.8, 0.8, 0.06); } B('#c8a040', 0, 11, 4.4, 2.6, 0.35, 0.9);
        m.ell(x, 20.4, z, 3, 1.6, 2, C('#e0b850'), { nu: 10, nv: 5 }); T_('#c8ccd0', [5, 14, 0], [6.8, 14.6, 0], 0.4); T_('#c8ccd0', [6.8, 14.6, 0], [6.8, 20, 0.6], 0.35); m.ell(x + 6.8, 20.8, z + 0.6, 1, 1, 1, C('#d82a24'), { nu: 8, nv: 6 });
        break;
      case O.DARTBOARD: {
        const y = 17.5, w = zb; disc('#2b1a10', 0, y, w + 0.75, 6.6, 1.5, 24); disc('#e6d3a6', 0, y, w + 1.6, 5.5, 0.3, 24);
        for (let k = 0; k < 10; k++) for (const [r, h] of [[1.7, 0.32], [2.9, 0.52], [4.1, 0.74], [5, 0.86]]) { const a = k * Math.PI / 5; m.push(M4.mul(M4.translate(x + Math.sin(a) * r, y + Math.cos(a) * r, wz + 1.82), M4.rotZ(-a))); m.box(0, 0, 0, h, 0.62, 0.06, C('#2a211b')); m.pop(); }
        for (let k = 0; k < 20; k++) { const a = (k + 0.5) * Math.PI / 10; for (const [r, l] of [[5.25, 0.8], [3.4, 0.52]]) { m.push(M4.mul(M4.translate(x + Math.sin(a) * r, y + Math.cos(a) * r, wz + 1.9), M4.rotZ(-a))); m.box(0, 0, 0, l, 0.22, 0.06, C(k % 2 ? '#a8321f' : '#2f6a42')); m.pop(); } }
        disc('#2f6a42', 0, y, w + 1.95, 1, 0.2, 12); disc('#c23a24', 0, y, w + 2.05, 0.5, 0.2, 10);
        for (const [a, b, c] of [[1.7, 1.4, '#b3301f'], [-2.4, -1.1, '#2c4f8c'], [0.4, 3.3, '#b3301f']]) { T_('#c89a3c', [a, y + b, w + 1.9], [a + 0.5, y + b - 0.5, w + 4], 0.2); B(c, a + 0.75, y + b - 0.75, w + 4.7, 0.7, 0.1, 0.8); B(c, a + 0.75, y + b - 0.75, w + 4.7, 0.1, 0.7, 0.8); }
        break;
      }
      case O.GRAMO:
        wood(1); B('#5a3a22', 0, 4.4, 0, 5, 4.4, 4.2, '#7a5434'); solid(); B('#8a5a34', 0, 10.6, 0, 4.6, 1.8, 4, '#a87448'); Y('#1a1a1e', 0, 12.4, 0.4, 3.4, 0.35, { seg: 16 }); Y('#c83a30', 0, 12.75, 0.4, 1, 0.1, { seg: 10 }); T_('#c8a040', [2, 13.2, 1.2], [3.6, 14.4, -2.6], 0.35); T_('#c8a040', [3.6, 14.4, -2.6], [2, 17, -3], 0.5, 0.7);
        m.push(M4.mul(M4.translate(x + 2, 17, z - 3), M4.mul(M4.rotZ(0.85), M4.rotX(0.35)))); m.cyl(0, 0, 0, 0.7, 5, C('#c8962e'), { seg: 12, r2: 2.2, top: false }); m.cyl(0, 5, 0, 2.2, 3.4, C('#e0b44c'), { seg: 12, r2: 4.8, top: false }); m.cyl(0, 7.6, 0, 3.9, 0.1, C('#4a3010'), { seg: 12 }); m.pop(); T_('#c8ccd0', [4.6, 10.6, 0], [6.4, 10.6, 0], 0.25); T_('#c8ccd0', [6.4, 10.6, 0], [6.4, 9, 0], 0.25);
        break;
    }
    solid();
  },
};

/* Dükkândaki yeni eşyaların yanında yapılabilenler (js/systems.js furnActions) */
const BizFurnUse = {
  bizFurnActs(b, o, i) {
    const z = this.bizOf(b), k = BIZ_O[o];
    if (!k) return null;
    const E = BIZ_EQ[k], P = this.player, acts = [], w = z && z.wear[k] !== undefined ? z.wear[k] : 100, own = !!z;
    if (w > 0) {
      if (o === O.GRAMO) acts.push({ n: Tr('Plak Çal'), fn: () => this.gramoPlay(b) });
      if (o === O.COFFEE) acts.push({ n: own ? Tr('Bir Fincan Kahve İç') : Tr`Bir Fincan Kahve İç (${fmtMoney(0.1)})`, fn: () => { if (!own && !this.spend(0.1)) return; P.thirst = Math.min(100, P.thirst + 14); P.energy = Math.min(100, P.energy + 8); P.warmBuff = Math.max(P.warmBuff, 45); this.advanceClock(5); UI.feed(Tr('☕ Sıcacık, dumanı tüten bir kahve içtin.')); } });
      if (o === O.SLOT) acts.push({ n: Tr`Kolu Çek (${fmtMoney(0.1)})`, fn: () => this.slotPull(b, z) });
      if (o === O.MIRROR) acts.push({ n: Tr('Aynaya Bak'), fn: () => UI.feed(P.clean < 35 ? Tr('Aynadaki yüz toz toprak içinde. Bir yıkansan fena olmaz.') : pick([Tr('Şapkanı düzelttin. Hiç fena değil.'), Tr('Aynadaki kovboy sana göz kırptı.')])) });
    }
    if (own && w < 80) acts.push({ n: Tr`Onart (${fmtMoney(this.bizRepairCost(z, k))})`, fn: () => this.bizEqFix(z, k) });
    if (own) acts.push({ n: Tr('Dükkânı Döşe'), fn: () => this.bizDecoStart(z) });
    return acts.length ? { label: E.n + (w <= 0 ? ` (${Tr('bozuk')})` : ''), acts } : null;
  },
  /* Gramofon: kısa bir ezgi; içerideki müşteriler neşelenir */
  gramoPlay(b) {
    Audio_.pianoHold = 5;
    const sc = [294, 330, 370, 392, 440, 494, 554, 587], T_ = pick([[0, 2, 4, 5, 4, 2, 4, 0, 1, 3, 5, 3, 2, 1, 0], [4, 4, 5, 7, 5, 4, 2, 2, 4, 5, 4, 2, 0]]);
    T_.forEach((n, k) => setTimeout(() => { Audio_.pluck(sc[n], 0.09); if (k % 2 === 0) Audio_.pluck(sc[n] / 2, 0.06); }, k * 210));
    UI.feed(Tr('🎵 Plak cızırdadı, borudan bir ezgi yayıldı.'));
    for (const e of this.ents) if (e.kind === 'npc' && !e.dead && this.world.buildingAtPx(e.x, e.y) === b && this.setAnim && !e.anim && e.state !== 'sit' && chance(0.6)) this.setAnim(e, 'gesture', 2);
  },
  /* Kollu makine: 10 sent; kazanç tablosu kasanın lehine. Kendi makinende giren para kasaya gider */
  slotPull(b, z) {
    if (!this.spend(0.1)) return;
    const r = Math.random(), w = r < 0.004 ? 5 : r < 0.02 ? 1 : r < 0.09 ? 0.4 : r < 0.24 ? 0.2 : 0, S = ['🍒', '🔔', '🍋', '⭐', '7'];
    if (z) { z.cash = Math.max(0, z.cash + 0.1 - w); }
    Audio_.ui('pick'); setTimeout(() => Audio_.ui(w ? 'cash' : 'back'), 420);
    if (w) { this.player.money += w; UI.feed(w >= 1 ? Tr`🎰 Üç çark yan yana durdu! ${fmtMoney(w)} kazandın.` : Tr`🎰 Birkaç bozukluk düştü: ${fmtMoney(w)}.`, 'money'); } else UI.feed(pick([Tr('🎰 Çarklar döndü, döndü... Hiçbir şey.'), Tr('🎰 Bir çark kala kaçtı.'), Tr('🎰 Makine yuttu.')]));
    this.stat('slots', 1);
  },
};

/* ---------------- dükkânı döşeme ----------------
   Evin döşeme kipiyle aynı (js/homestead.js; G.homeEdit.biz): plan z.plan'da, depodaki eşya z.store'da. Tezgâh, bar, masa
   gibi demirbaşlar yerinde kalır; çalışanın yeri ('@' ya da plan.at) ve arka ofisin kapısı hep ulaşılır kalmalıdır. */
const BIZ_O = {};
for (const k in BIZ_EQ) if (INT_KEY[k] >= O.TILL) BIZ_O[INT_KEY[k]] = k;
const BIZ_TALL = 'γδζθκξσsiOk';   // arkasındaki karoyu örten yüksek eşyalar
const BizDeco = {
  /* Düzenlenebilir plan: ilk seferde dükkânın dünyadaki gerçek düzeninden kopyalanır (tezgâhın arkasına açılan geçit gibi
     plandan sonra kaldırılan eşyalar da boş sayılır) */
  bizPlan(z, b) {
    const w = b.w - 2, F = b.h - 2, W = this.world;
    if (!z.plan) {
      const p = planOfB(b) || { m: [] };
      z.plan = { m: Array.from({ length: F }, (_, r) => ((p.m[r] || '') + '.'.repeat(w)).slice(0, w)), rug: (p.rug || []).map(r => r.slice()) };
      if (p.at) z.plan.at = p.at.slice();
      for (let ly = 1; ly <= F; ly++) for (let lx = 1; lx <= w; lx++) { const c = this.heCell(z.plan, lx, ly); if (c !== '.' && c !== '@' && !W.obj[(b.y + ly) * WW + b.x + lx] && !UpFloor.strip(b, lx, ly)) this.heSet(z.plan, lx, ly, '.'); }
    }
    const P = z.plan; if (!P.up) UpFloor.intoPlan(b, P);
    P.shop = 1; for (const k of ['rug', 'walls', 'doors', 'reno']) if (!P[k]) P[k] = [];
    b.plan = P;
    return P;
  },
  /* Bu dükkâna konabilen eşyalar: donanım (türe ve yıla göre), halılar */
  bizDecoList(z) {
    const cat = BIZ_EQ_CATS.map(c => c.id);
    return Object.keys(BIZ_EQ).filter(k => (!BIZ_EQ[k].t || BIZ_EQ[k].t.includes(z.type)) && (!BIZ_EQ[k].from || this.year >= BIZ_EQ[k].from)).sort((a, c) => cat.indexOf(BIZ_EQ[a].c) - cat.indexOf(BIZ_EQ[c].c)).concat(Object.keys(HOME_RUGS));
  },
  bizBlocked(P, b, seen) {
    const W = b.w; let s = P.at ? [Math.floor(P.at[0]), Math.floor(P.at[1])] : null;
    if (!s) P.m.forEach((r, y) => { const x = r.indexOf('@'); if (x >= 0) s = [x + 1, y + 1]; });
    if (s && !seen[s[1] * W + s[0]]) return Tr('tezgâhın arkası');
    if (b.off && !seen[W + b.off.dx - b.x]) return Tr('arka ofisin kapısı');
    // her tezgâh, bar ve gişe parçasının önü ya da arkası açık: müşteri yanaşabilsin
    for (let y = 1; y <= b.h - 2; y++) for (let x = 1; x <= W - 2; x++) if ('CRK'.includes(this.heCell(P, x, y)) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen[(y + dy) * W + x + dx])) return Tr('tezgâh');
    return '';
  },
  bizPlaced(z, k, free) { if (!free) z.wear[k] = BIZ_EQ[k] && BIZ_EQ[k].wear ? Math.min(100, (z.wear[k] === undefined ? 100 : z.wear[k]) + 35) : z.wear[k]; if (z.wear[k] === undefined) delete z.wear[k]; this.bizTouch(z); },
  bizDecoStart(z) {
    const b = this.bizBuilding(z), P = this.player;
    if (!b || this.insideB !== b) { UI.feed(Tr('Dükkânı döşemek için içeride olmalısın.'), 'warn'); return false; }
    if (b.floor) { UI.feed(Tr('Dükkân zemin kattan döşenir.'), 'warn'); return false; }
    if (P.carry) { UI.feed(Tr('Elindekini bırakmadan düzenleyemezsin.'), 'warn'); return false; }
    if (this.homeEdit) return false;
    if (this.counter) this.counterEnd(true);
    if (UI.isModal()) UI.closeAll();
    if (this.binoc) this.binocOff();
    this.cancelWheel(); this.bizPlan(z, b);
    const D = b.w >> 1, F = b.h - 2;
    P.x = (b.x + D) * TS + 8; P.y = (b.y + F) * TS + 10; P.ang = -Math.PI / 2; P.mv = 0; P.spd = 0; P.aiming = false; P.deadeye = false;
    if (P.lastPos) { P.lastPos.x = P.x; P.lastPos.y = P.y; }
    UI.curInteract = null;
    const E = this.homeEdit = { biz: z, h: z, b, cx: D, cy: Math.max(1, F - 2), sel: 'g', col: 0, side: 8, t: 0, hp: P.hp, rep: 0, rDown: false, rdrag: 0, ver: 0, msg: '', bad: false, msgT: 0 };
    E.sel = this.bizDecoList(z).find(k => (z.store[k] || 0) > 0) || 'α';
    this.homeEditEl(true);
    Audio_.ui('pick');
    return true;
  },
  /* ---- satın alma ve yerleştirme (defterden) ---- */
  bizEqPrice(z, k) { return bizR2((BIZ_EQ[k] ? BIZ_EQ[k].p : 0) * (1 - FIRM_LV[this.firmLv()].disc)); },
  bizRepairCost(z, k) { const w = z.wear[k] === undefined ? 100 : z.wear[k], n = this.bizEqCount(z)[k] || 1; return bizR2(Math.max(0.1, BIZ_EQ[k].p * 0.3 * (1 - w / 100) * Math.min(n, 2) * (z.ins ? 1 - FIRM_FIN.insPay : 1))); },
  bizEqBuy(z, k) {
    const E = BIZ_EQ[k];
    if (!this.spend(this.bizEqPrice(z, k))) return false;
    z.store[k] = (z.store[k] || 0) + 1; this.stat('equip', 1);
    const ok = this.bizAutoPlace(z, k);
    UI.feed(ok ? Tr`🔨 ${E.n} ${this.bizName(z)} içine yerleştirildi.` : Tr`📦 ${E.n} depoya kondu: boş yer yok.`, ok ? '' : 'warn');
    Audio_.play('crate') || Audio_.thud(0.2);
    return true;
  },
  bizEqFix(z, k) { if (!this.spend(this.bizRepairCost(z, k))) return false; z.wear[k] = 100; this.bizTouch(z); for (const e of z.ev.slice()) if (e.k === 'broken' && e.q === k) z.ev.splice(z.ev.indexOf(e), 1); UI.feed(Tr`🔨 ${BIZ_EQ[k].n} yenilendi.`); Audio_.thud(0.2); return true; },
  /* Depodaki eşyaya uygun yer: duvara dayananlar arka sıraya, üretim eşyası duvar diplerine, vitrin ön tarafa */
  bizAutoPlace(z, k) {
    const b = this.bizBuilding(z);
    if (!b || !(z.store[k] > 0) || this.homeEdit) return false;
    const P = this.bizPlan(z, b), F = b.h - 2, E = { biz: z, h: z, b, sel: k, cx: 1, cy: 1, side: 8, col: 0 }, c = BIZ_EQ[k].c, wall = [O.ICEBOX, O.DRACK, O.BOTTLES, O.HUMID, O.HOOKS, O.SHELF, O.CABINET, O.SAFE, O.OVEN].includes(INT_KEY[k]), out = [];
    for (let y = 1; y <= F; y++) for (let x = 1; x <= b.w - 2; x++) {
      E.cx = x; E.cy = y;
      if (this.heCheck(E).why) continue;
      const side = x === 1 || x === b.w - 2 ? 1 : 0, back = y === 1 ? 1 : 0, till = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => 'CRK'.includes(this.heCell(P, x + dx, y + dy)));
      let s = hash2(x, y, z.bid) * 0.5;
      // yüksek eşya arkasındakini gizler: önüne (güneyine) başka eşya gelmesin, kendisi de bir eşyanın önüne konmasın
      const N = this.heCell(P, x, y - 1), S = this.heCell(P, x, y + 1);
      if (BIZ_TALL.includes(k) && y > 1) { if (!'.@'.includes(N)) s -= 4; if (y >= F) s -= 1.5; }
      if (y < F && BIZ_TALL.includes(S)) s -= 3;
      if (wall) s += back * 4 + side * 1.5; else if (c === 'make') s += side * 2.5 + back * 2 + (y < F ? 0.5 : 0); else if (c === 'till') s += (till ? 3 : 0) + (y > 1 ? 0.5 : 0); else if (c === 'show') s += side * 2 + (y >= F - 1 ? 1.5 : 0); else if (c === 'store') s += side * 2 + back; else s += side * 1.2 + (y >= F ? 0.8 : 0);
      out.push([s, x, y]);
    }
    if (!out.length) return false;
    out.sort((a, q) => q[0] - a[0]);
    for (const [x, y, ch] of this.heCells(k, out[0][1], out[0][2])) this.heSet(P, x, y, ch);
    if (--z.store[k] <= 0) delete z.store[k];
    if (BIZ_EQ[k].wear && z.wear[k] === undefined) z.wear[k] = 100; else if (z.wear[k] !== undefined) z.wear[k] = Math.min(100, z.wear[k] + 35);
    this.world.refurnish(b); this.bizTouch(z);
    if (this.insideB === b) this.homeUnstick(b);
    return true;
  },
};
