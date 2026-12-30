'use strict';
/* =========================================================
   FRONTIER'S END — kare temposu
   İki iş yapar:

   1) Kare hızı sınırı (due): hangi ekran yenilemesinde kare çizileceği. Ekranın gerçek yenileme aralığı ölçülür; sınır onun tam
      katıysa kareler eşit aralıkla düşer (60 Hz'de 60: her yenileme, 30: ikide bir), değilse (144 Hz'de 60) ortalamada tutar.

   2) Telefonda çizim kademesi (tick): kare hızı düşünce çizim bir kademe hafifler, düzelince geri döner. Oyuncunun ayarları
      değişmez, seçili grafik seviyesi üst sınırdır. Saklananlar: bu telefon tam çözünürlüğü taşıdı mı (gfxSharp), en son ne zaman ısındı (gfxHot).
        FULL  tam çözünürlük (ayar Tam ise ya da telefon rahatsa kendiliğinden)
        BASE  seçili ayar, yarım çözünürlük
        LITE  kenar yumuşatma yok, en çok 8 ışık, az tanecik ve yağmur
        MIN   ayrıca güneş gölgesi yok
      MIN'de de 48 kare tutmuyorsa kare hızı bir süre 30'a sabitlenir (30 ile 45 arasında oynayan hız sabit 30'dan takılgan
      görünür) ve ara ara 60 yeniden denenir.

      Telefonun kendi kısması: iPhone Düşük Güç Modu'nda ve ısınınca sayfaya saniyede 30 yenileme verir. Ağır gelen çizim de
      yenilemeleri aynı düzgünlükte 33 ms'ye indirir; ikisi dışarıdan aynı görünür. Ayırmak için boş ölçüm (ask): birkaç
      yenileme hiçbir şey çizilmez. Boşken de 33 ms ise kısan telefondur (hot): kalite düşmez, 30 kare tam hız sayılır, oyuncuya
      bir kez söylenir. Boşken 17 ms ise yük oyundadır: kademe iner. Pencere ve ana menü açıkken ölçüm bedavadır.
      Isınan telefon birkaç gün tam çözünürlükle açılmaz (gfxHot).
   ========================================================= */
