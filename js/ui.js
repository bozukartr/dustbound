'use strict';
/* ==========================================================
   FRONTIER'S END — arayüz: HUD, menüler, harita, çanta, günlük,
   dükkanlar, mini oyunlar, karakter yaratma
   ========================================================== */

/* silah doldururken dönen tambur */
const CYL_SVG = '<svg class="w-cyl" viewBox="-10 -10 20 20"><circle r="9.2" fill="#8a8a92" stroke="#2a2a2e" stroke-width="1"/><circle cx="5.30" cy="0.00" r="2.1" fill="#16161a"/><circle cx="2.65" cy="4.59" r="2.1" fill="#16161a"/><circle cx="-2.65" cy="4.59" r="2.1" fill="#16161a"/><circle cx="-5.30" cy="0.00" r="2.1" fill="#16161a"/><circle cx="-2.65" cy="-4.59" r="2.1" fill="#16161a"/><circle cx="2.65" cy="-4.59" r="2.1" fill="#16161a"/><circle r="1.7" fill="#4a4a52"/></svg>';
/* koç ipuçlarının susması için gereken kullanım sayısı (çarkı iki kez aç, nişanla üç kez ateş et) */
const COACH_NEED = { wheel: 2, aim: 3 };

const UI = {
  stack: [],
  frame: 0,
  cache: {},
  curInteract: null,
  holdT: 0,

  init() {
    this.el = {
      hud: $('#hud'), feed: $('#feed'), help: $('#hud-help'), toasts: $('#toasts'), sub: $('#subtitle'), loc: $('#loc-title'),
      prompts: $('#prompts'), modals: $('#modals'), radar: $('#radar'), fader: $('#fader'),
    };
    this.rctx = this.el.radar.getContext('2d');
    this.mapCanvas = $('#mapcanvas');
    this.mctx = this.mapCanvas.getContext('2d');
    this.menuCanvas = $('#menubg');
    this.camp = new MenuCamp(this.menuCanvas);
    this.map = { zoom: 1, cx: 512, cy: 512, drag: null };
    $$('[data-g]').forEach(n => { n.innerHTML = Icons.glyph(n.dataset.g, n.closest('.core') ? (n.dataset.g === 'deadeye' ? '#7a1a10' : '#1a1612') : '#efe6d2'); });
    this.setupMapMouse();
    // karakter belgesinin yazı tipleri önceden yüklenir: ekran açılınca yedek yazı tipinden geçiş görünmesin
    if (document.fonts) for (const f of ["400 1em 'Old Standard TT'", "italic 400 1em 'Old Standard TT'", "700 1em 'Playfair Display'", "900 1em 'Playfair Display'", "400 1em 'Playfair Display SC'", "700 1em 'Playfair Display SC'", "400 1em 'Pinyon Script'"]) document.fonts.load(f, 'AaİıŞşĞğ').catch(() => {});
  },
  isModal() { return this.stack.length > 0; },
  top() { return this.stack[this.stack.length - 1]; },
  /* Telefonda sekme şeridi tek satırda kayar: seçili sekme görünür kalsın (ortaya kaydırılır). Pencere ilk çizildiğinde
     henüz sayfada olmayabilir: bir kare sonra ölçülür */
  tabsInView(el) {
    requestAnimationFrame(() => {
      for (const bar of $$('.p-tabs', el)) {
        const on = $('.tab.on', bar);
        if (!on || bar.scrollWidth <= bar.clientWidth + 1) continue;
        const r = on.getBoundingClientRect(), b = bar.getBoundingClientRect();
        bar.scrollLeft += (r.left + r.width / 2) - (b.left + b.width / 2);
      }
    });
  },

  /* ================= MODAL ÇEKİRDEĞİ ================= */
  makeModal(el, opts = {}) {
    const m = { el, opts, born: this.frame, alive: true, focusEl: null };
    m.navs = () => $$('.nav', el).filter(n => !n.classList.contains('disabled') && n.offsetParent !== null);
    m.setFocus = (n, silent) => {
      if (!n) return;
      if (m.focusEl) m.focusEl.classList.remove('focus');
      m.focusEl = n; n.classList.add('focus');
      n.scrollIntoView({ block: 'nearest' });
      if (!silent) Audio_.ui('move');
      if (opts.onFocus) opts.onFocus(n);
    };
    m.focusFirst = () => { const ns = m.navs(); const pref = ns.find(n => n.classList.contains('pref')); m.setFocus(pref || ns[0], true); };
    m.move = (dx, dy) => {
      const ns = m.navs();
      if (!ns.length) return;
      if (!m.focusEl || !ns.includes(m.focusEl)) { m.setFocus(ns[0]); return; }
      if (dx && m.focusEl.dataset.lr !== undefined) { m.focusEl._lr && m.focusEl._lr(dx); Audio_.ui('move'); return; }
      const r = m.focusEl.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bs = Infinity;
      for (const n of ns) {
        if (n === m.focusEl) continue;
        const q = n.getBoundingClientRect();
        const qx = q.left + q.width / 2, qy = q.top + q.height / 2;
        const ddx = qx - cx, ddy = qy - cy;
        const prim = dx ? ddx * dx : ddy * dy;
        if (prim <= 2) continue;
        const perp = dx ? Math.abs(ddy) : Math.abs(ddx);
        const s = prim + perp * 2.5;
        if (s < bs) { bs = s; best = n; }
      }
      if (!best && dy && opts.wrap !== false) best = dy > 0 ? ns[0] : ns[ns.length - 1];
      if (best) m.setFocus(best);
    };
    m.activate = () => { if (m.focusEl) m.focusEl.click(); };
    m.onBack = opts.onBack || (() => this.pop());
    return m;
  },
  push(m) {
    this.stack.push(m);
    this.el.modals.appendChild(m.el);
    this.mouseExits(m);
    if (!m.opts.noFocus) m.focusFirst();
    this.updatePauseState();
    return m;
  },
  /* Fareyle çıkış ve tıklanabilir tuş ipuçları (klavyesiz de her pencereden çıkılabilsin):
     - pencerenin içindeki her tuş simgesi ve onu saran düğme (data-act) tıklanınca o menü tuşuna basılmış sayılır
       (Input.tapAction: bir sonraki karede normal girdi yolundan işlenir; kendi girdisini okuyan pencerelerde de çalışır);
     - kapatılabilir panelin sağ üst köşesinde ✕ durur (Geri tuşuyla aynı iş). Panel içeriğini yeniden kurunca düğme
       silinir; gözlemci yeniden ekler. Seçim yapmadan çıkılamayan pencereler (noClose) ✕ almaz. */
  closable(m) { return !!m && m.el.classList.contains('panel') && !m.opts.noClose; },
  mouseExits(m) {
    const el = m.el;
    if (!el._actBound) {
      el._actBound = true;
      el.addEventListener('click', (e) => {
        const a = e.target.closest ? e.target.closest('[data-act]') : null;
        if (!a || !el.contains(a) || this.top() !== el._modal || a.disabled) return;
        if (typeof Touch !== 'undefined' && Touch.ateClick(a.dataset.act)) { e.stopPropagation(); return; }   // parmakla basıldı (js/touch.js)
        if (Input.tapAction(a.dataset.act)) e.stopPropagation();   // pencerelerin kendi data-act düğmeleri (kayıt yuvaları, ayarlar) etkilenmez
      });
    }
    el._modal = m;
    if (!el.classList.contains('panel') || m.opts.closeBtn === false) return;   // closeBtn: false → köşe düğmesi yok (tam ekran duraklat menüsü)
    // noClose sonradan değişebilir (bilek güreşi bitince çıkılabilir): düğme her yeniden kuruluşta o anki duruma göre eklenir
    const add = () => {
      if (!m.alive || !this.closable(m) || el.querySelector(':scope > .p-close')) return;
      const b = el_('button', 'p-close', '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/></svg>');
      b.type = 'button'; b.dataset.act = 'back'; b.title = Tr('Kapat');
      el.appendChild(b);
    };
    add();
    if (typeof MutationObserver !== 'undefined') { m._closeObs = new MutationObserver(add); m._closeObs.observe(el, { childList: true }); }
  },
  pop(m) {
    m = m || this.top();
    if (!m) return;
    const i = this.stack.indexOf(m);
    // üstteki pencere kapanınca altında kalan liste menüsü yeniden çizilir: yukarıda yapılan iş (alışveriş,
    // ilerleyen görev adımı, harcanan para) ona da yansır; yoksa görev parlaması ve cüzdan eski hâliyle kalır
    const under = i >= 0 && i === this.stack.length - 1 && !this._closingAll ? this.stack[i - 1] : null;
    if (i >= 0) this.stack.splice(i, 1);
    m.alive = false;
    if (m._closeObs) { m._closeObs.disconnect(); m._closeObs = null; }
    if (m.opts.onClose) m.opts.onClose();
    if (m.el.parentNode === this.el.modals) m.el.remove();
    else if (m.opts.keepEl) m.el.classList.add('hidden');
    this.updatePauseState();
    if (under && under.alive && under.render && this.top() === under) try { under.render(); } catch (e) { console.error(e); }
  },
  closeAll() {
    this._closingAll = true;   // hepsi kapanırken aradakiler boşuna yeniden çizilmesin
    try { while (this.stack.length) this.pop(); } finally { this._closingAll = false; }
  },
  /* Harita ekranı açık mı (üstünde başka bir pencere olsa da): bütün ekranı kapatır */
  mapShown() { const e = this._mapEl || (this._mapEl = $('#mapscreen')); return !!e && !e.classList.contains('hidden'); },
  updatePauseState() {
    const t = this.top(), paused = !!t && !(t.opts && t.opts.transparent);
    document.body.classList.toggle('modal-open', paused);
    // oyun durdu: otomatik kayıttan kalan küçük resim şimdi alınır (oyun akarken tuvali okumak kareyi bekletir)
    if (paused && G._thumbDue) G.flushThumb();
  },
  update(dt) {
    this.frame++;
    const m = this.top();
    if (this.state === 'fade') return;
    if (m) {
      // sağ tık = geri (kapatılabilir panellerde): bir sonraki karede Geri tuşu gibi işlenir. Düğme basılı kalsa da
      // pencere kapanınca oyuna nişan olarak sızmasın diye basılı durumu silinir. Oyun masalarında (customInput) kalkmak
      // bahsi yakabilir: orada yanlışlıkla sağ tık masadan kaldırmaz, ✕ ve Geri tuşu yeter
      if (Input.justMouse[2] && this.closable(m) && !m.opts.customInput && m.born < this.frame - 1) { Input.mouse.b[2] = false; Input.tapAction('back'); }
      if (m.update) m.update(dt);
      if (m.born !== this.frame - 1 && m.born !== this.frame && !m.opts.customInput) {
        const I = Input;
        if (I.nav('up', dt)) m.move(0, -1);
        if (I.nav('down', dt)) m.move(0, 1);
        if (I.nav('left', dt)) m.move(-1, 0);
        if (I.nav('right', dt)) m.move(1, 0);
        if (I.pressed('confirm')) m.activate();
        else if (I.pressed('back')) { Audio_.ui('back'); m.onBack(); }
        else if (m.opts.onTab && I.pressed('tabL')) m.opts.onTab(-1);
        else if (m.opts.onTab && I.pressed('tabR')) m.opts.onTab(1);
        else if (m.opts.onAlt && I.pressed('alt')) m.opts.onAlt(m);
        if (m.opts.scroll) {
          const s = m.el.querySelector('.scroll');
          if (s) { const ax = Input.axes[3]; if (Math.abs(ax) > 0.2) s.scrollTop += ax * dt * 600; }
        }
      }
    }
    if (G.state === 'play' || G.state === 'dead') {
      // Çarkın altında radar ve dünya işaretleri 10 Hz. Kapanışta kalan süreyi işle.
      if (G.wheelOpen && G.state === 'play' && !m) {
        this._wheelHudDt = (this._wheelHudDt || 0) + dt;
        if (this._wheelHudDt < .1) return;
        dt = this._wheelHudDt;
        this._wheelHudDt = 0;
      } else if (this._wheelHudDt) {
        dt += this._wheelHudDt;
        this._wheelHudDt = 0;
      }
      // genişletilmiş HUD: radar uzaklaşır, değerler ve konum bilgisi görünür
      if (this.hudX > 0) this.hudX -= dt;
      const xt = this.hudX > 0 && G.state === 'play' ? 1 : 0;
      this.hudXk = (this.hudXk || 0) + (xt - (this.hudXk || 0)) * Math.min(1, dt * 7);
      if (Math.abs(this.hudXk - xt) < 0.01) this.hudXk = xt;
      const hudEl = this.cache.hudEl || (this.cache.hudEl = $('#hud'));
      if (hudEl._x !== !!xt) { hudEl._x = !!xt; hudEl.classList.toggle('hud-x', !!xt); this.timers && (this.timers.hud = 0); }
      this.timers = this.timers || { hud: 0, radar: 0 };
      this.timers.hud -= dt; this.timers.radar -= dt;
      if (this.timers.hud <= 0) { this.timers.hud = 0.1; this.hudUpdate(); }
      this.moneyTick(dt);
      // harita açıkken radar görünmez; telefonda (dokunmatik düzen) saniyede 12 kez: radar küçük, işlemci kısıtlı
      if (Film.on) this.timers.radar = 0;   // sinematikte radar görünmez
      else if (this.timers.radar <= 0 && !this.mapShown()) { this.timers.radar = Touch.on ? 1 / (G.mobileBusy ? 8 : 12) : 1 / 20; this.drawRadar(); }
      // radarın yakın harita parçaları her karede küçük bir payla pişer (eskiden radar çizilirken 3 ms'lik tek hamle: o kare uzuyordu)
      else if (!this.mapShown() && G.world) { const W = G.world; W.mapWork(Touch.on && G.mobileBusy ? 0.35 : 0.7); if (W._mapQ) this.mapTrickle(W); }
      InteractMarks.update(dt);   // etkileşim belirteçleri: kamera bu karede yerine oturduktan sonra (js/imarks.js)
      Nav.edge();                 // hedef ekranın dışındaysa kenarda yön oku (js/nav.js)
      this.feedUpdate(dt);
    }
  },

  /* Genel liste menüsü */
  menu(spec) {
    const el = el_('div', 'modal panel ' + (spec.cls || ''));
    let m;
    const render = () => {
      // Yenilemede satırı imlecin altında tut. Sekme değişince focusEl zaten temizlenir.
      const oldList = m.focusEl?.closest('.p-list');
      const rowY = oldList ? m.focusEl.getBoundingClientRect().top - oldList.getBoundingClientRect().top : null;
      const focusKey = oldList ? m.items[m.focusEl.dataset.i]?.focusKey : null;
      const items = spec.build ? spec.build(m) : spec.items;
      m.items = items;
      // görev rehberi: görevi ilerleten seçenek parlar; menü (ve sekme) onun üstünde açılır (pref)
      const goals = items.map(() => false);
      const g0 = goals.indexOf(true);
      const keyed = focusKey == null ? -1 : items.findIndex(it => it.focusKey === focusKey);
      const prevI = keyed >= 0 ? keyed : m.focusEl ? +m.focusEl.dataset.i : (spec.focus || 0);
      // cüzdan: sağ üstte büyük; para değişince kısa bir parlama
      let wl = '';
      if (spec.wallet && G.player) {
        const mo = G.player.money, fl = m._money === undefined || m._money === mo ? '' : mo < m._money ? ' spent' : ' gain';
        m._money = mo;
        wl = `<div class="p-wallet${fl}"><span>${Tr('Cüzdan')}</span><b>${fmtMoney(mo)}</b></div>`;
        // purse: cüzdanın solunda ek kutular (bankada hesap): [[ad, değer], ...]
        if (spec.purse) wl = `<div class="p-purse">${spec.purse(m).map(([l, v]) => `<div class="p-wallet acct"><span>${l}</span><b>${v}</b></div>`).join('')}${wl}</div>`;
      }
      const sub = spec.sub ? (typeof spec.sub === 'function' ? spec.sub(m) : spec.sub) : '';
      let h = `<div class="p-head${wl ? ' has-wallet' : ''}${spec.purse ? ' has-purse' : ''}">${wl}<div class="p-title">${spec.title}</div>${sub ? `<div class="p-sub">${sub}</div>` : ''}</div>`;
      if (spec.tabs) h += `<div class="p-tabs">${Input.glyph('tabL')}${spec.tabs.map((t, i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}</span>`).join('')}${Input.glyph('tabR')}</div>`;
      // listHead: listenin üstünde kaymayan sütun başlığı (dükkânda Sende / Fiyat)
      const cap = spec.listHead ? spec.listHead(m) : '';
      h += `<div class="p-body">${cap ? `<div class="p-main"><div class="p-cap">${cap}</div>` : ''}<div class="p-list scroll">`;
      items.forEach((it, i) => {
        if (it.header) { h += `<div class="p-hdr">${it.header}</div>`; return; }
        if (it.html) { h += `<div class="p-html">${it.html}</div>`; return; }
        h += `<div class="p-item nav ${it.disabled ? 'dis' : ''} ${it.cls || ''}${goals[i] ? ' q-goal' : ''}${i === g0 ? ' pref' : ''}" data-i="${i}"${it.ok ? ` data-ok="${it.ok}"` : ''}>${it.icon ? `<span class="pi-ic">${Icons.iconize(it.icon)}</span>` : ''}<span class="pi-l">${Icons.iconize(it.label)}</span>${it.right !== undefined ? `<span class="pi-r">${Icons.iconize(String(it.right))}</span>` : ''}</div>`;
      });
      if (!items.some(it => !it.header && !it.html)) h += `<div class="p-empty">${spec.empty || Tr('Burada bir şey yok.')}</div>`;
      h += `</div>${cap ? '</div>' : ''}`;
      if (spec.side) h += `<div class="p-side"></div>`;
      h += `</div><div class="p-foot">${spec.footer ? spec.footer(m) : this.footer(spec, items[prevI], m)}</div>`;
      el.innerHTML = h;
      if (spec.tabs) this.tabsInView(el);
      $$('.p-item', el).forEach(n => {
        n.onclick = () => { m.setFocus(n, true); act(+n.dataset.i); };
        n.onmouseenter = () => { if (m.focusEl !== n) m.setFocus(n, true); };
      });
      $$('.tab', el).forEach(n => (n.onclick = () => { m.tab = +n.dataset.tab; m.focusEl = null; render(); m.focusFirst(); }));
      const ns = m.navs();
      const target = ns.find(n => +n.dataset.i === prevI) || ns.find(n => +n.dataset.i > prevI) || ns[ns.length - 1] || ns[0];
      m.focusEl = null;
      if (target) {
        // Önce listeyi hizala. Ardından normal odak davranışı yalnızca taşan satırı kaydırır.
        const list = oldList && target.closest('.p-list');
        if (list) list.scrollTop += target.getBoundingClientRect().top - list.getBoundingClientRect().top - rowY;
        m.setFocus(target, true);
      } else if (spec.side) { const s = $('.p-side', el); if (s) s.innerHTML = ''; }
    };
    const act = (i) => {
      const it = m.items[i];
      if (!it || it.header) return;
      if (it.disabled) { Audio_.ui('error'); if (it.why) this.feed(it.why, 'warn'); return; }
      Audio_.ui('ok');
      if (it.fn) it.fn(m, it);
      if (m.alive && !it.close) render();
      if (it.close && m.alive) this.pop(m);
    };
    m = this.makeModal(el, {
      noClose: spec.noClose, closeBtn: spec.closeBtn, onBack: spec.onBack, onClose: spec.onClose, onAlt: spec.onAlt ? (mm) => { const i = mm.focusEl ? +mm.focusEl.dataset.i : -1; spec.onAlt(m.items[i], m); if (m.alive) render(); } : null,
      onTab: spec.tabs ? (d) => { m.tab = (m.tab + d + spec.tabs.length) % spec.tabs.length; m.focusEl = null; render(); m.focusFirst(); Audio_.ui('move'); } : null,
      onFocus: (n) => {
        const it = m.items[+n.dataset.i];
        if (spec.side) $('.p-side', el).innerHTML = it ? spec.side(it, m) : '';
        // onay tuşunun adı seçili öğeye göre değişebilir (çantada Ye / Giy / Kullan)
        if (typeof spec.okLabel === 'function' && !spec.footer) { const f = $('.p-foot', el); if (f) f.innerHTML = this.footer(spec, it, m); }
      },
    });
    m.tab = spec.tab || 0;
    m.render = render;
    render();
    this.push(m);
    return m;
  },
  /* Alt bilgi: tuş ipuçları tıklanabilir düğmelerdir (solda eylemler, sağda Geri / Kapat). m: menünün penceresi
     (yığının dibindeyse düğme "Kapat", üstünde başka pencere açıldıysa "Geri" yazar) */
  footBtn(act, label, cls = '') { return `<button type="button" class="pf-btn ${cls}" data-act="${act}">${Input.glyph(act)}<span>${label}</span></button>`; },
  backLabel(m) { return !this.stack.length || this.stack[0] === m ? Tr('Kapat') : Tr('@menü|Geri'); },
  footer(spec, it, m) {
    const ok = typeof spec.okLabel === 'function' ? spec.okLabel(it) : spec.okLabel;
    let s = this.footBtn('confirm', ok || Tr('Seç'));
    if (spec.altLabel) s += this.footBtn('alt', spec.altLabel);
    if (spec.tabs) s += `<span class="pf-hint">${Input.glyph('tabL')}${Input.glyph('tabR')}<span>${Tr('Sekme')}</span></span>`;
    if (!spec.noClose) s += this.footBtn('back', this.backLabel(m), 'pf-back');
    return s;
  },
  confirm(title, text, yes, noLabel = Tr('Vazgeç'), yesLabel = Tr('Evet')) {
    return this.menu({ title, sub: text, cls: 'small', items: [{ label: yesLabel, fn: () => { this.pop(); yes(); } }, { label: noLabel, fn: () => this.pop() }] });
  },
  info(title, html, btn = Tr('Tamam')) {
    return this.menu({ title, cls: 'small', items: [{ html }, { label: btn, fn: () => this.pop() }] });
  },

  /* ================= GERİ BİLDİRİM ================= */
  /* Bildirim akışı: aynı bildirim art arda gelirse yeni satır açılmaz, satırdaki sayaç artar (×2) ve süresi yenilenir.
     Dokunmatikte (telefon) ekran dar: en çok üç satır, daha kısa süre */
  feedItems: [], warningCount: 0,
  feed(text, kind) {
    if (kind === 'warn') this.warningCount++;
    const html = Icons.iconize(text), k = kind || '', touch = Input.device === 'touch', life = touch ? 4 : 5;
    if (MobileNotes.active()) return MobileNotes.add(html,kind === 'warn' ? 'warn' : 'info');
    const last = this.feedItems[this.feedItems.length - 1];
    if (last && last.html === html && last.k === k) {
      last.n++; last.t = life; last.e.style.opacity = '';
      let c = last.e.querySelector('.fd-n');
      if (!c) { c = el_('b', 'fd-n'); last.e.appendChild(c); }
      c.textContent = '×' + last.n;
      if (last.e.animate) try { last.e.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], 260); } catch (x) {}
      return;
    }
    const e = el_('div', 'feed-item ' + k, html);
    this.el.feed.appendChild(e);
    this.feedItems.push({ e, t: life, html, k, n: 1 });
    const max = touch ? 3 : 6;
    while (this.feedItems.length > max) { const f = this.feedItems.shift(); f.e.remove(); }
  },
  /* süre gerçek zamanla akar: kare hızı düşükken (telefon) oyun adımı kısıldığında satırlar ekranda uzamasın;
     oyun durunca (pencere açıkken) akış da bekler */
  feedUpdate(dt) {
    const now = performance.now(), rdt = this._fdT ? Math.max(dt, Math.min(0.25, (now - this._fdT) / 1000)) : dt;
    this._fdT = now;
    for (let i = this.feedItems.length - 1; i >= 0; i--) {
      const f = this.feedItems[i];
      f.t -= rdt;
      if (f.t < 0.6) f.e.style.opacity = Math.max(0, f.t / 0.6);
      if (f.t <= 0) { f.e.remove(); this.feedItems.splice(i, 1); }
    }
  },
  /* Duyurular sırayla gelir: ekranda en fazla iki pankart (dokunmatikte bir ve daha kısa: telefonda ekran dar);
     kuyruk doluysa her biri daha kısa kalır. Aynı duyuru ekranda ya da kuyrukta zaten varsa yeniden eklenmez. */
  toast(title, sub, kind) {
    if (MobileNotes.active()) return MobileNotes.add('<strong>'+Icons.iconize(title)+'</strong>'+
      (sub ? ' · '+Icons.iconize(sub) : ''),kind === 'wanted' ? 'warn' : 'news');
    const Q = this.toastQ || (this.toastQ = []), key = title + '|' + (sub || '');
    if (Q.some(t => t.key === key) || [...this.el.toasts.children].some(e => e._key === key && !e.classList.contains('out'))) return;
    Q.push({ title, sub, kind, key });
    this.toastPump();
  },
  toastPump() {
    if (Film.hand) { if (!this._toastH) { this._toastH = true; Film.settled().then(() => { this._toastH = false; this.toastPump(); }); } return; }   // sinematikten dönülürken bildirim çıkmaz
    const Q = this.toastQ, touch = Input.device === 'touch';
    while (Q && Q.length && this.el.toasts.querySelectorAll('.toast:not(.out)').length < (touch ? 1 : 2)) {
      const { title, sub, kind, key } = Q.shift();
      const e = el_('div', 'toast tk-' + (kind || 'none'), `<div class="t-k">${{ ach: Tr('BAŞARIM'), open: Tr('YENİ AÇILDI'), skill: Tr('YETENEK'), year: Tr('YAŞ'), family: Tr('AİLE'), bounty: Tr('ÖDÜL'), horse: Tr('AT'), legend: Tr('EFSANE'), heir: Tr('YADİGÂR'), ok: '' }[kind] || ''}</div><div class="t-t">${Icons.iconize(title)}</div><div class="t-s">${Icons.iconize(sub || '')}</div>`);
      e._key = key;
      this.el.toasts.appendChild(e);
      this.toastDodge();
      const dur = touch ? (Q.length ? 2600 : 3600) : Q.length ? 3600 : 5200;
      setTimeout(() => { e.classList.add('out'); this.toastPump(); }, dur);
      setTimeout(() => e.remove(), dur + 800);
    }
  },
  help(html, dur = 6) {
    if (MobileNotes.active()) return MobileNotes.add(Icons.iconize(html),'guide');
    const h = this.el.help;
    h.innerHTML = Icons.iconize(html); h.classList.remove('hidden');
    // alttaki pirinç çizgi kalan süreyi gösterir
    h.style.setProperty('--dur', dur + 's'); h.classList.remove('tick'); void h.offsetWidth; h.classList.add('tick');
    clearTimeout(this._helpT);
    this._helpT = setTimeout(() => { h.classList.add('hidden'); this.toastDodge(); }, dur * 1000);
    this.toastDodge();
  },
  /* Dar ekranda (küçük pencere, Steam Deck) ortadaki bildirim sol üstteki yardım kutusunun üstüne binmesin:
     kesişirlerse bildirimler yardımın altına iner, yardım kapanınca yerine döner */
  toastDodge() {
    const t = this.el.toasts, h = this.el.help;
    if (t.style.top) t.style.top = '';
    if (h.classList.contains('hidden') || !t.children.length) return;
    const a = h.getBoundingClientRect(), b = t.getBoundingClientRect(), o = this.el.hud.getBoundingClientRect();
    if (b.left < a.right + 8 && b.right > a.left - 8 && b.top < a.bottom + 8 && b.bottom > a.top - 8) t.style.top = Math.round(a.bottom - o.top + 8) + 'px';
  },
  /* Koç ipuçları: oyuncu bir mekaniği kaçırınca (çarkı hiç açmadan yumrukla dövüşmek, nişan almadan
     ateş etmek) ekranın ortasında tek satır belirir. Öğrenilince (çark açılınca, nişanla ateş edilince)
     kalıcı olarak susar; ilerleme ayarlarla birlikte saklanır, bütün kayıtlarda geçerlidir. */
  coachLearned(k) { const C = G.settings.coach || {}; return (C[k] || 0) >= (COACH_NEED[k] || 1); },
  coachLearn(k) {
    if (this.coachLearned(k)) return;
    const C = G.settings.coach || (G.settings.coach = {});
    C[k] = (C[k] || 0) + 1;
    try { Platform.setLater(SET_KEY, JSON.stringify(G.settings)); } catch (e) {}
    if (this._coachK === k) this.coachHide();
  },
  coach(k, html, dur = 5) {
    if (this.coachLearned(k) || G.state !== 'play' || G.cine) return false;
    const now = performance.now() / 1000, T = this._coachT || (this._coachT = {});
    if (T[k] !== undefined && now - T[k] < 20) return false;
    T[k] = now;
    if (MobileNotes.active()) {
      MobileNotes.add(k === 'aim' ? MobileNotes.aimHelp : html,'guide');
      return true;
    }
    const el = $('#coach');
    el.innerHTML = html; el.classList.add('show'); this._coachK = k;
    clearTimeout(this._coachTO); this._coachTO = setTimeout(() => this.coachHide(), dur * 1000);
    Audio_.ui('hover');
    return true;
  },
  coachHide() { const el = $('#coach'); if (el) el.classList.remove('show'); this._coachK = null; clearTimeout(this._coachTO); },
  coachWheel() {
    if (Input.device === 'kb') return this.coach('wheel', '<b>' + Tr('Silah Çarkı') + '</b> · ' + Tr`${Input.glyph('wheel')} kısa bas: yumruk / son silah • Basılı tut, fareyle seç ve bırak.`, 6);
    if (Input.device === 'touch') return this.coach('wheel', '<b>' + Tr('Silah Çarkı') + '</b> · ' + Tr('Silah düğmesine kısa dokun: yumruk / son silah • Basılı tut, parmağını kaydırıp bırak.'), 6);
    return this.coach('wheel', Tr`<b>Silah Çarkı</b> için ${Input.glyph('wheel')} tuşuna bas. Seçimini yapmak için tekrar bas.`, 6); },
  coachAim(dur = 5) { return this.coach('aim', Tr`<b>Nişan almak</b> için ${Input.glyph('aim')} basılı tut — atışların çok daha isabetli olur`, dur); },
  subtitle(name, text, dur = 3, self, hint) {
    const s = this.el.sub;
    s.innerHTML = `<span class="sn ${self ? 'self' : ''}">${escapeHtml(name)}:</span> ${escapeHtml(text)}${hint ? `<span class="sub-skip">${hint}</span>` : ''}`;
    s.classList.remove('hidden', 'soft');
    clearTimeout(this._subT);
    this._subT = setTimeout(() => s.classList.add('hidden'), dur * 1000);
  },
  /* Uzaktan duyulan ses (Silas) ve oyuncunun aklından geçen: altyazının sade, italik hâli; ad ancak tanınınca yazılır */
  taleVoice(name, text, dur, cls = 'vo') {
    const s = this.el.sub;
    s.innerHTML = `<span class="tv ${cls}">${name ? `<b>${escapeHtml(name)}</b>` : ''}${escapeHtml(text)}</span>`;
    s.classList.add('soft'); s.classList.remove('hidden');
    clearTimeout(this._subT);
    this._subT = setTimeout(() => { s.classList.add('hidden'); s.classList.remove('soft'); }, dur * 1000);
  },
  /* Konuşma seçenekleri: ekranın altında, dünya durmaz. L: [{ t, fn }] ya da null (kapat); hold: gizle ama sakla */
  taleAsk(L, hold, sel) {
    let el = this._ask;
    if (!L) { if (el) { el.classList.remove('on'); if (!hold) el._L = null; } return; }
    if (!el) { el = this._ask = el_('div', ''); el.id = 'tale-ask'; document.body.appendChild(el); }
    if (el._L !== L || sel !== undefined) {
      el._L = L; const kb = Input.device === 'kb';
      el.innerHTML = L.map((o, i) => `<button type="button" class="${i === sel ? 'on' : ''}" data-i="${i}">${kb ? `<i>${i + 1}</i>` : ''}<span>${escapeHtml(o.t)}</span></button>`).join('');
      $$('button', el).forEach(n => { n.addEventListener('pointerdown', (e) => { e.stopPropagation(); }); n.onclick = (e) => { e.stopPropagation(); const o = el._L && el._L[+n.dataset.i]; if (o) o.fn(); }; });
    }
    el.classList.add('on');
  },
  /* Kâğıt: ekranın sağında kısa süre durur, oyunu durdurmaz; Günlük → İsimler'den yeniden okunur */
  taleCard(title, html, dur = 9) {
    let el = this._card; if (!el) { el = this._card = el_('div', ''); el.id = 'tale-card'; document.body.appendChild(el); el.onclick = () => el.classList.remove('on'); }
    el.innerHTML = `<h4>${escapeHtml(title)}</h4><p>${html}</p>`; el.classList.add('on');
    clearTimeout(this._cardT); this._cardT = setTimeout(() => el.classList.remove('on'), Math.max(dur, 4 + html.length * 0.045) * 1000);
  },
  locationTitle(name, sub) {
    const l = this.el.loc;
    $('.lt-name', l).textContent = name; $('.lt-sub', l).textContent = sub || '';
    l.classList.remove('hidden', 'show'); void l.offsetWidth; l.classList.add('show');
    clearTimeout(this._locT);
    this._locT = setTimeout(() => l.classList.remove('show'), 4200);
  },
  wanted(reason, bounty) {
    this.toast(reason ? reason.toUpperCase() : Tr('SUÇ'), bounty ? Tr`Başına +${fmtMoney(bounty)} ödül kondu` : Tr('Kanun peşinde!'), 'wanted');
    Audio_.play('sting');
  },
  honorFlash(good) {
    const e = $('#honor-flash');
    e.className = good ? 'good' : 'bad';
    void e.offsetWidth; e.classList.add('show');
  },
  /* quick: kısa geçiş (otel merdiveni gibi) */
  fade(fn, text, quick, faint = false) {
    const f = this.el.fader;
    this.state = 'fade';
    f.classList.toggle('faint', faint);
    f.classList.toggle('quick', !!quick);
    f.classList.add('on');
    $('#fader-text').textContent = text || '';
    setTimeout(() => {
      try { fn(); } catch (e) { console.error(e); }
      // ekran kararmışken kasabaların bekleyen gelişimi görünmeden uygulanır (js/devworld.js)
      try { if (typeof G !== 'undefined' && G.dev && G.world) G.devFlush(true); } catch (e) { console.error(e); }
      setTimeout(() => { f.classList.remove('on', 'faint'); this.state = null; }, quick ? 320 : 900);
    }, faint ? 1550 : quick ? 280 : 600);
  },

  /* kararmış ekrandaki yazıyı değiştir (ör. uyku bölününce) */
  fadeText(t) { $('#fader-text').textContent = t || ''; },

  /* ================= HUD ================= */
  setCore(id, ring, core, on = true) {
    const e = this.cache['core' + id] || (this.cache['core' + id] = $('#' + id));
    const r = Math.round(ring * 100), c = Math.round(core * 100);
    const k = r + '|' + c + on;
    if (e._k === k) return;
    e._k = k;
    e.style.setProperty('--v', ring.toFixed(3));
    e.style.setProperty('--c', core.toFixed(3));
    e.classList.toggle('low', ring < 0.25 || core < 0.15);
    e.classList.toggle('off', !on);
  },
  /* Gerektiğinde göster (Ayarlar > Görüntü > Göstergeler): dolu ve durgun gösterge söner. Belirgin bir değişimden
     (yemek, içmek, yara) sonra birkaç saniye, show iken (dolu değil ya da azalmış) hep görünür. */
  meterOn(id, v, show) {
    const M = this.meters || (this.meters = {}), m = M[id] || (M[id] = { v, t: -99 });
    if (Math.abs(v - m.v) >= 0.02) m.t = G.t;
    m.v = v;
    return show || G.t - m.t < 4;
  },
  /* Göstergelerin hepsi görünsün mü: ayar, genişletilmiş HUD, yeni hayatın ilk yarım dakikası, çatışma, nişan,
     aranma ya da can götüren bir durum (tehlike kartı) */
  metersAll() {
    const P = G.player;
    if (G.settings.meters === 1 || this.hudX > 0 || G.state !== 'play' || G.playtime < 30) return true;
    if (P.aiming || P.deadeye || G.law.level > 0 || this.dangerList().length) return true;
    for (const e of G.ents) if (e.hostile && !e.dead && (e.aggro || e.kind === 'animal') && Math.abs(e.x - P.x) + Math.abs(e.y - P.y) < 500) return true;
    return false;
  },
  /* Para sayacı: gösterilen değer gerçeğe doğru yuvarlanır (tıkırtıyla), artışta yeşil, azalışta kırmızı parlar */
  moneyTick(dt) {
    const P = G.player; if (!P) return;
    const e = this.cache['hud-money'] || (this.cache['hud-money'] = $('#hud-money'));
    if (this.moneyP !== P || this.moneyV == null) { this.moneyP = P; this.moneyV = P.money; }
    const d = P.money - this.moneyV;
    if (Math.abs(d) >= 0.005) {
      if (!this.moneyRoll) { this.moneyRoll = true; e.classList.remove('gain', 'loss'); e.classList.add(d > 0 ? 'gain' : 'loss'); }
      this.moneyV += d * Math.min(1, dt * 6);
      if (Math.abs(P.money - this.moneyV) < 0.02 || !Juice.motion) this.moneyV = P.money;
      if ((this.coinT = (this.coinT || 0) - dt) <= 0) { this.coinT = 0.085; Audio_.play('coin_tick', { rate: d > 0 ? 1.12 : 0.88 }); }
    } else if (this.moneyRoll) { this.moneyRoll = false; this.moneyV = P.money; setTimeout(() => { if (!this.moneyRoll) e.classList.remove('gain', 'loss'); }, 350); }
    this.setText('hud-money', fmtMoney(this.moneyV));
  },
  setText(id, t) {
    const e = this.cache[id] || (this.cache[id] = $('#' + id));
    if (e._t !== t) { e._t = t; e.innerHTML = t; }
  },
  /* Geniş radar (N veya kolda seçenekler menüsü) tekrar seçilince kapanır */
  expandHud() {
    this.hudX = this.hudX > 0 ? 0 : 7;
    InteractMarks.scanT = 0;
    Audio_.ui('move');
  },
  hudXInfo() {
    const P = G.player, W = G.world;
    const t = W.townAt(P.x, P.y, 20);
    const place = t ? t.n : W.regionAt(P.x, P.y);
    const wn = this.weatherName();
    const h = G.honor, hn = h > 50 ? Tr('Saygın') : h > 15 ? Tr('İyi') : h < -50 ? Tr('Kötü Şöhretli') : h < -15 ? Tr('Şüpheli') : Tr('Nötr');
    const pct = v => Math.round(clamp(v, 0, 100));
    return `<div class="xi-place">${place}</div>
      <div class="xi-row">${Icons.glyph('hourglass', '#efe6d2')}${Tr`${P.name} • ${G.age} yaşında`}</div>
      <div class="xi-row">${Icons.glyph(this.weatherGlyph(), '#efe6d2')}${wn} • ${Math.round(G.feltTemp)}°</div>
      <div class="xi-row">${Icons.glyph('star', '#efe6d2')}${Tr`Onur: ${hn}`}</div>
      <div class="xi-grid"><span>${Tr`Sağlık`}</span><b>${pct(P.hp / P.maxHp * 100)}</b><span>${Tr`Dayanıklılık`}</span><b>${pct(P.sta / Math.max(1, P.maxSta) * 100)}</b><span>${Tr`Odak`}</span><b>${pct(P.de)}</b>
      <span>${Tr`Açlık`}</span><b>${pct(P.hunger)}</b><span>${Tr`Susuzluk`}</span><b>${pct(P.thirst)}</b><span>${Tr`Uyku`}</span><b>${pct(P.energy)}</b></div>`;
  },
  /* ================= TEHLİKE KARTI =================
     Can götüren durumlar (zehir, hastalık, susuzluk, açlık, soğuk, sıcak, bitkinlik) sağ üstte bir kartta görünür: ne
     kadar süreceği, bu gidişle ölüme kalan süre ve ne yapmalı (çantadaki işe yarar eşyalar ve sayıları, hızlı kullanım
     tuşu, en yakın doktor). Durum geçince kart kaybolur. */
  dangerList() {
    const P = G.player;
    const hs = G.heatStage, cs = G.coldStage;
    if (!(P.poison > 0 || P.sick > 0 || P.thirst <= 0 || P.hunger <= 0 || cs >= 2 || hs >= 2 || P.energy <= 0)) return [];
    const sober = e => !e.drunk;
    return [
      { id: 'poison', g: 'skull', col: '#b8e070', on: P.poison > 0, t: Tr('ZEHİRLENDİN'), left: P.poison / MIN_PER_SEC, max: SURV.POISON_MIN / MIN_PER_SEC, fix: e => e.poison, rank: e => e.health || 0, doc: true, none: Tr('Çantanda panzehir yok.') },
      { id: 'sick', g: 'sick', col: '#b8d890', on: P.sick > 0, t: Tr('HASTASIN'), left: P.sick * 60 / MIN_PER_SEC, fix: e => e.cure, rank: e => (e.health || 0) + (e.immune || 0), doc: true, none: Tr('Çantanda hastalığa iyi gelen bir şey yok.') },
      { id: 'thirst', g: 'drop', col: '#8cc8f0', on: P.thirst <= 0, t: Tr('SUSUZSUN'), until: Tr('su içene dek'), fix: e => e.thirst > 0 && sober(e), rank: e => e.thirst },
      { id: 'hunger', g: 'meat', col: '#e8b080', on: P.hunger <= 0, t: Tr('AÇSIN'), until: Tr('bir şey yiyene dek'), fix: e => e.hunger > 0, rank: (e, it) => e.hunger - (it.raw ? 50 : 0), none: Tr('Yiyeceğin yok: genel mağaza ya da saloondan al, ya da avlan.') },
      // sıcak ve soğuk: 2. aşamada (bitkinlik) görünür; çubuk birikmiş yükü gösterir (dolunca 3. aşama: can gider)
      { id: 'cold', g: 'snow', col: '#9cc8ff', on: cs >= 2, t: cs >= 3 ? Tr('DONUYORSUN') : Tr('TİTRİYORSUN'), until: Tr('ısınana dek'), bar: G.coldLoad / SURV.LOAD3, fix: e => e.warmth > 0, rank: e => e.warmth },
      { id: 'heat', g: 'sun', col: '#ffb060', on: hs >= 2, t: hs >= 3 ? Tr('SICAK ÇARPMASI') : Tr('SICAKTAN BİTKİNSİN'), until: Tr('serinleyene dek'), bar: G.heatLoad / SURV.LOAD3, fix: e => (e.cool > 0 || e.thirst > 0) && sober(e), rank: e => (e.cool || 0) * 10 + (e.thirst || 0) },
      { id: 'tired', g: 'moon', col: '#c8b8e8', on: P.energy <= 0, t: Tr('BİTKİNSİN'), until: Tr('uyuyana dek'), fix: e => e.energy > 0, rank: e => e.energy },
    ].filter(d => d.on);
  },
  /* eşyasız yapılabilecekler (matara, su başı, ateş, gölge, uyku) */
  dangerTips(d, q) {
    const P = G.player, g = k => Input.glyph(k);
    switch (d.id) {
      case 'thirst':
        if (P.has('canteen') && P.canteen > 0) return [Tr`Mataradan iç (${P.canteen}/${CANTEEN_MAX})` + (q === 'canteen' ? g('quick') : '')];
        return [G.world.nearWater(P.x, P.y, 20) ? Tr`Su kenarındasın: ${g('interact')} ile iç.` : Tr('Bir dereye, göle ya da kuyuya git.')];
      case 'cold': {
        const cur = P.coat ? ITEMS[P.coat].coat.warm : 0;
        const coat = Object.keys(P.inv).filter(id => ITEMS[id] && ITEMS[id].coat && ITEMS[id].coat.warm > cur).sort((a, b) => ITEMS[b].coat.warm - ITEMS[a].coat.warm)[0];
        return [Tr('Ateşe yaklaş ya da bir binaya gir.') + (P.has('bedroll') ? ' ' + Tr`Kamp ateşi için ${g('camp')} tuşuna bas.` : ''), coat ? Tr`Daha kalın giysin var: ${ITEMS[coat].n}` : ''];
      }
      case 'heat': return [Tr('Bir binaya ya da serin suya gir, su iç.')];
      case 'tired': return [Tr`Uyu: otel, evin ya da kamp (${g('camp')}).`];
    }
    return [];
  },
  doctorLine() {
    const P = G.player, t = G.nearestTown(P.x, P.y, t => t.buildings.some(b => b.type === 'doctor'));
    if (!t) return '';
    const b = t.buildings.find(b => b.type === 'doctor');
    return `${Icons.glyph('cross', '#e8e0c8')} ${Tr`Doktor: ${t.n} · ${fmtDist(dist(P.x, P.y, b.door.x, b.door.y))} ${dirWord(b.door.x - P.x, b.door.y - P.y)}`}`;
  },
  dangerCard() {
    const el = this.cache.dg || (this.cache.dg = $('#hud-danger'));
    const list = G.state === 'play' ? this.dangerList() : [];
    let html = '';
    if (list.length) {
      const P = G.player, fc = G.dangerForecast(), q = G.quickPick();
      html = fc.ttd !== null ? `<div class="dg-ttd${fc.ttd < 30 ? ' crit' : ''}">${Icons.glyph('hourglass', '#f2a890')}${fc.faint ? Tr`Bu gidişle bayılmaya <b>${fmtSec(fc.ttd)}</b>` : Tr`Bu gidişle ölüme <b>${fmtSec(fc.ttd)}</b>`}</div>`
        : `<div class="dg-ttd ok">${Icons.glyph('heart', '#c8d8a8')}${Tr`Bu gidişle ölmezsin · en düşük can %${Math.round(fc.low * 100)}`}</div>`;
      for (const d of list.slice(0, 3)) {
        const ids = Object.keys(P.inv).filter(id => { const it = ITEMS[id]; return it && it.e && it.c !== 'horse' && d.fix(it.e, it); })
          .sort((a, b) => d.rank(ITEMS[b].e, ITEMS[b]) - d.rank(ITEMS[a].e, ITEMS[a])).slice(0, 3);
        const lines = [];
        // hızlı kullanım tuşu, o tuşun kullanacağı eşyanın hemen yanında; hiçbiri değilse sonda çanta tuşu
        if (ids.length) lines.push(Tr`Kullan: ${ids.map(id => `${Icons.item(id, 'ic inl')} ${ITEMS[id].n} ×${P.count(id)}${id === q ? Input.glyph('quick') : ''}`).join(' · ')}` + (ids.includes(q) ? '' : ` · ${Input.glyph('satchel')}${Tr('Çanta')}`));
        else if (d.none) lines.push(d.none);
        lines.push(...this.dangerTips(d, q));
        if (d.doc && !ids.length) lines.push(this.doctorLine());
        html += `<div class="dg-c" data-id="${d.id}" style="--c:${d.col}"><div class="dg-h">${Icons.glyph(d.g, d.col)}${d.t}<span>${d.left !== undefined ? fmtSec(d.left) : d.until}</span></div>`
          + (d.max || d.bar !== undefined ? `<div class="dg-bar"><i style="width:${Math.round(clamp(d.max ? d.left / d.max : d.bar, 0, 1) * 100)}%"></i></div>` : '')
          + lines.filter(Boolean).map(l => `<div class="dg-a">${l}</div>`).join('') + '</div>';
      }
    }
    if (el._k !== html) { el._k = html; el.innerHTML = html; el.classList.toggle('hidden', !html); if (html) this.dangerFit(); }
  },
  /* Tehlike kartı sağ üst sütunda: kısa pencerede (ör. 960×540) sağ alttaki silah kartına ve tuş istemlerine inmesin.
     Yer yetmezse adım adım sıkışır: önce sonraki durumların öğütleri, sonra ilk durumun ek satırları ve öbür çubuklar,
     en son yalnız ilk durum kalır. Kart, istemler ya da pencere boyu değişince yeniden ölçülür. */
  dangerFit() {
    const el = this.cache.dg || (this.cache.dg = $('#hud-danger'));
    if (!el || el.classList.contains('hidden') || Touch.on) return;
    const tr = this.cache.htr || (this.cache.htr = $('#hud-tr')), br = this.cache.hbr || (this.cache.hbr = $('#hud-br'));
    const room = () => br.getBoundingClientRect().top - 8 - tr.getBoundingClientRect().bottom;
    el.classList.remove('tight', 'tighter', 'tightest');
    for (const c of ['tight', 'tighter', 'tightest']) { if (room() >= 0) break; el.classList.add(c); }
  },
  hudUpdate() {
    const P = G.player;
    if (!P) return;
    if (this.hudX > 0) this.setText('hud-xinfo', this.hudXInfo());
    // halka dolu değilken ya da iç dolgu (açlık-susuzluk, uyku, odak çekirdeği) yarının altındayken görünür
    const all = this.metersAll(), cOn = (id, ring, core, cl = 0.5) => all || this.meterOn(id, ring + core, ring < 0.98 || core < cl);
    const hr = P.hp / P.maxHp, hn = Math.min(P.hunger, P.thirst) / 100, sr = P.sta / Math.max(1, P.maxSta), dr = P.de / 100;
    this.setCore('core-hp', hr, hn, cOn('hp', hr, hn));
    this.setCore('core-sta', sr, P.energy / 100, cOn('sta', sr, P.energy / 100));
    this.setCore('core-de', dr, P.deCore / 100, cOn('de', dr, P.deCore / 100));
    // ihtiyaç halkaları yarının altında hep, yiyip içince birkaç saniye görünür
    const setNeed = (id, v) => {
      const e = this.cache[id] || (this.cache[id] = $('#' + id)), on = all || this.meterOn(id, v / 100, v < 50), k = Math.round(v) + '|' + on;
      if (e._k !== k) { e._k = k; e.style.setProperty('--v', v / 100); e.classList.toggle('low', v < 20); e.classList.toggle('off', !on); }
    };
    setNeed('need-hunger', P.hunger); setNeed('need-thirst', P.thirst); setNeed('need-energy', P.energy); setNeed('need-clean', P.clean);
    if (!all && G.state === 'play' && !window.__testNoGuide) G.hintOnce('meters', Tr`Dolu göstergeler söner; azalınca, değişince ve çatışmada yeniden görünür. Hepsini sayılarıyla görmek için ${Input.glyph('radar')} tuşuna bas. Her zaman görünmeleri için: Ayarlar > Görüntü > Göstergeler.`, 9);
    this.setText('hud-time', G.timeStr());
    this.bizHud();   // kendi dükkânının kartı ya da bekleyen karar (js/bizui.js)
    this.setText('hud-date', G.dateStr());
    this.setText('hud-age', Tr`${G.age} yaşında`);
    // gün kadranı: hava simgesi (gece ay, yağmurda bulut) saate göre halkada döner, öğle üstte; ortada hissedilen
    // sıcaklık, üşürken mavi, sıcakta turuncu
    const ft = Math.round(G.feltTemp), cold = G.coldness > 0, hot = G.hotness > 0, wg = this.weatherGlyph();
    const ev = this.cache.env || (this.cache.env = $('#hud-env')), ek = wg + ft + cold + hot;
    if (ev._k !== ek) {
      ev._k = ek;
      $('.dl-orb', ev).innerHTML = Icons.glyph(wg, '#f2ead8');
      $('.dl-t', ev).textContent = ft + '°';
      ev.classList.toggle('cold', cold); ev.classList.toggle('hot', hot);
      ev.title = cold ? Tr('Üşüyorsun') : hot ? Tr('Sıcak basıyor') : Tr('Hissedilen sıcaklık');
    }
    const ha = Math.round((G.hour - 12) * 30) / 2;   // yarım derecelik adımla (iki oyun dakikası)
    if (ev._ha !== ha) { ev._ha = ha; ev.style.setProperty('--ha', ha + 'deg'); }
    // aranma
    const L = G.law;
    const wz = this.cache.wz || (this.cache.wz = $('#hud-wanted'));
    const tl = G.truce ? Math.max(0, Math.ceil(TRUCE_SEC - G.truce.t)) : -1;
    const wk = L.level + '|' + Math.round(L.bounty) + '|' + Math.round(L.maskBounty || 0) + L.masked + '|' + tl;
    if (wz._k !== wk) {
      wz._k = wk;
      wz.classList.toggle('hidden', L.level <= 0);
      // şerif ofisindeki ateşkes: teslim olmak için kalan süre
      const wtr = $('.wanted-truce', wz);
      wtr.classList.toggle('hidden', tl < 0);
      if (tl >= 0) wtr.textContent = Tr('⚖ Ateşkes: teslim olmak için {0} sn', tl);
      $('.wanted-stars', wz).innerHTML = '★'.repeat(L.level) + '<span>' + '★'.repeat(5 - L.level) + '</span>';
      $('.wanted-bounty', wz).innerHTML = L.masked ? Tr('Maskeli yabancı aranıyor') + (L.maskBounty ? ` <span class="mb">${Tr`Ödül: ${fmtMoney(L.maskBounty)}`}</span>` : '') : Tr('Ödül: ') + fmtMoney(L.bounty) + (L.maskBounty ? ` <span class="mb">${Tr`+ maskeli: ${fmtMoney(L.maskBounty)}`}</span>` : '');
      const hb = $('#hud-bounty');
      hb.classList.toggle('hidden', L.level > 0 || L.bounty <= 0);
      hb.textContent = Tr('Başındaki ödül: ') + fmtMoney(L.bounty);
    }
    // tanıklar
    const wt = this.cache.wt || (this.cache.wt = $('#hud-witness'));
    let wn = 0, wp = 0;
    for (const r of G.reports) if (!r.done) { wn += r.ws.length; wp = Math.max(wp, r.t / r.limit); }
    const wtk = wn + '|' + Math.round(wp * 50);
    if (wt._k !== wtk) {
      wt._k = wtk;
      wt.classList.toggle('hidden', !wn);
      if (wn) { $('.wt-t', wt).innerHTML = Icons.glyph('witness', '#f0b050') + (wn > 1 ? Tr('{0} TANIK KANUNA KOŞUYOR', wn) : Tr('TANIK KANUNA KOŞUYOR')); $('.wt-bar i', wt).style.width = Math.round((1 - wp) * 100) + '%'; }
    }
    this.dangerCard();
    // at
    const h = G.horse;
    const hc = this.cache.hc || (this.cache.hc = $('#horse-cores'));
    const showH = h && !h.dead && (P.riding === h || dist(P.x, P.y, h.x, h.y) < 120);
    hc.classList.toggle('hidden', !showH);
    if (showH) { this.setCore('core-hhp', h.hp / h.maxHp, h.bondLv / 4, cOn('hhp', h.hp / h.maxHp, 1, 0)); this.setCore('core-hsta', h.sta / h.maxSta, 1, cOn('hsta', h.sta / h.maxSta, 1, 0)); }
    // durum simgeleri
    const st = [];
    const gi = (g, t, col, blink) => st.push(`<span title="${t}" class="${blink ? 'blink' : ''}">${Icons.glyph(g, col)}</span>`);
    if (P.masked) gi('mask', P.maskBlown ? Tr('Maskeli (görüldün)') : Tr('Maskeli'), P.maskBlown ? '#e0a080' : '#efe6d2');
    if (P.sick > 0) gi('sick', Tr('Hasta'), '#b8d890');
    if (P.poison > 0) gi('skull', Tr('Zehirlendin'), '#b8e070', 1);
    if (P.drunk > 30) gi('mug', Tr('Sarhoş'), '#e8c060');
    // sıcak ve soğuğun aşaması: 1 maruz kalıyorsun, 2 bitkinlik (yanıp söner), 3 can gidiyor
    const cst = G.coldStage, hst = G.heatStage;
    if (cst) gi('snow', [Tr('Üşüyorsun'), Tr('Titriyorsun: yavaşladın, elin titriyor, can dolmuyor'), Tr('Donuyorsun: can gidiyor')][cst - 1], '#9cc8ff', cst >= 2);
    if (hst) gi('sun', [Tr('Sıcak basıyor'), Tr('Sıcaktan bitkinsin: yavaşladın, elin titriyor, can dolmuyor'), Tr('Sıcak çarpması: can gidiyor')][hst - 1], '#ffb060', hst >= 2);
    if (P.warmBuff > 0) gi('steam', Tr('Isınmış'), '#f0d8b0');
    if (P.immuneT > 0) gi('cross', Tr('Kinin: hastalığa karşı korunuyorsun'), '#e8e0c8');
    if (P.painT > 0) gi('heartp', Tr('Laudanum: acı uyuştu'), '#d8a0c8');
    if (P.limberT > 0) gi('feet', Tr('Kas merhemi'), '#b8d8a0');
    if (P.coolT > 0) gi('snow', Tr('Serinlemiş'), '#a8d0f0');
    if (G.nearFire) gi('fire', Tr('Ateş başında'), '#ff9a40');
    if (P.clean < 20) gi('flies', Tr('Kirlisin'), '#c8b890');
    if (P.crouch) gi('feet', Tr('Gizlilik'), '#e8e0d0');
    this.setText('status-icons', st.join(''));
    // silah
    const tool = P.heldTool, W = P.W;
    let ammo = '', pips = '';
    if (tool) {
      if (tool === 'fishing_rod') ammo = Tr`Yem ×${P.count('bait')}`;
      else if (tool === 'canteen') ammo = P.canteen + '/' + CANTEEN_MAX;
      else if (tool === 'lantern') ammo = P.lantern ? Tr('Açık') : Tr('Kapalı');
      else if (ITEMS[tool].max > 1) ammo = '×' + P.count(tool);
    } else if (W.clip) {
      const n = P.clip[P.weapon] || 0;
      ammo = `${n}<small>/${P.ammo[W.ammo]}</small>`;
      // şarjördeki fişekler: dolu ve boş yuvalar
      if (W.clip > 1 && W.clip <= 14) for (let k = 0; k < W.clip; k++) pips += k < n ? '<i></i>' : '<i class="e"></i>';
    } else if (W.throw) ammo = `${P.count('dynamite')}`;
    else if (P.weapon === 'bow') ammo = `${P.ammo.arrow}`;
    this.setText('w-icon', tool ? Icons.item(tool, 'ic wpn') : Icons.weapon(P.weapon));
    this.setText('w-name', tool ? ITEMS[tool].n : W.n + (P.reloadT > 0 ? Tr(' <em>dolduruluyor…</em>') : ''));
    this.setText('w-ammo', (P.reloadT > 0 ? CYL_SVG : '') + ammo);
    this.setText('w-pips', pips);
    // mermisiz silah (yumruk, bıçak, kement): dokunmatikte kart gizlenir, Silah düğmesi silahın simgesini zaten taşır
    if (this._wna !== !ammo) { this._wna = !ammo; $('#weapon-hud').classList.toggle('noammo', !ammo); }
    // çark tuşu silah kartında çark öğrenilene dek yazar (kw); çark hiç açılmadıysa kart nazikçe parlar
    this.setText('w-key', `${Input.glyph('wheel')} ${Tr('Çark')}`);
    const kw = !this.coachLearned('wheel'), wl = kw && P.weapons.size > 1;
    if (this._wl !== wl + '|' + kw) { this._wl = wl + '|' + kw; const wc = $('#weapon-hud'); wc.classList.toggle('learn', wl); wc.classList.toggle('kw', kw); }
    // ilk oyunda: bir süre sonra çark bir kez hatırlatılır
    if (wl && !this._coachW0 && G.state === 'play' && (this._coachPlay = (this._coachPlay || 0) + 0.1) > 45) { this._coachW0 = true; this.coachWheel(); }
    // efektler
    document.body.classList.toggle('deadeye', !!P.deadeye);
    document.body.classList.toggle('lowhp', P.hp < P.maxHp * 0.25 && G.state === 'play');
    document.body.classList.toggle('drunk', P.drunk > 45);
    const hurt = $('#fx-hurt');
    const fv = Math.min(1, G.fx.flash * 1.4);   // düşük sağlık nabzı FX.post'ta (kalp atışı)
    hurt.style.opacity = fv.toFixed(2);
  },

  /* ================= ETKİLEŞİM İSTEMLERİ ================= */
  /* Tuşlar: E (etkileşim) dokunulan eylemler, omuza alma (Omzuna Al) ve yerden toplama (ot, mantar, parlayan şey: basılı
     tutulsa da E'dedir, e: 1); X ile bütün seçenekler açılır. Q (iş; kolda R3, nişan almıyorken) basılı
     tutulan işler (deri yüzme, ceset arama, bağlama, gömme, kapı kırma, yıkanma...) ve kişiyle ikinci konuşma eylemi
     (q: Kışkırt). Odak (ağır çekim) Alt'tadır */
  isWork(a) { return !!(a && a.hold && !a.e); },
  qAct(it) { return it && it.actions.find(a => a.q) || null; },
  /* E'nin eylemleri: omuza alma (adayın ikincil eylemi) önce, sonra dokunulanlar; işler ve kışkırtma yok */
  eActs(it) {
    if (it._ea) return it._ea;
    const a = it.actions.filter(x => !x.q && !this.isWork(x));
    return (it._ea = it.alt ? [it.alt, ...a] : a);
  },
  /* Q'nun işleri (basılı tutulur) */
  wActs(it) { return it._wa || (it._wa = it.actions.filter(x => !x.q && this.isWork(x))); },
  /* seçenekler menüsü: E'nin eylemleri, sonra işler */
  allActs(it) { return it._aa || (it._aa = this.eActs(it).concat(this.wActs(it))); },
  /* İlk eylemi bir işse (ör. kanun adamına Teslim Ol, aranan atlıyı Attan İndir) E'ye kısa basış seçenekleri açar:
     dokununca istenmeden para ödenmesin, aranan kişi selamlanmasın */
  menuFirst(it) { if (it.menu) return true; const a = it.actions.find(x => !x.q); return !it.alt && this.isWork(a) && this.eActs(it).length > 0; },
  /* hedefin öne çıkan eylemi (dünyadaki belirteç): E'ninki; E'de yoksa ya da E seçenekleri açıyorsa Q'nun işi */
  primary(it) { const ea = this.eActs(it), wa = this.wActs(it); return (!this.menuFirst(it) && ea[0]) || wa[0] || ea[0] || null; },
  /* iş tuşunun bu hedefte yapacağı bir şey var mı: basılı tutulan iş ya da kışkırtma */
  workFor(it) { return !!it && (this.wActs(it).length > 0 || !!this.qAct(it)); },
  // Yürüyüş tuşu bırakılınca kalan kısa süzülme ilk komutu yutmasın.
  settling(p) { return p.mv>.15 && !Input.moveVec().m; },
  startReach(it,action) {
    this.workTarget = this.holdTarget = null;
    this.autoSearch = { player:G.player, key:it.key, action, label:it.label, x:it.x, y:it.y, t:0 };
  },
  // Basılı tutma, kısa dokunma ve menü aynı kavrama anını kullanır.
  reachStep(p,it,a,t) {
    const duration = a.hold || GroundMotion.tap, kind = a.dip ? 'pick' : a.kneel || 'loot';
    if (p.mv>.15 || p.riding || p.carry || p.aiming || p.deadeye || p.hp<=0 ||
        dist(p.x,p.y,it.x,it.y) > (kind==='pick' && !a.dip ? 26 : 48) || (!a.live && a.check && !a.check())) return false;
    p.reachAt(kind,it.x,it.y,t,duration);
    return true;
  },
  // İpucunun gecikmesi tuşları geciktirmez. Hedef her taramada yeniden üretildiği için
  // aynı ağacı karo anahtarıyla izle. Kesim başladığında ilerleme hemen görünür.
  get hintTarget() {
    const it = this.promptTarget;
    return it?._quiet && !this.holdTarget && !this.workTarget && !(this.hudX > 0) ? null : it;
  },
  get promptTarget() {
    if (this.holdTarget || this.workTarget) return this.holdTarget || this.workTarget;
    const it = this.curInteract;
    return it?.actions[0]?.chop && (it.key !== this._treeKey || this._treeTime < .32) ? null : it;
  },
  treeHint(it, dt) {
    const P = G.player;
    if (!it?.actions[0]?.chop || P.mv > .15 || P.sprinting || P.aiming || P.deadeye ||
        dist2(P.x,P.y,it.x,it.y) > 22*22 || Math.abs(angDiff(P.ang,Math.atan2(it.y-P.y,it.x-P.x))) > Math.PI/3) {
      this._treeKey = null; this._treeTime = 0;
      return;
    }
    this._treeTime = (it.key === this._treeKey ? this._treeTime : 0) + dt;
    this._treeKey = it.key;
  },
  interactUpdate(dt) {
    const P = G.player, I = Input;
    if (!I.down('interact') && !I.released('interact') && !this.workTarget) {
      this._scanT = (this._scanT || 0) - dt;
      // İpucunu beklemeden Q'ya basıldığında da o andaki hedefi kullan.
      if (this._scanT <= 0 || I.pressed('work')) { this.curInteract = G.findInteraction(); this._scanT = 0.1; }
    }
    const it = this.curInteract;
    this.treeHint(it, dt);
    if (!this.workTarget && !this.holdTarget && !this.autoSearch) {
      if (I.pressed('context')) {
        const target = G.findInteraction();
        const acts = target && this.allActs(target).length > 1 ? this.allActs(target).slice() : [];
        const menuTarget = acts.length ? target : { label: Tr('Seçenekler') };
        if (I.device === 'pad') {
          if (I.binds.pad.camp == null) acts.push({ n: typeof G.homeEditable === 'function' && G.homeEditable() ? Tr('Evi Düzenle') : typeof G.homeExtNear === 'function' && G.homeExtNear() ? Tr('Evi Tasarla') : Tr('Kamp Kur'), fn: () => G.setupCamp() });
          if (I.binds.pad.radar == null) acts.push({ n: Tr('Geniş Radar'), fn: () => this.expandHud() });
        }
        if (acts.length) {
          this.contextMenu(menuTarget, acts);
          return;
        }
      }
      if (I.pressed('interact')) {
        const target = G.findInteraction();
        if (target) {
          if (this.menuFirst(target)) { this.contextMenu(target); return; }
          const a = this.eActs(target)[0];
          if (target.long) { this.holdTarget = target; this.holdT = 0; return; }   // kısa basış ilk eylem, basılı tutma long (at üstünde selam / inme)
          if (a && !a.hold) { this.curInteract = null; this._scanT = 0; InteractionGuide.run(a); return; }
          if (a) { this.holdTarget = target; this.holdT = 0; }
          else if (this.wActs(target).length && !InteractionGuide.known(this.wActs(target)[0]) && !(this._wkT > G.t)) {
            this._wkT = G.t + 3;
            this.feed(Tr`${I.glyph('work')} basılı tut: <b>${this.wActs(target)[0].n}</b>`);
          }
        }
      }
    }
    const tgt = this.holdTarget;
    let holdPct = 0;
    if (tgt) {
      const a0 = this.eActs(tgt)[0];
      // far: uzaktan seslenilen hedef (ör. bekleyişteki ödül avcısı, tutuklamaya gelen kanun adamı)
      if (tgt.long) {
        this.holdT += dt; holdPct = Math.min(1, this.holdT / tgt.long.t);
        const go = holdPct >= 1 ? tgt.long.a : I.released('interact') || !I.down('interact') ? a0 : null;
        if (!P.riding) this.holdTarget = null;
        else if (go) { this.holdTarget = null; this.curInteract = null; this._scanT = 0; holdPct = 0; InteractionGuide.run(go); }
      }
      else if (!tgt.riding && !tgt.far && dist(P.x, P.y, tgt.x, tgt.y) > 48) this.holdTarget = null;
      else if (I.down('interact')) {
        if (this.holdT || !a0?.hold || !GroundMotion.kinds.has(a0.kneel) || !this.settling(P)) this.holdT += dt;
        if (a0 && a0.hold && this.holdT>0) {
          // E'de basılı tutulan yalnız yerden toplamadır (ot, mantar, parlayan şey)
          holdPct = Math.min(1, this.holdT / a0.hold);
          if (GroundMotion.kinds.has(a0.kneel)) {
            if (!this.reachStep(P,tgt,a0,this.holdT)) { this.holdTarget=null; holdPct=0; }
          } else if (a0.kneel) P.kneelAt(a0.kneel, tgt.x, tgt.y, 0.2);
          if (this.holdTarget && this.holdT >= a0.hold) { this.holdTarget = null; this.curInteract = null; this._scanT = 0; InteractionGuide.run(a0); }
        }
      } else if (I.released('interact')) {
        this.holdTarget = null;
        if (a0.kneel === 'pick' || a0.dip) this.startReach(tgt, a0);
      }
    }
    const workPct = this.workUpdate(dt, it);
    // tl: dokunmatikte görünenler. Düğmeler eylemin adını taşır (js/touch.js): istem yalnız ilerleme halkasını, görev
    // tarifini ve özel durumları (kement, yolculuk) gösterir, telefonun dar ekranını kaplamaz
    const lines = [], tl = [], tch = I.device === 'touch';
    const shown = this.autoSearch || this.promptTarget;
    let th = null;   // dokunmatik düğmelerin yanında yazan iş adı (js/touch.js)
    if (this.autoSearch || this.workTarget?.toolJob) {
      const action = this.autoSearch?.action || shown.actions[0];
      lines.push(`<div class="prompt-title">${shown.label}</div><div class="prompt holding" style="--p:${workPct.toFixed(2)}"><span>${action.n}</span></div>`);
      tl.push(lines[0]);
    } else if (shown) {
      const ea = this.eActs(shown), wa = this.wActs(shown), all = this.allActs(shown), qa = this.qAct(shown), mf = this.menuFirst(shown);
      const a0 = mf ? null : ea[0], w0 = wa[0];
      // görev rehberi: görevi ilerleten eylem işaretlenir; doğrudan ulaşılmayan bir seçenekse adı istemde yazar
      shown._qg = -1; shown._qq = false;
      const ga = shown._qg >= 0 ? all[shown._qg] : null;
      const title = `<div class="prompt-title">${shown.label}</div>`;
      // Öğrenilen satırı gizlemek hedefi, düğmeleri ve menüdeki seçenekleri değiştirmez.
      const urgent = shown.far || P.passenger || shown.urgent;
      const showE = a0 && (urgent || this.holdTarget || ga === a0 || !InteractionGuide.known(a0));
      const showW = w0 && (urgent || this.workTarget || ga === w0 || !InteractionGuide.known(w0));
      const showQ = qa && (urgent || shown._qq || !InteractionGuide.known(qa));
      const lg = shown.long && a0;   // kısa basış: selam; basılı tut: in
      if (lg) {
        lines.push(`<div class="prompt">${I.glyph('interact')}<span>${a0.n}</span></div>`);
        lines.push(`<div class="prompt ${holdPct > 0 ? 'holding' : 'dim'}" style="--p:${holdPct.toFixed(2)}">${I.glyph('interact')}<span>${shown.long.a.n}${Tr(' <em>(basılı tut)</em>')}</span></div>`);
        if (holdPct > 0) tl.push(lines[lines.length - 1]);
      } else if (showE) { lines.push(`<div class="prompt ${holdPct > 0 ? 'holding' : ''}${ga === a0 ? ' q-goal' : ''}" style="--p:${holdPct.toFixed(2)}">${I.glyph('interact')}<span>${a0.n}${a0.hold ? Tr(' <em>(basılı tut)</em>') : ''}</span></div>`); if (holdPct > 0) tl.push(lines[lines.length - 1]); }
      // seçenekler: E'nin ilk eylemi ve Q'nun ilk işi dışında bir eylem varsa (ilk eylemi iş olanda E'nin kendisi).
      // At üstünde yakında biri varsa seçeneklerin yanında onunla ilk eylem (ör. Selamla: Ad) görünür
      const more = mf || all.some(a => a.menu || (a !== a0 && a !== w0 && !(lg && a === shown.long.a)));
      const peek = shown.peek && !InteractionGuide.known(shown.actions[shown.peek]);
      if (more && (urgent || showE || showW || showQ || ga || peek || (mf && ea.some(a => !InteractionGuide.known(a))))) {
        const key = I.glyph(mf ? 'interact' : 'context');
        const opt = mf ? Tr`Seçenekler <em>(kısa bas)</em>` : Tr('Seçenekler'), gx = ga && ga !== a0 && ga !== w0 ? ga : null;
        lines.push(gx ? `<div class="prompt q-goal">${key}<span>${opt} → <b>${gx.n}</b></span></div>` : `<div class="prompt${mf ? '' : ' dim'}">${key}<span>${opt}${peek ? ' → ' + shown.actions[shown.peek].n : ''}</span></div>`);
        if (gx) tl.push(lines[lines.length - 1]);   // görevin istediği seçenek bir düğmede yazmaz: tarif kalır
      }
      if (showW) { lines.push(`<div class="prompt ${workPct > 0 ? 'holding' : ''}${ga === w0 ? ' q-goal' : ''}" style="--p:${workPct.toFixed(2)}">${I.glyph('work')}<span>${w0.n}${Tr(' <em>(basılı tut)</em>')}</span></div>`); if (workPct > 0) tl.push(lines[lines.length - 1]); }
      if (showQ) lines.push(`<div class="prompt${shown._qq ? ' q-goal' : ''}">${I.glyph('work')}<span>${qa.n}${w0 ? Tr(' <em>(kısa bas)</em>') : ''}</span></div>`);
      shown._quiet = !lines.length && !tch;
      if (lines.length) lines.unshift(title);
      th = { e: a0 ? a0.n : more ? Tr('Seçenekler') : null, w: w0 ? w0.n : qa ? qa.n : null };
      if (tl.length) tl.unshift(title);
    }
    this.touchHint = th;
    // nişan almayı henüz öğrenmediyse, ateşli silah elindeyken istemlerde hatırlatılır
    if (P.W.clip && !P.aiming && !P.deadeye && !P.carry && !this.coachLearned('aim')) lines.push(`<div class="prompt dim">${I.glyph('aim')}<span>${Tr`Nişan Al <em>(basılı tut)</em>`}</span></div>`);
    if (P.rope && !shown) { lines.push(`<div class="prompt dim">${I.glyph('fire')}<span>${Tr('Kementi Bırak')}</span></div>`); tl.push(lines[lines.length - 1]); }
    if (P.aiming && P.isArmed && !P.deadeye && P.de > 12) lines.push(`<div class="prompt dim">${I.glyph('deadeye')}<span>${Tr('Odak')}</span></div>`);
    if (P.riding) lines.push(`<div class="prompt dim">${I.glyph('sprint')}<span>${P.riding.motor ? Tr('Hızlan') : Tr`Dörtnala`}</span></div>`);
    // faytonda ve posta arabasında: kalan yol
    const R = G.ride;
    if (P.passenger && R) {
      const left = Math.max(0, R.len - R.done) / CARRIAGE_SPD * MIN_PER_SEC;
      lines.push(`<div class="prompt dim"><span>${left >= 60 ? Tr`Kalan yol: ~${Math.round(left / 6) / 10} sa` : Tr`Kalan yol: ~${Math.max(1, Math.round(left))} dk`}</span></div>`);
      tl.push(lines[lines.length - 1]);
    }
    // trende: kalan yol (js/trainride.js)
    const TRd = G.trainRide;
    if (P.passenger && TRd) {
      const left = (Math.max(0, TRd.line.len - TRd.tr.s) / TRAIN_RIDE.SPD + Math.max(0, TRd.tr.wait)) * MIN_PER_SEC;
      lines.push(`<div class="prompt dim"><span>${left >= 60 ? Tr`Kalan yol: ~${Math.round(left / 6) / 10} sa` : Tr`Kalan yol: ~${Math.max(1, Math.round(left))} dk`}</span></div>`);
      tl.push(lines[lines.length - 1]);
    }
    const out = tch ? tl : lines, key = out.join('');
    if (this._pk !== key) { this._pk = key; this.el.prompts.innerHTML = key; }
    if (this._pn !== out.length) { this._pn = out.length; this.dangerFit(); }   // istem bloğu büyüdü ya da küçüldü: tehlike kartı sığıyor mu
  },
  startWork(it) {
    this.workTarget = it; this.workT = 0;
    const c = this.wActs(it)[0].chop;
    if (c) { c.hits = 0; c.start = { x: G.player.x, y: G.player.y }; }
  },
  /* İş tuşu (Q; kolda R3, nişan almıyorken): ilk iş basılı tutulur (yerdeki işte diz çöker, istemdeki halka dolar).
     Kısa basış kişiyi kışkırtır; kışkırtma yoksa birden çok işin seçeneklerini açar. Kışkırtması da olan hedefte
     (atlı yolcu) iş ancak basılı tutulunca başlar. Döner: halkanın doluluğu */
  workUpdate(dt, it) {
    const P = G.player, I = Input;
    // Menüden seçilen arama da oyun zamanı ile ilerler. Yürümek işlemi keser.
    if (this.autoSearch) {
      const job=this.autoSearch, { player, action }=job;
      if (!job.t && player===P && this.settling(P)) {
        job.wait=(job.wait || 0)+dt;
        if (job.wait<.35) return 0;
      }
      job.t+=dt;
      if (player !== P || !this.reachStep(P,job,action,job.t)) { this.autoSearch=null; return 0; }
      const q = job.t / (action.hold || GroundMotion.tap);
      if (q < 1) return q;
      this.autoSearch = null; this.curInteract = null; this._scanT = 0;
      InteractionGuide.run(action);
      return 0;
    }
    if (P.aiming || P.deadeye) { this.workTarget = null; return 0; }   // kolda aynı tuş nişandayken Odak'tır
    if (I.pressed('work') && it && !this.holdTarget) {
      if (this.wActs(it).length) this.startWork(it);
      else { const qa = this.qAct(it); if (qa) { InteractionGuide.run(qa); this.curInteract = null; this._scanT = 0.05; } }
    }
    const tgt = this.workTarget;
    if (!tgt) return 0;
    const wa = this.wActs(tgt), w0 = wa[0], qa = this.qAct(tgt);
    if (!w0 || (!tgt.riding && !tgt.far && dist(P.x, P.y, tgt.x, tgt.y) > 48)) { this.workTarget = null; return 0; }
    // Çark tek seçimle başlatır. Q ile aynı süre, vuruşlar ve hedef kontrolleri geçerlidir.
    const job = tgt.toolJob;
    if (job && (job.player !== P || !P.has(w0.toolId) || !this.toolHandsFree() ||
        G.skiff?.aboard || I.moveVec().m || I.pressed('fire') || I.pressed('work') ||
        dist2(P.x,P.y,job.x,job.y) >= 9)) {
      this.workTarget = null; this._scanT = 0;
      return 0;
    }
    if (job || I.down('work')) {
      if (!this.workT && GroundMotion.kinds.has(w0.kneel) && this.settling(P)) return 0;
      this.workT += dt;
      const t = this.workT - (qa ? 0.25 : 0);
      if (t <= 0) return 0;
      if (GroundMotion.kinds.has(w0.kneel)) {
        if (!this.reachStep(P,tgt,w0,t)) { this.workTarget=null; return 0; }
      } else if (w0.kneel) P.kneelAt(w0.kneel, tgt.x, tgt.y, 0.2);   // yerdeki işte diz çöker (bağlama, arama, deri yüzme...)
      // live: koşul basılı tutarken de sürmeli (ör. gizlice bayıltırken haydut dönüp seni görürse yarıda kalır)
      if (w0.live && w0.check && !w0.check()) { this.workTarget = null; this.curInteract = null; this._scanT = 0; if (w0.fail) w0.fail(); return 0; }
      if (w0.chop) Woodcutting.stroke(w0.chop, t);
      if (t >= w0.hold) {
        this.workTarget = null; this.curInteract = null; this._scanT = 0;
        if (job && w0.toolId === 'gold_pan' && !G.toolTargets().has('gold_pan')) return 0;
        if (job && w0.toolId === 'shovel' && (G.treasure !== tgt.key || !P.has('treasure_map'))) return 0;
        if (!w0.check || w0.check()) InteractionGuide.run(w0); else if (w0.fail) w0.fail(); else this.feed(Tr`Önce çömelerek (${I.glyph('crouch')}) sakince yaklaş.`, 'warn');
        return 0;
      }
      return Math.min(1, t / w0.hold);
    }
    // bırakıldı: kısa basış
    this.workTarget = null;
    if (this.workT < 0.25) {
      if (qa) { InteractionGuide.run(qa); this.curInteract = null; this._scanT = 0.05; }
      else if (wa.length > 1) this.contextMenu(tgt, wa);
    }
    return 0;
  },
  /* Seçenekler: verilen eylemler (yoksa hedefin bütün eylemleri: E'ninkiler ve işler). Basılı tutulan iş menüden
     seçilince kararmayla yapılır; koşulu tutmuyorsa (ör. gizlice bayıltma fark edilince) yapılmaz */
  contextMenu(it, list) {
    // peek: menü bu seçenekte açılır (at üstünde yakındakiyle ilk eylem); görevi ilerleten seçenek varsa o
    const acts = list || this.allActs(it), pa = it.peek ? it.actions[it.peek] : null;
    this.menu({
      title: it.label, cls: 'context', items: acts.map(a => ({
        label: a.n, qe: a.qe, qn: a.qn, cls: a === pa ? 'pref' : '', fn: () => {
          this.pop();
          if (a.check && !a.check()) { if (a.fail) a.fail(); else if (!GroundMotion.kinds.has(a.kneel)) this.feed(Tr`Önce çömelerek (${Input.glyph('crouch')}) sakince yaklaş.`, 'warn'); return; }
          if ((a.dip || GroundMotion.kinds.has(a.kneel)) && !a.live && !a.nofade) {
            this.startReach(it,a);
            return;
          }
          // nofade: kendi animasyonu olan iş (ör. kapı kırma) kararmadan yapılır
          if (a.hold && !a.nofade) this.fade(() => InteractionGuide.run(a), ''); else InteractionGuide.run(a);
        },
      })),
    });
  },

  /* ================= RADAR ================= */
  /* Pirinç kadranlı minimap: 224 birimlik tuval (iki kat çözünürlükte çizilir, ekranda 208 px), harita dairesi r=100,
     dışında deri bant: yön harfleri, derece çentikleri ve dairenin dışında kalan önemli hedefler
     (görev, hedef işareti, ödül, atın, yük araban) bandın üzerinde, doğru yönde gösterilir. */
  drawRadar() {
    const c = this.rctx, W = G.world, P = G.player;
    if (!W || !P) return;
    const L = 224, C = 112, R = 100;
    const xk = this.hudXk || 0;                                   // genişletilmiş radar: daha geniş alan
    // hıza göre yumuşak yakınlaşma (yürürken yakın, dörtnala uzak); hızlı giderken radar gidiş yönünde biraz ileriyi
    // gösterir: oyuncunun oku merkezden geriye kayar
    const rh = P.riding, spd = rh ? rh.spd || 0 : Math.hypot(P.vx || 0, P.vy || 0);
    const zt = spd > 150 ? 1.22 : spd > 105 ? 1.32 : spd > 60 ? 1.46 : spd > 20 ? 1.66 : 1.82;
    this._rz = this._rz ? this._rz + (zt - this._rz) * 0.08 : zt;
    const z = this._rz * lerp(1, 0.42, xk); // px / karo
    const la = clamp((spd - 70) / 90, 0, 1) * (R / z) * 0.32 * (1 - xk), ha = rh ? (rh.hAng !== undefined ? rh.hAng : rh.ang) : P.ang;
    const LA = this._rla || (this._rla = [0, 0]);
    LA[0] += (Math.cos(ha) * la - LA[0]) * 0.08; LA[1] += (Math.sin(ha) * la - LA[1]) * 0.08;
    const tx = P.x / TS + LA[0], ty = P.y / TS + LA[1];
    // tuvalin çözünürlüğü: masaüstünde 2x (448 px); dokunmatik düzende radar sol üstte küçük görünür, tuval görünen
    // boyutuna (ekranın piksel yoğunluğuyla) iner, boşuna piksel işlenmez
    const dk = Touch.on ? clamp(Math.ceil(208 * (Touch.tk || 1) * 0.46 * (xk ? 1.3 : 1) * (window.devicePixelRatio || 1) / 224 * 4) / 4, 1, 2) : 2;
    if (this._rk !== dk) { this._rk = dk; this.el.radar.width = this.el.radar.height = Math.round(L * dk); }
    c.setTransform(dk, 0, 0, dk, 0, 0);
    c.clearRect(0, 0, L, L);
    c.save();
    c.beginPath(); c.arc(C, C, R, 0, TAU); c.clip();
    c.fillStyle = '#c9b48a'; c.fillRect(0, 0, L, L);
    // 3B çizimde radar kamerayla birlikte döner (baktığın yön yukarıda): harita katmanı (zemin, yollar, sis, aranma
    // alanı, rotalar) döner, simgeler yeni yerlerinde dik kalır, oyuncu oku ve yön harfleri dönüşe uyar (2D'de rot 0)
    const rot = typeof D3 !== 'undefined' && D3.radarRot ? D3.radarRot() : 0, rc = Math.cos(rot), rs = Math.sin(rot);
    c.save(); c.translate(C, C); c.rotate(rot); c.translate(-C, -C);
    if (Touch.on) this.radarLayer(c, tx, ty, z, dk, C, R); else this.radarGround(c, tx, ty, z, z >= 1.2, 1, C, R);
    // dünya → radar: sonuç her çağrıda aynı diziye yazılır, çağıran değerleri hemen okur
    const RP = [0, 0], toR0 = (wx, wy) => { RP[0] = C + (wx / TS - tx) * z; RP[1] = C + (wy / TS - ty) * z; return RP; };
    const toR = (wx, wy) => { const dx = (wx / TS - tx) * z, dy = (wy / TS - ty) * z; RP[0] = C + rc * dx - rs * dy; RP[1] = C + rs * dx + rc * dy; return RP; };
    const pp = toR(P.x, P.y).slice();   // oyuncunun radardaki yeri (ileriyi gösterirken merkezde değil)
    // aranma alanı
    if (G.law.level > 0) {
      const lp = toR0(G.law.lastX, G.law.lastY), lx = lp[0], ly = lp[1];
      c.fillStyle = 'rgba(180,20,20,0.22)'; c.strokeStyle = 'rgba(200,30,30,0.7)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(lx, ly, G.law.radius / TS * z, 0, TAU); c.fill(); c.stroke();
    }
    // rota: kişisel hedef (mor); gidiş yönünde kayan oklar, sıradaki dönüş (js/nav.js)
    Nav.radar(c, toR0, C, R, G.t);
    c.restore();
    // simgeler; edge: daire dışındaysa kadran bandında gösterilir
    const edges = [];
    const icon = (wx, wy, g, col, bg, sz = 13, edge) => {
      const q = toR(wx, wy), x = q[0], y = q[1];
      const dx = x - C, dy = y - C, d = Math.hypot(dx, dy);
      // dairenin dışındaki hedefin kadrandaki yönü oyuncudan (ileriyi gösterirken oyuncu merkezde değil)
      if (d > R - 8) { if (edge) edges.push({ a: Math.atan2(y - pp[1], x - pp[0]), g, col: col || '#fff', bg: bg || 'rgba(26,18,12,0.95)', q: edge === 'quest' }); return; }
      c.fillStyle = bg || 'rgba(26,18,12,0.85)'; c.beginPath(); c.arc(x, y, sz * 0.62, 0, TAU); c.fill();
      const im = Icons.img(g, col || '#efe6d2', 32);
      if (im && im.complete) c.drawImage(im, x - sz * 0.42, y - sz * 0.42, sz * 0.84, sz * 0.84);
    };
    // binalar: oyuncuya yakın olan simge tam; kalabalıkta (üst üste binen) ya da radarın kıyısındaki küçük nokta. Yaklaştıkça açılır
    const bl = this._rBl || (this._rBl = []);
    bl.length = 0;
    for (let bi = 0; bi < W.buildings.length; bi++) {
      const b = W.buildings[bi];
      if (Math.abs(b.door.x - P.x) > 900 || Math.abs(b.door.y - P.y) > 900 || (xk > 0.5 && b.town)) continue;   // genişken kasaba adı yeterli
      const ic = BICON[b.type];
      if (ic && !b.shut && (RADAR_B.has(b.type) || b.lot) && (b.town ? G.visited.has(b.town) : true)) bl.push(b);
    }
    bl.sort((a, b) => dist2(a.door.x, a.door.y, P.x, P.y) - dist2(b.door.x, b.door.y, P.x, P.y));
    const full = this._rFull || (this._rFull = []);
    full.length = 0;
    for (const b of bl) {
      const q = toR(b.door.x, b.door.y), x = q[0], y = q[1], d = Math.hypot(x - C, y - C);
      if (d > R - 8) continue;
      const bg = G.bizOf(b) ? 'rgba(150,110,20,0.95)' : null;
      let crowd = d > R * 0.8;
      for (let k = 0; k < full.length && !crowd; k += 2) if (Math.abs(full[k] - x) < 13 && Math.abs(full[k + 1] - y) < 13) crowd = true;
      if (!crowd) { icon(b.door.x, b.door.y, BICON[b.type], '#efe6d2', bg, 15); full.push(x, y); continue; }
      c.fillStyle = bg || 'rgba(26,18,12,0.82)'; c.beginPath(); c.arc(x, y, 2.3, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(239,230,210,0.75)'; c.lineWidth = 0.7; c.stroke();
    }
    for (let pi = 0; pi < W.pois.length; pi++) {
      const p = W.pois[pi];
      if (p.gone || (!G.discovered.has(p.id) && !G.rumored.has(p.id))) continue;   // toplanan kamp haritadan kalkar
      icon(p.x, p.y, G.rumored.has(p.id) && !G.discovered.has(p.id) ? 'question' : (p.icon || PICON[p.kind === 'landmark' ? p.type : p.kind] || 'eye'), '#efe6d2', p.kind === 'camp' ? 'rgba(130,20,14,0.9)' : null);
    }
    if (G.camp) icon(G.camp.x, G.camp.y, 'tent', '#efe6d2');
    // gözcülükle işaretlenenler (js/binoculars.js): yırtıcı ve haydut kırmızı
    for (const e of G.ents) if (e.spotT > G.t && !e.dead && !e.remove && !e.hide) { const K = G.spotKind(e); icon(e.x, e.y, K.ic, '#f0e4c8', K.bad ? 'rgba(150,24,18,0.9)' : 'rgba(40,30,20,0.85)', 11); }
    if (G.tycoon && G.year >= OIL.year) G.tycoon.oil.f.forEach((f, i) => { if (!f.known) return; const p = G.oilPos(i); if (Math.abs(p.x - P.x) < 1400 && Math.abs(p.y - P.y) < 1400) icon(p.x, p.y, 'derrick', '#efe6d2', f.own === 'p' ? 'rgba(150,110,20,0.95)' : null, 14); });
    if (G.myWagon && P.riding !== G.myWagon) icon(G.myWagon.x, G.myWagon.y, 'bag', '#f0d8a8', 'rgba(60,36,20,0.95)', 13, true);
    if (G.myCar && P.riding !== G.myCar) icon(G.myCar.x, G.myCar.y, 'car', '#f0d8a8', 'rgba(60,36,20,0.95)', 13, true);
    if (G.nomads) for (const nc of G.nomads) if (nc.era >= 0 && G.discovered.has(G.nomadId(nc))) icon(nc.x, nc.y, 'tent', '#f0e4c8', 'rgba(120,80,20,0.9)', 13);
    if (G.activeBounty && !G.activeBounty.done && G.activeBounty.status !== 'carried') icon(G.activeBounty.bx || G.activeBounty.x, G.activeBounty.by || G.activeBounty.y, 'skull', '#fff', 'rgba(150,20,20,0.95)', 15, true);
    if (G.firm && G.firm.con.length) for (const c of G.conActive()) { const b = G.conBuilding(c); if (b) icon(b.door.x, b.door.y, 'crate', '#f6e2a0', 'rgba(120,60,20,0.95)', 14); }   // sözleşmenin teslim yeri
    if (G.waypoint) icon(G.waypoint.x, G.waypoint.y, 'waypoint', '#fff', 'rgba(140,40,140,0.95)', 15, true);
    // canlılar
    for (let ei = 0; ei < G.ents.length; ei++) {
      const e = G.ents[ei];
      if (e.dead) continue;
      const q = toR(e.x, e.y), x = q[0], y = q[1];
      if (Math.hypot(x - C, y - C) > R - 4) { if (e === G.horse && !P.riding && !e.rider) icon(e.x, e.y, 'horse', '#f0d8a8', 'rgba(60,36,20,0.95)', 13, true); continue; }
      if (e.kind === 'npc') {
        if (e.witness && !e.witness.done) { const im = Icons.img('witness', '#fff4dc', 32); c.fillStyle = 'rgba(200,120,20,0.95)'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); if (im.complete) c.drawImage(im, x - 4.5, y - 4.5, 9, 9); }
        else if (e.hostile && (e.aggro || e.isLaw)) { c.fillStyle = e.isLaw ? '#e0e0ff' : '#e02020'; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); c.strokeStyle = e.isLaw ? '#2040c0' : '#400'; c.lineWidth = 1; c.stroke(); }
        else if (e.guard) { c.fillStyle = '#7cd07c'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); c.strokeStyle = '#1c4a1c'; c.lineWidth = 1; c.stroke(); }   // koruman
        else if (e.role === 'romance' || e.role === 'spouse') { const im = Icons.img('heart', '#e06090', 32); if (im.complete) c.drawImage(im, x - 5, y - 5, 10, 10); }
        else if (e.role === 'stranger') { const im = Icons.img('question', '#ffffff', 32); if (im.complete) c.drawImage(im, x - 5, y - 5, 10, 10); }
        else { c.fillStyle = 'rgba(40,30,20,0.55)'; c.fillRect(x - 1.5, y - 1.5, 3, 3); }
      } else if (e.kind === 'animal' && e.state === 'attack') { c.fillStyle = '#e02020'; c.fillRect(x - 2, y - 2, 4, 4); }
      else if (e.kind === 'animal' && P.crouch) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(x - 1.5, y - 1.5, 3, 3); }
      else if (e === G.horse) { icon(e.x, e.y, 'horse', '#f0d8a8', 'rgba(60,36,20,0.9)', 13); }
    }
    for (let ti = 0; ti < G.trains.length; ti++) { const tr = G.trains[ti]; if (!tr.pos[0]) continue; const q = toR(tr.pos[0][0], tr.pos[0][1]), x = q[0], y = q[1]; if (Math.hypot(x - C, y - C) < R - 4) { c.fillStyle = '#222'; c.fillRect(x - 3, y - 3, 6, 6); } }
    // genişletilmiş radarda kasaba adları
    if (xk > 0.3) {
      c.globalAlpha = Math.min(1, (xk - 0.3) * 2);
      c.font = '12px "IM Fell English SC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const t of W.towns) {
        if (!G.visited.has(t.id) && !G.reveal[((t.cy / TS / 4) | 0) * FW + ((t.cx / TS / 4) | 0)]) continue;
        const q = toR(t.cx, t.cy), x = q[0], y = q[1];
        if (Math.hypot(x - C, y - C) > R - 16) continue;
        c.lineWidth = 3; c.strokeStyle = 'rgba(236,224,196,0.9)'; c.strokeText(t.n, x, y - 10); c.fillStyle = '#2a1a0e'; c.fillText(t.n, x, y - 10);
      }
      c.globalAlpha = 1;
    }
    // kubbe gölgesi (kenarlara doğru koyulaşan kâğıt) kadranla birlikte çizilir (bezelArt): halkası merkezden 58 px
    // öteden başlar, oyuncu okuna ve koniye (46 px) değmez
    // rota bilgisi: sıradaki dönüş, kalan yol ve süre (js/nav.js)
    Nav.radarInfo(c, C, R);
    // oyuncu: önündeki bakış konisi ve ok (ileriyi gösterirken merkezin gerisinde)
    c.translate(pp[0], pp[1]); c.rotate((P.riding ? P.riding.ang : P.ang) + rot);
    let cone = this._rCone;
    if (!cone) { cone = this._rCone = c.createRadialGradient(0, 0, 3, 0, 0, 46); cone.addColorStop(0, 'rgba(255,248,226,0.5)'); cone.addColorStop(1, 'rgba(255,248,226,0)'); }
    c.fillStyle = cone; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 46, -0.5, 0.5); c.closePath(); c.fill();
    c.fillStyle = '#fffaf0'; c.strokeStyle = '#1a120b'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -6); c.lineTo(-2.5, 0); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke();
    c.restore();
    this.drawBezel(c, C, R, edges);
  },
  /* Telefon: radarın zemini (harita, yollar, sis, gece tonu) kuzeye dönük, kenar payıyla ayrı bir katmana çizilir; radar
     saniyede 12 kez yalnız bu katmanı döndürüp kopyalar. Oyuncu payın sonuna gelince, yakınlaşma ya da gün ışığı
     değişince ve 1,5 saniyede bir (yeni pişen harita parçaları, açılan sis) yenilenir. */
  radarLayer(c, tx, ty, z, dk, C, R) {
    const M = 1.4, L = this._rLay || (this._rLay = { cv: makeCanvas(8, 8), t: -1e9 }), now = performance.now(), N = Math.round(2 * R * M * dk), night = 1 - G.daylight;
    const still = Math.abs(L.x - tx) + Math.abs(L.y - ty) < 0.5;
    if (L.w !== G.world || L.n !== N || Math.hypot(L.x - tx, L.y - ty) * z > R * (M - 1) * 0.92 || Math.abs(L.z / z - 1) > 0.13 || Math.abs(L.night - night) > 0.05 || now - L.t > (still ? 4000 : 1500)) {
      if (L.n !== N) L.cv.width = L.cv.height = N;
      const q = L.cv.getContext('2d'), k = dk * M;
      // radar ölçüsündeki çizim M kat büyütülür: M kat geniş alan, aynı yazı ve çizgi kalınlığı
      q.setTransform(k, 0, 0, k, (R - C) * k, (R - C) * k); q.clearRect(C - R, C - R, 2 * R, 2 * R);
      this.radarGround(q, tx, ty, z / M, z >= 1.2, 1 / M, C, R);
      Object.assign(L, { w: G.world, n: N, x: tx, y: ty, z, night, t: now });
    }
    const e = R * M * z / L.z;
    c.imageSmoothingEnabled = true;
    c.drawImage(L.cv, C + (L.x - tx) * z - e, C + (L.y - ty) * z - e, 2 * e, 2 * e);
  },
  /* Radarın zemini: harita, yollar, demiryolu, sis ve gece tonu. (tx, ty) ortadaki karo, z karo başına birim, lw çizgi payı */
  radarGround(c, tx, ty, z, near, lw, C, R) {
    const W = G.world, span = 2 * R / z, X = tx * TS, Y = ty * TS;
    c.imageSmoothingEnabled = z < 1.6;
    // yürürken ve at sırtında yakın harita parçaları (karo başına 2x2 piksel), genişletilmiş radarda bütün dünyanın resmi
    W.drawMapRect(c, tx - span / 2, ty - span / 2, tx + span / 2, ty + span / 2, C - R, C - R, z, near);
    c.imageSmoothingEnabled = true;
    // yollar ve demiryolu (vektörel); çizgiler 64 noktalık parçalara bölünür, radarın dışında kalan parça hiç dolaşılmaz
    const lim = span * TS * 0.75, bx0 = X - lim, bx1 = X + lim, by0 = Y - lim, by1 = Y + lim;
    // nokta başına dizi yaratmamak için dönüşüm satır içinde; yol yolu bir kez kurulur, iki kez (koyu kenar, açık orta)
    // çizilir; radarın dışında kalan yol hiç çizilmez
    const poly = (pts, step) => {
      c.beginPath(); let on = false, any = false;
      const S = radarSegs(pts);
      for (let j = 0; j < S.length; j++) {
        const s = S[j];
        if (s[2] < bx0 || s[0] > bx1 || s[3] < by0 || s[1] > by1) { on = false; continue; }
        for (let k = s[4]; k < s[5]; k += step) { const q = pts[k]; if (Math.abs(q[0] - X) > lim || Math.abs(q[1] - Y) > lim) { on = false; continue; } const x = C + (q[0] / TS - tx) * z, y = C + (q[1] / TS - ty) * z; if (on) c.lineTo(x, y); else { c.moveTo(x, y); on = true; any = true; } }
      }
      return any;
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let ri = 0; ri < W.roads.length; ri++) {
      const r = W.roads[ri];
      if (!poly(r.pts, 2)) continue;
      c.strokeStyle = 'rgba(92,62,36,0.85)'; c.lineWidth = (r.spur ? 1.6 : 2.6) * lw; c.stroke();
      c.strokeStyle = 'rgba(214,190,140,0.9)'; c.lineWidth = (r.spur ? 0.6 : 1.1) * lw; c.stroke();
    }
    c.strokeStyle = 'rgba(30,24,20,0.8)'; c.lineWidth = 1.2 * lw;
    for (let li = 0; li < W.lines.length; li++) if (poly(W.lines[li].pts, 2)) c.stroke();
    this.radarFog(c, tx, ty, span, z, C, R);
    // gece: kâğıt hafifçe mürekkep mavisine döner (yollar ve simgeler okunur kalır)
    const night = 1 - G.daylight;
    if (night > 0.02) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5 * night; c.fillStyle = '#5a6492'; c.fillRect(C - R, C - R, 2 * R, 2 * R); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  },
  /* Radarın deri ve pirinç kadranı: çentikler, yön harfleri, bant üzerindeki uzak hedefler. Kadranın değişmeyen kısmı
     (halka, çentikler, pirinç kenarlar, harfler) bir kez çizilip saklanır; radar saniyede 20 kez çizilirken yalnızca
     kopyalanır (dil ya da yazı tipi yüklenince yeniden çizilir). */
  bezelArt(C, R) {
    const lt = [Tr('@pusula|K'), Tr('@pusula|D'), Tr('@pusula|G'), Tr('@pusula|B')], font = 'bold 9px "IM Fell English SC", serif';
    const key = lt.join('') + (document.fonts && document.fonts.check ? document.fonts.check(font) : 1);
    if (this._bezel && this._bezel.key === key) return this._bezel.cv;
    const R2 = 111, cv = makeCanvas(448, 448), c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    // kubbe gölgesi: radar dairesinin içinde, kenarlara doğru koyulaşır
    c.save(); c.beginPath(); c.arc(C, C, R, 0, TAU); c.clip();
    const vg = c.createRadialGradient(C, C, R * 0.58, C, C, R); vg.addColorStop(0, 'rgba(40,24,10,0)'); vg.addColorStop(1, 'rgba(40,24,10,0.42)');
    c.fillStyle = vg; c.fillRect(C - R, C - R, 2 * R, 2 * R);
    c.restore();
    const bg = c.createLinearGradient(0, C - R2, 0, C + R2);
    bg.addColorStop(0, '#33251a'); bg.addColorStop(0.5, '#1d150e'); bg.addColorStop(1, '#100b07');
    c.fillStyle = bg; c.beginPath(); c.arc(C, C, R2, 0, TAU); c.arc(C, C, R + 0.5, 0, TAU, true); c.fill();
    // çentikler: her 10°, her 30° uzun
    c.lineCap = 'round';
    for (let d = 0; d < 360; d += 10) {
      const a = d * Math.PI / 180 - Math.PI / 2, long = d % 30 === 0, r0 = R + 3, r1 = R + (long ? 8.5 : 5.5);
      c.strokeStyle = long ? 'rgba(232,206,150,0.75)' : 'rgba(201,164,92,0.45)'; c.lineWidth = long ? 1.2 : 0.8;
      c.beginPath(); c.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0); c.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); c.stroke();
    }
    // pirinç kenarlar: dışta kalın, içte ince; ışığı sol üstten alan metal
    const mg = c.createLinearGradient(C - R2, C - R2, C + R2, C + R2);
    mg.addColorStop(0, '#f6dc96'); mg.addColorStop(0.3, '#9a7230'); mg.addColorStop(0.55, '#e6c47a'); mg.addColorStop(0.8, '#7a5420'); mg.addColorStop(1, '#c9a45c');
    c.strokeStyle = mg; c.lineWidth = 2.4; c.beginPath(); c.arc(C, C, R2 - 0.9, 0, TAU); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.arc(C, C, R + 0.6, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 1; c.beginPath(); c.arc(C, C, R2 + 0.4, 0, TAU); c.stroke();
    // yön harfleri her çizimde (drawBezel): 3B'de kadranla birlikte döner
    this._bezel = { cv, key, at: null };
    return cv;
  },
  /* kadranın radar tuvalinin çözünürlüğündeki kopyası ve dört yön harfi (daireleriyle): telefonda her çizimde 448 pikselden
     küçültmek ve harf yazmak yerine hazır resim kopyalanır */
  bezelAt(C, R) {
    const art = this.bezelArt(C, R), B = this._bezel, k = this._rk || 2;
    if (B.at && B.at.k === k) return B.at;
    const n = Math.round(224 * k), cv = makeCanvas(n, n), q = cv.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(art, 0, 0, n, n);
    const lt = [Tr('@pusula|K'), Tr('@pusula|D'), Tr('@pusula|G'), Tr('@pusula|B')], S = Math.ceil(14 * 2 * k);
    const let4 = lt.map((t, i) => {
      const lc = makeCanvas(S, S), c = lc.getContext('2d'); c.setTransform(2 * k, 0, 0, 2 * k, S / 2, S / 2);
      c.font = 'bold 9px "IM Fell English SC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = i === 0 ? '#8e1b12' : '#1d150e'; c.beginPath(); c.arc(0, 0, 5.6, 0, TAU); c.fill();
      if (i === 0) { c.strokeStyle = 'rgba(240,212,135,0.9)'; c.lineWidth = 0.8; c.stroke(); }
      c.fillStyle = i === 0 ? '#fff3d6' : 'rgba(236,216,172,0.92)'; c.fillText(t, 0, 0.4);
      return lc;
    });
    return (B.at = { k, cv, let4, w: S / (2 * k) });
  },
  /* Radarın keşfedilmemiş kısmı: büyük haritadaki gibi boş eski kâğıt (desen dünyaya sabit, radar kayınca kâğıt da
     kayar); açılan yerin kıyısı elle boyanmış gibi düzensiz ve yumuşaktır (js/systems.js paintFog) */
  radarFog(c, tx, ty, span, z, C, R) {
    // görünen alanın tamamı keşfedildiyse (kasabalar, gezilmiş yerler) hiçbir şey çizilmez
    const M = G.reveal, cx0 = Math.max(0, Math.floor((tx - span / 2) / 4)), cy0 = Math.max(0, Math.floor((ty - span / 2) / 4));
    const cx1 = Math.min(FW - 1, Math.ceil((tx + span / 2) / 4)), cy1 = Math.min(FW - 1, Math.ceil((ty + span / 2) / 4));
    let any = false;
    for (let y = cy0; y <= cy1 && !any; y++) for (let x = cx0, i = y * FW + cx0; x <= cx1; x++, i++) if (!M[i]) { any = true; break; }
    if (!any) return;
    // katman radarın yarı çözünürlüğünde (224 px): taramalar ince kalır, iş dörtte bire iner
    const F = this._rFog || (this._rFog = makeCanvas(224, 224)), f = F.getContext('2d');
    const sx = (tx - span / 2) / 4, sy = (ty - span / 2) / 4, sw = span / 4;
    // taranmış kâğıt: sis maskesi desenle dolar (desen dünyaya sabit: radar kayınca taramalar da kayar)
    f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, 224, 224); f.imageSmoothingEnabled = true;
    f.drawImage(G.fogCanvas, sx, sy, sw, sw, C - R, C - R, 2 * R, 2 * R);
    f.globalCompositeOperation = 'source-in';
    const pat = this._rFogP || (this._rFogP = f.createPattern(this.fogTex(), 'repeat')), k = 0.42, T = 384 * k;
    if (pat.setTransform) pat.setTransform(new DOMMatrix([k, 0, 0, k, -((tx * z) % T), -((ty * z) % T)]));
    f.fillStyle = pat; f.fillRect(0, 0, 224, 224);
    f.globalCompositeOperation = 'source-over';
    f.drawImage(G.fogEdge, sx, sy, sw, sw, C - R, C - R, 2 * R, 2 * R);   // açılan yerin kıyısı: kuruyan boyanın koyu kenarı
    c.drawImage(F, 0, 0, 224, 224);
  },
  drawBezel(c, C, R, edges) {
    c.save();
    const A = this.bezelAt(C, R);
    c.drawImage(A.cv, 0, 0, 224, 224);
    // yön harfleri: harfin altındaki çentikleri örten koyu (kuzeyde kırmızı) daire; 3B'de radarla birlikte döner
    const rot = typeof D3 !== 'undefined' && D3.radarRot ? D3.radarRot() : 0;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI / 2 + rot; c.drawImage(A.let4[i], C + Math.cos(a) * (R + 5.6) - A.w / 2, C + Math.sin(a) * (R + 5.6) - A.w / 2, A.w, A.w); }
    // uzaktaki hedefler bandın üzerinde
    for (const e of edges) {
      const x = C + Math.cos(e.a) * (R + 5.6), y = C + Math.sin(e.a) * (R + 5.6), r = e.q ? 7 + Math.sin(G.t * 5) * 0.8 : 6.2;
      c.fillStyle = e.bg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.strokeStyle = e.q ? 'rgba(255,236,170,0.95)' : 'rgba(240,212,135,0.75)'; c.lineWidth = 1; c.stroke();
      const im = Icons.img(e.g, e.col, 32);
      if (im && im.complete) c.drawImage(im, x - r * 0.68, y - r * 0.68, r * 1.36, r * 1.36);
    }
    c.restore();
  },

  /* ================= HARİTA ================= */
  openMap(focusX, focusY) {
    const scr = $('#mapscreen');
    scr.classList.remove('hidden');
    const P = G.player;
    this.map.cx = (focusX !== undefined ? focusX : P.x) / TS; this.map.cy = (focusY !== undefined ? focusY : P.y) / TS;
    if (!this.map.zoomSet) { this.map.zoom = 1.3; this.map.zoomSet = true; }
    const m = this.makeModal(scr, { customInput: true, keepEl: true, noFocus: true, transparent: true, onClose: () => scr.classList.add('hidden') });
    m.update = (dt) => this.mapUpdate(dt, m);
    this.stack.push(m);
    this.mouseExits(m);   // alttaki ipucunda Kapat tuşu tıklanır (panel değil: köşe düğmesi ve sağ tık yok, sağ tık hedefi kaldırır)
    this.updatePauseState();
    this.mapResize();
    this.mapDirty = true;
    this.map.lg = -1; this.map.lgPick = null;
    const lg = $('#map-legend');
    const lbg = { tent: 'radial-gradient(circle at 40% 35%, #a02418, #5a0e08)', waypoint: 'radial-gradient(circle at 40% 35%, #a03aa0, #5a145a)', question: 'radial-gradient(circle at 40% 35%, #6a5a3a, #2a2014)' };
    // her türün yanında göz: haritada gizle / göster (hedef işareti hep görünür)
    const hid = new Set(G.settings.mapHide || []);
    lg.innerHTML = `<div class="ml-t">${Tr`Açıklamalar`}</div>` + mapLegend().map(([a, b], i) => `<div class="ml-i${hid.has(a) ? ' off' : ''}" data-i="${i}" data-k="${a}"><span${lbg[a] ? ` style="background:${lbg[a]}"` : ''}>${Icons.glyph(a, '#f0e4c8')}</span>${b}${a !== 'waypoint' ? `<b class="ml-eye" title="${Tr('Haritada göster / gizle')}">${Icons.glyph('eye', '#efe6d2')}</b>` : ''}</div>`).join('');
    this._mme = null; this.mapMeT = 0;
    $$('.ml-i', lg).forEach(n => { n.onclick = (e) => { e.stopPropagation(); if (e.target.closest('.ml-eye')) this.mapToggleCat(n.dataset.k); else this.mapLegendPick(+n.dataset.i); }; });
    this.mapPinsRender();
  },
  /* Açıklamadaki bir türü haritada gizle ya da göster; tercih ayarlarda saklanır */
  mapToggleCat(k) {
    if (!k || k === 'waypoint') return;
    const S = G.settings, hid = new Set(S.mapHide || []);
    if (hid.has(k)) hid.delete(k); else hid.add(k);
    S.mapHide = [...hid]; G.saveSettings();
    $$('#map-legend .ml-i').forEach(n => n.classList.toggle('off', hid.has(n.dataset.k)));
    this.mapDirty = true; Audio_.ui('move');
  },
  /* ---- oyuncunun adlandırdığı işaretler (kayıtta saklanır) ---- */
  mapPinsRender() {
    const el = $('#map-pins');
    if (!el) return;
    const pins = G.pins || [], add = Input.device === 'pad' ? Input.glyph('tabL') : Tr('Shift+Tık');
    const empty = Input.device === 'touch' ? Tr('Haritada bir yere basılı tut: oraya işaret koy') : Tr`${add}: imlecin olduğu yere işaret koy`;
    el.innerHTML = `<div class="ml-t">${Tr`İşaretlerin`}</div>` + (pins.length ? pins.map((p, i) => `<div class="mp-i" data-i="${i}"><span>${Icons.glyph('pin', '#f0e4c8')}</span><em>${escapeHtml(p.n)}</em><b class="mp-x" title="${Tr('Sil')}">×</b></div>`).join('') : `<div class="mp-e">${empty}</div>`);
    $$('.mp-i', el).forEach(n => { n.onclick = (e) => {
      e.stopPropagation();
      const p = pins[+n.dataset.i];
      if (!p) return;
      if (e.target.closest('.mp-x')) { this.mapDelPin(p); return; }
      const M = this.map; M.cx = p.x / TS; M.cy = p.y / TS; M.zoom = Math.max(M.zoom, 2.2);
      G.setWaypoint(p.x, p.y, p.n); this.mapDirty = true; this.feed(Tr`📍 Hedef: ${p.n}`);
    }; });
  },
  /* imlecin yakınındaki işaret (ekranda ~16 piksel) */
  mapPinAt(wx, wy) {
    let best = null, bd = (16 / this.map.zoom * TS) ** 2;
    for (const p of G.pins || []) { const d = dist2(p.x, p.y, wx, wy); if (d < bd) { bd = d; best = p; } }
    return best;
  },
  mapAddPin(wx, wy) {
    const pins = G.pins || (G.pins = []);
    if (pins.length >= MAP_PINS) { Audio_.ui('error'); this.feed(Tr`En fazla ${MAP_PINS} işaret koyabilirsin.`, 'warn'); return; }
    let k = pins.length + 1; while (pins.some(p => p.n === Tr`İşaret ${k}`)) k++;
    this.askText(Tr('İşaretin Adı'), Tr`İşaret ${k}`, (n) => {
      pins.push({ x: Math.round(wx), y: Math.round(wy), n });
      this.mapPinsRender(); this.mapDirty = true; this.feed(Tr`📌 İşaret kondu: ${n}`);
    });
  },
  mapDelPin(p) {
    const pins = G.pins || [], i = pins.indexOf(p);
    if (i < 0) return;
    pins.splice(i, 1);
    this.mapPinsRender(); this.mapDirty = true; Audio_.ui('back'); this.feed(Tr`İşaret silindi: ${p.n}`);
  },
  /* Kısa bir metin sor (işaret adı): Enter kaydeder, Esc vazgeçer; boş bırakılırsa önerilen ad kalır.
     Yazarken oyun tuşları susar (Input.textFocus); kolda önerilen adla Kaydet seçilir. */
  askText(title, value, done, max = 24) {
    let inp = null;
    const close = () => { Input.textFocus = false; this.pop(m); };
    const save = () => { const v = (inp && inp.value.trim()) || value; close(); done(v); };
    const m = this.menu({
      title, cls: 'small ask', onBack: close,
      items: [{ html: `<input class="ask-in" maxlength="${max}" value="${escapeHtml(value)}">` }, { label: Tr('Kaydet'), fn: save }, { label: Tr('Vazgeç'), fn: close }],
    });
    inp = m.el.querySelector('.ask-in');
    inp.onfocus = () => (Input.textFocus = true);
    inp.onblur = () => (Input.textFocus = false);
    inp.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.code === 'Enter') save(); else close(); } };
    if (Input.device !== 'pad') setTimeout(() => { if (m.alive) { inp.focus(); inp.select(); } }, 0);
    return m;
  },
  /* Hedefe yol: hedef işaretinde rota boyunca uzunluk, yoksa kuş uçuşunun yol payıyla; yaya, atla ve (varsa)
     faytonla tahmini oyun süresi */
  mapEta(tx, ty) {
    const P = G.player, wp = G.waypoint, same = (r) => r && Math.abs(r.tx - tx) < 1 && Math.abs(r.ty - ty) < 1;
    let d = 0;
    if (wp && wp.x === tx && wp.y === ty && same(Nav.wp)) d = Nav.left(Nav.wp);
    else if (same(Nav.q)) d = Nav.left(Nav.q);
    else d = dist(P.x, P.y, tx, ty) * 1.3;
    const f = (spd) => { const m = d / spd * MIN_PER_SEC; return m >= 60 ? Tr`~${Math.round(m / 6) / 10} sa` : Tr`~${Math.max(1, Math.round(m))} dk`; };
    const g = (k) => Icons.glyph(k, '#d8ccb4');
    const out = [`${g('feet')}${f(58)}`];
    const h = G.horse;
    if (h && !h.dead) out.push(`${g('horse')}${f(95 * h.def.spd)}`);
    if (G.carriage && G.carriage.driver) out.push(`${g('wagon')}${f(CARRIAGE_SPD)}`);
    return `<div class="mme-eta"><span>${Tr`Yol ${fmtDist(d)}`}</span>${out.map(o => `<span>${o}</span>`).join('')}</div>`;
  },
  /* Açıklamadaki bir türün haritada bilinen yerleri (oyuncuya yakından uzağa) */
  mapLegendTargets(key) {
    const W = G.world, P = G.player, out = [];
    const known = (t) => G.visited.has(t.id) || G.reveal[((t.cy / TS / 4) | 0) * FW + ((t.cx / TS / 4) | 0)];
    const types = MAP_LEGEND_B[key];
    if (types) for (const t of W.towns) if (known(t)) for (const b of t.buildings) if (types.includes(b.type)) out.push({ x: b.door.x, y: b.door.y, n: b.name });
    const poi = (f) => { for (const p of W.pois) if (!p.gone && f(p, G.discovered.has(p.id), G.rumored.has(p.id))) out.push({ x: p.x, y: p.y, n: p.n }); };
    if (key === 'house') poi((p, k) => k && (p.kind === 'property' || p.kind === 'home'));
    else if (key === 'tent') poi((p, k) => k && p.kind === 'camp');
    else if (key === 'eye') poi((p, k) => k && !['camp', 'property', 'home'].includes(p.kind));
    else if (key === 'question') poi((p, k, r) => r && !k);
    else if (key === 'paw') out.push(...G.legendTargets());
    else if (key === 'derrick' && G.tycoon && G.year >= OIL.year) {
      G.tycoon.oil.f.forEach((f, i) => { if (f.known) { const p = G.oilPos(i); out.push({ x: p.x, y: p.y, n: Tr`Petrol sahası: ${G.oilName(i)}` }); } });
      const R = G.tycoon.oil.ref; if (R) out.push({ x: R.x * TS + 8, y: R.y * TS + 8, n: Tr('Rafinerin') });
    }
    else if (key === 'waypoint' && G.waypoint) out.push({ x: G.waypoint.x, y: G.waypoint.y, n: Tr('Hedef'), keep: true });
    return out.sort((a, b) => dist2(a.x, a.y, P.x, P.y) - dist2(b.x, b.y, P.x, P.y));
  },
  /* Açıklamadan bir tür seç: en yakın bilinen yeri işaretle; aynı türü yeniden seçmek sıradakine geçer */
  mapLegendPick(i) {
    const M = this.map, [key, label] = mapLegend()[i];
    const ts = this.mapLegendTargets(key);
    this.mapLegendFocus(i);
    if (!ts.length) { Audio_.ui('error'); this.feed(Tr`Haritada bilinen bir yer yok: ${label}`, 'warn'); return null; }
    const k = M.lgPick && M.lgPick.i === i ? (M.lgPick.k + 1) % ts.length : 0;
    M.lgPick = { i, k };
    const t = ts[k];
    M.cx = t.x / TS; M.cy = t.y / TS; M.zoom = Math.max(M.zoom, 2.2); this.mapDirty = true;
    if (!t.keep) { G.setWaypoint(t.x, t.y, t.n); this.feed(Tr`📍 Hedef: ${t.n}${ts.length > 1 ? ` (${k + 1}/${ts.length})` : ''}`); }
    return t;
  },
  mapLegendFocus(i) {
    this.map.lg = i;
    $$('#map-legend .ml-i').forEach(n => n.classList.toggle('on', +n.dataset.i === i));
  },
  mapResize() {
    // telefonda (yoğunluk 3) harita tuvali ikiden yoğun çizilmez: bellek ve çizim süresi
    const c = this.mapCanvas, d = Math.min(window.devicePixelRatio || 1, G.isMobile && G.isMobile() ? 2 : 4);
    c.width = innerWidth * d; c.height = innerHeight * d;
    c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px';
    this.mapDPR = d;
  },
  setupMapMouse() {
    const c = $('#mapcanvas');
    c.addEventListener('mousedown', e => { this.map.drag = { x: e.clientX, y: e.clientY, cx: this.map.cx, cy: this.map.cy, moved: false }; });
    window.addEventListener('mousemove', e => {
      const d = this.map.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
      this.map.cx = d.cx - dx / this.map.zoom; this.map.cy = d.cy - dy / this.map.zoom;
      this.mapDirty = true;
    });
    window.addEventListener('mouseup', e => {
      const d = this.map.drag;
      this.map.drag = null;
      if (!d || d.moved || this.top() === undefined || $('#mapscreen').classList.contains('hidden')) return;
      const [wx, wy] = this.mapToWorld(e.clientX, e.clientY), pin = this.mapPinAt(wx, wy);
      // sağ tık: işaretin üstündeyse işareti, değilse hedefi kaldırır; Shift+tık işaret koyar; işarete tık onu hedef yapar
      if (e.button === 2) { if (pin) this.mapDelPin(pin); else G.setWaypoint(null); }
      else if (e.shiftKey) this.mapAddPin(wx, wy);
      else if (pin) { G.setWaypoint(pin.x, pin.y, pin.n); this.feed(Tr`📍 Hedef: ${pin.n}`); }
      else this.mapSetWaypoint(wx, wy);
      this.mapDirty = true;
    });
    c.addEventListener('wheel', e => { e.preventDefault(); this.map.zoom = clamp(this.map.zoom * (e.deltaY > 0 ? 0.85 : 1.18), 0.25, 8); this.mapDirty = true; }, { passive: false });
    this.setupMapTouch(c);
  },
  /* Dokunmatik harita: tek parmak kaydırır, iki parmakla kıstırınca yakınlaşır (parmakların ortası yerinde kalır).
     Dokunuş hedef koyar (işarete dokunuş onu hedef yapar, hedefin üstüne dokunuş hedefi kaldırır); basılı tutmak
     işaret koyar, işaretin üstünde basılı tutmak işareti siler */
  setupMapTouch(c) {
    const tp = new Map();
    let pinch = null, tap = null;
    const M = () => this.map, shown = () => !$('#mapscreen').classList.contains('hidden') && this.top() !== undefined;
    const press = (x, y, long) => {
      const [wx, wy] = this.mapToWorld(x, y), pin = this.mapPinAt(wx, wy), W = G.waypoint;
      if (long) { Touch.buzz(15); if (pin) this.mapDelPin(pin); else this.mapAddPin(wx, wy); }
      else if (pin) { G.setWaypoint(pin.x, pin.y, pin.n); this.feed(Tr`📍 Hedef: ${pin.n}`); }
      else if (W && Math.hypot(W.x - wx, W.y - wy) < 14 / M().zoom * TS) { G.setWaypoint(null); this.feed(Tr('📍 Hedef kaldırıldı')); }
      else this.mapSetWaypoint(wx, wy);
      this.mapDirty = true;
    };
    c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // taklit fare olayları gelmesin
    c.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      if (e.isPrimary && tp.size) { tp.clear(); pinch = null; if (tap) clearTimeout(tap.timer); tap = null; }   // kalkışı bildirilmemiş parmaklar
      tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tp.size === 1) {
        tap = { x: e.clientX, y: e.clientY, cx: M().cx, cy: M().cy, moved: false, done: false };
        const T0 = tap;
        T0.timer = setTimeout(() => { if (tap === T0 && !T0.moved && tp.size === 1 && shown()) { T0.done = true; press(T0.x, T0.y, true); } }, 550);
      } else if (tp.size === 2) {
        const [a, b] = [...tp.values()];
        pinch = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), z: M().zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: M().cx, cy: M().cy };
        if (tap) tap.moved = true;
      }
    });
    c.addEventListener('pointermove', e => {
      const p = tp.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      const m = M();
      if (pinch && tp.size >= 2) {
        const [a, b] = [...tp.values()], z = clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 0.25, 8);
        const wx = pinch.cx + (pinch.mx - innerWidth / 2) / pinch.z, wy = pinch.cy + (pinch.my - innerHeight / 2) / pinch.z;
        m.zoom = z; m.cx = wx - ((a.x + b.x) / 2 - innerWidth / 2) / z; m.cy = wy - ((a.y + b.y) / 2 - innerHeight / 2) / z;
        this.mapDirty = true;
      } else if (tap) {
        const dx = p.x - tap.x, dy = p.y - tap.y;
        if (Math.abs(dx) + Math.abs(dy) > 10) tap.moved = true;
        if (tap.moved) { m.cx = tap.cx - dx / m.zoom; m.cy = tap.cy - dy / m.zoom; this.mapDirty = true; }
      }
    });
    const end = e => {
      if (!tp.has(e.pointerId)) return;
      tp.delete(e.pointerId);
      if (tp.size < 2) pinch = null;
      if (tp.size === 1) { const [q] = [...tp.values()]; if (tap) clearTimeout(tap.timer); tap = { x: q.x, y: q.y, cx: M().cx, cy: M().cy, moved: true, done: true }; return; }
      if (tp.size) return;
      const t = tap; tap = null;
      if (!t) return;
      clearTimeout(t.timer);
      if (!t.moved && !t.done && e.type === 'pointerup' && shown()) press(t.x, t.y, false);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  },
  mapToWorld(sx, sy) {
    const M = this.map;
    return [(M.cx + (sx - innerWidth / 2) / M.zoom) * TS, (M.cy + (sy - innerHeight / 2) / M.zoom) * TS];
  },
  mapSetWaypoint(wx, wy) {
    // yakın bir simgeye yapış
    let best = null, bd = (30 / this.map.zoom * TS) ** 2;
    for (const p of G.world.pois) if (!p.gone && (G.discovered.has(p.id) || G.rumored.has(p.id))) { const d = dist2(p.x, p.y, wx, wy); if (d < bd) { bd = d; best = p; } }
    if (best) { wx = best.x; wy = best.y; }
    G.setWaypoint(wx, wy, best && G.discovered.has(best.id) ? best.n : null);
    this.feed(Tr('📍 Hedef işaretlendi'));
  },
  mapUpdate(dt, m) {
    const I = Input, M = this.map;
    if (m.born >= this.frame - 1) return;
    const mv = I.moveVec();
    if (mv.m > 0) { M.cx += mv.x * mv.m * dt * 500 / M.zoom; M.cy += mv.y * mv.m * dt * 500 / M.zoom; this.mapDirty = true; if (M.lg >= 0 && I.device === 'pad') this.mapLegendFocus(-1); }
    // açıklamalarda gezinme: yön tuşu yukarı/aşağı, ✕ ile işaretle
    const dU = I.padTap(PS.UP), dD = I.padTap(PS.DOWN);
    if (dU || dD) { this.mapLegendFocus(M.lg < 0 ? (dU ? mapLegend().length - 1 : 0) : (M.lg + (dU ? -1 : 1) + mapLegend().length) % mapLegend().length); Audio_.ui('move'); }
    const a = I.aimVec();
    if (Math.abs(a.y) > 0.2) { M.zoom = clamp(M.zoom * (1 - a.y * dt * 2), 0.25, 8); this.mapDirty = true; }
    if (I.down('fire') && I.device === 'pad') { M.zoom = clamp(M.zoom * (1 + dt * 2), 0.25, 8); this.mapDirty = true; }
    if (I.down('aim') && I.device === 'pad') { M.zoom = clamp(M.zoom * (1 - dt * 2), 0.25, 8); this.mapDirty = true; }
    M.cx = clamp(M.cx, 0, WW); M.cy = clamp(M.cy, 0, WH);
    if (I.pressed('confirm') && I.device === 'pad' && M.lg >= 0) { this.mapLegendPick(M.lg); this.mapDirty = true; }
    else if (I.pressed('confirm') && I.device === 'pad') { const [wx, wy] = this.mapToWorld(innerWidth / 2, innerHeight / 2); this.mapSetWaypoint(wx, wy); this.mapDirty = true; }
    // işaret: kolda L1 ekranın ortasına (klavyede Shift+tık); kolda R1 seçili açıklama türünü gizler / gösterir
    const cur = () => this.mapToWorld(I.device === 'pad' ? innerWidth / 2 : I.mouse.x, I.device === 'pad' ? innerHeight / 2 : I.mouse.y);
    if (I.pressed('tabL') && I.device === 'pad') { const [wx, wy] = cur(); this.mapAddPin(wx, wy); return; }
    if (I.pressed('tabR') && I.device === 'pad' && M.lg >= 0) this.mapToggleCat(mapLegend()[M.lg][0]);
    if (I.pressed('alt')) { const pin = this.mapPinAt(...cur()); if (pin) this.mapDelPin(pin); else { G.setWaypoint(null); this.feed(Tr('Hedef kaldırıldı')); } this.mapDirty = true; }
    if (I.pressed('alt2') && I.device === 'pad') { M.cx = G.player.x / TS; M.cy = G.player.y / TS; this.mapDirty = true; }
    if (I.pressed('back') || I.pressed('map')) { this.pop(m); return; }
    $('#map-cursor').style.display = I.device === 'pad' ? 'block' : 'none';
    if ((this.mapMeT -= dt) <= 0) { this.mapMeT = 0.5; const h = this.mapMe(); if (this._mme !== h) { this._mme = h; $('#map-me').innerHTML = h; } }
    this.mapHover();
    this.drawMap();
  },
  mapHover() {
    const I = Input;
    const sx = I.device === 'pad' ? innerWidth / 2 : I.mouse.x, sy = I.device === 'pad' ? innerHeight / 2 : I.mouse.y;
    const [wx, wy] = this.mapToWorld(sx, sy);
    let best = null, bd = (26 / this.map.zoom * TS) ** 2;
    const pin = this.mapPinAt(wx, wy);
    if (pin) { best = { n: pin.n, desc: Input.device === 'pad' ? Tr`Senin işaretin · ${Input.glyph('alt')} sil` : Tr('Senin işaretin · tıkla: hedef, sağ tık: sil') }; bd = 0; }
    for (const p of G.world.pois) if (!p.gone && (G.discovered.has(p.id) || G.rumored.has(p.id))) { const d = dist2(p.x, p.y, wx, wy); if (d < bd) { bd = d; best = p; } }
    for (const t of G.world.towns) if (G.visited.has(t.id) || G.reveal[((t.cy / TS / 4) | 0) * FW + ((t.cx / TS / 4) | 0)]) { const d = dist2(t.cx, t.cy, wx, wy); if (d < bd * 4) { bd = d / 4; best = { n: t.n, desc: t.desc + (G.visited.has(t.id) ? '' : Tr(' (Henüz ziyaret edilmedi)')) }; } }
    let html = '';
    const lh = !best && G.legendMapInfo(wx, wy, 26 / this.map.zoom * TS);   // efsane işareti (js/legends.js)
    if (best) html = `<div class="mi-n">${best.n}</div><div class="mi-d">${best.desc || ''}${G.rumored.has(best.id) && !G.discovered.has(best.id) ? Tr(' <i>(söylenti)</i>') : ''}</div>`;
    else if (lh) html = lh;
    else html = `<div class="mi-n">${G.world.regionAt(wx, wy)}</div>`;
    if (this._mh !== html) { this._mh = html; $('#map-info').innerHTML = html; }
    const hint = Input.device === 'touch' ? Tr`Dokun: Hedef &nbsp; Basılı Tut: İşaret &nbsp; Sürükle: Kaydır &nbsp; İki Parmak: Yakınlaştır &nbsp; ${Input.glyph('back')} Kapat`
      : Tr`${Input.device === 'pad' ? Input.padGlyph(PS.UP) + Input.padGlyph(PS.DOWN) + Tr(' Açıklamalar &nbsp; ') + Input.glyph('confirm') + Tr(' Hedef Koy &nbsp; ') + Input.glyph('alt') + Tr(' Hedefi Kaldır &nbsp; ') + Input.glyph('tabL') + Tr(' İşaret &nbsp; ') + Input.glyph('tabR') + Tr(' Gizle/Göster &nbsp; ') + Input.padGlyph(PS.R2) + Input.padGlyph(PS.L2) + Tr(' Yakınlaştır &nbsp; ') + Input.glyph('alt2') + Tr(' Konumum') : Tr('Sol Tık: Hedef &nbsp; Shift+Tık: İşaret &nbsp; Açıklamaya Tık: En Yakın Yer &nbsp; Sağ Tık / X: Kaldır &nbsp; Tekerlek: Yakınlaştır &nbsp; Sürükle: Kaydır')} &nbsp; ${Input.glyph('back')} Kapat`;
    if (this._mhint !== hint) { this._mhint = hint; $('#map-hint').innerHTML = hint; }
  },
  /* Harita: durağan katman (kâğıt, arazi, yollar, sis, etiketler, simgeler, işaretler) ayrı tuvalde tutulur. Harita açıkken
     dünya durur: katman yalnız görünüm, hedef ya da yol tarifi değişince, yakın harita parçası pişince ve yüklenmeyi bekleyen
     simge varken yeniden çizilir. Her karede katman kopyalanır, üstüne yalnız nabız gibi atan halkalar çizilir. */
  drawMap() {
    const c = this.mctx, W = G.world, M = this.map, d = this.mapDPR, w = innerWidth, h = innerHeight, now = performance.now();
    const wp = G.waypoint, key = [M.cx, M.cy, M.zoom, w, h, d, G.fogVer || 0, wp ? wp.x + ',' + wp.y : '-'].join('|');
    const S = this.mapStatic || (this.mapStatic = document.createElement('canvas'));
    if (W.mapWork(8)) this.mapDirty = true;   // yakın harita parçası hazır
    if (W._mapQ && W.mapFill(10, M.cx, M.cy)) this.mapDirty = true;   // genel resmin bölgesi hazır
    if (this.mapDirty || S._k !== key || S._gps !== Nav.wp || S._qr !== Nav.q || (this._mapPend && now - (this._mapPendT || 0) > 200)) {
      this.mapDirty = false; S._k = key; S._gps = Nav.wp; S._qr = Nav.q; this._mapPend = false; this._mapPendT = now;
      if (S.width !== c.canvas.width || S.height !== c.canvas.height) { S.width = c.canvas.width; S.height = c.canvas.height; }
      this.drawMapStatic(S.getContext('2d'), w, h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(S, 0, 0);
    // görev işaretinin ve oyuncunun çevresinde nabız gibi atan halka
    const R = this._mapRings, pulse = Math.sin(now / 260) * 0.5 + 0.5;
    c.setTransform(d, 0, 0, d, 0, 0); c.lineWidth = 2;
    if (R && R.q) { c.strokeStyle = `rgba(190,140,20,${0.8 - pulse * 0.5})`; c.beginPath(); c.arc(R.q[0], R.q[1], 14 + pulse * 7, 0, TAU); c.stroke(); }
    if (R) { c.strokeStyle = `rgba(255,250,235,${0.85 - pulse * 0.6})`; c.beginPath(); c.arc(R.p[0], R.p[1], 15 + pulse * 9, 0, TAU); c.stroke(); }
  },
  drawMapStatic(c, w, h) {
    const W = G.world, M = this.map, d = this.mapDPR;
    const ok = (im) => !!im && (im.complete || !(this._mapPend = true));   // simge yüklenmediyse katman kısa süre sonra yeniden çizilir (bilinmeyen simge: çizilmez)
    c.setTransform(d, 0, 0, d, 0, 0);
    // masa: koyu deri, haritanın çevresinde yanık kenarlı kâğıt
    c.fillStyle = '#3a2a1c'; c.fillRect(0, 0, w, h);
    const ox = w / 2 - M.cx * M.zoom, oy = h / 2 - M.cy * M.zoom, mw = WW * M.zoom, mh = WH * M.zoom;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 30; c.fillStyle = '#d8c49c'; c.fillRect(ox - 14, oy - 14, mw + 28, mh + 28); c.restore();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    // görünen kısım; yakından bakınca (ekranda karo başına 1,6 pikselden çok) yakın harita parçaları da çizilir
    const vx0 = -ox / M.zoom, vy0 = -oy / M.zoom, vx1 = (w - ox) / M.zoom, vy1 = (h - oy) / M.zoom;
    const nT = (Math.floor(Math.min(WW - 1, vx1) / MAPT) - Math.floor(Math.max(0, vx0) / MAPT) + 1) * (Math.floor(Math.min(WH - 1, vy1) / MAPT) - Math.floor(Math.max(0, vy0) / MAPT) + 1);
    W.drawMapRect(c, vx0, vy0, vx1, vy1, 0, 0, M.zoom, M.zoom * d >= 1.6 && nT <= 30);
    const toS = (wx, wy) => [ox + wx / TS * M.zoom, oy + wy / TS * M.zoom];
    const revealed = (wx, wy) => G.reveal[((wy / TS / 4) | 0) * FW + ((wx / TS / 4) | 0)];
    // yollar: çift çizgi (mürekkep kenar, kâğıt içi); patikalar kesikli
    const x0 = -40, y0 = -40, x1 = w + 40, y1 = h + 40;
    const poly = (pts, step) => { c.beginPath(); let on = false; for (let k = 0; k < pts.length; k += step) { const [x, y] = toS(pts[k][0], pts[k][1]); if (x < x0 || y < y0 || x > x1 || y > y1) { if (on) c.lineTo(x, y); on = false; continue; } if (on) c.lineTo(x, y); else { c.moveTo(x, y); on = true; } } c.stroke(); };
    const st = M.zoom < 1 ? 4 : M.zoom < 2.5 ? 2 : 1;
    c.lineCap = 'round'; c.lineJoin = 'round';
    const rw = clamp(M.zoom * 1.5, 1.8, 7);
    for (const r of W.roads) {
      if (r.spur) { c.strokeStyle = 'rgba(92,62,36,0.8)'; c.lineWidth = rw * 0.45; c.setLineDash([rw * 1.2, rw]); poly(r.pts, st); c.setLineDash([]); continue; }
      c.strokeStyle = 'rgba(80,52,30,0.9)'; c.lineWidth = rw; poly(r.pts, st);
      c.strokeStyle = 'rgba(226,204,160,0.95)'; c.lineWidth = rw * 0.45; poly(r.pts, st);
    }
    // demiryolu: siyah hat ve traversler
    for (const l of W.lines) {
      c.strokeStyle = 'rgba(28,22,18,0.9)'; c.lineWidth = Math.max(1.2, M.zoom * 0.5); poly(l.pts, st);
      c.lineWidth = Math.max(4, M.zoom * 2); c.setLineDash([1.2, Math.max(4, M.zoom * 3)]); poly(l.pts, st); c.setLineDash([]);
    }
    // enlem-boylam ızgarası: iki milde bir (uzaktan bakınca dört)
    const gstep = (M.zoom * 62.8 < 46 ? 125.6 : 62.8) * M.zoom;
    c.strokeStyle = 'rgba(96,62,30,0.13)'; c.lineWidth = 1;
    c.beginPath();
    for (let x = ox + gstep; x < ox + mw; x += gstep) if (x > -2 && x < w + 2) { c.moveTo(Math.round(x) + 0.5, Math.max(oy, 0)); c.lineTo(Math.round(x) + 0.5, Math.min(oy + mh, h)); }
    for (let y = oy + gstep; y < oy + mh; y += gstep) if (y > -2 && y < h + 2) { c.moveTo(Math.max(ox, 0), Math.round(y) + 0.5); c.lineTo(Math.min(ox + mw, w), Math.round(y) + 0.5); }
    c.stroke();
    c.imageSmoothingEnabled = true;
    this.drawMapFog(c, ox, oy, mw, mh, w, h);
    // kenar gölgesi ve çift çerçeve
    c.strokeStyle = 'rgba(60,36,18,0.85)'; c.lineWidth = 2; c.strokeRect(ox - 6, oy - 6, mw + 12, mh + 12);
    c.strokeStyle = 'rgba(60,36,18,0.5)'; c.lineWidth = 1; c.strokeRect(ox - 10, oy - 10, mw + 20, mh + 20);
    // bölge isimleri: aralıklı italik, kâğıt rengi kenarla okunur
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `italic ${Math.round(16 + M.zoom * 4)}px "IM Fell English", serif`;
    for (const r of REGIONS) {
      const [x, y] = toS(r.x * WW * TS, r.y * WH * TS);
      const txt = r.n.toUpperCase().split('').join(' ');
      c.lineWidth = 3; c.strokeStyle = 'rgba(232,218,184,0.45)'; c.strokeText(txt, x, y);
      c.fillStyle = 'rgba(60,40,20,0.5)'; c.fillText(txt, x, y);
    }
    // rota: kişisel hedef (mor), yolları izler (js/nav.js)
    Nav.map(c, toS);
    // aranma
    if (G.law.level > 0) { const [x, y] = toS(G.law.lastX, G.law.lastY); c.fillStyle = 'rgba(180,20,20,0.2)'; c.beginPath(); c.arc(x, y, G.law.radius / TS * M.zoom, 0, TAU); c.fill(); }
    // açıklamada gizlenen türler (bina simgeleri, satılık arsalar, yerler)
    const hid = new Set(G.settings.mapHide || []), LEG = this.mapLegOf || (this.mapLegOf = Object.fromEntries(Object.entries(MAP_LEGEND_B).flatMap(([k, ts]) => ts.map(ty => [ty, k]))));
    // kasabalar
    for (const t of W.towns) {
      if (!revealed(t.cx, t.cy) && !G.visited.has(t.id)) continue;
      const [x, y] = toS(t.cx, t.cy);
      // kasaba adı küçük bir kâğıt etiket üzerinde
      const fs = Math.round(13 + M.zoom * 2.5), ly = y - 18 - M.zoom * 4;
      c.font = `${fs}px "IM Fell English SC", serif`;
      const tw = c.measureText(t.n).width + fs * 0.9;
      c.fillStyle = 'rgba(236,224,196,0.88)'; c.fillRect(x - tw / 2, ly - fs * 0.62, tw, fs * 1.24);
      c.strokeStyle = 'rgba(70,44,22,0.7)'; c.lineWidth = 1; c.strokeRect(x - tw / 2 + 2.5, ly - fs * 0.62 + 2.5, tw - 5, fs * 1.24 - 5);
      c.fillStyle = '#2a1a0e'; c.fillText(t.n, x, ly + 1);
      if (M.zoom > 1.8) {
        if (!hid.has('house')) for (const l of t.lots || []) { const [lx, ly2] = toS((l.x + l.w / 2) * TS, (l.y + l.h / 2) * TS); c.fillStyle = 'rgba(40,90,40,0.85)'; c.beginPath(); c.arc(lx, ly2, 10, 0, TAU); c.fill(); c.fillStyle = '#efe6d2'; c.font = 'bold 13px serif'; c.fillText('$', lx, ly2 + 1); c.font = `${fs}px "IM Fell English SC", serif`; }
        for (const b of t.buildings) { const ic = BICON[b.type]; if (!ic || b.shut || hid.has(LEG[b.type])) continue; const [bx, by] = toS(b.door.x, b.door.y); c.fillStyle = 'rgba(30,20,12,0.85)'; c.beginPath(); c.arc(bx, by, 12, 0, TAU); c.fill(); const im = Icons.img(ic, '#efe6d2', 32); if (ok(im)) c.drawImage(im, bx - 8.5, by - 8.5, 17, 17); }
      }
    }
    // yerler
    c.font = '13px serif';
    for (const p of W.pois) {
      if (p.gone) continue;   // toplanan haydut kampı
      const known = G.discovered.has(p.id), rum = G.rumored.has(p.id);
      let show = known || rum;
      if (hid.has(!known ? 'question' : p.kind === 'camp' ? 'tent' : p.kind === 'property' || p.kind === 'home' ? 'house' : 'eye')) continue;
      if (!show && G.hasPerk('explore20') && dist(p.x, p.y, G.player.x, G.player.y) < 2500) { const [x, y] = toS(p.x, p.y); const im = Icons.img('question', 'rgba(40,20,10,0.55)', 32); if (ok(im)) c.drawImage(im, x - 7, y - 7, 14, 14); continue; }
      if (!show) continue;
      const [x, y] = toS(p.x, p.y);
      c.fillStyle = p.kind === 'camp' ? 'rgba(150,20,20,0.85)' : 'rgba(40,24,12,0.85)';
      c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
      const im = Icons.img(rum && !known ? 'question' : (p.icon || PICON[p.kind === 'landmark' ? p.type : p.kind] || 'eye'), '#f0e4c8', 32);
      if (ok(im)) c.drawImage(im, x - 6.5, y - 6.5, 13, 13);
      if (M.zoom > 2.2 && known) { c.font = 'italic 12px "IM Fell English", serif'; c.fillStyle = '#2a1a0e'; c.fillText(p.n, x, y + 17); c.font = '13px serif'; }
      if ((p.kind === 'property' && G.props.includes(p.prop)) || p.kind === 'home') { c.strokeStyle = '#e8c860'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 11, 0, TAU); c.stroke(); }
    }
    // göçebe kamplar (keşfedilmiş, güncel yerleri)
    if (G.nomads) for (const nc of G.nomads) {
      if (nc.era < 0 || !G.discovered.has(G.nomadId(nc))) continue;
      const [x, y] = toS(nc.x, nc.y);
      c.fillStyle = 'rgba(120,80,20,0.9)'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
      const im = Icons.img('tent', '#f0e4c8', 32); if (ok(im)) c.drawImage(im, x - 6.5, y - 6.5, 13, 13);
      if (M.zoom > 2.2) { c.font = 'italic 12px "IM Fell English", serif'; c.fillStyle = '#2a1a0e'; c.fillText(nc.n, x, y + 17); c.font = '13px serif'; }
    }
    // demiryolu istasyonları
    // hazine
    if (G.treasure && G.player.has('treasure_map')) { const [x, y] = toS(G.treasure.x + G.treasure.ox || G.treasure.x, G.treasure.y); c.strokeStyle = 'rgba(140,20,10,0.6)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.arc(x, y, 180 / TS * M.zoom * 4, 0, TAU); c.stroke(); c.setLineDash([]); }
        const badge = (wx, wy, g, bg, col = '#fff', r = 10) => { const [x, y] = toS(wx, wy); c.fillStyle = bg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); const im = Icons.img(g, col, 32); if (ok(im)) c.drawImage(im, x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44); };
    // efsaneler: söylenti çemberi, bilinen in ve sular (js/legends.js)
    if (!hid.has('paw')) G.legendMap(c, toS, M.zoom, badge);
    if (G.activeBounty && !G.activeBounty.done && G.activeBounty.status !== 'carried') badge(G.activeBounty.bx || G.activeBounty.x, G.activeBounty.by || G.activeBounty.y, 'skull', 'rgba(150,20,20,0.9)');
    if (G.camp) badge(G.camp.x, G.camp.y, 'tent', 'rgba(30,20,12,0.85)', '#efe6d2');
    for (const e of G.ents) if (e.spotT > G.t && !e.dead && !e.remove && !e.hide) { const K = G.spotKind(e); badge(e.x, e.y, K.ic, K.bad ? 'rgba(150,24,18,0.9)' : 'rgba(40,30,20,0.85)', '#f0e4c8', 6); }   // gözcülük
    // işletmelerin (altın) ve yük araban
    for (const z of G.biz) { if (z.site) { const l = W.lots.find(x => x.id === z.lot); if (l) badge((l.x + l.w / 2) * TS, (l.y + l.h / 2) * TS, 'pick', 'rgba(170,130,30,0.95)', '#fff', 9); continue; } const b = G.bizBuilding(z); if (b) badge(b.door.x, b.door.y, BICON[b.type] || 'store', 'rgba(170,130,30,0.95)', '#fff', 9); }
    if (G.myWagon && G.player.riding !== G.myWagon) badge(G.myWagon.x, G.myWagon.y, 'bag', 'rgba(60,36,20,0.9)', '#f0d8a8', 9);
    if (G.myCar && G.player.riding !== G.myCar) badge(G.myCar.x, G.myCar.y, 'car', 'rgba(60,36,20,0.9)', '#f0d8a8', 9);
    if (G.firm) for (const c of G.conActive()) { const b = G.conBuilding(c); if (b) badge(b.door.x, b.door.y - 14, 'crate', 'rgba(120,60,20,0.95)', '#f6e2a0', 9); }   // sözleşmenin teslim yeri
    for (const h of G.haulers) badge(h.x, h.y, 'wagon', h.state === 'raid' ? 'rgba(160,20,14,0.95)' : 'rgba(40,70,90,0.9)', '#f0e4c8', 9);
    // bilinen petrol sahaları (senin: altın, rakibin: koyu kırmızı) ve rafinerin
    const OL = G.tycoon && G.year >= OIL.year && !hid.has('derrick') ? G.tycoon.oil : null;
    if (OL) {
      OL.f.forEach((f, i) => { if (!f.known) return; const p = G.oilPos(i); badge(p.x, p.y, 'derrick', f.own === 'p' ? 'rgba(170,130,30,0.95)' : f.own !== null ? 'rgba(110,40,28,0.92)' : 'rgba(30,20,12,0.85)', '#fff', 10); });
      if (OL.ref) badge(OL.ref.x * TS + 8, OL.ref.y * TS + 8, 'refinery', 'rgba(170,130,30,0.95)', '#fff', 10);
    }
    for (const R of G.raids) badge(R.x, R.y, 'skull', 'rgba(160,20,14,0.95)', '#fff', 11);
    if (G.horse && !G.horse.dead) badge(G.horse.x, G.horse.y, 'horse', 'rgba(60,36,20,0.9)', '#f0d8a8');
    // oyuncunun işaretleri: iğne ve adı
    for (const pn of G.pins || []) {
      badge(pn.x, pn.y, 'pin', 'rgba(26,74,92,0.95)', '#f0e4c8', 10);
      const [x, y] = toS(pn.x, pn.y);
      c.font = 'italic 13px "IM Fell English", serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(236,224,196,0.85)'; c.strokeText(pn.n, x, y + 21); c.fillStyle = '#1a2a30'; c.fillText(pn.n, x, y + 21);
    }
    if (G.waypoint) badge(G.waypoint.x, G.waypoint.y, 'waypoint', 'rgba(140,40,140,0.95)');
    // oyuncu: koyu rozet, pirinç kenar ve yön oku (nabız gibi atan halkalar her karede drawMap'te)
    const P = G.player;
    const [px, py] = toS(P.x, P.y);
    this._mapRings = { q: null, p: [px, py] };
    c.fillStyle = 'rgba(20,13,8,0.92)'; c.beginPath(); c.arc(px, py, 12, 0, TAU); c.fill();
    c.strokeStyle = '#e6c47a'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(px, py); c.rotate(P.riding ? P.riding.ang : P.ang);
    c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(8, 0); c.lineTo(-5.5, -5.5); c.lineTo(-2.5, 0); c.lineTo(-5.5, 5.5); c.closePath(); c.fill();
    c.restore();
    // çerçeve gölgesi
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,5,0.55)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const kr = Touch.avail ? this.safe() : { r: 0, b: 0 };
    this.drawCompass(c, w - 104 - kr.r, h - 168 - kr.b, 58);
    // ölçek çubuğu: 1 mil ≈ 31 karo (yürüme istatistiğiyle aynı ölçek)
    const mile = 1609 / 3.2 / TS * M.zoom, miles = mile < 40 ? 5 : mile < 90 ? 2 : 1, bw = mile * miles;
    const sx = w - 44 - bw - kr.r, sy = h - 56 - kr.b;
    c.fillStyle = 'rgba(236,224,196,0.85)'; c.fillRect(sx - 10, sy - 24, bw + 20, 36);
    c.strokeStyle = '#2a1a0e'; c.lineWidth = 1; c.strokeRect(sx - 10, sy - 24, bw + 20, 36);
    for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#efe2c0' : '#2a1a0e'; c.fillRect(sx + bw / 4 * k, sy, bw / 4, 5); }
    c.strokeRect(sx, sy, bw, 5);
    c.fillStyle = '#2a1a0e'; c.font = 'italic 13px "IM Fell English", serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText(Tr`${miles} mil`, sx + bw / 2, sy - 7);
  },
  /* Keşfedilmemiş alan: boş eski kâğıt; açılan yerlerin kıyısı suluboya gibi düzensizdir, boya kenarda koyulaşır.
     Örtü ve kıyısı hücre hücre G.paintFog'da hazırlanır (js/systems.js), burada büyütülür.
     Katman yalnızca görünüm değişince yeniden kurulur (sürükleme ve yakınlaştırma). */
  drawMapFog(c, ox, oy, mw, mh, w, h) {
    const d = this.mapDPR || 1, key = [ox, oy, mw, w, h, d].map(v => Math.round(v * 10)).join('|') + '|' + (G.fogVer || 0);
    const mk = (n) => this[n] || (this[n] = document.createElement('canvas'));
    const L = mk('fogLayer');
    if (L._k !== key) {
      L._k = key;
      if (L.width !== Math.round(w * d) || L.height !== Math.round(h * d)) { L.width = Math.round(w * d); L.height = Math.round(h * d); }
      const f = L.getContext('2d');
      f.setTransform(d, 0, 0, d, 0, 0); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, w, h);
      f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high';
      f.drawImage(G.fogCanvas, ox, oy, mw, mh);
      f.globalCompositeOperation = 'source-in';
      const pat = f.createPattern(this.fogTex(), 'repeat');
      if (pat.setTransform) pat.setTransform(new DOMMatrix([1, 0, 0, 1, ox % 384, oy % 384]));   // kâğıt haritayla birlikte kayar
      f.fillStyle = pat; f.fillRect(0, 0, w, h);
      f.globalCompositeOperation = 'source-over';
      f.drawImage(G.fogEdge, ox, oy, mw, mh);
    }
    c.drawImage(L, 0, 0, w, h);
  },
  fogTex() {
    if (this._fogTex) return this._fogTex;
    // boş parşömen: iri lekeler, ince lifler ve benekler; kenarları birbirine oturur (her çizim dört yana da taşar)
    const n = 384, T = document.createElement('canvas'); T.width = T.height = n;
    const t = T.getContext('2d'), R = new RNG(19), wrap = (x, y, r, f) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -r && x + dx < n + r && y + dy > -r && y + dy < n + r) f(x + dx, y + dy); };
    t.fillStyle = '#c9b088'; t.fillRect(0, 0, n, n);
    for (let k = 0; k < 46; k++) {
      const r = R.range(26, 92), dark = R.range(0, 1) > 0.5, a = R.range(0.05, 0.13);
      wrap(R.range(0, n), R.range(0, n), r, (x, y) => { const g = t.createRadialGradient(x, y, 0, x, y, r), c = dark ? '112,76,38' : '250,234,200'; g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); t.fillStyle = g; t.fillRect(x - r, y - r, 2 * r, 2 * r); });
    }
    t.lineWidth = 1;
    for (let k = 0; k < 190; k++) { const a = R.range(0, TAU), l = R.range(5, 20), v = R.range(0.03, 0.1), up = R.range(0, 1) > 0.45; wrap(R.range(0, n), R.range(0, n), 22, (x, y) => { t.strokeStyle = up ? `rgba(255,244,216,${v})` : `rgba(84,54,26,${v})`; t.beginPath(); t.moveTo(x, y); t.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); t.stroke(); }); }
    for (let k = 0; k < 5200; k++) { const v = R.range(-1, 1); t.fillStyle = v > 0 ? `rgba(255,240,210,${(v * 0.12).toFixed(3)})` : `rgba(80,52,24,${(-v * 0.12).toFixed(3)})`; t.fillRect(R.range(0, n), R.range(0, n), R.range(1, 2.2), R.range(1, 2.2)); }
    return (this._fogTex = T);
  },
  weatherName() {
    const env = G.envCache || {}, wt = G.weather.type;
    return (env.dust || 0) > 0.3 ? Tr('Kum fırtınası') : (env.snow || 0) > 0.3 ? Tr('Karlı') : ({ clear: Tr('Açık hava'), cloudy: Tr('Bulutlu'), rain: Tr('Yağmurlu'), storm: Tr('Fırtınalı'), fog: Tr('Sisli') })[wt] || '';
  },
  weatherGlyph() {
    const env = G.envCache || {}, wt = G.weather.type;
    return (env.snow || 0) > 0.3 ? 'snow' : wt === 'rain' || wt === 'storm' ? 'rain' : wt === 'cloudy' || wt === 'fog' ? 'cloud' : G.daylight < 0.35 ? 'moon' : 'sun';
  },
  /* Harita: sol alttaki konum kartı */
  mapMe() {
    const P = G.player, W = G.world, t = W.townAt(P.x, P.y, 20), reg = W.regionAt(P.x, P.y);
    let q = '';
    if (G.waypoint) q = `<div class="mme-q"><i></i>${G.waypoint.n ? Tr`Hedef: ${escapeHtml(G.waypoint.n)}` : Tr('Hedef işareti')}<span>${fmtDist(dist(P.x, P.y, G.waypoint.x, G.waypoint.y))}</span></div>` + this.mapEta(G.waypoint.x, G.waypoint.y);
    return `<div class="mme-k">${Tr('Konumun')}</div><div class="mme-p">${t ? t.n : reg}</div>${t ? `<div class="mme-r">${reg}</div>` : ''}<div class="mme-t">${Icons.glyph(this.weatherGlyph(), '#efe6d2')}${this.weatherName()} • ${Math.round(G.feltTemp)}° • ${G.timeStr()} • ${G.dateStr()}</div>${q}`;
  },
  /* Genel haritanın bölgeleri oyun sürerken. Oyuncunun çevresi (radar gösterir): boş karelerde, işlemci hep doluysa on karede bir. Uzak
     bölgeler yalnız harita açılınca görünür: oyuncu dururken ve işlemci boşken dolar, giderken kareden pay almaz */
  mapTrickle(W) {
    const busy = G.jsMs >= 9 || (Touch.on && (G.mobileBusy || (typeof D3 !== 'undefined' && D3.streamStore && D3.streamStore().stats.pend)));
    const P = G.player, cx = P.x / TS, cy = P.y / TS, far = W.mapNext(cx, cy) > 330;
    if (Math.abs(P.x - (this._mapX || 0)) + Math.abs(P.y - (this._mapY || 0)) > 24) { this._mapX = P.x; this._mapY = P.y; this._mapMv = performance.now(); }
    if (far && Touch.on && (busy || performance.now() - (this._mapMv || 0) < 1500)) return;
    if (busy && (this._mapSkip = (this._mapSkip || 0) + 1) < 10) return;
    this._mapSkip = 0; W.mapFill(Touch.on ? 0.8 : 2.5, cx, cy, far);
  },
  /* Çentik ve alt çubuk payı, piksel (tuvaldeki süsler ve düğme yerleri için; CSS'teki --sl, --sr, --st, --sb). iPhone payı açılıştan
     biraz sonra bildirebilir, telefon baş aşağı dönünce yan değiştirir: iki saniyede bir yeniden okunur, değiştiyse düğmeler yerleşir */
  safe() {
    const k = innerWidth + 'x' + innerHeight, now = performance.now();
    if (this._safeK === k && now - this._safeT < 2000) return this._safe;
    let d = this._safeEl;
    if (!d) { d = this._safeEl = el_('div'); d.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden;pointer-events:none;padding:var(--st) var(--sr) var(--sb) var(--sl)'; document.body.appendChild(d); }
    const s = getComputedStyle(d), n = (v) => parseFloat(v) || 0, old = this._safe, v = { t: n(s.paddingTop), r: n(s.paddingRight), b: n(s.paddingBottom), l: n(s.paddingLeft) };
    this._safeK = k; this._safeT = now; this._safe = v;
    if (old && (old.t !== v.t || old.r !== v.r || old.b !== v.b || old.l !== v.l)) Touch.layout();
    return v;
  },
  /* Süslü pusula gülü (harita köşesi) */
  drawCompass(c, x, y, r) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(236,224,196,0.8)'; c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(60,36,18,0.8)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.55, 0, TAU); c.stroke();
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r * (k % 2 ? 0.5 : 0.46), Math.sin(a) * r * (k % 2 ? 0.5 : 0.46)); c.stroke(); }
    const star = (len, wid, rot, dark, light) => {
      for (let k = 0; k < 4; k++) {
        const a = rot + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(a + Math.PI / 2), sp = Math.sin(a + Math.PI / 2);
        c.fillStyle = dark; c.beginPath(); c.moveTo(0, 0); c.lineTo(ca * len, sa * len); c.lineTo(cp * wid, sp * wid); c.closePath(); c.fill();
        c.fillStyle = light; c.beginPath(); c.moveTo(0, 0); c.lineTo(ca * len, sa * len); c.lineTo(-cp * wid, -sp * wid); c.closePath(); c.fill();
      }
    };
    star(r * 0.62, r * 0.09, Math.PI / 4, '#5a3c20', '#c8aa78');
    star(r, r * 0.13, -Math.PI / 2, '#2a1a0e', '#e8d8b0');
    c.fillStyle = '#8a1a10'; c.beginPath(); c.arc(0, 0, r * 0.05, 0, TAU); c.fill();
    c.fillStyle = '#2a1a0e'; c.font = `bold ${Math.round(r * 0.32)}px "IM Fell English SC", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(Tr('@pusula|K'), 0, -r * 1.2);
    c.restore();
  },

  /* ================= SİLAH / EŞYA / ALET ÇARKI ================= */
  wheelSlots(page) { return page === 0 ? WHEEL_SLOTS : page === 1 ? ITEM_SLOTS : TOOL_SLOTS; },
  /* Bir yuvadaki seçilebilir girdiler */
  wheelEntries(page, i) {
    const P = G.player, sl = this.wheelSlots(page)[i];
    if (!sl) return [];
    if (page === 2) return sl.filter(id => P.has(id)).map(id => ({id, kind:'tool'}));
    if (page === 0) return sl.w.filter(id => (id === 'dynamite' ? P.has('dynamite') : P.weapons.has(id))).map(id => ({ id, kind: 'w' }));
    const out = [];
    for (const v of sl.v || []) {
      if (v === '@canteen' && P.has('canteen')) out.push({ id: v, kind: 'v' });
      if (v === '@lantern' && P.has('lantern')) out.push({ id: v, kind: 'v' });
      if (v === '@harmonica' && P.has('harmonica')) out.push({ id: v, kind: 'v' });
    }
    for (const id in P.inv) { const it = ITEMS[id]; if (it && P.inv[id] > 0 && sl.f(id, it)) out.push({ id, kind: 'i' }); }
    return out;
  },
  wheelPickOf(page, i, E = this.wheelEntries(page, i)) {
    const P = G.player;
    if (!E.length) return null;
    P.wheelPick = P.wheelPick || {};
    const key = page + ':' + i;
    let e = E.find(x => x.id === P.wheelPick[key]);
    if (!e && page === 0) e = E.find(x => x.id === P.weapon);
    return e || E[0];
  },
  wheelEntryInfo(e) {
    const P = G.player;
    if (e.kind === 'tool') {
      const id = e.id, item = ITEMS[id];
      const am = id === 'fishing_rod' ? (P.has('bait') ? Tr`Yem ×${P.count('bait')}` : Tr('Yemsiz')) :
        id === 'canteen' ? `${P.canteen}/${CANTEEN_MAX}` : id === 'lantern' ? (P.lantern ? Tr('Açık') : Tr('Kapalı')) :
        item.max > 1 ? '×' + P.count(id) : '';
      return { n:item.n, ic:Icons.item(id), am, d:this.toolHint(id) };
    }
    if (e.kind === 'w') {
      const W = WEAPONS[e.id];
      return { n: W.n, ic: Icons.weapon(e.id, 'ic wpn'), am: W.clip ? `${P.clip[e.id] || 0}<span>|</span>${P.ammo[W.ammo]}` : W.throw ? `x${P.count('dynamite')}` : '' };
    }
    if (e.id === '@canteen') return { n: Tr('Matara'), ic: Icons.item('canteen'), am: `${P.canteen}/${CANTEEN_MAX}`, d: P.canteen > 0 ? Tr('Bir yudum su iç. (Susuzluk +32)') : Tr('Matara boş. Bir kuyu ya da nehirde doldur.') };
    if (e.id === '@lantern') return { n: P.lantern ? Tr('Feneri Söndür') : Tr('Feneri Yak'), ic: Icons.item('lantern'), am: P.lantern ? Tr('Açık') : Tr('Kapalı'), d: Tr('Karanlıkta yolunu aydınlatır.') };
    if (e.id === '@harmonica') return { n: Tr('Mızıka Çal'), ic: Icons.item('harmonica'), am: '', d: Tr('Kısa bir ezgi çal. Ruhunu dinlendirir.') };
    const it = ITEMS[e.id];
    const worn = (P.coat === e.id) || (it.hat && P.look.hat === it.hat) || (it.mask && P.masked && P.mask === e.id);
    const EN = { hunger: Tr('Açlık'), thirst: Tr('Susuzluk'), health: Tr('Sağlık'), stamina: Tr('Dayanıklılık'), energy: Tr('Uyku'), deadeye: Tr('Odak'), warmth: Tr('Sıcaklık'), drunk: Tr('Sarhoşluk') };
    const fx = it.e ? Object.keys(it.e).filter(k => EN[k]).map(k => `${EN[k]} ${it.e[k] > 0 ? '+' : ''}${it.e[k]}`).join(' • ') : '';
    return { n: it.n, ic: Icons.item(e.id), am: it.c === 'clothing' ? (worn ? Tr('Giyili') : '') : `x${P.count(e.id)}`, d: fx || it.d || '', worn, raw: !!it.raw };
  },
  openWheel() {
    const w = $('#wheel');
    w.classList.remove('hidden'); document.body.classList.add('wheel-open');
    const P = G.player;
    if (this.workTarget?.toolJob) this.workTarget = null;
    this.wheelPage = 0;
    this.wheelSelP = this.wheelSelP || [0, 0, 0];
    this.wheelSelP[0] = Math.max(0, WHEEL_SLOTS.findIndex(sl => sl.w.includes(P.weapon)));
    this.wheelOpenT = 0; this.wheelHover = false;
    G.player.pendingShot = null;
    this.coachLearn('wheel');
    Audio_.play('gun_handle', { vol: 0.6 });
    this.renderWheel();
  },
  // Her sayfanın sabit çizimini bir kez kur. Sayfa değişince yalnızca görünürlük değişir.
  buildWheel(page) {
    const N = this.wheelSlots(page).length;
    const rin = 96, rout = 232, gap = 0.035;
    const pt = (r, a) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    let wedges = '', slots = '';
    for (let i = 0; i < N; i++) {
      const ac = (i / N) * TAU - Math.PI / 2, a0 = ac - Math.PI / N + gap, a1 = ac + Math.PI / N - gap;
      wedges += `<path class="wh-w" data-i="${i}" d="M${pt(rin, a0)} L${pt(rout, a0)} A${rout} ${rout} 0 0 1 ${pt(rout, a1)} L${pt(rin, a1)} A${rin} ${rin} 0 0 0 ${pt(rin, a0)}Z"/>`;
      const cx = Math.cos(ac) * 166, cy = Math.sin(ac) * 166;
      slots += `<div class="wh-slot${page ? ' items' : ''}" data-i="${i}" style="left:calc(50% + ${cx.toFixed(1)}px);top:calc(50% + ${cy.toFixed(1)}px)"></div>`;
    }
    const root = document.createElement('div');
    root.className = page === 2 ? 'wh-page wh-tools' : 'wh-page';
    root.innerHTML = `<svg class="wh-svg" viewBox="-260 -260 520 520">
        <defs><radialGradient id="whSel${page}" cx="0" cy="0" r="240" gradientUnits="userSpaceOnUse"><stop offset="0.35" stop-color="#5a0a06"/><stop offset="1" stop-color="#b3180f"/></radialGradient>
        <radialGradient id="whBg${page}" cx="0" cy="0" r="240" gradientUnits="userSpaceOnUse"><stop offset="0.35" stop-color="rgba(8,6,4,0.9)"/><stop offset="1" stop-color="rgba(24,18,12,0.86)"/></radialGradient></defs>
        <circle r="244" fill="none" stroke="rgba(201,164,92,0.22)" stroke-width="1.5"/>
        <circle r="250" fill="none" stroke="rgba(201,164,92,0.1)" stroke-width="6"/>
        ${wedges}
        <circle r="90" fill="rgba(10,8,6,0.94)" stroke="rgba(201,164,92,0.45)" stroke-width="1.5"/>
        <circle r="84" fill="none" stroke="rgba(201,164,92,0.15)" stroke-width="1"/>
        <path class="wh-ptr" d="M0 -100 L-9 -112 L9 -112Z" fill="#e6c27a"/>
      </svg>${slots}<div class="wh-center"></div>
      <div class="wh-tabs"><span data-page="2"></span><i></i><span data-page="0"></span><i></i><span data-page="1"></span></div>`;
    root.style.setProperty('--wh-bg', `url(#whBg${page})`);
    root.style.setProperty('--wh-sel', `url(#whSel${page})`);
    return { root, slots: root.querySelectorAll('.wh-slot'), wedges: root.querySelectorAll('.wh-w'),
      tabs: root.querySelectorAll('.wh-tabs span'), pointer: root.querySelector('.wh-ptr'), center: root.querySelector('.wh-center'), sel: -1 };
  },
  refreshWheelSlot(i) {
    const page = this.wheelPage, view = this._wheelViews[page], slot = view.slots[i];
    const sl = this.wheelSlots(page)[i], entries = this.wheelEntries(page, i), e = this.wheelPickOf(page, i, entries);
    const info = e && this.wheelEntryInfo(e);
    const icon = info ? info.ic : page === 2 ? Icons.item(sl[0]) : Icons.glyph(page ? sl.g : 'fist', 'rgba(239,230,210,0.18)');
    const label = page === 2 ? (info?.n || ITEMS[sl[0]].n) : sl.n;
    const more = entries.length > 1 ? `<div class="wh-more"><b>◀</b>${entries.indexOf(e) + 1}/${entries.length}<b>▶</b></div>` : '';
    const html = `<div class="wh-ic">${icon}</div><div class="wh-lab">${label}</div>${info?.am ? `<div class="wh-am">${info.am}</div>` : ''}${more}`;
    if (page === 2) slot.classList.toggle('in-reach', !!e && view.near.has(e.id));
    if (html === slot._wheelHtml) return;
    slot._wheelHtml = html;
    view.wedges[i].classList.toggle('empty', !e);
    slot.classList.toggle('empty', !e);
    slot.innerHTML = html;
  },
  renderWheel() {
    const page = this.wheelPage, ring = $('#wheel-ring');
    const views = this._wheelViews || (this._wheelViews = []);
    const view = views[page] || (views[page] = this.buildWheel(page));
    const sc = Math.min(1.25, Math.min(innerWidth, innerHeight) * 0.86 / 540);
    if (!view.root.parentNode) ring.append(view.root);
    if (this._wheelActive !== view) {
      if (this._wheelActive) this._wheelActive.root.setAttribute('aria-hidden', 'true');
      view.root.removeAttribute('aria-hidden');
      this._wheelActive = view;
    }
    if (page === 2) {
      // Sadece sekme açıldığında tara. Önbellekte dünyayı veya eylem işlevlerini tutma.
      view.near = new Map();
      if (this.toolHandsFree()) for (const [id, {action}] of G.toolTargets()) {
        if (!action.check || action.check()) view.near.set(id, action.n);
      }
    }
    for (let i = 0; i < view.slots.length; i++) this.refreshWheelSlot(i);
    const labels = [Tr('Silahlar'), Tr('Eşyalar'), Tr('Aletler')];
    for (const tab of view.tabs) {
      const i = +tab.dataset.page;
      if (tab.textContent !== labels[i]) tab.textContent = labels[i];
      tab.classList.toggle('on', page === i);
    }
    ring.style.transform = `scale(${sc.toFixed(3)})`;
    this.wheelScale = sc;
    const hint = I_WHEEL_HINT(page);
    if (this._wheelHint !== hint) { $('#wheel-hint').innerHTML = hint; this._wheelHint = hint; }
    this.drawWheelSel(true);
  },
  updateWheel(force) {
    const I = Input, P = G.player;
    const page = this.wheelPage, S = this.wheelSlots(page), N = S.length;
    this.wheelOpenT += 1;
    // sayfa değiştir: R1 (kol) / Q-E ya da sağ tık (klavye)
    const tabKey = G.wheelHold || this.wheelOpenT > 2;
    const next = I.padTap(PS.R1) || I.justMouse[2] || (tabKey && I.keyTap('KeyE'));
    const step = tabKey && I.keyTap('KeyQ') ? -1 : next ? 1 : 0;
    if (step) {
      this.wheelHover = false; this.wheelPage = (page + step + 3) % 3;
      Audio_.ui('move'); this.renderWheel(); return;
    }
    let sel = this.wheelSelP[page];
    let ang = null;
    if (I.device === 'pad') {
      const a = I.aimVec();                  // yalnızca sağ analog
      if (a.m > 0.55) ang = Math.atan2(a.y, a.x);
    } else {
      const dx = I.mouse.x - innerWidth / 2, dy = I.mouse.y - innerHeight / 2;
      this.wheelHover = Math.hypot(dx, dy) > (G.wheelHold ? 90 * this.wheelScale : 60);
      if (this.wheelHover) ang = Math.atan2(dy, dx);
    }
    if (ang !== null) { let i = Math.round(((ang + Math.PI / 2) / TAU) * N); sel = ((i % N) + N) % N; }
    this.wheelSelP[page] = sel;
    // aynı kategorideki girdiler arasında geç: D-Pad ←/→ (kol), tekerlek ya da ←/→ (klavye)
    let cyc = 0;
    if (I.padTap(PS.LEFT)) cyc = -1; else if (I.padTap(PS.RIGHT)) cyc = 1;
    if (typeof Touch !== 'undefined' && Touch.wheelCyc) { cyc = Touch.wheelCyc; Touch.wheelCyc = 0; }   // öbür yana kısa dokunuldu
    if (I.device === 'kb') { if (I.mouse.wheel) cyc = I.mouse.wheel > 0 ? 1 : -1; else if (I.keyTap('ArrowLeft')) cyc = -1; else if (I.keyTap('ArrowRight')) cyc = 1; }
    let changed = false;
    if (cyc) {
      const E = this.wheelEntries(page, sel), cur = this.wheelPickOf(page, sel, E);
      if (E.length > 1) {
        const k = (E.findIndex(x => x.id === cur.id) + cyc + E.length) % E.length;
        P.wheelPick[page + ':' + sel] = E[k].id;
        Audio_.ui('move'); changed = true;
      }
    }
    // eşya kullan: ✕ (kol) / sol tık, Enter, Boşluk (klavye)
    if (!G.wheelHold && page !== 0 && (I.padTap(PS.X) || I.justMouse[0] || I.keyTap('Enter', 'Space'))) {
      const e = this.wheelPickOf(page, sel);
      if (e) {
        if (page === 2) G.cancelWheel();
        this.wheelUse(e);
        if (G.wheelOpen) this.renderWheel();
        return;
      }
      Audio_.ui('error');
    }
    if (changed) this.refreshWheelSlot(sel);
    this.drawWheelSel(force || changed);
  },
  drawWheelSel(force) {
    const P = G.player, page = this.wheelPage, S = this.wheelSlots(page), N = S.length, sel = this.wheelSelP[page];
    const view = this._wheelViews[page], prev = view.sel;
    if (sel === prev && !force) return;
    if (prev !== sel) {
      if (prev !== -1) {
        if (!force) Audio_.ui('move');
        view.wedges[prev].classList.remove('sel');
        view.slots[prev].classList.remove('sel');
        view.slots[prev]._panel.setAttribute('aria-hidden', 'true');
      }
      view.sel = sel;
      view.wedges[sel].classList.add('sel');
      view.slots[sel].classList.add('sel');
      view.pointer.setAttribute('transform', `rotate(${(sel / N) * 360})`);
    }
    const sl = S[sel], E = this.wheelEntries(page, sel), e = this.wheelPickOf(page, sel, E);
    const c = view.center;
    const setCenter = html => {
      const slot = view.slots[sel];
      if (!slot._panel) {
        slot._panel = document.createElement('div');
        c.append(slot._panel);
      }
      if (slot._details !== html) {
        slot._details = html;
        slot._panel.innerHTML = html;
      }
      slot._panel.removeAttribute('aria-hidden');
    };
    const nav = E.length > 1 ? `<div class="whc-nav">${Input.device === 'pad' ? Input.padGlyph(PS.LEFT) : '◀'} ${E.findIndex(x => x.id === e.id) + 1} / ${E.length} ${Input.device === 'pad' ? Input.padGlyph(PS.RIGHT) : '▶'}</div>` : '';
    if (page === 2) {
      const info = this.wheelEntryInfo(e || {id:sl[0], kind:'tool'});
      const near = e && view.near.get(e.id);
      let status = '';
      if (!e) status = Tr('Çantanda yok');
      else if (e.id === 'lantern') status = P.lantern ? Tr('Feneri Söndür') : Tr('Feneri Yak');
      else if (e.id === 'bedroll') status = Tr('Kamp Kur');
      setCenter(`<div class="whc-big">${info.ic}</div><div class="whc-n">${info.n}</div>${near ? `<div class="whc-ready">◆ ${near}</div>` : `<div class="whc-d">${info.d}</div>`}${nav}${status ? `<div class="whc-at">${status}</div>` : ''}`);
      return;
    }
    if (!e) { setCenter(`<div class="whc-cat">${sl ? sl.n : ''}</div><div class="whc-n dim">${Tr`Boş`}</div><div class="whc-hint">${page ? Tr('Bu türde eşyan yok') : Tr('Bu yuvada silahın yok')}</div>`); return; }
    if (page === 1) {
      const inf = this.wheelEntryInfo(e);
      setCenter(`<div class="whc-cat">${sl.n}</div><div class="whc-big">${inf.ic}</div><div class="whc-n">${inf.n}</div>${inf.am ? `<div class="whc-at">${inf.am}</div>` : ''}<div class="whc-d">${inf.d || ''}</div>${nav}<div class="whc-use">${Input.device === 'pad' ? Input.padGlyph(PS.X) : Input.kbGlyph('Mouse0')} ${ITEMS[e.id] && ITEMS[e.id].c === 'clothing' ? (inf.worn ? Tr('Çıkar') : Tr('Giy')) : Tr('Kullan')}</div>`);
      return;
    }
    const W = WEAPONS[e.id];
    const bar = (lbl, v) => `<div class="whc-st"><span>${lbl}</span><i><b style="width:${Math.round(clamp(v, 0.04, 1) * 100)}%"></b></i></div>`;
    const dmg = (W.dmg * (W.pellets || 1)) / 160, rng = (W.range || 14) / 560, rate = W.rate ? clamp(0.35 / W.rate, 0, 1) : 0;
    let ammo = '';
    if (W.clip) ammo = `<div class="whc-am">${P.clip[e.id] || 0}<small> / ${P.ammo[W.ammo]}</small></div><div class="whc-at">${AMMO[W.ammo].n}</div>`;
    else if (W.throw) ammo = `<div class="whc-am">x${P.count('dynamite')}</div>`;
    setCenter(`<div class="whc-cat">${sl.n}</div><div class="whc-n">${W.n}</div>${ammo}
      <div class="whc-stats">${W.lasso ? '' : bar(Tr('Hasar'), dmg)}${W.melee ? '' : bar(Tr('Menzil'), rng)}${bar(Tr('Hız'), rate)}</div>${W.lasso ? `<div class="whc-d">${Tr('Yakala, bağla, taşı. Aranan suçluları canlı teslim et.')}</div>` : ''}${nav}`);
  },
  toolHint(id) {
    switch (id) {
      case 'axe': return Tr('Kasaba dışında bir ağaca yaklaş.');
      case 'pickaxe': return Tr('Bir cevher kayasına yaklaş.');
      case 'gold_pan': return Tr('Kıyıda suya yaklaş. Her denemede altın çıkmaz.');
      case 'fishing_rod': return Tr('Kıyıdan veya kayıktan olta at.');
      case 'shovel': return Tr('Hazine haritasındaki taze toprağa git.');
      case 'horse_brush': return Tr('Atının yanına git.');
      case 'lockpick': return Tr('Kilitli bir kapıya veya kasaya yaklaş.');
      case 'stakes': return Tr('Boş arazide inşaata başla.');
      case 'binoculars': return Tr('Uzağı incelemek için kullan.');
      case 'bait': return Tr('Yem, balık tutarken otomatik kullanılır.');
      default: return ITEMS[id].d;
    }
  },
  toolHandsFree() {
    const P = G.player;
    return !P.riding && !P.passenger && !P.carry && !P.rope && !P.mountAnim && !P.aiming && !P.deadeye && !P.dead && P.hp > 0;
  },
  useTool(id, drop) {
    const P = G.player;
    if (!P.has(id)) return;
    if (id === 'bait') { this.feed(this.toolHint(id)); return; }
    if (id === 'canteen') { G.drinkCanteen(); return; }
    if (id === 'lantern') {
      if (drop) { G.dropLantern(); return; }
      P.lantern = !P.lantern; Audio_.ui('pick');
      this.feed(P.lantern ? Tr('🏮 Fener yakıldı') : Tr('🏮 Fener söndürüldü')); return;
    }
    if (id === 'harmonica') {
      Audio_.harmonica(); P.deCore = Math.min(100, P.deCore + 8);
      this.feed(Tr('🎵 Mızıkayla kısa bir ezgi çaldın.')); return;
    }
    if (id === 'binoculars' || id === 'stakes') { G.consume(id); return; }
    if (id === 'bedroll') {
      if (G.homeEditable?.() || G.homeExtNear?.()) this.feed(this.toolHint(id), 'warn');
      else G.setupCamp();
      return;
    }
    if (P.riding) { this.feed(Tr('Önce attan in.'), 'warn'); return; }
    if (!this.toolHandsFree()) {
      this.feed(Tr('Önce dur ve ellerini boşalt.'), 'warn'); return;
    }
    // Çark açıkken oyuncu veya hedef hareket etmiş olabilir.
    const hit = G.toolTargets().get(id);
    if (!hit) { this.feed(this.toolHint(id), 'warn'); return; }
    const {target, action:a} = hit;
    if (a.check && !a.check()) { if (a.fail) a.fail(); return; }
    this.curInteract = this.holdTarget = this.autoSearch = this.workTarget = null;
    this._scanT = 0;
    if (!a.hold) { InteractionGuide.run(a); return; }
    // Aynı noktadaki diğer işler (ör. Yıkan) seçilen aletin önüne geçmesin.
    if (id === 'shovel' || id === 'pickaxe') a.kneel = 'work';
    this.startWork({ key:target.key, label:target.label, x:target.x, y:target.y, actions:[a],
      toolJob:{ player:P, x:P.x, y:P.y } });
  },
  wheelUse(e) {
    if (e.kind === 'tool' || e.kind === 'v') {
      const id = e.kind === 'v' ? e.id.slice(1) : e.id;
      G.player.equipTool(id);
      this.useTool(id);
    } else G.consume(e.id);
  },
  closeWheel(commit = true, useItem = false) {
    $('#wheel').classList.add('hidden'); document.body.classList.remove('wheel-open');
    const P = G.player;
    if (!commit) return;
    if (this.wheelPage !== 0) {
      const item = useItem && this.wheelPickOf(this.wheelPage, this.wheelSelP[this.wheelPage]);
      if (item) this.wheelUse(item);
      return;
    }
    const e = this.wheelPickOf(0, this.wheelSelP[0]);
    const owned = e && e.id;
    if (owned && (P.heldTool || owned !== P.weapon)) {
      P.lastWeapon = owned === 'fists' ? P.weapon : owned;
      P.equipWeapon(owned); Audio_.play('gun_draw'); if (owned === 'dynamite') P.weapons.add('dynamite'); }
  },

  /* ================= ÇANTA ================= */
  openSatchel() {
    const P = G.player;
    const tabs = [Tr('Yiyecek'), Tr('İlaç & Bitki'), Tr('Av & Değerli'), Tr('Alet & Giysi'), Tr('Silahlar')];
    const cats = [['food'], ['med', 'herb'], ['animal', 'valuable', 'collect', 'heirloom'], ['tool', 'horse', 'doc', 'clothing', 'ammo'], []];
    const m = this.menu({
      title: Tr('Çanta'), cls: 'satchel', tabs, side: (it) => it.sideHtml || '', altLabel: Tr('Bir Tane At'),
      // onay tuşunun adı seçili eşyaya göre: yiyecekte Ye/İç, giyside Giy/Çıkar, silahta Kuşan
      okLabel: (it) => {
        const I = it && it.id && ITEMS[it.id], e = (I && I.e) || {};
        if (it && it.weapon) return Tr('Kuşan');
        if (it && it.canteen) return Tr('İç');
        if (!I) return Tr('Kullan');
        if (I.c === 'food') return (e.thirst > 0 && !e.hunger) || e.drunk ? Tr('İç') : Tr('Ye');
        if (I.c === 'clothing') return it.worn ? Tr('Çıkar') : I.mask || I.hat ? Tr('Tak') : Tr('Giy');
        return Tr('Kullan');
      },
      // görevi ilerleten eşyanın bulunduğu sekme işaretlenir
      sub: () => Tr`${fmtMoney(P.money)} • Matara: ${P.canteen}/${CANTEEN_MAX} • ${G.age} yaş`,
      build: (m) => {
        const items = [];
        if (m.tab === 0 && P.has('canteen')) items.push({ icon: Icons.item('canteen'), label: Tr('Matara'), right: `${P.canteen}/${CANTEEN_MAX}`, canteen: true, fn: () => G.drinkCanteen(), sideHtml: this.itemSide(ITEMS.canteen, Tr`Susuzluk +32`) });
        if (m.tab === 4) {
          for (const w of P.weapons) {
            const W = WEAPONS[w];
            if (w === 'dynamite') continue;
            items.push({ icon: Icons.weapon(w), weapon: w, label: W.n + (!P.heldTool && P.weapon === w ? Tr(' <em>(elinde)</em>') : ''), right: W.clip ? `${P.clip[w] || 0} / ${P.ammo[W.ammo]}` : '', fn: () => { P.equipWeapon(w); this.feed(Tr`${W.n} kuşanıldı`); }, sideHtml: `<div class="ps-big">${Icons.weapon(w, 'ic wpn big')}</div><div class="ps-t">${W.n}</div><div class="ps-d">${W.lasso ? Tr('Yakala, bağla, taşı. Aranan suçluları canlı teslim et.') : W.melee ? Tr('Yakın dövüş') : Tr('Hasar ') + W.dmg + (W.pellets ? 'x' + W.pellets : '') + Tr(' • Menzil ') + W.range + Tr(' • Şarjör ') + (W.clip || '-')}</div>` });
          }
          items.push({ header: Tr('Mühimmat') });
          for (const a in AMMO) items.push({ icon: Icons.glyph('ammo', '#d9c8a4'), label: AMMO[a].n, right: `${P.ammo[a]} / ${AMMO[a].max}`, disabled: true });
          return items;
        }
        const ids = Object.keys(P.inv).filter(id => cats[m.tab].includes(ITEMS[id].c) && id !== 'canteen').sort((a, b) => ITEMS[a].n.localeCompare(ITEMS[b].n, 'tr'));
        for (const id of ids) {
          const it = ITEMS[id];
          const worn = (P.coat === id) || (it.hat && P.look.hat === it.hat) || (it.mask && P.masked && P.mask === id);
          items.push({ id, worn, qe: it.c === 'food' ? ['eat', id] : null, icon: Icons.item(id), label: it.n + (worn ? Tr(' <em>(giyili)</em>') : ''), right: 'x' + P.inv[id], fn: () => {
            if (it.c === 'tool') { this.pop(m); this.useTool(id); }
            else G.consume(id);
          }, sideHtml: this.itemSide(it) });
          if (id === 'lantern') items.push({ icon: Icons.item(id), label: Tr('Feneri Yere Bırak'), fn: () => { this.pop(m); this.useTool(id, true); }, sideHtml: this.itemSide(it) });
        }
        return items;
      },
      onAlt: (it) => { if (!it || !it.id) return; if (ITEMS[it.id].heir) { this.feed(Tr('Ashcombe yadigârı atılmaz.'), 'warn'); return; } this.confirm(Tr('Eşyayı At'), Tr`Bir adet ${ITEMS[it.id].n} atılsın mı?`, () => { P.removeItem(it.id, 1); if (P.coat === it.id && !P.has(it.id)) P.coat = null; }); },
      empty: Tr('Bu bölmede eşyan yok.'),
    });
    return m;
  },
  /* Eşyanın etkileri, okunur satırlar hâlinde (eşya kartı ve Rehber'in ilaç tablosu) */
  itemEffects(it) {
    const e = it.e || {};
    const eff = [];
    const map = { hunger: Tr('Açlık'), thirst: Tr('Susuzluk'), health: Tr('Sağlık'), stamina: Tr('Dayanıklılık'), energy: Tr('Uyku'), deadeye: Tr('Odak'), drunk: Tr('Sarhoşluk'), warmth: Tr('Isınma') };
    for (const k in map) if (e[k]) eff.push(`${map[k]} ${e[k] > 0 ? '+' : ''}${e[k]}`);
    if (e.cure) eff.push(Tr('Hastalığı iyileştirir'));
    if (e.poison) eff.push(Tr('Zehri yok eder'));
    if (e.immune) eff.push(Tr`${e.immune} saat hastalığa karşı korur`);
    if (e.pain) eff.push(Tr`${e.pain} saat alınan hasar %40 azalır`);
    if (e.limber) eff.push(Tr`${e.limber} saat koşarken daha geç yorulursun`);
    if (e.cool) eff.push(Tr`${e.cool} saat sıcakta serinletir`);
    if (e.sober) eff.push(Tr('Sarhoşluğu anında giderir'));
    if (it.raw) eff.push(`<span class="bad">${Tr`Çiğ: hastalık riski`}</span>`);
    if (it.coat) eff.push(Tr`Sıcaklık ${it.coat.warm > 0 ? '+' : ''}${it.coat.warm}°C`);
    return eff;
  },
  itemSide(it, extra) {
    const eff = this.itemEffects(it);
    const val = it.tale ? Tr('Satılmaz') : it.heir ? Tr`Ashcombe yadigârı · satılmaz (${G.heirN('found')}/10)` : Tr`Değeri: ${fmtMoney(it.p)}`;   // js/heirlooms.js
    return `<div class="ps-big">${Icons.item(it.id, 'ic big')}</div><div class="ps-t">${it.n}</div><div class="ps-d">${it.d || ''}</div>${eff.length || extra ? `<div class="ps-e">${extra || eff.join('<br>')}</div>` : ''}<div class="ps-p">${val}</div>`;
  },

  /* ================= GÜNLÜK ================= */
  openJournal(tab = 0) {
    const tabs = [Tr('Karakter'), Tr('Yetenekler'), Tr('Başarımlar'), Tr('İstatistikler'), Tr('İlişkiler'), Tr('İşlerim'), Tr('İsimler'), Tr('Kasabalar'), Tr('Keşifler'), Tr('Rehber')];
    const RB = tabs.length - 1;   // Rehber sekmesi: okunmamış yeni konu varsa rozet
    const el = el_('div', 'modal panel journal');
    const m = this.makeModal(el, { scroll: true, noFocus: true, onTab: (d) => { m.tab = (m.tab + d + tabs.length) % tabs.length; render(); Audio_.ui('move'); } });
    m.tab = tab;
    const render = () => {
      const fresh = m.tab !== RB && Handbook.unread();
      el.innerHTML = `<div class="p-head"><div class="p-title">${Tr`Günlük`}</div></div><div class="p-tabs">${Input.glyph('tabL')}${tabs.map((t, i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}${i === RB && fresh ? '<i class="tab-new"></i>' : ''}</span>`).join('')}${Input.glyph('tabR')}</div><div class="p-body"><div class="scroll jr">${Icons.iconize(this.journalTab(m.tab))}</div></div><div class="p-foot"><span class="pf-hint">${Input.glyph('tabL')}${Input.glyph('tabR')}<span>${Tr('Sekme')}</span></span>${this.footBtn('back', this.backLabel(m), 'pf-back')}</div>`;
      $$('.tab', el).forEach(n => (n.onclick = () => { m.tab = +n.dataset.tab; render(); }));
      this.tabsInView(el);
      const pc = $('#jr-portrait', el);
      if (pc) Spr.portrait(pc.getContext('2d'), pc.width, pc.height, G.player.look, G.age);
      if (m.tab === RB) Handbook.bind(el);
      const fb = $('[data-firm]', el); if (fb) fb.onclick = () => this.openFirm(G.bizOf(G.insideB));
      $$('[data-paper]', el).forEach(n => { n.onclick = () => { const [t, x] = TALE_PAPER[n.dataset.paper](); this.info(t, `<p class="note">${x}</p>`); }; });
    };
    render();
    this.push(m);
  },
  journalTab(t) {
    const P = G.player, S = G.stats;
    if (t === 0) {
      const BG = BACKGROUNDS.find(b => b.id === G.background);
      const honorTxt = G.honor > 60 ? Tr('Saygın') : G.honor > 20 ? Tr('Dürüst') : G.honor > -20 ? Tr('Nötr') : G.honor > -60 ? Tr('Şüpheli') : Tr('Kötü Şöhretli');
      const born = START_YEAR - START_AGE;
      return `<div class="jr-char"><canvas id="jr-portrait" width="220" height="264"></canvas><div class="jr-info">
        <h2>${escapeHtml(P.name)}</h2>
        <div class="jr-row">${Tr`<b>Doğum:</b> ${born} &nbsp; <b>Yaş:</b> ${G.age} &nbsp; <b>Yıl:</b> ${G.year}`}</div>
        <div class="jr-row">${Tr`<b>Geçmiş:</b> ${BG ? BG.n : ''}`}</div>
        <div class="jr-row">${Tr`<b>Onur:</b> ${honorTxt} (${Math.round(G.honor)})`}<div class="honorbar"><i style="left:${50 + G.honor / 2}%"></i></div></div>
        ${this.infRow()}
        <div class="jr-row">${Tr`<b>Nakit:</b> ${fmtMoney(P.money)} &nbsp; <b>Banka:</b> ${fmtMoney(G.bank)}`}</div>
        <div class="jr-row">${Tr`<b>Başındaki Ödül:</b> ${fmtMoney(G.law.bounty)}`}${G.law.bounty > 0 ? ` <span class="dim">(${Tr`dosya: ${CRIME_CLS_N[Math.min(4, G.recClass())]}`})</span>` : ''}</div>
        ${this.heatRow()}
        ${G.guards.length ? `<div class="jr-row">${Tr`<b>Korumalar:</b> ${G.guards.map(g => `${escapeHtml(g.name)} (${GUARD_TRAITS[g.trait].n})`).join(', ')}`}</div>` : ''}
        <div class="jr-row">${Tr`<b>At:</b> ${G.horse ? Tr`${G.horse.name} (${G.horse.def.n}) — Bağ ${G.horse.bondLv}/4` : Tr('Yok')}`}</div>
        <div class="jr-row">${Tr`<b>Mülkler:</b> ${G.props.length ? G.props.map(id => PROPERTIES.find(p => p.id === id).n).join(', ') : Tr('Yok')}`}</div>
        <div class="jr-row">${Tr`<b>Aile:</b> ${G.family.spouse ? Tr`Eşi: ${G.family.spouse.name}` : Tr('Bekar')}${G.family.children.length ? Tr(' • Çocuklar: ') + G.family.children.map(c => c.name).join(', ') : ''}`}</div>
        <div class="jr-row">${Tr('<b>Hayat Hedefi:</b> itibar sahibi ve zengin biri olmak')}</div>
        ${G.activeBounty ? `<div class="jr-row">${Tr`<b>Aktif Ödül Avı:</b> ${G.activeBounty.name} — ${fmtMoney(G.activeBounty.reward)} ${G.activeBounty.done ? Tr('(Tamamlandı, ödülü al)') : Tr('(Şerif ofisine canlı teslim: tam ödül, ceset: yarısı)')}`}</div>` : ''}
      </div></div>`;
    }
    if (t === 1) {
      return `<div class="skills">` + Object.keys(SKILLS).map(k => {
        const s = G.skills[k], need = Math.round(40 * Math.pow(s.lv, 1.5));
        return `<div class="skill"><div class="sk-n">${SKILLS[k].n} <span>${Tr`Sv. ${s.lv}/10`}</span></div><div class="sk-d">${SKILLS[k].d}</div><div class="sk-bar"><i style="width:${s.lv >= 10 ? 100 : s.xp / need * 100}%"></i></div></div>`;
      }).join('') + `</div><p class="jr-note">${Tr`Yetenekler, ilgili işleri yaptıkça gelişir: avlanmak, ateş etmek, at sürmek, ticaret yapmak, insanlarla konuşmak ve çalışmak.`}</p>`;
    }
    if (t === 2) {
      const n = Object.keys(G.achieved).length;
      return `<div class="ach-sum">${Tr`${n} / ${ACHIEVEMENTS.length} başarım`}</div><div class="achs">` + ACHIEVEMENTS.map(A => {
        const got = G.achieved[A.id];
        const prog = A.s ? Math.min(A.v, Math.floor(S[A.s] || (A.s === 'age' ? G.age : 0))) : 0;
        return `<div class="ach ${got ? 'got' : ''}"><div class="a-i">${Icons.glyph('trophy', got ? '#e2b64a' : 'rgba(239,230,210,0.18)')}</div><div><div class="a-n">${A.n}</div><div class="a-d">${A.d}${!got && A.s ? ` <span class="a-p">(${prog}/${A.v})</span>` : ''}</div>${A.perk ? `<div class="a-perk">${A.perk}</div>` : ''}</div></div>`;
      }).join('') + '</div>';
    }
    if (t === 3) {
      const rows = [[Tr('Hayatta kalınan gün'), G.day], [Tr('Avlanan hayvan'), S.animals], [Tr('Öldürülen haydut'), S.bandits], [Tr('Toplam öldürülen insan'), S.kills], [Tr('Yürünen mesafe'), S.walkMiles.toFixed(1) + Tr(' mil')], [Tr('At sırtında'), S.rideMiles.toFixed(1) + Tr(' mil')], [Tr('Toplanan bitki'), S.herbs], [Tr('Tutulan balık'), S.fish], [Tr('Yenen yemek'), S.eaten], [Tr('Kazanılan toplam para'), fmtMoney(S.earned)], [Tr('Çalışılan vardiya'), S.shifts], [Tr('Yardım edilen yabancı'), S.helped], [Tr('Keşfedilen yer'), G.discovered.size], [Tr('Ziyaret edilen kasaba'), G.visited.size + ' / ' + G.world.towns.length], [Tr('Kurulan kamp'), S.camps], [Tr('Tren yolculuğu'), S.trainRides], [Tr('Bulunan altın'), S.nuggets], [Tr('Kazanılan Yirmi Bir eli'), S.bjWins], [Tr('Kazanılan poker eli'), S.pokerWins || 0], [Tr('Bilek güreşi zaferi'), S.armWins]];
      return `<table class="stats">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
    }
    if (t === 4) {
      let h = '<div class="rels">';
      for (const t of G.world.towns) {
        const R = G.romances[t.id];
        if (!R) continue;
        const married = G.family.spouse && G.family.spouse.id === R.id;
        const met = G.visited.has(t.id);
        h += `<div class="rel"><div class="r-n">${met ? R.name : '???'}</div><div class="r-t">${t.n}</div><div class="r-bar"><i style="width:${married ? 100 : R.rel}%"></i></div><div class="r-s">${married ? Tr('❤ Eşin') : R.rel >= 80 ? Tr('Evlenmeye hazır') : R.rel >= 50 ? Tr('Yakın') : R.rel >= 20 ? Tr('Tanıdık') : Tr('Yabancı')}</div></div>`;
      }
      return h + `</div><p class="jr-note">${Tr`Her kasabada tanışabileceğin biri yaşıyor (haritada ♥). Onlarla her gün sohbet et, hediye ver. Yakınlık 80'e ulaştığında ve bir mülkün olduğunda evlenme teklif edebilirsin.`}</p>`;
    }
    if (t === 5) return this.bizJournal();
    if (t === 6) return G.taleJournal();
    if (t === 7) return this.townsJournal();
    if (t === 8) return G.progressHtml() + G.unlocksHtml() + G.heirJournal() + this.fieldJournal();
    return this.guideHtml();
  },
  /* Kasabalar: her kasabanın gelişmişliği ve gidişatı, son gelişmeler (js/develop.js) */
  fieldJournal() {
    const pages = G.world.pois.filter(p => p.type === 'trail');
    const read = p => G.fieldNotes[p.id];
    let h = `<h3 class="jr-sub">${Tr('Yol notları')} · ${pages.filter(read).length}/${pages.length}</h3>`;
    for (const group of new Set(pages.map(p => p.group))) {
      const list = pages.filter(p => p.group === group);
      if (!list.some(p => read(p) || G.discovered.has(p.id) || G.rumored.has(p.id))) continue;
      h += `<h3 class="jr-sub">${list[0].title} · ${list.filter(read).length}/${list.length}</h3>`;
      for (const p of list) {
        if (!read(p) && !G.discovered.has(p.id) && !G.rumored.has(p.id)) continue;
        h += `<p class="jr-note"><b>${p.step+1}. ${p.n}</b> · ${read(p) ? p.note : Tr('Haritada işaretli. Tabelaya bak.')}</p>`;
      }
    }
    return h;
  },
  townsJournal() {
    const D = G.dev;
    if (!D) return '';
    const y = G.year, rank = (t) => (D.towns[t.id].ghost ? -1 : D.towns[t.id].tier);
    let h = `<div class="jr-dev-h">${Tr`${y} • ${G.eraOf(y).n} dönemi`}</div>`;
    h += `<p class="jr-note">${Tr`Toplam nüfus · ${G.population()} kişi`}</p>`;
    h += `<table class="jr-biz jr-towns"><tr><th>${Tr`Kasaba`}</th><th>${Tr`Durum`}</th><th>${Tr`Nüfus`}</th><th>${Tr`Gidişat`}</th><th>${Tr`Türü`}</th></tr>`;
    for (const t of [...G.world.towns].sort((a, b) => rank(b) - rank(a) || a.n.localeCompare(b.n))) {
      const S = D.towns[t.id];
      const tr = S.ghost ? ['gh', Tr('terk edilmiş')] : D.y <= START_YEAR ? ['eq', '—'] : S.g > 0.01 ? ['up', Tr('▲ büyüyor')] : S.g < -0.01 ? ['dn', Tr('▼ geriliyor')] : ['eq', Tr('■ durgun')];
      // nüfus; altında kuruluştan beri gelen yeni binalar ve tahta perdeyle kapananlar
      const nb = G.devBuilt(t), ns = G.devShutN(t), sub = [nb ? Tr`${nb} yeni bina` : '', ns ? Tr`${ns} kapalı` : ''].filter(Boolean).join(' · ');
      h += `<tr><td>${t.n}${t.station ? ' 🚂' : ''}</td><td>${G.devTierName(t)}<div class="dv-bar"><i style="width:${S.ghost ? 0 : Math.round(clamp(S.prog, 0, 1) * 100)}%"></i></div></td><td>${G.population(t)}${sub ? `<div class="jr-sm">${sub}</div>` : ''}</td><td class="dv-${tr[0]}">${tr[1]}</td><td>${G.devKind(t).n}</td></tr>`;
    }
    h += '</table>';
    if (G.memorials.length) h += '<h3 class="jr-sub">' + Tr('Son vefatlar') + '</h3>' + G.memorialList(G.memorials.slice(-8));
    const news = (G.settlement?.news || []).slice(-10).reverse();
    if (news.length) h += `<h3 class="jr-sub">${Tr('Kasaba haberleri')}</h3><ul class="jr-news">${news.map(n =>
      `<li><b>${START_YEAR + Math.floor(n.d/G.dpy)}</b>${escapeHtml(n.text)}</li>`).join('')}</ul>`;
    h += `<h3 class="jr-sub">${Tr`Son gelişmeler`}</h3>`;
    const L = D.log.slice(-12).reverse().map(e => G.devStory(e)).filter(Boolean);
    h += L.length ? `<ul class="jr-news">${L.map(s => `<li><b>${s.y}</b>${s.s}</li>`).join('')}</ul>`
      : `<p class="jr-note">${Tr`Henüz kayda değer bir gelişme yok. Kasabalar yıllar içinde büyür ya da geriler; gazeteler ve kasabalılar olan biteni anlatır.`}</p>`;
    return h + `<p class="jr-note">${Tr`Demiryolu, güvenlik ve ticaret bir kasabayı büyütür; suç ve çevresindeki haydut kampları geriletir. Bir kasabadaki işletmelerin, evlerin ve mülklerin onun büyümesini hızlandırır, gerilemesini yavaşlatır. Kasabalar ${DEV_END_YEAR} yılına kadar gelişir.`}</p>`
      + `<p class="jr-note">${Tr`Büyüyen kasabaya yeni evler ve dükkânlar gelir, binalar boyanır, şehirde tuğla ve taşa döner; sokaklar çakıl, arnavut kaldırımı ve sonunda asfalt olur, yeni sokak lambaları dikilir. Gerileyen kasabada dükkânlar ve evler tahta perdeyle kapanır; hayalet kasabada lambalar söner. Değişiklikler sen oradayken değil, gözden uzakta olur.`}</p>`;
  },
  /* Nüfuz satırı (js/influence.js): basamak, puan, parçaları ve bulunduğun kasabadaki nüfuz */
  infRow() {
    if (!G.infl) return '';
    const v = G.influence(), L = INF_LV[G.infLv(v)], p = G.infParts(), t = G.infTown(), lv = t ? G.influence(t) : v, sg = (x) => (x >= 0 ? '+' : '') + Math.round(x);
    return `<div class="jr-row">${Tr`<b>Nüfuz:</b> ${L.n} (${v})`}<div class="infbar"><i style="width:${v}%"></i>${INF_LV.slice(1).map(l => `<b style="left:${l.min}%"></b>`).join('')}</div>`
      + `<div class="jr-sm">${Tr`Servet ${sg(p.wealth)} · Onur ${sg(p.honor)} · Varlıklar ${sg(p.assets)}`}${p.taint ? ' · ' + Tr`Skandal ${sg(p.taint)}` : ''}${t && lv !== v ? ' · ' + Tr`${t.n} kasabasında ${lv}` : ''}</div><div class="jr-sm">${L.d}</div></div>`;
  },
  /* Rüşvet söylentileri, maaştaki şerifler ve skandal lekesi (js/influence.js) */
  heatRow() {
    const I = G.infl;
    if (!I) return '';
    const hs = Object.keys(I.heat).filter(k => I.heat[k] >= 2).map(k => { const t = G.bizTown(k); return t ? `${t.n}: ${G.heatWord(I.heat[k])}` : ''; }).filter(Boolean);
    let h = '';
    if (hs.length) h += `<div class="jr-row jr-sm">${Tr`<b>Rüşvet söylentileri:</b> ${hs.join(' · ')}`}</div>`;
    const ps = Object.keys(I.pay).map(k => { const t = G.bizTown(k); return t ? Tr`${t.n} (${fmtMoney(I.pay[k].w)}/gün)` : ''; }).filter(Boolean);
    if (ps.length) h += `<div class="jr-row jr-sm">${Tr`<b>Maaştaki şerifler:</b> ${ps.join(' · ')}`}</div>`;
    if (I.taint > G.year) h += `<div class="jr-row jr-sm st-low">${Tr`Skandal lekesi: nüfuzun ${I.taint} yılına kadar ${BRIBE.taint} düşük.`}</div>`;
    return h;
  },
  /* İşlerim: işletmeler, stok, kasa, yük arabası */
  bizJournal() {
    const L = G.biz;
    let h = '';
    if (!L.length && !G.lotsOwned.length) h += `<p class="jr-note">${Tr`Henüz bir işletmen yok. Dükkânların tezgâhında sahibine satın almak istediğini söyleyebilir, ilçe binası ya da tapu dairesinden satılık işletmelere ve arsalara bakabilirsin.`}</p>`;
    else {
      let tot = 0, cash = 0;
      h += `<div class="jr-firm"><button type="button" class="jr-btn" data-firm="1">${Icons.glyph('book', '#f0d487')} ${Tr`İşletme Defterini Aç`} ${Input.glyph('firm')}</button></div><table class="jr-biz"><tr><th>${Tr`İşletme`}</th><th>${Tr`Kasaba`}</th><th>${Tr`Yönetici`}</th><th>${Tr`Mal`}</th><th>${Tr('@işletme|Kasa')}</th><th>${Tr('@gelir|Günlük')}</th></tr>`;
      for (const z of L) {
        const t = G.bizTown(z.town);
        if (z.site) { h += `<tr><td>${BUILDINGS[z.type].n}</td><td>${t ? t.n : ''}</td><td>${escapeHtml(z.mgr.name)}</td><td colspan="3" class="dim">${Tr`İnşaat: ${Math.max(0, z.ready - G.day)} gün kaldı`}</td></tr>`; continue; }
        const est = G.bizDailyEst(z); tot += est; cash += z.cash;
        h += `<tr><td>${escapeHtml(G.bizName(z))}</td><td>${t ? t.n : ''}</td><td>${escapeHtml(z.mgr.name)} <span class="dim">(${MGR_TRAITS[z.mgr.trait].n})</span></td><td class="st-${G.bizStockCls(z)}">${G.bizStockWord(z)}</td><td>${z.bank ? Tr('bankaya') : fmtMoney(z.cash)}</td><td>${this.fbMoney(est)}</td></tr>`;
      }
      h += `</table><p class="jr-note">${Tr`Kasalarda toplam ${fmtMoney(cash)} bekliyor. Son günlerin ortalama kârı ${fmtMoney(tot)}.`}</p>`;
      const free = G.lotsOwned.filter(id => !G.biz.some(z => z.lot === id));
      if (free.length) h += `<p class="jr-note">${Tr`Boş arsaların: ${free.length}. Tabelasından ya da ilçe binasından inşaata başlayabilirsin.`}</p>`;
      const need = G.goodsNeeded(), nk = Object.keys(need).filter(g => need[g] > 0);
      if (nk.length) h += `<p class="jr-note">${Tr`Getirilmesi gereken mallar:`} ${nk.map(g => `${GOODS[g].n} ×${need[g]}`).join(', ')}</p>`;
    }
    const oilMine = G.tycoon && G.tycoon.oil.f.some(f => f.own === 'p');
    if (G.biz.some(z => !z.site) || oilMine) h += this.secJournal();
    h += this.oilJournal();
    if (G.haulers.length) {
      h += `<h3 class="jr-h">${Tr`Nakliyeciler`}</h3><table class="jr-biz">`;
      for (const x of G.haulers) h += `<tr><td>${escapeHtml(x.name)} <span class="dim">(${HAUL_TRAITS[x.trait].n})</span></td><td class="${x.state === 'raid' ? 'st-low' : ''}">${escapeHtml(G.haulStatus(x))}</td><td>${fmtMoney(HAUL_TRAITS[x.trait].wage)}${Tr`/gün`}</td></tr>`;
      h += `</table>`;
    }
    for (const R of G.raids) h += `<p class="jr-note st-low">${Tr`Baskın: ${G.nearestTown(R.x, R.y).n} yakınlarında, haritada kırmızı işaret.`}</p>`;
    const w = G.myWagon;
    h += `<p class="jr-note">${w ? Tr`Yük araban: ${w.crates.length}/${WAGON_CAP} sandık.` : Tr`Yük araban yok. Ahırdan ${fmtMoney(WAGON_PRICE)} karşılığında alabilirsin; ${WAGON_CAP} sandık taşır.`}</p>`;
    // malikane, hizmetçiler, kulüp ve özel fayton
    const E = G.estate, C = G.carriage;
    if (E || G.club || C) {
      h += `<h3 class="jr-h">${Tr`Malikane ve Hizmet`}</h3><table class="jr-biz">`;
      if (E) {
        const mb = G.mansionB();
        h += `<tr><td>${mb ? mb.name : ''}</td><td colspan="2" class="dim">${Tr`${Math.max(0, G.day - E.since)} gündür senin`}</td></tr>`;
        for (const k of Object.keys(SERVANTS)) { const s = E.staff[k]; if (s) h += `<tr><td>${SERVANTS[k].n}: ${escapeHtml(s.name)}</td><td class="${s.unpaid ? 'st-low' : ''}">${s.unpaid ? Tr('ücreti ödenmedi') : Tr('çalışıyor')}</td><td>${fmtMoney(SERVANTS[k].wage)}${Tr`/gün`}</td></tr>`; }
      }
      if (C) h += `<tr><td>${Tr('Özel Fayton')}</td><td class="${!C.driver || C.unpaid ? 'st-low' : ''}">${C.driver ? Tr`Arabacı: ${escapeHtml(C.driver.name)}` : Tr('arabacı yok')}</td><td>${C.driver ? fmtMoney(CARRIAGE_WAGE) + Tr`/gün` : ''}</td></tr>`;
      if (G.club) h += `<tr><td>${Tr('Kulüp üyeliği')}</td><td colspan="2" class="dim">${Tr`${Math.max(0, G.day - G.club.since)} gündür üyesin`}</td></tr>`;
      h += `</table>`;
    }
    return h;
  },
  /* Pazar payları ve hakimiyet (js/tycoon.js) */
  secJournal() {
    const S = G.sectors(), ticks = SECTOR_LV.slice(1).map(L => `<b style="left:${L.min * 100}%"></b>`).join('');
    let h = `<h3 class="jr-h">${Tr`Pazar Payların`}</h3><table class="jr-biz jr-sec"><tr><th>${Tr`Sektör`}</th><th>${Tr`Payın`}</th><th>${Tr`İşletme`}</th><th>${Tr`Hakimiyet`}</th></tr>`;
    for (const k in SECTORS) {
      const s = S[k];
      if (!s.n) continue;
      h += `<tr><td>${SECTORS[k].n}</td><td>${G.pct(s.share)}<div class="sc-bar"><i style="width:${Math.round(s.share * 100)}%"></i>${ticks}</div></td><td>${s.own}/${s.n}</td><td class="sc-l${s.lv}">${s.own ? SECTOR_LV[s.lv].n : '—'}</td></tr>`;
    }
    h += `</table><p class="jr-note">${Tr`Bir sektördeki payın, bütün kasabalardaki o türden işletmelerin değerinden seninkilerin oranıdır. Payın %25'i geçince güçlü, %50'yi geçince hakim, %75'i geçince tekel olursun: o sektördeki işletmelerin daha çok kazanır, toptan mal ucuzlar, satmak istemeyen rakipler teklifine daha kolay razı olur. Hakim olduğun pazarda zorlanan rakipler ucuza satılığa çıkar. Tekelciler sevilmez; ${TEKEL_YEAR} yılından sonra ticaret odası tekellere ceza keser.`}</p>`;
    if (S.petrol.n) h += `<p class="jr-note">${Tr`Petrolde payın, bütün kuyuların günlük üretiminden seninkilerin oranıdır; pazar en az ${SECTORS.petrol.minN} kuyuya ulaşmadan hakimiyet sayılmaz.`}</p>`;
    if (G.tycoon && G.tycoon.fines) h += `<p class="jr-note st-low">${Tr`Ödenen tekel cezaları: ${fmtMoney(G.tycoon.fines)}`}</p>`;
    const banks = G.biz.filter(z => z.fin && !z.site);
    if (banks.length) {
      h += `<h3 class="jr-h">${Tr`Bankaların`}</h3><table class="jr-biz"><tr><th>${Tr`Banka`}</th><th>${Tr`Mevduat`}</th><th>${Tr`Krediler`}</th><th>${Tr`Sermaye`}</th><th>${Tr`Güven`}</th><th>${Tr`Dünkü kâr`}</th></tr>`;
      for (const z of banks) { const F = z.fin; h += `<tr><td>${G.bizName(z)}${F.run ? ` <span class="st-low">${Tr('(panik)')}</span>` : ''}</td><td>${fmtMoney(F.d)}</td><td>${fmtMoney(F.l)}</td><td class="${F.e < 0 ? 'st-low' : ''}">${fmtMoney(F.e)}</td><td>${G.bankTrustWord(F.tr)}</td><td class="${F.prof < 0 ? 'st-low' : ''}">${fmtMoney(F.prof)}</td></tr>`; }
      h += `</table>`;
    }
    return h;
  },
  /* Hoş geldin rehberi: yeni hayatta sinematikten sonra bir kez, ayrıca ana menüden, Duraklat'tan ve Günlük → Rehber'den.
     İki sekme, ikisi de aynı düzende sekiz satır: Kontroller (iş solda, tuşu sağda), İhtiyaçlar ve Hedefler. Cümle içinde tuş yazılmaz;
     iki sekme aynı boydadır, düğme yerinden oynamaz. Ayrıntılar Günlük → Rehber'dedir (js/handbook.js) */
  openWelcome(onDone) {
    // Yeni hayatta ekranı kapatma. Tam rehber notlardan yine açılabilir.
    if (onDone && MobileNotes.active()) {
      MobileNotes.add(I18N.lang === 'en' ? 'Tap the scroll for tips, objectives and news.' :
        'İpuçları, hedefler ve haberler için üstteki parşömene dokun.','guide');
      onDone();
      return;
    }
    const P = G.state === 'menu' ? null : G.player, g = (a) => Input.glyph(a), dev = Input.device;
    const walk = dev === 'pad' ? Input.padGlyph(PS.L3).replace(/L3|LS/, 'L') : g('moveUp') + g('moveLeft') + g('moveDown') + g('moveRight');
    const keys = [[Tr('Yürü'), walk], [Tr('Koş'), g('sprint')], [Tr('Etkileş'), g('interact')], [Tr('Atını çağır'), g('whistle')],
      [Tr('Çanta'), g('satchel')], [Tr('Harita'), g('map')], [Tr('Silah seç'), g('wheel')],
      dev === 'kb' ? [Tr('İşletme Defteri'), g('firm')] : [Tr('Günlük'), g('journal')]];   // defterin kolda ve telefonda kendi tuşu yok
    // solda günlük ihtiyaçlar (HUD'da radarın altındaki halkaların aynısı), sağda hedefler
    const life = [['meat', Tr('Açlık'), Tr('Çantandan ye, et pişir'), 1], ['drop', Tr('Susuzluk'), Tr('Matarandan, kuyudan iç'), 1], ['moon', Tr('Uyku'), Tr('Otelde ya da kampta uyu'), 1], ['soap', Tr('Temizlik'), Tr('Nehirde, otelde yıkan'), 1],
      ['pick', Tr('İş'), Tr('Avlan, madende çalış')], ['store', Tr('Dükkân'), Tr('Kasabada satılık olanı al')], ['house', Tr('Ev'), Tr('Kazık al, araziye çak')], ['bank', Tr('Para'), Tr('Bankada güvendedir')]];
    const tabs = [[Tr('Kontroller'), `<div class="wl-grid">${keys.map(([n, k]) => `<div class="wl-row"><span>${n}</span><span class="wl-k">${k}</span></div>`).join('')}</div>`],
      [Tr('İhtiyaçlar ve Hedefler'), `<div class="wl-grid wl-life">${life.map(([ic, n, d, need]) => `<div class="wl-row"><i class="wl-ic${need ? ' need' : ''}"><span>${Icons.glyph(ic, 'currentColor')}</span></i><span>${n}</span><span class="wl-d">${d}</span></div>`).join('')}</div>`]];
    const el = el_('div', 'modal panel welcome');
    const done = () => { G.settings.guideSeen = true; G.saveSettings(); this.pop(m); if (onDone) onDone(); };
    const go = (t) => { if (t === m.tab) return; m.tab = t; Audio_.ui('move'); render(); };
    const render = () => {
      const last = m.tab === tabs.length - 1, off = G.settings.guideNew === false;
      el.innerHTML = `<div class="p-head"><div class="p-title">${P ? Tr`Hoş Geldin, ${escapeHtml(P.name.split(' ')[0])}` : Tr('Batıya Hoş Geldin')}</div><div class="p-sub">${Tr`Yıl ${START_YEAR}, 18 yaşındasın. Hedefin itibar sahibi ve zengin biri olmak.`}</div></div>
        <div class="wl-tabs">${tabs.map(([t], i) => `<button type="button" class="wl-tab${i === m.tab ? ' on' : ''}" data-tab="${i}">${t}</button>`).join('')}</div>
        <div class="wl-body">${tabs[m.tab][1]}</div>
        <div class="wl-foot">${onDone ? `<button type="button" class="wl-skip${off ? ' on' : ''}" aria-pressed="${off}"><i></i>${Tr`Yeni hayatlarda bu rehberi gösterme`}${dev === 'pad' ? g('alt') : ''}</button>` : ''}
          <button type="button" class="wl-go nav" data-go="${last ? 'done' : 'next'}">${last ? (onDone ? Tr('Maceraya Başla!') : Tr('Kapat')) : Tr('Devam')}</button></div>`;
      $$('.wl-tab', el).forEach(n => (n.onclick = () => go(+n.dataset.tab)));
      $('.wl-go', el).onclick = () => { if (last) { Audio_.ui('ok'); done(); } else go(m.tab + 1); };
      const sk = $('.wl-skip', el);
      if (sk) sk.onclick = skip;
      m.focusFirst();
    };
    const skip = () => { G.settings.guideNew = G.settings.guideNew === false; G.saveSettings(); Audio_.ui('ok'); render(); };
    const m = this.makeModal(el, { customInput: true, onBack: done });
    m.tab = 0;
    m.update = (dt) => {
      if (m.born >= this.frame - 1) return;
      const I = Input, last = tabs.length - 1;
      if (I.nav('right', dt) || I.pressed('tabR')) go(Math.min(last, m.tab + 1));
      else if (I.nav('left', dt) || I.pressed('tabL')) go(Math.max(0, m.tab - 1));
      else if (I.pressed('confirm')) { if (m.tab === last) { Audio_.ui('ok'); done(); } else go(m.tab + 1); }
      else if (onDone && I.pressed('alt')) skip();
      else if (I.pressed('back')) { Audio_.ui('back'); done(); }
    };
    m.welcome = true;
    render();
    this.push(m);
    Audio_.ui('ok');
    return m;
  },
  guideHtml() { return Handbook.html(); },
  controlsTable() {
    const B = Input.binds;
    const rows = GAME_ACTIONS.map(g => [g.n, g.kbOnly ? Tr('Sol Analog') : Input.padGlyph(B.pad[g.id]), (B.kb[g.id] || []).filter(Boolean).map(c => Input.kbGlyph(c)).join(' ') || '—']);
    const k = id => Input.kbGlyph(B.kb[id][0]);
    rows.unshift([Tr('Hareket'), Tr('Sol Analog'), `${k('moveUp')}${k('moveLeft')}${k('moveDown')}${k('moveRight')}`], [Tr('At / Araba Sür'), Tr('Sol Analog'), Tr`${k('moveUp')} ileri · ${k('moveLeft')}${k('moveRight')} dön · ${k('moveDown')} fren, geri`], [Tr('Nişan Yönü'), Tr('Sağ Analog'), Tr('Fare')]);
    return `<table class="ctrl"><tr><th>${Tr`Eylem`}</th><th>${Tr`Oyun Kolu`}</th><th>${Tr`Klavye / Fare`}</th></tr>${rows.filter(r => ![Tr('İleri'), Tr('Geri'), Tr('Sol'), Tr('Sağ')].includes(r[0])).map(r => `<tr><td>${r[0]}</td><td class="c-ps">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table><p class="dim">${Tr`Tuşları Ayarlar → Tuş Atamaları'ndan değiştirebilirsin.`}</p>`;
  },
  openControls(tab = Input.device === 'pad' ? 1 : Input.device === 'touch' ? 2 : 0) {
    let capturing = null;
    // dokunmatik cihazda üçüncü sekme: ekrandaki düğmelerin anlatımı (değiştirilmez; js/touch.js TOUCH_HELP)
    const touch = typeof Touch !== 'undefined' && Touch.avail;
    if (!touch && tab === 2) tab = 0;
    const m = this.menu({
      title: Tr('Tuş Atamaları'), cls: 'shop controls', tabs: touch ? [Tr('Klavye / Fare'), Tr('Oyun Kolu'), Tr('Dokunmatik')] : [Tr('Klavye / Fare'), Tr('Oyun Kolu')], tab,
      sub: (mm) => mm.tab === 2 ? Tr('Dokunmatik düğmeler oyunda ekranda durur; burada ne işe yaradıkları yazar.') : mm.tab === 0 ? Tr('Bir eyleme bas, ardından yeni tuşa ya da fare düğmesine bas. Esc iptal eder.') : Tr`Bir eyleme bas, ardından koldaki yeni tuşa bas. 6 saniye beklersen iptal olur. Menülerde ${Input.padGlyph(PS.X)} seç, ${Input.padGlyph(PS.O)} geri sabittir.`,
      altLabel: Tr('Varsayılana Dön'), okLabel: Tr('Değiştir'),
      side: (it) => it.sideHtml || '',
      build: (mm) => {
        if (mm.tab === 2) return TOUCH_HELP.map(([ic, n, d]) => ({ label: `${ic ? Icons.glyph(ic, '#e6c27a') : ''} ${n}`, right: '', sideHtml: `<div class="ps-t">${n}</div><div class="ps-d">${d || MobileNotes.aimHelp}</div>`, fn: () => {} }));
        const dev = mm.tab === 0 ? 'kb' : 'pad';
        const items = [];
        for (const g of GAME_ACTIONS) {
          if (dev === 'pad' && g.kbOnly) continue;
          const cur = dev === 'kb' ? (Input.binds.kb[g.id] || []).filter(Boolean).map(c => Input.kbGlyph(c)).join(' ') || Input.kbGlyph(null) : Input.padGlyph(Input.binds.pad[g.id]);
          const wait = capturing === g.id;
          items.push({
            label: g.n, right: wait ? Tr('<em class="cap">Bir tuşa bas…</em>') : cur, cls: wait ? 'capturing' : '',
            sideHtml: `<div class="ps-t">${g.n}</div><div class="ps-d">${Tr`Şu an: ${cur}`}</div><div class="ps-e">${dev === 'kb' ? Tr('Enter ya da tık ile değiştir.') : Tr`${Input.padGlyph(PS.X)} ile değiştir.`}</div>`,
            fn: () => {
              if (capturing) return;
              capturing = g.id;
              mm.render();
              Input.startCapture(dev, (v) => {
                capturing = null;
                if (v !== undefined && v !== null) {
                  const sw = Input.bind(dev, g.id, v);
                  if (sw) this.feed(Tr`"${GAME_ACTIONS.find(x => x.id === sw).n}" ile tuşlar takas edildi.`);
                  G.saveSettings();
                  Audio_.ui('ok');
                } else Audio_.ui('back');
                if (mm.alive) mm.render();
              });
            },
          });
        }
        items.push({ header: ' ' });
        items.push({ label: Tr('Bu Sekmeyi Varsayılana Döndür'), cls: 'danger', fn: () => { Input.resetBinds(dev); G.saveSettings(); } });
        return items;
      },
      onAlt: () => { if (m.tab === 2) return; const dev = m.tab === 0 ? 'kb' : 'pad'; Input.resetBinds(dev); G.saveSettings(); this.feed(Tr('Tuşlar varsayılana döndü.')); },
      onClose: () => { if (Input.capture) Input.finishCapture(undefined); G.saveSettings(); },
    });
    return m;
  },


  /* ================= DURAKLAT ================= */
  /* Duraklatma: tam ekran; solda menü, sağda karakterin kayıt defteri kartı (portre, onur, konum, zaman, hava,
     para, at, oynama süresi ve süren hedef). Oyun arkada bulanıklaşır. */
  openPause() {
    Audio_.ui('ok');
    document.body.classList.add('paused');
    const ic = (g) => Icons.glyph(g, '#d9c8a4'), card = this.pauseDossier();
    this.menu({
      title: Tr('Duraklatıldı'), cls: 'pause', closeBtn: false, sub: () => Tr`${G.player.name} • ${G.age} yaşında • ${G.dateStr()}`,
      side: () => card, onClose: () => document.body.classList.remove('paused'),
      items: [
        { icon: ic('check'), label: Tr('Devam Et'), fn: () => this.pop() },
        { icon: ic('map'), label: Tr('Harita'), fn: () => { this.pop(); this.openMap(); } },
        { icon: ic('satchel'), label: Tr('Çanta'), fn: () => { this.pop(); this.openSatchel(); } },
        { icon: ic('book'), label: Tr('Günlük'), fn: () => { this.pop(); this.openJournal(); } },
        { icon: ic('question'), label: Tr('Rehber'), fn: () => { this.pop(); this.openWelcome(); } },
        { icon: ic('quill'), label: G.difficulty === 'hard' ? Tr('Oyunu Kaydet') : Tr`Oyunu Kaydet (${G.slot}. yuva)`, fn: () => G.saveGame() },
        { icon: ic('hourglass'), label: Tr('Kayıt Yükle'), fn: () => this.openSlots('load') },
        { icon: ic('gear'), label: Tr('Ayarlar'), fn: () => this.openSettings() },
        { icon: ic('pad'), label: Tr('Tuş Atamaları'), fn: () => this.openControls() },
        ...(Platform.canQuit ? [{ icon: ic('door'), label: Tr('Oyundan Çık'), fn: () => this.confirm(Tr('Oyundan Çık'), Tr('Oyun kaydedilip kapatılsın mı?'), () => { G.saveGame(true); Platform.quit(); }, Tr('Vazgeç'), Tr('Kaydet ve Çık')) }] : []),
        { icon: ic('back'), label: Tr('Ana Menüye Dön'), fn: () => this.confirm(Tr('Ana Menü'), Tr('Kaydedilmemiş ilerleme kaybolabilir. Kaydedip çıkılsın mı?'), () => { G.saveGame(true); this.closeAll(); this.showMainMenu(); }, Tr('Vazgeç'), Tr('Kaydet ve Çık')) },
      ],
    });
  },
  /* Portre görseli (kayıt defteri kartı için; görünüş ve yaş değişmedikçe önbellekten) */
  portraitURL(look, age, w = 200, h = 240) {
    const k = JSON.stringify(look) + age + w;
    if (this._ptK === k) return this._ptU;
    const c = makeCanvas(w, h);
    try { Spr.portrait(c.getContext('2d'), w, h, look, age); this._ptU = c.toDataURL('image/png'); } catch (e) { this._ptU = ''; }
    this._ptK = k;
    return this._ptU;
  },
  pauseDossier() {
    const P = G.player, W = G.world, t = W.townAt(P.x, P.y, 20), reg = W.regionAt(P.x, P.y);
    const bg = BACKGROUNDS.find(b => b.id === G.background), df = DIFFICULTIES.find(d => d.id === G.difficulty);
    const h = G.horse && !G.horse.dead ? G.horse : null, hon = G.honor;
    const hn = hon > 50 ? Tr('Saygın') : hon > 15 ? Tr('İyi') : hon < -50 ? Tr('Kötü Şöhretli') : hon < -15 ? Tr('Şüpheli') : Tr('Nötr');
    const sec = G.playtime || 0, ph = Math.floor(sec / 3600), pm = Math.floor(sec / 60) % 60;
    const row = (g, k, v) => `<div class="pz-row">${Icons.glyph(g, '#d9c8a4')}<div><span>${k}</span><b>${v}</b></div></div>`;
    // süren hedef: ödül avı ya da haritadaki işaret
    let ok = '', ot = '', od = '';
    if (G.activeBounty && !G.activeBounty.done) { const B = G.activeBounty; ok = Tr('Ödül Avı'); ot = escapeHtml(B.name || ''); od = fmtDist(dist(P.x, P.y, B.bx || B.x, B.by || B.y)); }
    else if (G.waypoint) { ok = Tr('Hedef'); ot = Tr('Hedef işareti'); od = fmtDist(dist(P.x, P.y, G.waypoint.x, G.waypoint.y)); }
    const law = G.law.level > 0 || G.law.bounty > 0 ? row('skull', Tr('Başındaki Ödül'), fmtMoney(G.law.bounty)) : '';
    return `<div class="pz-card">
      <div class="pz-top"><div class="pz-frame">${this.portraitURL(P.look, G.age) ? `<img src="${this.portraitURL(P.look, G.age)}" alt="">` : ''}</div>
        <div class="pz-id"><div class="pz-k">${Tr('Kayıt Defteri')}</div><div class="pz-n">${escapeHtml(P.name)}</div>
          <div class="pz-s">${Tr`${G.age} yaşında`}${bg ? ' • ' + bg.n : ''}</div><div class="pz-s dim">${df ? df.n : ''}</div>
          <div class="pz-bars"><div class="pz-bar"><span>${Tr('Onur')}</span><i class="hon"><b style="left:${(clamp((hon + 100) / 200, 0, 1) * 100).toFixed(1)}%"></b></i><em>${hn}</em></div></div>
        </div></div>
      <div class="pz-rows">
        ${row('pin', Tr('Konum'), t ? `${t.n}, ${reg}` : reg)}
        ${row('hourglass', Tr('Zaman'), `${G.timeStr()} • ${G.dateStr()}`)}
        ${row(this.weatherGlyph(), Tr('Hava'), `${this.weatherName()} • ${Math.round(G.feltTemp)}°`)}
        ${row('coin', Tr('Para'), `${fmtMoney(P.money)} • ${Tr('Banka')}: ${fmtMoney(G.bank)}`)}
        ${row('horse', Tr('At'), h ? `${escapeHtml(h.name)} • ${Tr`Bağ ${h.bondLv}/4`}` : Tr('Atın yok'))}
        ${row('quill', Tr('Oynama'), ph ? Tr`${ph} sa ${pm} dk` : Tr`${pm} dk`)}
        ${law}
      </div>
      ${ok ? `<div class="pz-obj"><div class="pz-ok">${ok}</div><div class="pz-ot"><i></i><b>${ot}</b>${od ? `<span>${od}</span>` : ''}</div></div>` : ''}
    </div>`;
  },
  /* Ayarlar: sekmeli (Genel / Ses / Görüntü / Grafik / Kontroller). Her satırın kendi denetimi var:
     ses için dilimli kaydırıcı, açık/kapalı için anahtar, seçenekler için düğme dizisi.
     Sağda odaktaki ayarın açıklaması durur. ◀ ▶ değiştirir, Q/E sekme, Alt varsayılana döndürür. */
  openSettings(tab = 0, focusKey = null) {
    const S = G.settings;
    const DEF = { awareMarks: true, imarks: true, master: 0.8, music: 0.5, sfx: 0.8, amb: 0.6, voice: 0.85, taleVoice: true, zoom: 0, fps: false, shake: true, aimAssist: 2, aimSens: 1, d3Sens: 0.5, tone: 0, padGlyphs: 0, guideNew: true, hudScale: 2, meters: 0, gfx: 2, smooth: 1, gpu: 0,
      tkSens: 0.5, tkSize: 2, tkOp: 1, tkLeft: false, tkFix: false, tkAuto: true, tkBuzz: true,
      gfxPreset: 2, fpsCap: 0, bright: 2, ...GFX_PRESETS[2] };
    const OPTL = {
      aimAssist: [Tr('Kapalı'), Tr('Hafif'), Tr('Standart'), Tr('Tam Kilit')], aimSens: [Tr('Düşük'), Tr('Normal'), Tr('Yüksek')],
      padGlyphs: [Tr('Otomatik'), 'PlayStation', 'Xbox', 'Steam Deck'], gfx: [Tr('Melez'), Tr('Klasik'), Tr('3B')], tone: [Tr('Doğal'), Tr('Canlı')],
      zoom: [Tr('Otomatik'), '1x', '2x', '3x', '4x', '5x'],
      hudScale: HUD_SCALES.map(v => Math.round(v * 100) + '%'), meters: [Tr('Gerektiğinde'), Tr('Her Zaman')],
      gpu: this.gpuOpts(),
      gfxPreset: [Tr('Düşük'), Tr('Orta'), Tr('Yüksek'), Tr('Ultra'), Tr('Özel')], hyRes: [Tr('Tam'), Tr('Yarım')], smooth: [Tr('Kapalı'), Tr('Hafif'), Tr('Güçlü')],
      fpsCap: [Tr('Sınırsız'), '144', '120', '60', '30'], shadows: [Tr('Kapalı'), Tr('Düşük'), Tr('Yüksek'), Tr('Ultra')],
      lightN: GFX.LIGHTS.map(String), weather: [Tr('Az'), Tr('Tam')], parts: [Tr('Az'), Tr('Normal'), Tr('Çok')], smoke: [Tr('Az'), Tr('Tam')],
      bright: ['−20%', '−10%', Tr('Normal'), '+10%', '+20%'],
      tkSize: TOUCH_SIZES.map(v => Math.round(v * 100) + '%'),
    };
    // telefonda kol takılı değilken kol ve fare satırları görünmez; dokunmatik ekranı olan her cihazda dokunmatik satırları vardır
    const phone = Touch.avail && G.isMobile() && !Input.pad;
    const TABS = [
      { n: Tr('@ayar|Genel'), g: 'gear', rows: [
        ['lang', 'Dil / Language', 'lang', Tr('Oyunun dili. Menüler, diyaloglar ve bütün metinler hemen değişir.')],
        ['shake', Tr('Ekran Sarsıntısı'), 'bool', Tr('Silah sesi, patlama ve darbelerde kameranın sarsılması. Baş dönmesi yapıyorsa kapat.')],
        ['fps', Tr('FPS Göster'), 'bool', Tr('Ekranın köşesinde saniyedeki kare sayısını ve oyunun kare başına işlemci süresini (ms) gösterir. FPS düşük ama süre kısaysa yük ekran kartındadır.')],
        ['guideNew', Tr('Yeni Hayatta Rehber'), 'bool', Tr('Her yeni hayatın başında, varış sinematiğinden sonra hoş geldin rehberi açılır. Duraklat menüsünden her zaman açabilirsin.')],
      ] },
      { n: Tr('Ses'), g: 'note', rows: [
        ['master', Tr('Ana Ses'), 'vol', Tr('Bütün seslerin genel seviyesi.')],
        ['music', Tr('Müzik'), 'vol', Tr('Saloon piyanosu, menü ve sahne müzikleri.')],
        ['sfx', Tr('Efektler'), 'vol', Tr('Silahlar, adımlar, atlar ve arayüz sesleri.')],
        ['amb', Tr('Ortam Sesleri'), 'vol', Tr('Rüzgâr, yağmur, kuşlar, böcekler ve kasaba uğultusu.')],
        ['voice', Tr('Konuşmalar'), 'vol', Tr('Sinematiklerin ve hikâyedeki kişilerin seslendirmesi.')],
        ['taleVoice', Tr('Uzaktan Gelen Ses'), 'bool', Tr('Hikâyede ara sıra duyulan, senden söz eden ses. Kapatırsan yalnız sinematiklerde ve konuşmalarda duyulur.')],
      ] },
      { n: Tr('Görüntü'), g: 'eye', rows: [
        ...(Platform.canFullscreen === false ? [] : [['fullscreen', Tr('Tam Ekran'), 'fs', Tr('Oyunu tam ekranda ya da pencerede çalıştırır. Tercih kaydedilir; tarayıcıda tam ekrandan çıkmak için Esc tuşunu basılı tut.')]]),
        ['zoom', Tr('Piksel Ölçeği'), 'opt', Tr('Dünyanın kaç kat büyütülerek çizileceği. Otomatik, ekran çözünürlüğüne göre seçer; küçük değer daha geniş bir alan gösterir.')],
        ['hudScale', Tr('Arayüz Boyutu'), 'opt', Tr('Ekrandaki göstergelerin (sağlık halkaları, radar, para ve saat, hedef, silah, bildirimler, altyazı) boyutu. Büyük ekranda büyüt, küçük ekranda küçült.')],
        ['awareMarks', Tr('Fark Edilme Göstergesi'), 'bool', Tr('Haydutların ve aranırken kanun adamlarının başının üstünde, seni sezince dolan amber "?" ve fark edince kırmızı "!" işareti; seni ararken yeniden "?". Kapatınca yalnızca davranışlarından anlarsın.')],
        ['imarks', Tr('Etkileşim Belirteçleri'), 'bool', Tr('Simgeler yürürken azalır, koşarken gizlenir. Kullandığın eylemlerin ipuçları kaybolur. Tekrar görmek için geniş radarı aç. Görevler altın halkalıdır. Bu ayarı kapatırsan sağ alttaki istemler kalır.')],
        ['meters', Tr('Göstergeler'), 'opt', Tr('Gerektiğinde: radarın yayındaki halkalar (sağlık, dayanıklılık, odak ve ihtiyaçlar) doluyken söner; azalınca, değişince, çatışmada, nişan alırken ve genişletilmiş HUD\'da görünür. Her Zaman: hepsi hep ekranda.')],
      ] },
      { n: Tr('Grafik'), g: 'sun', rows: [
        ['gfxPreset', Tr('Hazır Ayar'), 'opt', Tr('Bütün grafik ayarlarını tek seçimle kurar. Düşük: zayıf bilgisayarlar ve tümleşik ekran kartları için; yarım çözünürlükte, gölge, parlama, bulut ve süslemeler kapalı. Orta: yarım çözünürlük, sade gölge ve temel efektler. Yüksek: oyunun tam görünümü. Ultra: daha ince güneş gölgesi ve daha çok parçacık. Aşağıdan tek bir ayarı değiştirince seviye Özel olur.')],
        ['_hDraw', Tr('Çizim'), 'hdr'],
        ['gfx', Tr('Çizim Yöntemi'), 'opt', Tr('3B (varsayılan): dünya üç boyutlu çizilir; fare kamerayı döndürür ve nişanı taşır, radar kamerayla döner. Melez: iki kat piksel ayrıntısı, güneşe göre gölgeler, duvarda duran gece ışıkları, ışıyan pencereler ve fenerler. Klasik: eski düz çizim; zayıf bilgisayarlar için daha hafif. Ekran kartı 3B çizimi desteklemiyorsa oyun Melez çizime (o da açılamazsa Klasik çizime) geçer.')],
        ['hyRes', Tr('Çözünürlük'), 'opt', Tr('Dünyanın ekrana çizildiği yoğunluk. Tam: dünya pikseli başına 2x2 piksel; pikseller daha ince, ışık, gölge ve dış hatlar daha keskin, kamera yarım piksel adımlarla kayar. Yarım: dünya pikseli başına 1 piksel; ekran kartının işi dörtte bire iner, kare sayısı en çok bu ayarla artar.'), 'hy3'],
        ['smooth', Tr('Yumuşatma'), 'opt', Tr('3B görüntünün yumuşaklığı. Hafif: ışık tonları arasında yumuşak geçiş, daha hafif titreşim deseni ve dış hatlar, yumuşak gölge kenarı ve kenar tırtıklarının yumuşatılması; piksel görünümü korunur. Güçlü: tonlar daha akıcı, titreşim ve dış hatlar daha silik, gölge kenarı daha geniş. Kapalı: keskin piksel görünümü (eski çizim).'), 'd3'],
        ['fpsCap', Tr('Kare Hızı Sınırı'), 'opt', Tr('Saniyede en çok kaç kare çizileceği. Sınırsız: ekranın tazeleme hızı kadar. 60\'ı tutturamayan bilgisayarda 30 seçmek, 30 ile 50 arasında dalgalanan kare hızından daha akıcı görünür; dizüstünde pil ve ısı da azalır.')],
        ['gpu', Tr('Ekran Kartı'), 'opt', Tr('Oyunun çizileceği ekran kartı. Otomatik, varsa güçlü (harici) kartı kullanır. Dizüstünde tasarruflu (tümleşik) kart pili uzatır ama kare sayısı düşer.')],
        ['_hLight', Tr('Işık ve Gölge'), 'hdr'],
        ['shadows', Tr('Güneş Gölgeleri'), 'opt', Tr('Binaların, ağaçların ve kayaların güneşe göre düşen gölgesi. Düşük: daha kaba adımlarla, daha ucuz. Ultra: daha ince kenar ve en uzun gölgeler. Kapalı: gölge hesaplanmaz; canlılar yalnızca ayak dibinde küçük bir gölge bırakır.')],
        ['ao', Tr('Ortam Gölgesi'), 'tog', Tr('Duvar diplerinde, köşelerde ve dar aralıklarda hafif kararma. Sahneye derinlik katar.'), 'hy'],
        ['lightN', Tr('Işık Sayısı'), 'opt', Tr('Gece aynı anda hesaplanan en çok ışık sayısı (fener, sokak lambası, pencere, kamp ateşi). Az ışık kalabalık kasabada geceyi hızlandırır; uzaktaki ışıklar söner.')],
        ['lightOcc', Tr('Işığın Duvarda Kesilmesi'), 'tog', Tr('Fener ve lamba ışığı duvarlarda ve binalarda durur, arkası karanlık kalır. Kapalıyken ışık engelleri aşar; gece kasabada ekran kartının işi azalır.'), 'hy'],
        ['bloom', Tr('Parlama'), 'tog', Tr('Ateş, fener ve ışıyan pencerelerin çevresine taşan sıcak ışık hâlesi.')],
        ['_hFx', Tr('Görsel Efektler'), 'hdr'],
        ['clouds', Tr('Bulut Gölgeleri'), 'tog', Tr('Rüzgârla yerde kayan bulut gölgeleri (gündüz, açık ve parçalı havada).')],
        ['weather', Tr('Hava Efektleri'), 'opt', Tr('Yağmur damlaları, kar taneleri, toz ve sudaki yağmur halkalarının yoğunluğu. Az: daha seyrek ve daha hafif.')],
        ['parts', Tr('Parçacıklar'), 'opt', Tr('Toz, kıvılcım, kan, kovan, kıymık ve buhar gibi küçük parçacıkların sayısı. Çok: büyük çatışmalarda ve patlamalarda daha çok parçacık.')],
        ['tracks', Tr('Ayak İzleri'), 'tog', Tr('Kumda, çamurda ve karda kalan ayak, nal ve pati izleri.')],
        ['smoke', Tr('Duman'), 'opt', Tr('Baca, kamp ateşi ve silah dumanının yoğunluğu.')],
        ['sway', Tr('Salınan Bitkiler'), 'tog', Tr('Rüzgârda salınan otlar, sazlar, çiçekler ve çalılar. Kapalıyken yerinde durur (zemine işlenir).')],
        ['ambient', Tr('Çevre Ayrıntıları'), 'tog', Tr('Toz şeytanları, süzülen şahin gölgesi, sıçrayan balıklar, sudaki parıltı ve sonbaharda dökülen yapraklar.')],
        ['_hColor', Tr('Renk'), 'hdr'],
        ['grade', Tr('Renk Derecelendirmesi'), 'tog', Tr('Gün doğumu ve batımında altın, gecenin mavisi, çölün sıcağı, yağmurun griliği gibi saate, havaya ve yöreye göre renk tonları. Sağlık ve zehir gibi durum efektleri her zaman görünür.')],
        ['vignette', Tr('Köşe Karartması'), 'tog', Tr('Ekranın köşelerine doğru hafif kararma.')],
        ['tone', Tr('Görüntü Tonu'), 'opt', Tr('Doğal: gerçeğe yakın, yumuşak renkler ve daha düşük kontrast; uzun oyunda gözü yormaz. Canlı: daha doygun, parlak renkler.')],
        ['bright', Tr('Parlaklık'), 'opt', Tr('Bütün görüntünün parlaklığı. Ekranın karanlıksa ya da gece çok karanlık görünüyorsa artır.')],
      ] },
      { n: Tr('Kontroller'), g: 'pad', rows: [
        ...(Touch.avail ? [
          ...(phone ? [] : [['_hTk', Tr('Dokunmatik'), 'hdr']]),
          ['tkEdit', Tr('Düğmeleri Yerleştir'), 'link', Tr('Ekrandaki düğmeleri ve çubuğu parmağınla sürükleyip elinin rahat ettiği yere koy.')],
          ['tkSize', Tr('Düğme Boyutu'), 'opt', Tr('Ekrandaki düğmelerin ve çubuğun boyutu.')],
          ['tkOp', Tr('Düğme Görünürlüğü'), 'vol', Tr('Düğmelerin ne kadar belirgin duracağı. Azaltınca saydamlaşır, dünya daha rahat görünür; yerleri ve işleri değişmez.')],
          ['tkSens', Tr('Kamera Hızı'), 'vol', Tr('Parmağını sürükleyince kameranın dönme hızı. %50 normaldir.')],
          ['tkLeft', Tr('Solak Düzen'), 'bool', Tr('Düğmeler sola, yürüme çubuğu sağa geçer.')],
          ['tkFix', Tr('Sabit Çubuk'), 'bool', Tr('Kapalıyken çubuk parmağının değdiği yerde belirir. Açıkken hep aynı yerde durur.')],
          ['tkAuto', Tr('Kendiliğinden İlerleme'), 'bool', Tr('Çubuk yarısına iki kez dokununca karakterin ya da atın kendisi ilerler, sen kamerayla yön verirsin. Çubuğa dokununca durur.')],
          ...(navigator.vibrate ? [['tkBuzz', Tr('Titreşim'), 'bool', Tr('Düğmeye basınca ve vurulunca telefon kısa kısa titrer.')]] : []),
        ] : []),
        ...(phone ? [] : [
        ...(Touch.avail ? [['_hPad', Tr('Oyun Kolu ve Fare'), 'hdr']] : []),
        ['padGlyphs', Tr('Kol Simgeleri'), 'opt', Tr('Ekranda gösterilecek oyun kolu tuş simgeleri. Otomatik, bağlı kolu tanır.')],
        ['aimAssist', Tr('Nişan Yardımı (Kol)'), 'opt', Tr('Kolla nişan alırken hedefe kilitlenme gücü. Tam Kilit, nişan tuşuna basınca en yakın hedefe kilitlenir.')],
        ['aimSens', Tr('Nişan Hassasiyeti (Kol)'), 'opt', Tr('Sağ analogla nişan alırken dönüş hızı.')],
        ['d3Sens', Tr('Fare Hassasiyeti (3B Kamera)'), 'vol', Tr('Farenin 3B kamerayı döndürme ve nişanı ileri-geri taşıma hızı. %50 normaldir; azaltınca daha yavaş, artırınca daha hızlı (dört katına kadar).'), 'd3'],
        ]),
        phone ? ['keys', Tr('Düğmeler Ne İşe Yarar'), 'link', Tr('Ekrandaki her düğmenin ve parmak hareketinin anlatımı.')] : ['keys', Tr('Tuş Atamaları'), 'link', Tr('Klavye, fare ve oyun kolu tuşlarını değiştir.')],
      ] },
    ];
    const el = el_('div', 'modal panel settings');
    let m;
    const cur = (k, t) => t === 'fs' ? Platform.isFullscreen() : t === 'lang' ? I18N.lang : k === 'zoom' ? (S.zoom || 0) : S[k];
    const valTxt = (k, t) => {
      const v = cur(k, t);
      if (t === 'vol') return Math.round(v * 100) + '%';
      if (t === 'bool' || t === 'fs' || t === 'tog') return v ? Tr('Açık') : Tr('Kapalı');
      if (t === 'lang') return (I18N.LANGS.find(l => l[0] === v) || I18N.LANGS[0])[1];
      if (t === 'opt') return OPTL[k][v === undefined ? 1 : v];
      return '';
    };
    const control = (k, t) => {
      const v = cur(k, t);
      if (t === 'vol') { const pc = Math.round(v * 100); return `<div class="st-slider" data-slider="${k}"><div class="st-sl-track"><div class="st-sl-fill" style="width:${pc}%"></div><div class="st-sl-knob" style="left:${pc}%"></div></div></div><span class="st-num">${pc}</span>`; }
      if (t === 'bool' || t === 'fs' || t === 'tog') return `<div class="st-tog ${v ? 'on' : ''}"><span>${Tr('Kapalı')}</span><span>${Tr('Açık')}</span><b></b></div>`;
      if (t === 'lang') return `<div class="st-seg">${I18N.LANGS.map(l => `<span class="${l[0] === v ? 'on' : ''}" data-v="${l[0]}">${l[1]}</span>`).join('')}</div>`;
      if (t === 'opt') return `<div class="st-seg">${OPTL[k].map((o, i) => `<span class="${i === (v === undefined ? 1 : v) ? 'on' : ''}" data-v="${i}">${o}</span>`).join('')}</div>`;
      return `<span class="st-link">${Icons.glyph('pad', 'currentColor')} ›</span>`;
    };
    // eski çizimler kapalıyken (GFX.OLD) çizim yöntemi seçilmez, yalnız Melez'e ait satırlar ve çizim etiketleri görünmez
    if (!GFX.OLD) for (const T of TABS) T.rows = T.rows.filter(r => r[0] !== 'gfx' && r[4] !== 'hy').map(r => (r[4] ? r.slice(0, 4) : r));
    // yalnızca Melez (satırın 5. öğesi 'hy') ya da yalnızca 3B çizimde ('d3') etkili ayar: öbür çizimde soluk görünür,
    // yan panel söyler
    const hyOnly = (row) => (row[4] === 'hy' && !G.hybridOn()) || (row[4] === 'd3' && G.settings.gfx !== 2) || (row[4] === 'hy3' && !G.hybridOn() && G.settings.gfx !== 2);
    const side = (row) => {
      const [k, n, t, help] = row;
      const d0 = k === 'lightN' && G.settings.gfx === 2
        ? (I18N.lang === 'en'
          ? 'Target number of lights per area. A lower value divides busy streets into smaller areas. Distant lights stay on at every setting.'
          : 'Her bölge için hedef ışık sayısı. Değeri düşürünce oyun, kalabalık sokakları daha küçük bölgelere ayırır. Uzaktaki ışıklar her ayarda açık kalır.')
        : help;
      const now = G.settings.gfx === 2 ? Tr('Bu ayar yalnızca Melez çizimde etkilidir; şu an 3B çizim kullanılıyor.') : Tr('Bu ayar yalnızca Melez çizimde etkilidir; şu an Klasik çizim kullanılıyor.');
      const d = d0 + (row[4] === 'hy3' ? `<div class="st-hyn">${hyOnly(row) ? Tr('Bu ayar Melez ve 3B çizimde etkilidir; şu an Klasik çizim kullanılıyor.') : Tr('Melez ve 3B çizimde etkilidir.')}</div>` : row[4] === 'hy' ? `<div class="st-hyn">${hyOnly(row) ? now : Tr('Yalnızca Melez çizimde etkilidir.')}</div>` : row[4] === 'd3' ? `<div class="st-hyn">${hyOnly(row) ? Tr('Bu ayar yalnızca 3B çizimde etkilidir; Çizim Yöntemi şu an 3B değil.') : Tr('Yalnızca 3B çizimde etkilidir.')}</div>` : '');
      const T = TABS[m.tab];
      return `<div class="st-side-ic">${Icons.glyph(T.g, '#c9a45c')}</div><div class="ps-t">${n}</div>${t !== 'link' ? `<div class="st-side-v">${valTxt(k, t)}</div>` : ''}<div class="ps-d st-desc">${d}</div>${k === 'gpu' ? this.gpuSide() : ''}${k in DEF ? `<div class="st-def">${Tr`Varsayılan:`} ${t === 'vol' ? Math.round(DEF[k] * 100) + '%' : t === 'bool' || t === 'tog' ? (DEF[k] ? Tr('Açık') : Tr('Kapalı')) : OPTL[k][DEF[k]]}</div>` : ''}`;
    };
    const change = (k, t, d, direct) => {
      if (t === 'lang') {
        const L = I18N.LANGS, i = L.findIndex(l => l[0] === I18N.lang);
        S.lang = direct !== undefined ? direct : L[(i + d + L.length) % L.length][0];
        if (S.lang === I18N.lang) return;
        I18N.setLang(S.lang); G.saveSettings(); Audio_.ui('move');
        this.relocalize(m.tab, 'lang');
        return;
      }
      if (t === 'fs') { G.setFullscreenPref(direct !== undefined ? direct : !Platform.isFullscreen()); setTimeout(() => { if (m.alive) render(); }, 250); return; }
      if (k === 'gpu') {
        const v = direct !== undefined ? direct : ((S.gpu || 0) + d + 3) % 3;
        if (v === (S.gpu || 0)) return;
        S.gpu = v; this.gpuAsk = true;
        G.saveSettings(); Audio_.ui('move');
        gpuLoad(); render();   // tarayıcıda kart hemen değişir: kullanılan kart yeniden algılanır
        return;
      }
      if (t === 'link') { G.saveSettings(); if (k === 'tkEdit') Touch.editOpen(() => { if (m.alive) render(); }); else this.openControls(); return; }
      if (t === 'vol') S[k] = clamp(direct !== undefined ? direct : Math.round((S[k] + d * 0.05) * 20) / 20, 0, 1);
      else if (t === 'bool') S[k] = direct !== undefined ? direct : !S[k];
      else if (t === 'tog') S[k] = direct !== undefined ? (direct ? 1 : 0) : (S[k] ? 0 : 1);
      // hazır seviye: ←/→ dört seviye arasında döner (Özel'den sağa Düşük, sola Ultra); Özel yalnızca tıklanarak seçilir
      else if (k === 'gfxPreset' && direct === undefined) { const c = S.gfxPreset; S.gfxPreset = c >= GFX.CUSTOM ? (d > 0 ? 0 : GFX.CUSTOM - 1) : (c + d + GFX.CUSTOM) % GFX.CUSTOM; }
      else if (t === 'opt') { const n = OPTL[k].length; S[k] = direct !== undefined ? direct : ((S[k] === undefined ? 1 : S[k]) + d + n) % n; }
      if (k === 'gfx') S.gfxAuto = false;   // çizim yöntemini oyuncu seçti: 3B açılamazsa bildirilir
      if (k === 'gfx' || k === 'gfxPreset' || k === 'fpsCap' || GFX_KEYS.includes(k)) S.gfxMobile = false;   // grafiği oyuncu seçti: telefonun kare hızı bekçisi (G.perfWatch) kapanır
      // hazır seviye seçilince bütün grafik ayarları kurulur (Özel seçilirse değerler kalır); tek ayar değişince seviye yeniden bulunur
      if (k === 'gfxPreset') GFX.apply(S, S.gfxPreset);
      else if (GFX_KEYS.includes(k)) S.gfxPreset = GFX.presetOf(S);
      G.applySettings();
      if (t === 'vol') Audio_.ui('move');
      render();
    };
    // ekran kartları arka planda algılanır; sonuç gelince yalnızca kart satırı ve (odaktaysa) yan panel yenilenir
    const gpuLoad = () => {
      if (this.gpuDet || this.gpuDetP) return;
      const P = this.gpuDetP = Platform.gpuDetect(G.gpuPower()).catch(() => ({ cards: [], active: null, soft: true })).then(r => {
        if (this.gpuDetP !== P) return;
        this.gpuDet = r; this.gpuDetP = null;
        if (!m.alive) return;
        OPTL.gpu = this.gpuOpts();
        const row = $('.st-row[data-k="gpu"]', el);
        if (row) row.querySelector('.st-ctl').innerHTML = control('gpu', 'opt');
        const sd = $('.st-side', el);
        if (sd && m.focusEl && m.focusEl.dataset.k === 'gpu') sd.innerHTML = side(m.focusEl._row);
      });
    };
    const render = () => {
      const T = TABS[m.tab];
      OPTL.gpu = this.gpuOpts();
      const fk = m.focusEl ? m.focusEl.dataset.k : focusKey;
      el.innerHTML = `<div class="p-head st-head"><div class="p-title">${Tr`Ayarlar`}</div></div>
        <div class="p-tabs st-tabs">${Input.glyph('tabL')}${TABS.map((x, i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${Icons.glyph(x.g, 'currentColor')}${x.n}</span>`).join('')}${Input.glyph('tabR')}</div>
        <div class="p-body st-body"><div class="p-list scroll st-list">${T.rows.map(r => r[2] === 'hdr' ? `<div class="st-hdr">${r[1]}</div>` : `<div class="p-item nav st-row${hyOnly(r) ? ' st-dim' : ''}" data-k="${r[0]}" data-t="${r[2]}" ${r[2] !== 'link' ? 'data-lr' : ''}><span class="pi-l">${r[1]}${r[4] === 'hy' ? `<i class="st-tag">${Tr('Melez')}</i>` : r[4] === 'd3' ? `<i class="st-tag">${Tr('3B')}</i>` : r[4] === 'hy3' ? `<i class="st-tag">${Tr('Melez')}</i><i class="st-tag">${Tr('3B')}</i>` : ''}</span><span class="st-ctl">${control(r[0], r[2])}</span></div>`).join('')}</div><div class="p-side st-side"></div></div>
        <div class="p-foot st-foot"><span class="st-hint">${Tr`${Input.glyph('left')}${Input.glyph('right')} Değiştir &nbsp; ${Input.glyph('tabL')}${Input.glyph('tabR')} Sekme`}</span>
          <span class="st-btns"><button class="st-btn nav" data-act="reset">${Input.glyph('alt')} ${Tr`Sekmeyi Varsayılana Döndür`}</button><button class="st-btn nav pref" data-act="close">${Input.glyph('back')} ${Tr`Kaydet ve Kapat`}</button></span></div>`;
      $('[data-act="close"]', el).onclick = () => { Audio_.ui('ok'); m.onBack(); };
      $('[data-act="reset"]', el).onclick = () => m.opts.onAlt(m);
      this.tabsInView(el);
      // ses kaydırıcıları: tıkla ya da sürükle; sürüklerken yalnızca ses ve görüntü güncellenir
      $$('[data-slider]', el).forEach(sl => {
        const k = sl.dataset.slider, row = sl.closest('.st-row');
        const apply = (v) => {
          if (v === S[k]) return;
          S[k] = v; Object.assign(Audio_.vol, { master: S.master, music: S.music, sfx: S.sfx, amb: S.amb, voice: S.voice }); Audio_.applyVolumes();
          const pc = Math.round(v * 100);
          sl.querySelector('.st-sl-fill').style.width = pc + '%'; sl.querySelector('.st-sl-knob').style.left = pc + '%';
          row.querySelector('.st-num').textContent = pc;
          const sv = $('.st-side-v', el); if (sv && m.focusEl === row) sv.textContent = pc + '%';
          if (!sl._tickT || performance.now() - sl._tickT > 70) { sl._tickT = performance.now(); Audio_.ui('move'); }
        };
        if ((Touch.on || G.isMobile()) && k !== 'd3Sens') {
          // Parmağı oyun izler: çubuğun her yerine dokunulur ya da sürüklenir. Tarayıcının kendi kaydırıcısı iPhone'da çubuğa
          // dokunmayı saymaz, bir kez dokunulan topuzunu da bir daha sürükletmez (WebKit 266283); burada yalnız klavye ve ekran okuyucu içindir
          const ctl = sl.parentElement, label = row.querySelector('.pi-l').textContent;
          row.classList.add('st-touch-vol');
          const range = document.createElement('input');
          range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '5';
          range.value = Math.round(S[k] * 100);
          range.setAttribute('aria-label', label);
          sl.appendChild(range);
          const update = () => {
            if (m.focusEl !== row) m.setFocus(row, true);
            apply(range.valueAsNumber / 100);
          };
          range.oninput = update;
          range.onchange = () => { update(); G.saveSettings(); };
          let d = null;   // dokunan parmak
          const at = (x) => { const r = sl.querySelector('.st-sl-track').getBoundingClientRect(); if (r.width) { range.value = clamp(Math.round((x - r.left) / r.width * 20) * 5, 0, 100); update(); } };
          sl.onpointerdown = (e) => { if (d && !e.isPrimary) return; d = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; try { sl.setPointerCapture(e.pointerId); } catch (_) {} };
          sl.onpointermove = (e) => {
            if (!d || e.pointerId !== d.id || (!d.on && Math.abs(e.clientX - d.x) < 4)) return;
            d.on = true; sl.classList.add('drag'); at(e.clientX);
          };
          // liste kaydırılırsa (pointercancel) değer değişmez
          const end = (e) => { if (!d || e.pointerId !== d.id) return; const q = d; d = null; sl.classList.remove('drag'); if (e.type === 'pointerup') at(e.clientX); else if (!q.on) return; G.saveSettings(); };
          sl.onpointerup = sl.onpointercancel = end;
          for (const d of [-1, 1]) {
            const b = el_('button', 'st-step', d < 0 ? '−' : '+');
            b.type = 'button';
            b.setAttribute('aria-label', label + (d < 0 ? ' −5%' : ' +5%'));
            b.onclick = (e) => {
              e.stopPropagation();
              range.value = clamp(range.valueAsNumber + d * 5, 0, 100);
              update(); G.saveSettings();
            };
            ctl.insertBefore(b, d < 0 ? sl : ctl.querySelector('.st-num'));
          }
          return;
        }
        const set = (cx) => {
          const r = sl.querySelector('.st-sl-track').getBoundingClientRect();
          if (r.width) apply(clamp(Math.round((cx - r.left) / r.width * 20) / 20, 0, 1));
        };
        sl.onpointerdown = (e) => {
          e.preventDefault(); e.stopPropagation();
          if (m.focusEl !== row) m.setFocus(row, true);
          sl.classList.add('drag'); set(e.clientX);
          try { sl.setPointerCapture(e.pointerId); } catch (_) {}
          sl.onpointermove = (ev) => set(ev.clientX);
          sl.onpointerup = sl.onpointercancel = () => { sl.classList.remove('drag'); sl.onpointermove = null; G.saveSettings(); };
        };
        sl.onclick = (e) => e.stopPropagation();
      });
      $$('.tab', el).forEach(n => (n.onclick = () => { m.tab = +n.dataset.tab; m.focusEl = null; focusKey = null; render(); }));
      $$('.st-row', el).forEach(n => {
        const k = n.dataset.k, t = n.dataset.t, row = T.rows.find(r => r[0] === k);
        n._lr = (d) => change(k, t, d);
        n._row = row;
        n.onclick = (e) => {
          const seg = e.target.closest('[data-v]');
          if (seg) change(k, t, 0, t === 'lang' ? seg.dataset.v : +seg.dataset.v);
          else if (t !== 'vol') change(k, t, 1);
        };
        n.onmouseenter = () => { if (m.focusEl !== n) m.setFocus(n, true); };
      });
      const target = $$('.st-row', el).find(n => n.dataset.k === fk) || $('.st-row', el);
      m.focusEl = null;
      m.setFocus(target, true);
    };
    m = this.makeModal(el, {
      onBack: () => { G.saveSettings(); this.pop(); this.gpuRestartAsk(); },
      onTab: (d) => { m.tab = (m.tab + d + TABS.length) % TABS.length; m.focusEl = null; focusKey = null; render(); Audio_.ui('move'); },
      onAlt: () => {
        const g0 = S.gpu || 0;
        for (const r of TABS[m.tab].rows) if (r[0] in DEF) S[r[0]] = DEF[r[0]];
        if (TABS[m.tab].rows.some(r => r[0] === 'tkEdit')) S.tkPos = null;
        if (TABS[m.tab].rows.some(r => r[0] === 'gfx')) S.gfxAuto = true;   // varsayılan 3B: açılamazsa sessizce Melez
        if ((S.gpu || 0) !== g0) this.gpuAsk = true;
        G.applySettings(); G.saveSettings(); gpuLoad(); render(); this.feed(Tr('Bu sekmedeki ayarlar varsayılana döndü.'));
      },
      onFocus: (n) => { const sd = $('.st-side', el); if (sd && n._row) sd.innerHTML = side(n._row); },
    });
    m.tab = tab;
    render();
    this.push(m);
    gpuLoad();
    return m;
  },
  /* ---- Ekran kartı (Ayarlar → Görüntü) ----
     Seçenekler: Otomatik, güçlü kart, tasarruflu kart; iki kart bulunduysa adlarıyla. */
  gpuDet: null, gpuDetP: null, gpuAsk: false,
  gpuOpts() {
    const D = this.gpuDet, hi = D && D.cards.find(c => c.role === 'high'), lo = D && D.cards.find(c => c.role === 'low');
    return [Tr('Otomatik'), hi ? hi.short : Tr('Güçlü kart'), lo ? lo.short : Tr('Tasarruflu kart')];
  },
  /* Yan panel: kullanılan kart, bulunan kartlar ve gerekirse ne yapılacağı */
  gpuSide() {
    const D = this.gpuDet;
    if (!D) return `<div class="st-gpu">${Tr('Ekran kartları algılanıyor…')}</div>`;
    const launch = Platform.gpuLaunch, pending = !!launch && G.gpuPref() !== launch, info = D.info || {};
    const role = (c) => c.role === 'high' ? Tr('güçlü') : c.role === 'low' ? Tr('tasarruflu') : '';
    const L = [`${Tr('Kullanılan:')} <b>${D.soft || !D.active ? Tr('yok (yazılım çizimi)') : escapeHtml(D.active)}</b>`];
    if (D.cards.length) {
      const ord = { high: 0, only: 1, low: 3 }, cards = [...D.cards].sort((a, b) => (ord[a.role] ?? 2) - (ord[b.role] ?? 2));
      L.push(D.cards.length > 1 ? Tr('Bulunan kartlar:') : Tr('Bulunan kart:'));
      for (const c of cards) L.push(`· ${escapeHtml(c.name)}${role(c) ? ` <i>— ${role(c)}</i>` : ''}`);
    }
    const N = [];
    if (pending) N.push(Tr('Seçim oyun yeniden açılınca geçerli olur.'));
    if (D.cards.length === 1) N.push(Tr('Tek ekran kartı bulundu; seçim fark etmez.'));
    if (info.envBad) N.push(info.env && info.env.length ? Tr('Güçlü kart bu açılışta başlatılamadı; bir sonraki açılışta sistemin kartı kullanılacak.') : Tr('Güçlü kart daha önce başlatılamadığı için sistemin kartı kullanılıyor.'));
    // istenen kart kullanılmıyor: sistemine göre elle seçme yolu
    const want = launch || G.gpuPref(), act = D.cards.find(c => c.active);
    if (!pending && !D.soft && act && (want === 'low' ? act.role === 'high' : act.role === 'low')) {
      const pf = Platform.native && Platform.native.platform;
      N.push(pf === 'win32' ? Tr('Seçilen kart kullanılamadı. Windows Ayarlar → Sistem → Ekran → Grafik bölümünden oyuna kartı elle atayabilirsin.')
        : pf === 'linux' ? Tr("Seçilen kart kullanılamadı. Steam'de oyunun Başlatma Seçenekleri'ne prime-run %command% yazmayı dene.")
        : Tr('Seçilen kart kullanılamadı; sistem ya da tarayıcı başka kartı seçti.'));
    }
    if (!launch && D.cards.length !== 1) N.push(Tr('Tarayıcı bu seçimi her zaman uygulamayabilir.'));
    if (!GFX.OLD && G.settings.gfx !== 2) N.push(Tr('Ekran kartı 3B çizimi açamadı; oyun yedek çizimle sürüyor. Ekran kartı sürücüsünü güncellemek sorunu çözebilir.'));
    if (GFX.OLD && D.soft && !G.hybridOn()) N.push(Tr('Ekran kartı kullanılamadığı için Melez çizim kapalı.'));
    return `<div class="st-gpu">${L.map(x => `<div>${x}</div>`).join('')}${N.map(x => `<div class="st-gpu-n">${x}</div>`).join('')}</div>`;
  },
  /* Masaüstünde kart değiştiyse ayarlardan çıkarken sorulur: kaydedip yeniden başlat (Steam'de kapat; Steam'den açılır) */
  gpuRestartAsk() {
    const launch = Platform.gpuLaunch;
    if (!this.gpuAsk) return;
    this.gpuAsk = false;
    if (!launch || G.gpuPref() === launch) return;
    const quit = Platform.steam || !Platform.canRelaunch;
    this.confirm(Tr('Ekran Kartı'), Tr('Yeni ekran kartı oyun yeniden açılınca kullanılır.') + ' ' + (quit ? Tr('Oyun kaydedilip kapatılsın mı?') : Tr('Oyun kaydedilip yeniden başlatılsın mı?')),
      () => { if (G.state === 'play') G.saveGame(true); if (quit) Platform.quit(); else Platform.relaunch(); }, Tr('Sonra'), quit ? Tr('Kaydet ve Çık') : Tr('Yeniden Başlat'));
  },
  /* Dil değişince açık menüleri yeni dilde yeniden kur (ayarlar dil satırında açık kalır) */
  relocalize(tab = 0, key = 'lang') {
    if (G.state === 'menu') this.showMainMenu();
    else { this.closeAll(); this.openPause(); }
    this.openSettings(tab, key);
  },

  /* ================= BİNALAR ================= */
  openBuilding(b) {
    const d = b.def, P = G.player;
    const svc = d.svc;
    const sub = TOWNS.find(t => t.id === b.town);
    this.menu({
      title: b.name, sub: () => Tr`${sub ? sub.n + ' • ' : ''}${G.timeStr()}`, wallet: true, cls: 'building',
      build: () => {
        const it = [];
        const closed = !G.shopHours(b), oz = G.bizOf(b);
        if (closed && oz && !b.shut) return this.bizItems(b, oz);   // kapalı kendi dükkânın: kasa, defter, açma
        if (closed) {
          it.push({ html: `<p class="closed">${G.shopNotice(b)}</p>` });
          if (G.insideB === b && G.closingForGuest(b))
            it.push({ label: Tr('Dışarı Çık'), fn: () => { this.closeAll(); G.leaveShop(b); } });
          else if (!b.enter && svc.includes('rob') && !G.bizOf(b))
            it.push({ label: Tr('Kapıyı Kır ve Soy'), icon: '🔫', fn: () => this.robStore(b, true) });
          return it;
        }
        if (P.masked && b.type !== 'fence') {
          it.push({ html: `<p class="closed">${b.type === 'sheriff' ? Tr('"Maskeyle şerif ofisine mi giriyorsun? Çıkar onu, hemen!"') : b.type === 'bank' ? Tr('"Maskeli müşteriye hizmet yok. Çıkar onu ya da defol."') : Tr('"Maskeni çıkar, yoksa sana hizmet etmem."')}</p>` });
          it.push({ icon: '🎭', label: Tr('Maskeyi Çıkar'), fn: () => G.toggleMask(null, true) });
          if (svc.includes('rob')) it.push({ icon: '🔫', label: Tr('Dükkanı Soy'), cls: 'danger', fn: () => this.robStore(b) });
          if (svc.includes('robbank')) it.push({ icon: '💣', label: Tr('Bankayı Soy'), cls: 'danger', fn: () => this.robBank(b) });
          return it;
        }
        // sıra: hikâye adımı, hizmetler (menü günlük işle açılır), işletme (toptan mal, satın alma), kanunsuz işler.
        // Kendi işletmende önce işletme kartı ve kasa gelir. Çıkış satırı yok: alttaki Kapat düğmesi, köşedeki ✕, Geri
        // tuşu ve sağ tık çıkar
        for (const a of G.taleBldgActs(b)) it.push({ icon: '✒', label: a.n, fn: () => { this.closeAll(); a.fn(); } });   // hikâye (js/tale.js)
        const z = G.bizOf(b), svcIt = [], crime = [], trade = [];
        for (const s of svc) {
          if (s === 'rob' || s === 'robbank') { if (!z) crime.push(...this.svcItems(b, s)); }
          else svcIt.push(...this.svcItems(b, s));
        }
        if (b.type !== 'sheriff' && !svc.includes('property') && G.deedAt(b)) svcIt.push({ icon: '📜', label: Tr('Tapu İşleri'), right: '', fn: () => this.openDeeds(b) });   // şerifi de olmayan kasabada
        // toptan mal ilk işletmeden sonra satılır; eline geçen sandığı satmak her zaman açık (js/unlocks.js)
        if (G.goodsAt(b).length && (z || G.unlocked('trade'))) trade.push({ icon: '📦', label: G.bizOf(b) ? Tr('Depodan Mal Al') : Tr('Toptan Mal Al'), fn: () => this.openGoods(b) });
        else if (!z && G.cratesNear(b).some(c => G.goodsBuyer(b, c.g))) trade.push({ icon: '📦', label: Tr('Toptan Mal Sat'), fn: () => this.openGoods(b) });
        const cn = G.conAt(b);
        if (cn) it.push({ icon: Icons.glyph('scroll', '#f0cc60'), label: Tr`Siparişi Teslim Et: ${GOODS[cn.g].n} (${cn.done}/${cn.n})`, fn: () => G.conDeliver(cn, b) });
        if (z) it.push(...this.bizItems(b, z), ...trade);
        else if (G.bizForSale(b)) trade.push({ icon: '📜', label: G.bizDistress(b) ? Tr('Bu İşletmeyi Ucuza Satın Al') : Tr('Bu İşletmeyi Satın Al'), right: fmtMoney(G.bizPrice(b)), fn: () => this.confirmBuyBiz(b) });
        else if (G.bizOfferable(b) && G.unlocked('rivals')) { const why = G.bizOfferWhy(b); trade.push({ icon: '💰', label: Tr('Satın Alma Teklifi Yap'), right: fmtMoney(G.bizOfferPrice(b)), disabled: !!why, why, fn: () => this.confirmBuyBiz(b, true) }); }
        const grouped = !!z || trade.length > 0 || crime.length > 0;   // tek bölüm varsa başlık gereksiz
        if (svcIt.length) { if (grouped) it.push({ header: Tr('Hizmetler') }); it.push(...svcIt); }
        if (!z && trade.length) it.push({ header: Tr('İşletme') }, ...trade);
        if (crime.length) it.push({ header: Tr('Kanunsuz') }, ...crime);
        return it;
      },
    });
  },
  /* Bir bina hizmetinin menü öğeleri (bina menüsü ve iç mekân eşyaları ortak kullanır) */
  svcItems(b, s) {
    const d = b.def, P = G.player, it = [];
    switch (s) {
      case 'shop': {
        it.push({ icon: '🛒', label: Tr('Alışveriş'), qn: ['buy', 'sell', 'drink'], fn: () => this.openShop(d.shop, b.name) });
        if (b.type === 'docks') it.push(Harbor.offer(b));
        const L = G.sellables(d.shop);
        if (L.length) it.push({ icon: '🦌', qe: ['sell', { carried: L.length }], label: Tr`Getirdiğin Avı Sat (${L.length})`, right: fmtMoney(L.reduce((a, c) => a + G.loadValue(c.e, d.shop), 0)), fn: () => { G.sellCarried(d.shop); this.pop(); } });
        break;
      }
      case 'meal': it.push({ icon: '🍲', qe: ['eat', 'meal'], label: Tr('Sıcak Yemek Ye'), right: fmtMoney(0.5 * G.priceMul(true)), fn: () => { if (G.spend(0.5 * G.priceMul(true))) { this.closeAll(); Juice.act(P, 'eat'); P.hunger = Math.min(100, P.hunger + 60); P.thirst = Math.min(100, P.thirst + 25); P.hp = Math.min(P.maxHp, P.hp + 20); P.warmBuff = 120; G.stat('eaten', 1); this.feed(Tr('🍲 Doyasıya yedin.')); G.advanceClock(20); G.qEvent('eat', 'meal'); } } });
        it.push({ icon: '🥃', qe: ['drink', 'whiskey'], label: Tr('Bir Viski İç'), right: fmtMoney(0.2), fn: () => { if (G.spend(0.2)) { this.closeAll(); P.addItem('whiskey', 1, true); G.consume('whiskey'); G.qEvent('drink', 'whiskey'); } } }); break;
      case 'poker': it.push({ icon: '♠', label: Tr('Poker Oyna'), fn: () => this.openPoker(b) }); break;
      case 'blackjack': it.push({ icon: '🃏', label: Tr('Yirmi Bir Oyna'), fn: () => this.openBlackjack() }); break;
      case 'arm': it.push({ icon: '💪', label: Tr('Bilek Güreşi (25¢ bahis)'), fn: () => this.openArmWrestle() }); break;
      case 'rumor': it.push({ icon: '👂', qe: ['rumor'], label: Tr('Söylenti Dinle'), right: fmtMoney(SVC.rumor), fn: () => this.rumor() }); break;
      // efsaneler ve posttan zanaat (js/legends.js)
      case 'tales': it.push({ icon: '👂', label: b.type === 'docks' ? Tr('Balıkçı Efsanelerini Dinle') : Tr('Av Efsanelerini Sor'), right: fmtMoney(SVC.tales), fn: () => this.legendTales(b.type === 'docks' ? 'fish' : 'beast') }); break;
      case 'order': case 'saddle': {
        if (!G.unlocked('post')) break;
        const rd = G.orders.filter(o => G.orderHere(o, b) && G.orderReady(o)).length;
        it.push({ icon: s === 'order' ? '👔' : '🐴', label: s === 'order' ? Tr('Postundan Diktir') : Tr('Saraç: Eyerini Büyüt'), right: rd ? Tr`${rd} sipariş hazır` : '', cls: rd ? 'pref' : '', fn: () => (s === 'order' ? this.openTailor(b) : this.openSaddler(b)) });
        break;
      }
      // tanınmış birine iş arayan silahşorlar görünür; tutmak için nüfuzlu olmak gerekir (js/guards.js)
      case 'guards': if (G.guards.length || G.infLv(G.influence()) >= 1) it.push({ icon: '🛡', label: Tr('Koruma Tut'), right: G.guardMax() ? `${G.guards.length}/${G.guardMax()}` : '', fn: () => this.openGuards(b) }); break;
      case 'rob': if (!G.bizOf(b)) it.push({ icon: '🔫', label: Tr('Dükkanı Soy'), cls: 'danger', fn: () => this.robStore(b) }); break;
      case 'news': it.push({ icon: '📰', label: Tr('Gazete Oku'), right: fmtMoney(0.1), fn: () => this.readNews() }); break;
      case 'room': {
        if (!isHotel2(b)) { it.push({ icon: '🛏', label: Tr('Oda Tut ve Uyu'), right: fmtMoney(SVC.room * G.priceMul(true)), fn: () => this.openSleep('hotel', SVC.room * G.priceMul(true)) }); break; }
        // iki katlı otel: oda kiralanır, uyumak için üst kattaki odaya çıkılır (otel senin işletmense ücretsiz)
        const k = G.hotelRoom(b);
        if (k >= 0) it.push({ icon: '🔑', label: Tr`Odan: ${k + 1} Numara`, right: Tr`${Math.max(1, Math.ceil((G.hotelRent.until - G.clock) / 60))} sa`, fn: () => this.feed(Tr`🔑 ${k + 1} numaralı oda senin. Merdivenden üst kata çık.`) });
        else it.push({ icon: '🔑', label: Tr('Oda Kirala'), right: G.bizOf(b) ? Tr('Ücretsiz') : fmtMoney(SVC.room * G.priceMul(true)), fn: () => G.rentRoom(b) });
        break;
      }
      case 'bath':
        if (downPlan(b)) {   // otel: banyolar bodrumda (js/hotel.js)
          const k = G.bathRoom(b);
          it.push({ icon: '🛁', label: k >= 0 ? Tr`Banyon: ${k + 1} Numara` : Tr('Banyo Tut'), right: k >= 0 ? Tr('Bodrumda') : G.bizOf(b) ? Tr('Ücretsiz') : fmtMoney(SVC.bath), fn: () => { if (G.rentBath(b)) this.closeAll(); } });
          break;
        }
        it.push({ icon: '🛁', label: Tr('Sıcak Banyo'), right: fmtMoney(SVC.bath), fn: () => { if (G.spend(SVC.bath)) { this.closeAll(); Juice.act(P, 'rinse'); P.clean = 100; P.warmBuff = 60; this.feed(Tr('🛁 Tertemiz oldun. Kokun bile değişti.')); G.advanceClock(30); } } }); break;
      case 'heal': { const c = SVC.heal * (G.hasPerk('saint') ? 0.5 : 1) * G.taleHeal(); it.push({ icon: '✚', label: Tr('Tedavi Ol (Sağlık, hastalık, zehir)'), right: fmtMoney(c), fn: () => { if (G.taleCover(c) || G.spend(c)) { P.hp = P.maxHp; P.sick = 0; P.poison = 0; this.feed(Tr('✚ Doktor seni muayene edip tedavi etti.')); G.advanceClock(30); } } }); break; }
      case 'bounty':
        if (G.deedAt(b)) it.push({ icon: '📜', label: Tr('Tapu İşleri'), right: '', fn: () => this.openDeeds(b) });   // tapu dairesi olmayan kasabada şerif bakar
        // aranırken masada teslim olunur (ceza ya da hapis); aranmıyorsan başındaki ödül doğrudan ödenir
        if (G.law.level > 0 && G.suspect()) it.push({ icon: '⚖', label: Tr('Teslim Ol'), right: fmtMoney(G.law.bounty + (G.law.maskBounty || 0)), fn: () => G.turnIn(b) });
        else if (G.law.bounty > 0) it.push({ icon: '⚖', label: Tr('Başındaki Ödülü Öde'), right: fmtMoney(G.law.bounty), fn: () => G.payBounty() });
        // nüfuzluysan şerifle anlaşıp dosyayı kapatabilirsin (js/influence.js)
        if ((G.law.level > 0 && G.suspect()) || G.law.bounty > 0) {
          const bt = G.bizTown(b.town), cop = G.officeCop(b), why = G.bribeWhy(bt), pr = G.bribePrice(bt);
          if (G.infLv(G.influence(bt)) >= 1 && !(cop && cop.bribeTried)) it.push({ icon: '💰', label: Tr('Dosyayı Kapat (Rüşvet)'), right: fmtMoney(pr), disabled: !!why || P.money < pr, why: why || Tr('Yeterli paran yok.'), fn: () => { if (G.bribeLaw(cop, bt) === 'honest') this.closeAll(); } });
        }
        // nüfuzluysan şerifi maaşa bağlayabilirsin; anlaşma sürerken maaşı kesebilirsin (js/influence.js)
        {
          const bt = G.bizTown(b.town), cop = G.officeCop(b);
          if (G.onPay(bt)) it.push({ icon: '🤝', label: Tr('Şerifin Maaşını Kes'), right: Tr`${fmtMoney(G.infl.pay[bt.id].w)}/gün`, fn: () => this.confirm(Tr('Şerifin Maaşını Kes'), Tr('Anlaşma biter; küsen şerif ağzından laf kaçırabilir.'), () => { G.payEnd(bt, 'cut'); if (cop) cop.say(pick(LINES.payCut), 2.5); }) });
          else if (bt && G.infLv(G.influence(bt)) >= 1 && !(cop && cop.bribeTried)) {
            const w = G.sheriffWage(bt), up = w * PAYROLL.sign, why = G.payWhy(bt);
            it.push({ icon: '🤝', label: Tr('Şerifi Maaşa Bağla'), right: Tr`${fmtMoney(up)} + ${fmtMoney(w)}/gün`, disabled: !!why || P.money < up, why: why || Tr('Yeterli paran yok.'), fn: () => { if (G.payOffer(cop, bt) === 'honest') this.closeAll(); } });
          }
        }
        if (G.activeBounty && G.activeBounty.done) it.push({ icon: '💰', label: Tr('Ödül Avı Ödülünü Al'), right: fmtMoney(G.activeBounty.reward), fn: () => { G.earn(G.activeBounty.reward, Tr('Ödül avı')); G.addHonor(3); G.activeBounty = null; } });
        // omuzda ya da kapıdaki atın eyerinde getirilen suçlular
        for (const c of G.carriedAll()) if (c.e.kind === 'npc' && G.wantedValue(c.e)) it.push({ icon: '⚖', label: Tr`Teslim Et: ${c.e.name} ${c.e.dead ? Tr('(ölü)') : Tr('(canlı)')}`, right: fmtMoney(G.wantedValue(c.e)), fn: () => { G.deliverToSheriff(c); this.pop(); } });
        break;
      case 'board': it.push({ icon: '📜', qe: ['board'], label: Tr('Ödül İlanları'), fn: () => { this.openBountyBoard(); G.qEvent('board'); } }); break;
      case 'horses': it.push({ icon: '🐴', qn: 'horse', label: Tr('At Satın Al'), fn: () => this.openHorseShop(b) }); if (G.stable.length) it.push({ icon: '🏇', label: Tr('Ahırdaki Atların'), fn: () => this.openStable(b) });
        if (!G.myWagon) it.push({ icon: '📦', label: Tr('Yük Arabası Satın Al'), right: fmtMoney(WAGON_PRICE * G.priceMul(true)), fn: () => { G.buyWagon(b); this.pop(); } });
        else it.push({ icon: '📦', label: Tr('Arabanı Buraya Getirt'), right: fmtMoney(SVC.fetchWagon), fn: () => G.fetchWagon(b) });
        // motor çağında ahır otomobil de satar
        if (G.year >= CAR_YEAR) {
          if (!G.myCar) it.push({ icon: '🚗', label: Tr('Otomobil Satın Al'), right: fmtMoney(CAR_PRICE * G.priceMul(true)), fn: () => { G.buyCar(b); this.pop(); } });
          else it.push({ icon: '🚗', label: Tr('Otomobilini Buraya Getirt'), right: fmtMoney(SVC.fetchWagon), fn: () => G.fetchCar(b) });
        }
        it.push(...this.coachItems(b));
        break;
      case 'horsecare': if (G.horse && !G.horse.dead) it.push({ icon: '🧽', label: Tr`${G.horse.name}'i Tımar Ettir`, right: fmtMoney(SVC.horsecare), fn: () => { if (dist(G.horse.x, G.horse.y, P.x, P.y) > 200) { this.feed(Tr('Atın burada değil.'), 'warn'); return; } if (G.spend(SVC.horsecare)) { G.horse.hp = G.horse.maxHp; G.horse.sta = G.horse.maxSta; G.horse.addBond(5); this.feed(Tr`🐴 ${G.horse.name} tımar edildi.`); } } }); break;
      case 'bank': it.push({ icon: '🏦', qn: 'deposit', label: Tr('Banka İşlemleri'), right: fmtMoney(G.bank), fn: () => this.openBank() }); break;
      case 'robbank': if (!G.bizOf(b)) it.push({ icon: '💣', label: Tr('Bankayı Soy'), cls: 'danger', fn: () => this.robBank(b) }); break;
      case 'train': it.push({ icon: '🚂', label: Tr('Tren Bileti Al'), fn: () => this.openTrain(b) }); break;
      case 'stage': it.push({ icon: '🐴', label: Tr('Posta Arabası Bileti'), fn: () => this.openStage(b) }); if (G.haulers.length || G.unlocked('trade')) it.push({ icon: '📦', label: G.haulers.length ? Tr`Nakliyeciler (${G.haulers.length}/${G.haulMax()})` : Tr('Nakliyeci Tut'), fn: () => this.openHaulers(b) }); if (b.type === 'post') it.push(...this.coachItems(b)); break;
      case 'donate': it.push({ icon: '🙏', label: Tr('Kiliseye Bağış Yap'), right: fmtMoney(0.5), fn: () => { if (G.spend(0.5)) { G.addHonor(3); this.feed(Tr('Rahip sana teşekkür etti.')); } } }); break;
      case 'pray': it.push({ icon: '✝', label: Tr('Dua Et'), fn: () => { const k = 'pray'; if (G.dailyTalk[k]) { this.feed(Tr('Bugün zaten dua ettin.')); return; } G.dailyTalk[k] = 1; P.energy = Math.min(100, P.energy + 8); P.deCore = Math.min(100, P.deCore + 20); G.addHonor(0.5); this.feed(Tr('İçin huzurla doldu.')); G.advanceClock(20); } }); break;
      case 'property': it.push({ icon: '📜', label: Tr('Satılık Mülkler'), fn: () => this.openLand() }); it.push({ icon: '🏪', label: Tr('Satılık İşletmeler ve Arsalar'), fn: () => this.openBizMarket(b) });
        { const mb = b.town === 'stclement' && G.mansionB(); if (mb && G.unlocked('lux')) it.push({ icon: '🏛', label: G.estate ? Tr`${mb.name} (senin)` : Tr`Satılık: ${mb.name}`, right: G.estate ? '' : fmtMoney(G.mansionPrice()), fn: () => this.openMansion(mb) }); }
        it.push(...this.deedItems());
        break;
      case 'barber': it.push({ icon: '💈', label: Tr('Tıraş Ol / Saç Kestir'), right: fmtMoney(SVC.barber), fn: () => this.openBarber() }); break;
      case 'work':
        it.push({ icon: '⚒', qn: 'work', label: JOBS[d.work].n, fn: () => this.openWork(d.work, b.name) });
        if (d.work === 'lumber' && P.has('firewood')) it.push({
          icon: Icons.item('firewood'), label: Tr('Odun Sat') + ' ×' + P.count('firewood'),
          right: fmtMoney(P.count('firewood') * Woodcutting.price), fn: () => { Woodcutting.sell(); this.pop(); }
        });
        break;
    }
    return it;
  },
  /* Tapu satırları: arazi tapusu al, kaçak yapıları tapuya bağla (js/homestead.js) */
  deedItems() {
    const it = [{ icon: '📜', label: Tr('Arazi Tapusu Al'), right: fmtMoney(DEED_PRICE), fn: () => G.buyDeed() }];
    for (const h of G.homes.filter(x => !x.legal)) it.push({ icon: '⚖', label: Tr`Tapuya Bağla: ${G.homeName(h)}${h.sealed ? Tr(' (mühürlü)') : h.notice ? Tr(' (ihbarlı)') : ''}`, right: fmtMoney(G.homeLegalPrice(h)), fn: () => { if (G.homeLegalize(h)) this.pop(); } });
    return it;
  },
  openDeeds(b) {
    if (G.law.level > 0) { this.feed(Tr('Aranırken kimse sana tapu vermez.'), 'warn'); return; }
    this.menu({ title: Tr('Tapu İşleri'), cls: 'small', sub: () => Tr`${b.name} · Cüzdan: ${fmtMoney(G.player.money)}`, build: () => this.deedItems() });
  },
  /* ---- Dükkân ekranı (al / sat) ----
     Solda liste: simge, ad, sende kaç tane var, fiyat (paran yetmiyorsa kırmızı); odaktaki satırın sağında eylem etiketi
     (Satın Al / Sat) durur, satıra tıklamak ya da onay tuşu işlemi yapar. Sağda ayrıntı: büyük simge, tür, açıklama,
     etkiler; altta fiyat kutusu (fiyat, sendeki sayı ve taşıma sınırı, alınamıyorsa nedeni). */
  shopCap(priceLabel) { return `<span class="sh-n">${Tr('Eşya')}</span><span class="sh-own">${Tr('Sende')}</span><span class="sh-pr">${priceLabel}</span>`; },
  shopRight(own, price, no) { return `<span class="sh-own${own ? '' : ' zero'}">${own === null || own === undefined ? '' : own}</span><span class="sh-pr${no ? ' no' : ''}">${price}</span>`; },
  /* o: { pic, name, tag, desc, eff: [satır], stats: [[ad, değer, 0..1 çubuk]], rows: [[ad, değer, sınıf]], note, bad } */
  shopSide(o) {
    const stats = (o.stats || []).map(([l, v, f]) => `<div class="sd-st"><span>${l}</span><b>${v}</b>${f !== undefined ? `<div class="statbar"><i style="width:${Math.round(clamp(f, 0, 1) * 100)}%"></i></div>` : ''}</div>`).join('');
    const rows = (o.rows || []).map(([l, v, c]) => `<div class="sd-row${c ? ' ' + c : ''}"><span>${l}</span><b>${v}</b></div>`).join('');
    return `<div class="sd"><div class="sd-top">${o.pic ? `<div class="sd-pic">${o.pic}</div>` : ''}<div class="ps-t">${o.name}</div>${o.tag ? `<div class="sd-tag">${o.tag}</div>` : ''}`
      + `${o.desc ? `<div class="ps-d">${o.desc}</div>` : ''}${o.eff && o.eff.length ? `<div class="ps-e">${o.eff.join('<br>')}</div>` : ''}${stats ? `<div class="sd-stats">${stats}</div>` : ''}</div>`
      + (rows || o.note ? `<div class="sd-box">${rows}${o.note ? `<div class="sd-note${o.bad ? ' bad' : ''}">${o.note}</div>` : ''}</div>` : '') + `</div>`;
  },
  itemCat(it) { const c = ITEM_CATS.find(x => x.id === it.c); return c ? c.n : ''; },
  openShop(shopId, title) {
    const S = SHOPS[shopId], P = G.player;
    const regional = S.mul || 1;   // pazar gibi seçkin dükkânlar daha pahalı satar
    const broke = Tr('Yeterli paran yok.');
    this.menu({
      title: title || S.n, cls: 'shop trade', tabs: [Tr('Satın Al'), Tr('Sat')], side: (it) => it.sideHtml || '',
      wallet: true, okLabel: (it) => (it && it.ok) || Tr('Al / Sat'),
      listHead: () => this.shopCap(Tr('Fiyat')),
      build: (m) => {
        const items = [];
        if (m.tab === 0) {
          const buy = Tr('Satın Al');
          if (S.weapons) {
            items.push({ header: Tr('Silahlar') });
            for (const w of S.weapons) {
              const W = WEAPONS[w], pr = W.p * G.priceMul(true) * regional;
              const own = P.weapons.has(w), poor = !own && P.money < pr;
              const slot = WHEEL_SLOTS[W.slot];
              items.push({
                icon: Icons.weapon(w), label: W.n, ok: buy, right: this.shopRight(own ? '✓' : null, fmtMoney(pr), poor), disabled: own, why: Tr('Bu silah sende var.'),
                sideHtml: this.shopSide({
                  pic: Icons.weapon(w, 'ic wpn big'), name: W.n, tag: slot ? slot.n : '',
                  desc: W.lasso ? Tr('Yakala, bağla, taşı. Aranan suçluları canlı teslim et.') : W.melee ? Tr('Yakın dövüş silahı.') : '',
                  stats: W.lasso || W.melee ? [] : [[Tr('Hasar'), W.dmg + (W.pellets ? ' x' + W.pellets : ''), W.dmg * (W.pellets || 1) / 160], [Tr('Menzil'), W.range, W.range / 560], [Tr('Şarjör'), W.clip, W.clip / 14]],
                  rows: [...(W.ammo ? [[Tr('Mühimmat'), AMMO[W.ammo].n]] : []), [Tr('Fiyat'), fmtMoney(pr), poor ? 'no' : '']],
                  note: own ? Tr('Bu silah sende var.') : poor ? broke : W.ammo ? Tr`Yanında ${AMMO[W.ammo].box} ${AMMO[W.ammo].n.toLocaleLowerCase(I18N.lang)} gelir.` : '', bad: poor,
                }),
                fn: () => { if (G.spend(pr)) { P.giveWeapon(w); if (W.ammo) P.ammo[W.ammo] = Math.min(AMMO[W.ammo].max, P.ammo[W.ammo] + AMMO[W.ammo].box); Audio_.ui('cash'); } },
              });
            }
          }
          if (S.ammo) {
            items.push({ header: Tr('Mühimmat') });
            for (const a of S.ammo) {
              const A = AMMO[a], pr = A.p * G.priceMul(true), full = P.ammo[a] >= A.max, poor = !full && P.money < pr;
              items.push({
                qe: ['buy', { id: 'ammo_' + a, ammo: a, shop: shopId }], icon: Icons.glyph('ammo', '#d9c8a4'), label: `${A.n} (x${A.box})`, ok: buy,
                right: this.shopRight(P.ammo[a], fmtMoney(pr), poor), disabled: full, why: Tr('Taşıyabileceğin en fazla mühimmat bu.'),
                sideHtml: this.shopSide({
                  pic: Icons.glyph('ammo', '#d9c8a4', 'ic g big'), name: A.n, tag: Tr('Mühimmat'), desc: Tr`Kutu başına ${A.box} adet.`,
                  rows: [[Tr('Kutu Fiyatı'), fmtMoney(pr), poor ? 'no' : ''], [Tr('Sende'), `${P.ammo[a]} / ${A.max}`]],
                  note: full ? Tr('Taşıyabileceğin en fazla mühimmat bu.') : poor ? broke : '', bad: full || poor,
                }),
                fn: () => { if (G.spend(pr)) { P.ammo[a] = Math.min(A.max, P.ammo[a] + A.box); Audio_.ui('cash'); G.qEvent('buy', { id: 'ammo_' + a, ammo: a, shop: shopId }); } },
              });
            }
          }
          if (S.sell && S.sell.length) {
            items.push({ header: Tr('Eşyalar') });
            for (const id of S.sell) {
              const it = ITEMS[id];
              if (!it) continue;
              if (id === 'treasure_map' && (G.treasure || P.has('treasure_map'))) continue;
              const pr = (id === 'treasure_map' ? 50 : it.p) * G.priceMul(true) * regional;
              const n = P.count(id), cap = P.cap(id), full = n >= cap, poor = !full && P.money < pr;
              items.push({
                qe: ['buy', { id, shop: shopId }], icon: Icons.item(id), label: it.n, ok: buy, right: this.shopRight(n, fmtMoney(pr), poor), disabled: full, why: Tr('Daha fazla taşıyamazsın.'),
                sideHtml: this.shopSide({
                  pic: Icons.item(id, 'ic big'), name: it.n, tag: this.itemCat(it), desc: it.d || '', eff: this.itemEffects(it),
                  rows: [[Tr('Fiyat'), fmtMoney(pr), poor ? 'no' : ''], [Tr('Sende'), `${n} / ${cap}`]],
                  note: full ? Tr('Daha fazla taşıyamazsın.') : poor ? broke : '', bad: full || poor,
                }),
                fn: () => { if (G.spend(pr)) { P.addItem(id, 1, true); if (id === 'treasure_map') G.makeTreasure(); if (it.autoUse) G.consume(id); Audio_.ui('cash'); G.qEvent('buy', { id, shop: shopId }); if (shopId === 'saloon' && (id === 'beer' || id === 'whiskey' || id === 'sarsaparilla')) G.qEvent('drink', id); } },
              });
            }
          }
        } else {
          const sell = Tr('Sat');
          const order = ITEM_CATS.map(c => c.id), rank = (id) => { const k = order.indexOf(ITEMS[id].c); return k < 0 ? 99 : k; };
          const ids = Object.keys(P.inv).filter(id => G.sellPrice(id, shopId) > 0 && id !== 'canteen').sort((a, b) => rank(a) - rank(b) || ITEMS[a].n.localeCompare(ITEMS[b].n, I18N.lang));
          if (!ids.length) items.push({ html: `<p class="p-empty">${Tr`Bu dükkanın satın alacağı bir eşyan yok.`}</p>` });
          const val = (id) => G.sellPrice(id, shopId) * P.count(id);
          if (ids.length > 1) {
            const game = ids.filter(id => ITEMS[id].c === 'animal');
            if (game.length) {
              const tA = game.reduce((s, id) => s + val(id), 0);
              items.push({
                qe: ['sell', { all: 1 }], icon: '💰', cls: 'sh-all', label: Tr('Tüm Av Ürünlerini Sat'), ok: sell, right: this.shopRight(game.reduce((s, id) => s + P.count(id), 0), fmtMoney(tA)),
                sideHtml: this.shopSide({
                  pic: Icons.glyph('paw', '#d9c8a4', 'ic g big'), name: Tr('Tüm Av Ürünlerini Sat'), tag: this.itemCat({ c: 'animal' }),
                  rows: [...game.map(id => [`${ITEMS[id].n} <small>×${P.count(id)}</small>`, fmtMoney(val(id))]), [Tr('Toplam'), fmtMoney(tA), 'sum']],
                }),
                fn: () => { for (const id of ids) if (ITEMS[id].c === 'animal') { const n = P.count(id); P.removeItem(id, n); } G.earn(tA, Tr('Satış')); G.qEvent('sell', { all: 1 }); },
              });
            }
          }
          let cat = null;
          for (const id of ids) {
            const it = ITEMS[id], pr = G.sellPrice(id, shopId), n = P.count(id);
            if (it.c !== cat) { cat = it.c; items.push({ header: this.itemCat(it) || Tr('Eşyalar') }); }
            const worn = P.coat === id || (P.masked && P.mask === id);
            items.push({
              qe: ['sell', { id }], icon: Icons.item(id), label: it.n, ok: sell, right: this.shopRight(n, fmtMoney(pr)), disabled: worn, why: Tr('Üzerindeki giysiyi satamazsın.'),
              sideHtml: this.shopSide({
                pic: Icons.item(id, 'ic big'), name: it.n, tag: this.itemCat(it), desc: it.d || '', eff: this.itemEffects(it),
                rows: [[Tr('Birim Fiyat'), fmtMoney(pr)], [Tr('Sende'), n], ...(n > 1 ? [[Tr('Hepsinin Değeri'), fmtMoney(pr * n)]] : [])],
                note: worn ? Tr('Üzerindeki giysiyi satamazsın.') : '', bad: worn,
              }),
              fn: () => { P.removeItem(id, 1); G.earn(pr, ''); G.skillXp('trade', 1 + pr * 0.1); G.qEvent('sell', { id }); },
            });
          }
        }
        return items;
      },
    });
  },
  /* Dükkan ve banka kasaları soyulunca boşalır; dükkan 3, banka 7 gün sonra yeniden dolar */
  robbedRecently(b, days) { const d = G.robbed[b.id]; return d !== undefined && G.day - d < days; },
  robStore(b, closed) {
    if (this.robbedRecently(b, 3)) { this.feed(Tr('Kasa boş. Bu dükkân yakın zamanda soyuldu.'), 'warn'); return; }
    this.confirm(closed ? Tr('Kasayı Boşalt') : Tr('Dükkanı Soy'), Tr('Bu bir suçtur. Kanun peşine düşecek. Emin misin?'), () => {
      if (this.robbedRecently(b, 3)) return;
      G.robbed[b.id] = G.day;
      const v = rnd(8, 25) * (G.hasPerk('devil') ? 2 : 1) * (closed ? 0.7 : 1);
      this.closeAll();
      G.earn(v, Tr('Soygun'));
      G.crime(closed ? 'storeNight' : 'storerob', G.player.x, G.player.y);
      Audio_.shot('pistol', 0.6);
    });
  },
  robBank(b) {
    if (!G.player.has('dynamite') && !G.player.isArmed) { this.feed(Tr('Banka soymak için silah ya da dinamit gerekli.'), 'warn'); return; }
    if (this.robbedRecently(b, 7)) { this.feed(Tr('Kasa boş. Banka yeni para getirtene kadar soyulacak bir şey yok.'), 'warn'); return; }
    this.confirm(Tr('Bankayı Soy'), Tr('Büyük bir suç. Bütün kanun peşine düşecek (4 yıldız). Emin misin?'), () => {
      if (this.robbedRecently(b, 7)) return;
      G.robbed[b.id] = G.day;
      const v = rnd(200, 600) * (G.hasPerk('devil') ? 1.5 : 1);
      this.closeAll();
      G.earn(v, Tr('Banka soygunu'));
      G.crime('bankrob', G.player.x, G.player.y);
      Audio_.boom(0.6);
    });
  },
  readNews() {
    if (!G.spend(0.1)) return;
    G.qEvent('news');
    const [h, t] = G.devHeadline(G.world.towns.find(x => x.id === G.curTown)) || pick(HEADLINES);   // çoğunlukla kasabaların son gelişmeleri
    const unk = G.world.pois.filter(p => p.kind === 'landmark' && !G.discovered.has(p.id) && !G.rumored.has(p.id));
    let extra = '';
    if (unk.length && chance(0.5)) { const p = pick(unk); G.rumored.add(p.id); extra = `<p class="dim">${Tr`Gazetenin arka sayfasında <b>${p.n}</b> hakkında bir okur mektubu var. Haritanda işaretlendi.`}</p>`; }
    else if (chance(0.3)) { const lg = G.legendRumor(); if (lg) extra = `<p class="dim">${Tr('Av köşesinde bir okur mektubu:')} ${lg} ${Tr('Haritanda arama çemberi olarak işaretlendi.')}</p>`; }   // efsaneler (js/legends.js)
    this.info('The Frontier Gazette', `<div class="news"><div class="nw-h">${h}</div><p>${t}</p></div>${extra}`);
  },
  openDuel(e) {
    const P = G.player;
    if (!P.weapons.has('cattleman') && !P.weapons.has('schofield')) { e.say(Tr('Tabancan bile yok. Git başımdan!')); return; }
    const bet = Math.round((e.money + 2) * 4) / 4;
    const el = el_('div', 'modal duel');
    const st = { phase: 'ready', t: rnd(2, 4.5), react: 0, opp: rnd(0.3, 0.55) * (1 - G.skill('shooting') * 0.02) + (P.drunk > 40 ? -0.1 : 0) };
    const draw = (msg, big) => { el.innerHTML = `<div class="du-inner"><div class="du-t">${big || ''}</div><div class="du-m">${msg}</div><div class="du-h">${Tr`${Input.glyph('fire')} ya da ${Input.glyph('confirm')} ile çek`}</div></div>`; };
    draw(Tr`${escapeHtml(e.name)} ile düello. Ödül: ${fmtMoney(bet)}`, Tr('HAZIR OL'));
    P.equipWeapon(P.weapons.has('schofield') ? 'schofield' : 'cattleman');
    P.ang = Math.atan2(e.y - P.y, e.x - P.x); e.ang = P.ang + Math.PI;
    const m = this.makeModal(el, { customInput: true, transparent: true });
    const finish = (win, msg) => {
      st.phase = 'end';
      Audio_.shot('pistol', 1);
      G.parts.add('flash', P.x + Math.cos(P.ang) * 8, P.y + Math.sin(P.ang) * 8, 0, 0, 0.08, 5);
      if (win) { e.hurt(999, 'duel'); G.earn(bet, Tr('Düello')); G.addHonor(1); G.skillXp('shooting', 15); G.stat('duels', 1); draw(msg, Tr('KAZANDIN')); }
      else { P.hurt(55, 'duello', false, e, e.weapon || 'cattleman'); if (G.state === 'play') { e.state = 'idle'; e.eventType = null; e.path = null; e.home = { x: e.x + 200, y: e.y, r: 50 }; } draw(msg, Tr('VURULDUN')); }
      setTimeout(() => { if (m.alive) this.pop(m); }, 2200);
    };
    m.update = (dt) => {
      const I = Input;
      if (m.born >= this.frame - 1 || st.phase === 'end') return;
      const pulled = I.pressed('fire') || I.pressed('confirm');
      if (st.phase === 'ready') {
        st.t -= dt;
        if (pulled) { finish(false, Tr('Erken davrandın! Rakibin seni fark etti.')); return; }
        if (st.t <= 0) { st.phase = 'draw'; draw('', Tr('ÇEK!')); Audio_.play('bell_small'); }
      } else if (st.phase === 'draw') {
        st.react += dt;
        if (pulled) finish(st.react < st.opp, Tr`Tepki süren: ${(st.react * 1000) | 0} ms • Rakip: ${(st.opp * 1000) | 0} ms`);
        else if (st.react > st.opp) finish(false, Tr`Çok yavaştın. Rakip: ${(st.opp * 1000) | 0} ms`);
      }
    };
    this.push(m);
  },
  rumor() {
    if (!G.spend(SVC.rumor)) return;
    const unk = G.world.pois.filter(p => (p.kind === 'landmark' || p.kind === 'camp') && !p.gone && !G.discovered.has(p.id) && !G.rumored.has(p.id));
    const line = pick(LINES.rumor);
    // tanınmış birine barmen bir kasabanın şerifinin rüşvet alıp almadığını da fısıldar (js/influence.js)
    const shs = G.infLv(G.influence()) >= 1 ? G.world.towns.filter(t => t.buildings.some(x => x.type === 'sheriff' && !x.shut) && !G.onPay(t)) : [];
    const sh = shs.length && chance(0.6) ? pick(shs) : null;
    let extra = sh ? `<p>${G.lawHonest(sh) ? Tr`<b>${sh.n}</b> şerifi para yüzü görmemiş biriymiş; rüşvet teklif edeni içeri atıyormuş.` : Tr`<b>${sh.n}</b> şerifinin cebi delikmiş derler; doğru teklife kulak asarmış.`}</p>` : '';
    // efsaneler: arada bir av ya da balık efsanesi de anlatılır (js/legends.js)
    const lg = chance(0.3) ? G.legendRumor() : null;
    if (lg) extra += `<p>${lg} ${Tr('Haritanda arama çemberi olarak işaretlendi.')}</p>`;
    if (unk.length) {
      const p = pick(unk);
      G.rumored.add(p.id);
      this.info(Tr('Barmen Fısıldıyor'), `<p class="quote">"${line}"</p><p>${Tr`Ayrıca <b>${p.n}</b> hakkında bir şeyler duydun. Haritanda <b>?</b> olarak işaretlendi.`}</p>${extra}`);
    } else this.info(Tr('Barmen Fısıldıyor'), `<p class="quote">"${line}"</p>${extra}`);
  },
  openSleep(where, cost) {
    const P = G.player;
    // sabah 07:00; hikâye adımı erken kalkmayı istiyorsa (ör. Sully baskın için şafaktan önce uyandırır) o saat
    const untilMorning = ((7 - G.hour) + 24) % 24 || 24;
    const opts = [[2, Tr('2 Saat Kestir')], [4, Tr('4 Saat Uyu')], [8, Tr('8 Saat Uyu')], [Math.round(untilMorning * 6) / 6, Tr`Sabaha Kadar (${Math.round(untilMorning)} saat)`]];
    this.menu({
      title: where === 'hotel' ? Tr('Otel Odası') : where === 'home' ? Tr('Evin') : Tr('Kamp'), cls: 'small', sub: Tr`Uyku: ${Math.round(P.energy)}/100 • ${G.timeStr()}`,
      // uyku görevi "sabaha kadar" ister: o seçenek parlar
      items: opts.map(([h, n], k) => ({ label: n, qe: k === opts.length - 1 ? ['sleep', where] : ['nap'], fn: () => { if (cost && !G.spend(cost)) return; this.closeAll(); G.sleep(h, where); } })).concat([{ label: Tr('Vazgeç'), fn: () => this.pop() }]),
    });
  },
  openWait() {
    // pencere açıkken oturma filminin yeri arka planda hazırlanır (js/restcine.js)
    const m = this.menu({ title: Tr('Zaman Geçir'), cls: 'small', items: [[1, Tr('1 Saat Bekle')], [3, Tr('3 Saat Bekle')], [6, Tr('6 Saat Bekle')]].map(([h, n]) => ({ label: n, fn: () => { this.closeAll(); G.restWait(h); } })).concat([{ label: Tr('Vazgeç'), fn: () => this.pop() }]) });
    const warm = () => { if (!m.alive || (typeof Film !== 'undefined' && Film.on)) return; try { if (G.restWarm()) return; } catch (e) { return; } setTimeout(warm, 34); };
    setTimeout(warm, 60);
  },
  openWork(jobId, place) {
    const J = JOBS[jobId];
    const mul = (1 + G.skill(J.skill) * 0.05) * (G.hasPerk('worker') ? 1.25 : 1);
    this.menu({
      title: J.n, sub: place, cls: 'small',
      items: [
        { html: `<p>${J.desc}</p><p>${Tr`<b>Süre:</b> ${J.hours} saat<br><b>Ücret:</b> ${fmtMoney(J.pay[0] * mul)} – ${fmtMoney(J.pay[1] * mul)}<br><b>Yorgunluk:</b> -${J.energy} uyku, -${J.hunger} açlık, -${J.thirst} susuzluk`}</p><p class="dim">${Tr`Çalışma saatleri 06:00 – 18:00`}</p>` },
        { label: Tr('Çalış'), qe: ['work', jobId], fn: () => { if (G.work(jobId, place)) this.closeAll(); } },
        { label: Tr('Vazgeç'), fn: () => this.pop() },
      ],
    });
  },
  openCamp() {
    const P = G.player;
    this.menu({
      title: Tr('Kamp'), cls: 'small', sub: () => Tr`Ateşin başında ısınıyorsun • ${G.timeStr()}`,
      items: [
        { icon: '🛏', label: Tr('Uyu'), qn: 'sleep', fn: () => this.openSleep('camp') },
        { icon: '🍖', label: Tr('Pişir ve Üret'), qn: 'cook', fn: () => this.openCook() },
        ...(P.has('firewood') && G.camp && !(G.camp.stokedUntil > G.clock) ? [{
          icon: Icons.item('firewood'), label: Tr('Ateşe Odun At'), right: '−1', fn: () => { if (Woodcutting.stoke()) this.pop(); }
        }] : []),
        { icon: '⏳', label: Tr('Ateş Başında Bekle'), fn: () => this.openWait() },
        ...(P.has('harmonica') ? [{ icon: '🎵', label: Tr('Mızıka Çal'), fn: () => { const d = Audio_.harmonica(); P.deCore = Math.min(100, P.deCore + 15); P.energy = Math.min(100, P.energy + 3); G.advanceClock(15); this.feed(Tr('🎵 Ateşin başında hüzünlü bir ezgi çaldın.')); } }] : []),
        { icon: '💾', label: Tr('Oyunu Kaydet'), fn: () => G.saveGame() },
        { icon: '⛺', label: Tr('Kampı Topla'), fn: () => { G.packCamp(); this.pop(); } },
      ],
    });
  },
  openCook() {
    const P = G.player;
    const fishIds = Object.keys(ITEMS).filter(k => k.startsWith('fish_'));
    const can = (R) => {
      for (const k in R.need) {
        if (R.anyFish && k === 'raw_fish') { const n = fishIds.reduce((s, f) => s + P.count(f), 0) + P.count('raw_fish'); if (n < R.need[k]) return false; continue; }
        if (!P.has(k, R.need[k])) return false;
      }
      return true;
    };
    this.menu({
      title: Tr('Pişir ve Üret'), cls: 'shop', side: (it) => it.sideHtml || '',
      build: () => RECIPES.map(R => ({
        qe: ['cook', R.id], icon: R.out ? Icons.item(Object.keys(R.out)[0]) : Icons.weapon('bow'), label: R.n, right: can(R) ? '✔' : '', disabled: !can(R), why: Tr('Gerekli malzemeler eksik.'),
        sideHtml: `<div class="ps-t">${R.n}</div><div class="ps-d">${Tr`Gerekenler:<br>${Object.keys(R.need).map(k => `${Icons.item(k, 'ic inl')} ${R.anyFish && k === 'raw_fish' ? Tr('Herhangi bir balık') : ITEMS[k].n} x${R.need[k]} <small>[${R.anyFish && k === 'raw_fish' ? fishIds.reduce((s, f) => s + P.count(f), 0) + P.count('raw_fish') : P.count(k)}]</small>`).join('<br>')}`}</div>`,
        fn: () => {
          for (const k in R.need) {
            if (R.anyFish && k === 'raw_fish') { let n = R.need[k]; for (const f of ['raw_fish', ...fishIds]) { const r = P.removeItem(f, n); n -= r; if (n <= 0) break; } continue; }
            P.removeItem(k, R.need[k]);
          }
          if (R.out) for (const k in R.out) P.addItem(k, R.out[k]);
          if (R.outAmmo) for (const k in R.outAmmo) { P.ammo[k] = Math.min(AMMO[k].max, P.ammo[k] + R.outAmmo[k]); this.feed(`+${R.outAmmo[k]} ${AMMO[k].n}`); }
          G.advanceClock(10);
          G.skillXp('survival', 2);
          G.qEvent('cook', R.id);
          if (G.hasPerk('camper') && R.id.startsWith('cook')) P.hp = Math.min(P.maxHp, P.hp + 5);
        },
      })),
    });
  },
  openProperty(b) {
    const P = G.player;
    const PR = PROPERTIES.find(p => p.id === b.prop);
    if (!G.props.includes(b.prop)) {
      this.menu({
        title: PR.n, sub: Tr('Satılık'), cls: 'small',
        items: [
          { html: `<p>${PR.perks}</p><p>${Tr`<b>Fiyat:</b> ${fmtMoney(PR.p)}`}</p><p class="dim">${Tr`Mülk sahibi olmak; güvenli uyku, kayıt, eşya sandığı ve evlilik imkânı sağlar.`}</p>` },
          { label: Tr`Satın Al (${fmtMoney(PR.p)})`, disabled: P.money < PR.p, why: Tr('Paran yetmiyor. Bankadaki parayı çekmeyi unutma.'), fn: () => this.buyProperty(PR) },
          { label: Tr('Vazgeç'), fn: () => this.pop() },
        ],
      });
      return;
    }
    this.menu({
      title: PR.n, sub: G.family.spouse ? Tr`${G.family.spouse.name} ile evin` : Tr('Evin'), cls: 'small',
      items: [
        { icon: '🛏', label: Tr('Uyu'), fn: () => this.openSleep('home') },
        { icon: '📦', label: Tr('Sandık'), fn: () => this.openStash() },
        { icon: '🍖', label: Tr('Mutfak (Pişir)'), fn: () => this.openCook() },
        { icon: '💾', label: Tr('Oyunu Kaydet'), fn: () => G.saveGame() },
      ],
    });
  },
  buyProperty(PR) {
    if (!G.spend(PR.p)) return;
    G.props.push(PR.id);
    for (const b of G.world.buildings) if (b.prop === PR.id) { b.owned = true; b.name = PR.n + Tr(' (Evin)'); b.cover = null; G.world.invalidateChunkAt(b.door.x, b.door.y); }
    this.closeAll();
    this.toast(Tr('Mülk Satın Alındı'), PR.n, 'ach');
    Audio_.chime();
  },
  openLand() {
    this.menu({
      title: Tr('Tapu Dairesi'), sub: Tr('Satılık mülkler'), cls: 'shop', wallet: true, side: (it) => it.sideHtml || '',
      build: () => [...((G.hsale && G.hsale.list) || []).map(e => {   // kasabalardaki satılık evler (js/townhome.js)
        const b = G.bByKey(e.k), t = b && G.world.towns.find(q => q.id === b.town);
        return b && t ? { icon: '🏠', label: Tr`${t.n}: Kasabada Ev`, right: fmtMoney(e.p), disabled: G.player.money < e.p, why: Tr('Yeterli paran yok.'),
          sideHtml: `<div class="ps-t">${Tr`${t.n}: Kasabada Ev`}</div><div class="ps-d">${Tr`${b.w} × ${b.h} m, eşyalı kasaba evi. Uyku, kayıt, kendi döşemen. İlan ${Math.max(1, e.until - G.day)} gün daha geçerli.`}</div>`, fn: () => this.openHouseSale(e) } : null;
      }).filter(Boolean), ...PROPERTIES.map(PR => {
        const own = G.props.includes(PR.id);
        const poi = G.world.pois.find(p => p.prop === PR.id);
        return {
          icon: '🏠', label: PR.n, right: own ? Tr('Sahipsin') : fmtMoney(PR.p), disabled: own,
          sideHtml: `<div class="ps-t">${PR.n}</div><div class="ps-d">${Tr`${PR.perks}<br><br>Konum: ${G.world.regionAt(poi.x, poi.y)}`}</div>`,
          fn: () => { G.rumored.add(poi.id); this.confirm(PR.n, Tr`${fmtMoney(PR.p)} karşılığında satın alınsın mı? (Konum haritada işaretlendi.)`, () => this.buyProperty(PR)); G.setWaypoint(poi.x, poi.y); },
        };
      })],
    });
  },
  openStash() {
    const P = G.player;
    this.menu({
      title: Tr('Sandık'), cls: 'shop', tabs: [Tr('Çantadan Koy'), Tr('Sandıktan Al')],
      build: (m) => {
        if (m.tab === 0) return Object.keys(P.inv).filter(id => id !== 'canteen').map(id => ({ focusKey: id, icon: Icons.item(id), label: ITEMS[id].n, right: Tr`x${P.inv[id]} <small>[sandık ${G.stash[id] || 0}]</small>`, fn: () => { P.removeItem(id, 1); G.stash[id] = (G.stash[id] || 0) + 1; } }));
        return Object.keys(G.stash).filter(id => G.stash[id] > 0).map(id => ({ focusKey: id, icon: Icons.item(id), label: ITEMS[id].n, right: `x${G.stash[id]}`, fn: () => { if (P.addItem(id, 1, true)) { G.stash[id]--; if (!G.stash[id]) delete G.stash[id]; } else this.feed(Tr('Çantada yer yok.'), 'warn'); } }));
      },
      empty: Tr('Boş.'),
    });
  },
  openHorseShop(b) {
    const P = G.player;
    this.menu({
      title: Tr('At Satın Al'), cls: 'shop trade', side: (it) => it.sideHtml || '', wallet: true, okLabel: Tr('Satın Al'),
      build: () => Object.keys(HORSE_BREEDS).filter(k => HORSE_BREEDS[k].p > 0).map(k => {
        const B = HORSE_BREEDS[k], pr = B.p * G.priceMul(true), poor = P.money < pr;
        return {
          icon: '🐴', label: B.n, ok: Tr('Satın Al'), right: this.shopRight(null, fmtMoney(pr), poor),
          sideHtml: this.shopSide({
            pic: Icons.glyph('horse', '#d9c8a4', 'ic g big'), name: B.n,
            stats: [[Tr('Hız'), Math.round(B.spd * 100), B.spd / 1.3], [Tr('Dayanıklılık'), B.sta, B.sta / 170], [Tr('Sağlık'), B.hp, B.hp / 190]],
            rows: [[Tr('Fiyat'), fmtMoney(pr), poor ? 'no' : '']], note: poor ? Tr('Yeterli paran yok.') : '', bad: poor,
          }),
          fn: () => { if (G.spend(pr)) { const sp = G.horseSpot(b), h = new Horse(sp.x, sp.y, k, { owner: 'player' }); h.ang = sp.ang; G.setHorse(h); this.toast(Tr('Yeni At'), Tr`${h.name} (${B.n}) artık senin.`, 'horse'); Audio_.neigh(); G.qEvent('horse', h); } },
        };
      }),
    });
  },
  openStable(b) {
    this.menu({
      title: Tr('Ahırdaki Atların'), cls: 'small',
      build: () => G.stable.map((s, i) => ({ icon: '🐴', label: `${s.name} (${HORSE_BREEDS[s.breed].n})`, fn: () => { G.stable.splice(i, 1); const sp = G.horseSpot(b, G.horse), h = new Horse(sp.x, sp.y, s.breed, { owner: 'player', name: s.name, look: s.look, bond: s.bond }); h.ang = sp.ang; G.setHorse(h); this.feed(Tr`🐴 ${h.name} ahırdan çıkarıldı.`); this.pop(); } })),
    });
  },
  /* Banka: solda yatırma, sağda çekme sütunu; başlıkta hesap ve cüzdan yan yana */
  openBank() {
    const P = G.player;
    this.menu({
      title: Tr('Banka'), wallet: true, cls: 'small bank', purse: () => [[Tr('Hesap'), fmtMoney(G.bank)]],
      sub: () => Tr('Bankadaki para ölünce kaybolmaz ve yıllık %2 faiz kazanır.'),
      build: () => {
        // satırlar çift çift dizilir (yatır, çek): liste iki sütunlu ızgaradır
        const it = [{ header: Tr('Para Yatır') }, { header: Tr('Para Çek') }];
        for (const v of [1, 10, 50]) {
          it.push({ label: Tr`${fmtMoney(v)} Yatır`, qe: ['deposit', v], disabled: P.money < v, why: Tr('Yeterli paran yok.'), fn: () => { P.money -= v; G.bank += v; G.qEvent('deposit', v); } });
          it.push({ label: Tr`${fmtMoney(v)} Çek`, disabled: G.bank < v, why: Tr('Hesabında bu kadar para yok.'), fn: () => { G.bank -= v; P.money += v; } });
        }
        it.push({ label: Tr('Tümünü Yatır'), right: fmtMoney(P.money), qe: ['deposit', P.money], disabled: P.money < 0.01, why: Tr('Yeterli paran yok.'), fn: () => { G.qEvent('deposit', P.money); G.bank += P.money; P.money = 0; } });
        it.push({ label: Tr('Tümünü Çek'), right: fmtMoney(G.bank), disabled: G.bank < 0.01, why: Tr('Hesabında bu kadar para yok.'), fn: () => { P.money += G.bank; G.bank = 0; } });
        return it;
      },
    });
  },
  openTrain(b) {
    const P = G.player;
    const here = G.world.towns.find(t => t.id === b.town);
    const stations = G.world.towns.filter(t => t.station && t !== here);
    this.menu({
      title: Tr('Tren Bileti'), sub: Tr`${here.n} İstasyonu`, cls: 'small', wallet: true,
      build: () => stations.map(t => {
        const pr = G.trainPrice(here, t);
        // yolculuğun süresi (oyun saati): rayın boyu trenin hızıyla (js/trainride.js)
        const m = G.trainMins(here, t), tm = m >= 60 ? Tr`~${Math.round(m / 6) / 10} sa` : Tr`~${Math.max(5, Math.round(m / 5) * 5)} dk`;
        return { icon: '🚂', label: t.n, right: `${fmtMoney(pr)} • ${tm}`, fn: () => {
          if (G.law.level > 0) { this.feed(Tr('Aranırken trene binemezsin!'), 'warn'); return; }
          if (!G.spend(pr)) return;
          this.closeAll();
          // istasyonda bekleyen yolcu trenine biniş: tren rayda gerçekten yol alır; E basılı tutulunca kısa sinematikle
          // varılır. Raylar bağlı değilse doğrudan sinematik
          if (G.railRoute(here, t)) this.fade(() => G.trainStart(here, t), Tr`${t.n} trenine biniliyor...`);
          else G.trainStart(here, t);
        } };
      }),
    });
  },
  /* Yolcu posta arabası: tren olmayan kasabalara da gider; daha yavaş ve pahalı, yolda gecikme olabilir */
  openStage(b) {
    const P = G.player, Wd = G.world;
    const here = Wd.towns.find(t => t.id === b.town);
    // gidilebilecek yerler: ziyaret edilmiş kasabalar ve buraya yakın (komşu) kasabalar
    const dests = Wd.towns.filter(t => t !== here && (G.visited.has(t.id) || dist(here.cx, here.cy, t.cx, t.cy) < 14000))
      .sort((a, c) => dist(here.cx, here.cy, a.cx, a.cy) - dist(here.cx, here.cy, c.cx, c.cy));
    this.menu({
      title: Tr('Posta Arabası'), sub: Tr`${here.n} Durağı`, cls: 'small', wallet: true,
      build: () => dests.map(t => {
        const d = dist(here.cx, here.cy, t.cx, t.cy);
        const pr = G.stagePrice(here, t);
        const hrs = Math.max(1, Math.round(d * 1.3 / CARRIAGE_SPD * MIN_PER_SEC / 60));
        return { icon: '🐴', label: t.n + (G.visited.has(t.id) ? '' : Tr(' (yeni)')), right: Tr`${fmtMoney(pr)} • ${hrs} sa`, fn: () => {
          if (G.law.level > 0) { this.feed(Tr('Aranırken arabacı seni almaz!'), 'warn'); return; }
          if (!G.spend(pr)) return;
          this.closeAll();
          // araba durakta bekler: yol gerçekten alınır, basılı tutulunca kısa sinematikle varılır (js/trainride.js)
          this.fade(() => G.stageStart(here, t), Tr`${t.n} arabasına biniliyor...`);
        } };
      }),
      empty: Tr('Buradan kalkan bir sefer yok.'),
    });
  },
  openBarber() {
    const P = G.player, L = P.look;
    this.menu({
      title: Tr('Berber'), cls: 'small', wallet: true, sub: Tr`Her işlem ${fmtMoney(SVC.barber)}`,
      build: () => {
        const it = [{ header: Tr('Saç') }];
        LOOKS.hairStyle.forEach((_, i) => it.push({ label: hairStyleN(L, i) + (L.hairStyle === i ? ' ✔' : ''), fn: () => { if (G.spend(SVC.barber)) { L.hairStyle = i; P._lk = null; P.clean = Math.min(100, P.clean + 10); } } }));
        if (L.sex === 'm') {
          it.push({ header: Tr('Sakal') });
          LOOKS.beard.forEach((n, i) => it.push({ label: n + (L.beard === i ? ' ✔' : ''), fn: () => { if (G.spend(SVC.barber)) { L.beard = i; L.beardLen = 0.2; P._lk = null; } } }));
        }
        return it;
      },
    });
  },
  openGift(e, R) {
    const P = G.player;
    this.menu({
      title: Tr('Hediye Ver'), sub: R.name, cls: 'small',
      build: () => {
        const ids = Object.keys(P.inv).filter(id => ITEMS[id].gift);
        return ids.map(id => ({ icon: Icons.item(id), label: ITEMS[id].n, right: 'x' + P.inv[id], fn: () => { G.giveGift(e, R, id); this.pop(); } }));
      },
      empty: Tr('Hediye edebileceğin bir şey yok. (Çiçek, çikolata, mücevher…)'),
    });
  },
  openBountyBoard() {
    if (!G.bounties) {
      const W = G.world;
      const crimes = [Tr('Tren soygunu'), Tr('Cinayet'), Tr('At hırsızlığı'), Tr('Banka soygunu'), Tr('Posta arabası soygunu'), Tr('Firar'), Tr('Sığır hırsızlığı')];
      G.bounties = [];
      const big = G.unlocked('gang') ? 1 : 0;   // işini bilene azılı bir çete reisinin ilanı da asılır (js/unlocks.js)
      for (let k = 0; k < 3 + big; k++) {
        const gang = k === 3;
        const cands = W.pois.filter(p => (p.kind === 'landmark' || p.kind === 'camp') && !p.gone);
        const p = pick(cands);
        const sex = chance(0.85) ? 'm' : 'f';
        G.bounties.push({ id: 'b' + G.day + k, name: pick(NAMES[sex]) + ' "' + pick([Tr('Kara'), Tr('Deli'), Tr('Sessiz'), Tr('Kör'), Tr('Kızıl'), Tr('Tilki'), Tr('Çakal'), Tr('Topal')]) + '" ' + pick(NAMES.last), crime: gang ? Tr('Çete reisi') : pick(crimes), gang: gang ? 1 : 0, reward: (gang ? rndi(GANG_PAY[0], GANG_PAY[1]) : rndi(5, 20)) * 5, x: p.x + rnd(-60, 60), y: p.y + rnd(-60, 60), where: p.n, hench: gang ? rndi(GANG_MEN[0], GANG_MEN[1]) : rndi(1, 3) });
      }
    }
    this.menu({
      title: Tr('Ödül İlanları'), cls: 'shop board', side: (it) => it.sideHtml || '',
      build: () => {
        const it = [];
        const A = G.activeBounty, sp = null;
        if (sp) it.push({ html: sp });
        if (A) it.push({ html: `<p class="active-b">${Tr`Aktif: <b>${A.name}</b> — ${A.done ? Tr('Etkisiz hale getirildi. Ödülü bir şerif ofisinden al.') : Tr('{0} civarında.', A.where)}`}</p>` });
        for (const b of G.bounties) {
          it.push({ icon: '📜', label: b.name, right: fmtMoney(b.reward), disabled: !!A, why: Tr('Önce aktif ödül avını tamamla.'),
            sideHtml: `<div class="poster"><div class="po-w">ARANIYOR</div><div class="po-n">${b.name}</div><div class="po-c">${b.crime}</div><div class="po-r">${fmtMoney(b.reward)}</div><div class="po-l">${Tr`Son görüldüğü yer:<br>${b.where}`}</div></div>`,
            fn: () => { G.activeBounty = Object.assign({}, b, { done: false, spawned: false }); G.bounties = G.bounties.filter(x => x !== b); G.setWaypoint(b.x, b.y); this.feed(Tr('📜 Ödül avı kabul edildi. Hedef haritada işaretlendi.')); } });
        }
        return it;
      },
    });
  },
  showSign(x, y) {
    const towns = G.world.towns.slice().sort((a, b) => dist2(a.cx, a.cy, x, y) - dist2(b.cx, b.cy, x, y)).slice(0, 5);
    const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
    const rows = towns.map(t => {
      const a = Math.atan2(t.cy - y, t.cx - x);
      const i = Math.round(((a + TAU) % TAU) / (TAU / 8)) % 8;
      const miles = dist(x, y, t.cx, t.cy) / 1609 * 3.2;
      return `<div class="sign-row"><span class="sa">${arrows[i]}</span><span class="sn">${t.n}</span><span class="sm">${miles.toFixed(1)} mil</span></div>`;
    }).join('');
    this.info(Tr('Yol Tabelası'), `<div class="signboard">${rows}</div>`);
  },
  /* Arsa tabelası: satılık arsa, senin arsan ya da süren inşaat */
  showLot(lot) {
    const t = G.world.towns.find(tw => tw.id === lot.town), mine = G.lotOwned(lot), z = G.lotBiz(lot), hm = G.lotHome(lot);
    if (hm) { this.openHome(hm); return; }
    const card = `<div class="signboard"><div class="sign-row"><span class="sn">${t ? t.n : ''}</span><span class="sm">${lot.w}×${lot.h}</span></div>${mine ? '' : `<div class="sign-row"><span class="sn">${Tr('Fiyat')}</span><span class="sm">$${lot.price}</span></div>`}</div>`;
    const items = [];
    if (z && z.site) items.push({ html: card + `<p>${Tr`Burada ${BUILDINGS[z.type].n} inşa ediliyor. Kalan: ${Math.max(0, z.ready - G.day)} gün.`}</p>` });
    else if (mine) { items.push({ html: card + `<p>${Tr('Bu arsa senin. Üzerine bir işletme ya da kendi evini kurabilirsin.')}</p>` }); items.push({ icon: '🔨', label: Tr('İnşaata Başla'), fn: () => { this.pop(); this.openLotPick(lot); } }); }
    else {
      items.push({ html: card + `<p>${Tr('Arsayı satın alıp üzerine kendi işletmeni ya da evini kurabilirsin. Tapu işleri ilçe binasında da görülür.')}</p>` });
      items.push({ icon: '📜', label: Tr('Arsayı Satın Al'), right: fmtMoney(lot.price), disabled: G.player.money < lot.price, why: Tr('Yeterli paran yok.'), fn: () => { if (G.buyLot(lot)) { this.pop(); this.showLot(lot); } } });
    }
    items.push({ label: Tr('Kapat'), fn: () => this.pop() });
    this.menu({ title: mine ? Tr('Arsan') : Tr('Satılık Arsa'), cls: 'small', items });
  },
  openBuildMenu(lot) {
    const t = G.world.towns.find(tw => tw.id === lot.town);
    this.menu({
      title: Tr('İnşaat'), wallet: true, sub: () => Tr`${t.n} • ${BUILD_DAYS} günde biter`, cls: 'small buildpick', side: (it) => it.side || '',
      build: () => G.lotTypes(lot).sort((a, c) => BIZ[a].p - BIZ[c].p).map(k => {
        const lo = G.bizBuildPrice(k, t, 'eco'), hi = G.bizBuildPrice(k, t, 'lux'), why = G.bizBuildWhy(k, lot);
        return { icon: BICON[k] ? Icons.glyph(BICON[k], '#efe6d2') : '🏪', label: BUILDINGS[k].n, right: fmtRange(lo, hi), disabled: !!why || G.player.money < lo, why: why || Tr('Yeterli paran yok.'),
          side: this.bizSide(k, t) + `<div class="ps-p">${Tr('Dört tasarım: Ekonomik, Normal, Gelişmiş, Lüks.')}</div>`,
          fn: () => this.openTierPick({ type: k, glyph: BICON[k] || 'store', sub: () => Tr`${t.n} • ${BUILD_DAYS} günde biter`,
            note: Tr('Tasarım fiyatı, görünümü ve başlangıç donanımını değiştirir: gösterişli dükkân daha çok müşteri çeker. Sonradan döşeme moduyla geliştirebilirsin.'),
            price: (tr) => G.bizBuildPrice(k, t, tr), pick: (tr) => { if (G.startBuild(lot, k, tr)) this.closeAll(); } }) };
      }),
    });
  },
  /* Oyuncunun kurduğu yapının tasarımı (hazır alınan yapılarda yok): dört kademe, fiyatı ve önizlemesi (dışı ve içi).
     Önizleme yalnızca seçili kademe için, ilk seçildiğinde çizilir. o: { type, glyph, title?, sub, note, price(k), pick(k) } */
  openTierPick(o) {
    const COL = { eco: '#a89a86', std: '#efe6d2', adv: '#a8d0e8', lux: '#f0cc60' };
    const m = this.menu({
      title: o.title || BUILDINGS[o.type].n, sub: o.sub, wallet: true, cls: 'tierpick',
      side: (it) => it.tier ? this.tierSide(o.type, it.tier, o.note) : '',
      build: () => TIER_KEYS.map(k => {
        const pr = o.price(k);
        return { tier: k, icon: Icons.glyph(o.glyph, COL[k]), label: BUILD_TIERS[k].n, right: fmtMoney(pr), disabled: G.player.money < pr, why: Tr('Yeterli paran yok.'), fn: () => o.pick(k) };
      }),
    });
    // normal kademe seçili açılır
    const n = m.el.querySelector('.p-item[data-i="1"]');
    if (n) m.setFocus(n, true);
    return m;
  },
  tierSide(type, k, note) {
    const p = Spr.tierPreview(type, k), T_ = BUILD_TIERS[k];
    const fig = (src, w, cap) => `<figure style="flex:${w} 1 0"><img src="${src}" alt=""><figcaption>${cap}</figcaption></figure>`;
    return `<div class="ps-t">${T_.n}</div><div class="tier-prev" style="max-width:${Math.round((p.ew + p.iw) * 3 + 16)}px">${fig(p.ext, p.ew, Tr('Dışı'))}${fig(p.int, p.iw, Tr('İçi'))}</div>
      <div class="ps-d">${T_.d}</div>${note ? `<div class="ps-e">${note}</div>` : ''}`;
  },
  /* İşletme türü açıklaması (yan panel) */
  bizSide(type, t) {
    const B = BIZ[type], k = G.secOf(type), S = k && G.sectors()[k];
    let inc;
    if (type === 'bank') inc = Tr`Geliri kredi faiziyle mevduat faizi arasındaki farktır. Kasabanın mevduatı: ~${fmtMoney(G.bankPool(t))}, öteki bankalarla paylaşılır.`;
    else {
      const E = G.bizTypeEst(type, t), z = { type }, gs = type === 'warehouse' ? [] : G.bizGoods(z), out = (PRODS[type] || []).filter(p => p.k === 'bulk').map(p => GOODS[p.out].n), rv = t ? t.buildings.filter(x => x.type === type && !x.shut).length : 0;
      inc = Tr`Ortalama bir günde ~${Math.round(E.n)} müşteri, ~${fmtMoney(E.rev)} ciro, ~${fmtMoney(E.net)} kâr. İyi işletilirse iki katına çıkar.`
        + `<br>${type === 'warehouse' ? Tr('Bütün toptan malları alıp satar; kendi dükkânlarına ucuz mal sağlar.') : Tr`Kullandığı mallar: ${gs.map(g => GOODS[g].n).join(', ')}`}`
        + (out.length ? `<br>${Tr`Toptan üretir: <b>${out.join(', ')}</b>`}` : '') + (rv > 1 ? `<br>${Tr`Bu kasabada ${rv - 1} rakibi olur.`}` : '');
    }
    return `<div class="ps-t">${BUILDINGS[type].n}</div><div class="ps-d">${Tr`${BIZ_TIERS[B.tier]} işletme`}</div><div class="ps-e">${inc}</div>`
      + (S ? `<div class="ps-p">${Tr`Sektör: <b>${SECTORS[k].n}</b> — payın ${G.pct(S.share)}`}${S.own ? ` (${SECTOR_LV[S.lv].n})` : ''}</div>` : '');
  },
  /* offer: satmak istemeyen sahibine teklif (js/tycoon.js) */
  confirmBuyBiz(b, offer) {
    const pr = offer ? G.bizOfferPrice(b) : G.bizPrice(b), kr = G.keeperOf(b), A = G.secAfter(b);
    const why = offer ? Tr`Sahibi satmak istemiyor; ancak piyasa fiyatının ${G.pct(SECTOR_LV[A ? A.lv0 : 0].offer - 1)} fazlasına razı olur.` + ' ' : G.bizDistress(b) ? Tr('Sahibi zor durumda, ucuza satıyor.') + ' ' : '';
    const sec = A ? ' ' + Tr`${SECTORS[A.k].n} pazarındaki payın: ${G.pct(A.before)} → ${G.pct(A.share)} (${SECTOR_LV[A.lv].n}).` : '';
    this.confirm(offer ? Tr('Satın Alma Teklifi') : Tr('İşletme Satın Al'), why + Tr`${b.name} — ${fmtMoney(pr)}. ${kr ? Tr`${kr.name} işletmeci olarak kalır.` : ''}` + sec,
      () => { if (G.buyBiz(b, pr)) this.closeAll(); }, Tr('Vazgeç'), offer ? Tr`Teklif Et (${fmtMoney(pr)})` : Tr`Satın Al (${fmtMoney(pr)})`);
  },
  /* Sahip olunan işletmenin menü öğeleri */
  bizItems(b, z) {
    const T = MGR_TRAITS[z.mgr.trait], it = [];
    it.push({ header: Tr('İşletmen') });
    if (z.fin) return it.concat(this.bankItems(b, z));
    const D = z.cur, ask = z.ev.filter(e => e.ask).length;
    it.push({ html: `<div class="biz-card"><div><b>${Tr`Yönetici:`}</b> ${escapeHtml(z.mgr.name)} <span class="dim">(${T.n})</span> &nbsp; ${this.fbStars(z.rat)}</div><div><b>${Tr`Bugün:`}</b> ${Tr`${D.n} müşteri`}, ${fmtMoney(D.rev + D.tip)} &nbsp; <b>${Tr`Dünkü kâr:`}</b> ${this.fbMoney(z.last || 0)}</div><div><b>${Tr`Mal:`}</b> <span class="st-${G.bizStockCls(z)}">${G.bizStockWord(z)}</span> &nbsp; <b>${Tr`Çalışan:`}</b> ${z.staff.length}/${G.bizSlots(z)}</div>${this.bizSecLine(z)}</div>` });
    it.push({ icon: '💵', label: Tr('Kasayı Al'), right: fmtMoney(z.cash), disabled: z.cash < 0.01, why: Tr('Kasa boş.'), fn: () => G.bizCollect(z) });
    it.push({ icon: Icons.glyph('book', '#efe6d2'), label: Tr('İşletme Defteri') + (ask ? ` <span class="st-mid">${Tr`(${ask} karar bekliyor)`}</span>` : ''), fn: () => this.openFirm(z) });
    const why = G.insideB === b ? G.counterWhy(z, b) : Tr('Önce dükkâna gir.');
    it.push({ icon: Icons.glyph('talk', '#efe6d2'), label: Tr('Tezgâha Geç'), disabled: !!why, why, fn: () => G.counterStart(z, b) });
    const op = G.bizOpenAt(z);
    it.push({ icon: Icons.glyph('door', '#efe6d2'), label: op ? Tr('Dükkânı Kapat') : Tr('Dükkânı Aç'), right: op ? '' : Tr`açılış ${pad2(z.hrs[0])}:00`, fn: () => G.bizSet(z, !op) });
    const dl = G.deliverables(b);
    if (dl.length) it.push({ icon: '📦', label: Tr`Mal Teslim Et (${dl.length})`, fn: () => G.deliverGoods(b) });
    if (G.insideB === b) {
      it.push({ icon: Icons.glyph('hammer', '#efe6d2'), label: Tr('Dükkânı Döşe'), fn: () => G.bizDecoStart(z) });
      if (z.cln < 90) it.push({ icon: '🧹', label: Tr('Dükkânı Süpür'), right: '%' + Math.round(z.cln), fn: () => G.bizSweep(z) });
    }
    return it;
  },
  /* Kendi bankan: durum kartı, kâr, yönetim (js/tycoon.js) */
  bankItems(b, z) {
    const F = z.fin, T = MGR_TRAITS[z.mgr.trait], it = [];
    it.push({ html: `<div class="biz-card"><div><b>${Tr`Müdür:`}</b> ${escapeHtml(z.mgr.name)} <span class="dim">(${T.n})</span></div>${this.bankCard(z)}${this.bizSecLine(z)}</div>` });
    if (F.run) it.push({ icon: '💰', cls: 'danger', label: Tr`Paniği Durdur: Sermaye Ekle`, right: fmtMoney(F.run.need), disabled: G.player.money < F.run.need, why: Tr('Yeterli paran yok.'), fn: () => G.bankAdd(z, F.run.need) });
    it.push({ icon: '💵', label: Tr('Kârı Al'), right: fmtMoney(z.cash), disabled: z.cash < 0.01, why: Tr('Kasa boş.'), fn: () => G.bizCollect(z) });
    it.push({ icon: '🏦', label: Tr('Bankayı Yönet'), fn: () => this.openBankMgmt(z) });
    it.push({ icon: '🏦', label: z.bank ? Tr('Kâr hesabına aktarılıyor (%10 kesinti)') : Tr('Kâr kasada birikiyor'), right: z.bank ? Tr('Açık') : Tr('Kapalı'), fn: () => { z.bank = !z.bank; } });
    it.push({ icon: '👤', label: Tr('Müdürü Değiştir'), right: fmtMoney(5), fn: () => this.confirm(Tr('Müdürü Değiştir'), Tr`${z.mgr.name} gönderilir, yerine yeni biri gelir.`, () => G.bizNewMgr(z)) });
    return it;
  },
  bankCard(z) {
    const F = z.fin, v = G.bankVault(F);
    return `<div><b>${Tr`Mevduat:`}</b> ${fmtMoney(F.d)} &nbsp; <b>${Tr`Krediler:`}</b> ${fmtMoney(F.l)}</div>`
      + `<div><b>${Tr`Kasa:`}</b> <span class="${v < F.d * 0.2 ? 'st-low' : ''}">${fmtMoney(Math.max(0, v))}</span> &nbsp; <b>${Tr`Sermaye:`}</b> <span class="${F.e < 0 ? 'st-low' : ''}">${fmtMoney(F.e)}</span></div>`
      + `<div><b>${Tr`Güven:`}</b> <span class="${F.tr > 0.6 ? 'st-ok' : F.tr > 0.35 ? 'st-mid' : 'st-low'}">${G.bankTrustWord(F.tr)}</span> &nbsp; <b>${Tr`Dünkü kâr:`}</b> <span class="${F.prof < 0 ? 'st-low' : ''}">${fmtMoney(F.prof)}</span></div>`
      + (F.run ? `<div class="st-low">${Tr`Ödemeler durdu: kuyruktakiler ${fmtMoney(F.run.need)} bekliyor. ${Math.max(0, F.run.until - G.day)} gün içinde sermaye eklemezsen banka batar.`}</div>` : '');
  },
  /* Faiz, kredi politikası, bekçi ve sermaye */
  openBankMgmt(z) {
    const F = z.fin, side = (n, d) => `<div class="ps-t">${n}</div><div class="ps-e">${d}</div>`;
    this.menu({
      title: Tr('Banka Yönetimi'), wallet: true, cls: 'small', sub: () => G.bizName(z), side: (it) => it.side || '',
      build: () => {
        const it = [{ html: `<div class="biz-card">${this.bankCard(z)}</div>` }];
        if (F.run) it.push({ icon: '💰', cls: 'danger', label: Tr`Paniği Durdur: Sermaye Ekle`, right: fmtMoney(F.run.need), disabled: G.player.money < F.run.need, why: Tr('Yeterli paran yok.'), fn: () => G.bankAdd(z, F.run.need) });
        it.push({ header: Tr('Mevduat Faizi') });
        BANK.rates.forEach((R, i) => it.push({ icon: F.rd === i ? '✔' : '', label: R.n, right: Tr`yıllık ${G.pct(R.r, 1)}`, side: side(R.n, R.d), fn: () => { F.rd = i; } }));
        it.push({ header: Tr('Kredi Politikası') });
        BANK.lends.forEach((L, i) => it.push({ icon: F.rl === i ? '✔' : '', label: L.n, right: Tr`faiz ${G.pct(L.r, 1)}`, side: side(L.n, L.d), fn: () => { F.rl = i; } }));
        it.push({ header: Tr('Güvenlik ve Sermaye') });
        it.push({ icon: '🔫', label: F.g ? Tr('Bekçi: Var') : Tr('Bekçi: Yok'), right: Tr`${fmtMoney(BANK.guard)}/gün`, side: side(Tr('Bekçi'), Tr('Silahlı bir bekçi soyguncuları caydırır ve halkın güvenini artırır.')), fn: () => { F.g = !F.g; } });
        const sc = side(Tr('Sermaye'), Tr('Sermaye, bankanın kendi parasıdır: zararları karşılar, kasayı doldurur ve güven verir. Panik anında kuyruktakilere önce sermaye ödenir.'));
        for (const v of [100, 500]) it.push({ icon: '💰', label: Tr('Sermaye Ekle'), right: fmtMoney(v), side: sc, disabled: G.player.money < v, why: Tr('Yeterli paran yok.'), fn: () => G.bankAdd(z, v) });
        const fr = G.bankFree(z);
        it.push({ icon: '💵', label: Tr('Sermaye Çek'), right: fmtMoney(Math.min(100, fr)), side: sc, disabled: fr < 0.01, why: Tr('Kasada çekilebilecek sermaye yok.'), fn: () => G.bankTake(z, 100) });
        it.push({ icon: '💵', label: Tr('Bütün Serbest Sermayeyi Çek'), right: fmtMoney(fr), side: sc, disabled: fr < 0.01, why: Tr('Kasada çekilebilecek sermaye yok.'), fn: () => G.bankTake(z, fr) });
        return it;
      },
    });
  },
  /* ---- Petrol (js/tycoon.js) ---- */
  oilWellWord(w) { return !w ? '' : w.s === 'dig' ? Tr`sondaj (${Math.max(0, w.t - G.day)} gün)` : w.s === 'dry' ? Tr('kuru') : w.s === 'gush' ? Tr('fışkıran') : Tr('üretimde'); },
  oilCard(i) {
    const O_ = G.tycoon.oil, f = O_.f[i], F = G.oilFields()[i], cap = G.oilCap(i);
    const wl = f.w.map(w => this.oilWellWord(w)).filter(Boolean);
    return `<div><b>${Tr`Sahibi:`}</b> ${G.oilOwnerName(f)}</div>`
      + `<div><b>${Tr`Kuleler:`}</b> ${wl.length ? wl.join(', ') : Tr('henüz yok')} <span class="dim">(${wl.length}/${OIL_WELLS.length})</span></div>`
      + `<div><b>${Tr`Rezerv:`}</b> <span class="${f.rem < F.res * 0.2 ? 'st-low' : ''}">${G.pct(f.rem / F.res)}</span> &nbsp; <b>${Tr`Günlük üretim:`}</b> ${Tr`${Math.round(cap)} varil`}</div>`
      + `<div><b>${Tr`Varil fiyatı:`}</b> ${fmtMoney(G.oilPrice() * O_.mk)}${O_.ref && O_.ref.done ? ` <span class="dim">(${Tr`rafineriyle ${fmtMoney(G.oilSell())}`})</span>` : ''}</div>`;
  },
  openOilField(i) {
    const t = G.oilTown(i), f = G.tycoon.oil.f[i], pos = G.oilPos(i);
    this.menu({
      title: Tr('Petrol Sahası'), wallet: true, cls: 'small', sub: () => G.oilName(i),
      build: () => {
        const it = [{ html: `<div class="biz-card">${this.oilCard(i)}</div>` }], why = G.oilWhy(i);
        if (f.own === null) { const pr = G.oilLandPrice(); it.push({ icon: '📜', label: Tr('Araziyi Satın Al'), right: fmtMoney(pr), disabled: !!why || G.player.money < pr, why: why || Tr('Yeterli paran yok.'), fn: () => this.confirmOilLand(i) }); }
        else if (f.own !== 'p') { const pr = G.oilOfferPrice(i); it.push({ icon: '💰', label: G.tycoon.dist['o' + i] ? Tr('Sahayı Ucuza Satın Al') : Tr('Satın Alma Teklifi Yap'), right: fmtMoney(pr), disabled: !!why || G.player.money < pr, why: why || Tr('Yeterli paran yok.'), fn: () => this.confirmOilLand(i) }); }
        else {
          const k = G.oilFreeSpot(i), no = k < 0 ? Tr('Sahada kule kuracak yer kalmadı.') : f.rem <= 0 ? Tr('Bu sahanın petrolü tükendi.') : '';
          it.push({ icon: '🛢', label: Tr('Sondaj Kulesi Kur'), right: fmtMoney(OIL.well), disabled: !!no || G.player.money < OIL.well, why: no || Tr('Yeterli paran yok.'), fn: () => G.oilDrill(i) });
        }
        it.push({ icon: '📍', label: Tr('Haritada İşaretle'), fn: () => { G.setWaypoint(pos.x, pos.y); this.feed(Tr('Petrol sahası haritada işaretlendi.')); } });
        it.push({ html: `<p class="dim">${Tr`Kuru kuyu olasılığı %${Math.round(OIL.dry * 100)}; kuyuların üretimi rezerv azaldıkça düşer. Petrol her gün satılır, para hesabına yatar.`}</p>` });
        return it;
      },
    });
  },
  confirmOilLand(i) {
    const f = G.tycoon.oil.f[i], t = G.oilTown(i), rival = f.own !== null && f.own !== 'p';
    const pr = rival ? G.oilOfferPrice(i) : G.oilLandPrice();
    this.confirm(rival ? Tr('Satın Alma Teklifi') : Tr('Petrol Arazisi'), rival ? Tr`${OIL_COS[f.own]}, ${t.n} yakınlarındaki sahasını kuyularıyla birlikte ${fmtMoney(pr)} karşılığında devretmeye razı.` : Tr`${t.n} yakınlarındaki sızıntılı arazi — ${fmtMoney(pr)}.`,
      () => { if (G.oilBuyLand(i)) this.closeAll(); }, Tr('Vazgeç'), rival ? Tr`Teklif Et (${fmtMoney(pr)})` : Tr`Satın Al (${fmtMoney(pr)})`);
  },
  /* İlçe binası → Petrol: bilinen sahalar, rafineri */
  oilMarketItems(here) {
    const O_ = G.tycoon.oil, it = [];
    if (G.year < OIL.year) return [{ html: `<p class="dim">${Tr`Henüz kimse petrolle ilgilenmiyor. ${OIL.year} yılından sonra kara sızıntılı araziler değerlenecek.`}</p>` }];
    it.push({ header: Tr('Rafineri') });
    const R = O_.ref;
    const refSide = `<div class="ps-t">${Tr('Rafineri')}</div><div class="ps-e">${Tr`Ham petrolü gazyağına ve benzine çevirir: bütün petrolün ${OIL.refMul} katı fiyata satılır. Demiryolu istasyonu olan bir kasabaya kurulur; ${OIL.refDays} günde biter.`}</div>`;
    if (R) it.push({ icon: Icons.glyph('refinery', '#efe6d2'), label: R.done ? Tr`Rafinerin: ${G.bizTown(R.town).n}` : Tr`Rafineri inşaatı: ${G.bizTown(R.town).n}`, right: R.done ? '' : Tr`${Math.max(0, R.ready - G.day)} gün`, side: refSide, fn: () => this.openOilOverview() });
    else { const why = G.refWhy(here); it.push({ icon: Icons.glyph('refinery', '#efe6d2'), label: Tr`Rafineri Kur: ${here.n}`, right: fmtMoney(OIL.ref), disabled: !!why || G.player.money < OIL.ref, why: why || Tr('Yeterli paran yok.'), side: refSide, fn: () => { if (G.refBuild(here)) this.closeAll(); } }); }
    const L = O_.f.map((f, i) => i).filter(i => O_.f[i].known).sort((a, c) => { const A = G.oilPos(a), C = G.oilPos(c); return dist(here.cx, here.cy, A.x, A.y) - dist(here.cx, here.cy, C.x, C.y); });
    it.push({ header: Tr('Petrol Sahaları') });
    if (!L.length) it.push({ html: `<p class="dim">${Tr('Bilinen bir petrol sahası yok. Kırlarda kara, yağlı sızıntılar ara; gazeteler de yeni bulunan sahaları yazar.')}</p>` });
    for (const i of L) {
      const f = O_.f[i], pr = f.own === null ? G.oilLandPrice() : f.own === 'p' ? 0 : G.oilOfferPrice(i);
      it.push({ icon: Icons.glyph('derrick', f.own === 'p' ? '#f0cc60' : '#efe6d2'), label: `${G.oilName(i)} <span class="dim">— ${G.oilOwnerName(f)}</span>`, right: pr ? fmtMoney(pr) : '', side: `<div class="ps-t">${Tr('Petrol Sahası')}</div><div class="ps-e">${this.oilCard(i)}</div>`, fn: () => this.openOilField(i) });
    }
    return it;
  },
  /* Petrol işlerinin özeti: fiyat, rafineri, sahalar */
  openOilOverview() {
    this.menu({ title: Tr('Petrol İşlerin'), cls: 'small', wallet: true, build: () => [{ html: this.oilJournal(true) }, ...G.tycoon.oil.f.map((f, i) => i).filter(i => G.tycoon.oil.f[i].own === 'p').map(i => ({ icon: Icons.glyph('derrick', '#f0cc60'), label: G.oilName(i), right: Tr`${Math.round(G.oilCap(i))} varil/gün`, fn: () => this.openOilField(i) }))] });
  },
  oilJournal(full) {
    const O_ = G.tycoon && G.tycoon.oil;
    if (!O_ || G.year < OIL.year) return '';
    const mine = O_.f.map((f, i) => i).filter(i => O_.f[i].own === 'p');
    if (!mine.length && !O_.ref && !full) return O_.f.some(f => f.known) ? `<h3 class="jr-h">${Tr`Petrol`}</h3><p class="jr-note">${Tr`Bilinen petrol sahaları var. İlçe binasından ya da sızıntıların başından araziyi satın alıp sondaj kulesi kurabilirsin. Varilin fiyatı bugün ${fmtMoney(G.oilPrice() * O_.mk)}.`}</p>` : '';
    let h = `<h3 class="jr-h">${Tr`Petrol`}</h3>`;
    if (mine.length) {
      h += `<table class="jr-biz"><tr><th>${Tr`Saha`}</th><th>${Tr`Kuleler`}</th><th>${Tr`Rezerv`}</th><th>${Tr`Günlük üretim`}</th></tr>`;
      for (const i of mine) { const f = O_.f[i], F = G.oilFields()[i]; h += `<tr><td>${G.oilName(i)}</td><td>${f.w.filter(OIL_OK).length}/${f.w.filter(Boolean).length}</td><td class="${f.rem < F.res * 0.2 ? 'st-low' : ''}">${G.pct(f.rem / F.res)}</td><td>${Tr`${Math.round(G.oilCap(i))} varil`}</td></tr>`; }
      h += `</table>`;
    }
    const R = O_.ref;
    h += `<p class="jr-note">${Tr`Varilin fiyatı bugün ${fmtMoney(G.oilPrice() * O_.mk)}; senin petrolün ${fmtMoney(G.oilSell())}. Dün ${Math.round(O_.prod)} varil satıldı (${fmtMoney(O_.rev)}); bugüne dek toplam ${fmtMoney(O_.total)}.`}</p>`;
    h += `<p class="jr-note">${R ? (R.done ? Tr`Rafinerin ${G.bizTown(R.town).n} istasyonunun yanında çalışıyor.` : Tr`Rafinerin ${G.bizTown(R.town).n} istasyonunun yanında yapılıyor: ${Math.max(0, R.ready - G.day)} gün kaldı.`) : Tr`Rafinerin yok: istasyonu olan bir kasabanın ilçe binasından kurabilirsin; petrolün ${OIL.refMul} katı fiyata satılır.`}</p>`;
    return h + `<p class="jr-note">${Tr`Elektrik yaygınlaştıkça gazyağına talep düşer; otomobiller yaygınlaştıkça benzine talep artar.`}</p>`;
  },
  /* İşletmenin sektörü ve oradaki hakimiyetin (js/tycoon.js) */
  bizSecLine(z) {
    const k = G.secOf(z.type);
    if (!k) return '';
    const S = G.sectors()[k], L = SECTOR_LV[S.lv];
    return `<div><b>${Tr`Sektör:`}</b> ${SECTORS[k].n} <span class="dim">— ${Tr`payın ${G.pct(S.share)}`}</span> <span class="sc-l${S.lv}">${L.n}</span>${S.lv ? ` <span class="dim">(${Tr`gelir +${G.pct(L.inc - 1)}`})</span>` : ''}</div>`;
  },
  /* Toptan mal satışı */
  openGoods(b) {
    const own = G.bizOf(b);
    this.menu({
      title: own ? Tr('Depodan Mal Al') : Tr('Toptan Mal'), wallet: true, sub: () => own ? G.bizName(own) : b.name, cls: 'small goods', side: (it) => it.side || '',
      build: () => {
        const it = [], need = G.goodsNeeded(), side = (g) => { const K = GOODS[g], use = Object.keys(BIZ_T).filter(t => t !== 'warehouse' && G.typeUses(t, g)).map(t => BUILDINGS[t].n); return `<div class="ps-big">${Icons.good(g, 'ic big')}</div><div class="ps-t">${K.n}</div>${use.length ? `<div class="ps-e">${Tr`Kullananlar: ${use.join(', ')}`}</div>` : ''}<div class="ps-p">${Tr`Bu kasabadaki değeri: ${fmtMoney(G.goodTown(g, b.town))}`}</div>`; };
        for (const { g, p, own: n } of own || G.unlocked('trade') ? G.goodsAt(b) : []) {
          const w = need[g] || 0, S = side(g), con = G.conActive().find(c => c.g === g);
          it.push({ header: `${GOODS[g].n}${n ? ` ×${n}` : ''}${w && !own ? Tr` — işletmelerinin ihtiyacı: ${w}` : ''}${con ? ` · ${Tr`sözleşme: ${con.n - con.done}`}` : ''}` });
          for (const k of [1, 2, 4, 8]) if (!n || k <= n) it.push({ icon: Icons.good(g), label: Tr`${k} sandık`, right: own ? '' : fmtMoney(p * k), side: S, disabled: !own && G.player.money < p * k, why: Tr('Yeterli paran yok.'), fn: () => { G.buyGoods(b, g, p, k); this.closeAll(); } });
        }
        if (!own) {   // yanındaki sandıkları sat
          const C = {}; for (const c of G.cratesNear(b)) C[c.g] = (C[c.g] || 0) + 1;
          const L = Object.keys(C).filter(g => G.goodsBuyer(b, g));
          if (L.length) { it.push({ header: Tr('Yanındaki Malı Sat') }); for (const g of L) { const q = G.goodsBuyer(b, g), k = Math.min(C[g], q.n), pr = G.goodsBuyPrice(b, g); it.push({ icon: Icons.good(g), label: `${GOODS[g].n} ×${Math.max(1, k)}`, right: fmtMoney(pr * Math.max(1, k)), side: side(g), disabled: k < 1, why: Tr('Bugün bundan daha fazla almazlar.'), fn: () => G.sellGoods(b, g, k) }); } }
        }
        return it;
      },
    });
  },
  /* Nakliyeciler: iş arayanlar ve çalışanların */
  openHaulers(b) {
    const t = G.world.towns.find(x => x.id === b.town) || G.nearestTown(b.door.x, b.door.y);
    const traitSide = (k, name) => `<div class="ps-t">${escapeHtml(name)}</div><div class="ps-d">${HAUL_TRAITS[k].n}</div><div class="ps-e">${HAUL_TRAITS[k].d}<br>${Tr`Peşin ${fmtMoney(HAUL_HIRE)}, günlük maaş ${fmtMoney(HAUL_TRAITS[k].wage)}. Arabası ${HAUL_CAP} sandık taşır.`}</div>`;
    this.menu({
      title: Tr('Nakliyeciler'), wallet: true, sub: () => t.n, cls: 'small', side: (it) => it.side || '',
      build: () => {
        const it = [];
        if (G.haulers.length) {
          it.push({ header: Tr('Nakliyecilerin') });
          for (const h of G.haulers) it.push({ icon: '🚚', label: `${escapeHtml(h.name)} <span class="dim">(${HAUL_TRAITS[h.trait].n})</span>`, right: Tr('İşten Çıkar'), side: traitSide(h.trait, h.name) + `<div class="ps-p">${escapeHtml(G.haulStatus(h))}</div>`, fn: () => this.confirm(Tr('İşten Çıkar'), Tr`${h.name} ile yollarını ayırmak istiyor musun?`, () => G.fireHauler(h)) });
        }
        const C = G.haulCandidates(t);
        it.push({ header: Tr('İş Arayanlar') });
        for (const c of C) it.push({ icon: '🚚', label: `${escapeHtml(c.name)} <span class="dim">(${HAUL_TRAITS[c.trait].n})</span>`, right: Tr`${fmtMoney(HAUL_HIRE)} + ${fmtMoney(HAUL_TRAITS[c.trait].wage)}/gün`, side: traitSide(c.trait, c.name), disabled: G.haulers.length >= G.haulMax() || G.player.money < HAUL_HIRE, why: G.haulers.length >= G.haulMax() ? Tr`En fazla ${G.haulMax()} nakliyeci tutabilirsin.` : Tr('Yeterli paran yok.'), fn: () => { G.hireHauler(c, b); } });
        return it;
      },
    });
  },
  /* Korumalar: tuttukların ve kasabada iş arayan silahşorlar (js/guards.js) */
  openGuards(b) {
    const t = G.world.towns.find(x => x.id === b.town) || G.nearestTown(b.door.x, b.door.y);
    const side = (k, name, extra) => { const T = GUARD_TRAITS[k]; return `<div class="ps-t">${escapeHtml(name)}</div><div class="ps-d">${T.n}</div><div class="ps-e">${T.d}<br>${Tr`Silahı: ${WEAPONS[T.weapon].n} · Can ${T.hp}`}<br>${Tr`Peşin ${fmtMoney(G.guardFee(k))}, günlük ücret ${fmtMoney(T.wage)}.`}</div>${extra || ''}`; };
    this.menu({
      title: Tr('Korumalar'), wallet: true, sub: () => t.n, cls: 'small guardmenu', side: (it) => it.side || '',
      build: () => {
        const it = [];
        if (G.guards.length) {
          it.push({ header: Tr('Korumaların') });
          for (const g of G.guards) it.push({ icon: '🛡', label: `${escapeHtml(g.name)} <span class="dim">(${GUARD_TRAITS[g.trait].n})</span>`, right: Tr('İşine Son Ver'), side: side(g.trait, g.name, `<div class="ps-p">${escapeHtml(G.guardStatus(g))}</div>`), fn: () => this.confirm(Tr('İşine Son Ver'), Tr`${g.name} ile yollarını ayırmak istiyor musun? Peşin ödediğin bedel geri gelmez.`, () => G.guardLeave(g, 'fired')) });
        }
        const why = G.guardWhy();
        it.push({ header: Tr('İş Arayan Silahşorlar') });
        for (const c of G.guardCandidates(t)) { const fee = G.guardFee(c.trait); it.push({ icon: '🔫', label: `${escapeHtml(c.name)} <span class="dim">(${GUARD_TRAITS[c.trait].n})</span>`, right: Tr`${fmtMoney(fee)} + ${fmtMoney(GUARD_TRAITS[c.trait].wage)}/gün`, side: side(c.trait, c.name), disabled: !!why || G.player.money < fee, why: why || Tr('Yeterli paran yok.'), fn: () => G.hireGuard(c) }); }
        return it;
      },
    });
  },
  /* İlçe binası / tapu dairesi: satılık işletmeler ve arsalar */
  openBizMarket(b) {
    const here = G.world.towns.find(t => t.id === b.town) || G.nearestTown(G.player.x, G.player.y);
    // rakipler ve petrol sırası gelince açılır (js/unlocks.js)
    const T_ = [[0, Tr('İşletmeler')], [1, Tr('Arsalar')], ...(G.unlocked('rivals') ? [[2, Tr('Rakipler')]] : []), ...(G.unlocked('oil') ? [[3, Tr('Petrol')]] : [])];
    this.menu({
      title: Tr('Satılık İşletmeler'), wallet: true, cls: 'small bizmarket', side: (it) => it.side || '',
      tabs: T_.map(q => q[1]),
      build: (m) => {
        const tab = T_[m.tab][0];
        const towns = G.world.towns.filter(t => t === here || G.visited.has(t.id)).sort((a, c) => dist(here.cx, here.cy, a.cx, a.cy) - dist(here.cx, here.cy, c.cx, c.cy));
        const it = [];
        if (tab === 3) return this.oilMarketItems(here);
        for (const t of towns) {
          if (tab === 0) {
            const list = t.buildings.filter(x => G.bizForSale(x));
            if (!list.length) continue;
            it.push({ header: t.n });
            for (const x of list) { const pr = G.bizPrice(x); it.push({ icon: BICON[x.type] ? Icons.glyph(BICON[x.type], '#efe6d2') : '🏪', label: BUILDINGS[x.type].n + (G.bizDistress(x) ? ` <span class="st-mid">${Tr('(zor durumda)')}</span>` : ''), right: fmtMoney(pr), disabled: G.player.money < pr, why: Tr('Yeterli paran yok.'), side: this.bizSide(x.type, t), fn: () => this.confirmBuyBiz(x) }); }
          } else if (tab === 2) {
            // satmak istemeyen rakipler: teklifle alınır (bedel hakimiyetin arttıkça düşer)
            const list = t.buildings.filter(x => G.bizOfferable(x));
            if (!list.length) continue;
            it.push({ header: t.n });
            for (const x of list) { const pr = G.bizOfferPrice(x), why = G.bizOfferWhy(x); it.push({ icon: BICON[x.type] ? Icons.glyph(BICON[x.type], '#efe6d2') : '🏪', label: BUILDINGS[x.type].n, right: fmtMoney(pr), disabled: !!why || G.player.money < pr, why: why || Tr('Yeterli paran yok.'), side: this.bizSide(x.type, t) + `<div class="ps-p">${Tr('Sahibi satmak istemiyor; teklifin piyasa fiyatının üstünde olmalı. Pazardaki hakimiyetin arttıkça rakipler daha ucuza razı olur.')}</div>`, fn: () => this.confirmBuyBiz(x, true) }); }
          } else {
            const lots = (t.lots || []).filter(l => G.lotFree(l));
            if (!lots.length) continue;
            it.push({ header: t.n });
            for (const l of lots) {
              if (G.lotOwned(l)) it.push({ icon: '🔨', label: Tr`Arsan (${l.w}×${l.h}) — İnşaata Başla`, fn: () => this.openLotPick(l) });
              else it.push({ icon: '📜', label: Tr`Arsa ${l.w}×${l.h}`, right: fmtMoney(l.price), disabled: G.player.money < l.price, why: Tr('Yeterli paran yok.'), side: `<div class="ps-t">${Tr`Arsa ${l.w}×${l.h}`}</div><div class="ps-e">${Tr('Sığan işletmeler:')} ${G.lotTypes(l).map(k => BUILDINGS[k].n).join(', ')}</div>`, fn: () => G.buyLot(l) });
            }
          }
        }
        return it;
      },
      empty: Tr('Şu an satılık bir şey yok. Başka kasabaları gezdikçe liste genişler.'),
    });
  },
  showTreasureMap() {
    const T_ = G.treasure;
    if (!T_) { this.info(Tr('Hazine Haritası'), `<p>${Tr`Harita çok eski ve okunmuyor.`}</p>`); return; }
    this.menu({
      title: Tr('Hazine Haritası'), cls: 'small',
      items: [
        { html: `<div class="tmap"><p>${Tr`Kurşun kalemle çizilmiş eski bir harita. Kenarında şöyle yazıyor:`}</p><p class="quote">${Tr`"${T_.region} bölgesinde, <b>${T_.hint}</b> yakınlarında. Taze toprağı ara, kürekle kaz."`}</p></div>` },
        { label: Tr('Bölgeyi Haritada İşaretle'), fn: () => { G.setWaypoint(T_.x + rnd(-200, 200), T_.y + rnd(-200, 200)); this.pop(); this.feed(Tr('Yaklaşık bölge işaretlendi. Yakınlarda taze toprak ara.')); } },
        { label: Tr('Kapat'), fn: () => this.pop() },
      ],
    });
  },

  /* ================= MİNİ OYUNLAR ================= */
  openBlackjack() {
    const P = G.player;
    const el = el_('div', 'modal panel blackjack');
    const st = { bet: 0.1, phase: 'bet', deck: [], ph: [], dh: [], msg: '' };
    const newDeck = () => { const d = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ r, s }); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
    const val = h => { let v = 0, a = 0; for (const c of h) { const x = c.r > 10 ? 10 : c.r; v += x === 1 ? 11 : x; if (x === 1) a++; } while (v > 21 && a) { v -= 10; a--; } return v; };
    const card = (c, hide) => hide ? '<div class="card back"></div>' : `<div class="card ${c.s % 2 ? 'red' : ''}"><span>${['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c.r]}</span><span>${'♠♥♣♦'[c.s]}</span></div>`;
    const bets = [0.1, 0.25, 0.5, 1], B = (a, t, c = '', dis) => `<button type="button" class="pk-b ${c}" data-a="${a}"${dis ? ' disabled' : ''}>${t}</button>`;
    const btns = () => st.phase === 'bet'
      ? this.betStep(Tr('Bahis'), fmtMoney(st.bet), st.bet > bets[0], st.bet < bets[3]) + B('deal', Tr('Dağıt'), 'pref') + B('leave', Tr('Kalk'))
      : B('hit', Tr('Kart Çek'), 'pref') + B('stand', Tr('Dur')) + B('dbl', Tr('İkiye Katla'), '', st.ph.length !== 2 || P.money < st.bet);
    const draw = () => {
      const pv = val(st.ph), dv = val(st.dh);
      el.innerHTML = `<div class="p-head"><div class="p-title">${Tr`Yirmi Bir`}</div><div class="p-sub">${Tr`Cüzdan: ${fmtMoney(P.money)} • Bahis: ${fmtMoney(st.bet)}`}</div></div>
        <div class="bj-table"><div class="bj-h"><div class="bj-l">${Tr`Krupiye ${st.phase === 'play' ? '' : '(' + dv + ')'}`}</div><div class="bj-c">${st.dh.map((c, i) => card(c, st.phase === 'play' && i === 1)).join('')}</div></div>
        <div class="bj-msg">${st.msg}</div>
        <div class="bj-h"><div class="bj-l">${Tr`Sen (${pv})`}</div><div class="bj-c">${st.ph.map(c => card(c)).join('')}</div></div></div>
        <div class="pk-btns">${btns()}</div>
        <div class="p-foot">${Tr`${st.phase === 'play' ? Tr`${Input.glyph('confirm')} Kart Çek &nbsp; ${Input.glyph('alt')} Dur &nbsp; ${Input.glyph('alt2')} İkiye Katla` : Tr`◀ ▶ Bahis &nbsp; ${Input.glyph('confirm')} Dağıt`} &nbsp; ${Input.glyph('back')} Kalk`}</div>`;
    };
    const finish = () => {
      while (val(st.dh) < 17) st.dh.push(st.deck.pop());
      const pv = val(st.ph), dv = val(st.dh);
      let win = 0;
      if (pv > 21) { st.msg = Tr('Battın!'); win = -1; }
      else if (dv > 21 || pv > dv) { st.msg = Tr('Kazandın!'); win = 1; }
      else if (pv === dv) { st.msg = Tr('Berabere.'); win = 0; }
      else { st.msg = Tr('Kasa kazandı.'); win = -1; }
      if (win > 0) { const bj = pv === 21 && st.ph.length === 2; P.money += st.bet * (bj ? 2.5 : 2); G.stat('bjWins', 1); Audio_.ui('cash'); if (bj) st.msg = Tr('Blackjack!'); } else if (win < 0) G.qEvent('gambleLost');
      else if (win === 0) P.money += st.bet;
      st.phase = 'bet';
      draw();
    };
    const m = this.makeModal(el, { customInput: true });
    m.update = (dt) => {
      const I = Input;
      if (m.born >= this.frame - 1) return;
      if (I.pressed('back')) { this.pop(m); return; }
      if (st.phase === 'bet') {
        if (I.nav('left', dt)) act('n', -1);
        if (I.nav('right', dt)) act('n', 1);
        if (I.pressed('confirm')) act('deal');
      } else if (I.pressed('confirm')) act('hit');
      else if (I.pressed('alt')) act('stand');
      else if (I.pressed('alt2')) act('dbl');
    };
    const act = (a, d) => {
      if (a === 'leave') { this.pop(m); return; }
      if (st.phase === 'bet') {
        if (a === 'n') { st.bet = bets[clamp(bets.indexOf(st.bet) + d, 0, 3)]; draw(); }
        else if (a === 'deal') {
          if (P.money < st.bet) { this.feed(Tr('Yeterli paran yok.'), 'warn'); return; }
          P.money -= st.bet;
          if (st.deck.length < 15) st.deck = newDeck();
          st.ph = [st.deck.pop(), st.deck.pop()]; st.dh = [st.deck.pop(), st.deck.pop()];
          if (G.hasPerk('gambler') && val(st.ph) < 12 && chance(0.25)) st.ph[1] = st.deck.pop();
          st.phase = 'play'; st.msg = '';
          Audio_.ui('pick');
          if (val(st.ph) === 21) finish(); else draw();
        }
      } else if (a === 'hit') { st.ph.push(st.deck.pop()); Audio_.ui('pick'); if (val(st.ph) > 21) finish(); else draw(); }
      else if (a === 'stand') finish();
      else if (a === 'dbl' && st.ph.length === 2 && P.money >= st.bet) { P.money -= st.bet; st.bet *= 2; st.ph.push(st.deck.pop()); finish(); st.bet /= 2; draw(); }
    };
    // düğmeler; bahis aşamasında masaya tıklamak kâğıt dağıtır. ✕ ve tuş simgeleri kendi işini yapar
    el.addEventListener('click', (e) => {
      const n = e.target.closest('[data-n]'), b = e.target.closest('[data-a]');
      if (n) act('n', +n.dataset.n); else if (b) act(b.dataset.a); else if (st.phase === 'bet' && e.target.closest('.bj-table')) act('deal');
    });
    draw();
    this.push(m);
  },
  /* Maymuncuk: gösterge tatlı bölgedeyken bas, bütün pimleri yerine oturt.
     Iskalarsan kilit tıkırdar; maymuncuk kırılabilir. */
  /* Maymuncuk: kapı (b) ya da kasa, sandık, ofis kapısı (opts: name, pins, onOpen, noise [x, y]; js/ruins.js) */
  openLockpick(b, opts = {}) {
    const P = G.player;
    if (!P.has('lockpick')) { this.feed(Tr('Maymuncuğun yok.'), 'warn'); return; }
    const pins = opts.pins || (b.def.svc.includes('robbank') ? 5 : b.def.lock ? 3 : 4);
    const name = opts.name || b.name, nz = opts.noise || (b ? [b.door.x, b.door.y] : [P.x, P.y]);
    const el = el_('div', 'modal panel lockpick');
    const st = { k: 0, pins, pos: 0, dir: 1, zone: rnd(0.25, 0.75), w: 0.17, done: false, msg: '', flash: 0 };
    const speed = () => 0.8 + st.k * 0.22;
    const draw = () => {
      el.innerHTML = `<div class="p-head"><div class="p-title">${Tr`Maymuncuk`}</div><div class="p-sub">${escapeHtml(name)} · ${Tr`Maymuncuk: ${P.count('lockpick')}`}</div></div>
        <div class="lp-pins">${Array.from({ length: pins }, (_, i) => `<i class="${i < st.k ? 'set' : i === st.k && !st.done ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="lp-bar ${st.flash > 0 ? 'miss' : ''}"><div class="lp-zone" style="left:${(st.zone - st.w / 2) * 100}%;width:${st.w * 100}%"></div><i style="left:${st.pos * 100}%"></i></div>
        <div class="arm-msg">${st.msg || Tr('Gösterge yeşil bölgedeyken bas.')}</div>
        <div class="p-foot">${Tr`${Input.glyph('confirm')} Pimi it &nbsp; ${Input.glyph('back')} Vazgeç`}</div>`;
    };
    const m = this.makeModal(el, { customInput: true, noFocus: true });
    m.lock = st;
    m.tryPin = () => {
      if (st.done) return;
      if (Math.abs(st.pos - st.zone) <= st.w / 2) {
        st.k++; Audio_.play(st.k >= pins ? 'lock_open' : 'lock_pin', { rate: 1 + st.k * 0.04 });
        if (st.k >= pins) { st.done = true; st.msg = Tr('Kilit açıldı!'); draw(); if (opts.onOpen) opts.onOpen(); else G.pickLock(b); setTimeout(() => this.pop(m), 450); return; }
        st.zone = rnd(0.2, 0.8); st.msg = '';
      } else {
        st.flash = 0.3; Audio_.play('lock_pin', { rate: 0.7, vol: 1.2 });
        G.noise(nz[0], nz[1], 70, 'quiet');
        if (chance(0.4)) {
          P.removeItem('lockpick', 1);
          if (!P.has('lockpick')) { st.done = true; st.msg = Tr('Maymuncuk kırıldı. Başka maymuncuğun kalmadı.'); draw(); setTimeout(() => this.pop(m), 900); return; }
          st.msg = Tr('Maymuncuk kırıldı! Yenisiyle baştan başla.'); st.k = 0; st.zone = rnd(0.25, 0.75);
        } else st.msg = Tr('Iskaladın, kilit tıkırdadı.');
      }
      draw();
    };
    m.update = (dt) => {
      if (st.done) return;
      st.pos += st.dir * speed() * dt;
      if (st.pos >= 1) { st.pos = 1; st.dir = -1; } else if (st.pos <= 0) { st.pos = 0; st.dir = 1; }
      if (st.flash > 0) st.flash -= dt;
      const bar = $('.lp-bar i', el); if (bar) bar.style.left = st.pos * 100 + '%';
      const lb = $('.lp-bar', el); if (lb) lb.classList.toggle('miss', st.flash > 0);
      if (m.born >= this.frame - 1) return;
      if (Input.pressed('back')) { this.pop(m); return; }
      if (Input.pressed('confirm') || Input.pressed('interact')) m.tryPin();
    };
    el.addEventListener('mousedown', (e) => { if (e.button === 0 && !(e.target.closest && e.target.closest('[data-act]'))) m.tryPin(); });   // ✕ ve tuş simgeleri pim itmez
    draw();
    this.push(m);
  },
  openArmWrestle() {
    const P = G.player;
    if (P.money < 0.25) { this.feed(Tr('Bahis için 25¢ gerekli.'), 'warn'); return; }
    if ((G.dailyTalk.arm || 0) >= 3) { this.feed(Tr('Bugün kimse seninle bilek güreşi yapmak istemiyor. Yarın gel.'), 'warn'); return; }
    G.dailyTalk.arm = (G.dailyTalk.arm || 0) + 1;
    P.money -= 0.25;
    const el = el_('div', 'modal panel arm');
    const opp = { n: randomName('m'), str: rnd(0.8, 1.35) };
    const st = { pos: 0.5, t: 0, done: false, start: 1.5 };
    const draw = () => {
      el.innerHTML = `<div class="p-head"><div class="p-title">${Tr`Bilek Güreşi`}</div><div class="p-sub">${Tr`Rakip: ${opp.n}`}</div></div>
        <div class="arm-bar"><div class="arm-zone l"></div><div class="arm-zone r"></div><i style="left:${st.pos * 100}%"></i></div>
        <div class="arm-msg">${st.done ? st.msg : st.start > 0 ? Tr('Hazır ol... ') + Math.ceil(st.start) : Tr('Hızlıca bas!')}</div>
        <div class="p-foot">${Tr`${Input.glyph('confirm')} Tekrar tekrar bas &nbsp; ${st.done ? Input.glyph('back') + Tr(' Kapat') : ''}`}</div>`;
    };
    const m = this.makeModal(el, { customInput: true, noClose: true });   // maç bitene dek kalkılmaz: ✕ sonuçla birlikte gelir
    m.arm = st;
    m.update = (dt) => {
      const I = Input;
      if (m.born >= this.frame - 1) return;
      if (st.done) { if (I.pressed('back') || I.pressed('confirm')) this.pop(m); return; }
      if (st.start > 0) { st.start -= dt; draw(); return; }
      const str = (1 + G.skill('strength') * 0.08) * (G.hasPerk('arm') ? 1.2 : 1) * (P.drunk > 40 ? 0.85 : 1);
      if (I.pressed('confirm') || I.pressed('sprint')) st.pos -= 0.028 * str;
      st.pos += dt * 0.19 * opp.str * (1 + Math.sin(G.t * 3) * 0.3);
      if (st.pos <= 0.05) { st.done = true; st.msg = Tr('KAZANDIN! +50¢'); P.money += 0.5; G.stat('armWins', 1); G.skillXp('strength', 10); Audio_.ui('cash'); }
      if (st.pos >= 0.95) { st.done = true; st.msg = Tr('Kaybettin.'); Audio_.ui('error'); }
      if (st.done) m.opts.noClose = false;
      draw();
    };
    draw();
    this.push(m);
  },
  startFishing() {
    const P = G.player, W = G.world;
    const el = el_('div', 'modal fishing');
    const sea = !!G.skiff?.aboard;
    const waitTime = () => rnd(3,10) * (P.has('bait') ? .6 : 1) * (G.hasPerk('fisher') ? .6 : 1);
    const st = { phase: 'cast', t: 0, wait: waitTime(), tension: 0.3, dist: 1, fish: null, power: 0 };
    const tile = W.biomeAt(P.x, P.y);
    const heat = W.climateAt(P.x, P.y);
    const pool = fishPool(tile, heat);
    const draw = () => {
      let body = '';
      if (st.phase === 'cast') body = `<div class="f-msg">${Tr`Oltanı atmak için ${Input.glyph('confirm')} basılı tut ve bırak`}</div><div class="f-bar"><i style="width:${st.power * 100}%"></i></div>`;
      else if (st.phase === 'wait') body = `<div class="f-msg">${Tr`Bekle...`} <span class="bob">〰</span></div>`;
      else if (st.phase === 'bite') body = `<div class="f-msg big">${Tr`VURDU! ${Input.glyph('confirm')}`}</div>`;
      else if (st.phase === 'reel') body = `${st.legend ? `<div class="f-msg big f-legend">${Tr`Efsanevi balık: ${LEGEND_FISH[st.legend].n}`}</div>` : ''}<div class="f-msg${st.surge > 0 ? ' f-surge' : ''}">${st.surge > 0 ? Tr('Kaçmaya çalışıyor! Misinayı gevşet!') : Tr`Makarayı sar: ${Input.glyph('confirm')} basılı tut — gerginliğe dikkat!`}</div><div class="f-lab">${Tr`Gerginlik`}</div><div class="f-bar tension"><i style="width:${st.tension * 100}%" class="${st.tension > 0.8 ? 'hot' : ''}"></i></div><div class="f-lab">${Tr`Mesafe`}</div><div class="f-bar"><i style="width:${st.dist * 100}%"></i></div>`;
      else body = `<div class="f-msg big">${st.msg}</div><div class="f-msg">${Tr`${Input.glyph('confirm')} Tekrar &nbsp; ${Input.glyph('back')} Bitir`}</div>`;
      if (st.phase !== 'end') {
        const info = sea ? Tr('Deniz') : Tr('Tatlı su');
        const hint = st.phase === 'cast' ? Math.round(st.power * 100) + '%' :
          st.phase === 'reel' ? (st.surge > 0 || st.tension > .74 ? Tr('Gevşet!') : Tr('Sar')) :
          st.deep ? Tr('Derin su') : Tr('Sığ su');
        body += `<div class="f-lab">${info} · ${P.has('bait') ? Tr('Yemli') : Tr('Yemsiz')} · ${hint}</div>`;
      }
      el.innerHTML = `<div class="f-inner"><div class="p-title">${Tr`Balık Tutma`}</div>${body}<div class="p-foot">${Tr`${Input.glyph('back')} Bırak`}</div></div>`;
    };
    // dünyada olta (js/juice.js fishDraw): oyuncu suya döner; panel kapanınca biter
    G.fishing = { st, vt: 0, ph: st.phase, p0: 0, caught: false };
    if (!P.riding) Juice.fishFace(P);
    const m = this.makeModal(el, { customInput: true, transparent: true, onClose: () => { G.fishing = null; } });
    m.update = (dt) => {
      const I = Input;
      if (G.fishing) Juice.fishTick(G.fishing, dt);
      if (m.born >= this.frame - 1) return;
      if (I.pressed('back')) { this.pop(m); return; }
      if (st.phase === 'cast') {
        if (I.down('confirm')) st.power = Math.min(1, st.power + dt * 1.2);
        if (I.released('confirm') && st.power > 0.1) {
          st.range = Juice.castRange(P,st.power);
          if (!st.range) { st.phase = 'end'; st.msg = Tr('Şamandıra karada kaldı. Yeniden dene.'); draw(); return; }
          const x = P.x + Math.cos(P.ang)*st.range, y = P.y + Math.sin(P.ang)*st.range;
          st.deep = W.waterDepth(x,y) >= 12;
          st.phase = 'wait'; st.t = 0;
          Audio_.play('fish_cast');
        }
      } else if (st.phase === 'wait') {
        st.t += dt;
        if (st.t >= .5 && !st.landed) {
          st.landed = true; Audio_.play('plop') || Audio_.play('step_water',{vol:.36});
          Input.rumble(.08,.16,55);
        }
        G.advanceClock(dt * MIN_PER_SEC * 3);
        if (st.t > st.wait) { st.phase = 'bite'; st.t = 0; Input.rumble(.5,.7,190); Audio_.play('plop', { vol: 1.5, rate: 0.8 }); Audio_.play('plop', { vol: 1.2, rate: 1.05, when: 0.16 }); }
        if (I.pressed('confirm')) { st.msg = Tr('Çok erken çektin!'); st.phase = 'end'; }
      } else if (st.phase === 'bite') {
        st.t += dt;
        if (I.pressed('confirm')) {
          st.phase = 'reel';
          // efsanevi balığın suyunda ve vaktindeysen o vurmuş olabilir (js/legends.js): çok sert çeker, arada kaçmaya atılır
          const lg = G.legendFishBite();
          if (lg) { st.legend = lg; st.fish = LEGEND_FISH[lg].item; st.str = LEGEND_FISH[lg].str * rnd(0.95, 1.1); st.surge = 0; st.surgeT = rnd(3, 5); Audio_.play('splash', { vol: 0.9 }); }
          else {
            const cod = sea && st.deep && st.range >= 32 && chance(.45);
            st.fish = sea ? (cod ? 'fish_cod' : 'fish_mackerel') : pick(pool);
            st.str = rnd(.6,1.4) * (ITEMS[st.fish].p / 4);
          }
        }
        else if (st.t > 1.1) { st.msg = Tr('Balık kaçtı...'); st.phase = 'end'; if (!G.stats.fish && (G.stats.fishMiss = (G.stats.fishMiss || 0) + 1) >= 3) G.qEvent('noFish'); }
      } else if (st.phase === 'reel') {
        const L = st.legend;
        if (L) { st.surgeT -= dt; if (st.surge > 0) st.surge -= dt; else if (st.surgeT <= 0) { st.surge = rnd(1, 1.6); st.surgeT = rnd(3.5, 6.5); Audio_.play('splash', { vol: 0.6, rate: 1.15 }); } }
        const vt = G.fishing.vt;
        const pull = (0.5 + Math.sin(vt * 4 + Math.sin(vt * 1.3) * 3) * 0.5) * st.str * (st.surge > 0 ? 1.8 : 1);
        const line = G.hasPerk('legendfish') ? 0.85 : 1;   // Derinlerin Ustası: misina daha zor gerilir
        st.winding = I.down('confirm');
        if (st.winding) Audio_.hold('reel', 'reel', 0.5 + st.tension * 0.5, 0.85 + st.tension * 0.4);
        if (I.down('confirm')) { st.tension += dt * (L ? 0.3 + pull * 0.28 : 0.35 + pull * 0.5) * line; st.dist -= dt * (L ? (st.surge > 0 ? 0.02 : 0.17) : 0.18); }
        else { st.tension -= dt * (L ? 0.6 : 0.55); st.dist += dt * (L ? 0.03 : 0.04) * pull; }
        st.tension = clamp(st.tension, 0, 1.01); st.dist = clamp(st.dist, 0, 1.2);
        if (st.tension >= 1) { st.msg = L ? Tr`Misina koptu! ${LEGEND_FISH[L].n} derinlere kaçtı; bugün bir daha vurmaz.` : Tr('Misina koptu!'); st.phase = 'end'; Audio_.ui('error'); if (L) G.legendFishLost(L); }
        else if (st.dist >= 1.2) { st.msg = L ? Tr`${LEGEND_FISH[L].n} kaçtı; bugün bir daha vurmaz.` : Tr('Balık kaçtı...'); st.phase = 'end'; if (L) G.legendFishLost(L); }
        else if (st.dist <= 0 && L) {
          st.phase = 'end';
          const kg = G.legendFishCaught(L);
          st.msg = Tr`${Icons.item(st.fish, 'ic inl')} ${ITEMS[st.fish].n} tuttun! (${fmtKg(kg)})`; Audio_.ui('cash');
          if (P.has('bait') && chance(0.5)) P.removeItem('bait', 1);
        } else if (st.dist <= 0) {
          st.phase = 'end'; const it = ITEMS[st.fish];
          if (!P.addItem(st.fish, 1)) {
            st.msg = Tr('Çanta dolu. Balığı suya bıraktın.'); st.fish = null; draw(); return;
          }
          st.msg = Tr`${Icons.item(st.fish, 'ic inl')} ${it.n} tuttun!`; G.stat('fish', 1); G.skillXp('survival', 4); Audio_.ui('cash');
          G.hintOnce('fish', Tr('İlk balığın! Hangi balığın vuracağı suyun iklimine göre değişir; yem balığın daha çabuk vurmasını sağlar.'), 8);
          if (P.has('bait') && chance(0.5)) P.removeItem('bait', 1);
        }
      } else if (st.phase === 'end') {
        if (I.pressed('confirm')) { st.phase = 'cast'; st.power = 0; Object.assign(st,{legend:null, surge:0, wait:waitTime(), landed:false, fish:null, dist:1, tension:.3, winding:false, range:0}); }
      }
      draw();
    };
    draw();
    this.push(m);
  },

  /* ================= ÖLÜM & MİRAS ================= */
  /* Ölüm ekranı: sebep ve öldüren (adı, silahı, isabet), yer ve zaman, son iki dakikanın hasar dökümü ("Son anlar"),
     doktorun kurtarmasının bedeli (Tek Hayat'ta kaydın silindiği) ve sebebe göre kısa bir öğüt */
  deathDetails() {
    const D = G.deathInfo && G.deathInfo.cause === G.deathCause ? G.deathInfo : null, hard = G.difficulty === 'hard';
    if (!D) return '';
    const g = (n, c = '#c9a45c') => Icons.glyph(n, c);
    const wn = D.weapon && WEAPONS[D.weapon] ? WEAPONS[D.weapon].n : '';
    const killer = D.who ? `<div class="ds-k">${Tr`Öldüren: <b>${escapeHtml(D.who)}</b>`}${wn ? ' · ' + wn : ''}${D.hits > 1 ? ' · ' + Tr('{0} isabet', D.hits) : ''}</div>` : '';
    const where = `<div class="ds-w">${g('pin', '#bcb09a')}${escapeHtml(D.place)}${D.near ? ' · ' + Tr`en yakın kasaba ${D.near.n}, ${fmtDist(D.near.d)} ${D.near.dir}` : ''} &nbsp; ${g('hourglass', '#bcb09a')}${D.time} · ${D.date}</div>`;
    // son anlar: eskiden yeniye; çubuk o satırın can kaybını en büyüğüne göre gösterir
    const cont = { zehir: 1, hunger: 1, thirst: 1, cold: 1, heat: 1, tired: 1, sick: 1 };
    const top = Math.max(1, ...D.log.map(e => e.sum));
    const rows = D.log.map(e => {
      const sub = [e.who ? escapeHtml(e.who) : '', e.weapon && WEAPONS[e.weapon] ? WEAPONS[e.weapon].n : '', cont[e.src] ? Tr`${fmtSec(Math.max(1, e.dur))} boyunca` : e.n > 1 ? Tr('{0} isabet', e.n) : ''].filter(Boolean).join(' · ');
      return `<div class="dl-r${e.kill ? ' kill' : ''}"><span class="dl-v">−${Math.max(1, Math.round(e.sum))}</span><span class="dl-l">${escapeHtml(G.hurtLabel(e.src))}${sub ? `<small>${sub}</small>` : ''}</span><span class="dl-t">${e.kill ? Tr('ölümcül') : e.ago < 1 ? Tr('az önce') : Tr`${fmtSec(e.ago)} önce`}</span><span class="dl-bar"><i style="width:${Math.round(e.sum / top * 100)}%"></i></span></div>`;
    }).join('') || `<div class="dl-none">${Tr('Kayıtlı bir hasar yok.')}</div>`;
    const cost = hard ? `<div class="ds-hard">${Tr('Bu hayat burada biter; kaydı silindi.')}</div>`
      : [`${g('coin')}${D.money >= 0.01 ? Tr`Cebindeki paranın dörtte biri: <b>−${fmtMoney(D.money * 0.25)}</b>` : Tr('Cebinde para yok; para kaybetmezsin')}`,
        `${g('bank')}${D.bank > 0 ? Tr`Bankadaki ${fmtMoney(D.bank)} güvende` : Tr('Bankadaki para ölünce kaybolmaz')}`,
        `${g('heart')}${D.scars < 30 ? Tr('Kalıcı iz: en yüksek can −3') : Tr('Kalıcı izlerin en üst düzeyde')}`,
        G.law.level > 0 ? `${g('star')}${Tr('Aranman sona erer; başındaki ödül kalır')}` : '',
        `${g('bed')}${Tr('18 saat sonra %60 canla uyanırsın; zehir ve hastalık geçer')}`].filter(Boolean).map(l => `<div>${l}</div>`).join('');
    const tip = G.deathTip(D.src);
    return `${killer}${where}<div class="ds-grid"><div class="ds-box"><h4>${Tr('SON ANLAR')}</h4>${rows}</div><div class="ds-box ds-cost"><h4>${hard ? Tr('TEK HAYAT') : Tr('DOKTOR SENİ KURTARIRSA')}</h4>${cost}</div></div>`
      + (tip ? `<div class="ds-tip">${g('question', '#e8c070')}${tip}</div>` : '');
  },
  showDeath() {
    if (document.querySelector('.deathscreen')) return;
    const el = el_('div', 'modal deathscreen');
    const hard = G.difficulty === 'hard', det = this.deathDetails(), cp = false;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-labelledby', 'ds-title');
    el.innerHTML = `<div class="ds-inner${det ? ' full' : ''}">
      <div class="ds-t" id="ds-title">${Tr`ÖLDÜN`}</div>
      <div class="ds-rule" aria-hidden="true"></div>
      <div class="ds-record">
        <canvas width="160" height="192" aria-hidden="true"></canvas>
        <div><div class="ds-a">${Tr`${escapeHtml(G.player.name)}, ${G.age} yaşında`}</div>
        <div class="ds-c">${Tr`Ölüm sebebi: ${escapeHtml(G.deathCause)}`}</div></div>
      </div>${det}
      <div class="ds-items">${cp ? `<div class="p-item nav pref" id="ds-cp">${Tr('Kontrol Noktasından Tekrar Dene')}</div>` : ''}<div class="p-item nav ${cp ? '' : 'pref'}" id="ds-cont">${hard ? Tr('Hayatının Özeti') : Tr('Devam Et (Doktor)')}</div>${!hard ? `<div class="p-item nav" id="ds-legacy">${Tr`Bu Hayatı Bitir`}</div>` : ''}<div class="p-item nav" id="ds-menu">${Tr`Ana Menü`}</div></div></div>`;
    Spr.portrait($('canvas', el).getContext('2d'), 160, 192, G.player.look, G.age);
    document.body.classList.add('dying');
    const m = this.makeModal(el, { onBack: () => {}, onClose: () => document.body.classList.remove('dying') });
    this.push(m);
    el.scrollTop = 0;
    $('#ds-cont', el).onclick = () => { this.pop(m); if (hard) { G.deleteSave(); this.showLegacy(); } else G.respawn(); };
    const lg = $('#ds-legacy', el);
    if (lg) lg.onclick = () => { this.pop(m); G.deleteSave(); this.showLegacy(); };
    $('#ds-menu', el).onclick = () => { this.closeAll(); if (hard) G.deleteSave(); this.showMainMenu(); };
  },
  showLegacy() {
    const P = G.player, S = G.stats;
    const born = START_YEAR - START_AGE;
    const ach = Object.keys(G.achieved).length;
    const epit = G.honor > 50 ? Tr('Dürüst biriydi; iyi yaşadı, iyi öldü.') : G.honor < -50 ? Tr('Kanunun kovaladığı, halkın korktuğu biriydi.') : Tr('Batının tozunda iz bırakan sıradan bir hayat.');
    const el = el_('div', 'modal legacy');
    el.innerHTML = `<div class="paper"><div class="np-h">${'THE FRONTIER GAZETTE'}</div><div class="np-d">${Tr`${G.dateStr()} • Fiyatı 5 sent`}</div>
      <div class="np-t">${Tr('ACI KAYIP')}</div>
      <div class="np-body"><canvas id="lg-portrait" width="160" height="192"></canvas>
      <div><h2>${escapeHtml(P.name)}</h2><div class="np-y">${born} – ${G.year}</div>
      <p>${Tr`${escapeHtml(P.name)}, ${G.age} yaşında ${G.deathCause} sebebiyle hayatını kaybetti.`} ${G.family.spouse ? Tr`Geride eşi ${G.family.spouse.name}` + (G.family.children.length ? Tr` ve ${G.family.children.length} çocuğunu (${G.family.children.map(c => c.name).join(', ')})` : '') + Tr(' bıraktı.') : Tr('Arkasında bir aile bırakmadı.')}</p>
      <p><i>"${epit}"</i></p>
      <table class="stats"><tr><td>${Tr`Yaşanan gün`}</td><td>${G.day}</td></tr><tr><td>${Tr`Avlanan hayvan`}</td><td>${S.animals}</td></tr><tr><td>${Tr`Kazanılan para`}</td><td>${fmtMoney(S.earned)}</td></tr><tr><td>${Tr`Keşfedilen yer`}</td><td>${G.discovered.size}</td></tr><tr><td>${Tr`Başarımlar`}</td><td>${ach}/${ACHIEVEMENTS.length}</td></tr><tr><td>${Tr`Onur`}</td><td>${Math.round(G.honor)}</td></tr></table></div></div>
      <div class="ds-items"><div class="p-item nav pref" id="lg-menu">${Tr('Ana Menü')}</div></div></div>`;
    const m = this.makeModal(el, { onBack: () => {} });
    this.push(m);
    Spr.portrait($('#lg-portrait', el).getContext('2d'), 160, 192, P.look, G.age);
    $('#lg-menu', el).onclick = () => { this.closeAll(); this.showMainMenu(); };
  },

  /* ================= EKRANLAR ================= */
  hideScreens() { $$('.screen').forEach(s => s.classList.add('hidden')); },
  showLoading(on) {
    this.loadOn = !!on;   // yüklenirken arkada görünmeyen menü çizilmez (G.frame)
    $('#loading').classList.toggle('hidden', !on);
    if (!on) return;
    $('#ld-tip').textContent = pick(TIPS).replace(/^[^:]{2,14}:\s*/, '');   // "İpucu:" başlığı kutunun üstünde
    $('#ld-rider').innerHTML = Icons.glyph('horse', '#ecd9b2');
  },
  loading(msg, p) { $('#ld-msg').textContent = msg; const v = Math.round(p * 100) + '%'; $('#ld-fill').style.width = v; $('#ld-rider').style.left = v; },
  /* Kaydı aç (ana menüde Devam Et, Kayıt Yükle). Açılamazsa (dosya bozuk ya da eksik, eski sürüm, yüklemede hata)
     nedeni söylenir: oyun içinden açılmak istendiyse ve oyun bozulmadıysa oyun sürer; yoksa ana menüye dönülür
     (menü gizlenmiş ya da yükleme ekranı açık kalıp boş ekranda kalınmaz). */
  async loadSave(n, kind) {
    let ok = false, broke = false;
    let mapMessage;
    await SaveKeep.soon();   // açılıştaki yedek ve onarım bitmeden kayda dokunulmaz
    const at = n && kind ? { n, kind, meta: (G.slotMetaAll()[n] || {})[kind] || {} } : G.latestSave(n);
    try { ok = await G.loadGame(n, kind); } catch (e) {
      if (e.mapError) mapMessage = e.message;
      else { broke = true; console.warn('kayıt yüklenemedi:', e); }
    }
    if (ok) return true;
    const old = !broke && G.loadErr === 'old';
    const why = mapMessage || (old ? Tr('Bu kayıt oyunun eski bir sürümüne ait ve açılamıyor. Yeni bir hayata başla.')
      : Tr('Kayıt dosyası bozuk ya da eksik olduğu için açılamadı. Kayıt Yükle\'den aynı yuvanın öbür kaydını (otomatik ya da elle) deneyebilirsin.'));
    if (!broke && G.state === 'play') { if (!old) this.feed(why, 'warn'); return false; }   // eski sürüm uyarısını loadGame verdi
    this.showLoading(false);
    this.showMainMenu();
    // açılamayan kaydın en yeni yedeği hemen önerilir. Dosya yarım kalmışsa aynı anın kopyası da olur; sağlam dosya yüklenirken
    // hata verdiyse aynı an yine açılmaz, daha eskisi önerilir
    const L = old || mapMessage || !at ? [] : await SaveKeep.list(at.n, true), b = L.find(i => !broke || i.t !== at.meta.savedAt);
    if (b && G.state === 'menu') this.confirm(Tr('Kayıt Açılamadı'), Tr`${why}<br><br>Oyunun ayrı yerde tuttuğu yedek açılabilir: <b>${this.keepWhen(b.t)}</b>.`, async () => {
      if (!await SaveKeep.restore(b.id, b.slot).catch(() => false)) { this.info(Tr('Yedek Açılamadı'), `<p>${Tr('Bu yedek okunamadı. Başka bir yedek dene.')}</p>`); return; }
      this.closeAll(); $('#mainmenu').classList.add('hidden'); this.loadSave(b.slot, 'auto');
    }, Tr('Vazgeç'), Tr('Yedeği Aç'));
    else this.info(Tr('Kayıt Açılamadı'), `<p>${why}</p>`);
    return false;
  },
  /* ana menünün alt satırı: son kullanılan girişe göre (dokunmatikte tuş yok; js/touch.js cihaz değişince yeniler) */
  mmFoot() {
    const f = $('#mm-foot');
    if (!f) return;
    f.innerHTML = `<span class="mm-hint">${Input.device === 'touch' ? Tr('Seçmek için dokun') : Tr`${Input.glyph('confirm')} Seç &nbsp;&nbsp; Oyun kolu desteklenir`}</span><span class="mm-ver">v${GAME_VERSION}</span>`;
    Pwa.show();
  },
  showMainMenu() {
    G.state = 'menu';
    this.closeAll();
    $('#hud').classList.add('hidden');
    $('#mapscreen').classList.add('hidden');
    document.body.className = '';
    this.hideScreens();
    const mm = $('#mainmenu');
    mm.classList.remove('hidden');
    const info = G.saveInfo();
    if (this.camp) this.camp.setLife(info);
    // ilk öğe plakadır: kayıt varsa son hayat (resmi, kişisi, serveti), yoksa Yeni Hayat. Alttaki küçük sıra yardımcı sayfalar
    const items = [];
    if (info) items.push(['load', Tr('Kayıt Yükle'), Tr`${SLOTS} kayıt yuvası`], ['new', Tr('Yeni Hayat'), Tr('18 yaşında, sıfırdan')]);
    items.push(['set', Tr('Ayarlar'), Tr('Görüntü, ses, dil')]);
    // hiç kayıt yokken de dosyadan ya da yedekten alınabilsin (yeni telefon, ana ekrana eklenen uygulama)
    if (!info && !window.DEMO) items.push(['file', Tr('Kaydım Var'), Tr('Dosyadan al ya da yedeğe dön')]);
    if (Platform.canQuit) items.push(['quit', Tr('Masaüstüne Çık'), '']);
    const minis = [['guide', Tr('Rehber')], ['ctrl', Tr('Kontroller')], ['about', Tr('Hakkında')]];
    const MMI = { cont: 'horse', load: 'chest', new: 'quill', set: 'gear', file: 'chest', guide: 'book', ctrl: 'pad', about: 'question', quit: 'door' };
    const ic = (id) => `<span class="mm-ic">${Icons.glyph(MMI[id] || 'star', 'currentColor')}</span>`;
    let hero;
    if (info) {
      const hm = (sec) => { const h = Math.floor(sec / 3600), mi = Math.floor(sec / 60) % 60; return h ? Tr`${h} sa ${mi} dk` : Tr`${mi} dk`; };
      const fact = (g, tx) => `<span>${Icons.glyph(g, 'currentColor')}${tx}</span>`;
      hero = `<div class="mm-item mm-hero nav" data-id="cont" style="--i:0"><div class="mm-ph">${info.thumb ? `<img src="${info.thumb}" alt="">` : ic('cont')}</div>
        <div class="mm-tx"><div class="mm-n">${Tr('Devam Et')}</div><div class="mm-who">${escapeHtml(info.name)}</div>
        <div class="mm-s">${[Tr`${info.age} yaşında`, info.place ? escapeHtml(info.place) : '', info.year ? Tr`Yıl ${info.year}` : ''].filter(Boolean).join(' • ')}</div>
        <div class="mm-facts">${fact('coin', fmtMoney(info.money))}${info.biz ? fact('store', Tr`${info.biz} işletme`) : ''}${fact('hourglass', hm(info.playtime || 0))}</div></div></div>`;
    } else hero = `<div class="mm-item mm-hero nav" data-id="new" style="--i:0"><div class="mm-ph">${ic('new')}</div><div class="mm-tx"><div class="mm-n">${Tr('Yeni Hayat')}</div><div class="mm-s">${Tr('Bir karakter yarat ve 18 yaşında başla')}</div></div></div>`;
    $('#mm-items').innerHTML = hero + items.map(([id, n, s], i) => `<div class="mm-item nav" data-id="${id}" style="--i:${i + 1}">${ic(id)}<div class="mm-tx"><div class="mm-n">${n}</div>${s ? `<div class="mm-s">${s}</div>` : ''}</div></div>`).join('')
      + `<div class="mm-minis" style="--i:${items.length + 1}">${minis.map(([id, n]) => `<div class="mm-item mini nav" data-id="${id}">${ic(id)}<div class="mm-tx"><div class="mm-n">${n}</div></div></div>`).join('')}</div>`;
    this.mmFoot();
    const m = this.makeModal(mm, { keepEl: true, transparent: true, onBack: () => {} });
    $$('.mm-item', mm).forEach(n => {
      n.onmouseenter = () => m.setFocus(n, true);
      n.onclick = () => {
        Audio_.unlock();
        Audio_.ui('ok');
        const id = n.dataset.id;
        if (id === 'cont') { this.pop(m); mm.classList.add('hidden'); this.loadSave(); }
        else if (id === 'load' || id === 'file') this.openSlots('load');
        else if (id === 'new') { if (info) this.openSlots('new'); else { this.pop(m); this.showCreate(1); } }
        else if (id === 'set') this.openSettings();
        else if (id === 'ctrl') this.openControls();
        else if (id === 'guide') this.openWelcome();
        else if (id === 'quit') Platform.quit();
        else if (id === 'about') this.info("Frontier's End", `<p>${Tr`<b>Frontier's End</b>, 1890'lar Amerika'sında geçen açık dünya hayatta kalma, ticaret ve rol yapma oyunudur.`}</p><p>${Tr`İstersen kısa bir hikâyeyle başla, istersen doğrudan hayatın içine dal. 18 yaşında başla; avlan, çalış, keşfet; dükkânını aç, evini kur, sev ve sevil; itibar sahibi ve zengin biri olmaya çalış.`}</p><p class="dim">${Tr`Dünya, grafikler ve sesler oyunun içinde çizilir ve üretilir.`}</p>`);
      };
    });
    // Wiki düğmesi: çevrimiçi rehberi oyunun diliyle açar (yön tuşlarıyla "sağ" ile de seçilir)
    const wk = $('#mm-wiki', mm), tip = $('.mm-wiki-tip', wk);
    const label = Tr('Oyun Rehberi (Wiki)');
    wk.setAttribute('aria-label', label);
    wk.title = label;
    tip.textContent = label;
    wk.classList.remove('opened');
    wk.onmouseenter = () => m.setFocus(wk, true);
    // ana sıradaki öğelerden "sağ" hep Wiki'ye gider (alttaki küçük sıraya değil)
    $$('.mm-item:not(.mini)', mm).forEach(n => { n.dataset.lr = ''; n._lr = (d) => { if (d > 0) m.setFocus(wk, true); }; });
    wk.onclick = () => {
      Audio_.unlock();
      Audio_.ui('ok');
      const opened = Platform.openUrl(`${WIKI_URL}?lang=${I18N.lang === 'en' ? 'en' : 'tr'}`);
      tip.textContent = opened ? Tr('Rehber tarayıcında açıldı') : WIKI_URL;
      wk.classList.add('opened');
      clearTimeout(this._wikiT);
      this._wikiT = setTimeout(() => { tip.textContent = label; wk.classList.remove('opened'); }, 2600);
    };
    this.stack.push(m);
    m.focusFirst();
    this.updatePauseState();
    Audio_.playMusic('menu');
    this.menuBg(0);
    clearTimeout(this._warmT); this._warmT = setTimeout(() => { if (G.state === 'menu') FixedWorld.warm(); }, 1500);   // harita dosyası menüde iner
  },
  /* Kayıt yuvaları. mode: 'load' (yükle) ya da 'new' (yeni hayat için yuva seç) */
  openSlots(mode) {
    const el = el_('div', 'modal panel slots');
    let m;
    const when = (t) => { const d = new Date(t); return d.toLocaleDateString(I18N.lang === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'short' }) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
    const hm = (s) => { const h = Math.floor(s / 3600), mi = Math.floor(s / 60) % 60; return h ? Tr`${h} sa ${mi} dk` : Tr`${mi} dk`; };
    const inGame = G.state === 'play' || G.state === 'dead';
    const render = () => {
      const L = G.slotList();
      el.innerHTML = `<div class="p-head"><div class="p-title">${mode === 'new' ? Tr('Yeni Hayat: Yuva Seç') : Tr('Kayıt Yükle')}</div><div class="p-sub">${mode === 'new' ? Tr('Yeni hayatın hangi yuvada saklansın? Dolu bir yuva seçersen içindeki hayat silinir.') : Tr('Her yuva ayrı bir hayattır. Otomatik kayıt gün dönümünde, uykuda ve birkaç dakikada bir; manuel kayıt senin istediğin anda alınır.')}</div></div>
        <div class="p-body"><div class="p-list scroll sl-list">${L.map(sl => {
          const meta = sl.auto && sl.manual ? (sl.auto.savedAt > sl.manual.savedAt ? sl.auto : sl.manual) : sl.auto || sl.manual;
          const cur = inGame && G.slot === sl.n;
          if (!meta) return `<div class="sl-card empty ${mode === 'new' ? 'nav' + (sl.n === G.freeSlot() ? ' pref' : '') : ''}" data-act="new" data-n="${sl.n}"><div class="sl-num">${sl.n}</div><div class="sl-thumb none">${Icons.glyph('quill', 'rgba(201,164,92,0.5)')}</div><div class="sl-info"><div class="sl-name">${Tr('Boş Yuva')}</div><div class="sl-row dim">${mode === 'new' ? Tr('Yeni bir hayata burada başla.') : Tr('Burada henüz bir hayat yok.')}</div></div>${mode === 'load' ? `<div class="sl-acts"><div class="sl-btn nav keep" data-act="file" data-n="${sl.n}"><b>${Tr('Dosyadan Al')}</b></div><div class="sl-btn nav keep" data-act="keep" data-n="${sl.n}"><b>${Tr('Yedekler')}</b></div></div>` : ''}</div>`;
          const bg = BACKGROUNDS.find(b => b.id === meta.bg), df = DIFFICULTIES.find(d => d.id === meta.diff);
          const btn = (kind) => sl[kind] ? `<div class="sl-btn nav" data-act="load" data-kind="${kind}" data-n="${sl.n}"><b>${kind === 'auto' ? Tr('Otomatik Kayıt') : Tr('Manuel Kayıt')}</b><span>${when(sl[kind].savedAt)} • ${Tr`${sl[kind].age} yaş`}</span></div>` : `<div class="sl-btn off"><b>${kind === 'auto' ? Tr('Otomatik Kayıt') : Tr('Manuel Kayıt')}</b><span>${Tr('yok')}</span></div>`;
          return `<div class="sl-card ${cur ? 'cur' : ''} ${mode === 'new' ? 'nav' : ''}" data-act="new" data-n="${sl.n}"><div class="sl-num">${sl.n}</div>
            <div class="sl-thumb">${meta.thumb ? `<img src="${meta.thumb}" alt="">` : Icons.glyph('horse', 'rgba(201,164,92,0.5)')}</div>
            <div class="sl-info"><div class="sl-name">${escapeHtml(meta.name)}${cur ? ` <em>${Tr('şu an oynanan')}</em>` : ''}</div>
              <div class="sl-row">${Tr`${meta.age} yaşında`} • ${bg ? bg.n : ''} • ${df ? df.n : ''}</div>
              <div class="sl-row dim">${meta.place ? escapeHtml(meta.place) + ' • ' : ''}${Tr`Yıl ${meta.year || ''}`} • ${fmtMoney(meta.money)} • ${Tr`Oynama: ${hm(meta.playtime || 0)}`}</div></div>
            ${mode === 'load' ? `<div class="sl-acts">${btn('auto')}${btn('manual')}<div class="sl-two"><div class="sl-btn nav keep" data-act="keep" data-n="${sl.n}"><b>${Tr('Yedekler')}</b></div><div class="sl-btn nav del" data-act="del" data-n="${sl.n}"><b>${Tr('Sil')}</b></div></div></div>` : ''}</div>`;
        }).join('')}</div></div>
        <div class="p-foot">${this.footBtn('confirm', Tr('Seç'))}${this.footBtn('back', this.backLabel(m), 'pf-back')}</div>`;
      $$('.nav', el).forEach(n => {
        n.onmouseenter = () => { if (m.focusEl !== n) m.setFocus(n, true); };
        n.onclick = (e) => { e.stopPropagation(); act(n); };
      });
      m.focusFirst();
    };
    const act = (n) => {
      const k = +n.dataset.n, a = n.dataset.act;
      if (a === 'new') {
        const used = G.slotList().find(x => x.n === k);
        const go = () => { this.closeAll(); $('#mainmenu').classList.add('hidden'); this.showCreate(k); };
        if (used.auto || used.manual) this.confirm(Tr('Yuvanın Üzerine Yaz'), Tr`${k}. yuvadaki hayat silinecek ve yerine yenisi başlayacak. Emin misin?`, go, Tr('Vazgeç'), Tr('Sil ve Başla'));
        else go();
      } else if (a === 'load') {
        const go = () => { this.closeAll(); $('#mainmenu').classList.add('hidden'); this.loadSave(k, n.dataset.kind); };
        if (G.state === 'play') this.confirm(Tr('Kayıt Yükle'), Tr('Son kayıttan sonraki ilerleme kaybolacak. Yüklensin mi?'), go, Tr('Vazgeç'), Tr('Yükle'));
        else go();
      } else if (a === 'keep') this.openBackups(k);
      else if (a === 'file') this.importSave(k, () => { if (m.alive) render(); if (G.state === 'menu' && !this.stack.includes(m)) this.showMainMenu(); });
      else if (a === 'del') {
        if (inGame && G.slot === k) { this.feed(Tr('Şu an oynadığın hayatın yuvası silinemez.'), 'warn'); return; }
        this.confirm(Tr('Yuvayı Sil'), Tr`${k}. yuvadaki hayat silinecek. Yanlışlıkla silersen bir süre daha Yedekler'den geri alabilirsin.`, () => {
          G.deleteSlot(k);
          if (m.alive) render();
          if (G.state === 'menu' && !G.hasSave()) { this.closeAll(); this.showMainMenu(); }
        }, Tr('Vazgeç'), Tr('Sil'));
      }
    };
    m = this.makeModal(el, {});
    render();
    this.push(m);
    return m;
  },
  showCreate(slot) {
    const look = randomLook(chance(0.5) ? 'm' : 'f');
    // şapka Kıyafet adımında seçilir: saç ve yüz seçilirken görünsün diye karakter şapkasız başlar
    look.coatLen = 0; look.hat = 'none';
    const rndName = (sex) => pick(NAMES[sex]) + ' ' + pick(NAMES.last);
    const prof = { name: rndName(look.sex), look, bg: 'farm', difficulty: 'story', pace: 'normal', story: true, slot: slot || G.freeSlot() || 1 };
    // oyuncu kendi ismini yazdıysa cinsiyet değişince ya da Rastgele'de korunur
    let customName = false, started = false;
    const el = el_('div', 'modal create');
    const TABS = [
      { n: Tr('Kimlik'), g: 'quill', d: Tr('Adını yaz; cinsiyetini, ten ve göz rengini seç.') },
      { n: Tr('Görünüm'), g: 'barber', d: Tr('Saçını ve sakalını belirle. Portre her değişikliği gösterir.') },
      { n: Tr('Kıyafet'), g: 'scissors', d: Tr('Batıya ne giyerek geleceğini seç: şapka, ceket ve gömlek.') },
      { n: Tr('Hikâye'), g: 'book', d: Tr('Geçmişin başlangıç kasabanı, paranı, atını ve becerilerini belirler. Zorluğu ve yaşlanma hızını seç, sonra hayata başla.') },
    ];
    // her bölüme en az bir kez bakılmadan hayata başlanamaz
    const seen = new Set([0]);
    const allSeen = () => seen.size === TABS.length;
    const rows = [
      { t: 0, k: 'sex', n: Tr('Cinsiyet'), opts: ['m', 'f'], lab: v => (v === 'm' ? Tr('Erkek') : Tr('Kadın')) },
      { t: 0, k: 'skin', n: Tr('Ten Rengi'), opts: LOOKS.skin, sw: 1 },
      { t: 0, k: 'eyes', n: Tr('Göz Rengi'), opts: LOOKS.eyes, sw: 1 },
      { t: 1, k: 'hair', n: Tr('Saç Rengi'), opts: LOOKS.hair, sw: 1 },
      { t: 1, k: 'hairStyle', n: Tr('Saç Stili'), opts: LOOKS.hairStyle.map((_, i) => i), lab: v => hairStyleN(look, v) },
      { t: 1, k: 'beard', n: Tr('Sakal'), opts: LOOKS.beard.map((_, i) => i), lab: v => LOOKS.beard[v], male: 1 },
      // bone yalnızca kadınlarda; seçenek listesi cinsiyete göre
      { t: 2, k: 'hat', n: Tr('Şapka'), get opts() { return look.sex === 'f' ? LOOKS.hat : LOOKS.hat.filter(h => !LOOKS.hatF.includes(h)); }, lab: v => LOOKS.hatN[v] },
      { t: 2, k: 'hatCol', n: Tr('Şapka Rengi'), opts: LOOKS.hatCol, sw: 1 },
      { t: 2, k: 'coat', n: Tr('Ceket'), opts: LOOKS.coat, sw: 1 },
      { t: 2, k: 'shirt', n: Tr('Gömlek'), opts: LOOKS.shirt, sw: 1 },
      // kilitli geçmişler (tam sürümde) ◀ ▶ ile seçilmez; kartları etiketli görünür
      { t: 3, k: 'bg', n: Tr('Geçmiş'), get opts() { return BACKGROUNDS.filter(b => !bgLocked(b.id)).map(b => b.id); }, lab: v => BACKGROUNDS.find(b => b.id === v).n, prof: 1 },
      { t: 3, k: 'difficulty', n: Tr('Zorluk'), opts: DIFFICULTIES.map(b => b.id), lab: v => DIFFICULTIES.find(b => b.id === v).n, prof: 1 },
      { t: 3, k: 'pace', n: Tr('Yaşlanma Hızı'), opts: LIFE_PACES.map(b => b.id), lab: v => LIFE_PACES.find(b => b.id === v).n, prof: 1 },
      { t: 3, k: 'story', n: Tr('Hikâye'), opts: [true, false], lab: v => (v ? Tr('Açık (önerilir)') : Tr('Kapalı')), prof: 1 },
    ];
    const BGI = { farm: 'wheat', immigrant: 'anchor', outlaw: 'skull', rail: 'train', trapper: 'fox' };
    let tab = 0;
    const get = r => (r.prof ? prof[r.k] : look[r.k]);
    const valHtml = (r) => {
      const v = get(r);
      if (!r.sw) return `<span class="v">${r.lab(v)}</span><span class="cr-dots">${r.opts.map(o => `<i class="${o === v ? 'on' : ''}"></i>`).join('')}</span>`;
      return `<span class="cr-chips">${r.opts.map((o, j) => `<i class="chip ${o === v ? 'on' : ''}" data-j="${j}" style="background:${o}"></i>`).join('')}</span>`;
    };
    const rowsHtml = () => {
      let h = '';
      if (tab === 0) h += `<div class="cr-row nav" id="cr-name-row"><span class="cr-l">${Tr`İsim`}</span><span class="cr-name-w"><input id="cr-name" maxlength="28" value="${escapeHtml(prof.name)}"><span class="cr-rand" id="cr-rn" title="${Tr('Rastgele isim')}">${Icons.glyph('dice', '#c9a45c')}</span></span></div>`;
      rows.forEach((r, i) => {
        if (r.t !== tab || (r.male && look.sex !== 'm')) return;
        h += `<div class="cr-row nav opt ${r.sw ? 'sw' : ''}" data-i="${i}" data-lr><span class="cr-l">${r.n}</span><span class="cr-v"><b class="arr">◀</b>${valHtml(r)}<b class="arr">▶</b></span></div>`;
      });
      if (tab === 0) {
        const BG = BACKGROUNDS.find(b => b.id === prof.bg);
        const place = BG.start === 'hideout' ? Tr('Saklı Kamp') : TOWNS.find(t => t.id === BG.town).n;
        h += `<div class="cr-row cr-fix"><span class="cr-l">${Tr`Doğum Yılı`}</span><span class="v">${START_YEAR - 18}</span></div>`;
        h += `<div class="cr-row cr-fix"><span class="cr-l">${Tr`Veriliş`}</span><span class="v">${Tr`${place}, 18 Nisan ${START_YEAR}`}</span></div>`;
      }
      if (tab === 3) h += `<div class="cr-cards">${BACKGROUNDS.map(b => { const lk = bgLocked(b.id); return `<div class="cr-card ${b.id === prof.bg ? 'on' : ''} ${lk ? 'locked' : ''}" data-bg="${b.id}" ${lk ? `title="${Tr('Bu hikâye tam sürümde oynanabilir.')}"` : ''}>${Icons.glyph(BGI[b.id] || 'star', b.id === prof.bg ? '#f0d890' : '#6a4a24')}<span>${b.n}</span>${lk ? `<em class="cr-lock">${Tr('Tam Sürümde')}</em>` : ''}</div>`; }).join('')}</div>`;
      return h;
    };
    const html = () => `
      <div class="cr-head">
        <div class="cr-title"><div class="p-title">${Tr`Yeni Bir Hayat`}</div><div class="cr-sub">${Tr`Amerika, ${START_YEAR} • 18 yaşındasın`}</div></div>
        <div class="cr-tabs">${Input.glyph('tabL')}${TABS.map((t, i) => `<span class="cr-tab ${i === tab ? 'on' : ''} ${seen.has(i) ? 'seen' : 'new'}" data-t="${i}"><em class="cr-tn">${seen.has(i) && i !== tab ? '✓' : i + 1}</em>${Icons.glyph(t.g, i === tab ? '#fff' : '#a89c88')}${t.n}</span>`).join('')}${Input.glyph('tabR')}</div>
      </div>
      <div class="cr-side a">${Tr`Ön Yüz`}</div><div class="cr-side b">${Tr`Arka Yüz`}</div>
      <div class="cr-left"><div class="cr-sec">${Tr`Adım ${tab + 1}/${TABS.length}`} · ${TABS[tab].n}</div><div class="cr-steps">${TABS.map((t, i) => `<i class="${i === tab ? 'on' : seen.has(i) ? 'ok' : ''}"></i>`).join('')}</div><p class="cr-guide">${TABS[tab].d}</p><div class="cr-list">${rowsHtml()}</div></div>
      <div class="cr-stage">
        <div class="cd-band">${Tr`Seyahat Belgesi`}<small>${Tr`Batı Toprakları`}</small></div>
        <div class="cd-row"><div class="cr-frame"><canvas id="cr-portrait" width="400" height="480"></canvas></div>
        <div class="cr-under"><div class="cr-plate"><div class="cr-pk">${Tr`Hamil`}</div><div class="cr-pn" id="cr-pn"></div><div class="cr-ps" id="cr-ps"></div></div></div></div>
      </div>
      <div class="cr-right" id="cr-desc"></div>
      <div class="cr-foot"><div class="cr-keys">${Tr`${Input.glyph('up')}${Input.glyph('down')} Seç &nbsp; ◀ ▶ Değiştir &nbsp; ${Input.glyph('tabL')}${Input.glyph('tabR')} Bölüm &nbsp; ${Input.glyph('back')} Geri`}</div>
        <div class="cr-btns"><div class="p-item nav" id="cr-rand">${Tr`${Icons.glyph('dice', '#e8dcc6')} Rastgele`}</div>${tab > 0 ? `<div class="p-item nav" id="cr-prev">${Tr`◂ Geri`}</div>` : ''}<div class="p-item nav pref ${tab === TABS.length - 1 && allSeen() ? 'go' : 'next'}" id="cr-go">${tab < TABS.length - 1 ? Tr`İleri: ${TABS[tab + 1].n} ▸` : !allSeen() ? Tr`Sırada: ${TABS[TABS.findIndex((t, i) => !seen.has(i))].n} ▸` : Tr`Hayata Başla`} ${Input.glyph('confirm')}</div></div></div>`;
    let m, ptQ = false;
    // portre bir sonraki karede çizilir: ok tuşu basılı tutulunca art arda değişiklikler tek çizimde birleşir
    const drawPortrait = () => {
      if (ptQ) return; ptQ = true;
      requestAnimationFrame(() => { ptQ = false; const c = $('#cr-portrait', el); if (c) Spr.portrait(c.getContext('2d'), 400, 480, look, 18); });
    };
    const fitName = () => {
      // isim kutusu da uzun isimde küçülür: yazılan isim kutuda kaymadan bütünüyle görünür
      const inp = $('#cr-name', el);
      if (inp) for (let s = 20; s >= 12; s -= 1) { inp.style.fontSize = `calc(var(--u) * ${s})`; if (inp.scrollWidth <= inp.clientWidth + 1) break; }
      const pn = $('#cr-pn', el), box = $('.cr-under', el); if (!pn || !box) return;
      // önce kelimeler bölünmeden sığdırılır; en küçük boyda da sığmayan tek uzun kelime harf aralarından kırılır
      pn.style.overflowWrap = 'normal';
      for (let s = 36; s >= 16; s -= 2) {
        pn.style.fontSize = `calc(var(--u) * ${s})`;
        if (box.scrollHeight <= box.clientHeight + 1 && pn.scrollWidth <= pn.clientWidth + 1) return;
      }
      pn.style.overflowWrap = 'anywhere';
    };
    const refresh = () => {
      drawPortrait();
      const BG = BACKGROUNDS.find(b => b.id === prof.bg), D = DIFFICULTIES.find(d => d.id === prof.difficulty), L = LIFE_PACES.find(p => p.id === prof.pace);
      const town = TOWNS.find(t => t.id === BG.town);
      $('#cr-pn', el).textContent = prof.name || '—';
      $('#cr-ps', el).textContent = Tr`${look.sex === 'm' ? Tr('Erkek') : Tr('Kadın')} • 18 yaşında • ${BG.n}`;
      fitName();
      const place = BG.start === 'hideout' ? Tr('Saklı Kamp') : town.n;
      const sk = Object.keys(BG.skills).map(k => `<span class="cr-tag">${SKILLS[k].n} +${BG.skills[k]}</span>`).join(' · ');
      const items = Object.keys(G.startKit(BG)).map(id => `<span class="cr-it" title="${ITEMS[id].n}">${Icons.item(id)}</span>`).join('') + BG.weapons.filter(w => w !== 'knife').map(w => `<span class="cr-it wpn" title="${WEAPONS[w].n}">${Icons.weapon(w, 'ic wpn')}</span>`).join('');
      // arka yüz: geçmişin belgeye işlenmiş hâli ve tasdik damgaları
      const F = (k, v, cls = '') => `<div class="bk-f ${cls}"><span>${k}</span><b>${v}</b></div>`;
      $('#cr-desc', el).innerHTML = `
        <div class="bk-band">${Tr`Tasdik`}<small>${Tr`Hamilin geçmişi ve beyanı`}</small></div>
        <div class="cr-facts">${F(Tr`Geçmiş`, BG.n, 'full')}${F(Tr`Başlangıç`, place)}${F(Tr`Cüzdan`, fmtMoney(BG.money))}${F(Tr`At`, BG.horse ? HORSE_BREEDS[BG.horse].n : Tr('Yok'))}${BG.bounty ? F(Tr`Ödül`, fmtMoney(BG.bounty), 'red') : ''}
          ${F(Tr`Beceriler`, sk, 'full')}${F(Tr`Zorluk`, `${D.n}<i>${D.d}</i>`, 'full')}${F(Tr`Yaşlanma`, `${L.n}<i>${L.d}</i>`, 'full')}</div>
        <div class="bk-low"><div class="bk-lt"><p class="bk-d">${BG.d}</p><div class="cr-items">${items}</div></div>
          <div class="bk-st"><div class="bk-stamp">${town.n}<b>★</b>${Tr`18 Nis ${START_YEAR}`}</div><div class="bk-stamp2">${Tr`Geçerlidir`}</div></div></div>`;
    };
    const setTab = (t, focusRows) => { tab = (t + TABS.length) % TABS.length; seen.add(tab); build(); if (focusRows) { const f = $('.cr-list .nav', el); if (f) m.setFocus(f, true); } else m.setFocus($('#cr-go', el), true); Audio_.ui('move'); };
    const build = () => {
      // isim kutusu odaktayken sayfa yeniden çizilirse blur gelmez: yazı modu açık kalmasın
      Input.textFocus = false;
      el.dataset.tab = tab;   // telefonda Hikâye adımında solda portrenin yerine belgenin arka yüzü (css: .create[data-tab])
      el.innerHTML = html();
      const nameIn = $('#cr-name', el);
      if (nameIn) {
        nameIn.onfocus = () => (Input.textFocus = true);
        nameIn.onblur = () => (Input.textFocus = false);
        nameIn.oninput = () => { prof.name = nameIn.value; $('#cr-pn', el).textContent = prof.name || '—'; fitName(); };
        nameIn.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); nameIn.blur(); } };
        $('#cr-name-row', el).onclick = () => nameIn.focus();
        nameIn.addEventListener('input', () => { customName = !!nameIn.value.trim(); });
        const rn = () => { prof.name = rndName(look.sex); customName = false; nameIn.value = prof.name; refresh(); };
        $('#cr-rn', el).onclick = (e) => { e.stopPropagation(); rn(); };
        $('#cr-name-row', el)._lr = rn;
        $('#cr-name-row', el).dataset.lr = '';
      }
      $$('.cr-tab', el).forEach(n => (n.onclick = () => setTab(+n.dataset.t, true)));
      $$('.cr-card', el).forEach(n => (n.onclick = () => { if (bgLocked(n.dataset.bg)) { Audio_.ui('error'); n.classList.toggle('shake', false); void n.offsetWidth; n.classList.toggle('shake', true); return; } prof.bg = n.dataset.bg; const f = m.focusEl && m.focusEl.dataset.i; build(); const back = f !== undefined && $(`.opt[data-i="${f}"]`, el); m.setFocus(back || $('.cr-list .nav', el), true); Audio_.ui('move'); }));
      $$('.opt', el).forEach(n => {
        const r = rows[+n.dataset.i];
        const setV = (v) => {
          if (r.prof) prof[r.k] = v; else look[r.k] = v;
          if (r.k === 'sex') { if (v === 'f') look.beard = 0; else if (LOOKS.hatF.includes(look.hat)) look.hat = 'none'; if (!customName) prof.name = rndName(v); }
          const i = +n.dataset.i; build(); const back = $(`.opt[data-i="${i}"]`, el); if (back) m.setFocus(back, true);
        };
        n._lr = (d) => { const i = r.opts.indexOf(get(r)); setV(r.opts[(i + d + r.opts.length) % r.opts.length]); };
        n.onclick = (e) => { if (e.target.classList.contains('chip')) { setV(r.opts[+e.target.dataset.j]); return; } n._lr(1); };
        $$('.arr', n).forEach((a, i) => (a.onclick = (e) => { e.stopPropagation(); n._lr(i ? 1 : -1); }));
        n.onmouseenter = () => m && m.setFocus(n, true);
      });
      $('#cr-rand', el).onclick = () => {
        const nl = randomLook(look.sex);
        // Kıyafet adımından önce Rastgele şapka takmaz: seçili şapka (başta şapkasız) kalır
        if (tab < 2) { nl.hat = look.hat; nl.hatCol = look.hatCol; }
        Object.assign(look, nl, { coatLen: 0 }); if (!customName) prof.name = rndName(look.sex); build(); m.setFocus($('#cr-rand', el), true);
      };
      const prev = $('#cr-prev', el); if (prev) prev.onclick = () => setTab(tab - 1);
      $('#cr-go', el).onclick = () => {
        if (started || !m.alive) return;   // çift tıklama yeni hayatı iki kez başlatmasın
        if (tab < TABS.length - 1) { setTab(tab + 1); return; }
        // bakılmamış bölüm varsa oraya götür
        const miss = TABS.findIndex((t, i) => !seen.has(i));
        if (miss >= 0) { setTab(miss); return; }
        // < > & " isimde olmasın (isim birçok yerde metin içine yazılır)
        prof.name = (prof.name || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim() || rndName(look.sex);
        look.beardLen = 0.4;
        Input.textFocus = false;
        started = true;
        this.pop(m);
        G.newGame({ name: prof.name, look, bg: prof.bg, difficulty: prof.difficulty, pace: prof.pace, story: prof.story, slot: prof.slot }, true)
          .catch(e => {
            this.showLoading(false); this.showMainMenu();
            if (!e.mapError) console.error(e);
            this.info(Tr('Oyun açılamadı'), '<p>' + escapeHtml(e.mapError ? e.message : Tr('Başlangıç hatası.')) + '</p>');
          });
      };
      refresh();
    };
    m = this.makeModal(el, { onBack: () => { if (tab > 0) { setTab(tab - 1); return; } this.pop(m); this.showMainMenu(); }, onTab: (d) => setTab(tab + d, true) });
    build();
    // pencere boyu değişince ya da yazı tipleri yüklenince imza yeniden sığdırılır
    m.update = () => { const w = innerWidth + 'x' + innerHeight + (document.fonts ? document.fonts.status : ''); if (w !== m.crSize) { m.crSize = w; fitName(); } };
    this.push(m);
    const go = $('#cr-go', el); m.setFocus(go, true);
    // klavyeyle oynayan doğrudan ismini yazabilsin (Enter yazmayı bitirir, ikinci Enter ileri götürür);
    // Steam Deck'te kendiliğinden odaklanmaz: ekran klavyesi yalnızca isim satırı seçilince açılır
    // kolda, Steam Deck'te ve dokunmatikte ad kutusu kendiliğinden seçilmez (ekran klavyesi açılıp karakteri örtmesin)
    if (Input.device !== 'pad' && Input.device !== 'touch' && !Platform.deck) { const ni = $('#cr-name', el); if (ni) { ni.focus(); ni.select(); } }
  },

  // Intro ayrı oynar. Kamp sadece ana menü görünürken oyun saatiyle ilerler.
  menuBg(dt) {
    if (!document.hidden && !$('#mainmenu').classList.contains('hidden')) this.camp.update(dt);
  },
};

const el_ = el;
const GAME_VERSION = '0.9.0';
/* Oyunun çevrimiçi rehberi (bozukartr/frontiersend deposu, GitHub Pages); ana menüdeki Wiki düğmesi açar */
const WIKI_URL = 'https://bozukartr.github.io/frontiersend/';
const I_WHEEL_HINT = (page) => {
  if (Input.device === 'touch') return page
    ? Tr('Parmağını kaydırarak seç, bırakınca kullanılır. Ortada bırak: vazgeç. Öbür yana dokun: sıradaki.')
    : Tr('Parmağını kaydırarak seç, bırakınca kuşanılır. Ortada bırak: vazgeç. Öbür yana dokun: sıradaki.');
  const pad = Input.device === 'pad';
  const labels = [Tr('Silahlar'), Tr('Eşyalar'), Tr('Aletler')];
  const tabs = pad ? Input.padGlyph(PS.R1) + ' ' + Tr('Sekme') :
    Input.kbGlyph('KeyQ') + ' ' + labels[(page+2)%3] + ' · ' + Input.kbGlyph('KeyE') + ' ' + labels[(page+1)%3];
  const cyc = pad ? Input.padGlyph(PS.LEFT) + Input.padGlyph(PS.RIGHT) : Tr('Tekerlek');
  const sel = pad ? Tr('Sağ analog') : Tr('Fare');
  if (G.wheelHold) return page
    ? Tr`${sel} ile seç • ${cyc} ile değiştir • ${Input.glyph('wheel')} bırakınca kullan • ${tabs}`
    : Tr`${sel} ile seç • ${cyc} ile değiştir • ${Input.glyph('wheel')} bırakınca kuşan • ${tabs}`;
  return page ? Tr`${sel} ile seç • ${cyc} ile değiştir • ${pad ? Input.padGlyph(PS.X) : Input.kbGlyph('Mouse0')} kullan • ${tabs}` :
    Tr`${sel} ile seç • ${cyc} ile değiştir • ${Input.glyph('wheel')} kuşan • ${tabs}`;
};
/* Radar: yol ve ray çizgisinin 64 noktalık parçaları ve sınır kutuları [minx, miny, maxx, maxy, i0, i1]; bir kez hesaplanır
   (çizgiler dünya kurulurken oluşur, sonra değişmez) */
const RADAR_SEG = new WeakMap();
function radarSegs(pts) {
  let S = RADAR_SEG.get(pts);
  if (!S) {
    S = [];
    for (let i0 = 0; i0 < pts.length; i0 += 64) {
      const i1 = Math.min(pts.length, i0 + 64);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = i0; k < i1; k++) { const q = pts[k]; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
      S.push([x0, y0, x1, y1, i0, i1]);
    }
    RADAR_SEG.set(pts, S);
  }
  return S;
}
const RADAR_B = new Set(['general', 'land', 'saloon', 'sheriff', 'doctor', 'gunsmith', 'butcher', 'stable', 'hotel', 'station', 'bank', 'mine', 'lumber', 'docks', 'ranch', 'cabin', 'hermit', 'property', 'fence', 'bakery', 'smith', 'pharmacy', 'gambling', 'brewery', 'mill', 'county', 'post', 'warehouse', 'cantina', 'mansion', 'club']);
/* Harita açıklamaları: [simge, ad]; MAP_LEGEND_B: simgenin bina türleri */
const mapLegend = () => [['store', Tr('Mağaza')], ['glass', Tr('Saloon')], ['star', Tr('Şerif')], ['cross', Tr('Doktor')], ['gun', Tr('Silahçı')], ['horseshoe', Tr('Ahır')], ['bed', Tr('Otel')], ['train', Tr('İstasyon')], ['bank', Tr('Banka')], ['scroll', Tr('Tapu ve İlçe')], ['house', Tr('Mülk')], ['pick', Tr('İş')], ['derrick', Tr('Petrol')], ['tent', Tr('Haydut Kampı')], ['eye', Tr('Önemli Yer')], ['paw', Tr('Efsane')], ['question', Tr('Söylenti')], ['waypoint', Tr('Hedef')]];
const MAP_PINS = 24;   // haritaya konabilecek en çok işaret
const MAP_LEGEND_B = { store: ['general'], glass: ['saloon', 'cantina', 'gambling'], star: ['sheriff'], cross: ['doctor', 'pharmacy'], gun: ['gunsmith'], horseshoe: ['stable'], bed: ['hotel'], train: ['station'], bank: ['bank'], scroll: ['land', 'county'], pick: ['mine', 'smith', 'lumber'] };
const BICON = { general: 'store', saloon: 'glass', sheriff: 'star', doctor: 'cross', gunsmith: 'gun', butcher: 'cleaver', stable: 'horseshoe', hotel: 'bed', bank: 'bank', station: 'train', church: 'church', land: 'scroll', barber: 'barber', tailor: 'scissors', fence: 'bag', mine: 'pick', lumber: 'axe', docks: 'anchor', ranch: 'wheat', cabin: 'fox', hermit: 'hut', property: 'house', bakery: 'wheat', smith: 'pick', pharmacy: 'cross', laundry: 'drop', gambling: 'glass', brewery: 'mug', mill: 'windmill', county: 'scroll', post: 'scroll', warehouse: 'bag', cantina: 'glass', mansion: 'house', club: 'cards' };
const PICON = { hideout: 'tent', railcamp: 'train', trappercamp: 'fox', fathercabin: 'hut', camp: 'tent', farm: 'wheat', property: 'house', home: 'hut', crater: 'crater', sequoia: 'tree', ruins: 'ruins', ghost: 'ghost', mine: 'mine', hotspring: 'spring', dino: 'bones', hanging: 'gallows', wreck: 'wheel', lighthouse: 'lighthouse', hermit: 'hut', trapper: 'fox', battlefield: 'swords', fortruin: 'fort', windmill: 'windmill', oasis: 'palm', lookout: 'eye', cave: 'paw', graveyard: 'grave', shipwreck: 'anchor', arch: 'arch' };
const TIPS = [
  'İpucu: Çömelerek hayvanlara daha kolay yaklaşabilirsin.',
  'İpucu: Çiğ et yemek hastalık yapabilir. Kamp ateşinde pişir.',
  'İpucu: Çölde matarani her zaman dolu tut.',
  'İpucu: Karlı dağlarda kürk manto hayat kurtarır.',
  'İpucu: Barmenlerden söylenti dinleyerek gizli yerleri öğrenebilirsin.',
  'İpucu: Bankadaki paran ölünce kaybolmaz.',
  'İpucu: Yüksek tepeler (gözetleme noktaları) haritanın büyük kısmını açar.',
  'İpucu: Atınla bağın geliştikçe silah seslerinden daha az ürker.',
  'İpucu: Başarımlar kalıcı yetenekler (perk) kazandırır.',
  'İpucu: Evlenmek için önce bir mülk sahibi olmalısın.',
  'İpucu: Hızlı kullanım tuşu en uygun yiyeceği ya da ilacı kendiliğinden seçer.',
  'İpucu: Dükkânında mal kalmadıysa müşteri eli boş gider; defterde nedeni yazar.',
  'İpucu: Kendi değirmenin, kendi fırınına ucuza un verir.',
  'İpucu: Tezgâha kendin geçersen bahşiş de senin olur.',
];
