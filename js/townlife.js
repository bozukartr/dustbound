'use strict';
/* ==========================================================
   FRONTIER'S END — kasaba hayatı (G nesnesine eklenir)
   - Her kasabanın kalıcı sakinleri: ad, görünüm, meslek, ev ve
     iş yeri tohumdan her seferinde aynı üretilir.
   - Saate, haftanın gününe ve havaya göre günlük program: işe
     gider, alışveriş yapar, öğlen ve akşam saloona uğrar, pazar
     kiliseye gider, yağmurda içeri girer, gece evine döner.
   - Binaya giren sakin görünmez olur; programı değişince kapıdan
     çıkar. Dükkân sahipleri tezgâhtaki çalışanın kendisidir.
   - Kasaba içinde karo ızgarasında A* ile yol bulma.
   - Sakinler oyuncuyu hatırlar (soygun, saldırı, selam); dükkân
     fiyatı, tanıklık ve selam buna göre değişir.
   - Birbirleriyle konuşurlar (baloncuklar), gazeteci çocuk
     manşet bağırır, lambacı akşam sokak lambalarını dolaşır.
   - Yollarda yük arabaları ve posta arabaları.
   ========================================================== */

/* Meslekler. out: dışarıda görünen iş, away: kasaba dışında çalışır */
const OCCS = {
  keeper:    { n: 'Esnaf' },
  employee:  { n: 'Dükkân çalışanı' },
  laborer:   { n: 'Hamal', out: 'haul' },
  sweeper:   { n: 'Lambacı', out: 'sweep' },
  baby:      { n: 'Bebek', kid: 1 },
  newsboy:   { n: 'Gazeteci Çocuk', out: 'news', kid: 1 },
  kid:       { n: 'Çocuk', kid: 1 },
  homemaker: { n: 'Ev Hanımı' },
  drifter:   { n: 'Serseri' },
  elder:     { n: 'Emekli' },
  miner:     { n: 'Madenci', away: 1 },
  farmhand:  { n: 'Çiftlik İşçisi', away: 1 },
  dockhand:  { n: 'Liman İşçisi', away: 1 },
  lumberman: { n: 'Oduncu', away: 1 },
  factory:   { n: 'Fabrika İşçisi' },   // js/factory.js
};
/* Dükkân sahiplerinin meslek adı, çalıştığı yere göre */
const KEEPER_N = {
  general: 'Bakkal', saloon: 'Barmen', doctor: 'Doktor', gunsmith: 'Silahçı', butcher: 'Kasap', stable: 'Seyis', hotel: 'Otelci', bank: 'Bankacı',
  station: 'İstasyon Memuru', church: 'Peder', school: 'Öğretmen', barber: 'Berber', tailor: 'Terzi', fence: 'Kaçakçı', mine: 'Maden Kâtibi', docks: 'Liman Kâtibi', lumber: 'Kereste Ustası',
  bakery: 'Fırıncı', smith: 'Demirci', pharmacy: 'Eczacı', laundry: 'Çamaşırcı', gambling: 'Krupiye', brewery: 'Bira Ustası', mill: 'Değirmenci',
  county: 'İlçe Memuru', gas: 'Pompacı', post: 'Telgrafçı', warehouse: 'Ambar Kâtibi', cantina: 'Cantinero', club: 'Kulüp Kâhyası', armsworks: 'Fabrika Müdürü',
};
const TOWN_POP = { l: 56, m: 38, s: 22 };
const PUBLIC_B = ['saloon', 'hotel', 'general', 'station', 'church', 'barber', 'cantina', 'gambling', 'post'];
/* Bina içine yürüme (sakinler kapıda kaybolmaz): bir yapıda aynı anda görünen en çok müşteri; tezgâhın önünde bakınma
   süresi (gerçek sn; oyun dakikası ≈ ×2,2) */
const WALKIN = { MAX: 3, BROWSE: [6, 14] };

/* Sakinlerin kendi aralarındaki konuşmaları: [soru, cevap] */
const CHAT = {
  any: [['Bugün işler nasıl?', 'Ne iyi ne kötü. Şükür.'], ['Duydun mu, trenin tarifesi değişmiş.', 'Hep böyle, kimseye sormazlar.'], ['Kahve on sente çıkmış!', 'Tüccarlar bizi soyuyor.'],
    ['Şerif yine saloonda mı?', 'Nerede olacaktı ki?'], ['Dün gece çakallar uludu.', 'Tavukları içeri almak lazım.'], ['Kızın evleniyormuş, hayırlı olsun.', 'Sağ ol, düğüne beklerim.'],
    ['Madende yeni damar bulmuşlar.', 'Bize bir faydası olmaz.'], ['Doktor bu hafta şehre gitti.', 'Hastalanmamaya bak o zaman.'], ['Posta arabası gecikti yine.', 'Yolda haydut var diyorlar.']],
  rain: [['Bu yağmur hiç durmayacak.', 'Tarlalara iyi gelir.'], ['Sırılsıklam oldum.', 'Saloonda bir viski ısıtır.']],
  hot: [['Kavruluyoruz!', 'Kuyu da azaldı bu sıcakta.']],
  cold: [['Ayaz kemiklerime işliyor.', 'Odun stoğunu doldur, kış uzun.']],
  good: [['Şu yabancıyı gördün mü? İyi biri derler.', 'Geçen gün yaşlı Hattie\'ye yardım etmiş.'], ['{ad} kasabaya hayır getirdi.', 'Keşke herkes onun gibi olsa.']],
  bad: [['Şu gelen... tehlikeli biri.', 'Göz göze gelme, yürü git.'], ['{ad} denen yabancıyı duydun mu?', 'Şşş! Duyacak.']],
};
/* Meslekten gelen selamlar */
const OCC_GREET = {
  laborer: ['Şu sandıklar kendi kendine taşınmıyor.', 'Sırtım ağrıyor ama ekmek parası.'], sweeper: ['Akşam lambaları ben yakarım.', 'Sokaklar temiz olmalı.'],
  newsboy: ['Gazete, bayım? Beş sent!', 'Son haberler!'], homemaker: ['Pazara gidiyorum, un bitti.', 'Çocuklar beni deli edecek.'], drifter: ['Bir viski ısmarlar mısın?', 'Bu kasabada iş yok.'],
  elder: ['Benim zamanımda buralar bomboştu.', 'Gençler hep acele ediyor.'], miner: ['Madenden yeni geldim, toz toprak içindeyim.', 'Yerin altı başka bir dünya.'],
  farmhand: ['Sığırlar bugün huysuzdu.', 'Hasat yakın.'], keeper: ['Dükkâna uğra, taze mal geldi.', 'Veresiye yok, baştan söyleyeyim.'], kid: ['Kovboy musun sen?', 'Tabancanı görebilir miyim?'],
};
const NEWS_SHOUT = ['Ekstra! Ekstra! Posta arabası soyuldu!', 'Son haberler! Demiryolu batıya uzanıyor!', 'Gazete! Beş sent!', 'Okuyun! Madende yeni damar!', 'Ekstra! Şerif yeni yardımcı arıyor!'];
const RES_LINES = {
  friend: ['Ah, {ad}! Seni görmek ne güzel.', 'Hoş geldin dostum.', 'Senin gibi komşular olsun.'],
  hate: ['Uzak dur benden!', 'Sen değil misin o... Git buradan!', 'Seninle konuşacak bir şeyim yok.'],
};

/* ---------------- Yazar kasa: A* yol bulma (kasaba ızgarası) ---------------- */
const TownPath = {
  /* Kasabanın yürünebilirlik ızgarası. Kurulumu adım adımdır (gridJob): yaklaşılan kasabanınki önceden ve azar azar
     hazırlanır (warmNear); hemen gerekirse yarım kalan iş burada bitirilir. Kurulurken t._grid = { job } tutulur:
     dünya değişip ızgara geçersiz kılınınca (t._grid = null) yarım iş de atılmış olur. */
  grid(t) {
    const g = t._grid;
    if (g && !g.job) return g;
    const job = g ? g.job : this.gridJob(t);
    let r; do { r = job.next(); } while (!r.done);
    return (t._grid = r.value);
  },
  *gridJob(t) {
    const W = G.world, x0 = t.x - 8, y0 = t.y - 8, w = t.w + 16, h = t.h + 16;
    const pass = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = (x0 + x) * TS + 8, py = (y0 + y) * TS + 8;
        pass[y * w + x] = W.inb(x0 + x, y0 + y) && !W.blocked(px, py, 4.5) && !W.indoorPx(px, py) && !W.isWaterPx(px, py) ? 1 : 0;
      }
      if ((y & 3) === 3) yield 0;
    }
    // planlı şehir: yaya kaldırımdan gider (taşıt yolunu karşıdan karşıya geçer, avlu ve bahçeden kestirmez),
    // araba taşıt yolundan gider (kaldırıma yalnız park yerinde çıkar)
    let cf = null, cc = null;
    if (t.plan === 'grid') {
      cf = new Uint8Array(w * h); cc = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!W.inb(x0 + x, y0 + y)) continue;
          const tt = W.tile[(y0 + y) * WW + x0 + x], i = y * w + x;
          cf[i] = tt === T.PAVE || tt === T.PLANK ? 0 : tt === T.COBBLE || tt === T.ASPHALT ? 4 : 2;
          cc[i] = tt === T.COBBLE || tt === T.ASPHALT || tt === T.ROAD || tt === T.GRAVEL ? 0 : 8;
        }
        if ((y & 15) === 15) yield 0;
      }
    }
    // araba: gövdesi yayadan geniştir. Duvara, verandaya, direğe payı kalmayan karodan geçmez (yoksa kasası binanın içinden sürüklenir)
    const cart = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) if (pass[y * w + x]) cart[y * w + x] = this.cartFits((x0 + x) * TS + 8, (y0 + y) * TS + 8) ? 1 : 0;
      if ((y & 3) === 3) yield 0;
    }
    return { x0, y0, w, h, pass, cache: new Map(), cf, cc, cart };
  },
  /* (x, y) bir arabanın gövdesine yeter mi: 12 px çevresinde bina ve veranda, 9 px çevresinde engel yok */
  cartFits(x, y) {
    const W = G.world; if (W.blocked(x, y, 9) || this.porch(x, y)) return false;
    for (let k = 0; k < 8; k++) { const px = x + Math.cos(k * 0.7854) * 12, py = y + Math.sin(k * 0.7854) * 12; if (this.porch(px, py)) return false; }
    return true;
  },
  /* binanın gövdesi ya da verandası (kapı cephesinin önündeki döşeme) */
  porch(x, y) {
    const W = G.world, tx = x >> 4, ty = y >> 4; if (!W.inb(tx, ty)) return false; const i = ty * WW + tx;
    if (W.flags[i] & (8 | 16)) return true;
    return (W.tile[i] === T.PLANK || W.tile[i] === T.PAVE) && ty > 0 && (W.flags[i - WW] & 8) !== 0;
  },
  /* Oyuncunun yaklaştığı kasabaların ızgarasını önceden kurar: kare başına en çok WARM ms. Büyük şehrin ızgarası tek
     seferde 5-7 ms sürer; kasabaya girildiği karede (herkes aynı anda rota isterken) kurulunca kare atlatıyordu. */
  WARM: 0.4,
  warmNear(px, py) {
    const TW = G.world.towns;
    for (let i = 0; i < TW.length; i++) {
      const t = TW[i];
      let g = t._grid;
      if ((g && !g.job) || Math.abs(t.cx - px) > 1800 || Math.abs(t.cy - py) > 1800) continue;
      if (!g) g = t._grid = { job: this.gridJob(t) };
      const t0 = performance.now();
      do { const r = g.job.next(); if (r.done) { t._grid = r.value; break; } } while (performance.now() - t0 < this.WARM);
      return;   // karede bir kasaba
    }
  },
  near(g, x, y, pass = g.pass) {
    if (x >= 0 && y >= 0 && x < g.w && y < g.h && pass[y * g.w + x]) return [x, y];
    for (let r = 1; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && pass[ny * g.w + nx]) return [nx, ny];
    }
    return null;
  },
  /* Kaçınılacak noktalar (avoid: [{x, y, r}], px): gezinen NPC'nin takıldığı yer, yolu kesen duran at, araba ya da kişi
     (NpcNav.navStep öğrenir). Izgaranın bir kopyasında merkezleri gövde payıyla bu dairelerin içinde kalan hücreler
     geçilmez yapılır; kopya tek tampondadır, hemen kullanılır */
  masked(g, avoid, r) {
    const P = this._mp && this._mp.length === g.pass.length ? this._mp : (this._mp = new Uint8Array(g.pass.length));
    P.set(g.pass);
    this.maskInto(P, g.x0, g.y0, g.w, g.h, avoid, r);
    return P;
  },
  maskInto(P, gx0, gy0, w, h, avoid, r) {
    for (const c of avoid) {
      const R = c.r + r, x0 = Math.max(0, Math.floor((c.x - R) / TS) - gx0), x1 = Math.min(w - 1, Math.floor((c.x + R) / TS) - gx0);
      const y0 = Math.max(0, Math.floor((c.y - R) / TS) - gy0), y1 = Math.min(h - 1, Math.floor((c.y + R) / TS) - gy0);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (gx0 + x) * TS + 8 - c.x, dy = (gy0 + y) * TS + 8 - c.y;
        if (dx * dx + dy * dy < R * R) P[y * w + x] = 0;
      }
    }
  },
  /* Kare başına yol bulma bütçesi (ms): bir karede bu kadar harcandıysa gezinme yeni rota isteğini sonraki kareye
     bırakır (bkz. NpcNav.navStep). Aynı anda çok kişi yeni rota isteyince (saat değişimi, kasabaya giriş) iş karelere yayılır. */
  BUDGET: 2, spent: 0, spentF: -1,
  busy() { return this.spentF === G.fno && this.spent >= this.BUDGET; },
  /* px koordinatlarında nokta listesi döner (null: yol yok). Karo yolu önbelleğe alınır;
     sadeleştirme gerçek başlangıç konumundan ve gövde genişliğiyle yapılır: rota köşeleri
     kesip duvara sürtmez, ilk ayak da yürünebilir olur. */
  find(t, ax, ay, bx, by, r = 4.2, avoid = null) {
    const t0 = performance.now(), res = this.route(t, ax, ay, bx, by, r, avoid);
    if (this.spentF !== G.fno) { this.spentF = G.fno; this.spent = 0; }
    this.spent += performance.now() - t0;
    return res;
  },
  /* avoid: kaçınılacak noktalar (bkz. masked); varken önbellek kullanılmaz. Atlı (r 7 ve üstü, araba değil) duvar
     dibinden ve dar aralıktan pahalı geçer: at dönemez, sokağın ortasından gider */
  route(t, ax, ay, bx, by, r, avoid) {
    const g = this.grid(t);
    if (r === 6) { const R = this.cartRoute(g, ax, ay, bx, by, avoid); if (R) return R; if (avoid) return this.route(t, ax, ay, bx, by, r, null); }   // araba (duranların çevresinden yol yoksa bildiği yol; geçecek kadar geniş yol yoksa yayanınki)
    const pass = avoid ? this.masked(g, avoid, r) : g.pass;
    const ax0 = (ax >> 4) - g.x0, ay0 = (ay >> 4) - g.y0, bx0 = (bx >> 4) - g.x0, by0 = (by >> 4) - g.y0;
    const s = this.near(g, ax0, ay0, pass), e = this.near(g, bx0, by0, pass);
    if (!s || !e) return null;
    // başlangıç ya da hedef ızgaranın dışında (kasabanın kenarındaki istasyonun önü) ya da en yakın geçilebilir hücre
    // uzakta (binanın öbür yanı): ızgara bu yolu bilmez, yol bulma kasaba dışınınkine (WildPath) kalır. Yoksa rotanın son
    // parçası duvardan geçer, gezinen onu bir türlü yürüyemez
    const off = (c, x, y) => x < 0 || y < 0 || x >= g.w || y >= g.h || Math.abs(c[0] - x) + Math.abs(c[1] - y) > 3;
    if (off(s, ax0, ay0) || off(e, bx0, by0)) return null;
    const cart = r >= 6, wk = r >= 7 && r < 9 ? 1.6 : undefined, key = (cart ? 'c' : 'f') + (wk ? 'm' : '') + s[0] + ',' + s[1] + '>' + e[0] + ',' + e[1];
    let raw = avoid ? undefined : g.cache.get(key);
    if (raw === undefined) {
      raw = this.astar(g, s, e, g.cf ? 14000 : 8000, cart ? g.cc : g.cf, pass, wk);
      if (!avoid) { if (g.cache.size > 400) g.cache.delete(g.cache.keys().next().value); g.cache.set(key, raw); }
    }
    if (!raw) return null;
    return this.simplify([[ax, ay], ...raw, [bx, by]], r, avoid);
  },
  cartRoute(g, ax, ay, bx, by, avoid) {
    if (avoid && !avoid.length) avoid = null;
    let cart = g.cart; if (avoid) { cart = this._mc && this._mc.length === g.cart.length ? this._mc : (this._mc = new Uint8Array(g.cart.length)); cart.set(g.cart); this.maskInto(cart, g.x0, g.y0, g.w, g.h, avoid, 13); }
    const ax0 = (ax >> 4) - g.x0, ay0 = (ay >> 4) - g.y0, bx0 = (bx >> 4) - g.x0, by0 = (by >> 4) - g.y0, s = this.near(g, ax0, ay0, cart), e = this.near(g, bx0, by0, cart);
    const off = (c, x, y) => !c || x < 0 || y < 0 || x >= g.w || y >= g.h || Math.abs(c[0] - x) + Math.abs(c[1] - y) > 4; if (off(s, ax0, ay0) || off(e, bx0, by0)) return null;
    const key = 'w' + s[0] + ',' + s[1] + '>' + e[0] + ',' + e[1]; let raw = g.cache.get(key);
    if (avoid) { raw = this.astar(g, s, e, 14000, g.cc, cart, 0.9); return raw && this.simplify([[ax, ay], ...raw, [bx, by]], 6, avoid, g); }
    if (raw === undefined) { raw = this.astar(g, s, e, 14000, g.cc, g.cart, 0.9); if (g.cache.size > 400) g.cache.delete(g.cache.keys().next().value); g.cache.set(key, raw); }
    return raw && this.simplify([[ax, ay], ...raw, [bx, by]], 6, null, g);
  },
  /* arabanın gövdesiyle düz gidilebilir mi; uçlarda (park yeri, kasaba kapısı) yayanınki kadar yer yeter */
  cartWay(g, a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(d / 5), sx = -(b[1] - a[1]) / d * 13, sy = (b[0] - a[0]) / d * 13;   // iki yanında gövdenin yarısı ve şerit payı
    for (let i = 1; i < n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (this.porch(x + sx, y + sy) || this.porch(x - sx, y - sy)) return false; const cx = (x >> 4) - g.x0, cy = (y >> 4) - g.y0;
      if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h || !g.cart[cy * g.w + cx]) return false;
    }
    return true;
  },
  /* rota sadeleştirme: gövdeyle (r) düz gidilebilen (kaçınılacak noktalara değmeyen) ara noktalar atlanır */
  simplify(pts, r, avoid, cart) {
    const out = [], ok = cart ? (a, b) => this.cartWay(cart, a, b) && (!avoid || Traffic.segFree(avoid, a, b, 12)) : (a, b) => this.walkable(a, b, r, avoid);
    let a = 0;
    while (a < pts.length - 1) {
      // düz gidilebilen en uzak nokta: önce en uzağı, olmazsa ikiye bölerek (nokta nokta geri gelmek dolambaçlı sokakta bir
      // rota için binlerce engel sorgusu demekti; onlarca kişi aynı anda kaçarken kare uzuyordu)
      let lo = a + 1, hi = Math.min(pts.length - 1, a + 28);
      if (hi > lo && !ok(pts[a], pts[hi])) { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(pts[a], pts[m])) lo = m; else hi = m; } hi = lo; }
      out.push(pts[hi].slice()); a = hi;
    }
    return out;
  },
  /* Kasaba dışında, iki nokta çevresindeki küçük bir bölgede karo ölçeğinde yol (çiftlik evi, çit,
     kaya gibi kaba ızgaranın görmediği engellerin etrafından). Bölge çok büyükse ya da yol yoksa null. */
  local(ax, ay, bx, by, r = 4.2, pad = 10) {
    const W = G.world;
    const x0 = Math.max(0, Math.min(ax, bx) / TS - pad | 0), y0 = Math.max(0, Math.min(ay, by) / TS - pad | 0);
    const x1 = Math.min(WW - 1, Math.max(ax, bx) / TS + pad | 0), y1 = Math.min(WH - 1, Math.max(ay, by) / TS + pad | 0);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w < 2 || h < 2 || w * h > 110 * 110) return null;
    const pass = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = (x0 + x) * TS + 8, py = (y0 + y) * TS + 8;
      pass[y * w + x] = !W.blocked(px, py, r) && !W.indoorPx(px, py) && !W.isWaterPx(px, py) ? 1 : 0;
    }
    const g = { x0, y0, w, h, pass };
    const s = this.near(g, (ax >> 4) - x0, (ay >> 4) - y0), e = this.near(g, (bx >> 4) - x0, (by >> 4) - y0);
    if (!s || !e) return null;
    const raw = this.astar(g, s, e, 30000);
    return raw ? this.simplify([[ax, ay], ...raw, [bx, by]], r) : null;
  },
  /* A*: açık liste ikili yığın (en iyi aday her adımda listeyi taramadan çıkar). Arama dizileri ızgaraya bir kez
     ayrılır; her aramada sıfırdan oluşturup doldurmak yerine arama numarasıyla (seen/shut) geçersiz sayılır. */
  astar(g, s, e, cap = 8000, cost = null, pass = g.pass, wk) {
    const W = g.w, H = g.h, N = W * H, si = s[1] * W + s[0], ei = e[1] * W + e[0];
    let S = g._as;
    if (!S || S.N !== N) S = g._as = { N, gs: new Float32Array(N), came: new Int32Array(N), seen: new Uint32Array(N), shut: new Uint32Array(N), id: 0, hn: new Int32Array(4096), hk: new Float64Array(4096) };
    const id = ++S.id, gs = S.gs, came = S.came, seen = S.seen, shut = S.shut;
    let hn = S.hn, hk = S.hk, hl = 0;
    const push = (n, k) => {
      if (hl === hn.length) { const a = new Int32Array(hl * 2), b = new Float64Array(hl * 2); a.set(hn); b.set(hk); hn = S.hn = a; hk = S.hk = b; }
      let i = hl++;
      while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hn[i] = hn[p]; hk[i] = hk[p]; i = p; }
      hn[i] = n; hk[i] = k;
    };
    const pop = () => {
      const top = hn[0];
      if (--hl > 0) {
        const n = hn[hl], k = hk[hl]; let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= hl) break; if (c + 1 < hl && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hn[i] = hn[c]; hk[i] = hk[c]; i = c; }
        hn[i] = n; hk[i] = k;
      }
      return top;
    };
    const hf = (i) => { const dx = Math.abs(i % W - e[0]), dy = Math.abs(((i / W) | 0) - e[1]); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    seen[si] = id; gs[si] = 0; came[si] = -1; push(si, hf(si));
    let found = false, iter = 0;
    while (hl && iter++ < cap) {
      const cur = pop();
      if (cur === ei) { found = true; break; }
      if (shut[cur] === id) continue; shut[cur] = id;
      const cx = cur % W, cy = (cur / W) | 0, gc = gs[cur];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!pass[ni] || shut[ni] === id) continue;
        if (dx && dy && (!pass[cy * W + nx] || !pass[ny * W + cx])) continue;   // köşeden kesme
        // duvar dibinden geçmek pahalıdır: rotalar sokağın ortasına yakın kalır
        const wall = (nx > 0 && !pass[ni - 1]) || (nx < W - 1 && !pass[ni + 1]) || (ny > 0 && !pass[ni - W]) || (ny < H - 1 && !pass[ni + W]);
        // planlı şehirde kaldırım zaten bina dibinde: duvar cezası küçük, karşı kaldırıma geçmek için yolu boşuna aşmaz
        const ng = gc + (dx && dy ? 1.41 : 1) + (wall ? (wk !== undefined ? wk : cost ? 0.08 : 0.35) : 0) + (cost ? cost[ni] * 0.5 : 0);
        if (seen[ni] !== id || ng < gs[ni]) { seen[ni] = id; gs[ni] = ng; came[ni] = cur; push(ni, ng + hf(ni)); }
      }
    }
    if (!found) return null;
    const raw = [];
    for (let i = ei; i !== -1; i = came[i]) raw.push([(g.x0 + i % W) * TS + 8, (g.y0 + ((i / W) | 0)) * TS + 8]);
    raw.reverse();
    return raw;
  },
  /* İki nokta arası gövdeyle (r) yürünebilir mi: engel, bina içi ve su yok */
  walkable(a, b, r = 4.2, avoid) {
    const W = G.world, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 3);
    for (let i = 1; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n;
      if (W.blocked(x, y, r) || W.indoorPx(x, y) || W.isWaterPx(x, y)) return false;
    }
    if (avoid) for (const c of avoid) if (segDist2(c.x, c.y, a[0], a[1], b[0], b[1]) < (c.r + r) * (c.r + r)) return false;
    return true;
  },
  clear(g, a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 6);
    for (let i = 1; i < n; i++) {
      const x = ((a[0] + (b[0] - a[0]) * i / n) >> 4) - g.x0, y = ((a[1] + (b[1] - a[1]) * i / n) >> 4) - g.y0;
      if (x < 0 || y < 0 || x >= g.w || y >= g.h || !g.pass[y * g.w + x]) return false;
    }
    return true;
  },
};

