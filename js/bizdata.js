'use strict';
/* ==========================================================
   FRONTIER'S END — işletmelerin verisi
   GOODS (js/data.js) toptan mallardır: sandıkla, çuvalla, balyayla depoya girer. PRODS o depodan rafa konan ürünler ve
   verilen hizmetlerdir. Her tarif depodan mal yer; her malın en az bir satıcısı ve bir tüketicisi vardır (tests/e2e/
   bizlink.test.js bunu denetler).
   ---- PRODS[tür]: satır başına bir ürün
     id   anahtar; it: oyuncunun da alıp kullanabildiği eşya (ITEMS), yoksa n adı ve ic simgesi
     p    önerilen fiyat (it varsa ITEMS'tan), w: müşterinin istemesi ağırlığı
     r    bir birim için depodan yenen mal (sandık cinsinden)
     k    'shelf' rafta durur (önceden hazırlanır), 'svc' müşteri gelince yapılır, 'bulk' toptan üretim (out: çıkan mal)
     t    ustanın bir birime harcadığı dakika; par: rafta tutulacak miktar; sp: gece bozulan pay
     eq   en iyi işlediği donanım (BIZ_EQ prod); from: hangi yıldan sonra
   ---- BIZ_T[tür]: cust orta boy kasabada günlük müşteri adayı; items sepetteki kalem; cv saat eğrisi (BIZ_CURVE); cap depo
     sandığı; hrs açılış ve kapanış saati (oyuncu değiştirir); maker ustanın adı; bulk toptan üretime ayrılan dakika (saatte)
   ========================================================== */

