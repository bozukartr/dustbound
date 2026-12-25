'use strict';
/* ==========================================================
   HİKÂYE FİLMİ — sayfanın içi (tools/story-film/run.js yükler)
   Sahneyi sabit 1/24 sn adımla yürütür. Aynı adım iki geçişte de kullanılır: görüntü geçişi her kareyi çizer, ses
   geçişi çizmeden gerçek zamanda yürür ve oyunun kendi ses çıkışını kaydeder. İkisinin zamanı bu yüzden bire birdir.
   ========================================================== */
const SF = {
  FPS: 24, HERO: { name: 'Cole Harper', look: { sex: 'm', skin: '#d6a57f', hair: '#7a3a20', hairStyle: 0, beard: 0, beardLen: 0.3, hat: 'wide', hatCol: '#1f1c1a', coat: '#3a332a', shirt: '#33456a', pants: '#2a2622', eyes: '#4a6a5a', coatLen: 0 } },
  S: null, n: 0, subs: [], log: null, papers: [],
  hero(old) { const P = G.player; P.name = SF.HERO.name; P.look = Object.assign({}, P.look, SF.HERO.look, old ? { beard: 4, beardLen: 0.28 } : {}); if (P.lookNow) P.lookNow = () => P.look; if (G.tale) G.tale.name0 = P.name; },
  /* oyunun sesinden filme girmeyenler: arayüz tıkları ve müzik (müzik kurguda tek parça eklenir; başladığı an yazılır) */
  hush() {
    for (const q of D3.film.TIERS.slice(1)) { q.ao = 5; q.dof = 18; q.mb = 6; }
    G.render = () => {};   // oyunun kendi görüntüsü hiç çizilmez: yalnız film (yazılımla çizimde her kare saniyeler sürer)
    Audio_.ui = () => null; Audio_.cineTheme = (from, vol, fade) => { if (SF.log) SF.log.music.push({ t: SF.S.t, from, vol, fade }); }; Audio_.playSeq = () => {}; Audio_.startEl = () => {};
    UI.taleAsk = () => {}; UI.feed = () => {}; UI.help = () => {}; UI.taleCard = (t, x, d) => { SF.papers.push({ t: SF.S ? SF.S.t : 0, d: 6.5, html: `<h4>${t}</h4><p>${x}</p>` }); };
    const st = document.createElement('style'); st.textContent = `
      body.sf-hide #film { visibility: hidden; }
      .fm-sub, .fm-skip, .fm-bar { display: none !important; }
      #sf-dom { position: fixed; inset: 0; z-index: 9000; display: none; pointer-events: none; } #sf-dom.on { display: flex; align-items: center; justify-content: center; }
      .sf-page { background: radial-gradient(ellipse at 50% 45%, #1c1510 0%, #0d0a08 62%, #060504 100%); } .sf-page.yazi, .sf-page.bos { background: #000; }
      .sf-paper { width: 560px; max-height: 540px; padding: 34px 44px 38px; color: #33261a; background: linear-gradient(160deg, #efe3c6, #dccba4); box-shadow: 0 18px 60px rgba(0,0,0,.7), inset 0 0 70px rgba(120,84,40,.28); border-radius: 2px; }
      .sf-paper h4 { margin: 0 0 14px; font: 26px var(--sc); letter-spacing: 1px; color: #6a4a26; } .sf-paper p { margin: 0; font: 24px/1.42 var(--serif); }
      .sf-paper.mektup { padding: 60px 54px 66px; text-align: center; } .sf-paper.mektup h4 { display: none; } .sf-paper.mektup p { font-size: 40px; }
      .sf-paper.tutanak p { font-size: 20px; line-height: 1.38; } .sf-paper.tutanak { padding: 26px 44px 28px; }
      .sf-title { color: #efe4cc; font: 64px/1.15 var(--sc); letter-spacing: 3px; text-align: center; } .sf-title small { display: block; font: 21px var(--sc); letter-spacing: 7px; color: #b89a66; margin-bottom: 16px; }
      #sf-side { position: fixed; right: 54px; top: 50%; width: 320px; z-index: 9001; padding: 20px 22px 22px; color: #33261a; background: linear-gradient(160deg, #efe3c6, #dccba4); box-shadow: 0 12px 40px rgba(0,0,0,.6), inset 0 0 40px rgba(120,84,40,.25); opacity: 0; pointer-events: none; }
      #sf-side h4 { margin: 0 0 9px; font: 17px var(--sc); color: #6a4a26; } #sf-side p { margin: 0; font: 18px/1.42 var(--serif); }`;
    document.head.appendChild(st); for (const id of ['sf-dom', 'sf-side']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  },
  as(lang, fn) { const L = I18N.lang, D = I18N.dict; I18N.lang = lang; I18N.dict = lang === 'tr' ? null : I18N.packs.en.t; try { return fn(); } finally { I18N.lang = L; I18N.dict = D; } },
  /* Türkçe söz → İngilizcesi: hikâyenin bütün metinleri iki dilde yan yana gezilir */
  dict() {
    const M = {}, walk = (f) => { const a = SF.as('tr', () => f([])), b = SF.as('en', () => f([])); a.forEach((x, i) => { if (b[i] && b[i] !== x) M[x] = b[i]; }); };
    const nodes = (L, o, d = 0) => { for (const n of L || []) { if (Array.isArray(n)) { if (n[0] !== '-') o.push(tSex(n[1])); } else if (n && d < 6) for (const q of n.ask || []) { o.push(tSex(q.t)); nodes(q.go, o, d + 1); } } return o; };
    for (const T of [TALE_SAY, TALE_AFTER, TALE_ME]) walk((o) => { for (const k in T) o.push(tSex(T[k]())); return o; });
    for (const k in TALE_TALK) walk((o) => (k === 'sorular' ? nodes([{ ask: TALE_TALK[k]() }], o) : nodes(TALE_TALK[k](), o)));
    for (const k in TALE_PAPER) walk((o) => { o.push(...TALE_PAPER[k]()); return o; }); return M;
  },
  en(x) { const T = SF._d || (SF._d = SF.dict()), k = Object.keys(I18N.packs.en.t).length ? I18N.packs.en.t[x] : null; return T[x] || k || null; },

  /* oyunu sahneden önceki hâle getir */
  async ready(it) {
    for (let k = 0; k < 400 && (Film.cur || Film.hand || G.state !== 'play'); k++) { if (Film.cur) Film._end(Film.cur); G.state = 'play'; UI.closeAll(); await new Promise(r => setTimeout(r, 40)); }
    const P = G.player, T = G.tale; UI.closeAll(); G.state = 'play'; if (P.riding) P.dismount(); P.sitAt = null; G.insideB = null; G.camp = null; P.dead = false; P.hp = P.maxHp || P.hp; G.law.level = 0;
    if (T) { T.pf.sayfa = T.pf.sayfa || 1; T.pf.tutanak = 1; T.pebble = 0; T.mute = 1e9; }
    G.clock = 1440 * 3 + 600; while (G.season !== (it.season || 0)) G.clock += 1440; G.clock = Math.floor(G.clock / 1440) * 1440 + (it.hour || 10.5) * 60; G.world.setSeason(G.season);
    const st = G.taleStone(), tw = (id) => G.world.towns.find(t => t.id === id), at = Array.isArray(it.at) ? it.at : it.at === 'tas' ? [st[0] - 30, st[1] + 26] : it.at ? [tw(it.at).x * 16, tw(it.at).y * 16] : [22902, 21722];
    if (it.at === 'harlow') { at[0] = 25611; at[1] = 19786; } P.x = at[0]; P.y = at[1]; G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }; SF.hero(SF.OLD.has(it.id));
    if (G.horse) { G.horse.dead = false; } G.camSnap && G.camSnap();
  },
  OLD: new Set(['tas', 'giris', 'tutanak', 'garrick2', 'marsh3', 'oakes2', 'reddick2', 'reyes2', 'ates', 'yaz', 'sonkis', 'son']),
  /* oyunun kendi işlevinin başlattığı filmler (tren, posta arabası, salonda oturma) */
  GO: {
    tren() {   // Garrick'ten sonra San Rafael'e; raylar oraya kadar gitmiyorsa oyunun kendi aktarmasıyla
      const L = G.world.towns.filter(t => t.station), B = L.find(t => t.id === 'sanrafael') || L[0], len = (a, b) => { const R = G.railRoute(a, b), V = R ? null : G.railVia(a, b); return R ? R.len : V ? V.line.len : 0; };
      const A = L.filter(t => t !== B && len(t, B) > 3000).sort((a, b) => (b.id === 'stclement') - (a.id === 'stclement') || Math.abs(len(a, B) - 9000) - Math.abs(len(b, B) - 9000))[0]; if (!A) throw new Error('hat yok: ' + L.map(t => t.id + ' ' + Math.round(len(t, B))).join(', '));
      G.player.x = A.x * 16; G.player.y = A.y * 16; G.trainStart(A, B);
    },
    araba() { const L = G.world.towns, B = L.find(t => t.id === 'fortmercy'), A = L.filter(t => t !== B && G.stageStop(t)).sort((a, b) => dist(a.cx, a.cy, B.cx, B.cy) - dist(b.cx, b.cy, B.cx, B.cy))[0]; const q = G.stageStop(A); G.player.x = q.x; G.player.y = q.y; const r = Math.random; Math.random = () => 0.5; try { G.stageStart(A, B); } finally { Math.random = r; } },
    salon() { const b = G.world.towns.find(t => t.id === 'harlow').buildings.find(q => q.type === 'saloon'), P = G.player; let s = null; for (let y = b.y + 2; y < b.y + b.h - 1 && !s; y++) for (let x = b.x + 1; x < b.x + b.w - 1 && !s; x++) { P.x = x * 16 + 8; P.y = y * 16 + 8; G.insideB = b; if (!G.world.blocked(P.x, P.y, 5)) s = G.restSpot(); } if (!s) throw new Error('salonda oturacak yer yok'); G.clock = Math.floor(G.clock / 1440) * 1440 + 19 * 60; G.restSit(s); Film.play('otur', { s, h0: 19.2, h1: 21.2, txt: '', crowd: { looks: [1, 2, 3, 4].map(i => randomLook(i % 2 ? 'm' : 'f', new RNG(77 + i))) }, sat: true }); },
  },
  /* sahne yürürken oyunun kendi döngüsü durur (adımları biz atarız); ses geçişi döngüyle yürüdüğü için açık kalır */
  gate(on) { const g = window.__sfGate; if (!g || SF.tick) return; g.on = on; if (!on) for (const f of g.q.splice(0)) requestAnimationFrame(f); },
  async open(it) {
    SF.gate(false); document.body.classList.remove('sf-hide');
    const wait = async (f, n, m) => { for (let k = 0; k < n; k++) { if (f()) return; await new Promise(r => setTimeout(r, 30)); } throw new Error(it.id + ': ' + m); };
    SF.S = null; SF.n = 0; SF.subs = []; SF.papers = []; SF.ask = null; SF.ans = (it.ans || []).slice(); SF.log = { music: [] };
    if (it.film === 'acilis') { await wait(() => Film.cur && Film.cur.phase === 'play', 5000, 'açılış başlamadı'); }
    else {
      await SF.ready(it); const o = Object.assign({}, it.o || {}); if (typeof o.b === 'string') { const [t, y] = o.b.split('/'); o.b = G.world.towns.find(q => q.id === t).buildings.find(q => q.type === y); }
      if (it.go) SF.GO[it.go](); else { if (!Film.has(it.film)) throw new Error('film yok: ' + it.film); Film.play(it.film, o); }
      await wait(() => Film.cur && Film.cur.phase === 'play', 3000, 'sahne başlamadı');
    }
    const S = SF.S = Film.cur; if (it.kart === 0) S.cards.length = 0; S.test = SF.tick || (() => {}); SF.gate(true); SF.light(!!S.inB); if (S.inB) S.radius = 420; return true;   // odada geçen sahnede dışarının uzağı görünmez: çizilmez
  },
  /* örnek sayıları gözle ayrılmayan yerden kısılır; odada havadaki ışık ve hareket bulanıklığı görünmüyor */
  light(room) { const F = D3.film, q = F.TIERS[F.tier]; if (F.tier) { q.vol = room ? 0 : 4; q.mb = room ? 0 : 6; } },
  /* bir adım: cevap verilecekse verilir, sahne 1/24 sn yürür */
  step(draw) {
    const S = SF.S, D = S.dg;
    if (D && D.ask) {
      if (!SF.ask) { const re = SF.ans.shift(), q = D.ask.find(a => re && re.test(a.t)); if (!q) throw new Error('cevap yok: ' + re + ' / ' + D.ask.map(a => a.t).join(' | ')); const quiet = /^\(/.test(q.t); SF.ask = { q, t: S.t + 0.35, d: quiet ? 0.1 : Math.max(1.5, 0.75 + q.t.length * 0.052) }; if (!quiet) SF.subs.push({ t: SF.ask.t, d: SF.ask.d, who: 'P', x: q.t }); }
      else if (S.t >= SF.ask.t + SF.ask.d) { SF.ask.q.fn(); SF.ask = null; }
    }
    SF.n++; const each = draw ? null : () => {}; Film.seek(SF.n / SF.FPS, 1 / SF.FPS, each); if (!draw && S.si < 0) Film.seek(SF.n / SF.FPS + 1e-9, 1 / SF.FPS, each);
  },
  get done() { const S = SF.S; return !(S.dg && !S.dg.done) && S.t >= S.total - 1 / SF.FPS; },
  /* sayfanın kendi katmanları: kâğıt, yazı */
  dom() {
    const S = SF.S, d = document.getElementById('sf-dom'), p = document.getElementById('sf-side'), E = Film.ease; let q = null;
    if (S.dom) { d.classList.add('on'); S.dom(S.t, d); d.classList.add('on'); } else if (d.className) { d.className = ''; d.dataset.id = ''; d.innerHTML = ''; }
    for (const x of SF.papers) if (S.t >= x.t && S.t < x.t + x.d) q = x; if (q && p.dataset.t !== '' + q.t) { p.dataset.t = q.t; p.innerHTML = q.html; }
    const k = q ? Math.min(E((S.t - q.t) / 0.6), E((q.t + q.d - S.t) / 0.6)) : 0; p.style.opacity = k.toFixed(3); p.style.transform = `translate(${(24 * (1 - k)).toFixed(1)}px, -50%) rotate(0.6deg)`;
  },
  /* kurgudaki yeri (edit.js in/out) saniye olarak */
  at(v, d) { if (v === undefined || v === null) return d; if (typeof v === 'number') return v; const i = +v.slice(1), S = SF.S; if (S.dg && !S.dg.done && i < 0) return d; void S.dur; return S.shots[i < 0 ? S.shots.length + i : i].t0; },
  /* bir kare; io: [in, out]. Dışında kalan kare yalnız yürütülür */
  frame(io = []) {
    const S = SF.S, t = (SF.n + 1) / SF.FPS, on = t > SF.at(io[0], 0) - 3 / SF.FPS && t < SF.at(io[1], 1e9) + 3 / SF.FPS, dark = S.black && S.black(t) >= 1 && S.blk >= 1;
    if (!on || S.dom || dark) { SF.step(false); if (S.dom) { Film.el.black.style.opacity = 0; Film.el.a.style.opacity = 0; } } else SF.step(true);
    SF.dom(); return { done: SF.done, on };
  },
  /* karenin kendisi (JPEG, base64). Üstte yazı ya da kâğıt varsa null: o kare ekrandan alınır. Yazısız karede film
     katmanı gizlidir; tarayıcı ekranı boşuna birleştirmez */
  async grab() {
    const S = SF.S, e = Film.el, op = (q) => +(q.style.opacity || 0), side = document.getElementById('sf-side'), txt = !!S.dom || op(e.card) > 0.002 || op(side) > 0.002;
    document.body.classList.toggle('sf-hide', !txt); if (txt) return null;
    const c = SF.cv || (SF.cv = new OffscreenCanvas(innerWidth, innerHeight)), x = SF.cx || (SF.cx = c.getContext('2d', { alpha: false })); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    const k = op(e.black), lay = (q, a) => { if (a > 0.002) { x.globalAlpha = a; x.drawImage(q, 0, 0, c.width, c.height); } }; if (k < 1) { lay(e.a, op(e.a)); lay(e.b, op(e.b)); if (k > 0) { x.globalAlpha = k; x.fillRect(0, 0, c.width, c.height); } }
    const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.96 })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
  },
  /* zaman çizelgesi: iki geçiş karşılaştırılır, altyazı buradan yazılır */
  sheet() {
    const S = SF.S, r = (v) => Math.round(v * 1000) / 1000, L = S.lines.filter(l => l.x).map(l => ({ t: r(l.t), d: r(l.d), who: l.who2 || l.who || null, x: l.x })).concat(SF.subs.map(l => ({ t: r(l.t), d: r(l.d), who: l.who, x: l.x }))).sort((a, b) => a.t - b.t);
    for (const l of L) { l.en = SF.en(l.x) || (/^[^a-zçğıöşü]*$/i.test(l.x) ? l.x : null); }
    return { n: SF.n, total: r(S.total), shots: S.shots.map(c => [r(c.t0), r(c.d)]), lines: L, cards: S.cards.map(c => ({ t: r(c.at), d: c.d, x: c.html.replace(/<\/small>/, ' · ').replace(/<[^>]+>/g, '') })), music: SF.log.music };
  },
  close() { SF.gate(false); document.body.classList.remove('sf-hide'); const S = SF.S; if (Film.cur === S) Film._end(S); SF.S = null; const d = document.getElementById('sf-dom'); d.className = ''; d.innerHTML = ''; d.dataset.id = ''; document.getElementById('sf-side').style.opacity = 0; },

  /* ---- ses geçişi ---- */
  async recOn() {
    const c = Audio_.ctx; if (!SF.node) {
      await c.audioWorklet.addModule('/tools/story-film/recorder.js'); SF.node = new AudioWorkletNode(c, 'sf-rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }); c.__out.connect(SF.node); SF.node.connect(c.destination);
    }
    SF.buf = []; SF.node.port.onmessage = (e) => { if (SF.buf) SF.buf.push(e.data); };
  },
  sound(S) {   // js/film.js sound(): gerçek zamanlı oynatmadaki sesler
    while (S.cueI < S.cues.length && S.cues[S.cueI].at <= S.t) { const c = S.cues[S.cueI++]; if (S.t - c.at < 0.6) typeof c.name === 'function' ? c.name.call(S) : Audio_.cineSfx(c.name, c.o); }
    for (const l of S.lines) if (!l.on && S.t >= l.t) { l.on = true; if (S.t - l.t < 0.8) Audio_.voice(l.vt || l.text, 'tr', { sex: l.sex, rev: 0, vol: l.vol || 1 }); }
    if (S.ambAt) { const A = S.ambAt.call(S, S.t); if (A) for (const k of Audio_.CINE_LOOPS) { const v = A[k] || 0; if (Audio_.cineL && Math.abs((Audio_.cineL[k] || 0) - v) > 0.004) { Audio_.cineL[k] = v; Audio_.setLoop(k, v); } } }
    if (S.music && S.music.at !== undefined && !S.mus && S.t >= S.music.at) { S.mus = true; Audio_.cineTheme(S.music.from || 0, S.music.vol === undefined ? 1 : S.music.vol, S.music.fade || 3); }
  },
  async record(it) {
    const c = Audio_.ctx; await SF.recOn(); let t0 = null, end = null, late = 0, err = null;
    const done = new Promise((res) => {
      SF.tick = (S) => { try {
        if (SF.S !== S) return;   // sahne daha open() tarafından devralınmadı
        if (end !== null) { if (c.currentTime > end) res(); return; } if (t0 === null) { t0 = c.currentTime + 0.05; return; }
        const want = Math.floor((c.currentTime - t0) * SF.FPS); if (want - SF.n > 3) late = Math.max(late, want - SF.n);
        while (SF.n < want && !SF.done) { SF.step(false); SF.sound(S); } if (SF.done && end === null) end = c.currentTime + 1.2;
      } catch (e) { err = e; res(); } };
    });
    await SF.open(it); await done; SF.tick = null; if (err) throw err; const sheet = SF.sheet(); sheet.late = late; await new Promise(r => setTimeout(r, 150));
    const f0 = Math.round(t0 * c.sampleRate), len = Math.round((end - t0) * c.sampleRate), out = new Int16Array(len * 2); let miss = 0;
    for (const [f, a, b] of SF.buf) { const o = f - f0; if (!a) { if (o >= 0 && o < len) miss++; continue; } for (let i = 0; i < a.length; i++) { const k = o + i; if (k >= 0 && k < len) { out[k * 2] = Math.max(-1, Math.min(1, a[i])) * 32767; out[k * 2 + 1] = Math.max(-1, Math.min(1, (b || a)[i])) * 32767; } } }
    SF.buf = null; SF.close(); SF.pcm = new Uint8Array(out.buffer); return { sheet, rate: c.sampleRate, bytes: SF.pcm.length };
  },
  part(i, n) { const a = SF.pcm.subarray(i, i + n); let s = ''; for (let k = 0; k < a.length; k += 32768) s += String.fromCharCode.apply(null, a.subarray(k, k + 32768)); return btoa(s); },
};
