'use strict';
/* ==========================================================
   FRONTIER'S END — ses (WebAudio): efektler, ortam, müzik, konuşma
   Karışım: her olay bir kanala gider (silah/foley, ortam, arayüz, müzik,
   konuşma); kanallar ortak bir yapıştırıcı kompresörden ve en sonda bir
   sınırlayıcıdan geçer. Dünyadaki sesler konumlarına göre sağa-sola
   yerleşir, uzaklıkla kısılır ve tizlerini yitirir, duvar arkasından
   boğuk gelir; bulunulan yerin yankısı (oda, saloon, sokak, kanyon,
   orman, açık ova, maden) üzerlerine eklenir. Silah sesi ve konuşma
   müziği ve ortamı kısar (ducking).
   Ses dosyaları audio/sfx/ altındadır (manifest.json, tools/sfx-manifest.js
   yazar); bir olayın dosyası yoksa ya da tarayıcı çözemiyorsa prosedürel
   sese düşülür.
   Konuşmalar audio/vo/<dil>/<anahtar>.ogg|mp3 (bkz. voiceKey).
   ========================================================== */

const Audio_ = {
  ctx: null, master: null, sfx: null, music: null, amb: null,
  noise: null, plucks: new Map(),
  vol: { master: 0.7, sfx: 0.7, music: 0.4, amb: 0.5, voice: 0.85 },
  loops: {},
  seq: null,

  /* Ses bağlamını açılışta önceden kur: ilk bağlam ses aygıtını başlattığı için 40-60 ms sürer; ilk tuşta kurulursa menü o
     an takılır. Tarayıcı sesi kullanıcı etkileşimine dek açmazsa bağlam askıda bekler, ilk tuşta (unlock) sürdürülür.
     this.ctx yalnızca unlock'ta atanır: ondan önce hiçbir ses kurulmaz (askıdaki bağlamda birikip birden çalmasın). */
  prewarm() {
    if (this.ctx || this._pre) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this._pre = new AC(); } catch (e) { this._pre = null; }
  },
  resumeContext() {
    const c = this.ctx;
    if (!c || (c.state !== 'suspended' && c.state !== 'interrupted')) return;
    // Telefon tekrar öne geldiğinde izin ilk hareketin sonunda verilebilir.
    try { c.resume()?.catch(() => {}); } catch (_) {}
  },
  unlock() {
    if (this.ctx) { this.resumeContext(); this.kickTracks(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const pre = this._pre; this._pre = null;
    try { this.ctx = pre && pre.state !== 'closed' ? pre : new AC(); } catch (e) { return; }
    this.resumeContext();
    const c = this.ctx;
    // son katman: tepe sınırlayıcı (bozulmayı önler) → ana ses
    this.master = c.createGain();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    this.master.connect(lim); lim.connect(c.destination);
    this.limiter = lim;
    // yapıştırıcı kompresör: efekt, ortam ve prosedürel müzik birlikte nefes alır
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.25;
    comp.connect(this.master);
    this.glue = comp;
    this.sfx = c.createGain(); this.sfx.connect(comp);
    // ortam ve müzik kısma (ducking) düğümlerinden geçer
    this.duckAmb = c.createGain(); this.duckAmb.connect(comp);
    this.duckMus = c.createGain(); this.duckMus.connect(comp);
    this.music = c.createGain(); this.music.connect(this.duckMus);
    // ortam: içerideyken yağmur ve rüzgâr duvarın ardından boğuk duyulur
    this.ambLP = c.createBiquadFilter(); this.ambLP.type = 'lowpass'; this.ambLP.frequency.value = 20000; this.ambLP.Q.value = 0.4;
    this.ambLP.connect(this.duckAmb);
    this.amb = c.createGain(); this.amb.connect(this.ambLP);
    this.duckRec = c.createGain(); this.duckRec.connect(this.master);
    this.rec = c.createGain(); this.rec.connect(this.duckRec); // kayıtlı müzik (kompresörsüz)
    this.uiBus = c.createGain(); this.uiBus.connect(this.master);
    this.voiceBus = c.createGain(); this.voiceBus.connect(this.master);
    this.buildReverb();
    this.loadBank();
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.startLoops();
    if (this.pendingMusic) { const m = this.pendingMusic; this.pendingMusic = null; this.playSeq(m); }
  },
  applyVolumes() {
    // Sabit seviyede çalan parçalar applyTrack'in erken dönüşüne takılmasın.
    if (this.tr) for (const t of Object.values(this.tr)) if (!t.routed) this.applyDirectVolume(t);
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.sfx.gain.value = this.vol.sfx;
    this.music.gain.value = this.vol.music * 0.55;
    this.amb.gain.value = this.vol.amb;
    this.rec.gain.value = this.vol.music;
    if (this.uiBus) this.uiBus.gain.value = this.vol.sfx * 0.9;
    if (this.voiceBus) this.voiceBus.gain.value = this.vol.voice === undefined ? 0.85 : this.vol.voice;
    if (this.revSends) {
      this.revSends.sfx.gain.value = this.sfx.gain.value;
      this.revSends.amb.gain.value = this.amb.gain.value;
      this.revSends.music.gain.value = this.music.gain.value;
      this.revSends.voice.gain.value = this.voiceBus.gain.value;
    }
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  env(g, t, a, peak, dcy) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  },
  noiseSrc() { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; return s; },

  SPEED: 5200,   // sesin hızı (piksel/sn): uzaktaki atış ve patlama önce görülür, sonra duyulur
  /* kind: pistol | repeater | rifle | shotgun | bow; x, y verilirse konumlu (uzaklık, yön, yankı) */
  shot(kind = 'pistol', v = 1, x, y) {
    if (!this.ctx || v < 0.02) return;
    const L0 = this.listener(), d0 = x !== undefined && L0 ? Math.hypot(x - L0.x, y - L0.y) : 0, when = d0 / this.SPEED;
    // uzaktaki atış yakındakinin kısılmışı değildir: çatırtısı ölmüş, yankısı kalmış ayrı bir kayıt çalar
    if (kind !== 'bow' && d0 > 620 && this.has('gun_far')) { this.play('gun_far', { vol: v * (kind === 'rifle' || kind === 'shotgun' ? 1.15 : 0.9), x, y, when, rate: kind === 'rifle' ? 0.9 : kind === 'shotgun' ? 0.82 : 1.05 }); return; }
    if (this.play('gun_' + kind, { vol: v, x, y, when }) || (kind === 'repeater' && this.play('gun_pistol', { vol: v, x, y, rate: 0.92, when }))) {
      // açık havada atışın ardından ovadan, kanyondan dönen uzun kuyruk (kapalı yerde yok)
      const tail = { open: 0.22, street: 0.16, canyon: 0.5, forest: 0.18 }[this.revName];
      if (kind !== 'bow' && tail && !this.listenerIn) this.play('gun_far', { vol: v * tail, x, y, when: when + (this.revName === 'canyon' ? 0.34 : 0.16), rate: 0.86, muffle: 2600 });
      // yakındaki silah sesi ortamı ve müziği bir an bastırır
      const L = this.listener(), d = x !== undefined && L ? Math.hypot(x - L.x, y - L.y) : 0;
      if (kind !== 'bow' && d < 500) this.duck(0.5 * (1 - d / 500) * v, 0.15, 1.6);
      return;
    }
    if (kind === 'repeater') kind = 'pistol';
    let far = 0;
    if (x !== undefined) { const L = this.listener(); if (L) { const dd = Math.hypot(x - L.x, y - L.y); v *= Math.max(0.1, 1 - dd / 900); far = clamp(dd / 700, 0, 1); } }
    const c = this.ctx, t = c.currentTime, out = c.createGain();
    // uzaktaki atış tizini yitirir
    const air = c.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 9000 - far * 6500;
    out.connect(air); air.connect(this.sfx);
    if (this.revIn) { const sg = c.createGain(); sg.gain.value = 0.35 + far * 0.4; air.connect(sg); sg.connect(this.revSends.sfx); }
    const burst = (type, freq, q, a, peak, dcy, rate = 1, off = 0) => {
      const n = this.noiseSrc(); n.playbackRate.value = rate;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
      const g = c.createGain(); this.env(g, t + off, a, peak, dcy);
      n.connect(f); f.connect(g); g.connect(out); n.start(t + off, Math.random() * 1.5); n.stop(t + off + a + dcy + 0.05);
    };
    if (kind === 'bow') {
      // kirişin tok "tunk"u ve okun hışırtısı
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.12);
      const og = c.createGain(); this.env(og, t, 0.003, 0.16 * v, 0.14); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.2);
      burst('bandpass', 2600, 1.2, 0.02, 0.05 * v, 0.16, 1, 0.02);
      return;
    }
    const P = { pistol: { crack: 3200, body: 1100, boom: 120, tail: 0.45, k: 2.3 }, rifle: { crack: 2600, body: 850, boom: 95, tail: 0.75, k: 2.5 }, shotgun: { crack: 1900, body: 650, boom: 80, tail: 0.6, k: 2.6 } }[kind] || { crack: 3200, body: 1100, boom: 120, tail: 0.45, k: 2.3 };
    v *= P.k;
    // 1) çatırtı: çok kısa, tiz patlama
    burst('highpass', P.crack, 0.7, 0.0008, 0.5 * v * (1 - far * 0.7), 0.025);
    // 2) gövde: barutun orta frekanslı "pat"ı
    burst('bandpass', P.body, 0.9, 0.001, 0.55 * v, 0.09, 0.8);
    // 3) gümbürtü: göğse vuran alçak darbe
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(P.boom, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    const og = c.createGain(); this.env(og, t, 0.002, 0.5 * v, 0.24); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.3);
    // 4) kuyruk: açık havada yuvarlanan, koyu yankı
    burst('lowpass', 700, 0.5, 0.02, 0.16 * v, P.tail, 0.5, 0.01);
    const L = this.listener(), dd = x !== undefined && L ? Math.hypot(x - L.x, y - L.y) : 0;
    if (dd < 500) this.duck(0.35 * (1 - dd / 500) * v, 0.12, 1.4);
  },
  boom(v = 1, x, y) {
    if (!this.ctx) return;
    const L = this.listener(), when = x !== undefined && L ? Math.hypot(x - L.x, y - L.y) / this.SPEED : 0;
    if (this.play('explosion', { vol: x !== undefined ? 1 : v, x, y, when })) { this.play('debris', { vol: v, x, y, when: when + 0.45 }); this.duck(0.7 * v, 0.4, 2.5); return; }
    const c = this.ctx, t = c.currentTime;
    const n = this.noiseSrc(); n.playbackRate.value = 0.4;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const g = c.createGain(); n.connect(f); f.connect(g); g.connect(this.sfx);
    if (this.revIn) { const sg = c.createGain(); sg.gain.value = 0.4; g.connect(sg); sg.connect(this.revSends.sfx); }
    this.env(g, t, 0.005, 0.8 * v, 1.6); n.start(t); n.stop(t + 1.8);
    const o = c.createOscillator(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.6);
    const og = c.createGain(); this.env(og, t, 0.004, 0.7 * v, 0.7); o.connect(og); og.connect(this.sfx); o.start(t); o.stop(t + 0.8);
    this.duck(0.6 * v, 0.3, 2.2);
  },
  thunder() {
    if (!this.ctx) return;
    if (this.play('thunder', { when: 0.3 + Math.random() * 1.2, vol: 0.8 + Math.random() * 0.3 })) return;
    const c = this.ctx, t = c.currentTime + 0.3 + Math.random() * 1.2;
    const n = this.noiseSrc(); n.playbackRate.value = 0.25;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    const g = c.createGain(); n.connect(f); f.connect(g); g.connect(this.amb);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    n.start(t); n.stop(t + 3.6);
  },
  tone(freq, dur, type = 'sine', v = 0.2, bus, when = 0, slide) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    // kare ve testere dalgasının sert üst harmonikleri kırpılır: bip yerine yumuşak bir tını
    const harsh = type === 'square' || type === 'sawtooth';
    const g = c.createGain(); this.env(g, t, 0.01, harsh ? v * 0.65 : v, dur);
    if (harsh) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(3200, Math.max(freq, slide || 0) * 2.2); f.Q.value = 0.5;
      o.connect(f); f.connect(g);
    } else o.connect(g);
    g.connect(bus || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  },
  thud(v = 0.6, x, y) {
    if (!this.ctx) return;
    if (this.play('thud', { vol: v * 1.4, x, y })) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.12);
    const g = c.createGain(); this.env(g, t, 0.003, v, 0.14);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.2);
    const n = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900;
    const ng = c.createGain(); this.env(ng, t, 0.002, v * 0.4, 0.06); n.connect(f); f.connect(ng); ng.connect(this.sfx); n.start(t); n.stop(t + 0.1);
  },
  /* Kalp atışı (düşük sağlık): "lub" daha dolgun, "dub" daha kısa ve tiz */
  heart(v = 0.3, dub) {
    if (!this.ctx) return;
    if (this.has('heart')) { if (!dub) this.play('heart', { vol: v * 2.2 }); return; }   // kayıtta iki vuruş birlikte
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(dub ? 78 : 64, t); o.frequency.exponentialRampToValueAtTime(dub ? 46 : 36, t + 0.12);
    const g = c.createGain(); this.env(g, t, 0.006, v, dub ? 0.1 : 0.16);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.26);
  },
  /* Öğürme (zehir): gırtlaktan gelen kısa, boğuk bir "ıhk"; alçak testere dalgası ve süzülmüş gürültü */
  retch(v = 0.2, when = 0) {
    if (!this.ctx) return;
    if (this.play('retch', { vol: v * 4, when })) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(72, t + 0.24);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
    f.frequency.setValueAtTime(540, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.24);
    const g = c.createGain(); this.env(g, t, 0.025, v, 0.22);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.32);
    const n = this.noiseSrc(); const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 760; nf.Q.value = 1.4;
    const ng = c.createGain(); this.env(ng, t + 0.03, 0.012, v * 0.45, 0.17);
    n.connect(nf); nf.connect(ng); ng.connect(this.sfx); n.start(t, Math.random()); n.stop(t + 0.3);
  },
  /* ayak sesi / toynak: zemin konumdan bulunur (kum, çimen, taş, tahta, çamur, kar, su, toprak) */
  step(v = 0.08, hoof, x, y) {
    if (!this.ctx) return;
    const L = this.listener();
    const px = x !== undefined ? x : L ? L.x : 0, py = y !== undefined ? y : L ? L.y : 0;
    const pre = hoof ? 'hoof_' : 'step_', nm = this.has(pre + this.surface(px, py)) ? pre + this.surface(px, py) : pre + 'dirt';
    if (this.play(nm, { vol: Math.min(1.6, v * (hoof ? 9 : 12)), x: x !== undefined ? x : undefined, y })) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hoof ? 500 : 1400; f.Q.value = hoof ? 3 : 1;
    const g = c.createGain(); this.env(g, t, 0.002, v, hoof ? 0.07 : 0.05);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t, Math.random()); n.stop(t + 0.1);
  },
  ui(kind) {
    if (!this.ctx) return;
    const U = { move: 'ui_move', ok: 'ui_ok', back: 'ui_back', error: 'ui_error', cash: 'coins', pick: 'ui_pick' };
    if (U[kind] && this.play(U[kind])) return;
    if (kind === 'move') this.tone(880, 0.05, 'triangle', 0.05);
    else if (kind === 'ok') { this.tone(660, 0.08, 'triangle', 0.08); this.tone(990, 0.1, 'triangle', 0.06, null, 0.05); }
    else if (kind === 'back') this.tone(440, 0.08, 'triangle', 0.06, null, 0, 330);
    else if (kind === 'error') this.tone(180, 0.2, 'square', 0.05);
    else if (kind === 'cash') { this.tone(1568, 0.1, 'triangle', 0.035, this.uiBus); this.tone(2093, 0.22, 'sine', 0.03, this.uiBus, 0.07); }
    else if (kind === 'pick') this.tone(1200, 0.06, 'sine', 0.08, null, 0, 1600);
  },
  /* tok, sade bir "tak" (tahta vuruşu gibi): bölüm bitiş kartı (js/scenario.js) */
  tok() {
    if (!this.ctx) return;
    if (this.play('ui_tok')) return;
    const c = this.ctx, t = c.currentTime, B = this.uiBus || this.sfx;
    this.tone(196, 0.16, 'triangle', 0.11, this.uiBus, 0, 110);
    this.tone(392, 0.07, 'sine', 0.03, this.uiBus, 0.004, 300);
    const n = this.noiseSrc(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 1.6;
    const g = c.createGain(); this.env(g, t, 0.002, 0.05, 0.03);
    n.connect(f); f.connect(g); g.connect(B); n.start(t, Math.random()); n.stop(t + 0.06);
  },
  chime() {
    if (!this.ctx) return;
    if (this.play('chime')) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.05, this.uiBus, i * 0.09));
    [1047, 1319].forEach((f, i) => this.tone(f, 1.2, 'sine', 0.02, this.uiBus, 0.4 + i * 0.1));
  },
  discover() {
    if (!this.ctx) return;
    if (this.play('discover')) return;
    [220, 330, 440].forEach((f, i) => this.pluck(f, 0.12, i * 0.12, this.uiBus));
    this.pluck(554, 0.1, 0.42, this.uiBus);
  },
  whistle() {
    if (!this.ctx) return;
    if (this.play('whistle')) return;
    this.tone(1500, 0.18, 'sine', 0.12, null, 0, 2300);
    this.tone(2300, 0.3, 'sine', 0.12, null, 0.22, 1700);
  },
  neigh(x, y) {
    if (!this.ctx) return;
    if (this.play('horse_neigh', { x, y })) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(900, t + 0.15); o.frequency.linearRampToValueAtTime(500, t + 0.8);
    const lfo = c.createOscillator(); lfo.frequency.value = 22; const lg = c.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 2;
    const g = c.createGain(); this.env(g, t, 0.05, 0.08, 0.8);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); lfo.start(t); o.stop(t + 0.9); lfo.stop(t + 0.9);
  },
  growl(type, x, y) {
    if (!this.ctx) return;
    if (this.play(type === 'bear' ? 'growl_bear' : type === 'cougar' ? 'cougar' : 'growl', { x, y })) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.noiseSrc(); n.playbackRate.value = 0.3;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 220; f.Q.value = 4;
    const g = c.createGain(); this.env(g, t, 0.05, 0.35, 0.7);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t); n.stop(t + 0.8);
  },
  train(x, y) {
    if (!this.ctx) return;
    if (this.play('train_whistle', { x, y })) return;   // yürüyen trenin sesi: trainTick
    [0, 0.05].forEach(w => { this.tone(370, 1.2, 'sawtooth', 0.03, this.amb, w); this.tone(466, 1.2, 'sawtooth', 0.03, this.amb, w); this.tone(554, 1.2, 'sawtooth', 0.025, this.amb, w); });
  },

  harmonica() {
    if (!this.ctx) return 0;
    this.want('harmonica');
    const V = this.play('harmonica', { bus: 'sfx', rev: 0.8 });
    if (V) { this.duck(0.5, V.src.buffer.duration * 0.8, 2, 'mus'); return V.src.buffer.duration; }
    const A = 220, n = s => A * Math.pow(2, s / 12);
    const riff = [[7, 0.3], [10, 0.3], [12, 0.6], [10, 0.3], [7, 0.3], [5, 0.6], [3, 0.3], [5, 0.3], [7, 0.9], [0, 0.3], [3, 0.3], [5, 0.3], [7, 0.3], [10, 0.6], [7, 1.2]];
    let t = 0;
    for (const [sm, d] of riff) {
      const c = this.ctx, st = c.currentTime + t;
      for (const [mul, typ, v] of [[1, 'square', 0.025], [2, 'sine', 0.02]]) {
        const o = c.createOscillator(); o.type = typ; o.frequency.setValueAtTime(n(sm) * mul * 0.985, st); o.frequency.linearRampToValueAtTime(n(sm) * mul, st + 0.06);
        const lfo = c.createOscillator(); lfo.frequency.value = 6; const lg = c.createGain(); lg.gain.value = n(sm) * 0.01; lfo.connect(lg); lg.connect(o.frequency);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(v * 3, st + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, st + d * 0.95);
        o.connect(f); f.connect(g); g.connect(this.music); o.start(st); lfo.start(st); o.stop(st + d); lfo.stop(st + d);
      }
      t += d * 0.9;
    }
    return t;
  },
  /* Karplus-Strong gitar teli */
  pluckBuf(freq) {
    const k = Math.round(freq);
    if (this.plucks.has(k)) return this.plucks.get(k);
    const sr = this.ctx.sampleRate, len = Math.floor(sr * 2.2), N = Math.max(2, Math.round(sr / freq));
    const buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (let i = N; i < len; i++) d[i] = (d[i - N] + d[i - N + 1 < i ? i - N + 1 : i - N]) * 0.4985;
    this.plucks.set(k, buf);
    return buf;
  },
  pluck(freq, v = 0.3, when = 0, bus) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource(); s.buffer = this.pluckBuf(freq);
    const g = this.ctx.createGain(); g.gain.value = v;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200;
    s.connect(f); f.connect(g); g.connect(bus || this.sfx); s.start(t);
  },

  /* ---- Ortam döngüleri ---- */
  startLoops() {
    const c = this.ctx;
    const mk = (type, freq, q) => {
      const n = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.amb); n.start();
      return { g, f };
    };
    this.loops.rain = mk('bandpass', 2600, 0.45);
    this.loops.wind = mk('bandpass', 420, 0.8);
    this.loops.fire = mk('bandpass', 2400, 0.5);
    this.loops.water = mk('bandpass', 700, 0.6);
    this.loops.gallop = mk('lowpass', 300);
  },
  /* oyunda kamp ateşinin çıtırtısı (ateşin dibinde; uzaklaştıkça azalır): örnekli döngü bu düzeyde, LOOPGAIN.fire ile.
     Sinematik sahnelerin ateşi kendi düzeyiyle çalar (CINE_LOOPS) */
  FIRE_AMB: 0.05,
  /* ortam döngüsü seviyesi: örnekli döngü hazırsa o çalar, prosedürel olan susar */
  LOOPGAIN: { wind: 0.95, rain: 1.6, fire: 3.9, water: 2.0, crickets: 1.28, crowd: 0.5, storm: 1.2, meadow: 1, forest: 1, ocean: 1.3, frogs: 1, cave: 1, roof: 1.2, train: 1 },
  /* döngüye özel süzgeç: kasaba uğultusu uzaktan, duvar ardından gelir gibi boğuk (sözler seçilmez) */
  LOOPFILT: { crowd: { type: 'lowpass', f: 620, q: 0.5 } },
  setLoop(name, v) {
    if (!this.sloops[name]) { if (v > 0.002) this.want(this.LOOPMAP[name]); if (!this.loops[name]) return; }
    const S = this.sloops && this.sloops[name], L = this.loops[name], t = this.ctx.currentTime;
    if (S) { S.g.gain.setTargetAtTime(v * (this.LOOPGAIN[name] || 1), t, 0.6); if (L) L.g.gain.setTargetAtTime(0, t, 0.2); return; }
    if (L) L.g.gain.setTargetAtTime(v, t, 0.4);
  },
  ambientTick(env) {
    if (!this.ctx || this.cineL) return;   // sinematik sürerken ortamı sahne belirler
    if (!this.asked.harmonica && G.player && G.player.has && G.player.has('harmonica')) this.want('harmonica');   // çalınacağı an hazır olsun
    const out = !env.indoor, dry = clamp(1 - env.rain * 1.7, 0, 1), calm = clamp(1.35 - env.wind, 0.2, 1), day = env.night ? 0 : 1, wild = env.town ? 0.25 : 1, roof = env.indoor && this.sloops.roof ? 1 : 0;
    this.setLoop('rain', env.rain * (this.sloops.rain ? 0.35 : 0.075) * (roof ? 0.25 : 1));
    this.setLoop('roof', roof ? env.rain * 0.3 : 0);   // içerideyken yağmur damda duyulur
    this.setLoop('wind', env.wind * 0.3);
    this.setLoop('fire', env.fire * (this.sloops.fire ? this.FIRE_AMB : this.FIRE_AMB * 0.5));
    this.setLoop('water', env.water * (env.sea ? 0 : 0.12));
    this.setLoop('ocean', env.sea ? env.sea * 0.2 : 0);
    this.loops.wind.f.frequency.setTargetAtTime(300 + Math.sin(this.ctx.currentTime * 0.3) * 150, this.ctx.currentTime, 1);
    this.setLoop('storm', env.storm ? 0.25 : Math.max(0, env.wind - 0.5) * 0.3);
    this.setLoop('crickets', env.night && out && env.rain < 0.3 && !env.cold ? 0.14 * env.nature : 0);
    this.setLoop('frogs', env.night && out && env.swamp ? 0.13 * dry : 0);
    // gündüzün yatağı: çayırda böcek ve kuş, ormanda kuş; kar üstünde ve yağmurda susar
    this.setLoop('meadow', out && !env.cold && !env.forest ? day * 0.11 * dry * calm * wild * (env.nature > 0.5 ? 1 : 0.55) : 0);
    this.setLoop('forest', out && env.forest ? day * 0.13 * dry * calm * wild : 0);
    this.setLoop('crowd', env.town && !env.night ? 0.1 : env.town ? 0.04 : 0);
    this.setLoop('cave', env.cave ? 0.16 : 0);
    // örnekli tekil ortam sesleri: kuşlar, baykuş, şahin, kurt ve çakal ulumaları (dosyası olan çalar)
    const L = this.listener(), far = (r) => L ? { x: L.x + (Math.random() * 2 - 1) * r, y: L.y + (Math.random() * 2 - 1) * r } : {};
    if (env.night && !env.indoor && Math.random() < 0.004 * env.nature) this.play('owl', far(800));
    if (!env.night && !env.town && Math.random() < 0.002) this.play('hawk', far(900));
    if (env.night && !env.wolves && !env.town && Math.random() < 0.003) this.play('coyote_howl', far(1500));
    // yerin sesleri: sabah horoz, kasabada ve çiftlikte uzaktan köpek, çiftlikte inek, harabede karga, kasabada saat başı çan
    const h = env.hour || 0, home = env.town || env.farm;
    if (out && home && h > 4.6 && h < 7.5 && Math.random() < 0.012) this.play('rooster', far(700));
    if (out && home && Math.random() < (env.night ? 0.0022 : 0.0012)) this.play('dog', far(1100));
    if (out && env.farm && !env.night && Math.random() < 0.003) this.play('cow', far(600));
    if (out && env.ghost && !env.night && Math.random() < 0.006) this.play('crow', far(500));
    if (env.town && env.bell && Math.floor(h) !== this._bellH) { if (this._bellH !== undefined && h % 1 < 0.2 && h >= 7 && h < 22) this.play('church_bell', Object.assign({ vol: out ? 1 : 0.5 }, env.bell)); this._bellH = Math.floor(h); }
    // cırcır böcekleri ve kuşlar (dosyası yoksa prosedürel)
    if (!this.sloops.crickets && env.night && Math.random() < 0.08 * env.nature) {
      const f = 4200 + Math.random() * 600;
      for (let k = 0; k < 3; k++) this.tone(f, 0.03, 'sine', 0.018, this.amb, k * 0.06);
    }
    if (!env.night && Math.random() < 0.03 * env.nature && env.rain < 0.2 && !(env.indoor && this.has('bird')) && !this.play('bird', far(500))) {
      const f = 2000 + Math.random() * 1800;
      this.tone(f, 0.12, 'sine', 0.025, this.amb, 0, f * (Math.random() < 0.5 ? 1.4 : 0.7));
      if (Math.random() < 0.5) this.tone(f * 1.2, 0.1, 'sine', 0.02, this.amb, 0.15, f);
    }
    if (env.night && env.wolves && Math.random() < 0.004 && !this.play('wolf_howl', far(1600))) {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(400, t); o.frequency.linearRampToValueAtTime(700, t + 0.6); o.frequency.linearRampToValueAtTime(600, t + 2); o.frequency.linearRampToValueAtTime(380, t + 2.8);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
      o.connect(g); g.connect(this.amb); o.start(t); o.stop(t + 3);
    }
  },

  /* ---- Müzik ----
     menu: ana menünün kendi parçası (FILES.menu, döngü); oyuna geçince söner. explore: tema (FILES.theme) -> sessizlik ->
     prosedürel gitar -> sessizlik ... Açılış filminin sonunda giren tema oyunda da sürer.
     death: prosedürel ağıt. Dosya yüklenemezse prosedürel müziğe düşülür. */
  playMusic(name) {
    if (this.mode === name) return;
    this.mode = name;
    this.stopSeq();
    const th = this.tr && this.tr.theme; if (th) { th.held = false; if (name === 'menu' && !th.busy) th.el.dataset.src = ''; }   // menüde parça baştan başlar
    if (name === 'menu') { if (this.themeOk()) this.phase = { k: 'theme', loop: true, src: this.FILES.menu }; else this.playSeq('menu'); }
    else if (name === 'explore') {
      // filmden gelen tema çalıyorsa kesme: bitene kadar devam etsin (menünün parçası ise söner)
      if (th && th.busy && !th.failed && th.el.dataset.src !== this.FILES.menu) { th.el.loop = false; this.phase = { k: 'theme', started: true }; }
      else this.phase = { k: 'quiet', until: this.clock + 25 };
    }
    else { this.phase = null; this.playSeq(name); }
  },
  stopMusic() { this.mode = null; this.phase = null; this.stopSeq(); },
  themeOk() { return !(this.tr && this.tr.theme && this.tr.theme.failed); },

  /* ---- Kayıtlı ses dosyaları: HTMLAudio ile akış (belleğe açılmaz), http'de WebAudio'dan geçer ---- */
  FILES: { menu: 'audio/menu-theme.mp3', theme: 'audio/main-theme.mp3', piano: ['audio/saloon-piano-1.mp3', 'audio/saloon-piano-2.mp3', 'audio/saloon-piano-3.mp3'] },
  GAIN: { menu: 0.45, theme: 0.8, themePlay: 0.42, piano: 0.85 },   // menü parçası 5 dB yüksek kayıtlı: temayla aynı duyulur; oyun sırasında tema daha kısık
  clock: 0, tr: null, pianoLevel: 0, pianoMuffle: 1, pianoHold: 0,
  track(key, lowpass) {
    this.tr = this.tr || {};
    if (this.tr[key]) return this.tr[key];
    const el = new window.Audio();
    el.preload = 'none';
    const t = { el, key, vol: 0, fade: 0, target: 0, gain: null, filter: null, routed: false, failed: false, busy: false };
    this.trackOn(t);
    if (this.ctx && /^https?:$/.test(location.protocol)) {
      try {
        const src = this.ctx.createMediaElementSource(el);
        let node = src;
        if (lowpass) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000; f.Q.value = 0.5; src.connect(f); node = f; t.filter = f; }
        const g = this.ctx.createGain(); g.gain.value = 0; node.connect(g); g.connect(this.rec);
        t.gain = g; t.routed = true;
        if (this.fixedVol()) { t.an = this.ctx.createAnalyser(); t.an.fftSize = 2048; src.connect(t.an); }
      } catch (e) { t.routed = false; }
    }
    this.tr[key] = t;
    return t;
  },
  trackOn(t) {
    const el = t.el, me = (f) => () => { if (t.el === el) f(); };   // yerine çözülmüş parça geçtiyse eski öğe dinlenmez
    el.addEventListener('error', me(() => { t.failed = true; t.busy = false; }));
    el.addEventListener('ended', me(() => { t.busy = false; if (t.onEnd) t.onEnd(); }));
  },
  /* iPhone ve iPad'de öğenin kendi ses düzeyi salt okunurdur: ses ayarı yalnız kazanç düğümünden geçen sese işler */
  fixedVol() {
    if (this._fix === undefined) { const a = new window.Audio(); try { a.volume = 0.5; } catch (e) {} this._fix = Math.abs(a.volume - 0.5) > 0.01; }
    return this._fix;
  },
  /* Öyle bir telefonda çalan parçanın sesi düğümlere hiç ulaşmıyorsa (Safari'nin bazı sürümlerinde parça ayardan bağımsız çalar ya da
     hiç duyulmaz) parça çözülüp bağlamın içinden çalınır. Dosyalarda tam sessizlik yoktur: üç saniyelik sıfır yeterli kanıttır */
  trackWatch(t, dt) {
    if (!t.an || t.el.paused || !t.busy || this.ctx.state !== 'running') { t.dead = 0; return; }
    if ((t.wt = (t.wt || 0) + dt) < 0.5) return;
    const d = t.wt, c = t.el.currentTime, go = c !== t.lastC; t.wt = 0; t.lastC = c; if (!go) return;
    const b = this._watch || (this._watch = new Float32Array(2048)); t.an.getFloatTimeDomainData(b);
    t.dead = b.some(v => v !== 0) ? 0 : (t.dead || 0) + d;
    if (t.dead < 3) return;
    const old = t.el, src = old.dataset.src; t.an = null; t.el = new BufEl(this, t.filter || t.gain); t.el.loop = old.loop; this.trackOn(t);
    old.pause(); old.removeAttribute('src'); try { old.load(); } catch (e) {}
    this.startEl(t, src, c);
  },
  startEl(t, src, offset) {
    const el = t.el;
    if (src && el.dataset.src !== src) { el.dataset.src = src; el.src = src; }
    t.busy = true;
    if (offset) {
      const seek = () => { try { el.currentTime = Math.min(offset, (el.duration || offset + 1) * 0.85); } catch (e) {} };
      if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true });
    }
    // tarayıcı engellediyse (dokunuş beklenir) her karede yeniden denenmez: bir sonraki dokunuşta kickTracks başlatır
    if (t.blocked) { t.busy = false; return; }
    if (!t.routed) this.applyDirectVolume(t);
    const pr = el.play();
    if (pr && pr.catch) pr.catch((e) => { t.busy = false; if (e && e.name === 'NotAllowedError') t.blocked = true; });
  },
  /* Dokunmatik tarayıcılar (iOS) ses dosyasını ancak bir dokunuşun içinde çaldırır: çalması istenip engellenen müzik
     (tema, piyano) kullanıcının dokunuşunda (unlock) yeniden başlatılır */
  kickTracks() {
    if (!this.tr) return;
    for (const k in this.tr) {
      const t = this.tr[k];
      if (!t.blocked) continue;
      t.blocked = false; t.busy = true;
      try { const pr = t.el.play(); if (pr && pr.catch) pr.catch((e) => { t.busy = false; if (e && e.name === 'NotAllowedError') t.blocked = true; }); } catch (e) { t.busy = false; }
    }
  },
  applyDirectVolume(t) {
    const gain = clamp(t.vol * this.vol.master * this.vol.music * (1 - (t.muf || 0) * 0.35), 0, 1);
    // Bazı telefonlarda medya ses düzeyi salt okunur. Sıfırda sessize al.
    if (!gain) t.el.muted = true;
    try { t.el.volume = gain; } catch (_) {}
    if (gain) t.el.muted = false;
  },
  applyTrack(t, v, muffle = 0) {
    if (Math.abs(v - t.vol) < 0.0005 && Math.abs(muffle - (t.muf || 0)) < 0.002) return;
    t.vol = v; t.muf = muffle;
    if (t.routed) {
      t.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.06);
      if (t.filter) t.filter.frequency.setTargetAtTime(18000 * Math.pow(900 / 18000, muffle), this.ctx.currentTime, 0.12);
    } else this.applyDirectVolume(t);
  },
  /* Her karede çağrılır: temayı ve saloon piyanosunu yumuşakça yönetir */
  /* Yakındaki NPC'lerin, atların ve arabaların adım/toynak sesleri: kat edilen yola göre */
  /* Sürdürülen ses: çağrıldıkça çalar, çağrılmayınca kendiliğinden söner (motor, araba tekerleği, makara, yürüyen tren).
     id: sesin sahibi (nesne ya da ad); vol, rate her çağrıda yumuşakça değişir. Uzaklık, yön ve duvar da izlenir. */
  holds: new Map(),
  hold(id, name, vol, rate = 1, x, y) {
    if (!this.ctx) return null;
    if (!this.has(name)) { this.want(name); return null; }
    const M = (this.man && this.man[name]) || {}, L = this.listener(), t = this.ctx.currentTime;
    let v = vol * (M.vol === undefined ? 1 : M.vol), pan = 0, cut = 18000;
    if (x !== undefined && L) {
      const dx = x - L.x, d = Math.hypot(dx, y - L.y), mx = M.dist || 420, ref = Math.min(120, mx * 0.25);
      v *= d >= mx ? 0 : (d <= ref ? 1 : Math.pow(ref / d, 1.1)) * Math.min(1, (mx - d) / (mx * 0.25)); pan = clamp(dx / 340, -1, 1) * 0.7; cut = 18000 * Math.pow(1 - Math.min(1, d / mx), 1.4) + 700;
      const W = typeof G !== 'undefined' && G.world, sb = W && W.buildingAtPx(x, y); if ((sb || null) !== (G.insideB || null)) { cut = Math.min(cut, 900); v *= 0.5; }
    }
    let H = this.holds.get(id) && this.holds.get(id)[name];
    if (!H) {
      if (v < 0.004) return null;
      const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, B = this.bank[name];
      src.buffer = B.bufs[0]; src.loop = true; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cut; g.gain.value = 0; src.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
      src.playbackRate.value = rate; src.start(t, Math.random() * src.buffer.duration * 0.9); H = { src, f, g, p }; const m = this.holds.get(id) || {}; m[name] = H; this.holds.set(id, m);
    }
    H.at = this.clock; H.g.gain.setTargetAtTime(v, t, 0.07); H.src.playbackRate.setTargetAtTime(rate, t, 0.09); H.f.frequency.setTargetAtTime(cut, t, 0.1); if (H.p) H.p.pan.setTargetAtTime(pan, t, 0.1);
    return H;
  },
  holdTick() {
    for (const [id, m] of this.holds) {
      for (const n in m) if (this.clock - m[n].at > 0.2) { const H = m[n], t = this.ctx.currentTime; H.g.gain.cancelScheduledValues(t); H.g.gain.setTargetAtTime(0, t, 0.09); try { H.src.stop(t + 0.5); } catch (e) {} delete m[n]; }
      if (!Object.keys(m).length) this.holds.delete(id);
    }
  },
  /* Motor: gerçek motor kaydının döngüsü, devrine göre incelir ve gürleşir (gain: oyuncunun sürdüğü otomobilde belirgin) */
  // rev: motorun devri (0..1; js/driving.js); verilmezse hızdan
  engineTick(e, dt, spd, x, y, gain = 1, rev) {
    const r = rev === undefined ? clamp(0.14 + spd / 210, 0.14, 1) : clamp(rev, 0.1, 1.2);
    this.hold(e, 'car_engine', (0.34 + r * 0.5) * (gain > 1 ? 1 : 0.7), 0.72 + r * 0.78, x, y);
  },
  /* Kayan lastik: toprakta hışırtı, taş ve asfaltta daha tiz */
  skidTick(e, dt, k, hard, x, y) { this.hold(e, 'car_skid', Math.min(1, k) * (hard ? 0.9 : 0.75), hard ? 1.25 : 0.92, x, y); },
  horn(x, y) { this.play('car_horn', { x, y }); },
  /* Araba tekerleği: tahta gıcırtısı ve demir çember, hızla sıklaşır */
  wheelTick(e, spd) { if (spd > 6) this.hold(e, 'cart_roll', clamp(0.25 + spd / 190, 0, 1), clamp(0.72 + spd / 260, 0.7, 1.35), e.x, e.y); },
  /* Yürüyen tren: buhar ve ray, hızla sıklaşır; istasyonda alçak bir tıslama kalır */
  trainTick(T_, x, y) { const k = clamp((T_.spd || 0) / 170, 0, 1); this.hold(T_, 'train_run', 0.22 + k * 0.78, 0.66 + k * 0.5, x, y); },
  footTick(e, dt) {
    // motorlu taşıt: sürücüsü varken motor çalışır (dururken rölantide)
    if (e.motor) { if (e._sx !== undefined && e.driver && !e.driverEnt) { const sp = Math.hypot(e.x - e._sx, e.y - e._sy) / Math.max(dt, 0.001); if (sp < 400) this.engineTick(e, dt, sp, e.x, e.y); } e._sx = e.x; e._sy = e.y; return; }
    if (!this.ctx || !(this.bank.step_dirt || this.bank.hoof_dirt)) return;
    if (e._sx === undefined) { e._sx = e.x; e._sy = e.y; e._fa = 0; return; }
    const d = Math.hypot(e.x - e._sx, e.y - e._sy); e._sx = e.x; e._sy = e.y;
    if (d > 40 || d < 0.01) return;      // ışınlanma ya da duruş
    const hoof = e.kind === 'horse' || e.kind === 'wagon' || !!e.mounted, sp = d / Math.max(dt, 0.001);
    if (!this.has(hoof ? 'hoof_dirt' : 'step_dirt')) return;   // örneği yoksa uzaktaki adımlar sessiz
    // atlar: hız kare kare oynar, yumuşatılmış hızla yürüyüş ritmi (adım, tırıs, eşkin, dörtnala)
    if (hoof) { e._sps = (e._sps || sp) + (sp - (e._sps || sp)) * Math.min(1, dt * 6); this.hoofTick(e, dt, e._sps, e.x, e.y, 0.7); if (e.kind === 'wagon') this.wheelTick(e, e._sps); return; }
    e._fa += d;
    const stride = hoof ? (sp > 110 ? 30 : 20) : (sp > 60 ? 16 : 12);
    if (e._fa < stride) return;
    e._fa = 0;
    this.step(hoof ? 0.05 + Math.min(0.06, sp / 3000) : 0.035 + Math.min(0.03, sp / 3000), hoof, e.x, e.y);
  },
  /* At yürüyüş ritmi. Hızdan yürüyüş biçimi seçilir; her döngüde o biçimin vuruşları kendi zamanlamasıyla,
     kendi ağırlığıyla çalar (gerçek atta olduğu gibi):
       adım     — dört eşit aralıklı, yumuşak vuruş ("tık-tak-tık-tak")
       tırıs    — iki net vuruş (çapraz bacaklar birlikte basar)
       eşkin    — üç vuruş ve kısa bir boşluk ("ta-ta-tam ... ")
       dörtnala — dört vuruşluk hızlı yuvarlanma, en sonuncusu vurgulu, ardından havada geçen boşluk
     Döngü süresi biçimin içinde hızla kısalır. Döner: bu karede çalan vuruş sayısı (toz efekti için). */
  GAITS: [
    { max: 52,  cyc: [1.2, 0.9],   beats: [[0, 0.8], [0.25, 0.55], [0.5, 0.75], [0.75, 0.55]] },
    { max: 125, cyc: [0.7, 0.54],  beats: [[0, 1], [0.5, 0.85]] },
    { max: 152, cyc: [0.58, 0.5],  beats: [[0, 0.75], [0.17, 0.85], [0.34, 1]] },
    { max: 1e9, cyc: [0.47, 0.4],  beats: [[0, 0.7], [0.12, 0.78], [0.24, 0.86], [0.4, 1]] },
  ],
  hoofTick(e, dt, spd, x, y, gain = 1) {
    if (spd < 8) { e._gait = null; e._gp = 0; e._gb = 0; return 0; }   // durunca döngü baştan başlar
    const Gs = this.GAITS, gi = Gs.findIndex(g => spd < g.max), Gt = Gs[gi];
    const lo = gi ? Gs[gi - 1].max : 8, hi = Gt.max < 1e8 ? Gt.max : 200;
    const cyc = lerp(Gt.cyc[0], Gt.cyc[1], clamp((spd - lo) / (hi - lo), 0, 1));
    if (e._gait !== Gt) { e._gait = Gt; e._gp = 0; e._gb = 0; }
    e._gp += dt / cyc;
    let n = 0;
    const base = (0.055 + Math.min(0.07, spd / 2600)) * gain;
    while (e._gb < Gt.beats.length && e._gp >= Gt.beats[e._gb][0]) { this.step(base * Gt.beats[e._gb][1], true, x, y); e._gb++; n++; }
    if (e._gp >= 1) { e._gp -= 1; e._gb = 0; }
    return n;
  },
  /* silah adından ses türü */
  gunKind(w) { return w === 'rifle' ? 'rifle' : w === 'shotgun' ? 'shotgun' : w === 'repeater' || w === 'winchester' ? 'repeater' : w === 'bow' ? 'bow' : 'pistol'; },
  update(dt) {
    this.clock += dt;
    if (!this.ctx) return;
    this.envUpdate(dt);
    if (this.holds.size) this.holdTick();
    // saloon piyanosu
    const P = this.track('piano', true);
    this.pianoHold = Math.max(0, this.pianoHold - dt);
    const lvl = this.cineL ? this.cineL.piano || 0 : this.cineOn ? 0 : this.pianoLevel, muf = this.cineL ? (this.cineL.pianoMuf === undefined ? 0.5 : this.cineL.pianoMuf) : this.pianoMuffle;
    const want = P.failed ? 0 : lvl * (this.pianoHold > 0 ? 0.15 : 1);
    P.fade += (want - P.fade) * Math.min(1, dt * 1.6);
    if (want > 0.002 && !P.failed) {
      if (!P.busy && this.clock >= (P.gapUntil || 0)) {
        // uzun süre duyulmadıysa piyano "bu arada" başka bir parçaya geçmiş olsun
        const fresh = !P.el.dataset.src || P.el.ended || (this.clock - (P.pausedAt || 0) > 25);
        if (fresh) {
          let k; do { k = Math.floor(Math.random() * this.FILES.piano.length); } while (k === P.last && this.FILES.piano.length > 1);
          P.last = k;
          this.startEl(P, this.FILES.piano[k], P.natural ? 0 : rnd(0, 60));
          P.natural = false;
        } else this.startEl(P);
        P.onEnd = () => { P.gapUntil = this.clock + rnd(3, 8); P.el.dataset.src = ''; P.natural = true; };
      }
    } else if (P.fade < 0.003 && P.busy && !P.el.paused) { P.el.pause(); P.busy = false; P.pausedAt = this.clock; }
    this.applyTrack(P, P.fade * this.GAIN.piano, muf);
    // ana tema
    const T = this.track('theme', false);
    // sinematik sürerken (cineOn) oyunun müzik sırası bekler: yeni parça başlamaz. Kısılan tema duyulmaz olunca durur (held),
    // film bitince kaldığı yerden yumuşakça sürer; filmin kendi müziği (cineTheme) varsa o çalar
    const hush = this.cineOn && !(this.cineMus && this.cineMus.k > 0);
    if (this.mode === 'menu' && T.failed && !this.seq && !this.cineOn) this.playSeq('menu');
    const ph = this.phase;
    let tw = 0;
    if (this.cineOn && ph && ph.until) ph.until += dt;
    if (this.mode === 'explore' && ph && !this.cineOn) {
      if (ph.k === 'quiet' && this.clock > ph.until) {
        if (ph.next === 'guitar' || T.failed) { this.phase = { k: 'guitar', until: this.clock + rnd(50, 90) }; this.playSeq('explore'); }
        else { this.phase = { k: 'theme' }; T.el.dataset.src = ''; }
      } else if (ph.k === 'guitar' && this.clock > ph.until) { this.stopSeq(); this.phase = { k: 'quiet', until: this.clock + rnd(90, 180), next: 'theme' }; }
    }
    if (this.phase && this.phase.k === 'theme' && !T.failed) {
      // öğede başka parça çalıyorsa (menüye dönerken oyunun teması) önce o söner, sonra istenen başlar
      const src = this.phase.src || this.FILES.theme, other = T.busy && T.el.dataset.src && T.el.dataset.src !== src;
      tw = other ? 0 : 1;
      if (other && T.fade * this.cmV < 0.02) { T.el.pause(); T.busy = false; T.fade = 0; tw = 1; }
      if (T.held && !hush && this.phase.started) { T.held = false; this.startEl(T); }
      else if (!T.busy && !hush) {
        if (this.phase.started && !this.phase.loop) { this.phase = { k: 'quiet', until: this.clock + rnd(120, 240), next: 'guitar' }; tw = 0; }
        else { T.held = false; T.el.loop = !!this.phase.loop; this.startEl(T, src); this.phase.started = true; }
      }
    }
    tw *= 1 - Math.min(1, P.fade * 1.4);            // piyano duyulurken tema kısılır
    T.fade += (tw - T.fade) * Math.min(1, dt * (tw > T.fade ? 0.5 : 0.9));
    if (tw === 0 && T.fade < 0.003 && T.busy && !T.el.paused && (!this.phase || this.phase.k !== 'theme')) { T.el.pause(); T.busy = false; }
    // sinematiğin müziği (cineStart / cineTheme): başta tema kısılır, sahnenin istediği anda yükselir; bitince oyuna döner
    const cm = this.cineMus, cmT = cm ? cm.k : 1;
    this.cmV = this.cmV === undefined ? 1 : this.cmV + (cmT - this.cmV) * Math.min(1, dt * (cm ? cm.rate : 0.6));
    const gT = T.el.dataset.src === this.FILES.menu ? this.GAIN.menu : this.mode === 'menu' ? this.GAIN.theme : this.GAIN.themePlay;   // menüden oyuna geçince tema bir anda kısılmaz, birkaç saniyede iner
    this.gThm = this.gThm === undefined ? gT : this.gThm + (gT - this.gThm) * Math.min(1, dt * 0.55);
    this.applyTrack(T, T.fade * this.gThm * this.cmV);
    this.trackWatch(P, dt); this.trackWatch(T, dt);
    if (hush && T.busy && !T.el.paused && this.cmV < 0.01) { T.el.pause(); T.busy = false; T.held = true; }
  },
  playSeq(name) {
    if (!this.ctx) { this.pendingMusic = name; return; }
    if (this.seq && this.seq.name === name) return;
    this.stopSeq();
    const A = 110, note = (semi, oct = 0) => A * Math.pow(2, semi / 12 + oct);
    let prog, tempo, mel;
    if (name === 'menu') {
      // Am - G - F - E
      prog = [[0, 7, 12, 15, 19, 15, 12, 7], [-2, 5, 10, 14, 17, 14, 10, 5], [-4, 3, 8, 12, 15, 12, 8, 3], [-5, 2, 7, 11, 14, 11, 7, 2]];
      tempo = 0.24; mel = [24, 27, 26, 24, 22, 24, 19, null, 24, 27, 29, 31, 29, 27, 26, 23];
    } else if (name === 'death') {
      prog = [[0, 7, 12, 15], [-4, 3, 8, 12], [-5, 2, 7, 11], [0, 7, 12, 15]]; tempo = 0.5; mel = null;
    } else {
      prog = [[0, 7, 12, 16, 19, 16], [5, 12, 17, 21, 24, 21], [7, 14, 19, 23, 26, 23], [0, 7, 12, 16, 19, 16]]; tempo = 0.32; mel = null;
    }
    const seq = { name, step: 0, next: this.ctx.currentTime + 0.1, alive: true };
    this.seq = seq;
    const tick = () => {
      if (!seq.alive) return;
      while (seq.next < this.ctx.currentTime + 0.3) {
        const bar = Math.floor(seq.step / prog[0].length) % prog.length;
        const n = prog[bar][seq.step % prog[bar].length];
        const when = seq.next - this.ctx.currentTime;
        this.pluck(note(n, 1), 0.22, Math.max(0, when), this.music);
        if (seq.step % prog[0].length === 0) this.pluck(note(n, 0), 0.3, Math.max(0, when), this.music);
        if (mel && seq.step % 2 === 0) {
          const m = mel[(seq.step / 2) % mel.length];
          if (m !== null && m !== undefined && Math.random() < 0.9) this.whistleNote(note(m, 1), tempo * 1.8, Math.max(0, when));
        }
        seq.step++;
        seq.next += tempo * (name === 'explore' && Math.random() < 0.2 ? 2 : 1);
      }
      seq.timer = setTimeout(tick, 100);
    };
    tick();
  },
  whistleNote(freq, dur, when) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    const lfo = c.createOscillator(); lfo.frequency.value = 5.5; const lg = c.createGain(); lg.gain.value = freq * 0.012; lfo.connect(lg); lg.connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.music); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  },
  stopSeq() { if (this.seq) { this.seq.alive = false; clearTimeout(this.seq.timer); this.seq = null; } this.pendingMusic = null; },
};