const PRODS = {
  bakery: [
    { id: 'bread', it: 'bread', w: 10, r: { flour: 0.012 }, k: 'shelf', t: 1.6, par: 30, sp: 0.3 },
    { id: 'bun', it: 'bun', w: 6, r: { flour: 0.006, sugar: 0.002 }, k: 'shelf', t: 1.2, par: 18, sp: 0.35 },
    { id: 'pie', it: 'pie', w: 3, r: { flour: 0.024, sugar: 0.01, veg: 0.02 }, k: 'shelf', t: 6, par: 6, sp: 0.25 },
    { id: 'pastry', it: 'pastry', w: 1, r: { flour: 0.04, sugar: 0.03, milk: 0.05 }, k: 'shelf', t: 9, par: 4, sp: 0.3 },
    { id: 'cup', n: 'Bir Fincan Kahve', ic: 'coffee', p: 0.1, w: 4, r: { coffee: 0.006 }, k: 'svc', t: 1 },
  ],
  barber: [
    { id: 'shave', n: 'Sakal Tıraşı', ic: 'g:scissors', p: 0.15, w: 6, r: { soap: 0.01 }, k: 'svc', t: 12 },
    { id: 'cut', n: 'Saç Kesimi', ic: 'g:scissors', p: 0.25, w: 5, r: { soap: 0.005 }, k: 'svc', t: 18 },
    { id: 'royal', n: 'Losyonlu Tıraş', ic: 'perfume', p: 0.45, w: 2, r: { soap: 0.012, herbs: 0.015 }, k: 'svc', t: 22 },
    { id: 'soap_bar', it: 'soap_bar', w: 2, r: { soap: 0.012 }, k: 'shelf', t: 0.3, par: 10 },
  ],
  laundry: [
    { id: 'wash', n: 'Bohça Yıkama', ic: 'g:soap', p: 0.22, w: 6, r: { soap: 0.018, coal: 0.012 }, k: 'svc', t: 16 },
    { id: 'iron', n: 'Ütü ve Kola', ic: 'coat_linen', p: 0.16, w: 4, r: { coal: 0.012 }, k: 'svc', t: 10 },
    { id: 'tub', n: 'Sıcak Banyo', ic: 'g:drop', p: 0.5, w: 2.5, r: { soap: 0.018, coal: 0.03 }, k: 'svc', t: 14 },
    { id: 'mend', n: 'Söküğü Dikme', ic: 'coat_duster', p: 0.3, w: 1.5, r: { cloth: 0.015 }, k: 'svc', t: 14 },
  ],
  butcher: [
    { id: 'steak', n: 'Kesme Et', ic: 'raw_big', p: 0.42, w: 6, r: { meat: 0.04 }, k: 'shelf', t: 2.5, par: 12, sp: 0.2, by: { hide: 0.006 } },
    { id: 'sausage', it: 'sausage', w: 6, r: { meat: 0.016, salt: 0.003 }, k: 'shelf', t: 2.5, par: 18, sp: 0.08 },
    { id: 'bacon', it: 'bacon', w: 4, r: { meat: 0.024, salt: 0.008 }, k: 'shelf', t: 2.5, par: 12, sp: 0.05 },
    { id: 'jerky', it: 'jerky', w: 4, r: { meat: 0.03, salt: 0.01 }, k: 'shelf', t: 3, par: 14, sp: 0.01 },
    { id: 'salted_fish', it: 'salted_fish', w: 3, r: { fish: 0.024, salt: 0.01 }, k: 'shelf', t: 2, par: 12, sp: 0.02 },
  ],
  tailor: [
    { id: 'mend', n: 'Tadilat', ic: 'g:scissors', p: 0.35, w: 6, r: { cloth: 0.012 }, k: 'svc', t: 16 },
    { id: 'hat_flat', it: 'hat_flat', w: 1.4, r: { cloth: 0.07 }, k: 'shelf', t: 26, par: 3 },
    { id: 'hat_bonnet', it: 'hat_bonnet', w: 0.5, r: { cloth: 0.14 }, k: 'shelf', t: 34, par: 2 },
    { id: 'coat_linen', it: 'coat_linen', w: 0.7, r: { cloth: 0.16 }, k: 'shelf', t: 40, par: 3 },
    { id: 'coat_poncho', it: 'coat_poncho', w: 0.25, r: { cloth: 0.32 }, k: 'shelf', t: 60, par: 2 },
    { id: 'coat_duster', it: 'coat_duster', w: 0.12, r: { cloth: 0.3, hide: 0.2 }, k: 'shelf', t: 110, par: 1 },
    { id: 'b_wear', k: 'bulk', out: 'wear', r: { cloth: 1.6 }, t: 230, w: 0 },
  ],
  pharmacy: [
    { id: 'bandage', it: 'bandage', w: 6, r: { meds: 0.012 }, k: 'shelf', t: 0.8, par: 16 },
    { id: 'sarsaparilla', it: 'sarsaparilla', w: 5, r: { herbs: 0.015, sugar: 0.008 }, k: 'shelf', t: 2, par: 12 },
    { id: 'health_cure', it: 'health_cure', w: 3, r: { meds: 0.06 }, k: 'shelf', t: 4, par: 8 },
    { id: 'stamina_tonic', it: 'stamina_tonic', w: 2, r: { meds: 0.02, herbs: 0.05 }, k: 'shelf', t: 5, par: 6 },
    { id: 'herbal_tonic', it: 'herbal_tonic', w: 2, r: { herbs: 0.1 }, k: 'shelf', t: 5, par: 6 },
    { id: 'quinine', it: 'quinine', w: 1.2, r: { meds: 0.08 }, k: 'shelf', t: 4, par: 4 },
    { id: 'soap_bar', it: 'soap_bar', w: 3, r: { soap: 0.012 }, k: 'shelf', t: 0.3, par: 12 },
  ],
  general: [
    { id: 'beans', it: 'beans', w: 8, r: { dry: 0.018 }, k: 'shelf', t: 0.3, par: 24 },
    { id: 'jerky', it: 'jerky', w: 3, r: { dry: 0.026 }, k: 'shelf', t: 0.3, par: 12 },
    { id: 'coffee', it: 'coffee', w: 6, r: { coffee: 0.018 }, k: 'shelf', t: 0.5, par: 16 },
    { id: 'tobacco', it: 'tobacco', w: 5, r: { tobac: 0.017 }, k: 'shelf', t: 0.3, par: 14 },
    { id: 'corn', it: 'corn', w: 5, r: { veg: 0.013 }, k: 'shelf', t: 0.2, par: 18, sp: 0.12 },
    { id: 'candy', it: 'candy', w: 5, r: { sugar: 0.005 }, k: 'shelf', t: 0.4, par: 24, eq: 'candy' },
    { id: 'soap_bar', it: 'soap_bar', w: 4, r: { soap: 0.012 }, k: 'shelf', t: 0.2, par: 14 },
    { id: 'shovel', it: 'shovel', w: 0.7, r: { tools: 0.1 }, k: 'shelf', t: 1, par: 3 },
    { id: 'lantern', it: 'lantern', w: 0.6, r: { tools: 0.1 }, k: 'shelf', t: 1, par: 3 },
    { id: 'coat_linen', it: 'coat_linen', w: 0.5, r: { wear: 0.15 }, k: 'shelf', t: 1, par: 3 },
    { id: 'ammo', am: 'pistol', w: 1.6, r: { arms: 0.016 }, k: 'shelf', t: 0.3, par: 8 },
  ],
  gunsmith: [
    // am: mermi kutusu (AMMO), wp: silah (WEAPONS); adı, simgesi ve fiyatı oradan. Silahlar silah sandığından çıkar, ustanın
    // boş zamanında sandık da yapılır (b_guns)
    { id: 'ammo', am: 'pistol', w: 5, r: { arms: 0.016 }, k: 'shelf', t: 0.3, par: 14 },
    { id: 'cart', am: 'repeater', w: 2.6, r: { arms: 0.02 }, k: 'shelf', t: 0.3, par: 12 },
    { id: 'shells', am: 'shotgun', w: 2.4, r: { arms: 0.021 }, k: 'shelf', t: 0.3, par: 10 },
    { id: 'rcart', am: 'rifle', w: 1, r: { arms: 0.028 }, k: 'shelf', t: 0.3, par: 6 },
    { id: 'arrow', am: 'arrow', w: 0.5, r: { wood: 0.08 }, k: 'shelf', t: 4, par: 6 },
    { id: 'clean', n: 'Silah Bakımı', ic: 'w:cattleman', p: 0.4, w: 4, r: { iron: 0.02 }, k: 'svc', t: 16 },
    { id: 'knife', wp: 'knife', w: 1, r: { iron: 0.16, wood: 0.05 }, k: 'shelf', t: 45, par: 3 },
    { id: 'lasso', wp: 'lasso', w: 0.5, r: { hide: 0.12 }, k: 'shelf', t: 8, par: 3 },
    { id: 'bow', wp: 'bow', w: 0.12, r: { wood: 0.5, hide: 0.12 }, k: 'shelf', t: 60, par: 1 },
    { id: 'revolver', wp: 'cattleman', w: 0.1, r: { guns: 0.4 }, k: 'shelf', t: 3, par: 3 },
    { id: 'schofield', wp: 'schofield', w: 0.055, r: { guns: 0.48 }, k: 'shelf', t: 3, par: 2 },
    { id: 'repeater', wp: 'repeater', w: 0.055, r: { guns: 0.54 }, k: 'shelf', t: 3, par: 2 },
    { id: 'winchester', wp: 'winchester', w: 0.035, r: { guns: 0.72 }, k: 'shelf', t: 3, par: 2 },
    { id: 'shotgun', wp: 'shotgun', w: 0.05, r: { guns: 0.6 }, k: 'shelf', t: 3, par: 2 },
    { id: 'rifle', wp: 'rifle', w: 0.025, r: { guns: 0.87 }, k: 'shelf', t: 3, par: 1 },
    { id: 'dynamite', it: 'dynamite', w: 0.4, r: { arms: 0.025 }, k: 'shelf', t: 0.3, par: 6 },
    { id: 'binoculars', it: 'binoculars', w: 0.12, r: { guns: 0.085 }, k: 'shelf', t: 0.5, par: 1 },
    { id: 'b_arms', k: 'bulk', out: 'arms', r: { iron: 0.9, coal: 0.6, wood: 0.4 }, t: 160, w: 0 },
    { id: 'b_guns', k: 'bulk', out: 'guns', r: { iron: 2.6, wood: 1.2, coal: 2 }, t: 620, w: 0 },
  ],
  // büyük fabrika (js/factory.js): asıl işi toptan sandık; makineler aynı malla daha çok iş çıkarır. Tezgâhında az satar
  armsworks: [
    { id: 'ammo', am: 'pistol', w: 3, r: { arms: 0.014 }, k: 'shelf', t: 0.2, par: 20 },
    { id: 'rcart', am: 'rifle', w: 1.4, r: { arms: 0.025 }, k: 'shelf', t: 0.2, par: 10 },
    { id: 'revolver', wp: 'cattleman', w: 0.3, r: { guns: 0.36 }, k: 'shelf', t: 1, par: 4 },
    { id: 'repeater', wp: 'repeater', w: 0.16, r: { guns: 0.48 }, k: 'shelf', t: 1, par: 3 },
    { id: 'shotgun', wp: 'shotgun', w: 0.14, r: { guns: 0.54 }, k: 'shelf', t: 1, par: 3 },
    { id: 'rifle', wp: 'rifle', w: 0.08, r: { guns: 0.78 }, k: 'shelf', t: 1, par: 2 },
    { id: 'b_guns', k: 'bulk', out: 'guns', r: { iron: 1.9, wood: 0.9, coal: 1.5 }, t: 100, w: 0 },
    { id: 'b_arms', k: 'bulk', out: 'arms', r: { iron: 0.6, wood: 0.3, coal: 0.4 }, t: 40, w: 0 },
  ],
  saloon: [
    { id: 'beer', it: 'beer', w: 14, r: { drink: 0.008 }, k: 'svc', t: 0.8 },
    { id: 'shot', n: 'Bir Kadeh Viski', ic: 'whiskey', p: 0.2, w: 8, r: { drink: 0.012 }, k: 'svc', t: 0.8, eq: 'bottles' },
    { id: 'stew', it: 'stew', w: 4, r: { meat: 0.028, veg: 0.03 }, k: 'svc', t: 5 },
    { id: 'cigarette', it: 'cigarette', w: 5, r: { tobac: 0.007 }, k: 'shelf', t: 0.2, par: 24 },
    { id: 'cup', n: 'Bir Fincan Kahve', ic: 'coffee', p: 0.1, w: 3, r: { coffee: 0.006 }, k: 'svc', t: 1 },
    { id: 'table', n: 'Poker Masası Ücreti', ic: 'g:coin', p: 0.25, w: 3, r: {}, k: 'svc', t: 2 },
  ],
  cantina: [
    { id: 'beer', it: 'beer', w: 10, r: { drink: 0.008 }, k: 'svc', t: 0.8 },
    { id: 'shot', n: 'Bir Kadeh Tekila', ic: 'whiskey', p: 0.18, w: 8, r: { drink: 0.011 }, k: 'svc', t: 0.8, eq: 'bottles' },
    { id: 'wrap', n: 'Etli Dürüm', ic: 'cooked_game', p: 0.3, w: 6, r: { flour: 0.012, meat: 0.018, veg: 0.015 }, k: 'svc', t: 4 },
    { id: 'stew', it: 'stew', w: 4, r: { meat: 0.028, veg: 0.03 }, k: 'svc', t: 5 },
    { id: 'lemonade', it: 'lemonade', w: 5, r: { sugar: 0.006, veg: 0.008 }, k: 'shelf', t: 1, par: 14, sp: 0.2 },
    { id: 'cigarette', it: 'cigarette', w: 3, r: { tobac: 0.007 }, k: 'shelf', t: 0.2, par: 16 },
  ],
  stable: [
    { id: 'board', n: 'Bir Gecelik Ahır', ic: 'g:horse', p: 0.5, w: 5, r: { feed: 0.06 }, k: 'svc', t: 8 },
    { id: 'groom', n: 'Tımar ve Bakım', ic: 'horse_brush', p: 0.5, w: 3, r: { feed: 0.02, soap: 0.006 }, k: 'svc', t: 14 },
    { id: 'hay', it: 'hay', w: 6, r: { feed: 0.02 }, k: 'shelf', t: 0.3, par: 24 },
    { id: 'horseshoe', it: 'horseshoe', w: 2.4, r: { iron: 0.045 }, k: 'shelf', t: 8, par: 6 },
    { id: 'horse_brush', it: 'horse_brush', w: 1, r: { tools: 0.03 }, k: 'shelf', t: 0.4, par: 4 },
    { id: 'horse_tonic', it: 'horse_tonic', w: 1, r: { herbs: 0.16 }, k: 'shelf', t: 6, par: 4 },
    { id: 'tack', n: 'Koşum Onarımı', ic: 'hay', p: 0.9, w: 1.4, r: { hide: 0.05 }, k: 'svc', t: 24 },
  ],
  smith: [
    { id: 'shoe', n: 'Nallama', ic: 'horseshoe', p: 0.7, w: 5, r: { iron: 0.045, coal: 0.04 }, k: 'svc', t: 16 },
    { id: 'fix', n: 'Demir Onarımı', ic: 'g:hammer', p: 0.45, w: 5, r: { iron: 0.025, coal: 0.03 }, k: 'svc', t: 14 },
    { id: 'horseshoe', it: 'horseshoe', w: 2, r: { iron: 0.045, coal: 0.02 }, k: 'shelf', t: 8, par: 8 },
    { id: 'axe', it: 'axe', w: 1, r: { iron: 0.13, wood: 0.05, coal: 0.08 }, k: 'shelf', t: 26, par: 3 },
    { id: 'pickaxe', it: 'pickaxe', w: 1.1, r: { iron: 0.15, wood: 0.05, coal: 0.08 }, k: 'shelf', t: 28, par: 3 },
    { id: 'shovel', it: 'shovel', w: 1.1, r: { iron: 0.12, wood: 0.05, coal: 0.08 }, k: 'shelf', t: 24, par: 3 },
    { id: 'b_tools', k: 'bulk', out: 'tools', r: { iron: 1, wood: 0.5, coal: 0.8 }, t: 150, w: 0 },
  ],
  mill: [
    { id: 'meal', n: 'Un Torbası', ic: 'gd:flour', p: 0.3, w: 5, r: { flour: 0.07 }, k: 'shelf', t: 0.5, par: 14 },
    { id: 'hay', it: 'hay', w: 4, r: { feed: 0.02 }, k: 'shelf', t: 0.3, par: 20 },
    { id: 'grind', n: 'Çiftçinin Tahılını Öğütme', ic: 'g:gear', p: 0.4, w: 3, r: {}, k: 'svc', t: 18, eq: 'stone' },
    { id: 'b_flour', k: 'bulk', out: 'flour', r: { wheat: 0.72 }, t: 74, w: 0, eq: 'stone' },
    { id: 'b_feed', k: 'bulk', out: 'feed', r: { wheat: 0.58 }, t: 66, w: 0, eq: 'stone' },
    { id: 'b_grain', k: 'bulk', out: 'grain', r: { wheat: 0.88 }, t: 74, w: 0, eq: 'stone' },
  ],
  lumber: [
    { id: 'firewood', it: 'firewood', w: 7, r: { wood: 0.018 }, k: 'shelf', t: 0.8, par: 30 },
    { id: 'plank', n: 'Birkaç Tahta', ic: 'gd:wood', p: 0.35, w: 5, r: { wood: 0.06 }, k: 'shelf', t: 1.5, par: 14 },
    { id: 'saw', n: 'Ölçüye Biçme', ic: 'g:axe', p: 0.5, w: 2, r: {}, k: 'svc', t: 16, eq: 'lathe' },
    { id: 'b_wood', k: 'bulk', out: 'wood', r: { coal: 0.15 }, t: 118, w: 0, eq: 'lathe' },
  ],
  gas: [
    { id: 'tank', n: 'Depo Doldurma', ic: 'g:gas', p: 1.15, w: 8, r: { fuel: 0.16 }, k: 'svc', t: 4 },
    { id: 'gascan', it: 'gascan', w: 3, r: { fuel: 0.09 }, k: 'shelf', t: 1, par: 10 },
    { id: 'oil', n: 'Yağ Değişimi', ic: 'g:drop', p: 0.55, w: 2, r: { fuel: 0.04 }, k: 'svc', t: 10 },
    { id: 'tire', n: 'Lastik Yaması', ic: 'g:wheel', p: 0.4, w: 2.5, r: { tools: 0.006 }, k: 'svc', t: 14 },
    { id: 'cup', n: 'Bir Fincan Kahve', ic: 'coffee', p: 0.1, w: 3, r: { coffee: 0.006 }, k: 'svc', t: 1 },
  ],
  brewery: [
    { id: 'beer', it: 'beer', w: 10, r: { drink: 0.008 }, k: 'svc', t: 0.8 },
    { id: 'whiskey', it: 'whiskey', w: 4, r: { drink: 0.05 }, k: 'shelf', t: 1.5, par: 12, eq: 'still' },
    { id: 'jug', n: 'Eve Bir Testi Bira', ic: 'beer', p: 0.4, w: 4, r: { drink: 0.04 }, k: 'svc', t: 1.5 },
    { id: 'b_drink', k: 'bulk', out: 'drink', r: { grain: 0.45, sugar: 0.06, coal: 0.12 }, t: 150, w: 0, eq: 'still' },
  ],
  hotel: [
    { id: 'room', n: 'Bir Gecelik Oda', ic: 'g:bed', p: 1, w: 6, r: { soap: 0.012, coal: 0.03 }, k: 'svc', t: 14 },
    { id: 'meal', n: 'Akşam Yemeği', ic: 'stew', p: 0.55, w: 5, r: { dry: 0.02, meat: 0.02, veg: 0.02 }, k: 'svc', t: 7 },
    { id: 'tub', n: 'Sıcak Banyo', ic: 'g:drop', p: 0.5, w: 3, r: { soap: 0.018, coal: 0.03 }, k: 'svc', t: 6 },
    { id: 'cup', n: 'Kahvaltı ve Kahve', ic: 'coffee', p: 0.25, w: 5, r: { coffee: 0.01, milk: 0.015, dry: 0.008 }, k: 'svc', t: 3 },
    { id: 'champagne', it: 'champagne', w: 0.3, r: { lux: 0.09 }, k: 'shelf', t: 0.5, par: 3 },
  ],
  gambling: [
    { id: 'roulette', n: 'Rulet', ic: 'g:coin', p: 0.6, w: 5, r: {}, k: 'svc', t: 3 },
    { id: 'cards', n: 'Kart Masası', ic: 'g:cards', p: 0.5, w: 6, r: { lux: 0.002 }, k: 'svc', t: 3 },
    { id: 'shot', n: 'Bir Kadeh Viski', ic: 'whiskey', p: 0.25, w: 7, r: { drink: 0.012 }, k: 'svc', t: 0.8, eq: 'bottles' },
    { id: 'cigar', it: 'cigar', w: 1.4, r: { tobac: 0.06, lux: 0.01 }, k: 'shelf', t: 0.4, par: 6, eq: 'humidor' },
    { id: 'champagne', it: 'champagne', w: 0.5, r: { lux: 0.09 }, k: 'shelf', t: 0.5, par: 4 },
    { id: 'slot', n: 'Kollu Makine', ic: 'g:coin', p: 0.3, w: 5, r: {}, k: 'svc', t: 0, eq: 'slot', only: 'slot' },
  ],
  warehouse: [],   // toptancı: ürünleri deposundaki mallardır (js/bizcore.js bizProds), kâr alış ve satış fiyatının farkı
};

