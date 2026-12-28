'use strict';
/* ==========================================================
   FRONTIER'S END — ızgara envanter (UI nesnesine eklenir)
   Eşyalar satır değil hücredir: simge, köşede adet. Dört ekran aynı ızgarayı kullanır:
     çanta   tek bölme; ilk sekme her şeyi gösterir, ayrıntı ve eylemler yanda
     sandık  solda çanta, sağda sandık; ortada seçili eşya
     kamp    üstte uyu, bekle, kaydet...; solda çanta, sağda ateş (tarifler)
     ocak    kampın eylemsiz hâli (ev, mülk)
   Aktarma: hücreye basınca bir tane, X (□) ile hepsi; sürükleyip öbür bölmeye bırakınca hepsi. Dokunmatikte ilk dokunuş
   seçer, ikincisi yapar; yana çekince sürüklenir, dikey çekince bölme kayar.
   Taşıma sınırı eskisi gibi eşya başınadır (Player.cap); ızgaranın boş hücreleri yalnız görünüştür.
   ========================================================== */

/* Sekmeler: eşya türleri. İlk sekme hepsi */
const BAG_CATS = [null, ['food'], ['med', 'herb'], ['animal', 'valuable', 'trinket', 'collect', 'heirloom'], ['tool', 'horse', 'doc', 'clothing', 'ammo']];
const COOK_MIN = 10;   // bir pişirme ya da üretimin süresi (oyun dakikası)

