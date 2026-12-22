'use strict';
/* Kurgu listesi: her satır [başlangıç sn, çekim, çekimin içindeki başlangıç sn]. Kesmeler müziğin vuruşlarındadır; bir
   çekim sonrakinin başlangıcında biter. null: siyah. Kare hızı 30. */
const FPS = 30, END = 73.24;
const CUTS = [
  [0, 's01_post', 0], [2.07, 's02_sun', 0.2], [4.63, null, 0],
  [5.28, 's03_vista', 0], [9.10, 's04_gallop', 0], [11.05, 's05_train', 0.45], [12.95, 's11_boat', 0], [14.23, 's06_deer', 0.35],
  [15.52, 's07_townin', 0], [17.44, 's08_street', 0.4], [18.73, 's27_city', 0.2],
  [20.32, 's09_axe', 0], [22.24, 's10_home', 0], [23.86, 's12_lasso', 0.1], [25.11, 's13_bow', 0.36], [25.77, 's14_gun', 0.38],
  [28.31, 's15_camp', 0], [31.52, 's16_ridge', 0], [33.43, 's17_gang', 0], [36.00, 's18_saloon', 0],
  [38.55, 's19_street', 0], [41.10, 's20_coach', 0], [43.68, 's21_race', 0], [46.23, 's22_wolves', 0], [48.16, 'q4_wolf', 0], [48.79, 's23_storm', 0], [50.71, 'q6_throw', 0],
  [51.35, 's24_blast', 0.27], [52.64, 's25_law', 0], [54.57, 's26_bear', 0], [55.83, 'q3_rifle', 0.14],
  [56.47, 'q1_punch', 0.04], [57.13, 'q2_hoof', 0.1], [57.75, 'q5_ntrain', 0.66], [58.39, 'v1_race', 0], [59.02, 'v2_coach', 0], [59.67, 'v3_fire', 0.1], [60.32, 'v4_gang', 0.1], [60.95, 'v6_snow', 0],
  [61.60, 's28_rear', 0.34], [62.54, 's29a_wide', 0], [63.35, 's29b_eyes', 0], [64.14, 's29c_foe', 0], [65.11, 's29d_hand', 0], [66.07, 's29e_draw', 0], [66.80, 's30_title', 0],
];
const list = CUTS.map(([t, id, at], i) => { const f0 = Math.round(t * FPS), f1 = Math.round((i + 1 < CUTS.length ? CUTS[i + 1][0] : END) * FPS); return { i, id, f0, n: f1 - f0, in: Math.round(at * FPS), dir: `${String(i).padStart(2, '0')}_${id || 'siyah'}` }; });
module.exports = { FPS, END, list };
