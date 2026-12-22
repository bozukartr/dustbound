'use strict';
/* Dikey tanıtım (Instagram Reels, YouTube Shorts): fragmanın son bölümü, aynı müzik ve kesmelerle, vertical.js'in dikey kadrajlarıyla.
   Zamanlar fragmanınkidir; tanıtım START'ta başlar. Ses: sound.py (anlatıcısız) çıktısının aynı bölümü. */
const M = require('./edl.js'), FPS = 30, START = 47.50, END = 73.0;
const CUTS = [[START, 'e1_mask', 0.35], ...M.list.filter(e => e.id && e.f0 / FPS >= 48.7).map(e => [e.f0 / FPS, e.id, e.in / FPS])];
const list = CUTS.map(([t, id, at], i) => { const f0 = Math.round((t - START) * FPS), f1 = Math.round(((i + 1 < CUTS.length ? CUTS[i + 1][0] : END) - START) * FPS); return { i, id: 'dik_' + id, f0, n: f1 - f0, in: Math.round(at * FPS), dir: `${String(i).padStart(2, '0')}_${id}` }; });
/* yazılar: [başlangıç, bitiş, İngilizce, Türkçe, y (yoksa 440)] (fragman saatiyle) */
const CARDS = [[47.62, 48.72, 'AMERICA, 1890', 'AMERİKA, 1890', 1400], [48.95, 50.60, 'OUTRUN THE LAW', 'KANUNDAN KAÇ'], [53.38, 54.80, 'RACE THE TRAIN', 'TRENLE YARIŞ'], [54.98, 56.40, 'SURVIVE THE WILD', 'DOĞADA HAYATTA KAL'], [57.52, 59.60, 'WATCH THE TIMES CHANGE', 'DEVRİN DEĞİŞİMİNİ GÖR'], [62.70, 65.05, 'MAKE YOUR STAND', 'YERİNDE DUR', 285]];
module.exports = { FPS, START, END, list, CARDS };