const BIZ_T = {
  barber:   { cust: 22, items: 1.1, cv: 'day', cap: 5, hrs: [8, 19], maker: 'Berber Ustası' },
  laundry:  { cust: 19, items: 1.15, cv: 'day', cap: 6, hrs: [7, 18], maker: 'Çamaşırcı' },
  bakery:   { cust: 40, items: 1.6, cv: 'morning', cap: 8, hrs: [6, 18], maker: 'Fırıncı' },
  butcher:  { cust: 30, items: 1.3, cv: 'day', cap: 8, hrs: [7, 18], maker: 'Kasap Ustası' },
  tailor:   { cust: 9, items: 1, cv: 'day', cap: 7, hrs: [8, 19], maker: 'Terzi Ustası', bulk: 8 },
  mill:     { cust: 13, items: 1.2, cv: 'morning', cap: 22, hrs: [6, 18], maker: 'Değirmenci', bulk: 66 },
  smith:    { cust: 18, items: 1.1, cv: 'day', cap: 12, hrs: [7, 18], maker: 'Demirci Ustası' },
  pharmacy: { cust: 27, items: 1.3, cv: 'day', cap: 8, hrs: [8, 20], maker: 'Eczacı Kalfası' },
  cantina:  { cust: 56, items: 1.8, cv: 'eve', cap: 10, hrs: [10, 24], maker: 'Aşçı' },
  stable:   { cust: 23, items: 1.5, cv: 'day', cap: 12, hrs: [6, 20], maker: 'Seyis' },
  gas:      { cust: 27, items: 1.25, cv: 'day', cap: 14, hrs: [6, 21], maker: 'Tamirci' },
  general:  { cust: 48, items: 1.7, cv: 'day', cap: 14, hrs: [7, 20], maker: 'Reyon Görevlisi' },
  gunsmith: { cust: 17, items: 1.2, cv: 'day', cap: 12, hrs: [8, 19], maker: 'Silah Ustası' },
  // deep: toptan pazarının derinliği ($, js/bizcore.js bulkPrice; malı trenle bütün bölgeye gider); crew, cw: vardiyadaki işçiler ve gündelikleri
  armsworks:{ cust: 9, items: 1.1, cv: 'day', cap: 90, hrs: [7, 18], maker: 'Ustabaşı', bulk: 70, deep: 420, crew: 19, cw: 0.23 },
  lumber:   { cust: 13, items: 1.4, cv: 'morning', cap: 24, hrs: [6, 18], maker: 'Hızarcı', bulk: 40 },
  saloon:   { cust: 62, items: 2, cv: 'eve', cap: 12, hrs: [10, 24], maker: 'Aşçı' },
  hotel:    { cust: 31, items: 1.6, cv: 'eve', cap: 16, hrs: [0, 24], maker: 'Aşçı' },
  brewery:  { cust: 34, items: 1.7, cv: 'eve', cap: 24, hrs: [10, 24], maker: 'Biracı', bulk: 90 },
  warehouse:{ cust: 19, items: 1, cv: 'morning', cap: 80, hrs: [6, 18], maker: 'Depocu' },
  gambling: { cust: 44, items: 2, cv: 'eve', cap: 10, hrs: [12, 24], maker: 'Krupiye' },
};
/* Saat eğrileri: 0–23 saat ağırlıkları (toplamı 1'e çekilir) */
const BIZ_CURVE = {
  day: [0, 0, 0, 0, 0, 0.2, 0.6, 1, 1.6, 2, 2.2, 1.8, 1.3, 1.4, 1.7, 1.9, 2, 1.7, 1.1, 0.7, 0.4, 0.2, 0, 0],
  morning: [0, 0, 0, 0, 0.2, 0.8, 2, 2.8, 2.8, 2.2, 1.7, 1.4, 1.2, 1, 1, 1.1, 1.3, 1.2, 0.7, 0.3, 0.1, 0, 0, 0],
  eve: [0.9, 0.5, 0.2, 0.1, 0.1, 0.1, 0.3, 0.5, 0.6, 0.6, 0.8, 1.1, 1.6, 1.2, 0.9, 0.9, 1.1, 1.6, 2.3, 2.9, 3, 2.7, 2.1, 1.5],
};
/* Mevsimin talebe etkisi: [ilkbahar, yaz, sonbahar, kış] */
const BIZ_SEASON = {
  bakery: [1, 0.95, 1.05, 1.1], cantina: [1, 1.1, 1, 0.9], saloon: [1, 1.05, 1, 1.05], hotel: [1.05, 1.15, 1, 0.85], tailor: [1, 0.9, 1.15, 1.15],
  pharmacy: [1, 0.9, 1.05, 1.25], mill: [0.9, 1, 1.25, 0.9], lumber: [1.05, 1.1, 1.05, 0.95], stable: [1, 1.1, 1.05, 0.9], smith: [1.05, 1.05, 1.05, 0.9], gas: [1.05, 1.15, 1, 0.8],
};