/* <audio> öğesinin oyunun kullandığı kadarı, çözülmüş sesle (Audio_.trackWatch). Telefonda 24 kHz çözülür: parça başına 15-37 MB */
class BufEl {
  constructor(A, out) { this.A = A; this.out = out; this.dataset = {}; this.loop = false; this.paused = true; this.ended = false; this.readyState = 1; this.muted = false; this.pos = 0; this.on = {}; }
  addEventListener(k, f) { (this.on[k] = this.on[k] || []).push(f); }
  fire(k) { for (const f of this.on[k] || []) f(); }
  set src(u) { this.cut(); this.url = u; this.buf = null; this.pos = 0; this.ended = false; }
  get src() { return this.url; }
  get duration() { return this.buf ? this.buf.duration : NaN; }
  get currentTime() { const t = this.node ? this.pos + this.A.ctx.currentTime - this.t0 : this.pos; return this.buf && this.loop ? t % this.buf.duration : t; }
  set currentTime(v) { const on = !!this.node; this.cut(); this.pos = v; if (on) this.run(); }
  cut() { const n = this.node; if (!n) return; this.pos = this.currentTime; this.node = null; n.onended = null; try { n.stop(); } catch (e) {} n.disconnect(); }
  run() {
    const c = this.A.ctx, n = c.createBufferSource(); n.buffer = this.buf; n.loop = this.loop; n.connect(this.out);
    n.onended = () => { if (this.node !== n) return; this.node = null; this.pos = 0; this.paused = this.ended = true; this.fire('ended'); };
    this.t0 = c.currentTime; this.pos %= this.buf.duration; this.node = n; n.start(0, this.pos);
  }
  play() {
    const u = this.url; this.paused = this.ended = false;
    const go = () => { if (this.url === u && !this.paused && !this.node) this.run(); };
    if (this.buf) { go(); return Promise.resolve(); }
    return fetch(u).then(r => r.arrayBuffer()).then(ab => this.A.dec(ab, '__vo_muzik')).then((b) => { if (this.url === u) { this.buf = b; go(); } }).catch((e) => { if (this.url === u) this.fire('error'); });
  }
  pause() { this.paused = true; this.cut(); }
}