/* ---------------- Konuşma baloncukları (ekranda, dünya konumuna bağlı) ---------------- */
const Bubbles = {
  list: [],
  /* talk: true → metin altyazıda; kişinin üstünde yalnızca "konuşuyor" işareti */
  add(e, text, dur = 3.2, talk) {
    if (!e || e.remove || G.floorHid(e)) return;
    const P = G.player;
    if (dist2(e.x, e.y, P.x, P.y) > 330 * 330) return;
    this.list = this.list.filter(b => { if (b.e === e) { b.el.remove(); return false; } return true; });
    // kalabalıkta bütçe: aynı anda en çok MAX balon. Yer yoksa önce "konuşuyor" işaretleri, sonra en uzaktaki kalkar; oyuncunun,
    // hikâyenin ve yakındakinin sözü kaybolmaz
    const max = G.busy ? 3 : Touch.on ? 4 : 8;
    if (this.list.length >= max) {
      const w = (b) => (b.e === P || b.e.tale || b.e.storyNpc ? 1e6 : 0) - dist(b.e.x, b.e.y, P.x, P.y) - (b.talk ? 400 : 0), me = { e, talk };
      let low = me; for (const b of this.list) if (w(b) < w(low)) low = b;
      if (low === me) return;
      low.el.remove(); this.list.splice(this.list.indexOf(low), 1);
    }
    let root = document.getElementById('bubbles');
    if (!root) { root = document.createElement('div'); root.id = 'bubbles'; (document.getElementById('hud') || document.body).appendChild(root); }
    const el = document.createElement('div');
    el.className = 'bubble' + (e === P ? ' me' : '') + (talk ? ' talk' : '');
    if (talk) el.innerHTML = '<i></i><i></i><i></i>'; else el.textContent = text;
    root.appendChild(el);
    this.list.push({ e, el, talk, t: dur });
  },
  update(dt) {
    if (!this.list.length) return;
    const C = G.cam, r = G.canvasRect(), d3 = typeof D3 !== 'undefined' && D3.markShift ? D3.markShift : null;
    this.list = this.list.filter(b => {
      b.t -= dt;
      if (b.t <= 0 || b.e.remove || b.e.dead || G.state !== 'play') { b.el.remove(); return false; }
      const k = r.width / G.vw, lift = b.e.child ? 9 : 13;
      b.x = r.left + (b.e.x - C.ox) * k; b.y = r.top + (b.e.y - C.oy - lift) * k; b.sy = 0;
      const q = d3 && d3(b.e.x, b.e.y); if (q) { b.x += q[0]; b.y += q[1]; b.sy = q[1]; }   // 3B: başının görüntüdeki yeri
      const op = Math.min(1, b.t * 2).toFixed(2);
      if (b.op !== op) { b.op = op; b.el.style.opacity = op; }
      return true;
    });
    // yakın konuşanların baloncukları üst üste binmesin: aşağıdakinden yukarı doğru dizilir. Balonun boyu bir kez
    // ölçülür (metni değişmez); konum CSS dönüşümüyle verilir, sayfa düzenini her karede yeniden hesaplatmaz
    const placed = [];
    for (const b of this.list.slice().sort((a, c) => c.y - a.y)) {
      if (b.w === undefined) this.size(b);
      const w = b.w, h = b.h;
      let y = b.y;
      for (let n = 0; n < 6; n++) {
        const hit = placed.find(q => Math.abs(q.x - b.x) < (q.w + w) / 2 + 2 && y > q.y - q.h - 2 && y - h < q.y + 2);
        if (!hit) break;
        y = hit.y - hit.h - 4;
      }
      placed.push({ x: b.x, y, w, h });
      b.py = y - b.sy;   // düz 2D karşılığı: etkileşim belirteci balonun üstüne buna göre dizilir
      // konum karede en çok bir kez ve yalnız yarım pikselden çok kayınca yazılır: her yazış sayfaya biçem ve katman işi çıkarır
      if (b.wx === undefined || Math.abs(b.wx - b.x) + Math.abs(b.wy - y) > 0.5) { b.wx = b.x; b.wy = y; b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
    }
  },
  /* balonun boyu metinden hesaplanır (dizmeye yeter): öğeden ölçmek bütün sayfayı o anda yerleştirtir, telefonda bir kare uzardı */
  size(b) {
    const s = UI.hudScale || 1, M = this._m || (this._m = document.createElement('canvas').getContext('2d'));
    if (b.talk) { b.w = 40 * s; b.h = 17; return; }
    M.font = '14px "IM Fell English", Georgia, serif';
    const w = M.measureText(b.el.textContent).width * s + 18, max = 220 * s, n = Math.ceil(w / (max - 24));
    b.w = Math.min(max, w); b.h = (w <= max ? 1 : n) * 17.5 * s + 9;
  },
  clear() { for (const b of this.list) b.el.remove(); this.list = []; },
};

/* ---------------- Yol trafiği: yük arabası ve posta arabası ----------------
   Sürücü vurulabilir, kementle ya da zorla indirilebilir; sürücüsüz araba
   oyuncu tarafından sürülür (binicilik kontrolleriyle) ve yükü aranabilir.
   Motor çağında (1908'den sonra, yıllar geçtikçe artan payla) arabaların yerini otomobil alır. Tek tip otomobil vardır:
   siyah, tenteli, uzun ince kaputlu, pirinç radyatörlü bir gezinti otomobili (motor: 'car'). Atsızdır, gövdesi katıdır
   (dorse gibi sürüklenmez); sürücü tentenin altındadır. */
/* Otomobil ölçüleri: l ön noktanın (x, y) gövde ortasına (bx, by) uzaklığı, ra arka dingilin gövde ortasının arkasında
   kalan uzaklığı, len boy, w en (kuşbakışı). Otomobil arkadan itişlidir: arka dingilin çevresinde döner (yana kaymaz).
   CAR_K: çizimin (26×12 px'lik kuşbakışı otomobil, js/sprites.js motor) ve 3B modelin büyütme katı */
const CAR_K = 1.75;
const CAR_DIM = { l: 10 * CAR_K, ra: 8.6 * CAR_K, len: 26 * CAR_K, w: 12 * CAR_K };
/* At arabası ölçüleri: WAGON_K gövdenin (2D çizim 19×11 px, 3B model 24×11) büyütme katı; WAGON_HITCH atların ortasından
   çeki demirine (atların sağrısının hemen arkası), WAGON_OFF çeki demirinden gövde ortasına (3B gövdenin önü demirin
   2 px gerisinde); WAGON_HL / WAGON_HW gövdenin yarı boyu ve yarı eni; WAGON_TEAM iki atın yan yana aralığının yarısı */
const WAGON_K = 1.8, WAGON_HITCH = 16, WAGON_OFF = 12 * WAGON_K + 2, WAGON_HL = 9.5 * WAGON_K, WAGON_HW = 5.5 * WAGON_K, WAGON_TEAM = 5.6;
/* Kasabaya aynı anda en çok TOWN araba park eder; yer yoksa araba kasabaya girmeden yoluna devam eder (dükkân önleri
   tıkanmaz). Sıkışma, yol verme ve şerit: js/traffic.js */
const WJAM = { TOWN: 3 };
class Wagon extends Ent {
  constructor(road, i, dir, stage, at) {
    super(road ? road.pts[i][0] : at.x, road ? road.pts[i][1] : at.y);
    this.kind = 'wagon'; this.path = road ? road.pts : null; this.pi = i; this.dir = dir; this.stage = !!stage;
    this.r = 6; this.spd = 0; this.max = stage ? 66 : 38;
    this.driver = { look: randomLook('m'), name: randomName('m') };
    this.hc = [pick(HORSE_BREEDS.morgan.cols), pick(HORSE_BREEDS.tennessee.cols)];
    this.body = stage ? pick(['#6a1e18', '#1e3a2a', '#2a2a3a']) : pick(['#7a5436', '#6a4a2e']);
    this.name = stage ? Tr('Posta Arabası') : Tr('Yük Arabası');
    this.honkT = 0; this.ang = 0; this.cargo = true;
    // oyuncu sürerken binicilik sistemi bunları kullanır
    this.def = { spd: stage ? 0.8 : 0.62 }; this.sta = this.maxSta = 220; this.load = []; this.crates = []; this.rider = null;
    this.hp = this.maxHp = 400;
    if (road && road.pts[i + dir]) this.ang = Math.atan2(road.pts[i + dir][1] - this.y, road.pts[i + dir][0] - this.x);
    else if (at) this.ang = at.ang || 0;
    this.trail(true);
  }
  /* sürülebilir mi: yanmıyor ve (otomobil değilse) atları koşulu */
  get ridable() { return !this.fire && !this.charred && (!!this.motor || !!this.hc); }
  /* Üstünde yük var mı (js/business.js: sandıklar ve omuzdan konanlar) */
  get loaded() { return this.crates.length > 0 || this.load.length > 0; }
  /* Oyuncunun kendi yük arabası: sürücüsüz, açık kasalı, sandık taşır */
  static owned(x, y, ang) {
    const w = new Wagon(null, 0, 1, false, { x, y, ang });
    w.driver = null; w.owner = 'player'; w.mine = true; w.keep = true; w.cargo = false; w.crates = [];
    w.name = Tr('Yük Araban'); w.body = '#7a5436';
    return w;
  }
  /* Oyuncunun kendi otomobili (ahırdan satın alınır) */
  static ownedCar(x, y, ang) {
    const w = new Wagon(null, 0, 1, false, { x, y, ang });
    w.driver = null; w.owner = 'player'; w.mine = true; w.keep = true; w.cargo = false; w.crates = [];
    G.motorize(w);
    w.name = Tr('Otomobilin');
    return w;
  }
  /* x, y ve ang atların (çekici) konumu ve yönüdür. Araba gövdesi (bx, by, bang) atların
     arkasındaki çeki demirine bağlıdır ve tır dorsesi gibi arkadan sürüklenir: atlar döner, araba izler. */
  trail(init) {
    // otomobil: oyuncu sürerken gövde ön noktanın tam arkasındadır (dönüşü arka dingilin çevresinde: updateRiding);
    // yolda giden otomobilde arka dingil ön noktanın izinden sürüklenir: arka tekerlekler yana kaymaz, virajın içinden geçer
    const oldX = this.bx, oldY = this.by;
    if (this.motor) {
      const l = CAR_DIM.l, ra = CAR_DIM.ra;
      if (init || this.bx === undefined || this.rider === G.player) this.bang = this.ang;
      else {
        this.bang = Math.atan2(this.y - (this.by - Math.sin(this.bang) * ra), this.x - (this.bx - Math.cos(this.bang) * ra));
        this.bang = this.ang - clamp(angDiff(this.bang, this.ang), -0.6, 0.6);   // direksiyon kilidi: keskin köşede arka biraz savrulur
      }
      this.bx = this.x - Math.cos(this.bang) * l; this.by = this.y - Math.sin(this.bang) * l;
    } else {
      const hx = this.x - Math.cos(this.ang) * WAGON_HITCH, hy = this.y - Math.sin(this.ang) * WAGON_HITCH;
      if (init || this.bx === undefined) this.bang = this.ang;
      else this.bang = Math.atan2(hy - this.by, hx - this.bx);
      this.bx = hx - Math.cos(this.bang) * WAGON_OFF; this.by = hy - Math.sin(this.bang) * WAGON_OFF;
    }
    if (!init && oldX !== undefined) {
      const travel = (this.bx - oldX) * Math.cos(this.bang) + (this.by - oldY) * Math.sin(this.bang);
      this.wheelTravel = (this.wheelTravel || 0) + travel;
    }
  }
  get seat() {
    // otomobilde sürücü solda, ön koltukta
    if (this.motor) { const c = Math.cos(this.bang) * CAR_K, s = Math.sin(this.bang) * CAR_K; return { x: this.bx + c * 0.5 + s * 2.2, y: this.by + s * 0.5 - c * 2.2 }; }
    const f = (this.stage && !this.cab ? 10.6 : 8) * WAGON_K; return { x: this.bx + Math.cos(this.bang) * f, y: this.by + Math.sin(this.bang) * f };   // posta arabasında sürücü kabinin önündeki yüksek yerde oturur
  }
  /* Oyuncunun ateşi: sürücü isabet alabilir, almazsa atları kamçılayıp kaçar */
  hurt(dmg, by, how) {
    if (by !== 'player' || this.rider === G.player || !this.driver || this.hauler || this.coach || (this.fabT && G.bizOf(G.fabB()))) return;
    if (this.kidnap) G.kidAlarm(this.kidnap);   // kaçıranların arabası (js/roadevents.js)
    // gövdeye ya da atlara gelen mermi sürücüye değmez: sürücü yalnızca atları kamçılar
    if (how !== 'body' && chance(this.kidnap ? 0.6 : 0.45)) { const n = this.throwDriver(); n.hurt(dmg, 'player', 'gun'); return; }
    if (!(this.panicT > 0)) Bubbles.add(this, sayPick([Tr('Haydut var!'), Tr('Deh! Deh!'), Tr('Vurmayın!')]), 2);
    this.panicT = 14;
  }
  /* Sürücü arabadan iner (düşer); NPC olarak dünyaya eklenir */
  /* toward: indiren (oyuncu) varsa sürücü onun olduğu yana çekilir. Sürücü bir anda yerde belirmez: koltuktan kalkıp yay
     çizerek arabanın yanına düşer (js/juice.js fall) */
  throwDriver(toward) {
    const d = this.driver, st = this.seat;
    let side = this.bang + Math.PI / 2;
    if (toward && Math.cos(Math.atan2(toward.y - st.y, toward.x - st.x) - side) < 0) side += Math.PI;
    this.driver = null; this.route = null; this.parkT = 0;
    // o yan kapalıysa (çit, duvar, su) çaprazlara, en son öbür yana düşer
    const [x, y] = G.fallSpot(st.x, st.y, side, this.motor ? CAR_DIM.w * 0.5 + 9 : WAGON_HW + 5);
    const n = d.bandit ? new NPC(x, y, 'bandit', { hostile: true, look: d.look, name: d.name, money: rnd(2, 6), weapon: 'cattleman' })
      : new NPC(x, y, 'traveler', { look: d.look, name: d.name, money: this.stage ? rnd(1, 4) : rnd(0.3, 2) });
    n.ang = this.ang;
    if (d.bandit) { n.event = this.kidnap || null; n.aggro = true; }
    G.addEnt(n);
    Juice.fall(n, { x0: st.x, y0: st.y, x1: x, y1: y, dur: 0.5, peak: 7, then: (e) => { if (!e.dead && !e.bound) Juice.rise(e, 0.75); } });
    return n;
  }
  /* Yolun sonu bir kasabaysa içeri girer: dükkânın önünde durur, sonra geri döner */
  enterTown() {
    const t = G.world.townAt(this.x, this.y, 10);
    if (!t || this.stopT || G.mayBusy(t)) return false;   // seçim kalabalığı: arabalar durmadan geçer
    // kasabada yeterince araba park etmiş ya da park yerine gidiyorsa girmez (yoluna devam eder)
    let here = 0;
    for (const o of G.ents) if (o !== this && o.kind === 'wagon' && !o.remove && o.stopT === t) here++;
    if (here >= WJAM.TOWN) return false;
    // dükkân önlerindeki park yerlerinden boş olanı: iki araba aynı yere park etmez. Araba cepheye paralel durur, gövdesi
    // geldiği yandadır; park yeri (atların yeri) arabanın arkası kapı hizasında kalacak biçimde seçilir: sürücü sandığı
    // arkadan alıp kapıya gövdenin yanından yürür (gövde kapının önünü kesmez). Park yerleri arası arabanın boyu kadar
    const W = G.world, slots = [];
    const len = this.motor ? CAR_DIM.l + CAR_DIM.len / 2 : WAGON_HITCH + WAGON_OFF + WAGON_HL, gap = len + 12;
    for (const ty of ['general', 'hotel', 'saloon', 'station', 'post', 'butcher', 'bakery']) for (const b of t.buildings) if (b.type === ty && !b.shut) {
      const sd = this.x < b.door.x ? 1 : -1;
      for (const k of [0, 1, -1]) slots.push([b.door.x + sd * (len + k * gap), b.curbY || b.door.y + 34, b]);
    }
    const taken = (x, y) => G.ents.some(o => (o.kind === 'horse' && !o.dead && !o.rider && Math.abs(o.y - y) < 22 && Math.abs(o.x - x - (this.x < x ? -1 : 1) * len * 0.4) < len * 0.6 + 14) || o !== this && o.kind === 'wagon' && ((o.slot && dist2(o.slot[0], o.slot[1], x, y) < (gap - 4) ** 2) || dist2(o.x, o.y, x, y) < (gap - 10) ** 2 || dist2(o.bx, o.by, x, y) < (WAGON_HL + 12) ** 2));
    // park yeri gerçek gövdeyle denenir: yanı başındaki bağlı ata ya da arabaya değmeyecek
    const fits = (x, y) => Traffic.fitsAt(this, x, y, this.x < x ? 0 : Math.PI);
    // gövde atların arkasında kalır: geldiği yana doğru (son yaklaşma cepheye paralel) boş olmalı
    const back = (x) => (this.x < x ? -1 : 1) * (len - WAGON_HL);
    const slot = slots.find(([x, y]) => !G.mayAt(x, y, 110) && !taken(x, y) && !W.blocked(x, y, 9) && !W.blocked(x + back(x) * 0.55, y, 7) && !W.blocked(x + back(x), y, 7) && !W.indoorPx(x, y) && fits(x, y));
    if (!slot) return false;
    const r = this.approach(t, slot, Traffic.statics(this, 2400));
    if (!r || G.mayCart(r)) return false;
    this.stopT = t; this.route = r; this.ri = 0; this.leg = 'in'; this.exitPt = [this.x, this.y]; this.slot = slot; this.shop = slot[2];
    return true;
  }
  /* Park yerine yol. Son yaklaşma cepheye paralel: araba dükkânın önüne yan yana durur, bunun için önce park yerinin yanındaki
     bir noktaya gidilir. Hangi yandan geleceği o anki yerine ve yönüne göre seçilir; zaten yanaşmışsa o nokta atlanır: arkasında
     kalan noktaya dönmek için olduğu yerde tur atmaz */
  approach(t, slot, av) {
    const X = slot[0], Y = slot[1], dx = X - this.x, dy = Y - this.y, d = Math.hypot(dx, dy), dir = Math.atan2(dy, dx), L = [];
    if (d < 130 && Math.abs(dy) < 14 + Math.abs(dx) * 0.6) L.push([d + 55 * Math.abs(angDiff(this.ang, dir)), null]);
    for (const s of this.x < X ? [-1, 1] : [1, -1]) {
      const p = [X + s * 30 * WAGON_K, Y], to = Math.atan2(p[1] - this.y, p[0] - this.x), fin = s < 0 ? 0 : Math.PI, near = Math.hypot(p[0] - this.x, p[1] - this.y) < 170;
      if (!TownPath.cartFits(p[0], p[1]) || !TownPath.walkable(p, slot, 6) || !Traffic.segFree(av, p, slot, 11) || (L.length && !Traffic.fitsAt(this, X, Y, fin))) continue;
      L.push([Math.hypot(p[0] - this.x, p[1] - this.y) + 54 + (near ? 45 * (Math.abs(angDiff(this.ang, to)) + Math.abs(angDiff(to, fin))) : s === (this.x < X ? -1 : 1) ? 0 : 200), p]);
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, p] of L) { const r = p ? TownPath.find(t, this.x, this.y, p[0], p[1], 6, av) : TownPath.find(t, this.x, this.y, X, Y, 6, av); if (r) { if (p) r.push([X, Y]); return r; } }
    return TownPath.find(t, this.x, this.y, X, Y, 6, av);
  }
  /* park yerinden çıkış: önce sokağın ortasına doğru açılır, dönüşünü orada yapar (kasası verandaya savrulmasın) */
  leaveSlot() {
    const t = this.stopT, E = this.exitPt, b = this.shop, c = Math.cos(this.ang), s = Math.sin(this.ang), k = b && (this.x - b.door.x) * -s + (this.y - b.door.y) * c < 0 ? -1 : 1, av = Traffic.statics(this);   // sokak tarafı
    this.mvX = undefined; this.jamN = this.jamAll = this.hold = 0;
    for (const [f, o] of [[34, 30], [30, 20], [44, 12], [50, 0]]) {
      const x = this.x + c * f - s * k * o, y = this.y + s * f + c * k * o; if (!TownPath.cartFits(x, y) || !TownPath.walkable([this.x, this.y], [x, y], 6) || !Traffic.segFree(av, [this.x, this.y], [x, y], 10)) continue;
      const R = TownPath.find(t, x, y, E[0], E[1], 6, av); if (R) { R.unshift([x, y]); return R; }
    }
    return TownPath.find(t, this.x, this.y, E[0], E[1], 6, av) || [E.slice()];
  }
  /* Noktaya varmadan ötekine geçtiyse (önü kapanmış, başkasının yanından dolanmış) araya bina girebilir: yolunu yeniden çizer */
  wayCheck(force) {
    this.reway = false; const R = this.route, n = R && R[this.ri], t = this.stopT; if (!n || !t || this.wayT > G.t) return; const g = TownPath.grid(t); if (!force && TownPath.cartWay(g, [this.x, this.y], n)) return;
    this.wayT = G.t + 3; const last = R[R.length - 1], inn = this.leg === 'in' && !!this.slot, to = last, W = this.wallAway, av = Traffic.statics(this); let N = null; this.wallAway = null;
    if (W) for (const f of [24, 8, 40]) {   // önce duvardan açılır
      const x = this.x + Math.cos(this.ang) * f + W[0] * 24, y = this.y + Math.sin(this.ang) * f + W[1] * 24; if (!TownPath.cartFits(x, y) || !TownPath.walkable([this.x, this.y], [x, y], 6)) continue;
      N = TownPath.find(t, x, y, to[0], to[1], 6, av); if (N) { N.unshift([x, y]); break; }
    }
    if (!N) N = inn ? this.approach(t, this.slot, av) : TownPath.find(t, this.x, this.y, to[0], to[1], 6, av);
    if (N && N.length) { this.route = N; this.ri = 0; }
  }
  /* Çarpışma çemberleri: önde atlar (otomobilde ön nokta), gövdenin önü ve arkası. [x, y, r] */
  circles() {   // her çağrıda aynı diziler yerinde güncellenir (çağıran hemen okur): kare başına çöp yok
    const C = this._cc || (this._cc = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]), m = this.motor;
    const c = Math.cos(this.bang || 0), s = Math.sin(this.bang || 0), o = m ? CAR_DIM.len * 0.2 : WAGON_HL * 0.5, rb = m ? CAR_DIM.w * 0.5 : WAGON_HW;
    if (m) { C[0][0] = this.x; C[0][1] = this.y; C[0][2] = CAR_DIM.w * 0.4; }
    else { C[0][0] = this.x + Math.cos(this.ang) * 3; C[0][1] = this.y + Math.sin(this.ang) * 3; C[0][2] = 9.4; }   // koşumdaki iki at
    C[1][0] = this.bx + c * o; C[1][1] = this.by + s * o; C[1][2] = rb;
    const oc = this.stage && !m ? o + 2.6 : o;   // posta arabasında arka bagajın payı
    C[2][0] = this.bx - c * oc; C[2][1] = this.by - s * oc; C[2][2] = rb;
    return C;
  }
  /* (x, y, r) arabaya ne kadar giriyor (> 0 içeride): çemberler ve atlarla gövde arasındaki ok. Atlarla gövdenin önü
     arasındaki boşluk 4 px yarıçaplı bir kapsül sayılır: hayvan ya da at aradan geçemez (hayvan ve at çarpışması) */
  penAt(x, y, r) {
    const C = this.circles();
    let m = -1e9;
    for (let i = 0; i < 3; i++) m = Math.max(m, C[i][2] + r - Math.hypot(x - C[i][0], y - C[i][1]));
    const ax = this.x, ay = this.y, vx = C[1][0] - ax, vy = C[1][1] - ay, t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    return Math.max(m, 4 + r - Math.hypot(x - ax - vx * t, y - ay - vy * t));
  }
  overlapWith(o) {
    const A = this.circles(), B = o.circles();
    let m = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const v = A[i][2] + B[j][2] - Math.hypot(A[i][0] - B[j][0], A[i][1] - B[j][1]); if (v > m) m = v; }
    return m;
  }
  /* Önündeki en yakın engel (araba, at, insan, oyuncu): mesafe ve kendisi. Her araba her karede çağırır: kapanış ve sonuç
     nesnesi yaratılmaz; sonuç arabanın kendi nesnesine (this._ah) yazılır, çağıran hemen okur. */
  aheadChk(A, x, y, r, o, reach) {
    if (A.outside && G.world.indoorPx(x, y)) return;   // dışarıdaki araba duvarın ardındakini (bina içindekini) engel saymaz
    const dx = x - A.fx, dy = y - A.fy, fwd = dx * A.c + dy * A.s, d = fwd - r;
    if (fwd < -6 || d > reach) return;
    const lat = -dx * A.s + dy * A.c;
    if (Math.abs(lat) > r + A.hw) return;   // kendi yarı eni kadar yan bant: yanından geçen gövdesine değmez
    if (d < A.d) { A.d = d; A.o = o; }
  }
  /* Gövdenin yanına sokulmuş hayvan: araba kıpırdarsa (dönerken gövde yana savrulur) ona değer; durup ürkütür */
  sideChk(A, o) {
    const r = o.r || 3, dx = o.x - A.fx, dy = o.y - A.fy, fwd = dx * A.c + dy * A.s;
    if (fwd >= -4 || fwd < -(A.len + 4)) return;
    if (Math.abs(-dx * A.s + dy * A.c) < r + A.hw && A.d > 0) { A.d = 0; A.o = o; }
  }
  scanAhead() {
    const A = this._ah || (this._ah = { o: null, d: 99, c: 0, s: 0, fx: 0, fy: 0, hw: 6, outside: true }), P = G.player, E = G.ents;
    // bakış noktası: otomobilin burnu ya da atların burnu; A.d: burundan öndekinin yüzeyine boşluk
    const f = this.motor ? 6 : TRAF.NOSE;
    A.hw = (this.motor ? CAR_DIM.w * 0.5 : WAGON_HW) + 1; A.len = this.motor ? CAR_DIM.l + CAR_DIM.len * 0.5 + 5 : WAGON_HITCH + WAGON_OFF + WAGON_HL + 10;
    A.c = Math.cos(this.ang); A.s = Math.sin(this.ang); A.fx = this.x + A.c * f; A.fy = this.y + A.s * f; A.o = null; A.d = 99;
    A.outside = !G.world.indoorPx(this.x, this.y);
    const R = 70 + WAGON_HITCH + WAGON_OFF + WAGON_HL;
    for (let i = 0; i < E.length; i++) {
      const o = E[i];
      if (o === this || o.remove || o.hide || (o === this.ignoreO && this.ignoreT > 0) || Math.abs(o.x - this.x) > R || Math.abs(o.y - this.y) > R) continue;
      if (o.evAI && o.evAI.w === this) continue;   // kendi atlıları (kaçıranların arabası, js/roadevents.js) yolu kesmez
      const wg = o.kind === 'wagon';
      if (wg || (o.kind === 'horse' && !o.dead && !(o.rider && o.rider !== P)) || (o.kind === 'npc' && o.mounted && !o.dead)) {
        // iri gövde: kapsüllerinin iki ucu ve ortası
        const C = CAPS_B, n = Traffic.caps(o, C), rc = wg ? 46 : 28;
        for (let k = 0; k < n; k++) { const i = k * 5, r = C[i + 4]; this.aheadChk(A, C[i], C[i + 1], r, o, rc); this.aheadChk(A, C[i + 2], C[i + 3], r, o, rc); this.aheadChk(A, (C[i] + C[i + 2]) / 2, (C[i + 1] + C[i + 3]) / 2, r, o, rc); }
      } else if (o.kind === 'npc' && !o.dead) this.aheadChk(A, o.x, o.y, 3, o, 26);
      else if (o.kind === 'animal' && !o.dead) { this.aheadChk(A, o.x, o.y, o.r || 3, o, 26); this.sideChk(A, o); }
    }
    if (!P.riding) this.aheadChk(A, P.x, P.y, 3, P, 26);   // atlı oyuncu yukarıda (bindiği at ya da araba)
    return A;
  }
  /* Yoldaki yaya kenara çekilir (sürücü seslenir) */
  clearWay(o) {
    // yoldaki hayvan ürker, yana kaçar (saldırgan olanın önünde araba bekler)
    if (o && o.kind === 'animal' && !o.dead && !o.bound && o.def.beh !== 'hostile') {
      if (o.state !== 'flee') { const side = Math.sign(-Math.sin(this.ang) * (o.x - this.x) + Math.cos(this.ang) * (o.y - this.y)) || 1; o.state = 'flee'; o.t = rnd(1.2, 2); o.ang = this.ang + side * (Math.PI / 2 + rnd(-0.3, 0.3)); }
      return;
    }
    if (!o || o.kind !== 'npc' || o.dead || o.bound || o.hostile || o.isLaw || o.state === 'sit' || o.dodgeT > 0) return;
    const side = Math.sign(-Math.sin(this.ang) * (o.x - this.x) + Math.cos(this.ang) * (o.y - this.y)) || 1;
    o.talk = null; o.pauseT = 0; o.dodgeT = 0.7; o.dodgeA = this.ang + side * Math.PI / 2; Reflex.leap(o, o.dodgeA, this);
    if (this.honkT <= 0) { this.honkT = 4; if (this.motor) this.honk(); Bubbles.add(this, sayPick(this.motor ? [Tr('Dıt dıt!'), Tr('Yol verin!'), Tr('Çekilin, araba geliyor!')] : [Tr('Yol verin!'), Tr('Çekilin, araba geliyor!'), Tr('Hooop!')]), 1.8); }
    if (chance(0.35)) setTimeout(() => { if (!o.dead && !o.remove) Bubbles.add(o, sayPick([Tr('Tamam, tamam!'), Tr('Gözünü aç biraz!'), Tr('Ezecektin az kalsın!')]), 1.8); }, 500);
  }
  /* Korna (yakındaysa duyulur) */
  honk() { const P = G.player; if (P && dist2(this.x, this.y, P.x, P.y) < 340 * 340) Audio_.horn(this.x, this.y); }
  /* Motorlu taşıtın kare başına süsü: ön tekerleklerin dönüşü, egzoz dumanı. Oyuncu sürerken tekerlek açısını
     direksiyon verir (updateRiding); NPC'nin otomobilinde ön noktanın gidişiyle gövdenin arasındaki açıdır (arka dingil
     sürüklendiği için bu tam direksiyon açısıdır); park etmiş, sürücüsüz otomobil tekerleğini bırakıldığı açıda tutar */
  motorFx(dt) {
    // motor yeni çalıştı: birkaç kez öksürür, gövde sallanır, egzozdan koyu duman çıkar
    const run = !!(this.rider && !G.player.mountAnim || this.driver && !this.driverEnt);
    if (run && this._run === false) this.fireT = 0.9; this._run = run;
    if (this.fireT > 0) {
      const a = Math.ceil(this.fireT * 9); this.fireT -= dt; const b = Math.ceil(this.fireT * 9);
      if (a !== b) { Phys.rock(this, b & 1 ? 1 : -1, 0.55 * Math.max(0.3, this.fireT)); if (b % 2 === 0) { const c = Math.cos(this.bang), s = Math.sin(this.bang), r = CAR_DIM.len / 2 + 1; G.parts.add('smoke', this.bx - c * r + s * 3 * CAR_K, this.by - s * r - c * 3 * CAR_K, -c * 14 + rnd(-4, 4), -s * 14 + rnd(-4, 4), 1.3 * CAR_K, 1.8, 'rgba(62,60,64,0.62)'); } }
    }
    if (this.driver && !this.rider) this.steer = (this.steer || 0) + (clamp(angDiff(this.bang, this.ang), -0.5, 0.5) - (this.steer || 0)) * Math.min(1, dt * 8);
    if (this.spd > 4 && Math.random() < dt * (2 + this.spd * 0.04) && G.onScreen(this.x, this.y, 40)) {
      const c = Math.cos(this.bang), s = Math.sin(this.bang), r = CAR_DIM.len / 2 + 1;
      G.parts.add('smoke', this.bx - c * r + s * 3 * CAR_K, this.by - s * r - c * 3 * CAR_K, -c * 6 + rnd(-3, 3), -s * 6 + rnd(-3, 3), 1.1 * CAR_K, 1.6, 'rgba(90,90,96,0.5)');
    }
  }
  update(dt) {
    if (this.hauler) { G.haulSync(this, dt); return; }
    if (this.fabT) { G.fabCart(this, dt); return; }   // fabrikanın mal ve sevkiyat arabası (js/factoryyard.js)
    if (this.coach) { this.spd = 0; this.mv = 0; this.trail(); return; }   // özel fayton ve durakta bekleyen posta arabası
    if (this.motor) this.motorFx(dt);
    if (this.rider) {
      // oyuncu sürüyor: hareketi binicilik sistemi yapar, gövde arkadan izler
      this.trail();
      if (!Phys.on && this.spd > 40 && Math.random() < 0.15) { const t = G.world.tileAtPx(this.x, this.y); if (t === T.DESERT || t === T.DRY || t === T.ROAD || t === T.SAND || t === T.GRAVEL) G.parts.add('dust', this.bx - Math.cos(this.bang) * (WAGON_HL + 2), this.by - Math.sin(this.bang) * (WAGON_HL + 2), rnd(-8, 8), rnd(-8, 8), 0.8, 3); }
      return;
    }
    if (this.driverEnt) { this.spd = 0; this.mv = 0; G.wagonPark(this, dt); return; }   // sürücü inmiş: yük taşıyor ya da bekliyor
    if (!this.driver) {
      // sürücüsüz: atlar yavaşlayıp durur
      this.spd = Math.max(0, this.spd - 40 * dt);
      if (this.spd > 0.5) this.move(Math.cos(this.ang) * this.spd * dt, Math.sin(this.ang) * this.spd * dt);
      this.mv = this.spd / 60; this.phase += dt * this.spd * 0.15;
      this.trail();
      return;
    }
    if (this.parkT > 0) {
      this.spd = 0; this.mv = 0; this.parkT -= dt;
      if (this.parkT <= 0 && !this.city) { this.route = this.leaveSlot(); this.slot = null; this.ri = 0; this.leg = 'out'; }
      return;
    }
    let pt, prev;
    if (this.route) {
      pt = this.route[this.ri]; prev = this.route[this.ri - 1];
      if (!pt) {
        this.route = null;
        if (this.city) { G.cityNext(this); return; }   // şehir trafiği: sokak ağında yeni rota
        if (this.leg === 'in') { this.parkT = rnd(35, 60); if (this.stage) Bubbles.add(this, sayPick([Tr('Posta geldi!'), Tr('Yolcular, inin!')]), 2.5); G.wagonArrive(this); }
        else { this.dir = -this.dir; this.slot = null; }   // yola geri dön
        return;
      }
    } else if (this.city) { G.cityNext(this); return; }
    else { pt = this.path[this.pi + this.dir]; prev = this.path[this.pi]; }
    if (!pt) { if (this.kidnap) { this.dir = -this.dir; return; } if (!this.enterTown()) this.remove = true; return; }
    // geri çekiliyor (js/traffic.js): dümdüz arkaya, sonra yoluna yeniden bakar
    if (this.reway && !(this.backD > 0)) this.wayCheck(true);
    this.honkT -= dt; this.panicT = (this.panicT || 0) - dt; this.ignoreT = (this.ignoreT || 0) - dt; this.ghostT = (this.ghostT || 0) - dt;
    if (this.backD > 0) { this.scanAhead(); Traffic.backStep(this, dt); return; }
    // sağdan gidiş: hedef nokta yolun sağ şeridine kaydırılır. Önünde duran ya da karşıdan gelen varsa boş şeride süzülür
    const sa = prev ? Math.atan2(pt[1] - prev[1], pt[0] - prev[0]) : Math.atan2(pt[1] - this.y, pt[0] - this.x);
    const lane = this.city ? 0 : G.roadLane(this, this.route ? 3 : WAGON_HW + 1, pt[0], pt[1], sa, dt);   // şehir rotası noktaları zaten sağ şeritte; genişlemiş yolda şeritler açılır
    const slotIn = this.route && this.leg === 'in' && this.ri >= this.route.length - 1;   // park yerine son yaklaşma: şeridinde kalır
    const off = Traffic.laneTick(this, lane, this.motor ? CAR_DIM.w / 2 : WAGON_HW, this.motor ? 90 : 116, dt, 8 + this.spd * 0.4) && !slotIn;
    let tx = pt[0] - Math.sin(sa) * lane, ty = pt[1] + Math.cos(sa) * lane;
    if (off && Traffic.pathAt(this, this._ah && this._ah.o && this._ah.d < 24 ? 26 : 36)) { tx = TPT.x - Math.sin(TPT.a) * this.lnNow; ty = TPT.y + Math.cos(TPT.a) * this.lnNow; }
    const a = Math.atan2(ty - this.y, tx - this.x), da = Math.abs(angDiff(this.ang, a));
    const P = G.player;
    // önünde kim var: araba ise hızına uy ya da yol ver, insan ise dur ve seslen
    const A = this.scanAhead(), ob = A.o === P.riding && P.riding ? P : A.o;
    const turnK = da > 1.2 ? 0.15 : da > 0.5 ? 0.5 : 1;
    // motorlu taşıt kasabada ve şehirde ağır gider
    const vmax = this.motor && (this.route || this.city) ? Math.min(this.max, 46) : this.max;
    let target = vmax * (this.panicT > 0 ? 1.7 : 1) * turnK, block = false;
    if (off) target = Math.min(target, vmax * 0.8);
    if (A.o) {
      const o = A.o;
      if (o.kind === 'wagon' && o !== P.riding) {
        if (Math.cos(angDiff(this.ang, o.ang)) > 0.2) target = Math.min(target, Math.max(0, (o.spd || 0) * 0.95 + (A.d - 10) * 1.4));
        else target = Math.min(target, Math.max(0, (A.d - 6) * 1.6));
        if (A.d < 4) target = 0;
      } else {
        target = Math.min(target, Math.max(0, (A.d - 6) * 2.2));
        if (A.d < 16) { block = true; this.clearWay(o); }
      }
    }
    if (!this.lnNone && A.o && (A.d > 1.5 || (A.d < 0 && A.o === this.skirt && !(A.o.len || A.o.mounted))) && Traffic.inWay(this, A.o, sa) === 1) target = Math.max(target, 14);   // yanı boş: dönerken yavaşça süzülür (değmeye Traffic.touch izin vermez; yanı başındaki yaya kenara itilir)
    if (this.lnNone && !A.o) target = Math.min(target, 16);   // ilerisi kapalı: ağırdan alır
    // demiryolu geçidi: tren yaklaşıyorsa (ya da rayda tren duruyorsa) geçitten önce dur; raydaysan hızla karşıya geç
    const rail = G.railWagon(this);
    if (rail === 'stop') {
      target = 0; this.railWaitT = (this.railWaitT || 0) + dt;
      if (this.railWaitT > 1 && !(this.railSayT > G.t) && chance(0.4)) { this.railSayT = G.t + 15; Bubbles.add(this, sayPick([Tr('Tren geçsin, bekleyelim.'), Tr('Hooop! Tren var.'), Tr('Önce tren geçsin.')]), 2); }
    } else if (rail === 'cross' && !(ob && A.d < 6)) { target = Math.max(target, this.max * 1.2); this.railWaitT = 0; }
    else this.railWaitT = 0;
    // son güvence: bu adım bir arabanın, atın ya da atlının içine giriyorsa atma (dönüş de sayılır)
    Traffic.save(this);
    const ov0 = Traffic.touch(this), wl0 = Traffic.wall(this);
    this.ang = turnTo(this.ang, a, dt * 2.6 * clamp((this.spd + 2) / 14, 0.12, 1));   // dururken olduğu yerde dönmez: yürüdükçe döner
    this.spd += clamp(target - this.spd, -90 * dt, (this.motor ? 48 : 30) * dt);
    const ox = this.x, oy = this.y;
    const step = this.spd * dt * (G.world.isWaterPx(ox, oy) ? this.slow() : 1);
    const nx = ox + Math.cos(this.ang) * step, ny = oy + Math.sin(this.ang) * step;
    const deep = Swimming.tooDeep(this, nx, ny);
    this.x = nx; this.y = ny;
    this.trail();
    const ov1 = Traffic.touch(this);
    let hit = null;
    if (deep || (ov1 > 0.6 && ov1 > ov0 + 0.002 && !(this.ghostT > 0))) { hit = this._ovO; Traffic.restore(this); this.spd = 0; }
    if (!hit && !deep && !(this.wallPass > G.t) && Traffic.wall(this) > wl0 && !Traffic.wallSlide(this, wl0, dt)) { Traffic.restore(this); Traffic.wallStop(this, dt); }   // binanın içinden sürüklenmez
    if (deep) { if ((this.deepT = (this.deepT || 0) + dt) > 3) { this.deepT = 0; Traffic.turnAway(this); } } else this.deepT = 0;   // önü derin su
    // yolu kapalı: bekler, geri çekilir, dolanır ya da geri döner; zorlamaz
    if (rail !== 'stop') Traffic.jamThink(this, A.o && A.d < 14 ? A.o : hit, A.o ? A.d : 0, dt); else this.hold = 0;
    if (this.remove) return;
    if (block && P === ob && this.honkT <= 0) { this.honkT = 5; if (this.motor) this.honk(); Bubbles.add(this, sayPick(this.motor ? [Tr('Dıt dıt! Çekil yoldan!'), Tr('Hey! Çekil önümden!'), Tr('Açılın!')] : [Tr('Yoldan çekil!'), Tr('Hey! Çekil önümden!'), Tr('Açılın!')]), 2); }
    this.phase += dt * this.spd * 0.15; this.mv = this.spd / 60;
    // hedef noktaya varınca ya da onu geçince (arkada kalınca) bir sonrakine geç
    const d2 = dist2(this.x, this.y, pt[0], pt[1]);
    const back_ = (pt[0] - this.x) * Math.cos(this.ang) + (pt[1] - this.y) * Math.sin(this.ang) < 0, behind = off && prev ? Traffic.passed(this, prev, pt) || (back_ && d2 < 34 * 34) : back_;
    // hedefe 4 sn boyunca hiç yaklaşamıyorsa (etrafında dönüyorsa) o noktayı atla
    if (!(d2 < (this.bestD2 === undefined ? Infinity : this.bestD2) - 9)) this.wpT = (this.wpT || 0) + dt; else { this.bestD2 = d2; this.wpT = 0; }
    if (block || target < 1) this.wpT = 0;
    if (d2 < 16 * 16 || (behind && d2 < (40 + (off ? this.lnLat : 0)) ** 2) || this.wpT > 4) {
      this.wpT = 0; this.bestD2 = undefined;
      if (this.route) { if (this.city && pt[3] === 's') this.parkT = rnd(4, 9); this.ri++; if (!this.city) this.wayCheck(); }   // kaldırım kenarı durağı: yolcu iner, biner
      else this.pi += this.dir;
    }
    if (!Phys.on && this.stage && this.spd > 30 && Math.random() < 0.2) { const t = G.world.tileAtPx(this.x, this.y); if (t === T.DESERT || t === T.DRY || t === T.ROAD || t === T.SAND || t === T.GRAVEL) G.parts.add('dust', this.bx - Math.cos(this.bang) * WAGON_HL, this.by - Math.sin(this.bang) * WAGON_HL, rnd(-8, 8), rnd(-8, 8), 0.8, 3); }
  }
  draw(ctx) {
    if (this.motor) {
      ctx.save(); ctx.translate(this.bx, this.by); ctx.rotate(this.bang); ctx.scale(CAR_K, CAR_K);   // çizim 26×12 px ölçüsünde
      Spr.motor(ctx, this);
      ctx.restore();
      // sürücü tentenin altındadır; oyuncu nişan alırken yandan uzanır
      const st = this.seat, P = G.player;
      if (this.rider === P && !P.mountAnim && (P.aiming || P.rsAim)) { Spr.human(ctx, st.x, st.y, P.ang, P.lookNow(), { riding: true, aim: P.aiming, wk: P.aimKind(), draw: P.draw_ }); if (P.aiming) Juice.throwOver(ctx, st.x, st.y, P.ang, P.aimKind(), P.swing, P.lookNow().skin); }
      return;
    }
    const c = Math.cos(this.ang), s = Math.sin(this.ang);
    // çeki oku: gövdenin önünden atların arasına
    const fx = this.bx + Math.cos(this.bang) * 9 * WAGON_K, fy = this.by + Math.sin(this.bang) * 9 * WAGON_K;
    ctx.strokeStyle = '#3a2616'; ctx.lineWidth = 1.2 * WAGON_K; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(this.x + c * 4, this.y + s * 4); ctx.stroke();
    // gövde çizimi 19×11 px ölçüsünde: WAGON_K katına büyütülür
    ctx.save(); ctx.translate(this.bx, this.by); ctx.rotate(this.bang); ctx.scale(WAGON_K, WAGON_K);
    const wheels = Swimming.wheels(this);
    if (!wheels.some(q => q.depth)) Spr.shadow(ctx, 1, 2, 14, 7, 0.28);
    const steer = clamp(angDiff(this.bang, this.ang), -0.6, 0.6);
    ctx.fillStyle = '#1e140c';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(i < 2 ? -7 : 6, i % 2 ? 6 : -6);
      if (i >= 2) ctx.rotate(steer);
      ctx.globalAlpha *= 1 - wheels[i].depth / 10;
      ctx.fillRect(-2.5, -1, 5, 2); ctx.restore();
    }
    if (this.cab) {
      // fayton: koyu gövde, arkada katlanır körük, önde sürücü yeri ve fenerler
      ctx.fillStyle = this.body; ctx.fillRect(-9, -5, 16, 10);
      ctx.fillStyle = shadeHex(this.body, 0.25); ctx.fillRect(-9, -5, 16, 1.4);
      ctx.fillStyle = '#16120e'; ctx.beginPath(); ctx.ellipse(-4.5, 0, 5, 5.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2c241e'; ctx.fillRect(-9, -4.2, 4.5, 8.4);
      ctx.fillStyle = shadeHex(this.body, -0.2); ctx.fillRect(1, -4, 5, 8);
      ctx.fillStyle = '#c8a040'; ctx.fillRect(6.2, -5.2, 1.2, 1.4); ctx.fillRect(6.2, 3.8, 1.2, 1.4);
    } else if (this.stage) {
      ctx.fillStyle = this.body; ctx.fillRect(-10, -5.5, 19, 11);
      ctx.fillStyle = shadeHex(this.body, 0.2); ctx.fillRect(-10, -5.5, 19, 2);
      ctx.fillStyle = '#c8a040'; ctx.fillRect(-9, -5.5, 1, 11); ctx.fillRect(7, -5.5, 1, 11);
      if (this.cargo) { ctx.fillStyle = '#5a3a20'; ctx.fillRect(-4, -3, 9, 6); ctx.fillStyle = '#8a6a44'; ctx.fillRect(-3, -2, 3, 4); ctx.fillStyle = '#6a2a1a'; ctx.fillRect(1, -2.4, 3, 4.8); }   // tavandaki bagaj
      // arka bagaj: üst üste yığılan yükler
      ctx.fillStyle = shadeHex(this.body, -0.3); ctx.fillRect(-14, -4.8, 6.5, 9.6);
      this.crates.forEach((g, k) => Spr.goods(ctx, -11 + (k >> 1) * 0.8, k & 1 ? 2.3 : -2.3, g, 0.55));
      this.load.forEach((e, j) => Spr.carried(ctx, e, -11 + ((this.crates.length + j) >> 1) * 0.8, 0, 0, 0.5));
    } else if (this.mine || this.hauler || this.open || this.loaded) {
      ctx.fillStyle = this.body; ctx.fillRect(-10, -5, 18, 10);
      ctx.fillStyle = shadeHex(this.body, -0.25); ctx.fillRect(-9, -4, 16, 8);
      ctx.fillStyle = shadeHex(this.body, 0.2); ctx.fillRect(-10, -5, 18, 1.2); ctx.fillRect(-10, 3.8, 18, 1.2);
      this.crates.forEach((g, k) => { const cx = -7.5 + (k >> 1) * 3.8, cy = (k & 1) ? 1.8 : -1.8; Spr.goods(ctx, cx, cy, g, 0.55); });
      // kasaya konan öbür yükler (post, leş, ceset): sandıklardan sonraki yerlerde
      if (this.load) this.load.forEach((e, j) => { const k = this.crates.length + j, cx = -7.5 + (k >> 1) * 3.8, cy = (k & 1) ? 1.8 : -1.8; Spr.carried(ctx, e, cx, cy, 0, 0.5); });
    } else {
      ctx.fillStyle = this.body; ctx.fillRect(-10, -5, 18, 10);
      ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.ellipse(-3, 0, 7.5, 5.6, 0, 0, TAU); ctx.fill();   // branda
      ctx.fillStyle = '#c8bca4'; for (let k = -8; k <= 2; k += 3.5) ctx.fillRect(k, -5.4, 0.8, 10.8);
      if (!this.cargo) { ctx.fillStyle = 'rgba(40,26,14,0.55)'; ctx.fillRect(-9.5, -1.2, 3, 2.4); }   // açılmış branda
    }
    ctx.restore();
    // atlar önde, yan yana
    if (this.hc) for (const k of [-1, 1]) Spr.horse(ctx, this.x - s * k * WAGON_TEAM, this.y + c * k * WAGON_TEAM, this.ang, G.teamLook(this, k < 0 ? 0 : 1), { phase: this.phase + (k > 0 ? 1.5 : 0), mv: this.mv });
    // sürücü önde oturur (oyuncu sürüyorsa oyuncu)
    const st = this.seat, P = G.player;
    if (this.rider === P && !P.mountAnim) { Spr.human(ctx, st.x, st.y, P.aiming || P.rsAim ? P.ang : this.bang, P.lookNow(), { riding: true, aim: P.aiming, wk: P.aimKind(), draw: P.draw_ }); if (P.aiming) Juice.throwOver(ctx, st.x, st.y, P.ang, P.aimKind(), P.swing, P.lookNow().skin); }
    else if (this.driver) Spr.human(ctx, st.x, st.y, this.bang, this.driver.look, { riding: true });
  }
}