/* ---- Çalışanlar ----
   Yönetici (mgr) işletmeyle gelir. Öbür roller kiralanır; BIZ_SLOTS büyüklüğe göre kaç kişi alınabileceği (şirket
   basamağı ekler). w: beceri 1'deki günlük ücret, wk: her beceri yıldızının ek ücreti */
const BIZ_ROLES = {
  clerk:  { n: 'Tezgâhtar', ic: 'coin', w: 0.3, wk: 0.07, d: 'Müşteriye bakar: kuyruk kısalır, kimse eli boş dönmez.' },
  maker:  { n: 'Usta', ic: 'hammer', w: 0.42, wk: 0.1, d: 'Ürünü hazırlar, hizmeti verir. Becerisi hızı ve kaliteyi belirler.' },
  porter: { n: 'Hamal', ic: 'crate', w: 0.25, wk: 0.04, d: 'Dükkânı temiz tutar, malı rafa taşır, gelen sandıkları depoya dizer.' },
  guard:  { n: 'Bekçi', ic: 'shield', w: 0.45, wk: 0.1, d: 'Hırsızı ve soyguncuyu caydırır; olay çıkarsa kasayı korur.' },
};
const BIZ_SLOTS = [0, 2, 3, 5];
const MGR_WAGE = [0, 0.3, 0.5, 0.8];
const STAFF_TRAITS = {
  charm:  { n: 'Güler Yüzlü', d: 'Müşteri memnun ayrılır, bahşiş bırakır.' },
  quick:  { n: 'Eli Çabuk', d: 'Aynı işi üçte bir daha hızlı yapar.' },
  neat:   { n: 'Titiz', d: 'Çalıştığı yer hep temizdir.' },
  thrift: { n: 'Tutumlu', d: 'Malı ziyan etmez: tariflerde onda bir daha az mal gider.' },
  master: { n: 'Usta El', d: 'Elinden çıkan iş belirgin biçimde daha kaliteli olur.' },
  loyal:  { n: 'Sadık', d: 'Morali kolay bozulmaz, işi bırakmaz.' },
  lazy:   { n: 'Ağırkanlı', d: 'Ucuza çalışır ama yavaştır.', bad: 1 },
  gossip: { n: 'Geveze', d: 'Müşteriyi oyalar; ama dükkânın adı kulaktan kulağa yayılır.' },
};

