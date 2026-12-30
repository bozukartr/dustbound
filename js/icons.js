'use strict';
/* ==========================================================
   FRONTIER'S END — simgeler
   - Eşya, silah, giysi, mermi ve toptan mal: çizim seti (js/iconart.js, img/icons; tools/icons2d üretir)
   - ITEM_ICON / WPN_ICON / GOOD_ART: aynı eşyaların sade SVG'si; resim yüklenemezse bunlar görünür
   - GLYPHS: tek renkli arayüz glifleri (radar, harita, menü, HUD)
   ========================================================== */

const IC = {
  D: '#24180e', L: '#efe6d2', P: '#d9c8a4', M: '#a88658', B: '#6e4a2c', W: '#8a5a32',
  metal: '#a8adb2', metalD: '#5c6166', gold: '#e2b64a', goldD: '#a8802a', red: '#b8352c', green: '#5f8a3a', leaf: '#6f9a44', blue: '#4f7fae', glass: '#d6e2e2',
};
const _r = (x, y, w, h, f, rx = 0, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${a}/>`;
const _c = (x, y, r, f, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${a}/>`;
const _e = (x, y, rx, ry, f, rot = 0, a = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}${a}/>`;
const _p = (d, f, a = '') => `<path d="${d}" fill="${f}"${a}/>`;
const _s = (d, col, w = 1.5) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const NS = ' stroke="none"';
const OUT = inner => `<g stroke="${IC.D}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;

/* ---------------- Eşya parçaları ---------------- */
const IK = {
  can: (t, lab = IC.P) => OUT(_p('M9 9 h14 v16 q0 2 -2 2 h-10 q-2 0 -2 -2z', IC.metal) + _r(9, 13, 14, 8, t, 0, NS) + _r(12, 15, 8, 4, lab, 1, NS) + _e(16, 9, 7, 2.2, '#c8ccd0') + _s('M9 13 H23 M9 21 H23', IC.D, 0.8)),
  bread: () => OUT(_p('M4 21 Q4 12 16 11 Q28 12 28 21 Q28 25 24 25 H8 Q4 25 4 21Z', '#c9924a') + _p('M6 20 Q6 14 16 13 Q26 14 26 20', '#dcae68', NS) + _s('M10 14 l3 5 M16 13 l3 6 M22 14 l2 5', '#8a5a2a', 1.3)),
  steak: (t, fat = IC.L) => OUT(_p('M6 16 Q6 8 15 8 Q26 8 26 16 Q26 25 17 25 Q13 25 11 22 Q6 22 6 16Z', t) + _s('M8 17 Q8 10.5 15 10.5', fat, 2.2) + _c(18, 15, 2.6, fat) + _s('M12 19 l2 -1 M20 20 l2 -2 M15 22 l2 -1', 'rgba(0,0,0,0.35)', 1)),
  drum: t => OUT(_s('M18 18 L24.5 24.5', IC.L, 3.4) + _c(26, 24, 2.1, IC.L) + _c(24, 26.5, 2.1, IC.L) + _e(12.5, 12.5, 8.5, 7, t, -40) + _e(10, 10.5, 3, 2, 'rgba(255,255,255,0.25)', -40, NS)),
  fish: (t, b = IC.P) => OUT(_p('M21 16 L28 9.5 L27 16 L28 22.5Z', t) + _p('M3.5 16 Q12 6.5 22 16 Q12 25.5 3.5 16Z', t) + _p('M6 17.5 Q12 22 19 17.5 Q12 20 6 17.5Z', b, NS) + _p('M11 10.5 L14 7.5 L16 11.5', t) + _c(8.5, 14.5, 1.3, IC.D, NS)),
  apple: () => OUT(_c(16, 18, 9, IC.red) + _e(12, 15, 2, 3, '#e07068', -20, NS) + _s('M16 10 Q17 6 19 4.5', IC.B, 1.8) + _p('M17.5 8 Q22 3.5 26 6.5 Q22 10.5 17.5 8Z', IC.leaf)),
  berries: () => OUT(_p('M16 9 Q20 3 26 5 Q22 11 16 9Z', IC.leaf) + _c(11.5, 18, 4.6, '#3b4f9a') + _c(20.5, 18, 4.6, '#3b4f9a') + _c(16, 12.5, 4.6, '#4a5fae') + _c(16, 23.5, 4.3, '#34468a') + _c(10.5, 16.5, 1, '#aab8f0', NS) + _c(15, 11, 1, '#aab8f0', NS) + _c(19.5, 16.5, 1, '#aab8f0', NS)),
  corn: () => OUT(_p('M9 28 Q6 14 12 6 Q11 18 16 28Z', IC.leaf) + _e(16.5, 15, 5, 11, '#e8c048') + _s('M13 9 V22 M16.5 5 V26 M20 9 V22 M12 11 H21 M11.8 15 H21.3 M12 19 H21', '#b8902a', 0.9) + _p('M24 28 Q27 14 21 6 Q22 18 17 28Z', '#7faa4a')),
  choc: () => OUT(_r(7, 5, 18, 22, '#5a3420', 2) + _s('M13 5 V16 M19 5 V16 M7 10.5 H25', '#3a1e10', 1) + _r(7, 16, 18, 11, IC.red, 0) + _r(7, 19.5, 18, 3, IC.gold, 0, NS)),
  jerky: () => OUT(_p('M5 9 Q16 5 27 9 L26 13.5 Q16 10 6 13.5Z', '#8a3a24') + _p('M5 17 Q16 13 27 17 L26 21.5 Q16 18 6 21.5Z', '#7a3020') + _s('M9 10 l1 2 M16 8.5 l1 2 M22 9.5 l1 2 M10 18 l1 2 M18 16.5 l1 2', '#c86a50', 1)),
  // seçkin mallar (Saint Clement pazarı)
  oysters: () => OUT(_e(16, 19, 11, 7, '#8a8a80') + _e(16, 18, 8.5, 5, '#e8e2d4') + _e(16, 18, 4, 2.6, '#d8c8b0', 0, NS) + _c(16, 18, 1.4, '#f4f0e8', NS) + _s('M6 21 q10 6 20 0', IC.D, 0.9)),
  cheese: () => OUT(_p('M4 22 L16 9 L28 16 L28 24 L4 24Z', '#e8c850') + _p('M4 22 L16 9 L28 16', '#f0d870') + _c(11, 20, 1.6, '#c8a838', NS) + _c(19, 19, 2, '#c8a838', NS) + _c(24, 21.5, 1.2, '#c8a838', NS)),
  pastry: () => OUT(_r(6, 16, 20, 9, '#e8d8b8', 2) + _r(6, 13, 20, 4, '#f4ece0', 2) + _c(11, 12, 2.2, '#c8303a') + _c(16, 11.5, 2.2, '#c8303a') + _c(21, 12, 2.2, '#c8303a') + _s('M8 20 h16', '#c8a878', 1)),
  fine_coffee: () => OUT(_p('M8 8 h16 l-2 18 q-0.5 2 -2.5 2 h-7 q-2 0 -2.5 -2z', '#8a5a32') + _r(10, 13, 12, 7, '#e8dcc0', 1, NS) + _e(14, 16.5, 1.6, 2.4, '#4a2a18', 20) + _e(18, 16.5, 1.6, 2.4, '#4a2a18', -20) + _s('M8 8 h16', IC.D, 1.4)),
  champagne: () => OUT(_p('M13 4 h6 v5 q4 3 4 8 v10 q0 2 -2 2 h-10 q-2 0 -2 -2 v-10 q0 -5 4 -8z', '#2e5a3a') + _r(13, 2, 6, 5, IC.gold, 1) + _r(10, 16, 12, 6, '#efe6d2', 0, NS) + _s('M12 19 h8', IC.goldD, 1) + _r(11, 11, 2, 15, 'rgba(255,255,255,0.22)', 1, NS)),
  cigar: () => OUT(_r(4, 13, 22, 6, '#7a4a28', 3) + _r(18, 13, 4, 6, IC.gold, 0) + _s('M19 14 v4 M21 14 v4', IC.goldD, 0.6) + _r(25, 14, 3, 4, '#c8b8a0', 1) + _s('M28 13 q2 -3 0 -6 q-2 -3 1 -5', '#c8c4bc', 1)),
  perfume: () => OUT(_p('M9 14 q0 -3 3 -3 h8 q3 0 3 3 v10 q0 4 -4 4 h-6 q-4 0 -4 -4z', '#c8a8d8') + _r(13, 7, 6, 4, IC.gold, 1) + _c(16, 5, 2.4, '#e8a8c0') + _e(13, 18, 1.8, 4, 'rgba(255,255,255,0.4)', 0, NS) + _s('M10 19 h12', '#a888b8', 0.8)),
  coffee: () => OUT(_s('M22 15 q5.5 0 5.5 3.5 q0 3.5 -5.5 3.5', IC.L, 2) + _p('M6 12 h16 v9 q0 6 -6 6 h-4 q-6 0 -6 -6z', IC.L) + _e(14, 12, 8, 2, '#4a2a18') + _s('M11 9 q-1.5 -2 0 -4 M15 9 q-1.5 -2 0 -4 M19 9 q-1.5 -2 0 -4', IC.P, 1.2)),
  beer: () => OUT(_s('M21 13 q6 0 6 5 q0 5 -6 5', IC.glass, 2.5) + _r(7, 10, 14, 17, '#d9a03a', 2) + _r(9, 12, 2, 13, 'rgba(255,255,255,0.3)', 1, NS) + _p('M6 11 q0 -5 5 -4 q2 -3 5 -1 q4 -2 5 2 q2 2 -1 4 h-13 q-2 0 -1 -1z', IC.L)),
  whiskey: () => OUT(_p('M13 4 h6 v6 q4 2 4 6 v11 q0 2 -2 2 h-10 q-2 0 -2 -2 v-11 q0 -4 4 -6z', '#9a5a1e') + _r(10, 17, 12, 7, IC.P, 0) + _s('M12.5 20.5 H19.5', IC.B, 1) + _r(13, 2, 6, 3.5, IC.B, 1) + _r(11, 12, 2, 12, 'rgba(255,255,255,0.25)', 1, NS)),
  stew: () => OUT(_s('M11 9 q-1.5 -2 0 -4 M16 9 q-1.5 -2 0 -4 M21 9 q-1.5 -2 0 -4', IC.P, 1.2) + _p('M3.5 15 h25 q-1 11 -12.5 11 q-11.5 0 -12.5 -11z', IC.B) + _e(16, 15, 12.5, 3, '#9a5020') + _c(12, 15, 1.5, '#e8a040', NS) + _c(19, 14.5, 1.3, IC.leaf, NS)),
  flask: (t) => OUT(_p('M13 4 h6 v6 l5 7 q2 3 0 6 q-2 4 -6 4 h-4 q-4 0 -6 -4 q-2 -3 0 -6 l5 -7z', IC.glass) + _p('M8.7 19 h14.6 q1.8 3 0 5.5 q-2 3.5 -6 3.5 h-2.6 q-4 0 -6 -3.5 q-1.8 -2.5 0 -5.5z', t, NS) + _r(12.5, 2, 7, 3.5, IC.B, 1) + _p('M11 20 q-1 3 1 5', 'none', ' stroke="rgba(255,255,255,0.6)" stroke-width="1.2"')),
  vial: t => OUT(_r(11.5, 5, 9, 23, IC.glass, 4.5) + _r(11.5, 15, 9, 13, t, 4.5, NS) + _r(10.5, 3, 11, 4, IC.B, 1) + _r(13, 8, 1.8, 16, 'rgba(255,255,255,0.5)', 1, NS)),
  bandage: () => OUT(_p('M7 20 L3.5 27.5 L10.5 27.5 L13 23', IC.L) + _r(7, 8, 16, 16, IC.L, 3) + _e(23, 16, 3.5, 8, IC.P) + _e(23, 16, 1.2, 3, IC.M, 0, NS) + _r(13.5, 12.5, 3, 7, IC.red, 0, NS) + _r(11.5, 14.5, 7, 3, IC.red, 0, NS)),
  pouch: () => OUT(_p('M8 13 q0 -4 8 -4 q8 0 8 4 l2 11 q0 4 -10 4 q-10 0 -10 -4z', '#8a6a3a') + _r(9, 11, 14, 3, IC.B, 1) + _p('M16 9 Q19 3 25 4 Q21 9 16 9Z', '#7a8a3a')),
  cig: () => OUT(_r(3, 17, 22, 4.5, IC.L, 1) + _r(20, 17, 5, 4.5, '#d89040', 0) + _c(3.5, 19.2, 2, '#e85020', NS) + _s('M5 14 q-2 -3 1 -5 q3 -2 1 -5', 'rgba(230,230,230,0.8)', 1.3)),
  sprig: (leaf, fl, n = 3) => OUT(_s('M16 29 Q15 18 17 6', '#4a6a2a', 1.8) + _e(11.5, 21, 4.5, 2.2, leaf, -30) + _e(20.5, 18, 4.5, 2.2, leaf, 30) + _e(12.5, 14, 3.8, 1.8, leaf, -35) + _e(20, 11, 3.5, 1.7, leaf, 35) + (fl ? _c(17, 5.5, 2.6, fl) + (n > 1 ? _c(13.5, 8.5, 2, fl) + _c(20.5, 7.5, 2, fl) : '') : '')),
  ginseng: () => OUT(_p('M15 16 q-5 4 -4 12 M15 16 q3 5 7 11 M15 16 q-1 6 1 12', 'none', ` stroke="${IC.D}"`) + _s('M15 16 q-5 4 -4 12 M15 16 q3 5 7 11 M15 16 q-1 6 1 12', '#e8d0a0', 2.4) + _s('M15 16 Q15 10 17 5', '#4a6a2a', 1.6) + _e(11, 11, 4, 2, IC.leaf, -30) + _e(20, 9, 4, 2, IC.leaf, 30) + _c(17, 4.5, 2.2, IC.red) + _c(14.5, 6, 1.6, IC.red)),
  yarrow: () => IK.sprig('#7a9a5a', null) + OUT(_e(16.5, 6.5, 7, 3.2, '#f2eee0') + _c(13, 6, 1, '#d8d0b0', NS) + _c(16.5, 5.5, 1, '#d8d0b0', NS) + _c(20, 6.5, 1, '#d8d0b0', NS)),
  mushroom: () => OUT(_r(12, 16, 8, 11, IC.L, 3) + _p('M4.5 18 Q4.5 6 16 6 Q27.5 6 27.5 18Z', IC.red) + _c(10, 13, 1.8, IC.L, NS) + _c(16, 10, 2, IC.L, NS) + _c(22, 13, 1.6, IC.L, NS)),
  bouquet: () => OUT(_s('M16 28 L12 12 M16 28 L16 10 M16 28 L20 12', '#4a6a2a', 1.4) + _p('M11 21 L16 28 L21 21Z', IC.P) + _c(11, 11, 3.2, '#e8c040') + _c(16, 8, 3.2, '#c060c0') + _c(21, 11, 3.2, '#e05a3a') + _c(13.5, 15, 2.5, '#f0f0f0') + _c(18.5, 15, 2.5, '#7090e0')),
  pelt: (t, t2) => OUT(_p('M10 5 Q16 7.5 22 5 L24 9.5 L28.5 8.5 L26 14 Q27.5 20 25 24 L28.5 27.5 L22.5 27 Q16 29.5 9.5 27 L3.5 27.5 L7 24 Q4.5 20 6 14 L3.5 8.5 L8 9.5Z', t) + _e(16, 17, 5, 8.5, t2 || 'rgba(255,255,255,0.18)', 0, NS)),
  feather: () => OUT(_p('M25 3 Q9 7 6.5 27 Q21 21 25 3Z', IC.L) + _s('M25 3 L5.5 28.5', IC.M, 1.2) + _s('M20 9 l-4 -1 M17 13 l-4 -1 M14 17 l-4 -1 M18 12 l1 4 M15 16 l1 4', 'rgba(0,0,0,0.25)', 0.9)),
  antler: () => `<g stroke="${IC.D}" stroke-width="4.6" fill="none" stroke-linecap="round">${'<path d="M9 28 Q7 16 12 6 M9.5 18 Q15 16 18 11 M11 11 Q16 10 20 5 M8.7 22 Q4 19 3.5 14"/>'}</g>` + _s('M9 28 Q7 16 12 6 M9.5 18 Q15 16 18 11 M11 11 Q16 10 20 5 M8.7 22 Q4 19 3.5 14', IC.P, 2.6),
  nugget: () => OUT(_p('M6 19 L9 10 L17 6.5 L25.5 10.5 L27 19 L20.5 25.5 L11 24.5Z', IC.gold) + _p('M9 10 L17 6.5 L18 13 L11 15Z', '#f6d880', NS) + _p('M18 13 L25.5 10.5 L27 19 L21 18Z', IC.goldD, NS)),
  ore: t => OUT(_p('M4.5 20 L9 11 L17 7.5 L25.5 12 L27.5 21 L19 26.5 L9 25.5Z', '#7a736a') + _p('M9 11 L17 7.5 L17.5 14 L11 16Z', '#958e84', NS) + _c(13, 19, 1.8, t, NS) + _c(19, 16, 1.5, t, NS) + _c(21, 21.5, 1.3, t, NS) + _c(15, 23, 1, t, NS)),
  goldbar: () => OUT(_p('M3.5 24 L8 15 H24 L28.5 24Z', IC.gold) + _p('M8 15 L11 10 H21 L24 15Z', '#f6d880') + _s('M12 20 H20', IC.goldD, 1.2)),
  watch: () => OUT(_s('M16 6 Q24 1 27 6', IC.gold, 1.6) + _r(14, 5, 4, 3.5, IC.gold, 1) + _c(16, 18.5, 9.5, IC.gold) + _c(16, 18.5, 7.3, IC.L) + _s('M16 18.5 V13.5 M16 18.5 L19.5 20.5', IC.D, 1.3) + _c(16, 18.5, 0.9, IC.D, NS)),
  ring: () => `<circle cx="16" cy="20" r="8" fill="none" stroke="${IC.D}" stroke-width="5.4"/><circle cx="16" cy="20" r="8" fill="none" stroke="${IC.gold}" stroke-width="3.2"/>` + OUT(_p('M12 11 L14 7 H18 L20 11 L16 14.5Z', '#8ad0e8')),
  necklace: () => _s('M5 6 Q5 24 16 25 Q27 24 27 6', IC.D, 2.4) + _s('M5 6 Q5 24 16 25 Q27 24 27 6', IC.metal, 1) + OUT([[6, 12], [8, 18], [11.5, 22.5], [16, 24.5], [20.5, 22.5], [24, 18], [26, 12]].map(([x, y]) => _c(x, y, 2.2, IC.L)).join('') + _p('M13 25 L16 30 L19 25Z', '#8ad0e8')),
  meteor: () => OUT(_p('M5 18 L8 9 L16 5 L25 8 L28 17 L22 26 L11 26Z', '#3a3638') + _s('M9 17 L14 14 L16 20 L22 16 M16 20 L15 24 M14 14 L13 9', '#ff8a30', 1.4) + _c(20, 10, 1.3, '#ffb060', NS)),
  arrowhead: () => OUT(_p('M16 3.5 L25 23 L19.5 21 L16 27 L12.5 21 L7 23Z', '#8a8078') + _s('M16 7 L14 13 M16 7 L18 13 M13 16 L16 20 L19 16', 'rgba(255,255,255,0.3)', 1)),
  bone: () => OUT(_p('M8.5 5 A3.5 3.5 0 0 0 5 10.5 A3.5 3.5 0 0 0 9.5 13 L19 22.5 A3.5 3.5 0 0 0 21.5 27 A3.5 3.5 0 0 0 27 23.5 A3.5 3.5 0 0 0 23 19 L13.5 9.5 A3.5 3.5 0 0 0 8.5 5Z', IC.L)),
  coin: () => OUT(_c(16, 16, 11.5, '#b89448') + _c(16, 16, 8.5, '#d4b05c') + _p('M16 10 L17.6 14.2 H22 L18.4 16.8 L19.8 21 L16 18.4 L12.2 21 L13.6 16.8 L10 14.2 H14.4Z', '#8a6a2a', NS)),
  card: () => OUT(_r(8.5, 4, 15, 24, IC.L, 2) + _r(10.5, 6, 11, 13, '#6a8aa8', 1) + _c(16, 10.5, 2.4, IC.P, NS) + _p('M12 19 Q16 12 20 19Z', IC.P, NS) + _s('M11 22 H21 M11 25 H18', IC.M, 1)),
  bedroll: () => OUT(_r(4, 10, 21, 12, '#6a4a3a', 5) + _r(9, 10, 2.5, 12, IC.red, 0, NS) + _r(18, 10, 2.5, 12, IC.red, 0, NS) + _e(25, 16, 3.5, 6, '#8a6a4a') + _s('M25 13 q2 1 0 3 q-2 1 0 3', IC.B, 1)),
  rod: () => _s('M5 28 L27 4', IC.D, 3.6) + _s('M5 28 L27 4', IC.W, 2) + OUT(_c(10, 23, 3.4, IC.metal) + _c(10, 23, 1, IC.D, NS)) + _s('M27 4 Q29.5 16 23 25', IC.L, 0.9) + _s('M23 25 q0 3 -2.5 2', IC.metal, 1.2),
  pan: () => OUT(_r(26, 17, 4, 3, IC.B, 1) + _e(15, 18.5, 13, 6.5, IC.metalD) + _e(15, 17.5, 10, 4.2, IC.metal) + _c(12, 17.5, 1.1, IC.gold, NS) + _c(17, 18.5, 0.9, IC.gold, NS) + _c(15, 16.5, 0.7, IC.gold, NS)),
  axe: () => OUT(_r(14, 4, 3.5, 25, IC.W, 1) + _p('M10 5 L18 5 L26 2 Q30 9 26 15 L18 11 L10 11 Z', IC.metal) + _s('M25 4 Q28 9 25 13', IC.L)),
  firewood: () => OUT([0,1,2].map(i => { const x = [4,11,7][i], y = [16,21,10][i]; return _p('M'+x+' '+y+' l13 -6 l4 7 l-13 6 Z', IC.B) + _e(x+2,y+3,4,4,IC.P) + _c(x+2,y+3,1.5,IC.M); }).join('')),
  pickaxe: () => `<g transform="rotate(-35 16 16)">${OUT(_r(14.5, 7, 3, 23, IC.W, 1) + _p('M3 11 Q16 2 29 11 L28 13.5 Q16 7 4 13.5Z', IC.metal))}</g>`,
  shovel: () => `<g transform="rotate(35 16 16)">${OUT(_r(14.8, 2, 2.4, 17, IC.W, 1) + _r(12, 2, 8, 3, IC.W, 1.5) + _p('M10 18 H22 V23 Q22 29 16 30 Q10 29 10 23Z', IC.metal))}</g>`,
  canteen: () => _s('M8 12 Q4 2 16 3 Q28 2 24 12', IC.B, 1.6) + OUT(_r(13.5, 3.5, 5, 5, IC.metalD, 1) + _c(16, 18, 10, '#6a7a6a') + _c(16, 18, 7, '#8a9a88') + _c(13, 15, 2, 'rgba(255,255,255,0.25)', NS)),
  lantern: () => OUT(_s('M11 7 Q16 1 21 7', IC.metalD, 1.4) + _p('M10 9 L16 5.5 L22 9Z', '#3a3a3a') + _r(10, 9, 12, 16, '#3a3a3a', 2) + _r(12, 11, 8, 12, '#f0c860', 1) + _e(16, 17.5, 2, 3.5, '#fff4c0', 0, NS) + _r(9, 25, 14, 3, '#3a3a3a', 1)),
  hay: () => OUT(_r(5, 8, 22, 18, '#d8b050', 3) + _s('M8 10 L7 24 M11 9 L11 25 M15 9 L15.5 25 M19 9 L19 25 M23 10 L24 24', '#a07a2a', 0.9) + _r(5, 12, 22, 2.2, IC.B, 0, NS) + _r(5, 19.5, 22, 2.2, IC.B, 0, NS)),
  brush: () => OUT(_s('M8 20 V27 M11 20 V27.5 M14 20 V27.5 M17 20 V27.5 M20 20 V27.5 M23 20 V27', '#3a2a1a', 1.2) + _r(5, 11, 22, 9, IC.W, 4) + _r(9, 13, 14, 2, 'rgba(255,255,255,0.25)', 1, NS)),
  syringe: () => `<g transform="rotate(-40 16 16)">${OUT(_s('M16 2 V7', IC.metal, 1) + _r(12, 7, 8, 17, IC.glass, 1) + _r(13, 14, 6, 9, '#8ad08a', 0, NS) + _r(11, 24, 10, 2, IC.metalD, 1) + _r(15, 26, 2, 4, IC.metalD, 0) + _r(12, 29.5, 8, 1.8, IC.metalD, 1))}</g>`,
  worm: () => _s('M5 20 Q9 12 13 19 Q17 26 21 17 Q24 10 27 15', IC.D, 5) + _s('M5 20 Q9 12 13 19 Q17 26 21 17 Q24 10 27 15', '#d88a8a', 3) + _c(27, 15, 1.6, '#c87a7a'),
  harmonica: () => OUT(_r(4, 11, 24, 10, IC.metal, 2) + _r(4, 15, 24, 5, IC.W, 0) + [7, 10.5, 14, 17.5, 21, 24.5].map(x => _r(x, 16, 1.8, 3, IC.D, 0.5, NS)).join('') + _r(6, 12.5, 20, 1.5, 'rgba(255,255,255,0.5)', 0.7, NS)),
  scroll: (x) => OUT(_r(6, 7, 20, 18, IC.P, 1) + _e(6, 16, 2.4, 9.5, IC.M) + _e(26, 16, 2.4, 9.5, IC.M)) + _s('M9 12 Q13 16 16 13 T23 16 M10 20 L14 18 L18 21 L22 19', IC.B, 1) + (x ? _s('M18 15 l4 4 M22 15 l-4 4', IC.red, 2) : ''),
  coat: (t) => OUT(_p('M11 4.5 L16 9 L21 4.5 L27.5 9 L25.5 17 L23 15.5 L23 28 L9 28 L9 15.5 L6.5 17 L4.5 9Z', t) + _p('M11 4.5 L16 9 L14 18 Z M21 4.5 L16 9 L18 18Z', 'rgba(0,0,0,0.25)') + _c(16, 20, 0.9, IC.L, NS) + _c(16, 24, 0.9, IC.L, NS)),
  shirt: (t) => OUT(_p('M11 5 L16 8 L21 5 L27.5 9.5 L25 15 L22.5 13.5 L22.5 27 L9.5 27 L9.5 13.5 L7 15 L4.5 9.5Z', t) + _p('M11 5 L16 8 L21 5 L16 11Z', IC.P) + _s('M16 11 V26', 'rgba(0,0,0,0.3)', 0.8)),
  poncho: (t) => OUT(_p('M16 4 L29.5 21 L22 26.5 L16 23 L10 26.5 L2.5 21Z', t) + _s('M6 19 L16 11 L26 19 M8.5 22 L16 16 L23.5 22', '#e8d098', 1.3) + _c(16, 6.5, 2.5, IC.B, NS)),
  hat: (kind, t) => {
    const d = shadeHex(t, -0.3);
    if (kind === 'bowler') return OUT(_e(16, 22, 12, 3.5, t) + _p('M8 22 Q8 9 16 9 Q24 9 24 22Z', t) + _r(8.5, 18, 15, 2.8, d, 0, NS));
    if (kind === 'flat') return OUT(_p('M4 21 Q4 10 16 10 Q27 10 27 19 L29 22 Q18 25 4 21Z', t) + _s('M8 19 Q16 17 26 19', d, 1));
    if (kind === 'top') return OUT(_e(16, 24, 12, 3, t) + _r(9.5, 6, 13, 18, t, 1) + _e(16, 6, 6.5, 1.8, shadeHex(t, 0.15), 0, NS) + _r(9.5, 19, 13, 3, d, 0, NS) + _r(11, 8, 2, 10, 'rgba(255,255,255,0.18)', 1, NS));
    if (kind === 'fur') return OUT(_p('M7 21 Q6 8 16 8 Q26 8 25 21Z', t) + _p('M6 22 Q16 15 26 22 L26 25 Q16 19 6 25Z', shadeHex(t, 0.15)) + _p('M6 22 L5 28 Q7 30 9 28 L9 22Z', t) + _p('M26 22 L27 28 Q25 30 23 28 L23 22Z', t) + _s('M10 12 l1 2 M15 10 l0 2 M20 11 l-1 2 M12 17 l1 1 M19 16 l-1 1', d, 0.9));
    if (kind === 'bonnet') return OUT(_p('M5 24 Q3 6 16 5 Q29 6 27 24 Q24 17 23 13 Q16 8 9 13 Q8 17 5 24Z', t) + _s('M9 13 Q16 8 23 13', shadeHex(t, 0.35), 1.6) + _s('M8 23 Q12 28 16 27 M24 23 Q20 28 16 27', d, 1.2));
    if (kind === 'straw') return OUT(_e(16, 22, 15, 4, t) + _p('M9 22 Q8 10 13 10 Q16 12 19 10 Q24 10 23 22Z', t) + _r(9, 18, 14, 2.6, d, 0, NS) + _s('M10 14 H22 M9.5 17 H22.5 M3 22 Q16 26 29 22', shadeHex(t, -0.18), 0.6));
    const w = kind === 'wide' ? 15 : 13;
    if (kind === 'boss') return OUT(_e(16, 22, 13, 3.4, t) + _p('M9 22 Q8 7 16 7 Q24 7 23 22Z', t) + _r(9, 18, 14, 2.6, d, 0, NS));
    return OUT(_e(16, 22, w, 4, t) + _p('M9 22 Q8 9 13 9 Q16 11 19 9 Q24 9 23 22Z', t) + _r(9, 18, 14, 2.6, d, 0, NS) + _s('M16 10.5 V17', d, 1));
  },
  dynamite: () => `<g transform="rotate(-20 16 16)">${OUT(_r(6, 9, 6, 19, IC.red, 1) + _r(13, 9, 6, 19, '#c8402c', 1) + _r(20, 9, 6, 19, IC.red, 1) + _r(5.5, 13, 21, 2.5, IC.B, 0) + _r(5.5, 22, 21, 2.5, IC.B, 0))}${_s('M16 9 Q16 4 20 3', IC.P, 1.3)}${_c(20.5, 3, 1.8, '#ffd060', NS)}</g>`,
  hide2: t => IK.pelt(t, 'rgba(0,0,0,0.12)'),
  // ateş aletleri (js/firetools.js)
  flame: (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${OUT(_p('M0 0 Q-6 -1 -5 -7 Q-4 -10 -2 -11 Q-2 -8 0 -9 Q1 -13 -1 -16 Q7 -12 6 -5 Q5 0 0 0Z', '#d8502a') + _p('M0 -0.5 Q-3 -2 -2.4 -5 Q0 -6 0.6 -9 Q4 -5 2.6 -2 Q1.6 -0.5 0 -0.5Z', '#ffd060', NS))}</g>`,
  matches: () => OUT(_r(5, 15, 22, 12, IC.red, 1.5) + _r(5, 23, 22, 4, '#3a2418', 1, NS) + _e(16, 19, 7, 2.8, IC.L, 0, NS) + _r(8, 8, 2, 8, IC.L, 0) + _r(12, 9, 2, 7, IC.L, 0) + _c(9, 7.6, 1.7, '#7a1e18') + _c(13, 8.6, 1.7, '#7a1e18')) + IK.flame(23, 13, 0.62),
  lighter: () => OUT(_r(9, 14, 14, 15, IC.metal, 2) + _r(11, 10, 7, 4.5, IC.metalD, 0.6) + `<g transform="rotate(58 23 14)">${_r(10, 6, 13, 8, IC.metal, 1.5)}</g>`) + IK.flame(14.5, 11, 0.6),
  torch: () => `<g transform="rotate(24 16 18)">${OUT(_r(14.4, 15, 3.4, 16, IC.W, 1) + _r(12.6, 10, 7, 7, IC.P, 1.4))}${IK.flame(16, 13, 0.85)}</g>`,
  molotov: () => OUT(_p('M11 17 Q11 13 14 12 V9 H18 V12 Q21 13 21 17 V28 Q21 30 19 30 H13 Q11 30 11 28Z', IC.green) + _r(13, 20, 6, 5, IC.L, 0.6) + _r(14.6, 5.5, 2.8, 4.5, IC.L, 0.6)) + IK.flame(16, 7, 0.45),
  // efsanevi eşyalar: köşede altın bir yıldız
  lgStar: () => OUT(_p('M26 2.5 L27.3 5.8 L30.8 6 L28.1 8.2 L29 11.6 L26 9.7 L23 11.6 L23.9 8.2 L21.2 6 L24.7 5.8Z', IC.gold)),
  claw: () => `<g stroke="${IC.D}" stroke-width="4.4" fill="none" stroke-linecap="round">${'<path d="M8 26 Q6 14 13 6 M15 27 Q14 15 21 8 M22 27 Q22 18 27 12"/>'}</g>` + _s('M8 26 Q6 14 13 6 M15 27 Q14 15 21 8 M22 27 Q22 18 27 12', '#3a3430', 2.4) + _s('M11.5 9 L13 6 M19.5 11 L21 8 M26 14.5 L27 12', IC.L, 1.2),
  horn: () => OUT(_p('M5 26 Q4 12 15 7 Q24 4 28 10 Q22 9 17 12 Q11 16 11 27Z', '#2e2622') + _p('M24 6 Q27 7 28 10 Q25 8.6 23 8.8Z', '#8a8274', NS)),
  fang: () => OUT(_p('M11 5 Q21 4 22 9 Q22 19 15 28 Q16 18 11 12 Q9 8 11 5Z', '#e8dcb0') + _p('M11 5 Q21 4 22 9 L19 9 Q15 7 11 8Z', '#b8a878', NS) + _s('M14 13 Q16 18 15 24', 'rgba(120,100,60,0.5)', 0.9)),
  whisker: (t, b) => IK.fish(t, b) + _s('M4.5 16 Q1 18 1.5 23 M5 16.5 Q2.5 20 4 25 M4.5 15.5 Q1.5 12 2.5 8', IC.D, 0.9),
  // işletmelerin ürünleri (js/bizdata.js)
  bun: () => OUT(_e(16, 19, 12, 8, '#c8843a') + _p('M4.5 18 Q6 8 16 8 Q26 8 27.5 18 Q22 21 16 20.5 Q10 21 4.5 18Z', '#e0a458') + _s('M9 14 q3 -3 7 -2.5 q4 0.5 7 3', '#fff4dc', 1.8) + _c(11, 11.5, 0.9, '#fbf4e0', NS) + _c(20, 11, 0.9, '#fbf4e0', NS)),
  pie: () => OUT(_p('M3 17 Q16 11 29 17 L25 25 Q16 28 7 25Z', IC.metal) + _e(16, 17, 13, 5.2, '#d89a4a') + _e(16, 16.6, 10, 3.6, '#8a2a3a', 0, NS) + _s('M8 15 L18 19.5 M13 13.5 L24 18 M24 14.6 L13 19.6 M18.5 13.2 L8 18', '#e8b468', 1.5)),
  sausage: () => OUT(_p('M5 9 Q3 21 14 25 Q24 28 28 21 Q29 18 26 17 Q23 21 16 19 Q10 17 11 9 Q10 5 7 6 Q5 7 5 9Z', '#a8452e') + _s('M7.5 10 Q6.5 19 15 22 Q21 24 25 20', 'rgba(255,220,190,0.45)', 1.3) + _s('M8 6 L6 3 M27 18 L30 16', IC.M, 1.6)),
  bacon: () => OUT(_p('M4 12 q4 -5 8 0 t8 0 t8 0 v8 q-4 5 -8 0 t-8 0 t-8 0Z', '#b83a34') + _s('M4 14.5 q4 -5 8 0 t8 0 t8 0', '#f0d0b8', 1.7) + _s('M4 18.5 q4 -5 8 0 t8 0 t8 0', '#f0d0b8', 1.3)),
  milk: () => OUT(_p('M12 3 h8 v4 q4 3 4 8 v11 q0 3 -3 3 h-10 q-3 0 -3 -3 v-11 q0 -5 4 -8z', '#e8f0f2') + _p('M8.6 14 Q16 12 23.4 14 V26 q0 2.4 -2.6 2.4 h-9.6 q-2.6 0 -2.6 -2.4z', '#fdfdf8', NS) + _r(11.5, 2, 9, 3.4, IC.metal, 1)),
  lemonade: () => OUT(_p('M8 7 h16 l-2 20 q0 2 -2 2 h-8 q-2 0 -2 -2z', '#e8f0e8') + _p('M8.7 12 h14.6 l-1.5 14.6 q0 1.6 -1.6 1.6 h-8.4 q-1.6 0 -1.6 -1.6z', '#f0dc6a', NS) + _c(23.5, 8, 5, '#f4e27a') + _c(23.5, 8, 3.3, '#fdf6c0', NS) + _s('M23.5 5 V11 M20.7 6.5 L26.3 9.5 M20.7 9.5 L26.3 6.5', '#e0c040', 0.8) + _s('M14 5 L12 26', IC.red, 1.2)),
  candy: () => OUT(_p('M9 16 L2.5 10 L3.5 22Z M23 16 L29.5 10 L28.5 22Z', '#e86a7a') + _c(16, 16, 8, '#d8384a') + _s('M11 11 Q18 14 15 23 M17 8.4 Q24 13 21 21.5', '#fbeee4', 2.4) + _c(13, 12.4, 1.4, 'rgba(255,255,255,0.7)', NS)),
  soap_bar: () => OUT(_r(4, 11, 24, 15, '#a8c8c4', 5) + _r(8, 15, 16, 7, 'rgba(255,255,255,0.3)', 2, NS) + _c(24, 8, 3.2, 'rgba(230,245,250,0.85)') + _c(19, 5.5, 1.9, 'rgba(230,245,250,0.85)') + _s('M11 18.5 H21', '#6a8a86', 1.2)),
  horseshoe: () => OUT(_p('M7 27 L5.5 14 Q6 4 16 4 Q26 4 26.5 14 L25 27 L20 27 L21 14 Q20.5 9 16 9 Q11.5 9 11 14 L12 27Z', IC.metalD) + [[8.4, 21], [8, 15], [24, 21], [24.2, 15], [11, 8.4], [21, 8.4]].map(([x, y]) => _c(x, y, 1, IC.D, NS)).join('')),
  salted_fish: () => IK.fish('#8a98a0', '#dce4e4') + OUT(_c(7, 25, 1, '#fdfdf8', NS) + _c(12, 27, 0.9, '#fdfdf8', NS) + _c(22, 26, 1.1, '#fdfdf8', NS)),
};

/* ---------------- Eşya → ikon ---------------- */
const ITEM_ICON = {
  matches: IK.matches, lighter: IK.lighter, torch: IK.torch, molotov: IK.molotov,
  bun: IK.bun, pie: IK.pie, sausage: IK.sausage, bacon: IK.bacon, milk: IK.milk, lemonade: IK.lemonade, candy: IK.candy, soap_bar: IK.soap_bar, horseshoe: IK.horseshoe, salted_fish: IK.salted_fish,
  stakes: () => OUT(_p('M5 7H10V22L7.5 28L5 22Z M19 4H24V20L21.5 26L19 20Z',IC.W)
    + _p('M10 8L17 10L14 13L17 16L10 14Z M24 5L31 7L28 10L31 12L24 11Z',IC.red)
    + _s('M5 16L24 13M5 18L24 15', IC.P)),
  beans: () => IK.can('#8a3a24', '#e8d8a8'), bread: IK.bread, jerky: IK.jerky, apple: IK.apple, berries: IK.berries, peaches: () => IK.can('#e08a40', '#f6e0b0'), corn: IK.corn, chocolate: IK.choc,
  raw_game: () => IK.steak('#b8433a'), cooked_game: () => IK.steak('#7a4426', '#e0c090'), raw_big: () => IK.steak('#a8302a'), cooked_big: () => IK.steak('#6a3a20', '#e8c898'),
  raw_bird: () => IK.drum('#e0a090'), cooked_bird: () => IK.drum('#b8702a'), raw_fish: () => IK.fish('#7a9aa8'), cooked_fish: () => IK.fish('#b8783a', '#e0c090'),
  stew: IK.stew, coffee: IK.coffee, beer: IK.beer, whiskey: IK.whiskey,
  oysters: IK.oysters, cheese: IK.cheese, pastry: IK.pastry, fine_coffee: IK.fine_coffee, champagne: IK.champagne, cigar: IK.cigar, perfume: IK.perfume,
  health_cure: () => IK.flask('#c83a3a'), stamina_tonic: () => IK.flask('#d8c040'), snake_oil: () => IK.flask('#d88a2a'), antidote: () => IK.vial('#4a8ad0'), bandage: IK.bandage,
  herbal_tonic: () => IK.flask('#5a9a3a'), tobacco: IK.pouch, cigarette: IK.cig,
  quinine: () => OUT(_r(7, 9, 18, 17, '#f0ece0', 2) + _r(7, 9, 18, 5, '#3a5a8a', 2) + _r(10, 16, 12, 6, '#e8dcc0', 1, NS) + _s('M12 18 H20 M12 20.5 H18', '#8a7a60', 0.9) + _c(24, 25, 2.2, '#fbfaf4') + _c(20.5, 26.5, 1.6, '#fbfaf4')),
  laudanum: () => OUT(_p('M12 11 h8 v2 q4 2 4 7 v6 q0 2 -2 2 h-12 q-2 0 -2 -2 v-6 q0 -5 4 -7z', '#5a2a18') + _r(13, 5, 6, 6, '#3a2418', 1) + _r(10, 17, 12, 7, '#e8dcc0', 1, NS) + _p('M13.5 19 l5 3.5 M18.5 19 l-5 3.5', 'none', ' stroke="#8a2a20" stroke-width="1.2"') + _r(11, 13, 1.6, 12, 'rgba(255,255,255,0.25)', 1, NS)),
  liniment: () => OUT(_r(7, 12, 18, 15, '#c8b070', 3) + _r(6, 8, 20, 5, '#6a6258', 2) + _r(9, 16, 14, 7, '#f0e6cc', 1, NS) + _s('M11 18.5 H21 M11 21 H18', '#6a5a3a', 0.9)),
  smelling_salts: () => OUT(_r(11, 7, 10, 20, IC.glass, 4) + _r(11, 15, 10, 12, '#f0f0e8', 4, NS) + _r(10, 4, 12, 4, IC.metal, 1) + _p('M20 5 q4 -3 8 -1 M21 8 q4 -1 7 1', 'none', ' stroke="#a0b8c8" stroke-width="1" stroke-dasharray="1.5 1.5"') + _r(13, 10, 1.6, 14, 'rgba(255,255,255,0.6)', 1, NS)),
  sarsaparilla: () => OUT(_p('M13 3 h6 v6 q3 2 3 6 v11 q0 3 -3 3 h-6 q-3 0 -3 -3 v-11 q0 -4 3 -6z', '#5a3018') + _r(12.5, 2, 7, 3, IC.metalD, 1) + _r(10, 15, 12, 8, '#e0b060', 1, NS) + _s('M12 18 H20 M12 20.5 H17', '#5a3018', 1) + _r(12, 8, 1.6, 18, 'rgba(255,255,255,0.25)', 1, NS)),
  binoculars: () => OUT(_r(4, 11, 10, 16, '#3a3a3a', 3) + _r(18, 11, 10, 16, '#3a3a3a', 3) + _r(6, 6, 6, 6, '#5a5048', 1) + _r(20, 6, 6, 6, '#5a5048', 1) + _r(13, 13, 6, 6, IC.metalD, 1) + _c(9, 23.5, 3.2, '#6a8aa8') + _c(23, 23.5, 3.2, '#6a8aa8') + _c(8, 22.5, 1, 'rgba(255,255,255,0.7)', NS) + _c(22, 22.5, 1, 'rgba(255,255,255,0.7)', NS)),
  lockpick: () => OUT(_c(8.5, 23.5, 4.5, 'none', ` stroke-width="2.4" stroke="${IC.metal}"`) + _s('M11.5 20.5 L25 7', IC.metal, 2.2) + _s('M25 7 L28 7.5 L26.5 4.5', IC.metal, 1.6) + _s('M13 24 L27 13', IC.metalD, 1.8) + _s('M27 13 L27.5 16', IC.metalD, 1.6)),
  ginseng: IK.ginseng, yarrow: IK.yarrow, sage: () => IK.sprig('#9aaa90', '#b8a8d8'), mint: () => IK.sprig('#4aa04a', null), oregano: () => IK.sprig('#6a8a3a', '#b070c0'),
  milkweed: () => IK.sprig('#7a9a5a', '#f0b8d0', 1), mushroom: IK.mushroom, wildflower: IK.bouquet,
  rabbit_pelt: () => IK.pelt('#a89078'), deer_hide: () => IK.pelt('#a0703e'), elk_hide: () => IK.pelt('#7a5236'), prong_hide: () => IK.pelt('#c89a60'), wolf_pelt: () => IK.pelt('#8a8a8a'),
  coyote_pelt: () => IK.pelt('#a88a64'), fox_pelt: () => IK.pelt('#c8602a'), bear_pelt: () => IK.hide2('#4a3020'), bison_hide: () => IK.hide2('#4a3322'), cougar_pelt: () => IK.pelt('#c09a64'),
  boar_hide: () => IK.hide2('#4e3e32'), gator_skin: () => IK.hide2('#5a6a3e'), snake_skin: () => IK.pelt('#8a7048'), horse_hide: () => IK.pelt('#7a4a2a'), feather: IK.feather, antler: IK.antler,
  fish_mackerel: () => IK.fish('#49858e', '#bddadb'), fish_cod: () => IK.fish('#908359', '#ece2b7'),
  fish_perch: () => IK.fish('#8aa05a'), fish_bass: () => IK.fish('#5a7a4a'), fish_trout: () => IK.fish('#a8a8b8', '#e8b0b0'), fish_catfish: () => IK.fish('#6a6258'), fish_salmon: () => IK.fish('#c87a6a', '#f0c0a8'), fish_pike: () => IK.fish('#6a8a5a', '#d8e0b0'),
  gold_nugget: IK.nugget, silver_ore: () => IK.ore('#e8eef4'), iron_ore: () => IK.ore('#c07050'), gold_bar: IK.goldbar, pocket_watch: IK.watch, gold_ring: IK.ring, necklace: IK.necklace, meteorite: IK.meteor,
  // Ashcombe yadigârları (js/heirlooms.js): armalı altın, sedef, pirinç
  hl_watch: () => _s('M16 3.5 Q23 2 24 8', IC.goldD, 1.4) + OUT(_c(16, 8, 2.2, IC.gold) + _c(16, 19, 10, IC.gold) + _c(16, 19, 7.6, IC.goldD, NS) + _p('M12.6 13.5 h6.8 v5 q0 4 -3.4 5.6 q-3.4 -1.6 -3.4 -5.6z', IC.gold, NS) + _s('M16 15 v6.5 M13.6 17.8 h4.8', IC.goldD, 0.9)),
  hl_spyglass: () => OUT(_p('M3.5 24 L7.5 20 L12 24.5 L8 28.5Z', '#8a6020') + _p('M7.5 20 L15 12.5 L19.5 17 L12 24.5Z', IC.gold) + _p('M15 12.5 L21 6.5 L25.5 11 L19.5 17Z', '#c89a48') + _p('M21 6.5 L24 3.5 L28.5 8 L25.5 11Z', '#e8c878') + _s('M10.5 22 l2.5 2.5 M17.5 14.5 l2.5 2.5', IC.goldD, 1)),
  hl_ring: () => `<circle cx="16" cy="20.5" r="7.5" fill="none" stroke="${IC.D}" stroke-width="5.4"/><circle cx="16" cy="20.5" r="7.5" fill="none" stroke="${IC.gold}" stroke-width="3.2"/>` + OUT(_r(10, 5.5, 12, 8.5, IC.gold, 2) + _p('M13.8 7.6 h4.4 v2.6 q0 2.1 -2.2 3 q-2.2 -0.9 -2.2 -3z', IC.red, NS)),
  hl_compass: () => OUT(_c(16, 5, 2.3, IC.metal) + _c(16, 18, 11, IC.metal) + _c(16, 18, 8.4, '#f0ece0', NS) + _p('M16 10.5 L18.3 18 L13.7 18Z', IC.red, NS) + _p('M13.7 18 L18.3 18 L16 25.5Z', IC.metalD, NS) + _c(16, 18, 1.2, IC.D, NS) + _s('M16 7.5 v1.5 M16 27 v1.5 M5.5 18 h1.5 M25 18 h1.5', IC.metalD, 0.9)),
  hl_derringer: () => OUT(_r(5, 10, 20, 5.5, IC.metal, 1.5) + _r(5.5, 10.5, 19, 1.8, '#d4d8dc', 0.8, NS) + _p('M18.5 15 L25 15 L26.5 25.5 Q26.5 27.5 24.5 27.5 L21.5 27.5 Q19.5 27.5 19.5 25.5Z', '#f0ead8') + _s('M21.6 18 q1.4 3 0 6.5', '#b8a8d0', 1)) + _s('M13.5 15.5 q0 4.2 4 4.2', IC.D, 1.3),
  hl_deed: () => OUT(_r(6, 4.5, 20, 23, '#efe4c4', 1) + _s('M9.5 9.5 H22.5 M9.5 13 H22.5 M9.5 16.5 H17.5', '#8a7a5a', 1) + _c(20, 22, 4.2, IC.red) + _p('M20 19.8 l2 2.2 l-2 2.2 l-2 -2.2z', '#7a1a14', NS)),
  hl_locket: () => _s('M7 2.5 Q16 13 25 2.5', IC.goldD, 1.4) + OUT(_c(16, 10.5, 1.7, IC.gold) + _e(16, 20.5, 8, 9.5, IC.gold) + _e(16, 20.5, 5.8, 7.2, IC.goldD, 0, NS) + _e(16, 20.5, 4.2, 5.6, '#e8d8b8', 0, NS) + _c(16, 18.8, 1.8, '#8a6a58', NS) + _e(16, 24, 2.7, 1.9, '#8a6a58', 0, NS)),
  hl_musicbox: () => OUT(_p('M5 12 L9 4.5 H26.5 L22.5 12Z', '#7a4a28') + _r(5, 12, 17.5, 14.5, '#8a5a32', 1) + _p('M22.5 12 L26.5 4.5 V19 L22.5 26.5Z', '#5a3418') + _r(8, 15, 11.5, 4, '#c8a860', 1) + _c(13.8, 22.5, 1.5, IC.gold, NS)) + _s('M28 9 q2 -1.8 1.3 -4.5', '#6a9ad0', 1.2),
  hl_brooch: () => OUT(_e(16, 16, 11.5, 9.5, IC.gold) + _e(16, 16, 8.6, 6.8, IC.goldD, 0, NS) + _e(16, 16, 6.2, 4.8, '#b8202a') + _e(14.2, 14.6, 1.9, 1.2, '#f08888', -20, NS) + [[4.8, 16], [27.2, 16], [16, 6.8], [16, 25.2]].map(([x, y]) => _c(x, y, 1.5, '#f0ead8')).join('')),
  tale_horse: () => OUT(_p('M7 9 q2 -4 6 -3 l1 -2 1.6 2.4 q2 1.6 1.4 4.6 h7 q3 .6 2.6 4.4 l1.6 9.6 h-3 l-1.8 -7 h-6 l-.6 7 h-3 l-.8 -9.4 q-1.6 -2.6 -1 -4.6 l-3 .6 q-1.6 -.6 -2 -2z', '#a8763f') + _r(9, 26, 18, 2.2, '#7a5230') + _c(12.2, 8.6, .7, '#3a2414', NS)),
  hl_cufflinks: () => OUT(_r(4.5, 13, 4, 7.5, IC.goldD, 1) + _c(11.5, 16.5, 6.4, IC.gold) + _c(11.5, 16.5, 4.2, IC.goldD, NS) + _p('M10 15 h3 v2 q0 1.6 -1.5 2.4 q-1.5 -0.8 -1.5 -2.4z', IC.red, NS)
    + _r(23.5, 4.5, 4, 7.5, IC.goldD, 1) + _c(21, 11, 6, IC.gold) + _c(21, 11, 3.9, IC.goldD, NS) + _p('M19.6 9.6 h2.8 v1.9 q0 1.5 -1.4 2.2 q-1.4 -0.7 -1.4 -2.2z', IC.red, NS)),
  arrowhead: IK.arrowhead, dino_bone: IK.bone, old_coin: IK.coin, cig_card: IK.card,
  bedroll: IK.bedroll, fishing_rod: IK.rod, gold_pan: IK.pan, pickaxe: IK.pickaxe, axe: IK.axe, firewood: IK.firewood, shovel: IK.shovel, canteen: IK.canteen, lantern: IK.lantern, hay: IK.hay, horse_brush: IK.brush,
  horse_reviver: IK.syringe, horse_tonic: () => IK.flask('#8ab040'), bait: IK.worm, harmonica: IK.harmonica, treasure_map: () => IK.scroll(true), region_map: () => IK.scroll(false),
  coat_duster: () => IK.coat('#6b5a44'), coat_sheep: () => IK.coat('#8a6a4a'), coat_fur: () => IK.coat('#4a3a2c'), coat_poncho: () => IK.poncho('#9a4a2a'), coat_linen: () => IK.shirt('#d8cdb4'),
  mask_bandana: () => OUT(_p('M4 10 Q16 7 28 10 L26 15 Q22 26 16 28 Q10 26 6 15Z', '#a8281f') + _p('M4 10 Q16 7 28 10 L27.4 12.5 Q16 9.5 4.6 12.5Z', '#7e1c16', NS) + [[10, 16], [16, 15], [22, 16], [13, 21], [19, 21], [16, 25]].map(([x, y]) => _c(x, y, 1, IC.L, NS)).join('') + _p('M27 11 L31 8.5 L30 13Z', '#a8281f')),
  mask_sack: () => OUT(_p('M7 27 Q4 14 8 8 Q16 1 24 8 Q28 14 25 27Z', '#c8a870') + _e(12, 14, 2.4, 2, IC.D, 0, NS) + _e(20, 14, 2.4, 2, IC.D, 0, NS) + _s('M7 24 Q16 21 25 24', '#7a5a30', 1.6) + _s('M10 9 l1 2 M18 7 l1 2 M22 19 l1 2 M11 20 l1 1', '#9a7a48', 0.9)),
  hat_cowboy: () => IK.hat('cowboy', '#6a4a30'), hat_bowler: () => IK.hat('bowler', '#2a2420'), hat_flat: () => IK.hat('flat', '#5a5048'), hat_wide: () => IK.hat('wide', '#a08a64'), hat_boss: () => IK.hat('boss', '#7a6a54'), hat_straw: () => IK.hat('straw', '#d4ba7a'), hat_top: () => IK.hat('top', '#26222a'), hat_fur: () => IK.hat('fur', '#7a5a3a'), hat_bonnet: () => IK.hat('bonnet', '#8a6a7a'),
  dynamite: IK.dynamite,
  // terzinin senin postundan diktikleri
  coat_buck: () => IK.coat('#a0703e'), coat_wolf: () => IK.coat('#7d7d7d'), coat_cougar: () => IK.shirt('#b8905c'), coat_gator: () => IK.shirt('#4a5a36'), coat_bison: () => IK.coat('#4a3322'), coat_bear: () => IK.coat('#4a3020'),
  coat_lg_ghost: () => IK.coat('#e6e6e0') + IK.lgStar(), coat_lg_scar: () => IK.coat('#3a2418') + IK.lgStar(), coat_lg_gold: () => IK.coat('#d8a838') + IK.lgStar(),
  coat_lg_crown: () => IK.coat('#8a5a32') + IK.lgStar(), coat_lg_iron: () => IK.coat('#2e2016') + IK.lgStar(), coat_lg_tooth: () => IK.shirt('#3e4a2c') + IK.lgStar(),
  // efsanevi av ve balık
  lg_ghost_pelt: () => IK.pelt('#ecece6', 'rgba(190,200,215,0.35)') + IK.lgStar(), lg_scar_pelt: () => IK.hide2('#3a2418') + IK.lgStar(), lg_gold_pelt: () => IK.pelt('#d8a838', 'rgba(255,240,180,0.35)') + IK.lgStar(),
  lg_crown_hide: () => IK.pelt('#8a5a32') + IK.lgStar(), lg_iron_hide: () => IK.hide2('#2e2016') + IK.lgStar(), lg_tooth_skin: () => IK.hide2('#2e3a22') + IK.lgStar(),
  lg_scar_claw: () => IK.claw() + IK.lgStar(), lg_crown_antler: () => IK.antler() + IK.lgStar(), lg_iron_horn: () => IK.horn() + IK.lgStar(), lg_tooth_fang: () => IK.fang() + IK.lgStar(),
  lg_fish_ghost: () => IK.fish('#c8d0d8', '#f0f4f8') + IK.lgStar(), lg_fish_copper: () => IK.fish('#c87838', '#f0c090') + IK.lgStar(), lg_fish_whisker: () => IK.whisker('#4a4a40', '#8a8a70') + IK.lgStar(), lg_fish_jaw: () => IK.fish('#4a6a40', '#c8d0a0') + IK.lgStar(),
};

/* ---------------- Silahlar (48x24) ---------------- */
const WPN_ICON = {
  fists: () => OUT(_p('M17 7 h14 q4 0 4 4 v7 q0 5 -5 5 h-9 q-4 0 -4 -4z', '#e0b48c') + _s('M21 7 V13 M25 7 V13 M29 7.5 V13', 'rgba(0,0,0,0.35)', 1) + _p('M17 14 q-4 0 -4 3 q0 3 4 3', '#d0a07a')),
  knife: () => OUT(_p('M20 13 L42 9.5 Q46 10 44 13 L20 15.5Z', IC.metal) + _s('M22 13.3 L42 10.5', 'rgba(255,255,255,0.6)', 0.8) + _r(8, 12, 12, 5, IC.W, 2) + _r(18.5, 10.5, 2, 8, IC.metalD, 1)),
  revolver: (m = IC.metal) => OUT(_r(20, 7, 22, 3.6, m, 1) + _r(20, 10, 14, 1.6, shadeHex(m, -0.2), 0.5) + _r(13, 5.5, 9, 8, IC.metalD, 2) + _p('M11 6 L20 6 L20 13 L17 13 L14 21 L8 21 Q6 21 7 18 L10 12Z', m) + _p('M9 13 L15.5 13 L13 21 L8.5 21 Q6.8 21 7.4 18.5Z', IC.W) + _s('M17 13 Q17 17 20.5 16', IC.metalD, 1.2) + _c(17.5, 9.5, 1, IC.D, NS)),
  repeater: (m = IC.metal, rc = '#c8a040') => OUT(_r(18, 8, 28, 2.6, m, 1) + _r(18, 10.6, 24, 1.8, shadeHex(m, -0.25), 0.8) + _p('M2 12 L12 9 L19 9 L19 13 L12 14 L4 18Z', IC.W) + _r(12, 8, 8, 5.5, rc, 1) + _s('M13 13.5 Q12 19 17 19 Q19 18 18 13.5', m, 1.4)),
  rifle: () => OUT(_r(16, 9, 30, 2.4, IC.metal, 1) + _p('M2 12 L12 9 L22 9.5 L30 10.5 L30 12.5 L20 12.8 L12 14 L4 18Z', IC.W) + _r(14, 5, 12, 2.8, IC.metalD, 1.2) + _r(16, 7.6, 2, 2, IC.metalD, 0) + _r(23, 7.6, 2, 2, IC.metalD, 0) + _r(12, 8.6, 4, 4, IC.metalD, 0.5)),
  shotgun: () => OUT(_r(18, 7.6, 26, 2.2, IC.metal, 1) + _r(18, 9.8, 26, 2.2, shadeHex(IC.metal, -0.2), 1) + _p('M2 12 L12 8.5 L19 8.5 L19 12.5 L12 13.5 L4 18Z', IC.W) + _r(13, 8, 7, 5, IC.metalD, 1) + _p('M20 12 L32 12 L31 14 L21 14Z', IC.W)),
  bow: () => _s('M14 2.5 Q30 12 14 21.5', IC.D, 4) + _s('M14 2.5 Q30 12 14 21.5', IC.W, 2.2) + _s('M14 2.5 L14 21.5', IC.L, 0.8) + OUT(_s('M6 12 L40 12', IC.M, 1.4) + _p('M40 10 L45 12 L40 14Z', IC.metal) + _p('M6 12 L3 9.5 L8 12 L3 14.5Z', IC.red)),
  dynamite: () => `<g transform="translate(8 -4) scale(0.95)">${IK.dynamite()}</g>`,
  torch: () => `<g transform="translate(6 -6) scale(0.98)">${IK.torch()}</g>`, molotov: () => `<g transform="translate(8 -6) scale(0.95)">${IK.molotov()}</g>`,
  lasso: () => _s('M24 12 m-10 0 a10 7.5 0 1 0 20 0 a10 7.5 0 1 0 -20 0 M24 12 m-7.5 0 a7.5 5.5 0 1 0 15 0 a7.5 5.5 0 1 0 -15 0 M24 12 m-5 0 a5 3.6 0 1 0 10 0 a5 3.6 0 1 0 -10 0', IC.D, 3.6)
    + _s('M24 12 m-10 0 a10 7.5 0 1 0 20 0 a10 7.5 0 1 0 -20 0 M24 12 m-7.5 0 a7.5 5.5 0 1 0 15 0 a7.5 5.5 0 1 0 -15 0 M24 12 m-5 0 a5 3.6 0 1 0 10 0 a5 3.6 0 1 0 -10 0', '#c8a870', 2)
    + _s('M33 16 Q40 20 45 15', IC.D, 3.6) + _s('M33 16 Q40 20 45 15', '#c8a870', 2),
};
WPN_ICON.cattleman = () => WPN_ICON.revolver(IC.metal);
WPN_ICON.schofield = () => WPN_ICON.revolver('#c8ccd4');
WPN_ICON.winchester = () => WPN_ICON.repeater('#b8bcc0', '#e0b848');

/* ---------------- Tek renkli glifler ---------------- */
const GLYPHS = {
  heart: k => _p('M16 27 C6 20 3 14 5 9.5 C7 5 13 5 16 10 C19 5 25 5 27 9.5 C29 14 26 20 16 27Z', k),
  bolt: k => _p('M18.5 3 L8 18 H15 L13 29 L24 13 H17Z', k),
  deadeye: k => _s('M4 16 Q16 5 28 16 Q16 27 4 16Z', k, 2) + _c(16, 16, 4.2, k) + _s('M16 2 V7 M16 25 V30 M2 16 H6 M26 16 H30', k, 1.8),
  meat: k => _e(12.5, 12.5, 8.5, 7, k, -40) + _s('M18 18 L24.5 24.5', k, 3.4) + _c(26, 24, 2.1, k) + _c(24, 26.5, 2.1, k),
  drop: k => _p('M16 3.5 C16 3.5 7 14.5 7 20 A9 9 0 0 0 25 20 C25 14.5 16 3.5 16 3.5Z', k),
  moon: k => _p('M19 3.5 A12.5 12.5 0 1 0 28.5 22 A10 10 0 0 1 19 3.5Z', k),
  soap: k => _r(5, 14, 17, 12, k, 4) + _c(22, 9, 3.5, 'none', ` stroke="${k}" stroke-width="1.8"`) + _c(27, 15, 2, 'none', ` stroke="${k}" stroke-width="1.5"`) + _c(15, 7, 2.4, 'none', ` stroke="${k}" stroke-width="1.5"`),
  horse: k => _p('M9 29 L10.5 19 Q7 16.5 8.5 12 L12 6 L12.5 2.5 L15 5.5 Q20 4.5 24 9 Q28 13.5 27.5 17.5 L24.5 19.5 L21 16.5 Q19 19.5 20 23.5 L21 29Z', k) + _c(18, 10, 1.1, 'rgba(0,0,0,0.6)'),
  snow: k => _s('M16 3 V29 M4.7 9.5 L27.3 22.5 M4.7 22.5 L27.3 9.5 M13 5 L16 8 L19 5 M13 27 L16 24 L19 27 M5 13 L9 12 L8 8 M27 19 L23 20 L24 24 M5 19 L9 20 L8 24 M27 13 L23 12 L24 8', k, 1.8),
  sun: k => _c(16, 16, 6.5, k) + _s('M16 2.5 V6.5 M16 25.5 V29.5 M2.5 16 H6.5 M25.5 16 H29.5 M6.5 6.5 L9.3 9.3 M22.7 22.7 L25.5 25.5 M6.5 25.5 L9.3 22.7 M22.7 9.3 L25.5 6.5', k, 2),
  skull: k => _p('M16 3.5 C8 3.5 5 9 5 14 C5 18 7 20 9 21 V26 H23 V21 C25 20 27 18 27 14 C27 9 24 3.5 16 3.5Z', k) + _c(11.5, 14.5, 3, 'rgba(0,0,0,0.75)') + _c(20.5, 14.5, 3, 'rgba(0,0,0,0.75)') + _p('M16 17.5 L14.5 20.5 H17.5Z', 'rgba(0,0,0,0.75)') + _s('M12.5 23 V26 M16 23 V26 M19.5 23 V26', 'rgba(0,0,0,0.6)', 1.2),
  sick: k => _r(13, 3, 6, 18, k, 3) + _c(16, 24, 5, k) + _r(15, 8, 2, 12, 'rgba(0,0,0,0.5)', 1) + _s('M22 8 H26 M22 12 H25 M22 16 H26', k, 1.5),
  mug: k => _r(7, 9, 14, 18, k, 2) + _s('M21 13 q6 0 6 5 q0 5 -6 5', k, 2.5) + _p('M6 10 q0 -5 5 -4 q2 -3 5 -1 q4 -2 5 2 q2 2 -1 3 h-13z', k),
  steam: k => _s('M9 27 q-4 -5 0 -10 q4 -5 0 -11 M16 27 q-4 -5 0 -10 q4 -5 0 -11 M23 27 q-4 -5 0 -10 q4 -5 0 -11', k, 2.2),
  fire: k => _p('M16 29 C9 29 6 24 7 19 C8 14 12 12 12 7 C16 9 17 13 17 15 C19 13 19 11 19 9 C23 12 26 16 25 21 C24.5 26 21 29 16 29Z', k) + _p('M16 27 C13 27 12 24.5 13 22 C14 19.5 16 19 16 16 C18 18.5 20 20.5 19.5 23 C19 25.5 18 27 16 27Z', 'rgba(0,0,0,0.35)'),
  flies: k => _e(10, 20, 3.5, 2.5, k) + _e(8, 17, 3, 1.6, k, -30) + _e(12, 17, 3, 1.6, k, 30) + _e(22, 10, 3.5, 2.5, k) + _e(20, 7, 3, 1.6, k, -30) + _e(24, 7, 3, 1.6, k, 30) + _s('M4 26 q6 -4 10 -2 M18 16 q4 -2 8 -1', k, 1),
  feet: k => _e(11, 20, 4, 6.5, k, -10) + _c(8.5, 11.5, 1.5, k) + _c(11, 10.5, 1.4, k) + _c(13.5, 11, 1.3, k) + _e(21, 13, 4, 6.5, k, 10) + _c(18.5, 4.5, 1.5, k) + _c(21, 3.5, 1.4, k) + _c(23.5, 4, 1.3, k),
  store: k => _p('M3.5 12 L7 5 H25 L28.5 12Z', k) + _r(5, 13, 22, 14, k) + _r(13, 18, 6, 9, 'rgba(0,0,0,0.6)') + _s('M10 5 L8.5 12 M16 5 V12 M22 5 L23.5 12', 'rgba(0,0,0,0.55)', 1.2),
  glass: k => _p('M8 7 H24 L21 27 H11Z', k) + _p('M9.5 14 H22.5 L21 25 H11Z', 'rgba(0,0,0,0.3)') + _s('M8 7 H24', k, 2),
  star: k => _p('M16 2.5 L19.8 11.5 L29.5 12.3 L22.2 18.7 L24.4 28.2 L16 23.2 L7.6 28.2 L9.8 18.7 L2.5 12.3 L12.2 11.5Z', k) + _c(16, 16, 3.2, 'rgba(0,0,0,0.4)'),
  cross: k => _r(12.5, 4, 7, 24, k, 1) + _r(4, 12.5, 24, 7, k, 1),
  gun: k => _r(14, 9, 16, 4, k, 1) + _r(9, 8, 8, 8, k, 2) + _p('M8 9 L15 9 L15 15 L13 15 L10.5 26 L4.5 26 Q3 26 3.5 23 L6 15Z', k) + _s('M13 15 Q13 20 17 19', k, 1.6),
  cleaver: k => _p('M4 7 H21 V20 Q13 22 4 20Z', k) + _c(8, 11, 1.6, 'rgba(0,0,0,0.6)') + _r(20, 11, 9, 4, k, 2),
  horseshoe: k => _s('M9 26 L8 14 Q8 5 16 5 Q24 5 24 14 L23 26', k, 5) + [[8.5, 20], [8.3, 14], [23.5, 20], [23.7, 14]].map(([x, y]) => _c(x, y, 0.9, 'rgba(0,0,0,0.7)')).join(''),
  bed: k => _r(3, 17, 26, 6, k, 1) + _r(3, 10, 4, 18, k, 1) + _r(6, 13, 7, 4, k, 2) + _r(25, 15, 4, 13, k, 1) + _r(13, 14, 13, 3, k, 1.5),
  bag: k => _p('M11 9 L9 5 H23 L21 9 Q29 14 28 22 Q27 29 16 29 Q5 29 4 22 Q3 14 11 9Z', k) + _s('M18.5 14.5 Q16 13 13.5 14.5 Q12.5 17 16 18 Q19.5 19 18.5 21.5 Q16 23 13.5 21.5 M16 12 V24', 'rgba(0,0,0,0.65)', 1.6),
  wagon: k => _p('M4 9 Q14 2 24 9 V18 H4Z', k) + _r(3, 17, 23, 4, k, 1) + _c(9, 24, 4, k) + _c(22, 24, 4, k) + _c(9, 24, 1.4, 'rgba(0,0,0,0.6)') + _c(22, 24, 1.4, 'rgba(0,0,0,0.6)') + _s('M26 19 H30', k, 2),
  car: k => _p('M2 21 V16 Q2 14 5 13.5 L9 13 L12.5 8.5 Q13.5 7.5 15 7.5 H21 Q22.5 7.5 23.5 8.5 L27 13 Q30 13.5 30 16 V21Z', k) + _p('M13.5 12.5 L15.5 9.5 H18.5 V12.5Z M20.5 9.5 H22 L24 12.5 H20.5Z', 'rgba(0,0,0,0.55)') + _c(9, 22, 3.6, k) + _c(23, 22, 3.6, k) + _c(9, 22, 1.4, 'rgba(0,0,0,0.6)') + _c(23, 22, 1.4, 'rgba(0,0,0,0.6)'),
  train: k => _r(4, 12, 16, 11, k, 1) + _r(18, 7, 10, 16, k, 1) + _r(6, 7, 4, 5, k) + _p('M2 23 H6 L3 27Z', k) + _c(10, 25, 3.2, k) + _c(22, 25, 3.2, k) + _r(20, 9, 6, 5, 'rgba(0,0,0,0.5)'),
  church: k => _r(14, 2, 4, 26, k, 1) + _r(8, 8, 16, 4, k, 1) + _p('M9 28 Q16 23 23 28Z', k),
  mail: k => _r(4, 8, 24, 17, k, 1) + _s('M4.5 9 L16 18.5 L27.5 9', 'rgba(24,14,6,.75)', 1.9),
  wire: k => _r(4, 22, 24, 4, k, 1) + _r(9, 16, 3, 7, k) + _s('M6 18 L24 14.5', k, 2.6) + _e(24.5, 13, 3.4, 2.4, k),
  scroll: k => _r(7, 7, 18, 18, k, 1) + _e(7, 16, 2.4, 9.5, k) + _e(25, 16, 2.4, 9.5, k) + _s('M11 12 H21 M11 16 H21 M11 20 H18', 'rgba(0,0,0,0.55)', 1.4),
  barber: k => _r(11, 4, 10, 24, k, 2) + _s('M11 9 L21 5 M11 15 L21 11 M11 21 L21 17 M11 27 L21 23', 'rgba(0,0,0,0.55)', 2.2) + _r(9, 2.5, 14, 3, k, 1) + _r(9, 26.5, 14, 3, k, 1),
  gas: k => _r(5, 4, 14, 24, k, 2) + _r(3, 26, 18, 3, k, 1) + _r(8, 7.5, 8, 6, 'rgba(0,0,0,0.6)', 1) + _s('M19 14 H22 Q24 14 24 16.5 V22 Q24 24.5 26 24.5 Q28 24.5 28 22 V11.5 L24 7.5', k, 2.2),
  scissors: k => _c(9, 23, 4.5, 'none', ` stroke="${k}" stroke-width="2.4"`) + _c(23, 23, 4.5, 'none', ` stroke="${k}" stroke-width="2.4"`) + _s('M11.5 19.5 L22 4 M20.5 19.5 L10 4', k, 2.6),
  pick: k => `<g transform="rotate(-35 16 16)">${_r(14.5, 7, 3, 23, k, 1) + _p('M3 11 Q16 2 29 11 L28 13.5 Q16 7 4 13.5Z', k)}</g>`,
  axe: k => `<g transform="rotate(30 16 16)">${_r(14.8, 3, 2.6, 26, k, 1) + _p('M17 5 Q27 3 27 11 Q27 17 17 15Z', k)}</g>`,
  anchor: k => _c(16, 6, 3, 'none', ` stroke="${k}" stroke-width="2.2"`) + _s('M16 9 V28 M10 14 H22 M5 19 Q6 28 16 28 Q26 28 27 19', k, 2.6) + _p('M3 20 L7 17 L7.5 22Z M29 20 L25 17 L24.5 22Z', k),
  wheat: k => _s('M16 29 V6', k, 2) + [8, 12, 16, 20].map(y => _e(12.5, y, 3.3, 1.8, k, 35) + _e(19.5, y, 3.3, 1.8, k, -35)).join('') + _e(16, 5, 1.8, 3, k),
  fish: k => _p('M3.5 16 Q12 6.5 22 16 Q12 25.5 3.5 16Z', k) + _p('M21 16 L28 9.5 L27 16 L28 22.5Z', k) + _c(8.5, 14.5, 1.4, 'rgba(0,0,0,0.7)'),
  fox: k => _p('M4 4 L11 10 H21 L28 4 L26 16 Q23 25 16 28 Q9 25 6 16Z', k) + _c(11.5, 15.5, 1.4, 'rgba(0,0,0,0.7)') + _c(20.5, 15.5, 1.4, 'rgba(0,0,0,0.7)') + _c(16, 24, 1.8, 'rgba(0,0,0,0.7)'),
  hut: k => _p('M2.5 16 L16 4 L29.5 16Z', k) + _r(6, 16, 20, 12, k) + _r(13, 20, 6, 8, 'rgba(0,0,0,0.6)') + _s('M4 16 L16 6 L28 16', 'rgba(0,0,0,0.3)', 1),
  house: k => _p('M3 15 L16 4 L29 15Z', k) + _r(6, 15, 20, 13, k) + _r(10, 18, 5, 5, 'rgba(0,0,0,0.55)') + _r(18, 20, 5, 8, 'rgba(0,0,0,0.6)') + _r(21, 5, 4, 7, k),
  tent: k => _p('M2 27 L16 5 L30 27Z', k) + _p('M13 27 L16 16 L19 27Z', 'rgba(0,0,0,0.6)') + _s('M16 5 L16 2', k, 1.6),
  crater: k => _e(16, 18, 13, 8, 'none', 0, ` stroke="${k}" stroke-width="2.4"`) + _e(16, 18, 7, 3.5, k) + _p('M20 4 L24 9 L21 11 L18 8Z', k) + _s('M10 6 L17 13', k, 1.2),
  tree: k => _p('M16 2 L25 13 H20 L27 21 H19 V29 H13 V21 H5 L12 13 H7Z', k),
  ruins: k => _r(4, 24, 24, 4, k) + _r(6, 8, 5, 16, k) + _p('M13 24 V13 L18 11 V24Z', k) + _r(21, 16, 5, 8, k) + _r(4, 5, 9, 3, k),
  ghost: k => _p('M6 29 V14 Q6 3 16 3 Q26 3 26 14 V29 L22.5 25.5 L19 29 L16 25.5 L13 29 L9.5 25.5Z', k) + _c(12.5, 13, 2, 'rgba(0,0,0,0.7)') + _c(19.5, 13, 2, 'rgba(0,0,0,0.7)') + _e(16, 20, 2, 3, 'rgba(0,0,0,0.6)'),
  mine: k => _p('M3 29 V14 Q3 3 16 3 Q29 3 29 14 V29 H24 V15 Q24 8 16 8 Q8 8 8 15 V29Z', k) + _r(10, 20, 12, 6, k, 1) + _c(12.5, 27, 2, k) + _c(19.5, 27, 2, k),
  spring: k => _s('M10 14 q-3 -4 0 -8 M16 14 q-3 -4 0 -8 M22 14 q-3 -4 0 -8', k, 2) + _e(16, 23, 13, 5.5, k) + _s('M8 23 q4 -2 8 0 q4 2 8 0', 'rgba(0,0,0,0.45)', 1.4),
  bones: k => `<g transform="rotate(45 16 16)">${_r(14.5, 5, 3, 22, k, 1) + _c(13.5, 5, 2.6, k) + _c(18.5, 5, 2.6, k) + _c(13.5, 27, 2.6, k) + _c(18.5, 27, 2.6, k)}</g><g transform="rotate(-45 16 16)">${_r(14.5, 5, 3, 22, k, 1) + _c(13.5, 5, 2.6, k) + _c(18.5, 5, 2.6, k) + _c(13.5, 27, 2.6, k) + _c(18.5, 27, 2.6, k)}</g>`,
  gallows: k => _r(5, 4, 3, 25, k) + _r(5, 4, 20, 3, k) + _r(2, 26, 12, 3, k) + _s('M8 12 L13 7', k, 2.2) + _s('M22 7 V14', k, 1.4) + _c(22, 17, 3, 'none', ` stroke="${k}" stroke-width="1.8"`),
  wheel: k => _c(16, 16, 11.5, 'none', ` stroke="${k}" stroke-width="3"`) + _c(16, 16, 3.2, k) + _s('M16 5 V27 M5 16 H27 M8.2 8.2 L23.8 23.8 M8.2 23.8 L23.8 8.2', k, 1.8),
  lighthouse: k => _p('M12 29 L13.5 11 H18.5 L20 29Z', k) + _r(11.5, 6, 9, 5, k, 1) + _p('M11 6 L16 2 L21 6Z', k) + _s('M20.5 8 L28 5 M20.5 9 L28 12 M11.5 8 L4 5 M11.5 9 L4 12', k, 1.4) + _r(13, 17, 6, 2.2, 'rgba(0,0,0,0.5)') + _r(12.6, 23, 6.8, 2.2, 'rgba(0,0,0,0.5)'),
  swords: k => _s('M5 5 L24 24 M27 5 L8 24', k, 2.6) + _s('M19 27 L27 19 M13 27 L5 19', k, 2.4) + _c(26, 26, 1.8, k) + _c(6, 26, 1.8, k),
  fort: k => _p('M5 29 V8 H9 V11 H12 V8 H16 V11 H19 V8 H23 V11 H27 V29Z', k) + _p('M13 29 V21 Q16 17 19 21 V29Z', 'rgba(0,0,0,0.6)'),
  derrick: k => _p('M9 29 L14.2 4 H17.8 L23 29 H20.4 L16 7.5 L11.6 29Z', k) + _s('M12.2 23 H19.8 M13.4 17 H18.6 M14.5 11.5 H17.5 M12.2 23 L18.6 17 M19.8 23 L13.4 17 M13.4 17 L17.5 11.5 M18.6 17 L14.5 11.5', k, 1.1) + _r(6, 27.5, 20, 2.5, k) + _r(13.4, 2, 5.2, 2.6, k),
  refinery: k => _r(5, 9, 6, 20, k) + _p('M4.5 9 L8 4.5 L11.5 9Z', k) + _r(20, 3, 3.5, 13, k) + _r(13, 17, 15, 12, k, 2) + _s('M11 14 H21', k, 1.6) + _r(2, 28, 28, 2.5, k),
  windmill: k => _p('M13 29 L14.5 14 H17.5 L19 29Z', k) + `<g transform="rotate(20 16 12)">${_p('M16 12 L14 1 H18Z', k)}${_p('M16 12 L27 10 V14Z', k)}${_p('M16 12 L18 23 H14Z', k)}${_p('M16 12 L5 14 V10Z', k)}</g>` + _c(16, 12, 2, k),
  palm: k => _s('M15 29 Q17 20 15 10', k, 3) + _p('M15 10 Q8 4 2 9 Q9 7 15 10Z', k) + _p('M15 10 Q22 3 29 8 Q22 7 15 10Z', k) + _p('M15 10 Q10 12 7 19 Q12 13 15 10Z', k) + _p('M15 10 Q21 12 24 19 Q19 13 15 10Z', k) + _p('M15 10 Q15 3 19 1 Q16 5 15 10Z', k),
  mask: k => _p('M3 10 Q16 6 29 10 L27 16 Q23 27 16 28.5 Q9 27 5 16Z', k) + _s('M9 15 Q16 13 23 15', 'rgba(0,0,0,0.45)', 1.4) + _c(12, 20, 1.2, 'rgba(0,0,0,0.45)') + _c(20, 20, 1.2, 'rgba(0,0,0,0.45)') + _c(16, 23.5, 1.2, 'rgba(0,0,0,0.45)'),
  witness: k => _p('M3 16 Q16 4 29 16 Q16 28 3 16Z', k) + _c(16, 16, 5, 'rgba(0,0,0,0.7)') + _p('M14.8 9 H17.2 L16.8 17 H15.2Z', k) + _c(16, 20, 1.3, k),
  eye: k => _p('M3 16 Q16 4 29 16 Q16 28 3 16Z', k) + _c(16, 16, 5, 'rgba(0,0,0,0.7)') + _c(17.5, 14.5, 1.5, k),
  paw: k => _e(16, 21, 7, 6, k) + _c(8, 13, 2.6, k) + _c(13, 9, 2.6, k) + _c(19, 9, 2.6, k) + _c(24, 13, 2.6, k),
  grave: k => _p('M3 29 Q16 21 29 29Z', k) + _r(14, 5, 4, 20, k) + _r(9, 9, 14, 4, k),
  arch: k => _p('M3 29 V13 Q3 4 16 4 Q29 4 29 13 V29 H23 V15 Q23 10 16 10 Q9 10 9 15 V29Z', k),
  question: k => _s('M10.5 11 Q10.5 4.5 16 4.5 Q22 4.5 22 10 Q22 14 17 16.5 Q16 17.5 16 20', k, 3) + _c(16, 26, 2.2, k),
  hedef: k => _p('M5.4 3.6 C10 9.2 13 12.4 16.2 15 C19.6 11.4 23 7.2 26.2 2.8 L28.6 5.2 C25.4 9.8 22.4 13.8 19 17.2 C22 20 25 23.2 28.4 27.4 L25.2 29.4 C22 25.6 19 22.4 16.2 19.8 C12.8 23 9.2 26.4 5.4 29.2 L3.2 26.4 C7 23.8 10.4 20.8 13.6 17.6 C10.4 14.6 6.8 10.8 3 5.8Z', k),   // elle atılmış X: hedef
  waypoint: k => _p('M16 2 L19 13 L30 16 L19 19 L16 30 L13 19 L2 16 L13 13Z', k),
  cart: k => _s('M3 6 H7 L10 22 H25 L28 10 H8', k, 2.4) + _c(12, 26, 2.2, k) + _c(23, 26, 2.2, k) + _p('M9 11 H27 L25 20 H11Z', k),
  bowl: k => _s('M11 10 q-1.5 -2 0 -4 M16 10 q-1.5 -2 0 -4 M21 10 q-1.5 -2 0 -4', k, 1.6) + _p('M3.5 15 h25 q-1 11 -12.5 11 q-11.5 0 -12.5 -11z', k),
  cards: k => `<g transform="rotate(-12 12 18)">${_r(5, 8, 13, 19, k, 2)}</g><g transform="rotate(12 20 18)">${_r(14, 6, 13, 19, k, 2)}</g>` + _p('M20.5 11 C18 14 17 15.5 20.5 19 C24 15.5 23 14 20.5 11Z', 'rgba(0,0,0,0.65)'),
  fist: k => _p('M7 9 h14 q4 0 4 4 v7 q0 7 -7 7 h-7 q-4 0 -4 -4z', k) + _s('M11 9 V14 M15 9 V14 M19 9 V14', 'rgba(0,0,0,0.5)', 1.2) + _p('M7 15 q-3.5 0 -3.5 3 q0 3 3.5 3', k),
  talk: k => _p('M4 6 H28 V21 H14 L8 27 V21 H4Z', k) + _s('M9 11 H23 M9 15.5 H19', 'rgba(0,0,0,0.55)', 1.6),
  tub: k => _p('M3 14 H29 V18 Q29 25 21 25 H11 Q3 25 3 18Z', k) + _s('M7 25 L6 28 M25 25 L26 28 M6 14 V7 Q6 4 9 4 Q12 4 12 7', k, 2) + _c(11, 10, 1.4, k) + _c(16, 9, 1.6, k) + _c(21, 11, 1.2, k),
  scales: k => _r(15, 5, 2, 22, k) + _r(9, 26, 14, 3, k, 1) + _s('M5 9 H27', k, 2) + _p('M2 18 L5 9 L8 18Z M24 18 L27 9 L30 18Z', 'none', ` stroke="${k}" stroke-width="1.2"`) + _p('M1.5 18 H8.5 Q5 22 1.5 18Z M23.5 18 H30.5 Q27 22 23.5 18Z', k),
  bank: k => _p('M2 11 L16 3 L30 11Z', k) + _r(4, 12, 24, 2.5, k) + [6, 12, 18, 24].map(x => _r(x, 15, 2.5, 10, k)).join('') + _r(3, 26, 26, 3, k),
  brush: k => _r(5, 10, 22, 9, k, 4) + _s('M8 20 V27 M11 20 V27.5 M14 20 V27.5 M17 20 V27.5 M20 20 V27.5 M23 20 V27', k, 1.3),
  coin: k => _c(16, 16, 12, k) + _c(16, 16, 8.5, 'none', ' stroke="rgba(0,0,0,0.45)" stroke-width="1.4"') + _s('M19 12 Q16 10.5 13.5 12 Q12.5 14.5 16 15.5 Q19.5 16.5 18.5 19.5 Q16 21 13 19.5 M16 9.5 V22', 'rgba(0,0,0,0.6)', 1.6),
  newspaper: k => _r(4, 6, 24, 21, k, 1) + _r(7, 9, 18, 4, 'rgba(0,0,0,0.55)') + _s('M7 16 H14 M7 19.5 H14 M7 23 H14', 'rgba(0,0,0,0.5)', 1.3) + _r(17, 16, 8, 8, 'rgba(0,0,0,0.4)'),
  door: k => _r(8, 3, 16, 26, k, 1) + _r(10.5, 5.5, 11, 9, 'rgba(0,0,0,0.3)') + _r(10.5, 16.5, 11, 10, 'rgba(0,0,0,0.3)') + _c(21, 17, 1.3, 'rgba(0,0,0,0.7)'),
  hourglass: k => _r(7, 3, 18, 3, k, 1) + _r(7, 26, 18, 3, k, 1) + _p('M9 6 H23 Q23 13 17 16 Q23 19 23 26 H9 Q9 19 15 16 Q9 13 9 6Z', 'none', ` stroke="${k}" stroke-width="2"`) + _p('M11 25 H21 Q20 21 16 19 Q12 21 11 25Z', k),
  quill: k => _p('M27 3 Q12 6 8 22 L10 23 Q20 16 27 3Z', k) + _s('M9 22 L5 29', k, 1.8) + _s('M4 29 H14', k, 1.4),
  back: k => _s('M27 16 H6 M13 8 L5 16 L13 24', k, 2.8),
  note: k => _c(9, 23, 4, k) + _c(23, 20, 4, k) + _r(11.2, 6, 2.2, 17, k) + _r(25, 3, 2.2, 17, k) + _p('M11.2 6 L27.2 3 V8 L11.2 11Z', k),
  chest: k => _p('M4 13 Q4 6 16 6 Q28 6 28 13Z', k) + _r(4, 14, 24, 13, k, 1) + _r(14, 12, 4, 6, 'rgba(0,0,0,0.6)', 1) + _s('M4 14 H28', 'rgba(0,0,0,0.5)', 1.4),
  pot: k => _r(5, 12, 22, 14, k, 3) + _r(3, 10, 26, 3, k, 1) + _s('M9 8 q-1 -2 0 -4 M16 8 q-1 -2 0 -4 M23 8 q-1 -2 0 -4', k, 1.4),
  check: k => _s('M5 17 L12.5 24.5 L27 8', k, 3.4),
  dynamite: k => `<g transform="rotate(-20 16 16)">${_r(6, 9, 6, 19, k, 1) + _r(13, 9, 6, 19, k, 1) + _r(20, 9, 6, 19, k, 1)}</g>` + _s('M17 8 Q16 4 20 3', k, 1.4) + _c(21, 3, 1.8, k),
  candle: k => _r(12, 13, 8, 16, k, 1) + _p('M16 3 Q20 8 16 11 Q12 8 16 3Z', k) + _r(9, 27, 14, 2.5, k, 1),
  map: k => _p('M3 7 L11 4 L21 7 L29 4 V25 L21 28 L11 25 L3 28Z', k) + _s('M11 4 V25 M21 7 V28', 'rgba(0,0,0,0.4)', 1.2) + _s('M7 18 L13 14 L18 19 L25 12', 'rgba(0,0,0,0.6)', 1.6),
  satchel: k => _p('M5 12 Q5 8 9 8 H23 Q27 8 27 12 V25 Q27 28 24 28 H8 Q5 28 5 25Z', k) + _p('M5 12 Q16 20 27 12', 'none', ' stroke="rgba(0,0,0,0.5)" stroke-width="1.5"') + _r(14, 14, 4, 5, 'rgba(0,0,0,0.55)', 1) + _s('M11 8 Q11 3 16 3 Q21 3 21 8', k, 2),
  book: k => _p('M4 6 Q10 4 16 7 Q22 4 28 6 V26 Q22 24 16 27 Q10 24 4 26Z', k) + _s('M16 7 V27', 'rgba(0,0,0,0.5)', 1.3),
  factory: k => _p('M3 29 V16 L10 11 V16 L17 11 V16 L24 11 V29Z', k) + _p('M25.4 29 L26 5 H29 L29.6 29Z', k) + _r(6, 20, 3.6, 4, 'rgba(0,0,0,0.6)') + _r(12.4, 20, 3.6, 4, 'rgba(0,0,0,0.6)') + _r(18.8, 20, 3.4, 9, 'rgba(0,0,0,0.6)'),
  gear: k => _c(16, 16, 8, k) + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="14" y="2.5" width="4" height="6" rx="1" fill="${k}" transform="rotate(${a} 16 16)"/>`).join('') + _c(16, 16, 3.2, 'rgba(0,0,0,0.6)'),
  pad: k => _p('M7 10 H25 Q30 10 30.5 17 L31 24 Q31 28 27 27 L23 22 H9 L5 27 Q1 28 1 24 L1.5 17 Q2 10 7 10Z', k) + _c(24, 15, 1.6, 'rgba(0,0,0,0.6)') + _c(21, 18, 1.6, 'rgba(0,0,0,0.6)') + _s('M8 13 V19 M5 16 H11', 'rgba(0,0,0,0.6)', 1.8),
  cash: k => _r(3, 8, 26, 16, k, 2) + _c(16, 16, 4.5, 'rgba(0,0,0,0.45)') + _c(7, 12, 1.4, 'rgba(0,0,0,0.4)') + _c(25, 20, 1.4, 'rgba(0,0,0,0.4)'),
  pin: k => _p('M16 30 Q7 19 7 12 A9 9 0 0 1 25 12 Q25 19 16 30Z', k) + _c(16, 12, 3.5, 'rgba(0,0,0,0.6)'),
  lamp: k => _s('M11 7 Q16 1 21 7', k, 1.6) + _p('M10 9 L16 5.5 L22 9Z', k) + _r(10, 9, 12, 16, 'none', 2, ` stroke="${k}" stroke-width="2"`) + _e(16, 17.5, 2.6, 4, k) + _r(9, 25, 14, 3, k, 1),
  flask: k => _p('M13 4 h6 v6 l5 7 q2 3 0 6 q-2 4 -6 4 h-4 q-4 0 -6 -4 q-2 -3 0 -6 l5 -7z', k),
  heartp: k => GLYPHS.heart(k),
  ammo: k => [7, 14, 21].map(x => _p(`M${x} 27 V13 Q${x} 6 ${x + 2.5} 4 Q${x + 5} 6 ${x + 5} 13 V27Z`, k) + _r(x - 0.5, 23, 6, 4, 'rgba(0,0,0,0.35)')).join(''),
  dice: k => _r(4, 8, 18, 18, k, 3) + _c(9, 13, 1.8, 'rgba(0,0,0,0.65)') + _c(17, 21, 1.8, 'rgba(0,0,0,0.65)') + _c(13, 17, 1.8, 'rgba(0,0,0,0.65)') + `<g transform="rotate(20 22 12)">${_r(16, 4, 12, 12, k, 2.5)}</g>` + _c(22, 10, 1.4, 'rgba(0,0,0,0.65)'),
  trophy: k => _p('M9 4 H23 V11 Q23 19 16 20 Q9 19 9 11Z', k) + _s('M9 7 H4 Q4 14 10 15 M23 7 H28 Q28 14 22 15', k, 2) + _r(14.5, 20, 3, 5, k) + _r(10, 25, 12, 3.5, k, 1),
  cloud: k => _p('M8 25 Q2.5 25 2.5 20 Q2.5 15.2 7.8 15 Q8.8 8.5 15.2 8.5 Q20.6 8.5 22.4 13.2 Q29.5 13 29.5 19 Q29.5 25 23.5 25Z', k),
  rain: k => _p('M8 19.5 Q3.5 19.5 3.5 15.4 Q3.5 11.4 7.9 11.3 Q8.8 6 14.6 6 Q19.4 6 20.9 9.9 Q27.5 9.7 27.5 14.8 Q27.5 19.5 22.4 19.5Z', k) + _s('M9.5 23 L7.8 28 M15.5 23 L13.8 28 M21.5 23 L19.8 28', k, 2.2),
  hammer: k => `<g transform="rotate(38 16 16)">${_r(14.4, 9, 3.2, 20, k, 1) + _p('M7 4 H22 Q27 5 28 10 L22.5 9.5 V11 H7Z', k)}</g>`,
  shield: k => _p('M16 2.5 L27.5 6.5 V15 Q27 24.5 16 29.5 Q5 24.5 4.5 15 V6.5Z', k) + _p('M16 6.5 L23.8 9.2 V15 Q23.4 21.6 16 25.4Z', 'rgba(0,0,0,0.35)'),
  crate: k => _r(4, 7, 24, 20, k, 1) + _s('M4 12 H28 M4 22 H28 M9 12 L23 22', 'rgba(0,0,0,0.55)', 1.8),
  skill: k => _p('M16 3 L20 12 L29 13 L22 19 L24 28 L16 23.5 L8 28 L10 19 L3 13 L12 12Z', 'none', ` stroke="${k}" stroke-width="2.2"`) + _c(16, 16, 3.5, k),
};

/* PlayStation tuş simgeleri */
const PS_SVG = {
  x: '<svg viewBox="0 0 24 24"><path d="M7 7 L17 17 M17 7 L7 17" stroke="#86a8ff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  o: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="none" stroke="#ff6e6e" stroke-width="2.3"/></svg>',
  sq: '<svg viewBox="0 0 24 24"><rect x="6.8" y="6.8" width="10.4" height="10.4" fill="none" stroke="#f08ad8" stroke-width="2.2"/></svg>',
  tri: '<svg viewBox="0 0 24 24"><path d="M12 5.8 L18.2 16.8 H5.8Z" fill="none" stroke="#62dca9" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 4 L18 11 H14.5 V19 H9.5 V11 H6Z" fill="#e8e8e8"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 20 L18 13 H14.5 V5 H9.5 V13 H6Z" fill="#e8e8e8"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M4 12 L11 6 V9.5 H19 V14.5 H11 V18Z" fill="#e8e8e8"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M20 12 L13 6 V9.5 H5 V14.5 H13 V18Z" fill="#e8e8e8"/></svg>',
  tp: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2.5" fill="none" stroke="#e8e8e8" stroke-width="1.8"/></svg>',
};

/* Emoji → glif eşlemesi (bildirim ve menü metinleri için) */
const EMOJI_GLYPH = {
  '🐴': 'horse', '🏇': 'horse', '⛺': 'tent', '🛏': 'bed', '📜': 'scroll', '♥': 'heart', '❤': 'heart', '✚': 'cross', '🔫': 'gun', '🚂': 'train', '🚚': 'wagon', '🏠': 'house', '⛏': 'pick', '⚒': 'pick',
  '★': 'star', '⭐': 'star', '🍺': 'glass', '🥃': 'glass', '✦': 'waypoint', '🏦': 'bank', '←': 'back', '💰': 'bag', '✝': 'church', '✔': 'check', '☠': 'skull', '🏪': 'store', '🛒': 'cart',
  '❖': 'eye', '🍲': 'bowl', '🍖': 'meat', '🛁': 'tub', '💈': 'barber', '🚪': 'door', '🎵': 'note', '💾': 'quill', '⚓': 'anchor', '🦊': 'fox', '🤢': 'sick', '❄': 'snow', '☀': 'sun', '♨': 'steam',
  '✉️': 'mail', '📨': 'wire', '🔥': 'fire', '🪰': 'flies', '👣': 'feet', '📍': 'pin', '🫗': 'drop', '💧': 'drop', '🧼': 'soap', '🃏': 'cards', '💪': 'fist', '👂': 'talk', '📰': 'newspaper', '⚖': 'scales', '🧽': 'brush',
  '💣': 'dynamite', '🙏': 'candle', '⏳': 'hourglass', '📦': 'chest', '💵': 'cash', '🏮': 'lamp', '🎮': 'pad', '🥩': 'cleaver', '👔': 'scissors', '🪓': 'axe', '🧙': 'hut', '🌾': 'wheat', '☄': 'crater',
  '🌲': 'tree', '🏛': 'ruins', '👻': 'ghost', '🦴': 'bones', '⚰': 'gallows', '🛞': 'wheel', '🗼': 'lighthouse', '🛖': 'hut', '⚔': 'swords', '🏰': 'fort', '🌀': 'windmill', '🌴': 'palm', '👁': 'eye',
  '🐻': 'paw', '🌉': 'arch', '✊': 'fist', '🎲': 'dice', '♠': 'cards', '🎭': 'mask', '🛢': 'derrick', '🤝': 'cash', '🛡': 'swords',
};

/* Toptan malların simgesi: görünüş (GOODS look) ve rengi */
const GOOD_ART = {
  crate: (c) => _r(4, 8, 24, 19, IC.W, 1) + _r(4, 8, 24, 4.4, '#b07a44', 1, NS) + _s('M4 27 L28 12.6 M4 12.6 H28', IC.B, 1.4),
  barrel: (c) => _p('M8 4 H24 Q29 16 24 28 H8 Q3 16 8 4Z', IC.W) + _s('M12.5 4.5 Q10.5 16 12.5 27.5 M19.5 4.5 Q21.5 16 19.5 27.5', IC.B, 1) + _s('M6.4 9.4 H25.6 M6.4 22.6 H25.6', '#3a3634', 2),
  sack: (c) => _p('M11 8 Q4 14 5 23 Q6 29 16 29 Q26 29 27 23 Q28 14 21 8Z', c) + _p('M11 8 L9 3.4 Q16 6 23 3.4 L21 8Z', shadeHex(c, -0.12)) + _s('M10.6 8 H21.4', IC.B, 2) + _s('M10 15 Q8.6 20 10 25', 'rgba(255,255,255,0.35)', 1.6),
  bale: (c) => _r(4, 8, 24, 18, c, 3) + _r(4, 8, 24, 5, 'rgba(255,255,255,0.22)', 3, NS) + _s('M11 8 V26 M21 8 V26', IC.B, 1.8) + _s('M4 17 H28', 'rgba(0,0,0,0.25)', 1),
  basket: (c) => _p('M4 14 H28 L25 28 H7Z', IC.M) + _s('M5 18.6 H27 M6 23.2 H26 M11 14 L12 28 M16 14 V28 M21 14 L20 28', '#8a6436', 1) + _c(9.5, 11.5, 4, c) + _c(16.5, 9.5, 4.6, shadeHex(c, 0.12)) + _c(23, 11.8, 3.8, '#c8583a'),
  churn: (c) => _p('M11 9 H21 L25 15 V26 Q25 29 22 29 H10 Q7 29 7 26 V15Z', c) + _r(10.5, 4, 11, 5, shadeHex(c, 0.15), 1) + _s('M7 18 H25 M7 25 H25', shadeHex(c, -0.3), 1.2) + _s('M7 14 Q2.5 15 5 20 M25 14 Q29.5 15 27 20', shadeHex(c, -0.35), 1.8),
  ties: (c) => _r(3, 9, 26, 5.4, c, 1) + _r(5, 15, 24, 5.4, shadeHex(c, -0.12), 1) + _r(3, 21, 26, 5.4, shadeHex(c, 0.08), 1) + _s('M10 8 V27 M22 8 V27', '#3a2a1a', 1.6),
};
GOOD_ART.hay = GOOD_ART.bale;
/* Kabın üstündeki yuvarlak etikette malın işareti: [glif, renk] */
const GOOD_EM = { dry: ['bowl', '#8a3a24'], drink: ['glass', '#8a3a24'], flour: ['wheat', '#a87a24'], grain: ['wheat', '#5a7a2a'], feed: ['horse', '#6a4a24'], meat: ['meat', '#a8302a'], cloth: ['scissors', '#5a3a6a'], iron: ['horseshoe', '#3a4048'], meds: ['cross', '#c02a20'], wheat: ['wheat', '#c89a2a'],
  fish: ['fish', '#2a5a7a'], salt: ['snow', '#5a7a8a'], sugar: ['drop', '#c86a8a'], coffee: ['mug', '#5a3418'], tobac: ['fire', '#7a4a1a'], hide: ['paw', '#6a3a1a'], coal: ['fire', '#1a1a1c'], soap: ['soap', '#2a6a7a'], tools: ['hammer', '#3a4048'], wear: ['bag', '#2a4a7a'], arms: ['ammo', '#7a5a1a'], guns: ['gun', '#4a2a14'], lux: ['star', '#8a1a3a'] };
const GOOD_COL = { crate: '#e8dcc0', barrel: '#8a3a24', sack: '#d8c494', bale: '#8a6a8a', basket: '#5f8a3a', churn: '#b8bec2', ties: '#8a6238', hay: '#d0ae54' };

/* Tabaka haritası (js/iconart.js); yoksa her şey SVG çizilir */
const ART_MAP = typeof ICON_ART === 'undefined' ? { item: { cols: 1, rows: 1, ids: [] }, wpn: { cols: 1, rows: 1, ids: [] } } : ICON_ART;

const Icons = {
  cache: new Map(),
  svg(inner, vb = '0 0 32 32', cls = 'ic') { return `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`; },
  /* ---------------- görseller ----------------
     Tabaka CSS'te (.pic); burada yalnız hücrenin yeri yazılır. "big" sınıfında 256 piksellik tek resim tabakanın üstüne biner. */
  artOn: true,
  at: Object.fromEntries(Object.entries(ART_MAP).map(([k, A]) => [k, new Map(A.ids.map((id, i) => [id, [i % A.cols, Math.floor(i / A.cols)]]))])),
  art(kind, id, cls, lg) {
    const q = this.artOn && this.at[kind].get(id); if (!q) return '';
    const A = ART_MAP[kind], pos = (i, n) => n > 1 ? Math.round(i / (n - 1) * 1e5) / 1e3 : 0;
    return `<x-ic class="${cls} pic${kind === 'wpn' ? ' pw' : ''}${lg ? ' lg' : ''}" style="background-position:${pos(q[0], A.cols)}% ${pos(q[1], A.rows)}%" aria-hidden="true">`
      + (/\bbig\b/.test(cls) ? `<b style="background-image:url(img/icons/b/${kind === 'wpn' ? 'w_' : ''}${id}.webp)"></b>` : '') + '</x-ic>';
  },
  /* Başarımın kendi çizimi (img/icons/basarim.webp; yalnız gösterildiğinde iner) */
  ach(id, cls = '') {
    const A = typeof ACH_ART === 'undefined' ? null : ACH_ART, i = A ? A.ids.indexOf(id) : -1; if (i < 0) return this.glyph('trophy');
    return `<x-ic class="ic pa ${cls}" style="background-position:${i % A.cols / (A.cols - 1) * 100}% ${Math.floor(i / A.cols) / (A.rows - 1) * 100}%;background-size:${A.cols * 100}% ${A.rows * 100}%" aria-hidden="true"></x-ic>`;
  },
  /* Tabakaları ana menüdeyken indirip çözer; gelmezse SVG çizimlere döner */
  loadArt() {
    if (this.sheets || typeof Image === 'undefined') return;
    const R = document.documentElement.style; for (const k in ART_MAP) R.setProperty('--ic-' + k, `${ART_MAP[k].cols * 100}% ${ART_MAP[k].rows * 100}%`);
    this.sheets = ['esya', 'silah'].map(n => {
      const im = new Image(); im.decoding = 'async'; im.onerror = () => { if (this.artOn) { this.artOn = false; this.cache.clear(); } }; im.src = `img/icons/${n}.webp`; if (im.decode) im.decode().catch(() => {}); return im;
    });
  },
  good(g, cls = 'ic') {
    const k = 'gd:' + g + cls; if (this.cache.has(k)) return this.cache.get(k);
    const art = this.art('item', 'gd_' + g, cls); if (art) { this.cache.set(k, art); return art; }
    const K = GOODS[g] || { look: 'crate' }, look = GOOD_ART[K.look] ? K.look : 'crate', em = GOOD_EM[g], y = { crate: 17.6, barrel: 16, sack: 18.4, bale: 17 }[look],
      s = this.svg(OUT(GOOD_ART[look](K.c || GOOD_COL[look])) + (em && y ? `<circle cx="16" cy="${y}" r="7.4" fill="#f4ead0" stroke="#3a2616" stroke-width="1"/><g transform="translate(${16 - 5.4} ${y - 5.4}) scale(.3375)">${GLYPHS[em[0]](em[1])}</g>` : ''), '0 0 32 32', cls);
    this.cache.set(k, s);
    return s;
  },
  item(id, cls = 'ic') {
    const k = 'i:' + id + cls;
    if (this.cache.has(k)) return this.cache.get(k);
    const f = ITEM_ICON[id] || ITEM_ICON[ITEMS[id]?.iconRef];
    const s = this.art('item', id, cls, ITEMS[id]?.legend) || (f ? this.svg(f(), '0 0 32 32', cls) : this.glyph('satchel', '#efe6d2', cls));
    this.cache.set(k, s);
    return s;
  },
  ammo(a, cls = 'ic') { return this.art('item', 'am_' + a, cls) || this.glyph('ammo', '#d9c8a4', cls + ' g'); },
  cash(cls = 'ic') { return this.art('item', 'cash', cls) || this.glyph('cash', '#cdf0ae', cls + ' g'); },
  /* Terzinin diktiği takım: çanta (bag) ya da eyer (saddle) */
  gear(k, cls = 'ic') { const id = k === 'bag' ? 'satchel' : 'saddle'; return this.art('item', id, cls) || this.glyph(k === 'bag' ? 'satchel' : 'horseshoe', '#efe6d2', cls); },
  weapon(id, cls = 'ic wpn') {
    const k = 'w:' + id + cls;
    if (this.cache.has(k)) return this.cache.get(k);
    const f = WPN_ICON[id];
    const s = this.art('wpn', id, cls) || (f ? this.svg(f(), '0 0 48 24', cls) : '');
    this.cache.set(k, s);
    return s;
  },
  glyph(name, color = 'currentColor', cls = 'ic g') {
    const f = GLYPHS[name];
    if (!f) return '';
    const k = 'g:' + name + color + cls;
    if (this.cache.has(k)) return this.cache.get(k);
    const s = this.svg(f(color), '0 0 32 32', cls);
    this.cache.set(k, s);
    return s;
  },
  /* Tuval için görsel (radar, harita) */
  imgCache: new Map(),
  img(name, color = '#efe6d2', size = 32) {
    const k = name + color + size;
    let im = this.imgCache.get(k);
    if (im) return im;
    const f = GLYPHS[name];
    if (!f) return null;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${f(color)}</svg>`;
    im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    this.imgCache.set(k, im);
    return im;
  },
  /* Metindeki emojileri gliflere çevirir, eşlenmeyenleri kaldırır */
  iconize(str) {
    if (!str || typeof str !== 'string') return str;
    if (!this._re) {
      const keys = Object.keys(EMOJI_GLYPH).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      this._re = new RegExp('(' + keys.join('|') + '|\\p{Extended_Pictographic})\\uFE0F?', 'gu');
    }
    return str.replace(this._re, (m, ch) => {
      const g = EMOJI_GLYPH[ch];
      return g ? this.glyph(g, 'currentColor', 'ic g inl') : '';
    });
  },
};
