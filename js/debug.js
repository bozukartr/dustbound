'use strict';
/* ==========================================================
   FRONTIER'S END — hata ayıklama modu (Ctrl+Alt+C)
   - Aletler ve panel js/debugkit.js içindedir (arama, sabitler, Yenilikler,
     sekmeler, küçülen gösterge). Burada: şifre, hileler, işlemler, canlı
     değerler, darboğaz ölçümü, katmanlar. Telefonda FPS göstergesine
     bir saniye basılı tutmak açar.
   - Katmanlar oyunun düşük çözünürlüklü tuvaline değil, ekranın üstündeki
     tam çözünürlüklü ayrı bir tuvale çizilir (yazılar net okunur).
   - Hile sayılan bir şey kullanılırsa o kayıtta başarımlar kapanır.
   ========================================================== */
const Debug = {
  open: false,
  tab: 'pins',
  opt: {
    god: false, ammo: false, stamina: false, noclip: false, nolaw: false, speed: 1,
    timeScale: 1, freeze: false, clickTp: false,
    ovHit: false, ovSolid: false, ovLabels: false, ovRoutes: false, ovCombat: false, ovWagons: false, ovAim: false, ovLaw: false, ovChunks: false, hideHud: false,
  },
  perf: { frames: new Float32Array(180), fi: 0, upd: 0, ren: 0, ovl: 0, last: 0 },
  log: [],
  logFilter: 'all',
  townSel: null,

  /* ---------------- kurulum ---------------- */
  install() {
    // kısayol: pencerenin yakalama aşamasında, oyunun çömelme tuşundan (C) önce
    window.addEventListener('keydown', e => {
      if (this.pin) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.pinKey(e); return; }
      if (e.code === 'KeyC' && e.ctrlKey && e.altKey) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (!e.repeat) this.toggle();
      }
    }, true);
    // günlük: hatalar ve oyun bildirimleri
    const ce = console.error.bind(console);
    console.error = (...a) => { this.addLog('error', a.map(x => (x && x.message) || String(x)).join(' ')); ce(...a); };
    const cw = console.warn.bind(console);
    console.warn = (...a) => { this.addLog('warn', a.map(String).join(' ')); cw(...a); };
    window.addEventListener('error', e => this.addLog('error', `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
    window.addEventListener('unhandledrejection', e => this.addLog('error', String(e.reason)));
    const feed = UI.feed.bind(UI);
    UI.feed = (t, k) => { this.addLog(k === 'warn' ? 'warn' : 'game', String(t).replace(/<[^>]*>/g, '')); return feed(t, k); };
    // zamanlama ve oyun hızı
    const upd = G.update, ren = G.render;
    G.update = function (dt) {
      const t0 = performance.now();
      Debug.preUpdate();
      const ts = Debug.opt.timeScale, clk = this.clock;
      if (ts > 1.01) { const n = Math.ceil(ts); for (let k = 0; k < n; k++) upd.call(this, dt * ts / n); }
      else upd.call(this, dt * ts);
      if (Debug.opt.freeze && this.state === 'play') this.clock = clk;
      Debug.perf.upd = lerp(Debug.perf.upd, performance.now() - t0, 0.1);
    };
    G.render = function (dt) {
      const t0 = performance.now();
      ren.call(this, dt);
      Debug.perf.ren = lerp(Debug.perf.ren, performance.now() - t0, 0.1);
      Debug.frameTick();
    };
    // noclip ve hız çarpanı: oyuncu ve bindiği binek
    const mv = Ent.prototype.move;
    Ent.prototype.move = function (dx, dy) {
      const o = Debug.opt, P = G.player;
      if ((o.noclip || o.speed !== 1) && P && (this === P || this === P.riding)) {
        dx *= o.speed; dy *= o.speed;
        if (o.noclip) { this.x += dx; this.y += dy; return true; }
      }
      return mv.call(this, dx, dy);
    };
    // kanun görmesin
    const crime = G.crime;
    G.crime = function (...a) { if (Debug.opt.nolaw) return; return crime.apply(this, a); };
    // hile kullanılan kayıtta başarım yok
    const unlock = G.unlock, check = G.checkAchievements;
    G.unlock = function (id) { if (this.debugUsed) return; return unlock.call(this, id); };
    G.checkAchievements = function () { if (this.debugUsed) return; return check.call(this); };
    // Alt+tık ile ışınlanma
    window.addEventListener('mousedown', e => {
      if (!this.opt.clickTp || !e.altKey || G.state !== 'play' || !G.player) return;
      const [wx, wy] = this.screenToWorld(e.clientX, e.clientY);
      this.teleport(wx, wy);
      e.stopImmediatePropagation();
    }, true);
    this.build();
  },

  toggle() {
    if (!G.world || !G.player || (G.state !== 'play' && G.state !== 'dead')) return;
    if (!this.open && !this.unlocked) { this.askPin(); return; }
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    if (this.open) { this.place(); this.renderTab(); this.refresh(true); }
    else { Input.textFocus = false; }
    Audio_.ui('move');
  },
  /* ---------------- şifre ----------------
     Panel 4 haneli bir şifreyle açılır (oturum boyunca bir kez sorulur).
     Şifre kaynakta düz yazılmaz; yalnızca özeti tutulur. */
  PIN_HASH: '144crf48',
  pinHash(p) {
    const f = s => { let h = 0x811c9dc5; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
    let h = 'fe-dbg:' + p;
    for (let i = 0; i < 5000; i++) h = f(h).toString(36) + h.length;
    return h;
  },
  askPin() {
    if (this.lockUntil && performance.now() < this.lockUntil) { UI.feed(Tr`Çok fazla hatalı deneme. ${Math.ceil((this.lockUntil - performance.now()) / 1000)} sn bekle.`, 'warn'); return; }
    if (!this.pinEl) {
      const el = this.pinEl = document.createElement('div');
      el.id = 'dbg-pin'; el.className = 'dbg-pinwrap hidden';
      el.innerHTML = `<div class="dbg dbg-pinbox">
        <div class="dbg-pinic"><svg viewBox="0 0 24 24" class="dbg-ic"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.3"/></svg></div>
        <div class="dbg-pint">${Tr('Hata ayıklama modu')}</div>
        <div class="dbg-pins" id="dbg-pinmsg">${Tr('4 haneli şifreyi gir')}</div>
        <div class="dbg-pinbox4" id="dbg-pinbox4"><i></i><i></i><i></i><i></i></div>
        <div class="dbg-keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="esc" class="fn">${Tr('İptal')}</button><button data-k="0">0</button><button data-k="del" class="fn">⌫</button></div>
      </div>`;
      document.body.appendChild(el);
      for (const ev of ['mousedown', 'mouseup', 'wheel', 'contextmenu']) el.addEventListener(ev, e => e.stopPropagation());
      el.addEventListener('click', e => {
        e.stopPropagation();
        const b = e.target.closest('button');
        if (b) { b.blur(); this.pinKey({ code: b.dataset.k === 'esc' ? 'Escape' : b.dataset.k === 'del' ? 'Backspace' : 'Digit' + b.dataset.k }); }
        else if (e.target === el) this.closePin();
      });
    }
    this.pin = { v: '' };
    this.pinEl.classList.remove('hidden');
    this.pinDraw();
    Audio_.ui('move');
  },
  pinDraw(state) {
    const boxes = this.pinEl.querySelectorAll('#dbg-pinbox4 i'), v = this.pin ? this.pin.v : '';
    boxes.forEach((b, i) => { b.className = (i < v.length ? 'on' : '') + (i === v.length ? ' cur' : '') + (state ? ' ' + state : ''); });
  },
  pinKey(e) {
    const P = this.pin;
    if (!P || P.busy) return;
    const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (e.code === 'Escape') { this.closePin(); return; }
    if (e.code === 'Backspace') { P.v = P.v.slice(0, -1); this.pinDraw(); return; }
    if (!m || P.v.length >= 4) return;
    P.v += m[1];
    this.pinDraw();
    if (P.v.length < 4) return;
    P.busy = true;
    if (this.pinHash(P.v) === this.PIN_HASH) {
      this.pinDraw('ok');
      this.unlocked = true; this.fails = 0;
      Audio_.ui('ok');
      setTimeout(() => { this.closePin(); this.toggle(); }, 260);
    } else {
      this.fails = (this.fails || 0) + 1;
      this.pinDraw('bad');
      const box = this.pinEl.querySelector('.dbg-pinbox');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      Audio_.ui('error');
      const msg = this.pinEl.querySelector('#dbg-pinmsg');
      if (this.fails >= 3) {
        this.lockUntil = performance.now() + 30000; this.fails = 0;
        msg.textContent = Tr('Çok fazla hatalı deneme. 30 sn bekle.');
        setTimeout(() => this.closePin(), 1100);
      } else {
        msg.textContent = Tr('Yanlış şifre');
        setTimeout(() => { if (this.pin) { P.v = ''; P.busy = false; this.pinDraw(); } }, 650);
      }
    }
  },
  closePin() {
    this.pin = null;
    if (this.pinEl) { this.pinEl.classList.add('hidden'); this.pinEl.querySelector('#dbg-pinmsg').textContent = Tr('4 haneli şifreyi gir'); }
  },
  /* bir hile kullanıldı: kayıt işaretlenir */
  mark() {
    if (!G.debugUsed) { G.debugUsed = true; this.refresh(true); }
  },
  addLog(kind, msg) {
    const d = new Date();
    this.log.push({ kind, msg: msg.slice(0, 400), t: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}` });
    if (this.log.length > 300) this.log.shift();
    if (this.open && this.tab === 'log') this._logDirty = true;
    if (kind === 'error' && this.badge) this.badge.classList.add('on');
  },

  /* ---------------- her kare ---------------- */
  preUpdate() {
    const P = G.player, o = this.opt;
    if (!P || G.state !== 'play') return;
    G.godMode = o.god;
    if (o.ammo) for (const w of P.weapons) { const W = WEAPONS[w]; if (W.clip) P.clip[w] = W.clip; if (W.ammo) P.ammo[W.ammo] = AMMO[W.ammo].max; }
    if (o.stamina) { P.sta = P.maxSta; P.de = 100; if (P.riding && P.riding.maxSta) P.riding.sta = P.riding.maxSta; }
    if (o.nolaw && G.law.level > 0) { G.lawLoc = null; G.law.level = 0; for (const e of G.ents) if (e.isLaw && e.hostile && !e.personal) { e.hostile = false; e.state = 'idle'; } }
  },
  frameTick() {
    const p = this.perf, now = performance.now();
    if (p.last) { p.frames[p.fi] = now - p.last; p.fi = (p.fi + 1) % p.frames.length; }
    p.last = now;
    this.drawOverlay();
    if (!this.open) return;
    this._t = (this._t || 0) + 1;
    if (this._t % 6 === 0) this.refresh();
    if (this._t % 4 === 0) this.drawGraph();
  },

  /* ---------------- yardımcılar ---------------- */
  screenToWorld(cx, cy) {
    const c = G.canvas, r = c.getBoundingClientRect(), k = G.vw / r.width;
    return [G.cam.ox + (cx - r.left) * k, G.cam.oy + (cy - r.top) * k];
  },
  ahead(d = 40) { const P = G.player, a = P.riding ? P.riding.ang : P.ang; return [P.x + Math.cos(a) * d, P.y + Math.sin(a) * d]; },
  teleport(x, y) {
    const P = G.player, W = G.world;
    if (W.blocked(x, y, 4) && !this.opt.noclip) {
      // en yakın boş yer
      for (let r = 8; r < 200; r += 8) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (!W.blocked(nx, ny, 4)) { x = nx; y = ny; r = 999; break; } }
    }
    if (P.riding) { P.riding.x = x; P.riding.y = y; if (P.riding.trail) P.riding.trail(true); }
    P.x = x; P.y = y; G.cam.x = x; G.cam.y = y;
    this.mark();
  },
  /* ---- canlı değerler ---- */
  set(id, v) { const e = this.el.querySelector('#dbg-v-' + id); if (e && e._v !== v) { e._v = v; e.innerHTML = v; } },
  refresh(force) {
    if (!this.open) return;
    const P = G.player, W = G.world, p = this.perf;
    let sum = 0, n = 0, worst = 0;
    for (const f of p.frames) if (f > 0) { sum += f; n++; worst = Math.max(worst, f); }
    const avg = n ? sum / n : 16.7;
    const q = (id, v, cls) => { const e = this.el.querySelector(id); if (e) { e.textContent = v; e.className = cls || ''; } };
    q('#dbg-fps', Math.round(1000 / avg), avg > 33 ? 'bad' : avg > 20 ? 'mid' : 'good');
    q('#dbg-ft', avg.toFixed(1) + ' ms', 'dk-ms');
    this.el.querySelector('#dbg-sub').textContent = G.timeStr(); this.foot(); if (this.min) return;
    for (const r of this.el.querySelectorAll('[data-sl]')) { if (document.activeElement === r) continue; const x = this.tool(r.dataset.sl), v = x.get(); if (+r.value !== v) r.value = v; const b = r.parentNode.querySelector('b'), t = x.txt ? x.txt() : v + x.u; if (b.textContent !== t) b.textContent = t; }
    if (this.q) return;
    switch (this.tab) {
      case 'overview': {
        const tx = P.x >> 4, ty = P.y >> 4, t = W.townAt(P.x, P.y, 20), env = G.envCache || {};
        this.set('px', `${Math.round(P.x)}, ${Math.round(P.y)}`);
        this.set('tile', `${tx}, ${ty} <i>/</i> ${Math.floor(P.x / CPX)}, ${Math.floor(P.y / CPX)}`);
        this.set('ground', `${W.biomeAt(P.x, P.y)} <i>${Tr('yükselti')} ${W.elev[ty * WW + tx]}</i>`);
        this.set('region', W.regionAt(P.x, P.y));
        this.set('place', (t ? t.n : '—') + (G.insideB ? ` <i>/ ${G.insideB.name}</i>` : ''));
        this.set('date', `${G.dateStr()} <i>• ${G.age} ${Tr('yaş')}</i>`);
        const wn = { clear: Tr('Açık hava'), cloudy: Tr('Bulutlu'), rain: Tr('Yağmurlu'), storm: Tr('Fırtınalı'), fog: Tr('Sisli') }[G.weather.type] || G.weather.type;
        this.set('weather', `${wn} <i>i ${G.weather.i.toFixed(2)} • ${Tr('yağmur')} ${(env.rain || 0).toFixed(2)}</i>`);
        this.set('temp', `${G.feltTemp.toFixed(1)}° <i>${Tr('ortam')} ${G.ambientTemp(P.x, P.y).toFixed(1)}° • ${Tr('ateş')} +${(G.fireHeat || 0).toFixed(0)} • ${Tr('yük')} ${(G.heatLoad || 0).toFixed(2)}/${(G.coldLoad || 0).toFixed(2)}</i>`);
        const k = {}; for (const e of G.ents) k[e.kind] = (k[e.kind] || 0) + 1;
        const npcs = G.ents.filter(e => e.kind === 'npc'), res = npcs.filter(e => e.res).length, host = npcs.filter(e => e.hostile && !e.dead).length;
        this.set('ents', G.ents.length);
        this.set('npcs', `${npcs.length} <i>${Tr('sakin')} ${res} • ${Tr('düşman')} ${host}</i>`);
        this.set('animals', `${k.animal || 0} / ${k.horse || 0}`);
        this.set('other', `${k.wagon || 0} / ${(k.pelt || 0) + (k.prop || 0) + (k.camp || 0)}`);
        this.set('parts', `${G.parts.list.length} / ${G.projs.length}`);
        this.set('chunks', W.chunks.size);
        this.set('law', `${'★'.repeat(G.law.level)}${'☆'.repeat(5 - G.law.level)} <i>${fmtMoney(G.law.bounty)}</i>`);
        this.set('wit', G.reports.filter(r => !r.done).reduce((a, r) => a + r.ws.length, 0));
        this.set('honor', Math.round(G.honor));
        this.set('ver', `${GAME_VERSION} <i>${G.difficulty}</i>`); this.set('seed', G.seed);
        this.set('mem', performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : '—');
        this.set('ach', G.debugUsed ? `<span class="warn">${Tr('kapalı')}</span>` : `${Object.keys(G.achieved).length} / ${ACHIEVEMENTS.length}`);
        break;
      }
      case 'perf': {
        this.set('pavg', `${avg.toFixed(1)} <i>/ ${worst.toFixed(1)} ms</i>`); this.set('pupd', p.upd.toFixed(2) + ' ms'); this.set('pren', p.ren.toFixed(2) + ' ms');
        const sg = this.segs();
        this.SEGS().forEach(([k], i) => this.set('sg' + i, sg ? sg[k].toFixed(2) + ' ms' : '—'));
        this.set('sgfg', typeof HY !== 'undefined' && G.hy ? `${HY.stat.fg} / ${HY.stat.fgp}` : '—');
        break;
      }
      case 'town': this.refreshTown(force); break;
      case 'log': if (force || this._logDirty) this.refreshLog(); break;
    }
  },
  refreshTown() {
    const W = G.world, id = (this.el.querySelector('#dbg-town') || {}).value;
    const t = W.towns.find(x => x.id === id);
    if (!t) return;
    const R = G.residents(t);
    const out = R.filter(r => r.ent && !r.dead), inside = R.filter(r => !r.ent && r.inside && r.inside !== 'away' && !r.dead);
    this.set('tpop', `${R.length} <i>${t.spawned ? Tr('yüklü') : Tr('yüklü değil')}</i>`);
    this.set('tout', out.length); this.set('tin', inside.length);
    this.set('taway', `${R.filter(r => r.inside === 'away').length} / ${R.filter(r => r.dead).length}`);
    // gelişim: basamak, geçen yılki ve gelecek yılın tahmini gelişimi (nedenleriyle), bu yılın sayaçları, kader olayları
    const S = G.devOf(t);
    if (S) {
      const w = {}, g = G.devGrowth(t, G.dev.y + 1, w), Y = G.dev.yr[t.id] || {}, f3 = v => (v >= 0 ? '+' : '') + v.toFixed(3);
      this.set('dtier', `${G.devTierName(t)} <i>${Math.round(S.prog * 100)}%</i>`);
      this.set('dkind', G.devKind(t).n);
      this.set('dgrow', `${f3(S.g)} <i>${Tr('gelecek yıl')} ${f3(g)} = ${Tr('tür')} ${f3(w.base)} ${Tr('ray')} ${f3(w.rail)} ${Tr('şans')} ${f3(w.luck)} ${Tr('güvenlik')} ${f3(w.safety)} ${Tr('kader')} ${f3(w.fate)} ${Tr('oyuncu')} ${f3(w.player)}</i>`);
      this.set('dyr', `${Tr('suç')} ${Y.crime || 0} • ${Tr('temizlenen kamp')} ${Y.camp || 0} • ${Tr('teslim')} ${Y.bounty || 0} <i>${Tr('çevredeki kamp')} ${G.devCamps(t)}</i>`);
      this.set('dfate', G.devFates(t).map(f => `${f.id} ${f.y}`).join(', ') || '—');
      // görünür gelişim: yeni ve kapalı binalar, sokak düzeyi, yeni lambalar, nüfus, uygulanmayı bekleyen yıllar
      const fc = [0, 0, 0, 0, 0, 0]; for (const b of t.buildings) fc[bLv(b)]++;
      this.set('dphys', `${Tr('yeni bina')} ${G.devBuilt(t)} • ${Tr('kapalı')} ${G.devShutN(t)} • ${Tr('sokak')} ${[Tr('toprak'), Tr('çakıl'), Tr('arnavut kaldırımı'), Tr('asfalt')][G.devStreetLv(t)]} • ${Tr('lamba')} +${G.dev.lamps[t.id] || 0} • ${Tr('nüfus')} ${G.devPop(t)} <i>${Tr('cephe')} ${fc.join('/')} • ${Tr('bekleyen')} ${G.dev.pend.filter(p => p[0] === t.id).length}</i>`);
    }
    const tb = this.el.querySelector('#dbg-res');
    if (!tb) return;
    const rows = R.map((r, i) => {
      const e = r.ent, m = G.resMem && G.resMem[r.id], op = m ? Math.round(m.op || 0) : 0;
      const where = r.dead ? `<span class="bad">${Tr('ölü')}</span>` : e ? (e.staffOf ? Tr('tezgâhta') : e.state) : r.inside === 'away' ? Tr('kasaba dışı') : r.inside ? r.inside.name || r.inside.type : '—';
      const plan = e && e.plan ? e.plan.act : r.dead ? '' : G.schedule(r).act;
      return `<div class="dbg-tr ${e ? 'live' : ''}" data-res="${i}"><span class="n">${this.esc(r.name)}<small>${this.esc(G.occName(r))}</small></span><span>${plan}</span><span>${where}</span><span class="${op > 20 ? 'good' : op < -20 ? 'bad' : ''}">${op}</span></div>`;
    }).join('');
    const html = `<div class="dbg-tr hd"><span>${Tr('Ad / meslek')}</span><span>${Tr('Plan')}</span><span>${Tr('Nerede')}</span><span>${Tr('Fikir')}</span></div>` + rows;
    if (tb._h !== html) { tb._h = html; tb.innerHTML = html; }
  },
  refreshLog() {
    this._logDirty = false;
    const L = this.el.querySelector('#dbg-log');
    if (!L) return;
    const f = this.logFilter, list = this.log.filter(l => f === 'all' || l.kind === f).slice(-150);
    L.innerHTML = list.length ? list.map(l => `<div class="dbg-ll ${l.kind}"><time>${l.t}</time><span>${this.esc(l.msg)}</span></div>`).join('') : `<div class="dbg-empty">${Tr('Kayıt yok')}</div>`;
    L.scrollTop = L.scrollHeight;
  },
  /* başlıktaki küçük çizgi her zaman; Performans sekmesinde büyük grafik */
  drawGraph() { this.graph(this.el.querySelector('#dbg-spark'), 0); const g = this.tab === 'perf' && !this.min && this.el.querySelector('#dbg-graph'); if (g) this.graph(g, 1); },
  graph(c, big) {
    const x = c.getContext('2d'), w = c.width, h = c.height, p = this.perf, N = big ? p.frames.length : 60, F = p.frames.length, at = (k) => p.frames[(p.fi + F - N + k) % F], y = ms => h - Math.min(1, ms / 50) * (h - 6) - 3;
    x.clearRect(0, 0, w, h);
    if (big) { x.strokeStyle = 'rgba(255,255,255,0.08)'; x.lineWidth = 2; x.fillStyle = 'rgba(255,255,255,0.35)'; x.font = '18px ui-monospace, monospace'; for (const [ms, t] of [[16.7, '60'], [33.3, '30']]) { x.beginPath(); x.moveTo(0, y(ms)); x.lineTo(w, y(ms)); x.stroke(); x.fillText(t, w - 26, y(ms) - 5); } }
    x.beginPath(); for (let k = 0; k < N; k++) { const v = at(k); k ? x.lineTo(k / (N - 1) * w, y(v)) : x.moveTo(0, y(v)); } x.strokeStyle = '#e8b04b'; x.lineWidth = big ? 2.5 : 3; x.lineJoin = 'round'; x.stroke();
  },

  /* ---------------- işlemler ---------------- */
  tpTo(v) {
    const W = G.world, k = v.slice(0, 1), id = v.slice(2);
    if (k === 't') { const t = W.towns.find(x => x.id === id); this.teleport(t.spawn.x, t.spawn.y); } else if (k === 'o') { const p = G.oilPos(+id); this.teleport(p.x, p.y + 110); } else { const p = W.pois.find(x => String(x.id) === id); if (p) this.teleport(p.x, p.y + 30); }
  },
  setWeather(type) {
    const W = G.weather;
    W.type = type; W.t = 600;
    W.i = type === 'storm' ? 1 : type === 'rain' ? 0.6 : 0;
    W.cloud = type === 'clear' ? 0 : type === 'fog' ? 0.4 : type === 'cloudy' ? 0.5 : 0.8;
    W.fogI = type === 'fog' ? 1 : 0;
    G.envCache = G.localWeather(G.player.x, G.player.y);
    this.refresh(true);
  },
  spawnNpc(kind) {
    const [x, y] = this.ahead(50);
    const mounted = kind.endsWith('R') || kind === 'rider';
    const role = kind.replace(/R$/, '') === 'rider' ? 'traveler' : kind.replace(/R$/, '');
    const n = new NPC(x, y, role, { hostile: role === 'bandit', mounted, home: { x, y, r: 80 } });
    if (role === 'bandit') n.aggro = true;
    n.ang = Math.atan2(G.player.y - y, G.player.x - x);
    G.addEnt(n);
  },
  act(a) {
    const P = G.player, W = G.world;
    const money = { money1: 1, money10: 10, money100: 100, money1000: 1000 }[a];
    if (money) { P.money += money; this.mark(); return; }
    switch (a) {
      case 'save': G.saveGame(); break;
      case 'load': G.loadGame(G.slot); this.toggle(); break;
      case 'heal': P.hp = P.maxHp; P.poison = 0; this.mark(); break;
      case 'needs': P.hunger = P.thirst = P.energy = 100; P.sick = 0; P.poison = 0; G.heatLoad = G.coldLoad = 0; this.mark(); break;
      case 'clean': P.clean = 100; break;
      case 'weapons': for (const w of Object.keys(WEAPONS)) if (w !== 'fists' && !WEAPONS[w].throw) P.giveWeapon(w, true); this.act('refill'); this.mark(); break;
      case 'refill': for (const k of Object.keys(AMMO)) P.ammo[k] = AMMO[k].max; for (const w of P.weapons) if (WEAPONS[w].clip) P.clip[w] = WEAPONS[w].clip; this.mark(); break;
      case 'skills': for (const k in G.skills) G.skills[k].lv = 10; this.mark(); break;
      case 'horseHere': { const h = G.horse; if (h && !h.dead && !h.rider) { h.x = P.x + 18; h.y = P.y; h.state = 'idle'; h.spd = 0; } break; }
      case 'horseHeal': { const h = G.horse; if (h) { h.dead = false; h.hp = h.maxHp; h.sta = h.maxSta; } this.mark(); break; }
      case 'horseBond': { const h = G.horse; if (h) h.bond = 400; this.mark(); break; }
      case 'clearLaw': G.lawLoc = null; G.law.level = 0; G.law.bounty = 0; G.law.maskBounty = 0; for (const r of G.reports) r.done = true; G.reports = []; for (const e of G.ents) if (e.isLaw && e.hostile) { e.hostile = false; e.state = 'idle'; } this.mark(); break;
      case 'addBounty': G.law.bounty += 10; break;
      case 'h1': G.advanceClock(60); this.mark(); break;
      case 'h6': G.advanceClock(360); this.mark(); break;
      case 'd1': G.advanceClock(1440); this.mark(); break;
      // yıl atlama: ekran kararırken (kasabaların değişimi de görünmeden uygulanır)
      case 'y1': case 'y10': UI.fade(() => { G.advanceClock((a === 'y1' ? 1 : 10) * G.dpy * 1440); G.devFlush(true); }, a === 'y1' ? Tr('+1 yıl') : Tr('+10 yıl')); this.mark(); break;
      case 'season': { const per = G.dpy / 4, d = G.yearDay(), next = Math.floor(d / per + 1) * per; G.advanceClock(Math.max(1, Math.ceil((next - d) * 1440 - (G.clock % 1440)))); this.mark(); break; }
      case 'reveal': G.reveal.fill(1); G.rebuildFog(); this.mark(); break;
      case 'discover': for (const p of W.pois) G.discovered.add(p.id); this.mark(); break;
      case 'visit': for (const t of W.towns) G.visited.add(t.id); this.mark(); break;
      case 'tpWaypoint': if (G.waypoint) this.teleport(G.waypoint.x, G.waypoint.y); else UI.feed(Tr('Haritada hedef işaretli değil.'), 'warn'); break;
      case 'tpHorse': if (G.horse && !G.horse.dead) this.teleport(G.horse.x + 16, G.horse.y); break;
      case 'wagon': case 'stage': {
        // oyuncuya en yakın yol noktasına
        let best = null, bd = 1e12;
        for (const r of W.roads) for (let i = 1; i < r.pts.length - 1; i += 2) { const d = dist2(r.pts[i][0], r.pts[i][1], P.x, P.y); if (d < bd) { bd = d; best = [r, i]; } }
        if (best) G.addEnt(new Wagon(best[0], best[1], 1, a === 'stage'));
        break;
      }
      case 'hunters': if (G.law.bounty < HUNTER_MIN) G.law.bounty = 60; if (G.posse) G.posseLeave(); G.posse = null; G.hunterSpawn(); break;
      case 'horse': { const [x, y] = this.ahead(40); const h = new Horse(x, y, pick(Object.keys(HORSE_BREEDS)), { owner: 'npc' }); G.addEnt(h); break; }
      case 'killHostile': for (const e of G.ents) if (!e.dead && ((e.kind === 'npc' && (e.hostile || e.role === 'bandit' || e.role === 'hunter')) || (e.kind === 'animal' && e.state === 'attack'))) e.hurt(9999, 'npc'); break;
      case 'clearDead': G.rem = []; for (const e of G.ents) if ((e.dead && (e.kind === 'npc' || e.kind === 'animal')) || e.dead && e.kind === 'horse' && e !== G.horse || e.kind === 'gun' || e.rem1) e.remove = true; break;
      case 'clearAni': for (const e of G.ents) if (e.kind === 'animal' && dist2(e.x, e.y, P.x, P.y) < 600 * 600) e.remove = true; break;
      case 'townReload': { const t = W.towns.find(x => x.id === this.el.querySelector('#dbg-town').value); if (t && t.spawned) { t.spawned = false; t._res = null; for (const e of G.ents) if (e.town === t.id) e.remove = true; } this.refreshTown(true); break; }
      case 'loveTown': { const t = W.towns.find(x => x.id === this.el.querySelector('#dbg-town').value); for (const r of G.residents(t)) G.mem(r).op = 100; this.mark(); break; }
      case 'forget': G.resMem = {}; break;
      case 'logClear': this.log = []; this.refreshLog(); break;
      case 'bench': this.bench(); break;
      case 'slowCopy': if (navigator.clipboard) navigator.clipboard.writeText(BgWork.report()).catch(() => {}); UI.feed(Tr`Kare kaydı kopyalandı: ${BgWork.slow.length} uzun kare.`); break;
      case 'benchCopy': if (this.benchTxt && navigator.clipboard) navigator.clipboard.writeText(this.benchTxt).catch(() => {}); UI.feed(Tr('Ölçüm panoya kopyalandı.')); break;
      case 'logCopy': { const txt = this.log.map(l => `[${l.t}] ${l.kind.toUpperCase()} ${l.msg}`).join('\n'); if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {}); UI.feed(Tr('Günlük panoya kopyalandı.')); break; }
    }
    this.refresh(true);
  },

  /* ---------------- darboğaz ölçümü ---------------- */
  /* Çizim aşamaları sırayla kapatılıp (PERF_OFF) kare aralığı ölçülür. Kare aralığı ekran kartının işini de içerir: bir
     aşama kapatılınca kare kısalıyorsa o aşama pahalıdır. Oyunun kare başına işlemci süresi ayrıca yazılır. */
  // Melez çizimin kare başına işlemci süresi (HY.stat.seg, yumuşatılmış): adım → ad
  SEGS() {
    return [
      ['parçalar', Tr('Zemin parçaları')], ['zemin ayrıntıları', Tr('Zemin ayrıntıları (ot, su köpüğü)')], ['canlılar', Tr('Canlılar, mermiler, parçacıklar')],
      ['üst katman', Tr('Üst katman, örtüler, yükseklik tamponu')],
      ['ışık (GPU komutları)', Tr('GL komutları')], ['GPU bekleme', Tr('Ekran kartını bekleme')], ['2D üst katman', Tr('Son 2D katmanlar (bulut, hava, ton)')],
    ];
  },
  segs() {
    if (typeof HY === 'undefined' || !G.hy) return null;
    const r = {}; for (const [k] of this.SEGS()) r[k] = HY.stat.seg[k] || 0;
    return r;
  },
  BENCH() {
    return [
      ['clouds', Tr('Bulut gölgeleri')], ['tints', Tr('Renk tonları')], ['weather', Tr('Hava efektleri')],
      ['ground', Tr('Zemin ayrıntıları (ot, su köpüğü)')], ['creatures', Tr('Canlılar, mermiler, parçacıklar')],
      ['overlays', Tr('Üst katman (ağaç taçları)')], ['covers', Tr('Bina örtüleri')], ['chunks', Tr('Zemin parçaları')],
      ['upload', Tr('Renk tuvalini ekran kartına yükleme')], ['light', Tr('Işık geçişi')], ['bloom', Tr('Parlama')],
      ['present', Tr('Işıklı görüntüyü ekrana kopyalama')], ['hud', Tr('Arayüz (HUD)')],
    ];
  },
  async bench(o = {}) {
    if (this.benching) return;
    this.benching = true;
    const settle = o.settle || 400, win = o.win || 1200, hud = document.body.classList.contains('dbg-nohud');
    const show = (s, html) => { this.benchTxt = s; this.benchHtml = html || ''; const e = this.el && this.el.querySelector('#dbg-bench'); if (e) { if (html) e.innerHTML = html; else e.textContent = s; } };
    // ms boyunca kareler: zaman damgaları (kare aralığı) ve oyunun kare başına işlemci süresi
    const frames = (ms) => new Promise(res => {
      const ts = [], js = [], t0 = performance.now();
      const tick = (t) => { ts.push(t); js.push(G.jsMs || 0); if (performance.now() - t0 < ms || ts.length < 3) requestAnimationFrame(tick); else res({ ts, js }); };
      requestAnimationFrame(tick);
    });
    const measure = async () => {
      await frames(settle);
      const { ts, js } = await frames(win);
      return { ft: (ts[ts.length - 1] - ts[0]) / Math.max(1, ts.length - 1), js: js.reduce((a, b) => a + b, 0) / js.length };
    };
    const ST = this.BENCH(), rows = [];
    try {
      show(Tr('Ölçülüyor…'));
      const b0 = await measure(), sg = this.segs();
      for (let i = 0; i < ST.length; i++) {
        const [k, n] = ST[i];
        show(`${Tr('Ölçülüyor…')} ${i + 1}/${ST.length} · ${n}`);
        if (k === 'hud') document.body.classList.add('dbg-nohud'); else PERF_OFF[k] = true;
        try { rows.push([n, await measure()]); } finally { if (k === 'hud') document.body.classList.toggle('dbg-nohud', hud); else delete PERF_OFF[k]; }
      }
      const b1 = await measure();
      const R = this.benchReport(b0, b1, rows, sg);
      show(R.txt, R.html);
    } finally {
      for (const k in PERF_OFF) delete PERF_OFF[k];
      this.benching = false;
    }
  },
  benchReport(b0, b1, rows, sg) {
    const P = G.player, W = G.world, t = W.townAt(P.x, P.y, 20), base = (b0.ft + b1.ft) / 2, bj = (b0.js + b1.js) / 2;
    const f = (v) => v.toFixed(1), d = (v) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1), w = Math.max(...rows.map(r => r[0].length));
    const gpu = (typeof HY !== 'undefined' && HY.gpu()) || Platform.gpuProbe() || '?';
    const wn = { clear: Tr('Açık hava'), cloudy: Tr('Bulutlu'), rain: Tr('Yağmurlu'), storm: Tr('Fırtınalı'), fog: Tr('Sisli') }[G.weather.type] || G.weather.type;
    const head = [
      `${Tr('Ekran kartı')}: ${gpu}`,
      `${Tr('Pencere')} ${innerWidth}×${innerHeight} · DPR ${window.devicePixelRatio || 1} · ${Tr('Ölçek')} ${G.scale}x · ${G.hy ? (G.ds === 2 ? Tr('Melez') : Tr('Melez (yarım)')) : Tr('Klasik')} ${G.canvas.width}×${G.canvas.height}`,
      `${Tr('Sahne')}: ${t ? t.n : Tr('kasaba dışı')}${G.insideB ? ' / ' + G.insideB.name : ''} · ${G.timeStr()} · ${wn}`,
    ];
    const txt = [
      ...head,
      `${Tr('Hepsi açık')}: ${f(base)} ms (${Math.round(1000 / base)} FPS) · ${Tr('İşlemci')} ${f(bj)} ms · ${Tr('Başta ve sonda')} ${f(b0.ft)} / ${f(b1.ft)} ms`,
      ...(sg ? [`${Tr('Melez çizimin işlemci dökümü')}: ${this.SEGS().map(([k, n]) => `${n} ${f(sg[k])}`).join(' · ')} ms`] : []),
      Tr('Kapatınca: kare süresi / işlemci süresi farkı (ms)'),
      ...rows.map(([n, m]) => `  ${n.padEnd(w)}  ${d(m.ft - base).padStart(6)}  ${d(m.js - bj).padStart(6)}`),
    ].join('\n');
    // panelde: en çok kazandıran üç aşama (en az 1 ms) vurgulu
    const cut = Math.min(-1, rows.map(r => r[1].ft - base).sort((a, b) => a - b)[2]);
    const html = `<p class="dbg-note">${head.map(x => this.esc(x)).join('<br>')}</p><div class="dbg-rows">`
      + `<div class="dbg-r"><span>${Tr('Hepsi açık')} <i>${Math.round(1000 / base)} FPS</i></span><b>${f(base)} <i>/ ${f(bj)}</i></b></div>`
      + rows.map(([n, m]) => `<div class="dbg-r${m.ft - base <= cut ? ' hot' : ''}"><span>${this.esc(n)}</span><b>${d(m.ft - base)} <i>/ ${d(m.js - bj)}</i></b></div>`).join('')
      + `</div><p class="dbg-note">${Tr('Kapatınca: kare süresi / işlemci süresi farkı (ms)')}</p>`;
    return { txt, html };
  },

  /* ---------------- dünya katmanları (tam çözünürlük) ---------------- */
  anyOverlay() { const o = this.opt; return o.ovHit || o.ovSolid || o.ovLabels || o.ovRoutes || o.ovCombat || o.ovWagons || o.ovAim || o.ovLaw || o.ovChunks; },
  drawOverlay() {
    const cv = this.ov;
    if (!this.anyOverlay() || G.state !== 'play') { if (cv._on) { cv._on = false; cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); } return; }
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(innerWidth * dpr) || cv.height !== Math.round(innerHeight * dpr)) { cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); }
    cv._on = true;
    const c = cv.getContext('2d'), gc = G.canvas, r = gc.getBoundingClientRect(), k = r.width / G.vw;
    const C = G.cam, P = G.player, W = G.world, o = this.opt;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    const sx = wx => r.left + (wx - C.ox) * k, sy = wy => r.top + (wy - C.oy) * k;
    const vis = (x, y, m = 40) => x > C.ox - m && x < C.ox + G.vw + m && y > C.oy - m && y < C.oy + G.vh + m;
    c.lineWidth = 1.5; c.font = '600 11px system-ui, sans-serif'; c.textBaseline = 'middle';
    const tx0 = Math.max(0, (C.ox >> 4) - 1), ty0 = Math.max(0, (C.oy >> 4) - 1), tx1 = Math.min(WW - 1, ((C.ox + G.vw) >> 4) + 1), ty1 = Math.min(WH - 1, ((C.oy + G.vh) >> 4) + 1);
    if (o.ovChunks) {
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
      c.beginPath();
      for (let x = tx0; x <= tx1; x++) { c.moveTo(sx(x * TS), sy(ty0 * TS)); c.lineTo(sx(x * TS), sy(ty1 * TS + TS)); }
      for (let y = ty0; y <= ty1; y++) { c.moveTo(sx(tx0 * TS), sy(y * TS)); c.lineTo(sx(tx1 * TS + TS), sy(y * TS)); }
      c.stroke();
      c.strokeStyle = 'rgba(80,200,255,0.55)'; c.lineWidth = 2; c.fillStyle = 'rgba(80,200,255,0.9)';
      for (let x = Math.floor(C.ox / CPX); x <= Math.floor((C.ox + G.vw) / CPX); x++) for (let y = Math.floor(C.oy / CPX); y <= Math.floor((C.oy + G.vh) / CPX); y++) {
        c.strokeRect(sx(x * CPX), sy(y * CPX), CPX * k, CPX * k);
        c.fillText(`${x},${y}`, sx(x * CPX) + 5, sy(y * CPX) + 10);
      }
    }
    if (o.ovSolid) {
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
        const s = W.solid[y * WW + x];
        if (!s) continue;
        c.fillStyle = s === 3 ? 'rgba(255,210,60,0.45)' : s >= 16 ? 'rgba(255,140,60,0.28)' : s === 5 ? 'rgba(120,255,120,0.32)' : 'rgba(255,60,60,0.3)';
        c.fillRect(sx(x * TS), sy(y * TS), TS * k, TS * k);
      }
    }
    const col = { npc: '#ff6b6b', animal: '#51cf66', horse: '#fcc419', wagon: '#4dabf7', pelt: '#e599f7', prop: '#adb5bd', camp: '#ffa94d' };
    if (o.ovHit) {
      for (const e of G.ents) {
        if (!vis(e.x, e.y)) continue;
        c.strokeStyle = col[e.kind] || '#fff'; c.globalAlpha = e.dead ? 0.35 : 0.9;
        c.beginPath(); c.arc(sx(e.x), sy(e.y), (e.r || 4) * k, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(sx(e.x), sy(e.y)); c.lineTo(sx(e.x + Math.cos(e.ang) * (e.r + 4)), sy(e.y + Math.sin(e.ang) * (e.r + 4))); c.stroke();
        if (e.kind === 'wagon' && e.bx !== undefined) for (const q of e.circles()) { c.beginPath(); c.arc(sx(q[0]), sy(q[1]), q[2] * k, 0, TAU); c.stroke(); }
      }
      c.globalAlpha = 1; c.strokeStyle = '#fff'; c.beginPath(); c.arc(sx(P.x), sy(P.y), P.r * k, 0, TAU); c.stroke();
    }
    if (o.ovRoutes) {
      for (const e of G.ents) {
        const R = e.nav && e.nav.route; if (!e.res || !R || e.dead || !vis(e.x, e.y, 400)) continue;
        c.strokeStyle = 'rgba(99,230,190,0.85)'; c.setLineDash([6, 4]); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(sx(e.x), sy(e.y));
        for (let i = e.nav.ri || 0; i < R.length; i++) c.lineTo(sx(R[i][0]), sy(R[i][1]));
        c.stroke(); c.setLineDash([]);
        if (e.goal) { c.fillStyle = 'rgba(99,230,190,0.9)'; c.beginPath(); c.arc(sx(e.goal.x), sy(e.goal.y), 4, 0, TAU); c.fill(); }
      }
    }
    // çatışmadaki NPC'ler (haydut, kanun, ödül avcısı, koruma): rota (ulaşılamayan hedefte turuncu), son görülen yer (✕),
    // görmüyorsa oraya kesikli çizgi, görüyorsa oyuncuya ince çizgi; etiket: rol, durum, şarjör / yedek
    if (o.ovCombat) {
      for (const e of G.ents) {
        if (e.kind !== 'npc' || e.dead || (e.res && !e.isLaw) || !vis(e.x, e.y, 500)) continue;
        const fight = e.hostile || e.isLaw || !!e.guard || e.role === 'hunter';
        // çatışmada mı: haydut fark edince (aggro), kanun adamı düşmanken
        const inFight = e.isLaw ? e.hostile : e.role === 'bandit' || e.role === 'target' ? !!e.aggro : e.hostile;
        // algı (js/npcsense.js): görüş konisi (önde tam, yanda zayıf), şüphe çubuğu, şüphelendiği yer
        if (!inFight && G.senses(e) && (!e.isLaw || G.law.level > 0)) {
          const Rv = (SENSE.RANGE[e.isLaw ? 'law' : e.role] || 250) * G.litK() * G.stanceK() * G.weatherK() * (e.alertUntil > G.t ? 1.25 : 1) * k;
          const look = e.lookAt != null ? e.lookAt : e.ang, ex = sx(e.x), ey = sy(e.y);
          const cone = (a0, a1, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(ex, ey); c.arc(ex, ey, Rv, a0, a1); c.closePath(); c.fill(); };
          cone(look - SENSE.FOV, look + SENSE.FOV, 'rgba(255,212,59,0.13)');
          cone(look + SENSE.FOV, look + SENSE.SIDE, 'rgba(255,212,59,0.05)'); cone(look - SENSE.SIDE, look - SENSE.FOV, 'rgba(255,212,59,0.05)');
          if ((e.aw || 0) > 0.01) {
            const bx = ex - 12, by = ey - 30;
            c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(bx, by, 24, 4);
            c.fillStyle = e.aw >= SENSE.SUSPECT ? '#ffb02e' : '#ffe08a'; c.fillRect(bx, by, 24 * Math.min(1, e.aw), 4);
            c.fillStyle = '#fff'; c.fillRect(bx + 24 * SENSE.SUSPECT, by - 1, 1, 6);
          }
          if (e.awPt && e.awState === 'suspect') { const qx = sx(e.awPt.x), qy = sy(e.awPt.y); c.strokeStyle = '#ffb02e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(qx, qy - 6); c.lineTo(qx + 6, qy); c.lineTo(qx, qy + 6); c.lineTo(qx - 6, qy); c.closePath(); c.stroke(); }
        }
        // siper (js/npccombat.js): siper noktası yeşil kare, yana çıkış (atış) noktası küçük halka
        if (e.cov) { const C = e.cov; c.strokeStyle = 'rgba(105,219,124,0.95)'; c.lineWidth = 1.5; c.strokeRect(sx(C.x) - 4, sy(C.y) - 4, 8, 8); c.beginPath(); c.moveTo(sx(C.x), sy(C.y)); c.lineTo(sx(C.peek.x), sy(C.peek.y)); c.stroke(); c.beginPath(); c.arc(sx(C.peek.x), sy(C.peek.y), 3, 0, TAU); c.stroke(); }
        // arama noktaları: sıradaki parlak
        if (e.search) e.search.pts.forEach((q, i) => { c.strokeStyle = i === e.search.i ? 'rgba(116,192,252,1)' : 'rgba(116,192,252,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(sx(q.x), sy(q.y), 6, 0, TAU); c.stroke(); });
        const R = e.nav && e.nav.route;
        if (!fight && !R) continue;
        if (R) {
          c.strokeStyle = e.nav.partial ? 'rgba(255,146,43,0.95)' : 'rgba(255,212,59,0.9)'; c.setLineDash([6, 4]); c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(sx(e.x), sy(e.y));
          for (let i = e.nav.ri || 0; i < R.length; i++) c.lineTo(sx(R[i][0]), sy(R[i][1]));
          c.stroke(); c.setLineDash([]);
          c.fillStyle = c.strokeStyle;
          for (let i = e.nav.ri || 0; i < R.length; i++) c.fillRect(sx(R[i][0]) - 2, sy(R[i][1]) - 2, 4, 4);
        }
        if (!fight) continue;
        if (e.lkp) {
          const lx = sx(e.lkp.x), ly = sy(e.lkp.y);
          c.strokeStyle = 'rgba(255,90,90,0.95)'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(lx - 5, ly - 5); c.lineTo(lx + 5, ly + 5); c.moveTo(lx + 5, ly - 5); c.lineTo(lx - 5, ly + 5); c.stroke();
          if (!e.sees) { c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(sx(e.x), sy(e.y)); c.lineTo(lx, ly); c.stroke(); c.setLineDash([]); }
        }
        if (e.sees) { c.strokeStyle = 'rgba(255,90,90,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx(e.x), sy(e.y)); c.lineTo(sx(P.x), sy(P.y)); c.stroke(); }
        const st = !inFight ? (e.awState === 'suspect' ? 'suspect' : 'calm') + ((e.aw || 0) > 0.01 ? ' ' + e.aw.toFixed(2) : '')
          : e.dry ? 'dry' : e.reloadT > 0 ? 'reload' + (e.cov ? ' · cover' : '') : e.cov ? 'cover ' + e.cov.st : e.sees ? 'sees' : e.search ? `search ${e.search.i}/${e.search.pts.length} · ${Math.round(e.lostT || 0)}/${Math.round(e.search.dur)}s` : e.lkp ? 'seeks' : 'alert';
        this.tag(c, sx(e.x), sy(e.y) + 18, `${e.role}${e.mounted ? ' (rider)' : ''} · ${st}${inFight && e.mag !== undefined ? ' · ' + e.mag + '/' + e.spare : ''}${e.mor !== undefined && inFight ? ' · mor ' + e.mor.toFixed(2) : ''}${e.flank ? ' · flank' : ''}${e.retreat ? ' · retreat' : ''}${e.fleeing ? ' · flee' : ''}${e.state === 'surrender' ? ' · surrender' : ''}${e.post ? ' · sentry' : ''}${e.asleep ? ' · asleep' : e.state === 'sit' ? ' · by the fire' : ''}${e.nav && e.nav.partial ? ' · unreachable' : ''}`, inFight ? '#ff8787' : '#74c0fc');
      }
    }
    if (o.ovWagons) {
      for (const w of G.ents) {
        if (w.kind !== 'wagon' || !vis(w.x, w.y, 300)) continue;
        const pt = w.route ? w.route[w.ri] : w.path && w.path[w.pi + w.dir];
        c.strokeStyle = '#4dabf7'; c.lineWidth = 1.5;
        if (pt) { c.setLineDash([4, 4]); c.beginPath(); c.moveTo(sx(w.x), sy(w.y)); c.lineTo(sx(pt[0]), sy(pt[1])); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(sx(pt[0]), sy(pt[1]), 5, 0, TAU); c.stroke(); }
        if (w.bx !== undefined) { c.beginPath(); c.moveTo(sx(w.x), sy(w.y)); c.lineTo(sx(w.x - Math.cos(w.ang) * (w.motor ? 0 : WAGON_HITCH)), sy(w.y - Math.sin(w.ang) * (w.motor ? 0 : WAGON_HITCH))); c.lineTo(sx(w.bx), sy(w.by)); c.stroke(); }
        this.tag(c, sx(w.x), sy(w.y) - 22, `${w.stage ? 'stage' : 'freight'} ${Math.round(w.spd)}px/s ${w.parkT > 0 ? 'park ' + w.parkT.toFixed(0) : w.leg || ''}${w.driver ? '' : ' · no driver'}`, '#4dabf7');
      }
    }
    if (o.ovLaw) {
      const L = G.law;
      if (L.level > 0) { c.strokeStyle = 'rgba(255,80,80,0.8)'; c.setLineDash([8, 6]); c.beginPath(); c.arc(sx(L.lastX), sy(L.lastY), L.radius * k, 0, TAU); c.stroke(); c.setLineDash([]); }
      for (const e of G.ents) {
        if (e.kind !== 'npc' || e.dead) continue;
        if (e.witness && e.rTarget) { c.strokeStyle = 'rgba(255,170,60,0.9)'; c.beginPath(); c.moveTo(sx(e.x), sy(e.y)); c.lineTo(sx(e.rTarget.x), sy(e.rTarget.y)); c.stroke(); }
        if (e.isLaw && vis(e.x, e.y)) { c.strokeStyle = e.hostile ? 'rgba(255,80,80,0.5)' : 'rgba(120,160,255,0.35)'; c.beginPath(); c.arc(sx(e.x), sy(e.y), 260 * k, 0, TAU); c.stroke(); }
      }
    }
    if (o.ovAim) {
      const a = P.aimAng, R = (P.W && P.W.range) || 200;
      c.fillStyle = 'rgba(255,255,255,0.06)'; c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.beginPath(); c.moveTo(sx(P.x), sy(P.y)); c.arc(sx(P.x), sy(P.y), R * k, a - 0.35, a + 0.35); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#ffd43b'; c.beginPath(); c.moveTo(sx(P.x), sy(P.y)); c.lineTo(sx(P.x + Math.cos(a) * P.aimDist), sy(P.y + Math.sin(a) * P.aimDist)); c.stroke();
      if (P.lockTarget) { c.strokeStyle = '#ff6b6b'; c.lineWidth = 2; c.beginPath(); c.arc(sx(P.lockTarget.x), sy(P.lockTarget.y), 12, 0, TAU); c.stroke(); c.lineWidth = 1.5; }
      const it = UI.curInteract;
      if (it) { c.strokeStyle = '#63e6be'; c.beginPath(); c.arc(sx(it.x), sy(it.y), 10, 0, TAU); c.stroke(); this.tag(c, sx(it.x), sy(it.y) + 20, it.label, '#63e6be'); }
      this.tag(c, sx(P.x), sy(P.y) + 26, `steady ${(P.aimSteady || 0).toFixed(2)}${P.lockTarget ? ' · lock' : ''}`, '#ffd43b');
    }
    if (o.ovLabels) {
      for (const e of G.ents) {
        if (e.kind !== 'npc' || !vis(e.x, e.y)) continue;
        const plan = e.plan ? e.plan.act : e.role;
        const line = `${e.name.split(' ')[0]} · ${e.state}${plan ? ' · ' + plan : ''}${e.hostile ? ' · !' : ''} · ${Math.round(e.hp)}`;
        this.tag(c, sx(e.x), sy(e.y) - 26, line, e.hostile ? '#ff6b6b' : e.res ? '#63e6be' : e.isLaw ? '#74c0fc' : '#dee2e6');
      }
      for (const e of G.ents) if (e.kind === 'animal' && !e.dead && vis(e.x, e.y)) this.tag(c, sx(e.x), sy(e.y) - 18, `${e.type} · ${e.state}`, '#51cf66');
    }
  },
  tag(c, x, y, text, col) {
    const w = c.measureText(text).width + 10;
    c.fillStyle = 'rgba(12,14,18,0.78)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, y - 8, w, 16, 5) : c.rect(x - w / 2, y - 8, w, 16); c.fill();
    c.fillStyle = col; c.textAlign = 'center'; c.fillText(text, x, y + 0.5); c.textAlign = 'left';
  },
};
Object.assign(Debug, DebugKit);
Debug.install();