/* ---- Donanım ----
   Dükkânın içine yerleştirilen eşya (js/homestead.js döşeme modu; plan harfi k, nesne js/world.js O). fx etkisi:
     serve saatte bakılan müşteri, make usta hızı çarpanına ek, qual kalite, attr çekicilik, shelf raf payı, depot sandık,
     spoil bozulmayı azaltır, skim kasadan eksilmeyi azaltır, sec güvenlik, clean kirlenmeyi azaltır, prod ürüne talep,
     decor görünüm puanı. max: etkisi sayılan en çok adet. up günlük bakım gideri, wear günlük aşınma. t: hangi türler */
const BIZ_EQ = {
  // yeni donanım
  'α': { n: 'Yazar Kasa', c: 'till', p: 14, max: 1, fx: { serve: 1.5, skim: 0.7 }, wear: 0.6, d: 'Pirinç tuşlu kasa: hesap çabuk görülür, kasadan para eksilmez.' },
  'β': { n: 'Fiyat Tahtası', c: 'till', p: 2.5, max: 1, fx: { attr: 0.04, serve: 0.4 }, wear: 0, d: 'Tebeşirle yazılmış fiyatlar: müşteri ne alacağını bilerek gelir.' },
  'γ': { n: 'Buz Dolabı', c: 'store', p: 18, max: 2, fx: { spoil: 0.35, depot: 1 }, wear: 0.4, up: 0.05, d: 'Buz kalıplı ahşap dolap: et, süt ve hamur işi geç bozulur.' },
  'δ': { n: 'Depo Rafı', c: 'store', p: 6, max: 3, fx: { depot: 4 }, wear: 0, d: 'Sandıkların üst üste dizildiği sağlam iskele. Depon büyür.' },
  'ε': { n: 'Fıçı Kızağı', c: 'store', p: 5, max: 2, fx: { depot: 3, qual: 1 }, wear: 0, t: ['saloon', 'cantina', 'brewery', 'gambling', 'hotel'], d: 'Yan yatırılmış fıçılar: içki dinlenir, depo büyür.' },
  'ζ': { n: 'Şişe Rafı', c: 'show', p: 9, max: 2, fx: { prod: 'bottles', attr: 0.03, decor: 4 }, wear: 0, t: ['saloon', 'cantina', 'gambling', 'hotel', 'brewery'], d: 'Aynalı arka bar: kadeh içkiye istek artar.' },
  'η': { n: 'Şeker Kavanozları', c: 'show', p: 3, max: 1, fx: { prod: 'candy', attr: 0.02, decor: 2 }, wear: 0, t: ['general', 'bakery', 'pharmacy'], d: 'Renk renk kavanozlar: çocuklar annelerini içeri çeker.' },
  'θ': { n: 'Puro Dolabı', c: 'show', p: 12, max: 1, fx: { prod: 'humidor', decor: 4 }, wear: 0, t: ['gambling', 'saloon', 'general', 'hotel'], d: 'Sedir kaplı dolap: puro ve tütün hem taze kalır hem çok satılır.' },
  'ι': { n: 'Boy Aynası', c: 'show', p: 8, max: 2, fx: { qual: 5, attr: 0.02, decor: 5 }, wear: 0, t: ['tailor', 'barber', 'general', 'hotel'], d: 'Müşteri kendini görür, beğenir ve alır.' },
  'κ': { n: 'Kahve Ocağı', c: 'make', p: 11, max: 1, fx: { prod: 'brew', qual: 2, decor: 2 }, wear: 0.5, up: 0.02, t: ['bakery', 'saloon', 'hotel', 'general', 'cantina'], d: 'Değirmeni ve bakır güğümüyle: kahvenin kokusu sokağa taşar.' },
  'λ': { n: 'Dikiş Makinesi', c: 'make', p: 22, max: 2, fx: { make: 0.45, qual: 4 }, wear: 0.8, up: 0.03, t: ['tailor', 'laundry'], d: 'Ayak pedallı dikiş makinesi: terzinin eli iki kat hızlanır.' },
  'μ': { n: 'Merdaneli Sıkma', c: 'make', p: 15, max: 2, fx: { make: 0.4, qual: 3 }, wear: 0.7, up: 0.03, t: ['laundry', 'hotel'], d: 'Çamaşırı iki merdane arasında sıkar: iş çabuk biter, çamaşır çabuk kurur.' },
  'ν': { n: 'Çamaşır Kazanı', c: 'make', p: 9, max: 2, fx: { make: 0.25, clean: 0.1 }, wear: 0.4, up: 0.03, t: ['laundry', 'hotel'], d: 'Altında ateş yanan bakır kazan.' },
  'ξ': { n: 'Damıtma İmbiği', c: 'make', p: 34, max: 2, fx: { prod: 'still', make: 0.35, qual: 5 }, wear: 0.9, up: 0.05, t: ['brewery', 'saloon'], d: 'Kıvrımlı bakır imbik: içki hem çok hem iyi olur.' },
  'ο': { n: 'Değirmen Taşı', c: 'make', p: 30, max: 2, fx: { prod: 'stone', make: 0.5 }, wear: 0.9, up: 0.04, t: ['mill'], d: 'İkinci bir taş takımı: öğütme hızlanır.' },
  'π': { n: 'Demirci Körüğü', c: 'make', p: 12, max: 1, fx: { make: 0.35, qual: 2 }, wear: 0.6, up: 0.02, t: ['smith', 'gunsmith', 'stable'], d: 'Kor hep beyaz kalır: demir çabuk tavlanır.' },
  'ρ': { n: 'Pedallı Torna', c: 'make', p: 26, max: 2, fx: { prod: 'lathe', make: 0.4, qual: 4 }, wear: 0.8, up: 0.03, t: ['lumber', 'gunsmith', 'smith'], d: 'Ağacı ve metali ölçüsünde çevirir.' },
  'σ': { n: 'Et Kancaları', c: 'make', p: 7, max: 1, fx: { make: 0.25, spoil: 0.15, qual: 3 }, wear: 0.2, t: ['butcher'], d: 'Gövdeler havada asılı dinlenir: kesim kolaylaşır.' },
  'τ': { n: 'Kollu Makine', c: 'fun', p: 32, max: 3, fx: { prod: 'slot', attr: 0.03, decor: 2 }, wear: 0.9, up: 0.03, from: 1895, t: ['gambling', 'saloon', 'cantina'], d: 'Üç çark, bir kol. Kendi kendine kazanır.' },
  'υ': { n: 'Gramofon', c: 'fun', p: 16, max: 1, fx: { attr: 0.06, decor: 5, joy: 4 }, wear: 0.4, from: 1893, t: ['saloon', 'cantina', 'hotel', 'gambling', 'barber', 'general'], d: 'Borusundan ezgiler yayılır; müşteri oyalanır, çalışan neşelenir.' },
  // eskiden beri var olan eşyalar: işletmede de etkisi vardır
  O: { n: 'Taş Fırın', c: 'make', p: 16, max: 3, base: 1, fx: { make: 0.4, qual: 3 }, wear: 0.5, up: 0.03, t: ['bakery'], d: 'Bir fırın daha: aynı anda iki kat ekmek pişer.' },
  Y: { n: 'Berber Koltuğu', c: 'make', p: 10, max: 4, base: 2, fx: { make: 0.35 }, wear: 0.2, t: ['barber'], d: 'Bir müşteri daha oturur, ikinci usta boş durmaz.' },
  f: { n: 'Demirci Ocağı', c: 'make', p: 18, max: 2, base: 1, fx: { make: 0.35, qual: 2 }, wear: 0.4, up: 0.04, t: ['smith', 'gunsmith'], d: 'İkinci bir ocak.' },
  V: { n: 'Mayalama Kazanı', c: 'make', p: 20, max: 4, base: 2, fx: { make: 0.3 }, wear: 0.3, up: 0.02, t: ['brewery', 'laundry'], d: 'Bir kazan daha: bir parti daha.' },
  W: { n: 'Çalışma Tezgâhı', c: 'make', p: 6, max: 3, base: 1, fx: { make: 0.15, qual: 1 }, wear: 0, d: 'Ustaya geniş bir iş alanı.' },
  L: { n: 'Ahır Bölmesi', c: 'make', p: 8, max: 9, base: 6, fx: { make: 0.12 }, wear: 0, t: ['stable'], d: 'Bir at daha barınır.' },
  T: { n: 'Masa', c: 'fun', p: 1.5, max: 8, base: 2, fx: { serve: 0.4, decor: 1 }, wear: 0, d: 'Oturan müşteri daha çok harcar.' },
  P: { n: 'Kart Masası', c: 'fun', p: 9, max: 4, base: 1, fx: { serve: 0.4, attr: 0.02, decor: 2 }, wear: 0, t: ['saloon', 'cantina', 'gambling'], d: 'Yeşil çuhalı oyun masası.' },
  p: { n: 'Piyano', c: 'fun', p: 25, max: 1, base: 0, fx: { attr: 0.06, decor: 8, joy: 3 }, wear: 0.1, d: 'Akşamları çalınır; kapıdan geçen içeri girer.' },
  l: { n: 'Bilardo Masası', c: 'fun', p: 30, max: 1, base: 0, fx: { attr: 0.05, decor: 7 }, wear: 0.1, t: ['saloon', 'gambling', 'hotel', 'cantina'], d: 'İki karo genişliğinde.' },
  $: { n: 'Çelik Kasa', c: 'till', p: 24, max: 1, base: 0, fx: { sec: 0.55 }, wear: 0, d: 'Soyguncu boş döner: kasadaki paranın çoğu güvende.' },
  '%': { n: 'Terazi', c: 'till', p: 4, max: 1, base: 1, fx: { serve: 0.6, skim: 0.2 }, wear: 0.1, d: 'Ayarlı terazi: ne eksik ne fazla.' },
  m: { n: 'Cam Vitrin', c: 'show', p: 8, max: 4, base: 0, fx: { shelf: 0.12, attr: 0.035, decor: 4 }, wear: 0, d: 'Mal göz önünde durur: daha çok ürün, daha çok istek.' },
  s: { n: 'Raf', c: 'store', p: 0.9, max: 10, base: 4, fx: { shelf: 0.07 }, wear: 0, d: 'Her raf biraz daha ürün demektir.' },
  i: { n: 'Dolap', c: 'store', p: 2, max: 5, base: 1, fx: { shelf: 0.08, decor: 1 }, wear: 0, d: 'Kapaklı, düzenli.' },
  M: { n: 'Terzi Mankeni', c: 'show', p: 3, max: 4, base: 2, fx: { attr: 0.025, decor: 2 }, wear: 0, t: ['tailor', 'general'], d: 'Üstünde son moda bir kıyafet.' },
  S: { n: 'Soba', c: 'decor', p: 5, max: 1, base: 0, fx: { attr: 0.02, joy: 3, decor: 2 }, wear: 0, d: 'Kışın içerisi sıcak: çalışan da müşteri de memnun.' },
  c: { n: 'Sandalye', c: 'decor', p: 0.75, max: 6, fx: { decor: 0.5 }, d: 'Bekleyen otursun.' },
  '1': { n: 'Tabure', c: 'decor', p: 0.5, max: 8, fx: { decor: 0.4 }, d: 'Barın önüne dizilir.', t: ['saloon', 'cantina', 'gambling', 'hotel', 'bakery'] },
  o: { n: 'Kanepe', c: 'decor', p: 3, max: 4, fx: { decor: 3 }, d: 'Yan yana konan kanepeler birleşir.' },
  a: { n: 'Koltuk', c: 'decor', p: 2, max: 4, fx: { decor: 2 }, d: 'Beklemek dert olmaktan çıkar.' },
  g: { n: 'Saksı Çiçeği', c: 'decor', p: 0.4, max: 6, fx: { decor: 1 }, d: 'Köşeye biraz yeşillik.' },
  G: { n: 'Palmiye', c: 'decor', p: 1.25, max: 4, fx: { decor: 2.5 }, d: 'Limandan gelen uzun yapraklı saksı.' },
  Q: { n: 'Ayaklı Lamba', c: 'decor', p: 1.5, max: 4, fx: { decor: 2 }, d: 'Akşam açık dükkânı sıcacık gösterir.' },
  q: { n: 'Ayaklı Saat', c: 'decor', p: 6, max: 1, fx: { decor: 4 }, d: 'Sarkacı ağır ağır sallanır; dükkâna ağırlık katar.' },
  h: { n: 'Askılık', c: 'decor', p: 0.6, max: 2, fx: { decor: 1 }, d: 'Palto ve şapka için.' },
  u: { n: 'Büst', c: 'decor', p: 4, max: 2, fx: { decor: 4 }, d: 'Kim olduğunu kimse bilmez, herkes beğenir.' },
  F: { n: 'Şömine', c: 'decor', p: 8, max: 1, fx: { decor: 6, joy: 2 }, d: 'Kış günü kapıdan geçen içeri girer.' },
  k: { n: 'Kitaplık', c: 'decor', p: 3, max: 3, fx: { decor: 2 }, d: 'Ciltli kitaplar, eski gazeteler.' },
  x: { n: 'Tahta Kasa', c: 'store', p: 0.3, max: 6, fx: { depot: 0.5 }, d: 'Ucuz ama işe yarar: deponda biraz yer açar.' },
  b: { n: 'Fıçı', c: 'store', p: 0.5, max: 6, fx: { depot: 0.5 }, d: 'İçine ne koyarsan alır.' },
  n: { n: 'Çuvallar', c: 'store', p: 0.4, max: 4, fx: { depot: 0.5 }, d: 'Duvar dibinde bir çuval yığını.' },
};
const BIZ_EQ_CATS = [
  { id: 'make', n: 'Üretim' }, { id: 'till', n: 'Tezgâh' }, { id: 'show', n: 'Vitrin' }, { id: 'store', n: 'Depo' }, { id: 'fun', n: 'Eğlence' }, { id: 'decor', n: 'Süs' }, { id: 'rug', n: 'Halılar' },
];
/* prod etkisi: donanımın istek artırdığı ürünler */
const BIZ_PRODFX = {
  bottles: { shot: 1.35, whiskey: 1.25 }, candy: { candy: 1.7 }, humidor: { cigar: 1.6, tobacco: 1.25, cigarette: 1.2 }, brew: { cup: 1.6, coffee: 1.25 },
  still: { whiskey: 1.3 }, stone: { grind: 1.3 }, lathe: { saw: 1.4 }, slot: { slot: 1 },
};