/* ==========================================================
   Örnek tabanlı ses motoru
   ========================================================== */
/* Mekân yankıları: [süre (sn), sönüm eğrisi, erken yansımalar (sn), ıslaklık, parlaklık (Hz)] */
const REVERBS = {
  open:   { len: 1.2, decay: 2.6, early: [0.09, 0.21], wet: 0.12, lp: 2600 },     // açık ova: uzaktan tek tük yankı
  street: { len: 1.0, decay: 3.2, early: [0.018, 0.035, 0.06, 0.11], wet: 0.24, lp: 3800 },   // kasaba: cephelerden slapback
  canyon: { len: 3.2, decay: 2.0, early: [0.16, 0.31, 0.52, 0.8], wet: 0.4, lp: 2400 },        // kanyon: uzun tekrarlayan yankı
  forest: { len: 1.6, decay: 3.0, early: [0.03, 0.05, 0.08], wet: 0.2, lp: 1800 },             // orman: yaprakta boğulan, yayvan
  room:   { len: 0.5, decay: 4.5, early: [0.006, 0.011, 0.017], wet: 0.28, lp: 5000 },         // küçük oda: tahta, kuru
  hall:   { len: 1.3, decay: 3.4, early: [0.012, 0.024, 0.04], wet: 0.34, lp: 4200 },          // saloon, otel, kilise
  cave:   { len: 2.6, decay: 2.4, early: [0.02, 0.045, 0.07, 0.1], wet: 0.5, lp: 3000 },       // maden
};
Object.assign(Audio_, {
  bank: {}, sloops: {}, man: null, canOgg: true, voices: [], revName: null, envT: 0,
  /* Yankı: her mekânın kendi evrişim düğümü, aralarında yumuşak geçiş. IR üretimi ve düğüme atanması (FFT hazırlığı)
     ana iş parçacığında 5-25 ms sürer; mekân değiştikçe yeniden yapılsaydı yürürken takılırdı. Menüde yankı duyulmaz ve
     orada hazırlanırsa ilk tuştan sonraki yarım saniyede kareler düşer: düğümler dünya kurulurken (yükleme ekranında, ana
     iş parçacığı zaten meşgulken) topluca hazırlanır (revWarm); ses oyunda açılırsa boş zamanda birer birer. Oyunda
     yalnızca kazançlar değişir. */
  buildReverb() {
    const c = this.ctx;
    this.revIn = c.createGain();
    // Aynı yankı işlemcisini paylaşan kanallar kendi ses ayarını izler.
    this.revSends = {};
    for (const key of ['sfx','amb','music','voice']) {
      const send = this.revSends[key] = c.createGain();
      send.connect(this.revIn);
    }
    this.revOut = c.createGain(); this.revOut.connect(this.glue);
    this.irs = {}; this.revs = {};
    this.revQ = Object.keys(REVERBS);
    this.revName = 'open';   // açık ova: düğümü hazırlanınca devreye girer
    this.revPrep();
  },
  /* Sıradaki mekânı boş zamanda hazırla: önce IR, sonraki boşlukta düğüm (iki iş ayrı karelere düşer). Oyun dışında
     (menü, karakter ekranı) bekler: oyuna girilince sürer. */
  revPrep() {
    if (this._revPrep || !this.revQ.length) return;
    this._revPrep = true;
    const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 200);
    idle(() => {
      this._revPrep = false;
      if (typeof G !== 'undefined' && G.state !== 'play') { clearTimeout(this._revWait); this._revWait = setTimeout(() => this.revPrep(), 600); return; }
      const n = this.revQ[0];
      if (!n) return;
      if (!this.irs[n]) this.makeIR(n);
      else { this.revQ.shift(); this.revNode(n); if (this.revName === n && this.revOn !== n) this.revSwitch(n); }
      this.revPrep();
    });
  },
  /* Yükleme ekranında: kalan bütün yankıları hemen hazırla (dünya kurulurken takılma görünmez, oyunda iş kalmaz) */
  revWarm() {
    if (!this.ctx || !this.revQ) return;
    while (this.revQ.length) this.revNode(this.revQ.shift());
    if (this.revName && this.revOn !== this.revName) this.revSwitch(this.revName, true);
  },
  /* Mekânın evrişim düğümü (IR bir kez atanır). Girişi yalnızca duyulurken bağlıdır: susunca ses iş parçacığı onu atlar.
     Düğümler yankı çıkışının bağlamında kurulur (ses bağlamı sonradan değişse de boş zamanda hazırlanan düğüm ona bağlanır). */
  revNode(name) {
    let R = this.revs[name];
    if (!R) {
      const c = this.revOut.context;
      R = this.revs[name] = { conv: c.createConvolver(), g: c.createGain(), on: false, fed: false };
      R.conv.buffer = this.makeIR(name);
      R.g.gain.value = 0; R.conv.connect(R.g); R.g.connect(this.revOut);
    }
    return R;
  },
  makeIR(name) {
    if (this.irs[name]) return this.irs[name];
    const P = REVERBS[name], c = this.revOut.context, sr = c.sampleRate, len = Math.floor(sr * P.len);
    const buf = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch), pre = P.early[0] * 0.8, end = P.lp * 0.32;
      let lpv = 0, a = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        // gerçek yerde tizler havada ve duvarda önce ölür: süzgeç kuyruk boyunca kapanır (her 64 örnekte bir)
        if (!(i & 63)) a = Math.exp(-2 * Math.PI * (end + (P.lp - end) * Math.exp(-t * P.decay * 1.4)) / sr);
        lpv = lpv * a + (Math.random() * 2 - 1) * (1 - a);
        d[i] = lpv * Math.exp(-t * P.decay) * Math.min(1, Math.max(0, t - pre) / 0.02) * 2.4;
      }
      // erken yansımalar: her biri birkaç milisaniyeye yayılır (tek örneklik tık sesi olmaz), sağda ve solda farklı
      P.early.forEach((tm, k) => { const n = 9 + k * 5, i0 = Math.floor(tm * (1 + (ch ? 0.07 : -0.05) * (k + 1)) * sr); for (let q = 0; q < n; q++) { const i = i0 + Math.floor(Math.random() * sr * 0.0035 * (k + 1)); if (i < len) d[i] += (Math.random() < 0.7 ? 1 : -1) * (0.7 - k * 0.12) * (ch ? 0.9 : 1) / Math.sqrt(n) * 0.9; } });
    }
    return (this.irs[name] = buf);
  },
  /* İstenen mekân (revName) hemen kaydedilir; düğümü henüz hazır değilse sıranın başına alınır, hazırlanınca geçilir */
  setReverb(name, instant) {
    if (!this.ctx || this.revName === name || !REVERBS[name]) return;
    this.revName = name;
    if (instant || this.revs[name]) { this.revSwitch(name, instant); return; }
    const i = this.revQ.indexOf(name);
    if (i !== 0) { if (i > 0) this.revQ.splice(i, 1); this.revQ.unshift(name); }
    this.revPrep();
  },
  revSwitch(name, instant) {
    const t = this.revOut.context.currentTime, P = REVERBS[name], on = this.revNode(name);
    for (const n in this.revs) {
      const R = this.revs[n];
      if (R === on) {
        if (!R.fed) { this.revIn.connect(R.conv); R.fed = true; }
        R.on = true; R.g.gain.cancelScheduledValues(t); R.g.gain.setTargetAtTime(P.wet, t, instant ? 0.01 : 0.35);
      } else if (R.on) { R.on = false; R.g.gain.cancelScheduledValues(t); R.g.gain.setTargetAtTime(0, t, instant ? 0.01 : 0.35); }
    }
    this.revOn = name;
    // sönen mekânın girişi geçiş bitince kesilir (kuyruğu kendi kendine söner, düğüm sessizleşir)
    clearTimeout(this._revT);
    this._revT = setTimeout(() => { for (const n in this.revs) { const R = this.revs[n]; if (!R.on && R.fed) { try { this.revIn.disconnect(R.conv); } catch (e) {} R.fed = false; } } }, 2500);
  },
  /* Oyuncunun bulunduğu yere göre yankı (her yarım saniyede) */
  envUpdate(dt) {
    if (!this.ctx || typeof G === 'undefined' || !G.player || !G.world || G.state !== 'play') return;
    if ((this.envT -= dt) > 0) return;
    this.envT = 0.5;
    const P = G.player, W = G.world, b = G.insideB;
    let r = 'open';
    if (b) r = b.def.mine ? 'cave' : (b.type === 'saloon' || b.type === 'hotel' || b.type === 'church' || b.type === 'gambling' || b.type === 'cantina' || (b.w || b.def.w) >= 11) ? 'hall' : 'room';
    else if (W.townAt(P.x, P.y, 4)) r = 'street';
    else {
      const n = {};
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, bb = W.biomeAt(P.x + Math.cos(a) * 160, P.y + Math.sin(a) * 160); n[bb] = (n[bb] || 0) + 1; }
      if ((n.REDROCK || 0) + (n.MESA || 0) + (n.CLIFF || 0) + (n.ROCK || 0) + (n.SNOWCLIFF || 0) >= 3) r = 'canyon';
      else if ((n.FOREST || 0) >= 4) r = 'forest';
    }
    this.setReverb(r);
    this.listenerIn = b || null;
    this.ambLP.frequency.setTargetAtTime(b ? 700 : 20000, this.ctx.currentTime, 0.25);
  },

  /* Ses dosyasını çözer. Çözülmüş ses, dosyanın boyundan bağımsız yer tutar (saniyesi ~180 KB). Telefonda uzun ortam sesleri,
     uzak hayvanlar ve konuşma 24 kHz çözülür: bellek yarıya iner, telefon hoparlöründe fark duyulmaz. Silah, adım, arayüz gibi
     kısa ve parlak sesler tam çözülür */
  LOWR: /^(amb_|thunder|explosion|train_run|cart_roll|car_|tree_fall|church_bell|owl|coyote|wolf|growl|rooster|dog|cow|__vo)/,
  dec(ab, nm) {
    let c = this.ctx;
    if (this.LOWR.test(nm) && typeof G !== 'undefined' && G.isMobile()) { if (this._low === undefined) try { this._low = new OfflineAudioContext(1, 1, 24000); } catch (e) { this._low = null; } c = this._low || c; }
    return new Promise((res, rej) => c.decodeAudioData(ab, res, rej));
  },
  /* ---- örnek bankası ---- */
  loadBank() {
    const a = document.createElement('audio');
    this.canOgg = !!(a.canPlayType && a.canPlayType('audio/ogg; codecs="vorbis"'));
    if (window.__testNoSfx) return;
    fetch('audio/sfx/manifest.json').then(r => r.ok ? r.json() : null).then(m => {
      if (!m) return;
      this.man = m;
      // önce sık kullanılanlar, sonra hepsi; çözümleme sırayla (ana iş parçacığını boğmadan)
      const pri = ['ui_', 'step_', 'hoof_', 'gun_', 'amb_'];
      const names = Object.keys(m).sort((x, y) => (pri.findIndex(p => x.startsWith(p)) + 1 || 9) - (pri.findIndex(p => y.startsWith(p)) + 1 || 9));
      const queue = [];
      // Safari .ogg açamaz: aynı adlı .mp3 yedeği varsa o yüklenir
      const add = (nm) => { for (const f of m[nm].files || []) { const g = /\.ogg$/i.test(f) && !this.canOgg ? (m[nm].alt || {})[f] : f; if (g) queue.push([nm, g]); } };
      for (const nm of names) if (!this.LAZY.includes(nm)) add(nm);
      let busy = 0;
      const next = () => {
        while (busy < 4 && queue.length) {
          const [nm, f] = queue.shift(); busy++;
          fetch('audio/sfx/' + encodeURIComponent(f)).then(r => r.arrayBuffer()).then(ab => this.dec(ab, nm))
            .then(buf => { if (m[nm].loop && /\.mp3$/i.test(f)) buf = this.trimPad(buf); const B = this.bank[nm] || (this.bank[nm] = { bufs: [], last: -1 }); B.bufs.push(buf); if (m[nm].loop) this.loopReady(nm); })
            .catch(() => {}).finally(() => { busy--; next(); });
        }
      };
      this.want = (nm) => { if (!m[nm] || this.asked[nm] || !this.LAZY.includes(nm)) return; this.asked[nm] = 1; add(nm); next(); };
      next();
    }).catch(() => {});
  },
  /* Uzun döngüler çözülünce bellekte yer tutar (telefonda önemli): başta değil, ilk duyulacakları anda yüklenir (setLoop, hold) */
  LAZY: ['amb_meadow', 'amb_forest', 'amb_ocean', 'amb_frogs', 'amb_cave', 'amb_roof', 'amb_train', 'train_run', 'car_engine', 'car_skid', 'cart_roll', 'reel', 'harmonica'],
  asked: {}, want() {},
  has(name) { const B = this.bank[name]; return !!(B && B.bufs.length); },
  /* MP3 kodlayıcısı başa ve sona birkaç milisaniyelik sessizlik ekler; döngüde bu bir tıkırtı/boşluk olur.
     Baştaki ve sondaki neredeyse sessiz örnekler (en çok ~70 ms) kırpılır. */
  trimPad(buf) {
    const d = buf.getChannelData(0), n = d.length, lim = Math.min(3000, n >> 3), th = 0.0015;
    let a = 0, b = n;
    while (a < lim && Math.abs(d[a]) < th) a++;
    while (n - b < lim && Math.abs(d[b - 1]) < th) b--;
    if (a === 0 && b === n) return buf;
    const out = this.ctx.createBuffer(buf.numberOfChannels, b - a, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(a, b));
    return out;
  },
  /* Dinleyici: oyuncu (yoksa kamera) */
  listener() { return typeof G !== 'undefined' && G.player ? G.player : null; },
  /* Bir örneği çal. o: { x, y (dünya konumu), vol, rate, bus, when, loop, dist, rev, muffle, dur }
     dur: örnek bu kadar saniye çalar, sonra kısa bir sönümle kesilir (uzun kayıt kısa animasyona uysun)
     Dönen kulp: { src, g, stop(fade) }; banka hazır değilse null (çağıran prosedürel sese düşer) */
  play(name, o = {}) {
    if (!this.ctx || !this.has(name)) return null;
    const c = this.ctx, B = this.bank[name], M = (this.man && this.man[name]) || {};
    // aynı örnek art arda çalmasın
    let k = Math.floor(Math.random() * B.bufs.length);
    if (B.bufs.length > 1 && k === B.last) k = (k + 1 + Math.floor(Math.random() * (B.bufs.length - 1))) % B.bufs.length;
    B.last = k;
    let vol = (o.vol === undefined ? 1 : o.vol) * (M.vol === undefined ? 1 : M.vol);
    // uzamsal: uzaklık, yön, duvar
    let pan = 0, cut = 20000, wet = (M.rev === undefined ? 0.3 : M.rev) * (o.rev === undefined ? 1 : o.rev);
    const L = this.listener();
    if (o.x !== undefined && L) {
      const dx = o.x - L.x, dy = o.y - L.y, d = Math.hypot(dx, dy), maxD = o.dist || M.dist || 900, ref = Math.min(140, maxD * 0.25);
      if (d > maxD) return null;
      const fall = d <= ref ? 1 : Math.pow(ref / d, 1.15);
      vol *= fall * Math.min(1, (maxD - d) / (maxD * 0.25));      // menzilin sonunda yumuşakça kaybolur
      pan = Math.max(-1, Math.min(1, dx / 340)) * 0.8;
      cut = 20000 * Math.pow(1 - Math.min(1, d / maxD), 1.6) + 900;
      wet *= 1 + Math.min(1.5, d / 400);                         // uzaktaki ses daha "odalı"
      // duvar arkası: dinleyici ve kaynak farklı yerlerdeyse boğuk
      const W = G.world, sb = W && W.buildingAtPx(o.x, o.y), lb = G.insideB || null;
      if ((sb || null) !== lb) { cut = Math.min(cut, sb && lb ? 700 : 1100); vol *= 0.55; wet *= 0.6; }
    }
    if (o.muffle) cut = Math.min(cut, o.muffle);
    if (vol < 0.004) return null;
    // aynı sesten aynı anda en fazla
    const maxN = M.max || 4;
    const same = this.voices.filter(v => v.name === name && !v.done);
    if (same.length >= maxN) { same.sort((a, b) => a.t - b.t)[0].stop(0.03); }
    if (this.voices.length > 40) this.voices.filter(v => !v.done).sort((a, b) => a.vol - b.vol)[0].stop(0.03);
    const t = c.currentTime + (o.when || 0);
    const src = c.createBufferSource(); src.buffer = B.bufs[k];
    const pv = M.pitch || 0;
    src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * pv);
    if (o.loop) src.loop = true;
    let node = src;
    if (cut < 19000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; node.connect(f); node = f; }
    const g = c.createGain(); g.gain.value = vol * (0.92 + Math.random() * 0.16);
    node.connect(g); node = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    const bus = o.bus || M.bus || 'sfx';
    node.connect(bus === 'ui' ? this.uiBus : bus === 'amb' ? this.amb : bus === 'voice' ? this.voiceBus : bus === 'music' ? this.music : this.sfx);
    if (wet > 0.01 && bus !== 'ui') { const s = c.createGain(); s.gain.value = Math.min(1.5, wet); g.connect(s); s.connect(this.revSends[bus] || this.revSends.sfx); }
    src.start(t);
    if (o.dur) { g.gain.setTargetAtTime(0, t + o.dur, 0.03); src.stop(t + o.dur + 0.15); }
    const V = { name, src, g, t: c.currentTime, vol, done: false, stop: (fd = 0.08) => { if (V.done) return; V.done = true; const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, fd / 3); try { src.stop(n + fd); } catch (e) {} } };
    src.onended = () => { V.done = true; this.voices = this.voices.filter(v => v !== V); };
    this.voices.push(V);
    return V;
  },
  /* Ortamı ve müziği kısa süre kıs: amt 0..1 (kısılma oranı), sürede geri gel */
  /* konuşma sürerken müzik ve ortamın oturduğu seviye */
  duckBase(k) { return this.voiceOn ? (k === 'amb' ? 0.6 : 0.4) : 1; },
  duck(amt, hold = 0.2, rel = 1.2, what = 'all') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [n, k] of [[this.duckAmb, 'amb'], [this.duckMus, 'mus'], [this.duckRec, 'mus']]) {
      if (what !== 'all' && what !== k) continue;
      const base = this.duckBase(k), lv = Math.min(base, 1 - amt), cur = n.gain.value;
      n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(cur, t);
      n.gain.linearRampToValueAtTime(Math.min(cur, lv), t + 0.03);
      n.gain.setTargetAtTime(base, t + 0.03 + hold, rel / 3);
    }
  },

  /* ---- zemin ---- */
  surface(x, y) {
    if (typeof G === 'undefined' || !G.world) return 'dirt';
    const W = G.world;
    if (W.indoorPx(x, y)) return 'wood';
    const t = W.tileAtPx(x, y);
    switch (t) {
      case T.GRASS: case T.FOREST: case T.FARM: return 'grass';
      case T.SAND: case T.DESERT: case T.GRAVEL: return 'sand';
      case T.ROCK: case T.CLIFF: case T.REDROCK: case T.MESA: case T.SNOWCLIFF: case T.COBBLE: case T.PAVE: case T.ASPHALT: return 'stone';
      case T.PLANK: case T.BRIDGE: return 'wood';
      case T.MUD: case T.SWAMP: return 'mud';
      case T.SNOW: return 'snow';
      case T.WATER: case T.DEEP: case T.HOTWATER: return 'water';
      default: return 'dirt';
    }
  },

  /* ---- ortam döngüleri (örnekli): hazır olunca prosedürel döngünün yerini alır ---- */
  LOOPMAP: { wind: 'amb_wind', rain: 'amb_rain', fire: 'amb_fire', water: 'amb_river', crickets: 'amb_crickets', crowd: 'amb_crowd', storm: 'amb_wind_strong', meadow: 'amb_meadow', forest: 'amb_forest', ocean: 'amb_ocean', frogs: 'amb_frogs', cave: 'amb_cave', roof: 'amb_roof', train: 'amb_train' },
  loopReady(nm) {
    const key = Object.keys(this.LOOPMAP).find(k => this.LOOPMAP[k] === nm);
    if (!key) return;
    if (this.sloops[key]) return;
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.bank[nm].bufs[0]; src.loop = true;
    const g = c.createGain(); g.gain.value = 0; g.connect(this.amb);
    const F = this.LOOPFILT[key];
    let f = null;
    if (F) { f = c.createBiquadFilter(); f.type = F.type; f.frequency.value = F.f; f.Q.value = F.q; src.connect(f); f.connect(g); } else src.connect(g);
    try { src.start(c.currentTime, Math.random() * src.buffer.duration); } catch (e) { src.start(); }
    this.sloops[key] = { src, g, f };
    if (this.cineL && this.cineL[key]) this.setLoop(key, this.cineL[key]);   // sahne sürerken yüklendi
    if (this.loops[key]) this.loops[key].g.gain.value = 0;
  },

  /* ---- sinematik sesleri ----
     Sinematik sürerken ortam döngülerini sahne belirler (oyunun ortam güncellemesi bekler): amb = { wind, fire,
     water, crickets, crowd, rain, storm, piano, pianoMuf } (oyun içi düzeylerle aynı ölçek). Sahnenin tekil sesleri
     (düdük, nal, adım, uluma) sinematik zamanına göre cineSfx ile çalar. Sinematik bitince ya da geçilince tekil
     sesler ve seslendirme susar, ortam yeniden oyuna geçer. */
  CINE_LOOPS: ['rain', 'wind', 'fire', 'water', 'storm', 'crickets', 'crowd', 'meadow', 'forest', 'ocean', 'frogs', 'cave', 'roof', 'train'],
  /* music: { start: temanın sinematik başındaki düzeyi (0: kısılır), at: ana temanın yükseldiği an, from: temanın neresinden,
     vol, fade: yükselme süresi } (js/cinema.js S.sound.music) */
  /* sinematik açılıyor (film daha hazırlanırken çağrılır): oyunun bütün müziği söner. Tema kısılıp durur, gitar yeni nota
     çalmaz, saloon piyanosu çekilir; film bitince (cineEnd) tema sürer, gitarın sırası bir süre sonra yeniden gelir */
  cineHush() {
    this.cineOn = true; this.cineMus = { k: 0, rate: 2.2 }; this.stopSeq();
    if (this.phase && this.phase.k === 'guitar') this.phase = { k: 'quiet', until: this.clock + rnd(40, 80), next: 'guitar' };
  },
  cineStart(amb, music) {
    if (!this.cineOn) this.cineHush();
    this.cineMus = { k: music && music.start !== undefined ? music.start : 0, rate: 2.2 };
    if (!this.ctx) return;
    this.cineL = Object.assign({}, amb || {}); this.cineV = [];
    for (const k of this.CINE_LOOPS) this.setLoop(k, this.cineL[k] || 0);
  },
  cineSfx(name, o = {}) {
    if (!this.ctx || !this.cineL) return null;
    const V = this.play(name, Object.assign({ rev: 0.25 }, o));
    if (V) { this.cineV = this.cineV.filter(v => !v.done); this.cineV.push(V); }
    return V;
  },
  /* sinematikte ana tema: verilen yerinden başlar (çalıyorsa oraya sarılır), fade saniyede yükselir */
  cineTheme(from = 0, vol = 1, fade = 3) {
    const T = this.track('theme', false);
    if (T.failed) return;
    this.stopSeq();
    this.phase = { k: 'theme', started: true, loop: this.mode === 'menu' }; T.held = false;
    T.el.loop = this.mode === 'menu';
    this.startEl(T, this.FILES.theme, Math.max(0.01, from));
    this.cineMus = { k: vol, rate: 1 / Math.max(0.3, fade) };
  },
  cineEnd() {
    this.cineMus = null; this.cineOn = false;
    if (!this.ctx) return;
    this.voiceStop(); this.voFree();
    if (!this.cineL) return;
    for (const V of this.cineV) V.stop(0.4);
    this.cineV = []; this.cineL = null;
    for (const k of this.CINE_LOOPS) this.setLoop(k, 0);
  },

  /* ---- konuşma (seslendirme) ----
     Yalnızca sinematik satırları seslendirilir (açılış ve bölüm sinematikleri; oyun içi konuşmalar sessiz).
     Bir satırın anahtarı: satırın o dildeki metninden türetilen kısa bir özet (voiceKey).
     Dosya: audio/vo/<dil>/<anahtar>.ogg (ya da .mp3); oyuncunun satırları oyuncunun cinsiyetine göre iki
     kayıttır: <anahtar>.m ve <anahtar>.f. audio/vo/manifest.json hangi dosyaların var olduğunu listeler:
     { "tr": ["a1b2c3d4", "c0ffee12.m", ...], "en": [...] }. tools/vo-script.js sinematik satırlarını
     konuşanlarıyla birlikte seslendirme senaryosu olarak dışa aktarır ve manifesti klasöre göre yeniler. */
  voiceKey(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  },
  vo: { man: null, ready: null, bufs: {}, loading: {} },
  voInit() {
    if (!this.vo.ready) this.vo.ready = fetch('audio/vo/manifest.json').then(r => r.ok ? r.json() : null).then(m => { this.vo.man = m || {}; }).catch(() => { this.vo.man = {}; });
    return this.vo.ready;
  },
  voHas(key, lang) { const m = this.vo.man; return !!(m && m[lang] && m[lang].includes(key)); },
  /* dosya kimliği: cinsiyete özel kayıt varsa o (oyuncunun satırları), yoksa ortak kayıt. O dilde hiç seslendirme yoksa
     İngilizce karşılığın kaydı çalar; dilin kendi kayıtları varsa eksik satır sessiz kalır (altyazı): bir konuşmanın
     içinde iki dil birbirine karışmasın. Hiçbiri yoksa null. */
  voId(text, lang, sex) {
    const one = (t, l) => {
      const key = this.voiceKey(t);
      if (sex && this.voHas(key + '.' + sex, l)) return l + '/' + key + '.' + sex;
      return this.voHas(key, l) ? l + '/' + key : null;
    };
    const id = one(text, lang);
    if (id || lang === 'en' || (this.vo.man && (this.vo.man[lang] || []).length)) return id;
    const en = typeof I18N !== 'undefined' && I18N.packs.en && I18N.packs.en.t[text];
    return en ? one(en, 'en') : null;
  },
  /* Satırın sesini önceden yükle; çözülünce (ya da dosya yoksa) biten bir söz döner */
  voPreload(text, lang, sex) {
    if (!this.ctx) return Promise.resolve();
    return this.voInit().then(() => {
      const id = this.voId(text, lang, sex);
      if (!id || this.vo.bufs[id]) return;
      if (!this.vo.loading[id]) {
        const ext = this.canOgg ? 'ogg' : 'mp3';
        this.vo.loading[id] = fetch(`audio/vo/${id}.${ext}`).then(r => r.arrayBuffer()).then(ab => this.dec(ab, '__vo'))
          .then(b => { this.vo.bufs[id] = b; }).catch(() => {});
      }
      return this.vo.loading[id];
    });
  },
  /* Çözülmüş konuşmalar bırakılır (açılış filminin sözleri ~20 MB tutar). Film bitince hepsi, oyun içinde söylenen satır bitince kendisi */
  voFree(id) { const V = this.vo; if (id) { delete V.bufs[id]; delete V.loading[id]; } else { V.bufs = {}; V.loading = {}; } },
  voDur(text, lang, sex) { const id = this.voId(text, lang, sex), b = id && this.vo.bufs[id]; return b ? b.duration : 0; },
  /* Kaydın şiddet zarfı (50 Hz, 0-1; en yüksek %5 dilime göre): sinematikte konuşanın ağzı ve jestleri bununla oynar */
  voEnv(text, lang, sex) {
    const id = this.voId(text, lang, sex), b = id && this.vo.bufs[id];
    if (!b) return null;
    const E = this.vo.env || (this.vo.env = {});
    if (E[id]) return E[id];
    const d = b.getChannelData(0), hop = Math.max(1, Math.round(b.sampleRate / 50)), n = Math.floor(d.length / hop), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * hop, e = k + hop; k < e; k++) s += d[k] * d[k]; out[i] = Math.sqrt(s / hop); }
    const ref = Array.from(out).sort((a, c) => a - c)[Math.floor(n * 0.95)] || 1;
    for (let i = 0; i < n; i++) out[i] = Math.min(1, out[i] / ref);
    return (E[id] = out);
  },
  voiceStop() { if (this.voCur) { this.voCur.stop(0.05); this.voCur = null; this.voiceOn = false; this.duck(0, 0, 1); } },
  /* Satırı seslendir; süresini döndürür (dosya yoksa ya da hazır değilse 0). o.sex: oyuncunun satırı için cinsiyet */
  voice(text, lang, o = {}) {
    if (!this.ctx) return 0;
    const id = this.voId(text, lang, o.sex), buf = id && this.vo.bufs[id];
    if (!buf) { this.voPreload(text, lang, o.sex); return 0; }
    if (this.voCur) this.voCur.stop(0.05);
    this.bank.__vo = { bufs: [buf], last: -1 };
    const V = this.play('__vo', Object.assign({ bus: 'voice', rev: 0.15 }, o));
    if (!V) return 0;
    this.voCur = V; this.voiceOn = true;
    this.duck(0, 0, 0.5);
    V.src.addEventListener('ended', () => { if (!this.cineOn) this.voFree(id); if (this.voCur === V) { this.voCur = null; this.voiceOn = false; this.duck(0, 0, 1); } });
    return buf.duration;
  },
});
