'use strict';
/* Kurgu listesi: her satır [başlangıç sn, çekim, çekimin içindeki başlangıç sn]. Kesmeler müziğin vuruşlarındadır; bir
   çekim sonrakinin başlangıcında biter. null: siyah. Kare hızı 30. VO: anlatıcı satırları (başlangıç sn, dosya anahtarı). */
const FPS = 30, END = 75.8;
const CUTS = [
  [0, 's01_post', 0], [2.07, 's02_sun', 0.2], [4.63, null, 0],
  // toprak ve keşif
  [5.28, 's03_vista', 0], [9.09, 's04_gallop', 0], [10.43, 'b1_canyon', 0.1], [12.38, 'b2_train', 0.1], [14.23, 'b3_arch', 0.1], [15.52, 'b4_spring', 0], [17.44, 'b5_sequoia', 0.1], [18.73, 'b6_ghost', 0],
  // hayat kurmak, devrin değişmesi
  [20.32, 's09_axe', 0], [21.32, 'c2_fell', 0.1], [22.56, 'c3_house', 0], [25.77, 'd1_era', 0], [28.31, 'd2_pass', 0],
  // yüzün örtülü olduğu işler ve saklanması gerekenler
  [31.52, 'e1_mask', 0], [33.43, 's20_coach', 0], [36.00, 'e3_roof', 0.2], [37.28, 'e3_street', 0], [38.55, 'e4_carry', 0], [41.10, 'e5_bury', 0], [43.68, 'e6_sink', 0], [46.23, 'e7_saddle', 0], [48.16, 'e8_unmask', 0],
  // bedeli
  [48.79, 's25_law', 0], [50.71, 'q6_throw', 0], [51.35, 'f3_blast', 0.27], [53.27, 's21_race', 0], [54.87, 's22_wolves', 0.5], [55.83, 's26_bear', 0.1], [56.47, 's18_saloon', 1.2], [57.43, 'g4_carchase', 0],
  [58.39, 's12_lasso', 0.4], [59.02, 's11_boat', 0], [59.67, 's27_city', 0.2], [60.32, 's23_storm', 0.55], [60.95, 'q5_ntrain', 0.7], [61.60, 's28_rear', 0.34],
  [62.54, 's29a_wide', 0], [63.35, 's29b_eyes', 0], [64.14, 's29c_foe', 0], [65.11, 's29d_hand', 0], [66.07, 's29e_draw', 0], [66.80, 's30_title', 0],
];
/* anlatıcı: [anahtar, başlangıç, Türkçe altyazı, İngilizce altyazı]; e iki parça okunur (e1, e2) */
const VO = [
  ['a', 2.45, 'Bu topraklar kimseye söz vermez.', 'This land makes no promises.'],
  ['b', 6.75, 'Sana bir at verir… bir de isim.', 'It gives you a horse… and a name.'],
  ['c', 12.70, 'Ufkun ardında, kimsenin anlatmadığı yerler var.', 'And past the horizon, places no one speaks of.'],
  ['d', 20.80, 'Gerisini sen kurarsın.', 'The rest, you build.'],
  ['e1', 25.95, 'Sonra devir değişir.', 'Then the times change.'],
  ['e2', 29.70, 'Peki ya sen?', 'Will you?'],
  ['f', 31.75, 'Bazı işler, yüzünü saklamanı ister.', 'Some work asks you to hide your face.'],
  ['g', 39.00, 'Bazı sırlar, toprağın altında kalmalı.', 'Some secrets belong under the ground.'],
  ['h', 46.30, 'Ama hiçbir şey sonsuza dek gömülü kalmaz.', 'But nothing stays buried forever.'],
  ['i', 52.70, 'Onlar geldiğinde kaçabilirsin. Ya da durursun.', 'When they come, you can run. Or you can stand.'],
  ['j', 62.75, 'Günün sonunda, geriye bir isim kalır.', 'At the end of the day, all that’s left is a name.'],
  ['k', 69.35, '', ''],
];
const list = CUTS.map(([t, id, at], i) => { const f0 = Math.round(t * FPS), f1 = Math.round((i + 1 < CUTS.length ? CUTS[i + 1][0] : END) * FPS); return { i, id, f0, n: f1 - f0, in: Math.round(at * FPS), dir: `${String(i).padStart(2, '0')}_${id || 'siyah'}` }; });
module.exports = { FPS, END, list, VO };