/* ---- Tanıtım ---- */
const BIZ_ADS = {
  paper: { n: 'Gazete İlanı', p: 1.5, days: 4, aw: 0.09, attr: 0.1, d: 'Gazetenin arka sayfasında çerçeveli ilan. Kasabaya gelen gazeteyi okuyan herkes görür.' },
  bills: { n: 'El İlanları', p: 0.6, days: 2, aw: 0.05, attr: 0.12, d: 'Sokaklarda dağıtılan ilanlar. Gazeteci çocuk da adını bağırır.' },
  sale: { n: 'İndirim Günleri', p: 0, days: 2, aw: 0.04, attr: 0.35, cut: 0.2, d: 'İki gün boyunca bütün fiyatlar %20 iner, kapı dolup taşar.' },
  band: { n: 'Bandolu Tanıtım', p: 4, days: 1, aw: 0.16, attr: 0.45, d: 'Kapının önünde bando çalar. Bütün kasaba bir gün boyunca oradadır.' },
  gift: { n: 'Sadık Müşteri Armağanı', p: 1.2, days: 5, aw: 0.02, attr: 0.06, sat: 0.35, d: 'Her alışverişte küçük bir armağan: müşteri memnun ayrılır, puanın yükselir.' },
};

/* ---- Şirket basamakları ---- need: toplam şirket puanı (ciro, sözleşme, puan). slots her işletmeye ek çalışan,
   haul ek nakliyeci, con aynı anda sözleşme, loan kredi sınırının çarpanı, disc toptan malda indirim */