const Pace = {
  MIN: 0, LITE: 1, BASE: 2, FULL: 3,
  lv: 2, want: -1,           // geçerli kademe; want: sonraki karenin başında geçilecek kademe
  vs: 0, even: 0,            // ekran yenileme aralığı (ms, ortanca) ve düzgünlüğü (0-1)
  lock: false, lockT: 0, probe: 20000,   // 30'a sabitleme, ne zamandan beri, kaç ms sonra yeniden denenir
  hot: false, noFull: false, // telefon 30'a kısıyor; bu oturumda tam çözünürlük denenmez
  need: [0, 8000, 10000, 24000],   // o kademeye çıkmak için kaç ms rahat oynamalı (çıkıp tutunamazsa uzar)
  bad: 0, good: 0, upT: -1e9, sysN: 0, grace: 0, w: null, sig: '',
  ring: new Float64Array(15), srt: new Float64Array(15), n: 0, tp: 0, drawn: -1e9,
  q: 0, qt: 0, qs: [], askT: -1e9, idleT: 0, scr: 0, boot: 0, said: 0,   // boş ölçüm: kalan yenileme, örnekler; scr: ölçülen gerçek aralık (ms); boot: açılışta kısık mıydı
  COOL: 4 * 864e5,           // ısınan telefon bu kadar süre tam çözünürlükle açılmaz
  log: [],

  on() { return this.mob === undefined ? (this.mob = G.isMobile()) : this.mob; },

  /* ---------------- ekran yenilemeleri ve kare hızı sınırı ---------------- */
  tickVs(ts) {
    const d = ts - this.tp; this.tp = ts;
    if (!(d > 1 && d < 120)) return;
    const N = this.ring.length; this.ring[this.n++ % N] = d;
    if (this.n < 5) return;
    const m = Math.min(this.n, N), s = this.srt; s.fill(1e9); for (let i = 0; i < m; i++) s[i] = this.ring[i]; s.sort();
    const v = this.vs = s[m >> 1]; let k = 0; for (let i = 0; i < m; i++) if (Math.abs(s[i] - v) < v * 0.16) k++; this.even = k / m;
  },
  forget() { this.n = 0; this.vs = 0; this.even = 0; this.tp = 0; this.drawn = -1e9; },
  /* bu yenilemede kare çizilsin mi (cap: saniyede en çok kare, 0 sınırsız) */
  due(ts, cap) {
    if (this.q) { this.quiet(ts); return false; }
    if (!cap || !G.last) { G._due = undefined; this.tickVs(ts); return true; }
    if (G._due === undefined) this.forget();
    this.tickVs(ts);
    const iv = 1000 / cap, n = this.vs ? iv / this.vs : 0, k = Math.max(1, Math.round(n));
    if (n && (n < 1.12 || Math.abs(n - k) < 0.03 * k)) {
      if (k > 1 && ts - this.drawn < iv - this.vs * 0.5) return false;
      G._due = ts + iv; this.drawn = ts; return true;
    }
    if (G._due === undefined || ts - G._due > iv) G._due = ts;
    if (ts < G._due - 1.5) return false;
    G._due += iv; this.drawn = ts; return true;
  },
  /* Boş ölçüm: dört yenileme çizilmez (60'ta 70, 30'da 130 ms). İlk ikisi önceki karenin yükünü taşır, sayılmaz; kalanların en kısası
     telefonun verdiği gerçek aralıktır */
  ask(ts) { if (this.q || !this.on() || document.hidden) return; this.q = 4; this.qt = this.askT = ts; this.qs.length = 0; },
  quiet(ts) {
    const d = ts - this.qt; this.qt = this.tp = ts; if (--this.q < 2 && d > 1) this.qs.push(d);
    if (this.q) return; this.w = null; this.grace = Math.max(this.grace, ts + 300); if (this.qs.length) this.verdict(ts, Math.min(...this.qs));
  },
  verdict(ts, v) {
    if (v >= 45) return; this.scr = v; const slow = v > 28, S = G.settings;
    if (G.state === 'menu') { this.boot = slow ? this.boot + 1 : 0; if (this.boot === 1) this.askT = ts - 59000; if (this.boot > 1 && !this.hot) { this.hot = true; this.note(ts, 'telefon 30'); } else if (!slow && this.hot) this.cool(ts); return; }
    if (slow) {
      if (this.hot) return; this.hot = true; this.lock = false; this.sysN = 0;
      this.noFull = true; if (this.lv === this.FULL && !this.boot) { S.gfxHot = Date.now(); delete S.gfxSharp; G.storeSettings(); }   // tam çözünürlükte ısınmış
      this.note(ts, 'telefon 30'); return;
    }
    if (this.hot) { this.cool(ts); return; }
    if (this.sysN >= 2) {   // ekran 60 veriyor, kareyi dolduran bizim çizim
      this.sysN = 0; this.fail(this.lv); if (this.lv > this.MIN) this.set(this.lv - 1, ts, 'yük'); else { this.hold(ts); this.set(this.LITE, ts, '30'); }
    }
  },
  cool(ts) { this.hot = false; this.boot = this.sysN = 0; this.bad = this.good = 0; this.w = null; this.note(ts, 'telefon 60'); },
  /* neden 30: oyuncuya bir kez. Açılışta zaten kısıksa büyük olasılıkla Düşük Güç Modu; oyun sırasında indiyse ısı ya da o mod, kesin bilinemez */
  tell() {
    const k = this.boot ? 1 : 2; if (this.said) return; this.said = k; const ios = /iPhone|iPad|Mac/.test(navigator.userAgent);
    UI.feed(k === 1 ? (ios ? Tr('Telefon oyunu 30 karede tutuyor. Düşük Güç Modu açıksa kapat, 60 olur.') : Tr('Telefon oyunu 30 karede tutuyor. Pil tasarrufu açıksa kapat, 60 olur.'))
      : ios ? Tr('Telefon kare hızını 30\'a indirdi: ısınmış ya da Düşük Güç Modu açılmış olabilir.') : Tr('Telefon kare hızını 30\'a indirdi: ısınmış ya da pil tasarrufu açılmış olabilir.'), 'warn');
  },
  /* geçerli sınır: ayardaki sınır, telefonda gerekirse geçici 30 */
  cap() { const c = GFX.FPS[G.settings.fpsCap] || 0; return (this.lock || this.hot) && G.state === 'play' && !Film.on ? Math.min(c || 30, 30) : c; },
  /* beklenen kare hızı: telefon kendisi 30'a kısıyorsa 30 tam hızdır */
  goal() { return Math.min(this.cap() || 60, 60); },

  /* ---------------- kademe ---------------- */
  top() { const S = G.settings; return !S.hyRes || (S.gfxMobile && S.gfxPreset === 1 && !this.noFull && !(Date.now() - S.gfxHot < this.COOL)) ? this.FULL : this.BASE; },
  /* çözünürlük: dünya pikseli başına 2 mi 1 mi (G.resize) */
  soft() { return typeof D3 !== 'undefined' && !!D3.renderer && !!D3.renderer.soft; },   // ekran kartı yok, 3B yazılımla çiziliyor
  dense(d3) { const S = G.settings; if (d3 && this.soft()) return false; return d3 && this.on() ? this.lv >= this.FULL : !S.hyRes; },
  lite() { return this.soft() || this.on() && (this.lv <= this.LITE || (G.mobileBusy && !!G.settings.gfxMobile)); },
  shadows() { const s = G.settings.shadows; return this.soft() ? 0 : this.on() && this.lv <= this.MIN ? 0 : s; },
  lights() { const n = GFX.LIGHTS[G.settings.lightN] || 16; return this.on() && this.lv <= this.LITE ? Math.min(n, 8) : n; },
  /* ayarlar uygulanınca: grafik ayarı değiştiyse baştan başla (oyuncunun yeni seçimi hemen görünsün) */
  settings() {
    const S = G.settings, sig = [S.gfxPreset, S.hyRes, S.shadows, S.lightN, S.fpsCap, !!S.gfxMobile].join();
    if (sig === this.sig) return;
    this.sig = sig; this.want = -1; this.lock = false; this.probe = 20000; this.bad = this.good = this.sysN = 0; this.need = [0, 8000, 10000, 24000]; this.w = null;
    this.lv = !S.hyRes || (S.gfxSharp === 1 && this.top() === this.FULL) ? this.FULL : this.BASE;
  },
  set(n, ts, why) { this.want = n; this.note(ts, why); },
  /* karenin başında: çözünürlük değişirse tuvaller çizimden önce yeniden boyutlanır (sonra yapılsa bir kare kararırdı) */
  begin(ts) {
    if (this.want < 0) return;
    const ds = G.ds, up = this.want > this.lv; this.lv = this.want; this.want = -1; this.w = null; this.bad = this.good = 0; this.grace = ts + 1200;
    if (up) this.upT = ts;
    if (this.dense(typeof D3 !== 'undefined' && D3.want3D && D3.want3D()) !== (ds === 2)) G.resize();
  },
  /* her çizilen karenin sonunda: iki saniyelik ölçümler */
  tick(ts) {
    const idle = G.state === 'menu' || G.state === 'play' && (UI.halts() || UI.mapShown());   // dünya zaten duruyor: ölçüm görünmez
    if (!idle) this.idleT = 0; else if (!this.idleT) this.idleT = ts;
    if (idle && this.on() && !Film.on && !Film.handing && ts - this.askT > (this.scr ? 60000 : 0) && ts - this.idleT > (G.state === 'play' ? 700 : 2500)) this.ask(ts);
    if (!this.on() || G.state !== 'play' || UI.halts() || UI.mapShown() || document.hidden || G.wheelOpen || Film.on || Film.handing) { this.w = null; this.grace = ts + 1500; return; }
    if (ts < this.grace || this.want >= 0) return;
    const w = this.w; if (!w || ts - w.last > 1000) { this.w = { t0: ts, last: ts, n: 0, js: 0 }; return; }
    w.last = ts; w.n++; w.js += G.jsMs || 0;
    if (ts - w.t0 < 2000) return;
    this.w = null; this.judge(ts, w.n * 1000 / (ts - w.t0), w.js / w.n, ts - w.t0);
  },
  judge(ts, fps, js, ms) {
    this.fps = fps; this.js = js; this.keep(ts, fps, js);
    // telefonun kısması: yenilemeler 28-40 ms'de düzgün, oyunun işi kareyi doldurmuyor
    const sys = (GFX.FPS[G.settings.fpsCap] || 60) > 34 && this.vs > 28 && this.vs < 40 && this.even >= 0.7 && js < 15;
    if (this.hot) {
      this.tell(); if (this.vs < 25) { this.cool(ts); return; }
      if (ts - this.askT > 180000) this.ask(ts);   // kısma bitti ama yük yenilemeyi 33 ms'de tutuyor olabilir
      this.bad = this.good = 0; return;
    }
    if (sys && !this.lock) { this.bad = this.good = 0; if (++this.sysN >= 2 && ts - this.askT > 2500) this.ask(ts); return; }
    this.sysN = 0;
    if (this.lock) {
      if (fps < 24) { if (++this.bad >= 2 && this.lv > this.MIN) this.set(this.lv - 1, ts, 'yavaş'); return; }
      this.bad = 0;
      if (ts - this.lockT > this.probe && js < 16) { this.lock = false; this.probeT = ts; this.grace = ts + 400; this.note(ts, '60 dene'); }
      return;
    }
    const cap = this.goal(), probing = ts - (this.probeT || -1e9) < 6000;
    if (fps < cap * 0.8) {
      this.good = 0; this.bad += fps < cap * 0.6 ? 2 : 1;
      if (probing) { this.probe = Math.min(180000, this.probe * 1.7); this.hold(ts); return; }
      if (this.bad < 3) return;
      if (ts - this.upT < 30000) this.fail(this.lv);
      if (this.lv > this.MIN) this.set(this.lv - 1, ts, 'yavaş'); else if (cap > 34 && fps < 48) { this.hold(ts); this.set(this.LITE, ts, '30'); }
      this.bad = 0; return;
    }
    if (fps < cap * 0.93) { this.good = 0; this.bad = Math.max(0, this.bad - 1); return; }
    this.bad = 0; this.good += ms;
    if (probing) this.probe = 20000;
    const S = G.settings;
    if (this.lv === this.FULL) { if (S.gfxMobile && S.gfxSharp !== 1 && this.good > 60000) { S.gfxSharp = 1; G.storeSettings(); } return; }   // rahat telefon: bir daha açılışta doğrudan tam çözünürlük
    const up = this.lv + 1;
    if (up <= this.top() && this.good >= this.need[up] && (up < this.FULL || (js < 8 && !this.hot))) this.set(up, ts, 'rahat');
  },
  hold(ts) { this.lock = true; this.lockT = ts; this.bad = this.good = 0; this.w = null; this.note(ts, '30 sabit'); },
  /* kademe tutmadı: bir dahaki deneme gecikir */
  fail(l) { this.need[l] = Math.min(600000, this.need[l] * 2.5); if (l === this.FULL && G.settings.gfxSharp === 1) { delete G.settings.gfxSharp; G.storeSettings(); } },

  /* ---------------- ölçüm kaydı (kare hızı göstergesine dokununca kopyalanır) ---------------- */
  note(ts, why) { this.push([Math.round(ts / 1000), '*' + why, this.want >= 0 ? this.want : this.lv]); },
  keep(ts, fps, js) {
    if (ts - (this.kT || -1e9) < 9000) return;
    this.kT = ts; const D = typeof D3 !== 'undefined' && D3.renderer;
    this.push([Math.round(ts / 1000), Math.round(fps), +js.toFixed(1), Math.round(1000 / (this.vs || 16.7)) + '/' + (this.scr ? Math.round(1000 / this.scr) : '?'), this.lv, G.canvas.width, D ? D.stats.draws : 0, G.ents.length, G.mobileBusy ? 1 : 0]);
  },
  push(r) { this.log.push(r); if (this.log.length > 400) this.log.shift(); },
  report() {
    const S = G.settings, g = typeof D3 !== 'undefined' && D3.renderer && D3.renderer.gl;
    return [`FE ${document.lastModified} ${innerWidth}x${innerHeight}@${window.devicePixelRatio || 1} ${(navigator.userAgent.match(/(iPhone OS [\d_]+|Android [\d.]+|Version\/[\d.]+)/g) || []).join(' ')}`,
      `ayar ${S.gfxPreset} hy${S.hyRes} sinir${S.fpsCap} oto${S.gfxMobile ? 1 : 0} dogrudan${typeof D3 !== 'undefined' && D3.state.direct ? 1 : 0} gl${g ? 1 : 0}`,
      ...[...((typeof D3 !== 'undefined' && D3.faults) || [])].map(([k, q]) => `hata x${q.n} ${k} @ ${q.at}`), 'sn;fps;js;yenileme/bos;kademe;en;cizim;canli;yogun', ...this.log.map(r => r.join(';'))].join('\n');
  },
};