/* planın kimliği: değişince sakin yeni hedefine yürür */
const planKeyOf = (p) => p.act + ':' + (p.b ? p.b.id : p.k || '');

const TownLifeSystems = {
  /* ---------------- sakinler ---------------- */
  // Kasaba basamağının nüfusu ayrı kalır. Kayıtta göç edenlerin yalnızca
  // kimliği, adresi ve kararları var. Varlıklar yakında yeniden kurulur.
  census(start = this.day) {
    if (!this.settlement) this.settlement = { people: [], news: [], offices: {}, start, last: -1, total: this.population() };
    return this.settlement;
  },
  population(t) {
    // yerine yenisi gelecek ölüler de sayılır; eceliyle ölen sayılmaz
    const places = t ? [t] : this.world.towns; let n = 0;
    for (const a of places) for (const r of this.residents(a)) if (!r.dead || !r.nat) n++;
    return n;
  },
  personalSeed(id) {
    let n = this.seed | 0;
    for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
    return n;
  },
  identity(id) {
    const R = new RNG(this.personalSeed(id)), sex = R.chance(.52) ? 'f' : 'm';
    const name = R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last);
    const look = randomLook(sex,R);
    look.coatLen = R.chance(.24) ? .65 : 0;
    return { id, name, sex, look, jit: R.range(-.45,.45), soc: R.next() };
  },
  sheriffId(t) {
    return t.id + ':office:' + (this.settlement?.offices[t.id] ?? 'first');
  },
  serviceYears(t) {
    return 8 + Math.floor(hash2(this.personalSeed(this.sheriffId(t)), 14, 9)*5);
  },
  jobs(t) {
    return t.buildings.filter(b => !b.shut && b.enter && b.staff && !b.def.lock &&
      ['general','hotel','saloon','tailor','bakery','laundry','warehouse','cantina','mill','stable'].includes(b.type));
  },
  immigrant(p, t) {
    const r = this.identity(p.id), R = new RNG(this.personalSeed(p.id) ^ 896);
    const homes = t.buildings.filter(b => b.type === 'house' && !b.shut && b.home === undefined);
    r.home = R.pick(homes) || t.buildings.find(b => b.enter && !b.shut) || t.buildings[0];
    r.t = t; r.record = p; r.ei = 0; r.until = 0; r.ent = null;
    r.inside = p.day === this.day ? 'away' : null;
    if (p.retired) {
      r.occ = 'elder'; r.look.hair = '#b3aba0'; r.inside = r.home;
    } else {
      const vacancy = R.pick(this.jobs(t));
      if (vacancy && R.chance(.48)) { r.occ = 'employee'; r.work = vacancy; }
      else r.occ = R.pick(['laborer','farmhand','drifter','sweeper']);
    }
    const m = /^arrival:(\d+):/.exec(p.id); this.kinSingle(r, m ? +m[1] : p.day); this.kinJobSet(r); this.kinStage(r);   // yaşı (js/families.js)
    return r;
  },
  settleDay(d) {
    const S = this.census(d-1);
    if (S.last >= d) return;
    S.last = d;
    const towns = this.world.towns, active = towns.filter(t => !t.ghost);
    const R = new RNG(this.personalSeed('settle:' + d));
    const news = text => { S.news.push({ d, text }); if (S.news.length > 18) S.news.shift(); };
    const join = (p,t) => {
      S.people.push(p);
      if (t._res) t._res.push(this.immigrant(p,t));
    };
    // Dönem bittiğinde eski şerif aynı kimlikle kasabada kalır.
    for (const t of active) {
      const since = S.offices[t.id] ?? S.start;
      if (this.yearsBetween(since,d) < this.serviceYears(t)) continue;
      const b = t.buildings.find(b => b.type === 'sheriff' && !b.shut);
      if (!b) continue;
      const id = this.sheriffId(t);
      S.offices[t.id] = d;
      const s = b.staffNpc;
      if (s && !s.remove) { s.remove = true; b.staffNpc = null; }
      if (s?.dead || this.resMem[id]?.dead !== undefined) continue;
      join({ id, day:d, town:t.id, retired:Math.floor(this.yearsBetween(since,d)) }, t);
      news(Tr`${t.n} şerifi ${this.identity(id).name} emekli oldu. Görevi ${this.identity(this.sheriffId(t)).name} aldı.`);
    }
    if (!active.length) return;
    // İş ve tren bağlantısı yeni gelenler için çekici. Bir yere yığıldıkça ağırlığı azalır.
    const counts = new Map(active.map(t => [t, this.population(t)])), room = new Map(active.map(t => [t, t.fd ? 0 : this.popRoom(t)]));
    const destination = (except, reason) => {
      const options = active.filter(t => t.id !== except);
      const weights = options.map(t => {
        const trade = reason === 'work' ? this.jobs(t).length : 0;
        const train = t.station ? (reason === 'travel' ? 4 : 1) : 0;
        return (1 + (t.tier || 1) + train + trade) / Math.max(1, counts.get(t)) * (room.get(t) > 0 ? 1 : 0.1);
      });
      let a = R.next()*weights.reduce((v,w) => v+w,0);
      return options.find((t,i) => (a -= weights[i]) <= 0);
    };
    // Taşınma bir gün önce kararlaştırılır. Görünür ya da taşınan kişi
    // yerinden silinmez. Kapıya ulaşıp şehirden çıkması beklenir.
    let planned = false;
    for (const p of S.people) {
      if (p.retired || this.resMem[p.id]?.dead !== undefined || this.kinRooted(p.id)) continue;
      const src = towns.find(t => t.id === p.town);
      if (!src) continue;
      if (p.to) {
        const to = active.find(t => t.id === p.to);
        if (!to) { delete p.to; continue; }
        const r = src._res?.find(v => v.id === p.id);
        if (r?.ent || this.ents.some(e => !e.remove && e.res?.id === p.id) || this.stowedAll().some(e => e?.res?.id === p.id)) continue;
        if (r) src._res.splice(src._res.indexOf(r),1);
        p.from = src.id; p.town = to.id; p.day = d; delete p.to;
        if (to._res) to._res.push(this.immigrant(p,to));
        news(Tr`${this.identity(p.id).name}, ${src.n} kasabasından ${to.n} kasabasına taşındı.`);
      } else if (!planned) {
        const mem = this.resMem[p.id], id = this.personalSeed(p.id);
        const unsettled = src.ghost || mem?.robbed === d-1 || mem?.hurt === d-1;
        const restless = hash2(id,1,62);
        const work = this.devOf(src)?.g < -.01 && hash2(id,7,61) > .5;
        const odds = .0006 + .012*restless**3 + (work ? .016 : 0);
        if (!unsettled && (d-p.day <= this.dpy || hash2(id,d,193) >= odds)) continue;
        const reason = unsettled ? 'quiet' : work ? 'work' : 'travel';
        const to = destination(src.id, reason);
        if (to) { p.to = to.id; p.reason = reason; planned = true; }
      }
    }
    // Yer oldukça yeni gelen olur; kasabalar doluyken ara sıra biri gelir, yeri dolan kasabadan biri gider (js/growth.js).
    let free = 0; for (const v of room.values()) free += Math.max(0, v);
    const incoming = free > 0 ? clamp(Math.ceil(free / 12), 1, 4) : R.chance(0.2) ? 1 : 0;
    for (let i = 0; i < incoming; i++) {
      const t = destination(), id = 'arrival:' + d + ':' + i;
      join({ id, day:d, town:t.id },t);
      counts.set(t,counts.get(t)+1); room.set(t,room.get(t)-1);
      if (!i) news(Tr`${this.identity(id).name}, ${t.n} kasabasına yerleşti.`);
    }
    S.total = this.population();
  },
  residents(t) {
    if (t._res) return t._res;
    const W = this.world;
    const R0 = new RNG((this.seed ^ (hash2(t.cx | 0, t.cy | 0, 77) * 1e9)) >>> 0);
    // kasabanın kurulduğu günkü sakinler hep aynı üretilir; gelişimle gelen binalar (b.dkey) ve ek nüfus ayrı tohumla
    // sonradan eklenir (eski sakinlerin adı, yüzü ve evi değişmez)
    const orig = t.buildings.filter(b => b.dkey === undefined);
    const houses = orig.filter(b => b.type === 'house');
    const hotel = t.buildings.find(b => b.type === 'hotel');
    const has = (ty) => t.buildings.find(b => b.type === ty);
    const list = [], heat = this.world.climateAt(t.cx, t.cy);
    let R = R0;
    const mk = (occ, extra = {}, id) => {
      const o = OCCS[occ];
      const sex = o.kid ? (R.chance(0.5) ? 'm' : 'f') : occ === 'homemaker' ? 'f' : ['miner', 'laborer', 'lumberman', 'dockhand'].includes(occ) ? 'm' : R.chance(0.6) ? 'm' : 'f';
      const look = randomLook(sex, R);
      if (occ === 'elder') { look.hair = '#c8c4bc'; look.beardLen = 0.9; }
      if (o.kid) { look.hat = R.pick(['none', 'none', 'flat']); look.beard = 0; }
      if (occ === 'miner') { look.coat = '#4a4038'; look.hat = 'flat'; }
      const home = houses.length ? houses[list.length % houses.length] : hotel || t.buildings[0]; dressOcc(look, occ, extra.work && extra.work.type, heat);
      const r = { id: id || t.id + ':' + list.length, t, occ, sex, look, name: R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last), home, jit: R.range(-0.6, 0.6), soc: R.next(), ent: null, inside: null, until: 0, errands: null, ei: 0 };
      Object.assign(r, extra);
      list.push(r);
      return r;
    };
    for (const b of orig) if (b.enter && b.staff && b.type !== 'sheriff') mk('keeper', { work: b });
    const N = TOWN_POP[t.sz] || 30;
    const bag = ['laborer', 'laborer', 'homemaker', 'homemaker', 'homemaker', 'kid', 'kid', 'kid', 'drifter', 'elder', 'elder', 'farmhand', 'farmhand'];
    if (has('mine') || t.id === 'silverridge') bag.push('miner', 'miner', 'miner');
    if (has('docks')) bag.push('dockhand', 'dockhand');
    if (has('lumber')) bag.push('lumberman', 'lumberman');
    if (!t.fd) { mk('sweeper'); mk('newsboy'); while (list.length < N) mk(R.pick(bag)); }
    if (!this.kin) this.kin = this.kinNew(!!this.day);
    this.kinBase(list);
    if (this.devResidents) this.devResidents(t, list, mk, bag, (s) => { R = s; });
    this.fabFolk(t, list, mk, (s) => { R = s; });   // fabrikayla gelen haneler (js/factory.js)
    this.kinExtra(t, list, t.buildings.filter(b => b.type === 'house' && !b.shut && b.home === undefined && !this.fabHome(b)));
    R = R0;   // ölenlerin yerine gelenler eskisi gibi kasabanın tohumundan
    // ölenlerin yerine birkaç gün sonra yenileri gelir (aynı iş ve ev)
    const mem = this.resMem || {};
    for (let i = 0, n = list.length; i < n; i++) {
      let r = list[i];
      while (!t.fd && mem[r.id] && mem[r.id].dead !== undefined && !mem[r.id].nat && this.day - mem[r.id].dead >= 3) {
        const o = this.kin.p[r.id], id = r.id + 'n', Q = this.kin.od && this.kin.od.includes(r.id) ? R : new RNG(this.personalSeed(id));   // od: eski kayıttaki yeni gelenler aynı kişi kalır
        const nr = { ...r, id, sd: undefined, look: randomLook(r.sex === 'f' ? 'f' : 'm', Q), name: Q.pick(NAMES[r.sex]) + ' ' + Q.pick(NAMES.last), ent: null };
        if (o && o.o) { nr.occ = o.o; nr.work = o.w !== undefined ? this.bByKey(o.w) : undefined; if (!nr.work && (nr.occ === 'keeper' || nr.occ === 'employee')) nr.occ = 'laborer'; }
        dressOcc(nr.look, nr.occ, nr.work && nr.work.type, heat); this.kinSingle(nr, mem[r.id].dead + 3);
        list[i] = nr; r = nr;
      }
    }
    // eceliyle ölenin yerine kimse gelmez: birkaç gün sonra adı yalnızca mezar taşında kalır
    for (let i = list.length - 1; i >= 0; i--) { const m = mem[list[i].id]; if (m && (m.gone !== undefined || (m.nat && this.day - m.dead >= 3))) list.splice(i, 1); }   // gone: göç etti (js/growth.js)
    // Yeni iş rolleri eski sakinlerin kimlik ve yüz sırasını değiştirmez.
    const jobs = this.jobs(t);
    for (const r of list) if (jobs.length && r.occ === 'laborer' && hash2(this.personalSeed(r.id),8,22) < .36) {
      r.occ = 'employee'; r.work = jobs[Math.floor(hash2(this.personalSeed(r.id),9,22)*jobs.length)];
    }
    this.fabHire(t, list);
    for (const p of this.settlement?.people || []) {
      if (p.town === t.id && mem[p.id]?.dead === undefined) list.push(this.immigrant(p,t));
    }
    this.kinApply(t, list);
    for (const r of list) { const m = mem[r.id]; r.dead = !!(m && m.dead !== undefined); r.nat = !!(m && m.nat); }
    // kasaba yeniden yüklenirken dünyada kalan (omuzda, eyerde, bağlı) sakinler kendi kaydına yeniden bağlanır
    for (const e of [...this.stowedAll(), ...this.ents]) {
      if (!e || !e.res || e.res.t !== t || e.remove) continue;
      const nr = list.find(r => r.id === e.res.id);
      if (nr) { e.res = nr; nr.ent = e; }
    }
    t._res = list;
    return list;
  },
  mem(r) { this.resMem = this.resMem || {}; return this.resMem[r.id] || (this.resMem[r.id] = { op: 0 }); },
  opOf(r) { const m = this.resMem && this.resMem[r.id], g = this.rumOp(r), v = (m && m.op) || 0; return g ? clamp(v + g, -100, 100) : v; },   // kayıt oluşturmadan okur
  occName(r) { const R = r.t && this.may && this.may.t[r.t.id]; if (R && R.m && R.m.id === r.id) return Tr('Belediye Başkanı'); return r.record?.retired ? Tr('Emekli şerif') : r.occ === 'employee' ? Tr`${r.work.name} çalışanı` : r.occ === 'keeper' ? KEEPER_N[r.work.type] || OCCS.keeper.n : r.fr ? this.fabRoleN(r) : OCCS[r.occ].n; },
  keeperOf(b) {
    const t = this.world.towns.find(x => x.id === b.town);
    if (!t) return null;
    return this.residents(t).find(r => r.occ === 'keeper' && r.work === b && !r.dead) || null;
  },
  /* Oyuncunun eylemleri sakinin hafızasına işlenir */
  resOpinion(e, d, why) {
    const r = e && e.res;
    if (!r) return;
    const m = this.mem(r);
    m.op = clamp((m.op || 0) + d, -100, m.slain ? -40 : 100);   // ailesinden birini öldürdüysen barışmaz
    if (why) m[why] = this.day;
  },

  /* ---------------- günlük program ---------------- */
  // Kişiliği sabit, koşulları günlük. Menü açmak, kasabadan çıkmak veya
  // kaydı yeniden yüklemek aynı sabah için başka bir karar üretmez.
  personalDay(r) {
    const d = this.day;
    if (r.today?.day === d) return r.today;
    const id = this.personalSeed(r.id), roll = k => hash2(id,d,k);
    const duty = hash2(id,7,61), sociable = r.soc ?? .5;
    const m = this.resMem?.[r.id] || {};
    const scared = Math.max(m.robbed ?? -10,m.hurt ?? -10,m.threat ?? -10) === d-1;
    const tired = m.lateNight === d-1 || (d > 0 && hash2(id,d-1,21) < .1 + .32*sociable);
    const late = roll(12) < .045 + (1-duty)*.29 + (tired ? .19 : 0);
    const delay = late ? .4 + roll(13)*1.55 : roll(13)*.27 - .19*duty;
    const early = scared || roll(14) < .035 + .16*(1-duty) + (tired ? .11 : 0);
    const short = early ? 1.2 + roll(15)*2.7 : 0;
    const relax = roll(16) < .025 + .29*(1-duty)**2;
    const hurry = late && (duty > .38 || roll(17) < .36);
    return r.today = { day:d, duty, late, tired, scared, delay, short, relax, hurry,
      start: Math.max(6, 6 + delay), end: 22-short, talk: roll(21) < .1+.32*sociable,
      breakAt: 10+roll(20)*5, shift: (roll(22)-.5)*.55 };
  },
  dayLine(r) {
    const a = this.personalDay(r), h = this.hour;
    const own = this.kinLine(r);   // yası, düğünü, bebeği (js/families.js)
    if (own) return own;
    const heard = this.rumLine(r);   // duyduğu haber (js/gossip.js)
    if (heard) return heard;
    if (r.record?.to) {
      const t = this.world.towns.find(t => t.id === r.record.to);
      if (t && r.record.reason === 'quiet') return Tr`Burada rahat uyuyamıyorum. ${t.n} tarafına gideceğim.`;
      if (t && r.record.reason === 'work') return Tr`Burada iş azaldı. ${t.n} tarafında şansımı deneyeceğim.`;
      if (t) return Tr`Yarın ${t.n} tarafında olacağım. Burada biraz fazla kaldım.`;
    }
    if (r.record?.retired) return Tr`${r.record.retired} yıl bu kasabanın şerifiydim. Artık sabahları acelem yok.`;
    if (r.record?.from && this.day-r.record.day < 3) {
      const t = this.world.towns.find(t => t.id === r.record.from);
      if (t) return Tr`${t.n} tarafından yeni geldim. Daha sokakları öğreniyorum.`;
    }
    if (a.scared) return Tr('Dünden beri içim rahat değil. Bugün fazla oyalanmak istemiyorum.');
    if (r.ent?.plan?.act === 'sit' && a.relax && r.occ !== 'elder') return Tr('İş biraz beklesin. Şurada soluklanacağım.');
    if (a.hurry && h < 11 && ['employee','laborer','keeper','farmhand','miner','dockhand','lumberman'].includes(r.occ)) return Tr('Saati görmedim, geç kaldım. Akşam konuşsak?');
    if (r.occ === 'factory') return h < 12 ? (a.late ? Tr('Düdük çoktan çaldı. Ustabaşı beni kapıda bekliyordur.') : Tr('Düdük çalmadan kapıda olmam lazım. Akşam konuşuruz.')) : a.tired ? Tr('Kulağım hâlâ çınlıyor. Eve gidip susacağım.') : Tr('Bütün gün çekiç dinledim. Şimdi biraz insan sesi iyi gelir.');
    if (r.occ === 'employee' && h >= 18) return Tr`${r.work.name} bugün beni epey yordu. Paydos ettim.`;
    if (r.occ === 'employee') return Tr`${r.work.name} için çalışıyorum. Bugün de dükkânı ben toparlayacağım.`;
    if (r.occ === 'keeper' && h < a.end && a.short && !ALWAYS_OPEN.has(r.work.type) && !this.bizOf(r.work)) return Tr('Bugün kepengi erken indireceğim. Alacağın varsa şimdi al.');
    if (a.duty > .8 && r.occ === 'laborer') return Tr('Bugün son sandığı indirmeden eve dönmem.');
    return null;
  },
  // Bir öykünün ilk ipucunu yerel halktan alabilirsin. Bir sonraki
  // sayfayı öğrenmek için yine yol notunu okuman gerekir.
  askTrail(e) {
    const r = e.res, t = r.t;
    if (this.player.masked || this.opOf(r) < -15) return e.say(Tr('Bu konuyu başkasına sor.'));
    const pages = this.world.pois.filter(p => p.type === 'trail');
    const known = new Set(pages.filter(p => this.discovered.has(p.id) || this.rumored.has(p.id)).map(p => p.group));
    const near = pages.sort((a,b) => dist2(t.cx,t.cy,a.x,a.y) - dist2(t.cx,t.cy,b.x,b.y))[0];
    if (!near || known.has(near.group)) return e.say(Tr('Bildiğim yerleri çoktan duymuşsun.'));
    this.rumored.add(near.id);
    e.say(Tr`${near.n} diye bir yer var. Yolunu haritanda göstereyim. Oradaki yazıyı bir oku.`, 5);
  },
  askPlans(e) {
    const r = e.res, a = this.personalDay(r), act = e.plan?.act;
    if (this.opOf(r) < -25 || this.player.masked) return e.say(Tr('Nereye gittiğim seni ilgilendirmez.'), 3);
    const reason = this.dayLine(r);
    if (reason) return e.say(reason, 4);
    const lines = {
      home: Tr('Eve dönüyorum. Bugünlük bu kadar.'), away: Tr('Kasaba dışında işim var.'),
      sweep: Tr('Sokağı bir bitireyim de kahvemi içeyim.'), news: Tr('Öğlene kadar şu gazeteleri dağıtmam gerek.'),
      play: Tr('Arkadaşlarla buluşacağız.'), school: Tr('Derse yetişmem lazım.'), church: Tr('Kiliseye uğrayacağım.'),
      haul: Tr('Bir yük daha bekliyorum. Sonra biraz otururum.'), errand: Tr('Eve birkaç eksik alıp döneceğim.'),
      cer: e.plan?.fun ? Tr('Cenaze var. Biraz sessiz olalım.') : Tr('Düğün var! Bugün iş yok.'),
      lamps: Tr('Karanlık çökmeden sokakları aydınlatayım.'), shelter: Tr('Hava düzelene kadar içeride bekleyeceğim.'),
      saloon: Tr('Saloon’da bir arkadaşım bekliyor.'), sit: Tr('Biraz oturup gelen geçeni seyredeceğim.'),
    };
    const place = e.plan?.b || r.work;
    if (act === 'in' && place) return e.say(Tr`${place.name} tarafında işim var.`, 4);
    e.say(lines[act] || (a.tired ? Tr('Dün geç yattım. Bugün biraz ağırdan alacağım.') :
      a.talk ? Tr('Bu akşam birkaç dostu görmeyi umuyorum.') : Tr('Acele etmiyorum. Biraz dolaşacağım.')), 4);
  },
  schedule(r) {
    if (r.occ === 'baby') return { act: 'home', b: r.home };
    const ev = this.lifePlan(r); if (ev) return ev;   // yangın, tören, panayır, seçim
    if (this.visitDue.has(r.id) && this.hour >= 7 && this.hour < 19) return { act:'away' };
    const a = this.personalDay(r), day = this.day, t = r.t;
    const h = (this.hour + r.jit + a.shift + 24) % 24;
    const b = (ty) => t.buildings.find(x => x.type === ty && !x.shut && !(x.wip && x.def.school));
    const home = { act: 'home', b: r.home };
    const env = this.envCache || {};
    const bad = (env.rain || 0) > 0.35 || env.storm || (env.dust || 0) > 0.5 || (env.snow || 0) > 0.6;
    const roll = k => hash2(day,k,this.personalSeed(r.id));
    const leisure = (act) => {
      if (bad) { const pb = this.nearPublic(t, r.home); if (pb) return { act: 'shelter', b: pb }; return home; }
      return { act };
    };
    if (r.record?.to && this.hour >= 17) return { act:'away' };
    if (r.occ === 'factory' || (r.occ === 'keeper' && r.work.type === 'armsworks')) { if (this.fabDuty(r)) return { act: 'in', b: r.work }; if (r.occ === 'keeper') return home; }   // js/factory.js
    if (r.occ === 'keeper') {
      const oz = this.bizOf(r.work), shift = oz ? this.shopHours(r.work) : this.hour >= a.start && this.hour < a.end;   // kendi dükkânının saati (z.hrs)
      if (shift && this.shopHours(r.work) && !r.work.def.lock) return { act:'in', b:r.work };
      return home;
    }
    if (!OCCS[r.occ].kid && r.occ !== 'elder') {
      if (a.scared && h >= 16) return home;
      if (a.relax && h >= a.breakAt && h < a.breakAt+1.1) return leisure('sit');
    }
    // pazar sabahı kilise
    const church = b('church');
    if (church && day % 7 === 0 && h >= 9 && h < 11 && roll(3) < (this.moodOf(r) === 'pious' ? .95 : .42)) return { act: 'church', b: church };
    const saloon = b('saloon') || b('cantina') || b('gambling');
    const evening = h >= 18 && h < 21.5;
    switch (r.occ) {
      case 'factory':
        if (evening) return a.talk && saloon ? { act: 'saloon', b: saloon } : leisure('stroll');
        return home;
      case 'employee': {
        const start = 7.5+a.delay, end = 17.75+a.duty-a.short*.6;
        if (h >= start && h < end && this.isOpen(r.work)) {
          if (h >= 12.5 && h < 13.1 && !bad) return leisure('stroll');
          return { act:'in', b:r.work };
        }
        if (evening && a.talk && saloon) return { act:'saloon', b:saloon };
        return home;
      }
      case 'laborer':
        if (h >= 7+a.delay && h < 12 || h >= 13 && h < 17.5+a.duty-a.short*.6) return bad ? { act: 'in', b: b('general') || r.home } : { act: 'haul' };
        if (h >= 12 && h < 13 && saloon) return { act: 'saloon', b: saloon };
        if (evening) return saloon && a.talk ? { act: 'saloon', b: saloon } : leisure('stroll');
        return home;
      case 'sweeper':
        if (h >= 6 && h < 11) return leisure('sweep');
        if (h >= 19 && h < 20.5) return { act: 'lamps' };
        if (h >= 15 && h < 18) return leisure(roll(2) < 0.5 ? 'sit' : 'stroll');
        return home;
      case 'newsboy':
        if (h >= 7 && h < 11) return leisure('news');
        if (h >= 11 && h < 19) return leisure('play');
        return home;
      case 'kid':
        if (h >= 8 && h < 12 && day % 7 !== 0) { const sc = b('school') || church; if (sc) return h >= 9.9 && h < 10.4 && sc.def.school && !bad ? { act: 'play', b: sc } : { act: 'school', b: sc }; }   // okulu olan kasabada teneffüs de var
        if (h >= 12 && h < 19.5) return leisure('play');
        return home;
      case 'homemaker':
        if (h >= 8 && h < 11 || h >= 16 && h < 17.5) return bad ? home : { act: 'errand' };
        if (h >= 17.5 && h < 19) return leisure('stroll');
        return home;
      case 'drifter':
        if (h >= 10 && h < 14) return leisure('sit');
        if (h >= 14 && h < 17) return leisure('stroll');
        if ((h >= 17 || h < 1) && saloon) return { act: 'saloon', b: saloon };
        return home;
      case 'elder':
        if (h >= 9 && h < 12 || h >= 14 && h < 18) return leisure('sit');
        if (h >= 18 && h < 19.5) return leisure('stroll');
        return home;
      default: {   // kasaba dışında çalışanlar
        const wb = r.occ === 'miner' ? b('mine') : r.occ === 'dockhand' ? b('docks') : r.occ === 'lumberman' ? b('lumber') : null;
        if (h >= 6+a.delay && h < 16.8+a.duty-a.short*.6) return wb ? { act: 'in', b: wb } : { act: 'away' };
        if (h >= 17 && h < 18) return leisure('stroll');
        if (evening) return saloon && roll(4) < 0.55 ? { act: 'saloon', b: saloon } : leisure('stroll');
        return home;
      }
    }
  },
  nearPublic(t, from) {
    let best = null, bd = 1e12;
    for (const b of t.buildings) if (PUBLIC_B.includes(b.type) && !b.shut && (b.type === 'saloon' || b.type === 'cantina' || b.type === 'hotel' || b.type === 'station' || this.isOpen(b))) { const d = dist2(b.door.x, b.door.y, from.door.x, from.door.y); if (d < bd) { bd = d; best = b; } }
    return best;
  },
  indoorAct(p) { return p.b && ['home', 'in', 'saloon', 'shelter', 'church', 'school'].includes(p.act); },

  /* ---------------- saniyede bir: programı uygula, sakinleri çıkar/gizle ---------------- */
  townTick(t) {
    const P = this.player;
    const near = dist2(t.cx, t.cy, P.x, P.y) < 1400 * 1400;
    for (const r of this.residents(t)) {
      if (r.dead) continue;
      const e = r.ent;
      if (e && (e.dead || e.remove)) {
        if (e.dead) { this.mem(r).dead = this.day; r.dead = true; }
        else if (e.staffOf) r.inside = e.staffOf;          // dükkân kapandı: kapıdan çıkıp evine gider
        else if (e.seatB) r.inside = e.seatB;
        else if (!e.entered) r.inside = null;              // uzakta silindi: bir sonraki açılışta yeniden yerleşir
        r.ent = null;
        continue;
      }
      let plan = this.schedule(r);
      if (this.hour >= 21 && (e?.seatB || (plan.act === 'saloon' && r.inside === plan.b))) this.mem(r).lateNight = this.day;
      if (plan.act === 'errand') plan = this.errandPlan(r) || { act: 'home', b: r.home };
      const key = planKeyOf(plan);
      if (e) {
        if (e.nc || e.jail || e.wl || e.post) continue;   // kendi işinde, suç sahnesinde ya da hücreden çıkıyor
        if (e.staffOf) continue;   // tezgâhtaki esnaf: dükkân kapanınca townStaff çıkarır
        if (e.shopFor !== undefined) { this.lifeExtras(e, t); continue; }   // oyuncunun dükkânına çağrılan müşteri: işi bitene dek (js/bizcore.js)
        if (e.planKey !== key) {
          e.plan = plan; e.planKey = key; e.goal = null; e.nav = null; e.carry2 = null; e.goalFails = 0;
          if (e.seatB) {
            // saloondan kalkan: oyuncu içeride değilse sessizce kapıya taşınır
            e.seatB.patrons = (e.seatB.patrons || []).filter(x => x !== e);
            if (this.insideB !== e.seatB && e.state === 'sit') { e.remove = true; continue; }
            e.seatB = null; e.seat = null;
          }
          if (e.state === 'sit' && !e.hostile) e.state = 'idle';
        }
        this.lifeExtras(e, t);
        continue;
      }
      if (this.fabBusy(r)) continue;   // fabrika yolunda ya da iş başında (js/factory.js)
      // gizli (içeride ya da kasaba dışında)
      if (!near) { r.inside = this.indoorAct(plan) ? plan.b : plan.act === 'away' ? 'away' : r.inside; continue; }
      // oyuncu aynı yapının içindeyse içerideki sakin içeride görünür (tezgâhın önünde bakınır; çıkacaksa kapıya yürür)
      if (r.inside && r.inside !== 'away' && this.insideB === r.inside && this.spawnInside(r, plan, r.inside)) continue;
      if (r.until && this.clock < r.until) continue;
      if (this.indoorAct(plan) && r.inside === plan.b) {
        if (plan.act === 'saloon') this.seatPatron(r, plan.b);
        continue;
      }
      if (plan.act === 'away' && r.inside === 'away') continue;
      this.spawnResident(r, plan);
    }
  },
  /* Alışveriş: bir iki dükkâna girip çıkar */
  errandPlan(r) {
    const t = r.t, d = this.day + (this.hour >= 14 ? 0.5 : 0);
    if (r.errDay !== d) {
      r.errDay = d; r.ei = 0;
      const shops = t.buildings.filter(b => ['general', 'butcher', 'tailor', 'doctor', 'barber', 'bank', 'bakery', 'pharmacy', 'laundry', 'post', 'smith'].includes(b.type) && this.isOpen(b));
      r.errands = shops.length ? [pick(shops), pick(shops)].filter((b, i, a) => a.indexOf(b) === i) : [];
    }
    if (r.ei >= r.errands.length) return null;
    return { act: 'errand', b: r.errands[r.ei] };
  },
  spawnResident(r, plan) {
    const t = r.t, W = this.world;
    let x, y;
    if (r.inside && r.inside !== 'away') {
      // içeriden çıkar: açık yapıda kapının iç yanında belirip kapıdan yürüyerek çıkar (kilitli evin kapısında belirir)
      const ib = r.inside, inn = ib.enter && ib.type !== 'house' && ib.home === undefined && !(ib.def && ib.def.lock) && this.doorOpen(ib);
      const [dx,dy]=Facade.vector(ib.facing,rnd(-2,2),inn?-12:4);x=ib.door.x+dx;y=ib.door.y+dy;
    }
    else if (r.inside === 'away') { const g = pick(t.gates); x = g.x * TS + 8; y = g.y * TS + 8; }
    else {
      // ilk açılış: programa uygun bir yerde başlar
      const sp = pick(t.streetPts); x = sp.x + rnd(-8, 8); y = sp.y + rnd(-8, 8);
      if (this.indoorAct(plan)) { r.inside = plan.b; return; }
      if (plan.act === 'away') { r.inside = 'away'; return; }
      if (W.blocked(x, y, 4)) return;
    }
    const o = OCCS[r.occ];
    const n = new NPC(x, y, 'town', { look: r.look, name: r.name, money: rnd(0.05, 1.2) });
    n.town = t.id; n.keepTown = true; n.res = r; n.plan = plan; n.planKey = planKeyOf(plan); n.ang = Math.PI / 2;
    if (o && o.kid) { n.child = true; n.kk = r.kk; n.maxHp = n.hp = 40; }
    if (plan.act === 'errand' && r.inside === plan.b) r.ei++;   // bu dükkândaki iş bitti
    r.inside = null; r.until = 0; r.ent = n;
    this.addEnt(n); if (r.trip) this.wlBack(n);   // avdan döndü (js/npcdaily.js)
    this.lifeExtras(n, t);
  },
  /* Saloondaki sakin boş bir sandalyeye oturur */
  seatPatron(r, b) {
    if (!b.seats) return;
    b.patrons = (b.patrons || []).filter(p => !p.dead && !p.remove);
    const P = this.player;
    const s = b.seats.find(s => !b.patrons.some(p => p.seat === s) && dist2(s.x, s.y, P.x, P.y) > 30 * 30);
    if (!s || b.patrons.length >= 7 || (this.insideB === b && chance(0.93))) return;
    const n = new NPC(s.x, s.y, 'town', { look: r.look, name: r.name, state: 'sit', money: rnd(0.1, 1.5) });
    n.seat = s; n.seatB = b; n.town = r.t.id; n.keepTown = true; n.res = r; n.plan = { act: 'saloon', b }; n.planKey = 'saloon:' + b.id;
    n.ang = s.ang !== undefined ? s.ang : s.x < b.x * TS + b.w * 8 ? 0 : Math.PI;   // masaya ya da bara döner
    r.ent = n; r.inside = null;
    b.patrons.push(n);
    this.addEnt(n);
  },

  /* ---------------- hareket: NPC.update, sakinler için idleUpdate yerine bunu çağırır ---------------- */
  drive(e, dt) {
    const r = e.res, p = e.plan;
    if (e.talk) { e.mv = 0; return; }   // sohbet: G.talkTick yönetir
    if (e.pauseT > 0) {
      e.pauseT -= dt; e.mv = 0;
      if (e.lookAt == null && !e.anim && Math.random() < dt * 0.35) e.ang += rnd(-0.7, 0.7);   // dururken etrafa bakınır
      this.standTick(e, dt, 0.5);   // sigara, saat, kaşınma, gerinme...
      return;
    }
    if (e.browseB) { this.browseDone(e); if (e.remove || e.browseB) return; }   // browseB sürüyorsa tezgâhta sırada bekliyor
    if (!p) { e.mv = 0; return; }
    if (p.act === 'cer' && this.cerStand(e, dt)) return;
    if (p.act === 'fire' && this.fireStand(e, dt)) return;
    if (!e.goal) this.pickGoal(e);
    const g = e.goal;
    if (!g) { e.mv = 0; e.pauseT = rnd(1, 3); return; }
    const o = OCCS[r.occ] || {}, env = this.envCache || {};
    let sp = p.act === 'play' ? 52 : r.occ === 'elder' ? 20 : ['home', 'in', 'away', 'saloon', 'shelter', 'errand', 'church', 'school', 'cer'].includes(p.act) ? 34 : p.act === 'fire' ? 78 : 26;
    if (p.act === 'cer') sp = Math.max(sp, 34);
    const a = this.personalDay(r);
    if (a.hurry && this.hour < 11 && ['haul','in','away','school','sweep','news'].includes(p.act)) sp *= 1.43;
    else if (a.relax && p.act === 'stroll') sp *= .83;
    if (e.shopFor !== undefined) sp *= 1.35;
    if ((env.rain || 0) > 0.3 && r.occ !== 'elder') sp *= 1.4;   // yağmurda acele eder
    const res = this.navStep(e, g.x, g.y, dt, sp * (o.kid ? 1.1 : 1), { near: g.kind === 'door' || g.kind === 'gate' ? 7 : g.kind === 'sit' ? 9 : 5, enter: g.kind === 'inside' || g.kind === 'sit' });
    if (res === 'arrived') { e.goalFails = 0; this.arrive(e); }
    else if (res === 'moving' && ['stroll', 'errand', 'news', 'play'].includes(p.act) && g.kind !== 'door' && Math.random() < dt * 0.035 && dist2(e.x, e.y, g.x, g.y) > 50 * 50) {
      // gezerken arada durup bakınır: vitrine, gökyüzüne, gelen geçene
      e.pauseT = rnd(1.2, 3.5); e.ang += rnd(-1.2, 1.2);
    }
    else if (res === 'fail') {
      e.goalFails = (e.goalFails || 0) + 1;
      // kapıya ya da kasaba çıkışına bir türlü varamıyorsa ve görünmüyorsa içeri girmiş say
      if ((g.kind === 'door' || g.kind === 'gate') && e.goalFails >= 2 && !this.onScreen(e.x, e.y, 30)) { this.arrive(e); return; }
      // içerideki yere (tezgâh, sandalye) bir türlü varamıyorsa varmış say
      if ((g.kind === 'inside' || (g.kind === 'sit' && g.seatIn)) && e.goalFails >= 2) { this.arrive(e); return; }
      if (e.goalFails >= 5 && !this.onScreen(e.x, e.y, 30)) { e.remove = true; r.ent = null; return; }
      // aynı kapıya üst üste vurmaz: kapının yakınındaki bir sokak noktasına geçip bir süre bekler, sonra yeniden dener
      if ((g.kind === 'door' || g.kind === 'gate') && e.goalFails >= 3) {
        let best = null, bd = 1e12;
        for (const s of r.t.streetPts || []) { const d = dist2(s.x, s.y, g.x, g.y); if (d < bd && dist2(s.x, s.y, e.x, e.y) > 20 * 20) { bd = d; best = s; } }
        this.navThink(e, 'giveUp');
        if (best) { e.goal = { x: best.x + rnd(-6, 6), y: best.y + rnd(-6, 6), kind: 'spot', pause: [4, 8] }; e.nav = null; return; }
      }
      e.goal = null; e.pauseT = rnd(0.6, 1.6);
    }
  },
  onScreen(x, y, pad = 0) { const C = this.cam; return x > C.ox - pad && x < C.ox + this.vw + pad && y > C.oy - pad && y < C.oy + this.vh + pad; },
  pickGoal(e) {
    const r = e.res, p = e.plan, t = r.t, W = this.world;
    const street = (maxD) => { for (let k = 0; k < 8; k++) { const s = pick(t.streetPts); if (!maxD || dist2(s.x, s.y, e.x, e.y) < maxD * maxD) return { x: s.x + rnd(-6, 6), y: s.y + rnd(-6, 6), kind: 'spot' }; } return null; };
    // planın yapısının içinde (alışveriş, sığınma, iş): içeride başka bir yere geçer (kapıdan çıkıp yeniden girmez)
    const inB = W.buildingAtPx(e.x, e.y);
    if (inB && p.b === inB && p.act !== 'home') {
      const s = this.browseSpot(inB, e);
      if (s) { e.goal = { x: s.x, y: s.y, kind: 'inside', b: inB, role: 'shop' }; e.nav = null; return; }
    }
    switch (p.act) {
      case 'home': case 'in': case 'saloon': case 'shelter': case 'church': case 'school': case 'errand':
        { const [dx,dy]=Facade.vector(p.b.facing,0,3);e.goal={x:p.b.door.x+dx,y:p.b.door.y+dy,kind:'door',b:p.b};break; }
      case 'away': { const gt = t.gates.reduce((a, g) => dist2(g.x * TS, g.y * TS, e.x, e.y) < dist2(a.x * TS, a.y * TS, e.x, e.y) ? g : a, t.gates[0]); e.goal = { x: gt.x * TS + 8, y: gt.y * TS + 8, kind: 'gate' }; break; }
      case 'haul': { const bs = t.buildings.filter(b => b.enter && b.type !== 'house' && b.type !== 'armsworks' && !b.shut); const b = pick(bs); e.goal = b ? { x: b.door.x + rnd(-8, 8), y: b.door.y + 8, kind: 'spot', pause: [3, 6], toggle: 'crate' } : street(); break; }
      case 'sweep': e.goal = street(140); if (e.goal) e.goal.pause = [2, 5]; e.carry2 = 'broom'; break;
      case 'news': e.goal = street(200); if (e.goal) e.goal.pause = [1, 3]; e.carry2 = 'paper'; break;
      case 'stroll': e.goal = street(260); if (e.goal) e.goal.pause = [2, 7]; break;
      case 'play': { const d = (p.b || r.home).door; for (let k = 0; k < 6; k++) { const x = d.x + rnd(-60, 60), y = d.y + rnd(10, 70); if (!W.blocked(x, y, 4) && !W.indoorPx(x, y)) { e.goal = { x, y, kind: 'spot', pause: [0.3, 1.5] }; break; } } break; }
      case 'lamps': {
        const L = this.townLamps(t);
        e.lampI = (e.lampI || 0) % Math.max(1, L.length);
        const l = L[e.lampI++];
        e.goal = l ? { x: l.x, y: l.y + 10, kind: 'spot', pause: [1.5, 2.5], lamp: 1 } : street();
        break;
      }
      case 'sit': {
        const sp = this.freeSeat(t, e);
        e.goal = sp ? { x: sp.x, y: sp.y, kind: 'sit', ang: sp.ang } : street(200);
        break;
      }
      case 'cer': case 'fire': e.goal = { x: p.x, y: p.y, kind: 'post' }; break;   // törende, kova zincirinde kendi yeri
      default: e.goal = street(200);
    }
    e.nav = null;
  },
  arrive(e) {
    const g = e.goal, r = e.res;
    e.goal = null; e.nav = null;
    if (g.kind === 'door' || g.kind === 'gate') {
      // açık yapıya içeri yürür (dükkân, saloon...): kapıda kaybolmaz
      if (g.kind === 'door') {
        const w = this.walkIn(e, g.b);
        if (w === true) return;
        if (w === 'skip') { r.ei++; e.planKey = null; e.shopFor = undefined; e.pauseT = rnd(0.8, 2); return; }   // dükkân kapalı: sıradaki işe
      }
      // kilitli yapıya (ev) girer ya da kasabadan çıkar: görünmez olur
      r.inside = g.kind === 'gate' ? 'away' : g.b;
      if (e.plan.act === 'errand') r.until = this.clock + rnd(20, 45);
      e.remove = true; e.entered = true; r.ent = null;
      return;
    }
    if (g.kind === 'inside') { this.insideArrive(e, g); return; }
    if (g.kind === 'sit') {
      e.state = 'sit'; e.x = g.x; e.y = g.y; if (g.ang !== undefined) e.ang = g.ang;
      // saloonda boş sandalyeye oturdu: müşteri sayılır (kalkınca kapıdan yürüyerek çıkar)
      if (g.seatIn && g.b) { e.seat = g.seatIn; e.seatB = g.b; g.b.patrons = (g.b.patrons || []).filter(q => !q.dead && !q.remove && q !== e); g.b.patrons.push(e); }
      return;
    }
    if (g.kind === 'post') { e.pauseT = 0; return; }
    if (g.toggle === 'crate') e.carry2 = e.carry2 === 'crate' ? null : 'crate';
    if (g.pause) e.pauseT = rnd(g.pause[0], g.pause[1]);
  },
  /* Kapıya varan sakin kapıda kaybolmaz, içeri yürür:
     - dükkân sahibi kapıyı açar (dükkân o zaman açılır), tezgâhın arkasına geçip tezgâhtar olur;
     - müşteri (alışveriş, sığınma, işyeri) tezgâhın önüne gider, bakınır;
     - saloona gelen boş bir sandalyeye oturur;
     - öbür açık yapılarda (kilise, otel, istasyon...) kapıdan bir iki adım içeri girer.
     Oyuncu o yapının içinde değilse içeri girince gizlenir (dışarıdan duvarlar örter; eski zamanlama sürer).
     Kilitli yapıda (ev) kapıda gizlenir: false; kapalı ya da dolu dükkândaki alışveriş atlanır: 'skip' (kapıdan döner) */
  walkIn(e, b) {
    const r = e.res, p = e.plan || {};
    if (!b || !b.enter || b.shut || !b.door || b.type === 'house' || b.home !== undefined || (b.def && b.def.lock)) return false;
    const keeper = r.occ === 'keeper' && r.work === b && p.act === 'in' && !!b.staff;
    if (keeper && this.shopHours(b)) b.kOpen = true;   // sahibi kapıyı açar
    if (!this.doorOpen(b)) return p.act === 'errand' ? 'skip' : false;
    if (keeper) {
      const s = b.staffNpc;
      if (s && !s.dead && !s.remove && !s.nightClerk && s.res !== r) return false;   // tezgâhta başkası (işletmeci)
      e.goal = { x: b.staff.x, y: b.staff.y, kind: 'inside', b, role: 'keeper' };
      return true;
    }
    if (p.act === 'saloon' && b.seats && b.seats.length) {
      const s = this.freeInSeat(b, e);
      if (s) { e.goal = { x: s.x, y: s.y, kind: 'sit', ang: s.ang, b, seatIn: s }; return true; }
      // boş sandalye yok: kapıda kaybolmaz, içeri girip ayakta durur (aşağıda)
    } else if (b.staff && ['errand', 'shelter', 'in'].includes(p.act)) {
      // dükkân dolu: alışverişe gelen kapıda kaybolmaz, kapıdan döner (sıradaki işine); sığınan ya da işi olan içeri girer
      const full = this.customers(b, e) >= WALKIN.MAX;
      if (full && p.act === 'errand') return 'skip';
      const s = !full && this.browseSpot(b, e);
      if (s) { e.goal = { x: s.x, y: s.y, kind: 'inside', b, role: 'shop' }; return true; }
    }
    // kapıdan bir iki adım içeri
    const [dx,dy]=Facade.vector(b.facing,rnd(-3,3),-26);e.goal={x:b.door.x+dx,y:b.door.y+dy,kind:'inside',b,role:'enter'};
    return true;
  },
  /* İçerideki yere vardı */
  insideArrive(e, g) {
    const r = e.res, b = g.b;
    if (g.role === 'keeper') {
      // tezgâhın arkasına vardı: tezgâhtar olur (aynı kişi, aynı yerde); gece görevlisi görevi ona bırakıp kapıdan çıkar
      const s = b.staffNpc;
      if (s && !s.dead && !s.remove && s.nightClerk) this.leaveWork(s, b);
      e.remove = true; e.entered = true; r.ent = null; r.inside = b;
      if (r.t) this.townStaff(r.t);
      return;
    }
    if (this.insideB !== b) {
      // oyuncu içeride değil: içeride kalır (görünmez; alışverişin süresi işler)
      r.inside = b; if (e.plan && e.plan.act === 'errand') r.until = this.clock + rnd(14, 30);
      e.remove = true; e.entered = true; r.ent = null;
      return;
    }
    if (g.role === 'enter') {
      // oyuncu içeride: kapının dibinde durmaz, içeride bir yere geçer
      const s = this.browseSpot(b, e);
      if (s) { e.goal = { x: s.x, y: s.y, kind: 'inside', b, role: 'shop' }; return; }
    }
    if (r.occ === 'employee' && r.work === b && e.plan?.act === 'in') {
      // Tezgâh sahibine karışmadan, rafla depo arasında koli taşır.
      e.carry2 = e.carry2 ? null : 'crate';
      e.browseB = b; e.pauseT = this.personalDay(r).duty > .65 ? rnd(2,4) : rnd(5,9);
      return;
    }
    // tezgâha dönüp bakınır, alışverişini yapar
    const S = b.staff;
    e.ang = S ? Math.atan2(S.y - e.y, S.x - e.x) : -Math.PI / 2;
    e.browseB = b; e.pauseT = e.shopFor !== undefined ? rnd(2, 4.5) : rnd(WALKIN.BROWSE[0], WALKIN.BROWSE[1]);   // oyuncunun dükkânına gelen ne alacağını bilir
  },
  /* Bakınma bitti: alışverişse iş tamam (sıradaki dükkâna ya da eve, kapıdan yürüyerek çıkar); başka işte oyuncu
     içeride değilse içeride kalır (görünmez), içerideyse içeride başka bir yere geçer */
  browseDone(e) {
    const r = e.res, b = e.browseB, p = e.plan;
    if (this.counterHold(e, b)) return;   // oyuncu tezgâhta: müşteri siparişini bekler (js/bizui.js)
    e.browseB = null;
    if (r.occ !== 'employee' || r.work !== b) this.bizVisitDone(e, b);   // oyuncunun dükkânı: alışverişini yapar
    e.shopFor = undefined;
    if (p && p.act === 'errand' && p.b === b) {
      r.ei++;
      const np = this.errandPlan(r) || { act: 'home', b: r.home };
      e.plan = np; e.planKey = planKeyOf(np); e.goal = null; e.nav = null;
      return;
    }
    // hâlâ o yapının içindeyse (başka bir sebeple dışarı çıkmadıysa) içeride kalır
    if (p && p.b === b && this.insideB !== b && this.world.buildingAtPx(e.x, e.y) === b) { r.inside = b; e.remove = true; e.entered = true; r.ent = null; return; }
    e.goal = null;
  },
  /* Yapının içinde görünen müşteriler (tezgâhtar hariç; içeri yürüyenler dahil) */
  customers(b, self) {
    const W = this.world;
    let n = 0;
    for (const o of this.ents) {
      if (o === self || !o.res || o.remove || o.dead || o.staffOf) continue;
      if ((o.goal && o.goal.b === b && (o.goal.kind === 'inside' || o.goal.kind === 'sit')) || o.browseB === b || W.buildingAtPx(o.x, o.y) === b) n++;
    }
    return n;
  },
  /* Müşterinin duracağı yer: tezgâhın önünde (çalışanın karşısında) boş bir karo; tezgâh yoksa içeride boş bir yer.
     Kapının önü ve başkasının durduğu yer boş bırakılır */
  browseSpot(b, e) {
    const W = this.world, S = b.staff, out = [];
    for (let ly = 1; ly < b.h; ly++) for (let lx = 1; lx < b.w - 1; lx++) {
      const x = (b.x + lx) * TS + 8, y = (b.y + ly) * TS + 8;
      if (W.buildingAtPx(x, y) !== b || W.blocked(x, y, 3.5)) continue;
      if (S && y <= S.y + 20) continue;   // tezgâhın arkası ve tezgâhın sırası çalışanın
      if (Math.abs(x - b.door.x) < 10 && y > b.door.y - 40) continue;   // kapının önü
      if (upPlan(b) && stairUV(b, x, y)) continue;   // merdivenin üstü
      if (this.ents.some(o => o !== e && o.kind === 'npc' && !o.remove && !o.dead && dist2(o.x, o.y, x, y) < 12 * 12)) continue;
      out.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), d: S ? dist2(x, y, S.x, S.y + 26) : Math.random() });
    }
    if (!out.length) return null;
    out.sort((a, c) => a.d - c.d);
    return out[Math.min(out.length - 1, rndi(0, 3))];
  },
  /* Saloonda boş sandalye (oturan ya da oraya yürüyen yok; oyuncunun dibinde değil) */
  freeInSeat(b, e) {
    const P = this.player, taken = (s) => this.ents.some(o => o !== e && !o.remove && !o.dead && (o.seat === s || (o.goal && o.goal.seatIn === s)));
    const fs = b.seats.filter(s => !taken(s) && dist2(s.x, s.y, P.x, P.y) > 24 * 24);
    return fs.length ? pick(fs) : null;
  },
  /* Oyuncu bir yapının içindeyken orada gizli duran sakin içeride görünür: saloonda sandalyesinde (seatPatron),
     dükkânda tezgâhın önünde bakınır; işi bittiyse içeriden kapıya yürüyüp çıkar. Sahibi tezgâhta (townStaff), evde ve
     müşteri sınırında gizli kalır. Görünürse true */
  spawnInside(r, plan, b) {
    if (r.occ === 'keeper' && r.work === b) return false;
    if (b.type === 'house' || b.home !== undefined || !b.enter) return false;
    if (plan.act === 'saloon' && plan.b === b && b.seats) return false;   // seatPatron oturtur
    if (this.customers(b) >= WALKIN.MAX) return false;
    const s = this.browseSpot(b, null);
    if (!s) return false;
    const n = new NPC(s.x, s.y, 'town', { look: r.look, name: r.name, money: rnd(0.05, 1.2) });
    n.town = r.t.id; n.keepTown = true; n.res = r; n.plan = plan; n.planKey = planKeyOf(plan);
    const S = b.staff; n.ang = S ? Math.atan2(S.y - s.y, S.x - s.x) : -Math.PI / 2;
    const o = OCCS[r.occ];
    if (o && o.kid) { n.child = true; n.kk = r.kk; n.maxHp = n.hp = 40; }
    if (plan.b === b && (plan.act === 'errand' || this.indoorAct(plan))) {
      // hâlâ burada işi var: kalan süre kadar bakınır
      n.browseB = b; n.pauseT = r.until && this.clock < r.until ? Math.max(3, (r.until - this.clock) / MIN_PER_SEC) : rnd(WALKIN.BROWSE[0], WALKIN.BROWSE[1]);
    }
    r.inside = null; r.until = 0; r.ent = n;
    this.addEnt(n);
    return true;
  },
  /* Tezgâhtaki kişi işi bırakır (akşam dükkânı kapatan sahibi ya da sabah görevi devreden gece görevlisi): aynı yerde
     yürüyen biri olur, tezgâhın arkasından kapıya yürüyüp çıkar; sahibi evine, gece görevlisi kasabadaki bir eve gider */
  leaveWork(s, b, r) {
    const t = this.world.towns.find(x => x.id === b.town);
    s.remove = true; if (b.staffNpc === s) b.staffNpc = null;
    if (!t) return null;
    let res = r;
    if (!res) {
      const hs = t.buildings.filter(x => x.type === 'house');
      res = { id: 'nc' + b.id, t, occ: 'laborer', home: hs.length ? pick(hs) : null, jit: 0, look: s.look, name: s.name, temp: true };
    }
    const n = new NPC(s.x, s.y, 'town', { look: s.look, name: s.name, money: s.money || rnd(0.1, 1) });
    n.town = t.id; n.keepTown = true; n.res = res; n.ang = s.ang;
    const plan = r ? this.schedule(r) : res.home ? { act: 'home', b: res.home } : { act: 'away' };
    n.plan = plan; n.planKey = planKeyOf(plan);
    res.ent = n; res.inside = null;
    this.addEnt(n);
    return n;
  },
  townLamps(t) {
    if (t._lamps) return t._lamps;
    const W = this.world, L = [];
    for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) if (W.inb(x, y) && W.obj[y * WW + x] === O.LAMP) L.push({ x: x * TS + 8, y: y * TS + 8 });
    L.sort((a, b) => a.x - b.x);
    t._lamps = L;
    return L;
  },
  freeSeat(t, e) {
    const W = this.world;
    if (!t._seats) {
      t._seats = [];
      for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) if (W.inb(x, y) && W.obj[y * WW + x] === O.BENCH) t._seats.push({ x: x * TS + 8, y: y * TS + 12, ang: Math.PI / 2 });
      // bina önü sundurmalar
      for (const b of t.buildings) if (['general', 'saloon', 'hotel', 'barber', 'station', 'cantina', 'bakery', 'post'].includes(b.type)) for (const k of [-1, 1]) t._seats.push({ x: b.door.x + k * 14, y: b.door.y + 5, ang: Math.PI / 2 });
    }
    const taken = (s) => this.ents.some(o => o !== e && o.res && o.state === 'sit' && dist2(o.x, o.y, s.x, s.y) < 36);
    const free = t._seats.filter(s => !taken(s) && !W.blocked(s.x, s.y, 3));
    if (!free.length) return null;
    free.sort((a, b) => dist2(a.x, a.y, e.x, e.y) - dist2(b.x, b.y, e.x, e.y));
    return free[Math.min(free.length - 1, rndi(0, 2))];
  },

  /* ---------------- sohbet, bağırış, hafıza tepkileri ---------------- */
  lifeExtras(e, t) {
    const P = this.player, r = e.res;
    if (e.hostile || e.dead || e.bound || e.state === 'flee' || e.state === 'report') return;
    const d2 = dist2(e.x, e.y, P.x, P.y);
    if (d2 > 330 * 330) return;
    // gazeteci çocuk manşet bağırır
    if (e.plan && e.plan.act === 'news' && chance(0.12)) Bubbles.add(e, (chance(0.45) && r.t && this.adShout(r.t)) || this.devShout() || sayPick(NEWS_SHOUT), 2.6);
    // oyuncudan nefret eden kaçınır
    const m = this.resMem && this.resMem[r.id];
    if (m && m.op <= -40 && d2 < 70 * 70 && !P.masked && this.los(e.x, e.y, P.x, P.y) && !(e.avoidT > this.clock)) {
      e.avoidT = this.clock + 60;
      Bubbles.add(e, this.fmtLine(this.freshLine(e, RES_LINES.hate)), 2.5);
      e.state = 'flee'; e.t = 3; e.goal = null; e.nav = null;
      return;
    }
    if (r.record?.to && this.hour >= 17 && e.plan?.act === 'away' && d2 < 110*110 && !e.saidBye) {
      e.saidBye = true;
      const line = this.dayLine(r);
      if (line) Bubbles.add(e,line,3);
    }
    // sohbet, sataşma, ceset tepkisi (npcmind.js)
    this.mindTick(e, t);
  },
  fmtLine(l) { return l.replace('{ad}', this.player.name.split(' ')[0]); },
  /* Selamlaşma: sakin oyuncuyu hatırlar */
  residentGreet(e) {
    const r = e.res;
    if (!r) return null;
    const m = this.mem(r);
    if (m.greetDay !== this.day) { m.greetDay = this.day; m.op = clamp((m.op || 0) + 2, -100, m.slain ? -40 : 100); }
    if (m.slain) return this.kinLine(r);
    if (m.op <= -30) return this.fmtLine(this.freshLine(e, RES_LINES.hate));
    if (this.mayMe(r.t) && m.op > -10 && chance(0.4)) return pick(this.may.t[r.t.id].a < 35 ? [Tr('Başkan, verdiğin sözler ne oldu?'), Tr('Bir dahaki seçimi bekliyoruz, başkan.')] : [Tr('Selamlar, başkan.'), Tr('Oyum boşa gitmedi, başkan.'), Tr('Başkan bizim sokaktan geçiyor!')]);   // js/mayor.js
    const line = this.dayLine(r);
    if (line && m.planDay !== this.day) { m.planDay = this.day; return line; }
    if (m.op >= 30 && chance(0.5)) return this.fmtLine(this.freshLine(e, this.brief(RES_LINES.friend)));
    if (chance(0.25) && OCC_GREET[r.occ]) return this.freshLine(e, r.occ === 'keeper' && r.work && KEEP[r.work.type] ? KEEP[r.work.type].concat(OCC_GREET.keeper) : OCC_GREET[r.occ]);
    const voice = GREETS[r.occ === 'kid' ? 'kid' : this.moodOf(r)];
    if (voice && chance(.25)) return this.freshLine(e, voice);
    return null;
  },

  /* ---------------- at arabası: gasp, sürme, yük arama ---------------- */
  wagonActions(w, add) {
    const P = this.player, acts = [];
    if (w.rider || w.fire || w.charred) return;   // yanan arabaya binilmez, yükü aranmaz (js/blaze.js)
    // yol olayları (js/roadevents.js): kaçıranların arabası (kasada bağlı yolcu), doğrultulan yük arabası
    const ra = w.kidnap ? this.kidWagonActs(w) : w.wreck ? this.wrWagonActs(w) : null;
    if (ra) { if (ra.length) add(w.kidnap ? w.bx : w.x, w.kidnap ? w.by : w.y, w.kidnap ? Tr('Kaçırılan Yolcu') : w.name, ra, w.kidnap ? 6 : 3); return; }   // kasadaki yolcu önce gelir (yakındaki ceset ve atlardan)
    if (w.coach) { if (!w.hired) add(w.x, w.y, w.name, this.coachActions(w), 3); return; }
    const nb = dist2(P.x, P.y, w.bx, w.by) < dist2(P.x, P.y, w.x, w.y), ax = nb ? w.bx : w.x, ay = nb ? w.by : w.y;   // arkasından da (gövdeye yakınsan gövdede)
    if (w.mine) { add(ax, ay, w.name, this.fuelActs(w, this.myWagonActions(w)), 3); return; }
    if (w.hauler) { this.haulerActions(w, add); return; }
    if (w.driver) {
      // sürücüyle araba giderken de selamlaşılır; durmuş arabanın sürücüsü zorla indirilebilir (seçeneklerde)
      acts.push({ n: Tr('Selamla'), mt: 1, fn: () => this.greetDriver(w) });
      if (w.spd <= 30 && !(w.fabT && this.bizOf(this.fabB()))) acts.push({ n: Tr('Sürücüyü İndir'), hold: 0.5, fn: () => this.hijackWagon(w) });
    } else {
      if (w.ridable) acts.push({ n: Tr('Arabayı Sür'), fn: () => this.driveWagon(w) });
      if (w.cargo) acts.push({ n: w.stage ? Tr('Posta Çantasını Ara') : Tr('Yükü Ara'), hold: 1.2, fn: () => this.lootWagon(w) });
      if (w.loaded && this.cargoWagon(w)) acts.push(...this.wagonLoadActs(w));
    }
    add(ax, ay, w.name, this.fuelActs(w, acts), nb ? -6 : 3);   // gövdenin yanında duran kişi ve yerdeki şey önce gelir
  },
  /* Sürücüyü selamla: araba durmaz, sürücü yerinden karşılık verir (posta arabacısının vakti dar) */
  greetDriver(w) { w.hiT = this.t;
    const P = this.player, d = w.driver, tod = this.timeOfDay();
    if (!d) return;
    UI.subtitle(P.name, this.freshLine(P, GREETS.reply[tod], 'reply'), 1.3, true);
    setTimeout(() => {
      if (w.remove || w.driver !== d || dist2(w.x, w.y, P.x, P.y) > 180 * 180) return;
      UI.subtitle(d.name, this.freshLine(w, chance(0.4) ? GREETS.reply[tod] : w.stage ? TEAMSTER.helloStage : TEAMSTER.hello), 3);
      Bubbles.add(w, '', 3, true);
    }, 900);
    this.qEvent('greet', w);
    if (!P.greeted.has(w.id)) { P.greeted.add(w.id); this.addHonor(0.3); this.skillXp('charisma', 1.5); }
  },
  hijackWagon(w) {
    const n = w.throwDriver(this.player);   // sürücü oyuncunun yanına çekilir, oyuncu koltuğa sıçrar
    n.assaulted = true; n.state = 'flee'; n.t = 10;
    n.say(sayPick([Tr('Al arabayı, yeter ki vurma!'), Tr('Haydut! Yardım edin!'), Tr('Bunu yanına bırakmam!')]), 2.5);
    this.crime(w.motor ? 'cartheft' : 'horsetheft', w.x, w.y, n);
    w.owner = 'player';
    this.player.mount(w);
    this.driveHint(w);
  },
  driveWagon(w) {
    if (w.owner !== 'player') { this.crime(w.motor ? 'cartheft' : 'horsetheft', w.x, w.y); w.owner = 'player'; }
    this.player.mount(w);
    this.driveHint(w);
  },
  driveHint(w) {
    const g = k => Input.glyph(k);
    if (w.motor) this.hintOnce('motor', Input.device === 'kb' ? Tr`${g('moveUp')} gaz, ${g('moveLeft')} ${g('moveRight')} direksiyon, ${g('moveDown')} fren ve geri, Boşluk el freni, ${g('sprint')} ile hızlan, ${g('whistle')} korna, ${g('interact')} ile in.` : Tr`Sol analogla sür, ${g('sprint')} ile hızlan, ${g('crouch')} el freni, ${g('interact')} ile in.`, 9);
    else this.hintOnce('wagon', Tr`${g('sprint')} ile hızlan, ${g('interact')} ile in. Omzundaki yükü arkaya yükleyebilirsin.`, 9);
  },
  lootWagon(w) {
    const P = this.player;
    w.cargo = false;
    if (w.owner !== 'player') this.crime('robbery', w.x, w.y);
    let money;
    if (w.stage) {
      money = rnd(4, 18);
      if (chance(0.5)) P.addItem(pick(['pocket_watch', 'gold_ring', 'necklace']));
      if (chance(0.3)) P.addItem('cig_card');
    } else {
      money = rnd(0.2, 1.5);
      const goods = ['beans', 'bread', 'coffee', 'whiskey', 'tobacco', 'peaches', 'jerky', 'corn', 'bandage', 'hay'];
      for (let k = rndi(2, 4); k > 0; k--) P.addItem(pick(goods), rndi(1, 3));
    }
    this.earn(money, w.stage ? Tr('Posta çantası') : Tr('Araba yükü'));
    this.addHonor(-2);
    Audio_.ui('pick');
    this.qEvent('loot', w);
  },

  /* ---------------- motor çağı ---------------- */
  /* Yıla göre yolda ve şehirde motorlu taşıt payı: 1908'de ilk otomobiller, 1946'dan sonra neredeyse hepsi */
  motorShare(y = this.year) { return clamp((y - 1908) / 38, 0, 0.94); },
  /* Arabayı otomobile çevirir (tek tip: siyah, tenteli gezinti otomobili). Yük ve posta arabasının yükü (aranabilir)
     bagajda kalır; şehirde ağır gider */
  motorize(w) {
    w.motor = 'car'; w.hc = null; w.body = '#16161a';
    w.def = { spd: 1.2 };
    w.max = w.city ? w.max * 1.15 : rnd(62, 74);
    w.name = Tr('Otomobil');
    w.bx = undefined; w.trail(true);
    return w;
  },

  /* ---------------- yol trafiği ---------------- */
  trafficTick() {
    const P = this.player, W = this.world;
    const wagons = this.ents.filter(e => e.kind === 'wagon' && e.owner !== 'player');
    for (const w of this.ents) if (w.kind === 'wagon' && !w.mine && !w.storyWagon && !w.coach && w.rider !== P && dist2(w.x, w.y, P.x, P.y) > (w.loaded ? 9000 : w.owner === 'player' ? 3000 : 1500) ** 2) w.remove = true;
    // motor çağında yollar daha kalabalık
    const ms = this.motorShare();
    if (wagons.length >= 3 + Math.round(ms * 2) || !chance(0.07 * (1 + ms))) return;
    // oyuncunun görüş alanının hemen dışındaki yol noktalarından biri
    const cands = [];
    for (const r of W.roads) {
      if (r.spur || r.pts.length < 6) continue;
      for (let i = 1; i < r.pts.length - 1; i += 2) {
        const [x, y] = r.pts[i];
        if (Math.abs(x - P.x) > 900 || Math.abs(y - P.y) > 900) continue;
        const d2 = dist2(x, y, P.x, P.y);
        // başka bir arabanın dibinde doğmasın
        if (d2 > 360 * 360 && d2 < 900 * 900 && !this.ents.some(o => o.kind === 'wagon' && dist2(o.x, o.y, x, y) < 160 * 160)) cands.push([r, i]);
      }
    }
    if (!cands.length) return;
    const [r, i] = pick(cands), stage = chance(0.35), w = new Wagon(r, i, chance(0.5) ? 1 : -1, stage);
    // motor çağında arabanın yerini otomobil alır
    if (chance(ms)) this.motorize(w);
    this.addEnt(w);
  },
};