const FIRM_LV = [
  { n: 'Esnaf', need: 0, slots: 0, haul: 0, con: 1, loan: 0.3, disc: 0 },
  { n: 'Tüccar', need: 120, slots: 1, haul: 1, con: 2, loan: 0.4, disc: 0.03 },
  { n: 'Büyük Tüccar', need: 450, slots: 1, haul: 2, con: 3, loan: 0.5, disc: 0.05 },
  { n: 'Sanayici', need: 1400, slots: 2, haul: 3, con: 4, loan: 0.6, disc: 0.08 },
  { n: 'Sanayi Baronu', need: 4000, slots: 3, haul: 4, con: 5, loan: 0.7, disc: 0.12 },
];
/* Şirket kredisi: yıllık faiz, geri ödeme günü. Vergi: işletmelerin değerinden yıllık pay. Sigorta: günlük prim (değer payı) */
const FIRM_FIN = { rate: 0.12, days: 18, tax: 0.012, ins: 0.0009, insPay: 0.8, wire: 0.1 };
const FIRM_COLS = ['#8a2a22', '#1f4a3a', '#24406a', '#6a4a1e', '#4a2a5a', '#2a2a2e'];

/* ---- Sözleşmeler ---- who isteyen, kind 'g' toptan mal ya da 'p' ürün; mul piyasa fiyatının katı */
const FIRM_ORDERS = [
  { id: 'army', who: 'Fort Redstone Garnizonu', g: ['dry', 'meat', 'drink', 'wear', 'arms', 'guns', 'feed'], n: [5, 12], days: 5, mul: 1.45, lv: 1 },
  { id: 'rail', who: 'Demiryolu Şantiyesi', g: ['coal', 'wood', 'tools', 'dry', 'iron'], n: [4, 12], days: 4, mul: 1.4, lv: 0 },
  { id: 'hotel', who: 'Kasaba Oteli', g: ['flour', 'veg', 'milk', 'meat', 'soap', 'coffee'], n: [2, 6], days: 3, mul: 1.4, lv: 0 },
  { id: 'saloon', who: 'Kasaba Saloonu', g: ['drink', 'tobac', 'meat'], n: [2, 6], days: 3, mul: 1.4, lv: 0 },
  { id: 'mine', who: 'Maden Ofisi', g: ['tools', 'wood', 'dry', 'feed'], n: [3, 9], days: 4, mul: 1.45, lv: 0 },
  { id: 'church', who: 'Kilise Yardım Derneği', g: ['flour', 'cloth', 'soap', 'meds'], n: [2, 5], days: 4, mul: 1.2, lv: 0, honor: 3 },
  { id: 'ship', who: 'Saint Clement Armatörleri', g: ['flour', 'hide', 'wood', 'wear', 'tools', 'salt'], n: [8, 20], days: 7, mul: 1.5, lv: 2 },
  { id: 'doctor', who: 'Kasaba Doktoru', g: ['meds', 'herbs', 'soap'], n: [2, 5], days: 3, mul: 1.45, lv: 0 },
];