const BagGrid = {
  /* ---------------- ortak ızgara penceresi ----------------
     spec: { title, sub, cls, tabs, panes: [{ t, cls, empty }], build(m) → öğeler, side(it, m), bulk: { l, fn }, drop(it, bölme, m), can(it, bölme) }
     öğe: { pane, key, icon, label, n: köşedeki yazı, on, full, dis, why, wide, drag, tile, header, html,
            acts: [{ l, fn, no: neden olmaz }] } — acts[0] onay, [1] X (□), [2] R (△) */
  gridMenu(spec) {
    const el = el_('div', 'modal panel igrid ' + (spec.cls || '')), keyOf = (it) => it.pane + ':' + it.key;
    let m, D = null;
    const cur = () => m.focusEl && m.items[+m.focusEl.dataset.i];
    const run = (k) => {
      const it = cur(), a = it && it.acts && it.acts[k];
      if (!a) { if (k === 2 && spec.bulk) { spec.bulk.fn(m); if (m.alive) render(); } return; }
      if (a.no) { Audio_.ui('error'); this.feed(a.no, 'warn'); return; }
      Audio_.ui('ok'); a.fn(m); if (m.alive && this.top() === m) render();
    };
    const cell = (it, i) => it.header ? `<div class="p-hdr">${it.header}</div>` : it.html ? `<div class="p-html">${it.html}</div>`
      : `<div class="p-item nav ${it.tile ? 'ig-tile' : 'ig-c'}${it.wide ? ' wide' : ''}${it.dis ? ' dis' : ''}${it.on ? ' on' : ''}${it.full ? ' full' : ''}" data-i="${i}" title=""><span class="pi-ic">${Icons.iconize(it.icon)}</span><span class="pi-l">${it.label}</span><span class="pi-r">${it.n === undefined ? '' : it.n}</span></div>`;
    const sideOf = (it) => {
      const s = $('.p-side', el); if (!s) return;
      if (!it || it.tile) { s.innerHTML = it && it.side ? `<div class="ig-inf">${it.side()}</div>` : `<div class="ig-inf ig-none">${it ? '' : Tr('Bir eşya seç.')}</div>`; return; }
      const A = (it.acts || []).map((a, k) => a && a.l ? this.footBtn(['confirm', 'alt', 'bulk'][k], a.l, a.no ? 'no' : '') : '').join('');
      s.innerHTML = `<div class="ig-inf">${it.side ? it.side() : ''}</div>${A ? `<div class="ig-acts">${A}</div>` : ''}`;
    };
    const render = () => {
      const was = cur(), wasKey = was && keyOf(was), nth = was ? m.items.filter(q => q.pane === was.pane && !q.header && !q.html).indexOf(was) : 0;
      const sc = $$('.p-list', el).map(l => l.scrollTop), items = m.items = spec.build(m), P_ = spec.panes, two = P_.length > 1;
      const sub = spec.sub ? spec.sub(m) : '', tiles = items.map((it, i) => [it, i]).filter(q => q[0].tile);
      const pane = (k) => {
        const L = items.map((it, i) => [it, i]).filter(q => q[0].pane === k && !q[0].tile), P = P_[k];
        return `<div class="ig-pane ${P.cls || ''}" data-pane="${k}">${P.t ? `<div class="ig-cap">${typeof P.t === 'function' ? P.t(m) : P.t}</div>` : ''}<div class="p-list scroll">${L.map(q => cell(q[0], q[1])).join('')}${L.length ? '' : `<div class="p-empty">${P.empty || Tr('Boş.')}</div>`}</div></div>`;
      };
      el.innerHTML = `<div class="p-head"><div class="p-title">${spec.title}</div>${sub ? `<div class="p-sub">${sub}</div>` : ''}</div>`
        + (spec.tabs ? `<div class="p-tabs">${Input.glyph('tabL')}${spec.tabs.map((t, i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}</span>`).join('')}${Input.glyph('tabR')}</div>` : '')
        + (tiles.length ? `<div class="ig-tiles">${tiles.map(q => cell(q[0], q[1])).join('')}</div>` : '')
        + `<div class="p-body${two ? ' two' : ''}">${pane(0)}<div class="p-side"></div>${two ? pane(1) : ''}</div>`
        + `<div class="p-foot">${spec.tabs ? `<span class="pf-hint">${Input.glyph('tabL')}${Input.glyph('tabR')}<span>${Tr('Sekme')}</span></span>` : ''}${spec.bulk ? this.footBtn('bulk', spec.bulk.l) : ''}${two && Input.device === 'kb' ? `<span class="pf-hint ig-tip"><span>${spec.tip || Tr('Sürükleyip bırakabilirsin')}</span></span>` : ''}${this.footBtn('back', this.backLabel(m), 'pf-back')}</div>`;
      if (spec.tabs) this.tabsInView(el);
      $$('.ig-pane .p-list', el).forEach((l, k) => { fill(l); if (sc[k]) l.scrollTop = sc[k]; });
      $$('.p-item', el).forEach(bind);
      $$('.tab', el).forEach(n => (n.onclick = () => go(+n.dataset.tab)));
      // odak: aynı eşya; bittiyse aynı bölmede yerine gelen; bölme boşaldıysa öbürü
      const ns = m.navs(), it = (n) => m.items[+n.dataset.i], mine = was ? ns.filter(n => it(n).pane === was.pane && !!it(n).tile === !!was.tile) : [];
      const t = ns.find(n => wasKey && keyOf(it(n)) === wasKey) || mine[Math.min(nth, mine.length - 1)] || (m.focusEl || m.tabbed ? ns.find(n => !it(n).tile) : null) || ns[0];
      m.focusEl = null; m.tabbed = false;
      if (t) m.setFocus(t, true); else sideOf(null);
    };
    /* boş hücreler: görünen alan dolana kadar */
    const fill = (l) => {
      const cs = getComputedStyle(l), cols = cs.gridTemplateColumns.split(' ').length, n = $$('.ig-c', l).reduce((a, c) => a + (c.classList.contains('wide') ? 2 : 1), 0), h = parseFloat(cs.gridAutoRows) || 60;
      if ($('.p-hdr', l) || !cols) return;
      const rows = Math.max(Math.ceil(n / cols), Math.floor((l.clientHeight - 8) / (h + 6))), k = Math.min(160, rows * cols - n); let s = '';
      for (let i = 0; i < k; i++) s += '<i class="ig-e"></i>';
      l.insertAdjacentHTML('beforeend', s);
    };
    const bind = (n) => {
      const it = m.items[+n.dataset.i];
      n.onpointerenter = (e) => { if (e.pointerType === 'mouse' && !D && m.focusEl !== n) m.setFocus(n, true); };
      n.onpointerdown = (e) => {
        m.dragged = 0;
        m.pick = e.pointerType !== 'mouse' && !it.tile && m.focusEl !== n;   // dokunmatikte ilk dokunuş yalnız seçer
        if (it.drag && spec.drop && (e.pointerType !== 'mouse' || e.button === 0)) D = { n, it, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', on: false };
      };
      n.onclick = (e) => {
        if (m.dragged && performance.now() - m.dragged < 400) { m.dragged = 0; return; }
        const pick = m.pick; m.pick = false; if (m.focusEl !== n) m.setFocus(n, pick ? false : true); if (pick) return;
        run(e.shiftKey && it.acts && it.acts[1] ? 1 : 0);
      };
    };
    /* sürükleme: farede 6 piksel; dokunmatikte yana 10 piksel (dikey hareket bölmeyi kaydırır) */
    const zone = (e) => { const q = document.elementFromPoint(e.clientX, e.clientY), z = q && el.contains(q) && q.closest('.ig-pane'); return z ? +z.dataset.pane : -1; };
    const move = (e) => {
      if (!D || e.pointerId !== D.id) return;
      const dx = e.clientX - D.x, dy = e.clientY - D.y;
      if (!D.on) {
        if (D.touch ? Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) : Math.hypot(dx, dy) < 6) return;
        D.on = true; try { el.setPointerCapture(e.pointerId); } catch (x) {}   // pencerenin dışında bırakılınca da haber gelsin
        m.setFocus(D.n, true); D.n.classList.add('held'); el.classList.add('ig-drag');
        D.g = el_('div', 'ig-ghost', `${D.it.icon}<b>${D.it.n === undefined ? '' : D.it.n}</b>`); this.el.modals.appendChild(D.g);
        $$('.ig-pane', el).forEach(p => p.classList.toggle('can', +p.dataset.pane !== D.it.pane && (!spec.can || spec.can(D.it, +p.dataset.pane))));
      }
      D.g.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; const z = zone(e);
      $$('.ig-pane', el).forEach(p => p.classList.toggle('over', +p.dataset.pane === z && p.classList.contains('can')));
    };
    const drop = (e, cancel) => {
      if (!D || e.pointerId !== D.id) return;
      const d = D; D = null; if (!d.on) return;
      d.g.remove(); d.n.classList.remove('held'); el.classList.remove('ig-drag'); $$('.ig-pane', el).forEach(p => p.classList.remove('can', 'over')); m.dragged = performance.now();
      const z = cancel ? -1 : zone(e); if (z < 0 || z === d.it.pane) return;
      if (spec.can && !spec.can(d.it, z)) { Audio_.ui('error'); return; }
      Audio_.ui('ok'); spec.drop(d.it, z, m); if (m.alive && this.top() === m) render();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', (e) => drop(e)); el.addEventListener('pointercancel', (e) => drop(e, true)); el.addEventListener('dragstart', (e) => e.preventDefault());
    const go = (t) => { m.tab = t; m.focusEl = null; m.tabbed = true; $$('.p-list', el).forEach(l => (l.scrollTop = 0)); render(); };
    m = this.makeModal(el, {
      onAlt: () => run(1), onClose: () => { if (D && D.g) D.g.remove(); D = null; if (spec.onClose) spec.onClose(); },
      onTab: spec.tabs ? (d) => { go((m.tab + d + spec.tabs.length) % spec.tabs.length); Audio_.ui('move'); } : null,
      onFocus: (n) => { const it = m.items[+n.dataset.i]; sideOf(it); if (spec.related) $$('.ig-c', el).forEach(c => c.classList.toggle('rel', c !== n && spec.related(it, m.items[+c.dataset.i]))); },
    });
    m.update = () => { if (Input.pressed('bulk')) run(2); };
    m.tab = spec.tab || 0; m.items = []; m.render = render; m.run = run; m.drop = (it, z) => { spec.drop(it, z, m); if (m.alive) render(); };
    this.push(m); render();
    return m;
  },

  /* ---------------- ortak parçalar ---------------- */
  /* Çantadaki eşya kimlikleri: türe, sonra ada göre; tab: BAG_CATS sırası */
  bagIds(inv, tab) {
    const cat = BAG_CATS[tab], order = ITEM_CATS.map(c => c.id), rank = (id) => order.indexOf(ITEMS[id].c);
    return Object.keys(inv).filter(id => ITEMS[id] && inv[id] > 0 && id !== 'canteen' && (!cat || cat.includes(ITEMS[id].c))).sort((a, b) => rank(a) - rank(b) || ITEMS[a].n.localeCompare(ITEMS[b].n, I18N.lang));
  },
  isWorn(id) { const P = G.player, it = ITEMS[id]; return P.coat === id || !!(it.hat && P.look.hat === it.hat) || !!(it.mask && P.masked && P.mask === id) || !!(it.wear && P.wear && P.wear[it.wear] === id); },
  /* Ayrıntı kartı; rows: [[ad, değer]] */
  gridSide(it, rows, extra) { return this.itemSide(it, extra) + `<div class="ig-rows">${rows.map(([a, b, c]) => `<div${c ? ` class="${c}"` : ''}><span>${a}</span><b>${b}</b></div>`).join('')}</div>`; },
  useWord(I, worn) {
    const e = I.e || {};
    if (I.arm) return Tr('Kuşan'); if (I.c === 'food') return (e.thirst > 0 && !e.hunger) || e.drunk ? Tr('İç') : Tr('Ye');
    if (I.c === 'clothing') return worn ? Tr('Çıkar') : I.mask || I.hat ? Tr('Tak') : Tr('Giy');
    return Tr('Kullan');
  },
  bagUse(id, m) { if (WEAPONS[id] && WEAPONS[id].item) { this.pop(m); this.bagArm(id); } else if (ITEMS[id].c === 'tool') { this.pop(m); this.useTool(id); } else G.consume(id); },
  canteenItem(pane) {
    const P = G.player;
    return { pane, key: 'canteen', id: 'canteen', canteen: true, icon: Icons.item('canteen'), label: Tr('Matara'), n: `${P.canteen}/${CANTEEN_MAX}`, side: () => this.itemSide(ITEMS.canteen, Tr`Susuzluk +32`),
      acts: [{ l: Tr('İç'), fn: () => G.drinkCanteen(), no: P.canteen > 0 ? '' : Tr('Matara boş. Bir kuyu ya da nehirde doldur.') }] };
  },

  /* ================= ÇANTA ================= */
  openSatchel() {
    const P = G.player;
    const toss = (id) => {
      if (ITEMS[id].heir) { this.feed(Tr('Ashcombe yadigârı atılmaz.'), 'warn'); return; }
      this.confirm(Tr('Eşyayı At'), Tr`Bir adet ${ITEMS[id].n} atılsın mı?`, () => { P.removeItem(id, 1); });
    };
    return this.gridMenu({
      title: Tr('Çanta'), cls: 'satchel', tabs: [Tr('Hepsi'), Tr('Yiyecek'), Tr('İlaç & Bitki'), Tr('Av & Değerli'), Tr('Alet & Giysi'), Tr('Silahlar')],
      sub: () => Tr`${fmtMoney(P.money)} • Matara: ${P.canteen}/${CANTEEN_MAX} • ${G.age} yaş`,
      panes: [{ empty: Tr('Bu bölmede eşyan yok.') }],
      build: (m) => {
        const L = [];
        if (m.tab < 2 && P.has('canteen')) L.push(this.canteenItem(0));
        if (m.tab === 5) {
          for (const w of P.weapons) {
            const W = WEAPONS[w], held = !P.heldTool && P.weapon === w; if (W.item) continue;
            L.push({ pane: 0, key: w, weapon: w, wide: true, on: held, icon: Icons.weapon(w), label: W.n, n: W.clip ? `${P.clip[w] || 0} / ${P.ammo[W.ammo]}` : '', fn: () => this.bagArm(w), acts: [{ l: Tr('Kuşan'), fn: () => this.bagArm(w) }],
              side: () => `<div class="ps-big">${Icons.weapon(w, 'ic wpn big')}</div><div class="ps-t">${W.n}</div>${W.lasso ? `<div class="ps-d">${Tr('Yakala, bağla, taşı. Aranan suçluları canlı teslim et.')}</div>` : ''}${held ? `<div class="ps-e">${Tr('Elinde')}</div>` : ''}<div class="ig-rows">${W.dmg ? `<div><span>${Tr('Hasar')}</span><b>${W.dmg}${W.pellets ? ' x' + W.pellets : ''}</b></div>` : ''}${W.range && !W.melee ? `<div><span>${Tr('Menzil')}</span><b>${W.range}</b></div>` : ''}${W.clip ? `<div><span>${Tr('Şarjör')}</span><b>${W.clip}</b></div>` : ''}${W.ammo ? `<div><span>${AMMO[W.ammo].n}</span><b>${P.ammo[W.ammo]} / ${AMMO[W.ammo].max}</b></div>` : ''}</div>` });
          }
          L.push({ pane: 0, header: Tr('Mühimmat') });
          for (const a in AMMO) L.push({ pane: 0, key: 'ammo:' + a, dis: !P.ammo[a], icon: Icons.ammo(a), label: AMMO[a].n, n: P.ammo[a], acts: [], side: () => `<div class="ps-big">${Icons.ammo(a, 'ic big')}</div><div class="ps-t">${AMMO[a].n}</div><div class="ig-rows"><div><span>${Tr('Sende')}</span><b>${P.ammo[a]} / ${AMMO[a].max}</b></div></div>` });
          return L;
        }
        for (const id of this.bagIds(P.inv, m.tab)) {
          const it = ITEMS[id], worn = this.isWorn(id), n = P.inv[id], cap = P.cap(id);
          L.push({ pane: 0, key: id, id, worn, on: worn, full: n >= cap && cap > 1, icon: Icons.item(id), label: it.n, n: n > 1 || cap > 1 ? n : '', fn: () => this.bagUse(id, m),
            side: () => this.gridSide(it, [[Tr('Sende'), `${n} / ${cap}`], ...(worn ? [[Tr('Üstünde'), '✓', 'ok']] : [])]),
            acts: [{ l: this.useWord(it, worn), fn: () => this.bagUse(id, m) }, { l: Tr('Bir Tane At'), fn: () => toss(id) }, id === 'lantern' ? { l: Tr('Feneri Yere Bırak'), fn: () => { this.pop(m); this.useTool(id, true); } } : null] });
        }
        return L;
      },
    });
  },
  bagArm(w) { const P = G.player; P.equipWeapon(w); this.feed(Tr`${WEAPONS[w].n} kuşanıldı`); },

  /* ================= EV SANDIĞI ================= */
  openStash() {
    const P = G.player, S = G.stash;
    const put = (id, n, quiet) => {
      if (this.isWorn(id) && P.inv[id] <= n) { if (P.inv[id] > 1) n = P.inv[id] - 1; else { if (!quiet) this.feed(Tr('Önce üstünden çıkar.'), 'warn'); return 0; } }
      const r = P.removeItem(id, n); if (r) S[id] = (S[id] || 0) + r; return r;
    };
    const take = (id, n) => {
      const q = Math.min(n, S[id] || 0), r = P.addItem(id, q, true);
      if (r) { S[id] -= r; if (S[id] <= 0) delete S[id]; }
      if (r < q) this.feed(Tr`Çantada yer yok: ${ITEMS[id].n}`, 'warn');
      return r;
    };
    const total = (inv) => Object.keys(inv).reduce((a, id) => a + (id === 'canteen' ? 0 : inv[id]), 0);
    const cap = (t, inv) => `<span>${t}</span><small>${Tr`${total(inv)} eşya`}</small>`;
    const item = (pane, id, n) => {
      const it = ITEMS[id], bag = P.inv[id] || 0, max = P.cap(id), worn = pane === 0 && this.isWorn(id), mv = pane ? take : put;
      return { pane, key: id, id, focusKey: id, drag: true, on: worn, full: pane === 1 && bag >= max, icon: Icons.item(id), label: it.n, n,
        side: () => this.gridSide(it, [[Tr('Çantada'), `${bag} / ${max}`, bag >= max ? 'no' : ''], [Tr('Sandıkta'), S[id] || 0], ...(worn ? [[Tr('Üstünde'), '✓', 'ok']] : [])]),
        acts: [{ l: `${pane ? Tr('@sandık|Al') : Tr('@sandık|Koy')} ×1`, fn: () => mv(id, 1) }, n > 1 ? { l: pane ? Tr('Hepsini Al') : Tr('Hepsini Koy'), fn: () => mv(id, n) } : null] };
    };
    return this.gridMenu({
      title: Tr('Sandık'), cls: 'stash', tabs: [Tr('Hepsi'), Tr('Yiyecek'), Tr('İlaç & Bitki'), Tr('Av & Değerli'), Tr('Alet & Giysi')],
      panes: [{ t: () => cap(Tr('Çanta'), P.inv), empty: Tr('Bu bölmede eşyan yok.') }, { t: () => cap(Tr('Sandık'), S), empty: Tr('Boş.') }],
      build: (m) => [...this.bagIds(P.inv, m.tab).map(id => item(0, id, P.inv[id])), ...this.bagIds(S, m.tab).map(id => item(1, id, S[id]))],
      bulk: { l: Tr('Benzerlerini Koy'), fn: () => {   // sandıkta zaten olan türler bir kerede yerine gider
        const n = Object.keys(P.inv).filter(id => id !== 'canteen' && S[id] > 0).reduce((a, id) => a + put(id, P.inv[id], true), 0);
        if (n) { Audio_.ui('ok'); this.feed(Tr`${n} eşya sandığa kondu.`); } else { Audio_.ui('error'); this.feed(Tr('Çantanda sandıktakilere benzer eşya yok.'), 'warn'); }
      } },
      drop: (it, z) => { (z ? put : take)(it.id, it.n); },
    });
  },

  /* ================= KAMP VE OCAK ================= */
  /* Tarif kaç kez yapılabilir (balık tarifinde her balık olur) */
  cookFish() { return this._fishIds || (this._fishIds = ['raw_fish', ...Object.keys(ITEMS).filter(k => k.startsWith('fish_'))]); },
  cookHave(R, k) { const P = G.player; return R.anyFish && k === 'raw_fish' ? this.cookFish().reduce((s, f) => s + P.count(f), 0) : P.count(k); },
  cookMax(R) {
    const P = G.player; let n = Infinity;
    for (const k in R.need) n = Math.min(n, Math.floor(this.cookHave(R, k) / R.need[k]));
    for (const k in R.out || {}) n = Math.min(n, Math.floor((P.cap(k) - P.count(k)) / R.out[k]));
    for (const k in R.outAmmo || {}) n = Math.min(n, Math.ceil((AMMO[k].max - P.ammo[k]) / R.outAmmo[k]));
    return Math.max(0, n);
  },
  cookNo(R) { if (this._cold) return Tr('Ateş yanmıyor.'); for (const k in R.need) if (this.cookHave(R, k) < R.need[k]) return Tr('Gerekli malzemeler eksik.'); return this.cookMax(R) ? '' : Tr`Çantada yer yok: ${R.out ? ITEMS[Object.keys(R.out)[0]].n : AMMO[Object.keys(R.outAmmo)[0]].n}`; },
  /* first: önce harcanacak eşya (ateşe atılan balığın türü) */
  cook(R, n = 1, first) {
    const P = G.player; n = Math.min(n, this.cookMax(R)); if (n < 1) return 0;
    for (const k in R.need) {
      let q = R.need[k] * n;
      for (const f of R.anyFish && k === 'raw_fish' ? [...new Set([first, ...this.cookFish()].filter(Boolean))] : [k]) { q -= P.removeItem(f, q); if (q <= 0) break; }
    }
    for (const k in R.out || {}) P.addItem(k, R.out[k] * n);
    for (const k in R.outAmmo || {}) { const a = Math.min(AMMO[k].max - P.ammo[k], R.outAmmo[k] * n); P.ammo[k] += a; this.feed(`+${a} ${AMMO[k].n}`); }
    G.advanceClock(COOK_MIN * n); G.skillXp('survival', 2 * n);
    for (let i = 0; i < n; i++) G.qEvent('cook', R.id);
    if (G.hasPerk('camper') && R.id.startsWith('cook')) P.hp = Math.min(P.maxHp, P.hp + 5 * n);
    return n;
  },
  /* Bu eşya tek başına ateşte pişer mi (çiğ et, balık) */
  cookOf(id) { const it = ITEMS[id]; return it && it.raw && it.cook ? RECIPES.find(R => R.out && R.out[it.cook] && Object.keys(R.need).length === 1) || null : null; },
  recipeUses(R, id) { return !!R.need[id] || !!(R.anyFish && this.cookFish().includes(id)); },
  hearth(title, camp) {
    const P = G.player, C = camp ? G.camp : null, lit = () => !C || C.lit !== false, tent = !C || C.tent !== false; this._cold = !lit();
    const stokeNo = () => !camp || !G.camp ? Tr('Odun kamp ateşine atılır.') : !lit() ? Tr('Ateş yanmıyor.') : G.camp.stokedUntil > G.clock ? Tr('Ateş zaten gür yanıyor.') : '';
    const stoke = () => { if (Woodcutting.stoke()) Audio_.ui('pick'); };
    const bag = (id, m) => {
      const it = ITEMS[id], n = P.inv[id], R = this.cookOf(id), worn = this.isWorn(id), max = R ? Math.min(n, this.cookMax(R)) : 0, no = R && !max ? this.cookNo(R) : '';
      const use = { l: this.useWord(it, worn), fn: () => this.bagUse(id, m) };
      return { pane: 0, key: id, id, drag: true, on: worn, icon: Icons.item(id), label: it.n, n: n > 1 || P.cap(id) > 1 ? n : '',
        side: () => this.gridSide(it, [[Tr('Sende'), `${n} / ${P.cap(id)}`]]),
        acts: R ? [{ l: `${Tr('Pişir')} ×1`, fn: () => this.cook(R, 1, id), no }, max > 1 ? { l: Tr`Hepsini Pişir (${max})`, fn: () => this.cook(R, max, id) } : null, { l: Tr('Çiğ Ye'), fn: () => G.consume(id) }]
          : id === 'firewood' ? [{ l: Tr('Ateşe At'), fn: stoke, no: stokeNo() }] : [use] };
    };
    const recipe = (R) => {
      const n = this.cookMax(R), id = R.out && Object.keys(R.out)[0], it = id && ITEMS[id], no = this.cookNo(R), word = R.id.startsWith('cook') ? Tr('Pişir') : Tr('Yap');
      const need = Object.keys(R.need).map(k => { const h = this.cookHave(R, k); return `<div class="${h >= R.need[k] ? 'ok' : 'no'}"><span>${Icons.item(k, 'ic inl')} ${R.anyFish && k === 'raw_fish' ? Tr('Herhangi bir balık') : ITEMS[k].n}</span><b>${h} / ${R.need[k]}</b></div>`; }).join('');
      return { pane: 1, key: R.id, R, dis: !!no, icon: id ? Icons.item(id) : Icons.weapon('bow'), label: R.n, n: n > 0 ? '×' + n : '',
        side: () => `<div class="ps-big">${id ? Icons.item(id, 'ic big') : Icons.weapon('bow', 'ic wpn big')}</div><div class="ps-t">${R.n}</div>${it ? `<div class="ps-e">${this.itemEffects(it).join('<br>')}</div>` : ''}<div class="ig-rows">${need}</div>`,
        acts: [{ l: `${word} ×1`, fn: () => this.cook(R, 1), no }, n > 1 ? { l: Tr`Hepsini Yap (${n})`, fn: () => this.cook(R, n) } : null] };
    };
    const tile = (key, icon, label, fn, no) => ({ pane: -1, tile: true, key, icon, label, dis: !!no, acts: [{ l: label, fn, no }] });
    const again = () => { this.pop(m); this.openCamp(); };
    const tiles = () => camp ? [
      ...(lit() ? [] : [tile('light', '🔥', Tr('Ateşi Yak'), () => { if (G.campLight()) again(); }, G.fireSrc() ? '' : Tr('Kibrit ya da çakmak gerek.'))]),
      tile('sleep', '🛏', Tr('Uyu'), () => this.openSleep(tent ? 'camp' : lit() ? 'fire' : 'ground')),
      tile('wait', '⏳', lit() ? Tr('Ateş Başında Bekle') : Tr('Otur ve Bekle'), () => this.openWait()),
      ...(!tent && P.has('bedroll') ? [tile('tent', '⛺', Tr('Çadırı Kur'), () => { if (G.campTent()) again(); })] : []),
      ...(P.has('harmonica') ? [tile('harp', '🎵', Tr('Mızıka Çal'), () => { Audio_.harmonica(); P.deCore = Math.min(100, P.deCore + 15); P.energy = Math.min(100, P.energy + 3); G.advanceClock(15); this.feed(lit() ? Tr('🎵 Ateşin başında hüzünlü bir ezgi çaldın.') : Tr('🎵 Mızıkayla kısa bir ezgi çaldın.')); })] : []),
      tile('save', '💾', Tr('Oyunu Kaydet'), () => G.saveGame()),
      tile('pack', tent ? '⛺' : '🫗', tent ? Tr('Kampı Topla') : Tr('Ateşi Söndür'), () => { G.packCamp(); this.pop(m); }),
    ] : [];
    const m = this.gridMenu({
      title, cls: 'hearth' + (camp ? ' camp' : ''), sub: () => camp ? (lit() ? Tr`Ateşin başında ısınıyorsun • ${G.timeStr()}` : Tr`Ateş yanmıyor • ${G.timeStr()}`) : G.timeStr(), tip: Tr('Çiğ eti ateşe sürükle'),
      panes: [{ t: `<span>${Tr('Çanta')}</span>`, empty: Tr('Boş.') }, { t: `${Icons.glyph('fire', '#f0a040')}<span>${camp ? Tr('Ateş') : Tr('Ocak')}</span><small>${Tr('Pişir ve Üret')}</small>`, cls: 'ig-fire' }],
      build: (m) => [...tiles(), ...(P.has('canteen') ? [this.canteenItem(0)] : []), ...this.bagIds(P.inv, 0).map(id => bag(id, m)), ...RECIPES.map(recipe)],
      related: (a, b) => !!a && !!b && ((a.R && b.id && this.recipeUses(a.R, b.id)) || (b.R && a.id && this.recipeUses(b.R, a.id)) || false),
      can: (it, z) => z === 1 && !!it.id && (!!this.cookOf(it.id) || it.id === 'firewood'),
      drop: (it) => {
        const R = this.cookOf(it.id), no = R ? this.cookNo(R) : stokeNo();
        if (no) { this.feed(no, 'warn'); return; }
        if (R) this.cook(R, P.count(it.id), it.id); else stoke();
      },
    });
    return m;
  },
  openCamp() { return this.hearth(Tr('Kamp'), true); },
  openCook() { return this.hearth(Tr('Pişir ve Üret'), false); },
};
Object.assign(UI, BagGrid);