/* =========================================================
   Arka plan işlerinin ortak kare payı
   Sahne akışı, yeni kişi ve at modelleri, radarın zemini ve harita resmi karenin boş kalan süresinde kurulur. Eskiden her birinin
   kendi bütçesi vardı; ikisi üçü aynı kareye denk gelince kare taşıyordu. Şimdi hepsi aynı paydan harcar: karenin asıl işi
   (oyun, çizim) düşüldükten sonra kalan süre. Eksikliği görünen iş önce gelir: kurulacak blok ya da model varken harita resmi bekler
   (ama en çok sekiz kare). Uzun kareler nedeniyle birlikte kaydedilir (report; hata ayıklama panelinde).
   ========================================================= */
const BgWork = {
  left: 4, used: 0, core: 6, held: 0, need: false,
  slow: [], u: 0, i: 0, d: 0, last: 0, mesh: 0,
  /* Karenin başında: önceki karenin asıl işi yumuşatılır, bu karenin payı bulunur */
  begin(js, fm) {
    const c = Math.max(0, js - this.used); this.core += (Math.min(c, 40) - this.core) * 0.12;
    this.used = 0; this.mesh = 0; this.left = clamp((fm || 16.7) * 0.82 - this.core, 1, (fm || 16.7) * 0.5);
  },
  spend(ms) { this.used += ms; },
  /* Görünmeyen iş (harita resmi) bu kare en çok ms harcayabilir mi; 0: beklesin */
  idle(ms) {
    const r = this.left - this.used;
    if ((this.need || r < 0.6) && ++this.held < 8) return 0;
    this.held = 0; return clamp(r * 0.6, 0.4, ms);
  },
  /* Görünen iş: en az min, en çok max */
  room(min, max) { return clamp(this.left - this.used, min, max); },
  /* Uzun kare: ekranın aralığını bir buçuk kat aşan her kare, süresinin dökümüyle (oyun, arayüz, çizim; kalanı ekran kartı ya da sistem) */
  note(gap, js) {
    const vs = Pace.vs || 16.7; if (gap < vs * 1.55 || gap > 900 || G.state !== 'play') return;
    const P = G.player, t = P && G.world.townAt(P.x, P.y, 60), st = typeof D3 !== 'undefined' && D3.stream ? D3.stream.stats || {} : {};
    this.slow.push([Math.round(performance.now() / 1000), gap.toFixed(0), js.toFixed(1), this.u.toFixed(1), this.i.toFixed(1), this.d.toFixed(1), (st.ms || 0).toFixed(1), st.pend || 0, this.mesh.toFixed(1), G.ents.length, t ? t.id : '-', P && P.riding ? P.riding.kind : '-'].join(';')); if (this.slow.length > 240) this.slow.shift();
  },
  report() {
    const S = G.settings, r = typeof D3 !== 'undefined' && D3.renderer && D3.renderer.gl, x = r && r.getExtension('WEBGL_debug_renderer_info');
    return [`FE ${document.lastModified} ${innerWidth}x${innerHeight}@${window.devicePixelRatio || 1} ekran ${(Pace.vs || 0).toFixed(1)}ms ayar ${S.gfxPreset} hy${S.hyRes} golge${S.shadows} isik${S.lightN} sinir${S.fpsCap}`, x ? String(r.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0, 90) : '',
      `asil ${this.core.toFixed(1)}ms`, 'sn;aralik;js;oyun;arayuz;cizim;akis;bekleyen;model;canli;yer;binek', ...this.slow].join('\n');
  },
};