/* ---- Olaylar ---- odds günlük olasılık (işletme başına); when koşul adı; days karar süresi; opts: [yazı, etki]. Etkiler
   js/bizfirm.js bizEvFx'te. Süre dolunca yönetici ilk (güvenli) seçeneği uygular */
const BIZ_EVENTS = {
  broken:  { n: 'Arıza', odds: 0.05, d: '{e} bozuldu. Onarılmadan işe yaramaz.', opts: ['Ustaya Onart', 'Kendin Onar', 'Sonra Bakarız'] },
  rats:    { n: 'Fareler', odds: 0.02, d: 'Depoda fare gezindiği söyleniyor. Müşteriler görmeden halletmek gerek.', opts: ['Kedi ve Kapan Al', 'Görmezden Gel'] },
  inspect: { n: 'Denetim', odds: 0.018, d: 'İlçe sağlık memuru yarın dükkânına uğrayacak. Dağınık bir yer ceza yer.', opts: ['Baştan Aşağı Temizlet', 'Memuru Yemeğe Çıkar', 'Olduğu Gibi Kalsın'] },
  raise:   { n: 'Zam İsteği', odds: 0.03, d: '{s} işinde ustalaştığını söylüyor ve zam istiyor.', opts: ['Zammı Ver', 'Bir Defalık İkramiye', 'Hayır De'] },
  rival:   { n: 'Fiyat Savaşı', odds: 0.022, d: '{r} fiyatlarını indirdi. Müşterilerin bir kısmı oraya kayıyor.', opts: ['Aynen Devam', 'Üç Gün İndirimle Karşılık Ver', 'Sahibiyle Anlaş'] },
  thief:   { n: 'Eksilen Mallar', odds: 0.02, d: 'Sayımda raftan mal eksik çıktı. Birinin eli uzun.', opts: ['Gözünü Dört Aç', 'Bekçi Tut', 'Boş Ver'] },
  press:   { n: 'Gazeteci', odds: 0.018, d: 'Bir gazeteci işletmeni yazmak istiyor. Ne gösterirsen onu yazacak.', opts: ['Dükkânı Gezdir', 'İkramlarla Ağırla', 'Vaktim Yok'] },
  bulkbuy: { n: 'Toplu Alıcı', odds: 0.025, d: 'Kervanıyla geçen bir tüccar rafındakilerin hepsine talip: {m}.', opts: ['Hepsini Sat', 'Pazarlık Et', 'Rafım Bana Lazım'] },
  charity: { n: 'Yardım Çağrısı', odds: 0.02, d: 'Kilise, yangında evini kaybeden bir aile için dükkânından yardım istiyor.', opts: ['Mal Bağışla', 'Kapıda Bağış Topla', 'Geri Çevir'] },
  recipe:  { n: 'Yeni Bir Fikir', odds: 0.016, d: '{s} aklındaki yeni usulü denemek istiyor. Biraz mal harcanacak.', opts: ['Denesin', 'Bildiğimiz Gibi'] },
};
/* Piyasa haberleri: bir malın fiyatı bir süre yükselir ya da düşer. s: [mal, çarpan, gün, haber] */
const MARKET_NEWS = [
  { g: 'flour', k: 1.5, t: 'Kuraklık yüzünden un fiyatları fırladı.' }, { g: 'wheat', k: 0.65, t: 'Bereketli hasat: buğday bu hafta çok ucuz.' },
  { g: 'coffee', k: 1.45, t: 'Kahve gemisi fırtınada kaldı; kahve pahalandı.' }, { g: 'meat', k: 0.7, t: 'Büyük sığır sürüsü geldi: et bollaştı.' },
  { g: 'coal', k: 1.5, t: 'Madende grev var; kömür zor bulunuyor.' }, { g: 'drink', k: 1.4, t: 'Damıtımevi vergisi yükseldi; içki pahalandı.' },
  { g: 'sugar', k: 0.7, t: 'Limanda şeker bolluğu var.' }, { g: 'cloth', k: 0.7, t: 'Doğudan ucuz kumaş geldi.' }, { g: 'iron', k: 1.4, t: 'Demir köprü inşaatı bütün demiri çekiyor.' },
  { g: 'salt', k: 1.5, t: 'Tuz kervanı gecikti.' }, { g: 'tobac', k: 1.35, t: 'Tütün tarlalarında don: tütün pahalandı.' }, { g: 'soap', k: 0.75, t: 'Yeni sabunhane açıldı: sabun ucuzladı.' },
  { g: 'feed', k: 1.4, t: 'Yağmurlar yemi çürüttü.' }, { g: 'wood', k: 1.4, t: 'Kasaba büyüyor: kereste kapış kapış.' }, { g: 'fish', k: 0.7, t: 'Balık akını: limanda fıçılar taşıyor.' },
];

/* Müşteri yorumları: neden → [iyi, kötü]. {x} ürün */
const BIZ_REVIEWS = {
  price: [['Bu fiyata bu mal az bulunur.', 'Kesemi üzmedi, gönlümü hoş etti.'], ['Fiyatlar uçmuş. Altın mı satıyorsunuz?', '{x} için bu para istenir mi?']],
  qual: [['{x} için ta öbür kasabadan gelinir.', 'Ustanın eline sağlık.'], ['{x} eskisi gibi değil.', 'Beklediğim gibi çıkmadı.']],
  stock: [['Ne aradıysam vardı.', 'Raflar dopdolu, içim açıldı.'], ['{x} yine yokmuş. Boşuna geldim.', 'Raflar bomboş.']],
  wait: [['Girdim, aldım, çıktım. Hızlılar.', 'Tezgâhtar güler yüzlü.'], ['Kuyrukta yarım gün gitti.', 'Bakan yoktu, çıkıp gittim.']],
  clean: [['Tertemiz bir dükkân.', 'Mis gibi kokuyor.'], ['Yerler toz içinde.', 'Bir süpürge görmemiş burası.']],
  decor: [['İçerisi şehirdeki dükkânlar gibi.', 'Oturup vakit geçirilecek yer.'], ['İçerisi kasvetli.', 'Bir sandalye bile yok.']],
};
