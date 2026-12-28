'use strict';
/* ==========================================================
   FRONTIER'S END — karakter oluşturma: Harlow mağazasının kataloğu
   Açık bir katalog: solda karakterin kalem ve suluboya çizimi (js/inkart.js), sağda üç sayfa ve sipariş fişi.
     Sen      cinsiyet, ten, göz, saç, sakal; figür yakınlaşır
     Mağaza   şapka, üstlük, heybeye konacaklar: gerçek eşyalar, gerçek fiyatlar; tutar cepteki paradan düşer
     Yol      zorluk, yaşlanma, hikâye
   Fişte karakterin ve atının adı durur. Ekranın hiçbir yeri hikâyeden söz etmez.
   ========================================================== */
/* PURSE: katalogla birlikte cepteki para; harcanmayanla başlanır */
const OUTFITTER = {
  PURSE: 12,
  HATS: ['cowboy', 'boss', 'gambler', 'slouch', 'wide', 'sombrero', 'straw', 'bowler', 'top', 'flat', 'fur', 'bonnet', 'floral'],
  COATS: ['coat_linen', 'coat_vest', 'coat_denim', 'coat_poncho', 'coat_mack', 'coat_duster'],
  GEAR: ['soap_bar', 'horse_brush', 'harmonica', 'lantern', 'fishing_rod', 'bedroll', 'binoculars'],
};

Object.assign(UI, {
  showCreate(slot) {
    const look = randomLook(chance(0.5) ? 'm' : 'f', null, true); look.coatLen = 0; look.hat = 'none'; look.beardLen = 0.4;
    const rndName = (sex) => pick(NAMES[sex]) + ' ' + pick(NAMES.last), BG = BACKGROUNDS.find(b => b.id === 'farm');   // tek hikâye: herkes Harlow'daki çiftlikte başlar
    const prof = { name: rndName(look.sex), horse: pick(HORSE_NAMES), look, bg: BG.id, difficulty: 'story', pace: 'normal', story: true, slot: slot || G.freeSlot() || 1 };
    let customName = false, customHorse = false, started = false, coat = null, tab = 0, m = null;
    const gear = new Set(), seen = new Set([0]), el = el_('div', 'modal create cat'), TABS = [Tr('Sen'), Tr('Mağaza'), Tr('Yol')], last = TABS.length - 1;
    const cost = (hat = look.hat, c = coat, g = gear) => (hat !== 'none' ? ITEMS['hat_' + hat].p : 0) + (c ? ITEMS[c].p : 0) + [...g].reduce((a, id) => a + ITEMS[id].p, 0), left = (...a) => Math.round((OUTFITTER.PURSE - cost(...a)) * 100) / 100;
    const allSeen = () => seen.size === TABS.length;
    /* sw: boya lekeleri; cam: küçük kalem portreler [x, y, genişlik]; öbürleri yan yana yazılar */
    const rows = [
      { t: 0, k: 'sex', n: Tr('Cinsiyet'), opts: ['m', 'f'], lab: v => (v === 'm' ? Tr('Erkek') : Tr('Kadın')) },
      { t: 0, k: 'skin', n: Tr('Ten Rengi'), opts: LOOKS.skin, sw: 1 },
      { t: 0, k: 'eyes', n: Tr('Göz Rengi'), opts: LOOKS.eyes, sw: 1 },
      { t: 0, k: 'hair', n: Tr('Saç Rengi'), opts: LOOKS.hair, sw: 1 },
      { t: 0, k: 'hairStyle', n: Tr('Saç'), opts: LOOKS.hairStyle.map((_, i) => i), lab: v => hairStyleN(look, v), cam: [20.7, 11.6] },
      { t: 0, k: 'beard', n: Tr('Sakal'), opts: LOOKS.beard.map((_, i) => i), lab: v => LOOKS.beard[v], male: 1, cam: [20.7, 8.6] },
      { t: 2, k: 'difficulty', n: Tr('Zorluk'), opts: DIFFICULTIES.map(b => b.id), lab: v => DIFFICULTIES.find(b => b.id === v).n, d: v => DIFFICULTIES.find(b => b.id === v).d, prof: 1 },
      { t: 2, k: 'pace', n: Tr('Yaşlanma'), opts: LIFE_PACES.map(b => b.id), lab: v => LIFE_PACES.find(b => b.id === v).n, d: v => LIFE_PACES.find(b => b.id === v).d, prof: 1 },
      { t: 2, k: 'story', n: Tr('Hikâye'), opts: [true, false], lab: v => (v ? Tr('Açık') : Tr('Kapalı')), prof: 1 },
      { t: 3, k: 'hatCol', opts: LOOKS.hatCol, sw: 1 }, { t: 3, k: 'coat', opts: LOOKS.coat, sw: 1 }, { t: 3, k: 'shirt', opts: LOOKS.shirt, sw: 1 },   // boyalar figürün yanında
    ];
    const get = r => (r.prof ? prof[r.k] : look[r.k]);
    const dabs = (r) => `<span class="cr-chips">${r.opts.map((o, j) => `<i class="chip ${o === get(r) ? 'on' : ''}" data-j="${j}" style="--c:${o};--r:${(j * 47) % 40 - 20}deg"></i>`).join('')}</span>`;
    const rowHtml = (r, i) => {
      const v = get(r), open = `<div class="cr-row nav opt ${r.sw ? 'sw' : r.cam ? 'cam' : 'ring'}" data-i="${i}" data-lr>`, l = `<span class="cr-l">${r.n}</span>`;
      if (r.cam) return `${open}<span class="cr-cl">${l}<span class="v">${r.lab(v)}</span></span><span class="cr-cams">${r.opts.map((o, j) => `<i class="cr-cam ${o === v ? 'on' : ''}" data-j="${j}" title="${r.lab(o)}"></i>`).join('')}</span></div>`;
      if (r.sw) return `${open}${l}${dabs(r)}</div>`;
      return `${open}${l}<span class="cr-ch">${r.opts.map((o, j) => `<i class="${o === v ? 'v on' : ''}" data-j="${j}">${r.lab(o)}</i>`).join('')}</span>${r.d ? `<em class="cr-d ${v === 'hard' ? 'red' : ''}">${r.d(v)}</em>` : ''}</div>`;
    };
    /* mağaza rafları */
    const shelf = (kind, title, ids, on, nm) => `<div class="ct-shelf ${kind}"><h4><span>${title}</span><em>${nm}</em></h4><div class="ct-goods">${ids.map(id => { const it = ITEMS[id], sel = on(id), dear = !sel && !fits(kind, id); return `<div class="ct-it nav ${sel ? 'on' : ''} ${dear ? 'dear' : ''}" data-k="${kind}" data-id="${id}" title="${it.n}">${Icons.item(id)}<b>${fmtMoney(it.p)}</b></div>`; }).join('')}</div></div>`;
    const fits = (kind, id) => (kind === 'hat' ? left(id.slice(4)) : kind === 'coat' ? left(look.hat, id) : left(look.hat, coat, new Set([...gear, id]))) >= 0;
    const hatIds = () => OUTFITTER.HATS.filter(h => look.sex === 'f' || !LOOKS.hatF.includes(h)).map(h => 'hat_' + h);
    const page = () => {
      if (tab === 1) return shelf('hat', Tr('Şapkalar'), hatIds(), id => id === 'hat_' + look.hat, look.hat === 'none' ? '' : ITEMS['hat_' + look.hat].n) + shelf('coat', Tr('Üstlük'), OUTFITTER.COATS, id => id === coat, coat ? ITEMS[coat].n : '') + shelf('gear', Tr('Heybe'), OUTFITTER.GEAR, id => gear.has(id), '');
      return rows.map((r, i) => (r.t === tab && !(r.male && look.sex !== 'm') ? rowHtml(r, i) : '')).join('');
    };
    const DICE = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 8.3 13 5.1l7 3.4-.3 8.300L11.200 20.300 4.500 16.400zM4.300 8.400l6.900 3.700 8.700-3.500M11.200 12.200l.1 7.900"/><path d="M12.200 8.300h.1M7.300 13.200v.1M8.600 16.100v.1M15.300 14.200h.1M17.600 11.700h.1M13.500 17.200h.1" stroke-width="2.3"/></svg>';
    const field = (id, k, v, max) => `<label class="ct-f nav" id="${id}-row" data-lr><span>${k}</span><input id="${id}" maxlength="${max}" autocomplete="off" spellcheck="false" value="${escapeHtml(v)}"><span class="cr-rand" id="${id}-rn" title="${Tr('Rastgele isim')}">${DICE}</span></label>`;
    const lab = (cls, k, nm, i) => `<div class="ct-lab ${cls}"><b>${k}</b>${nm ? `<span>${nm}</span>` : ''}<div class="opt sw nav ct-dab" data-i="${i}" data-lr>${dabs(rows[i])}</div></div>`;
    const html = () => `
      <canvas class="ct-ink"></canvas>
      <div class="ct-l"><div class="ct-title" role="heading" aria-label="${Tr('Harlow Mağazası')}"></div><div class="ct-sub">${Tr`İlkbahar kataloğu, ${START_YEAR}`}</div>
        <div class="ct-fig"><canvas id="cr-portrait"></canvas><div class="ct-gear">${[...gear].map(id => Icons.item(id)).join('')}</div>${tab === 0 ? '' : `<svg class="ct-lead" aria-hidden="true"></svg>${look.hat !== 'none' ? lab('hat', Tr('Şapka'), ITEMS['hat_' + look.hat].n, 9) : ''}${lab('coat', coat ? Tr('Gömlek') : Tr('Ceket'), '', coat ? 11 : 10)}${coat || tab !== 1 ? '' : lab('shirt', Tr('Gömlek'), '', 11)}`}</div>
      </div>
      <div class="ct-r"><div class="cr-tabs">${Input.glyph('tabL')}${TABS.map((n, i) => `<span class="cr-tab ${i === tab ? 'on' : ''} ${seen.has(i) ? 'seen' : 'new'}" data-t="${i}">${n}</span>`).join('')}${Input.glyph('tabR')}</div>
        <div class="cr-list">${page()}</div>
        <div class="ct-slip"><div class="ct-names">${field('cr-name', Tr`Adın`, prof.name, 28)}${field('cr-horse', Tr`Atın`, prof.horse, 16)}</div>
          <div class="ct-sum"><span>${Tr`Tutar`} <b>${fmtMoney(cost())}</b></span><span class="ct-left">${Tr`Cebinde kalan`} <b>${fmtMoney(left())}</b></span></div></div>
      </div>
      <div class="ct-foot"><div class="p-item nav" id="cr-prev">${Tr`Geri`} ${Input.glyph('back')}</div>${tab < last ? `<div class="p-item nav" id="cr-rand">${DICE} ${Tr`Rastgele`}</div>` : ''}<div class="p-item nav pref ${tab === last && allSeen() ? 'go' : 'next'}" id="cr-go"><span>${tab < last ? Tr`İleri` : !allSeen() ? TABS[TABS.findIndex((t, i) => !seen.has(i))] : Tr`Siparişi Ver`}</span> ${Input.glyph('confirm')}</div></div>`;

    /* ---------------- çizimler ---------------- */
    const dpr = () => Math.min(2, window.devicePixelRatio || 1), wearNow = () => (coat ? ITEMS[coat].coat : null);
    /* figürün kadrajı: Sen sayfasında baş ve omuz, öbürlerinde boydan */
    const view = (W, H) => { const bust = tab === 0, k = bust ? Math.min(H / 13.2, W / 13.5) : Math.min(H / 30.4, W / 13), cx = bust ? 0.5 : innerHeight < 560 ? 0.30 : 0.42; return { k, x: (0.5 - cx) * W / k, y: bust ? 20.6 : H / k / 2 - 1.0 }; };   // k: bir model birimi kaç nokta; x, y: kadrajın ortası
    let figQ = 0, figKey = '';
    const figKeyNow = (cv) => JSON.stringify([look, coat, tab === 0, cv.clientWidth, cv.clientHeight]);
    // önce seçim ekrana gelir, çizim hemen ardından; art arda seçimlerde yalnız sonuncusu çizilir
    const drawFig = () => { clearTimeout(figQ); figQ = setTimeout(() => {
      const cv = $('#cr-portrait', el); if (!cv || !cv.clientWidth) return; const key = figKeyNow(cv); if (key === figKey && cv.dataset.k === key) return;
      const s = Math.min(dpr(), 1150 / cv.clientHeight), W = Math.round(cv.clientWidth * s), H = Math.round(cv.clientHeight * s), v = view(W, H), F = InkModel.figure(look, wearNow(), W, H, v); if (!F) return; cv.width = W; cv.height = H; cv.getContext('2d').drawImage(F, 0, 0); figKey = cv.dataset.k = key; this._catFig = F;
    }, 34); };
    const keepFig = () => { const cv = $('#cr-portrait', el); if (cv && this._catFig) { cv.width = this._catFig.width; cv.height = this._catFig.height; cv.getContext('2d').drawImage(this._catFig, 0, 0); } };   // yenisi çizilene dek eskisi durur
    /* etiketlerin yeri ve figüre giden çizgiler */
    const leads = () => {
      const f = $('.ct-fig', el), svg = $('.ct-lead', el); if (!svg) return; const W = f.clientWidth, H = f.clientHeight, v = view(W, H), P = (x, y) => [W / 2 + (x - v.x) * v.k, H / 2 - (y - v.y) * v.k], ends = { hat: [[3.3, 24.7]], coat: [[4.9, 14.6]], shirt: [[0.9, 13.4]] }; let h = '';
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      $$('.ct-lab', f).forEach(n => { const k = n.classList.contains('hat') ? 'hat' : n.classList.contains('coat') ? 'coat' : 'shirt', [x, y] = P(...ends[k][0]), lx = n.offsetLeft - 5, ly = n.offsetTop + Math.min(16, n.offsetHeight * 0.2); h += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q${((x + lx) / 2 - 4).toFixed(1)} ${(ly + (y - ly) * 0.25).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2"/>`; }); svg.innerHTML = h;
    };
    const cams = new Map(); let camQ = [], camOn = false;
    const camStep = () => {
      const t0 = performance.now();
      while (camQ.length && performance.now() - t0 < 7) { const { c, r, v, key } = camQ.shift(), F = InkModel.figure(Object.assign({}, look, { hat: 'none' }, { [r.k]: v }), null, c.cv.width, c.cv.height, { k: c.cv.height / r.cam[1], x: 0.15, y: r.cam[0] }); if (!F) continue; const g = c.cv.getContext('2d'); g.clearRect(0, 0, c.cv.width, c.cv.height); g.drawImage(F, 0, 0); c.key = key; }
      camOn = camQ.length > 0 && el.isConnected; if (camOn) requestAnimationFrame(camStep);
    };
    const drawCams = () => {
      camQ = [];
      $$('.opt.cam', el).forEach(n => { const r = rows[+n.dataset.i]; $$('.cr-cam', n).forEach(b => { const v = r.opts[+b.dataset.j], id = r.k + v; let c = cams.get(id); if (!c) { const cv = document.createElement('canvas'); cv.width = 104; cv.height = 122; cams.set(id, c = { cv, key: '' }); } const key = [look.sex, look.skin, look.eyes, look.hair, r.k === 'hairStyle' || look.hairStyle, r.k === 'beard' || look.beard].join(); b.appendChild(c.cv); if (c.key !== key) camQ.push({ c, r, v, key }); }); });
      if (camQ.length && !camOn) { camOn = true; requestAnimationFrame(camStep); }
    };
    /* sayfa çerçevesi, orta kat, fiş ve düğmenin boyası: boy değişince yeniden */
    let inkKey = '', inkC = null, goC = {};
    const drawInk = () => {
      const c = $('.ct-ink', el), W = el.clientWidth, H = el.clientHeight, s = dpr(), key = [W, H, s].join(); if (!c || !W) return;
      const box = (n) => { const a = $(n, el).getBoundingClientRect(), b = el.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.right - b.left, a.bottom - b.top].map(v => v * s); };
      const L = box('.ct-l'), R = box('.ct-r'), S = box('.ct-slip'), q = (H < 560 ? 0.62 : Math.max(1, H / 720)) * s, mid = (L[2] + R[0]) / 2, a = [Math.max(5 * s, L[0] - 24 * q), Math.max(4 * s, L[1] - 16 * q), Math.min(W * s - 6 * s, R[2] + 24 * q), S[3] + 25 * q];
      if (inkKey !== key) {
        inkKey = key; inkC = InkArt.book(W * s, H * s, q, a, mid, S);
      }
      c.width = W * s; c.height = H * s; c.getContext('2d').drawImage(inkC, 0, 0);
      const go = $('#cr-go', el), kk = go.offsetWidth + 'x' + go.offsetHeight + go.classList.contains('go'); if (goC.k !== kk) goC = { k: kk, u: InkArt.url(InkArt.plate(go.offsetWidth * s, go.offsetHeight * s, { col: go.classList.contains('go') ? '#a5281c' : '#b88a4c', s: Math.max(1, q * 0.9), pad: 3 })) }; go.style.backgroundImage = goC.u;
      const T = $('.ct-title', el), px = parseFloat(getComputedStyle(T).fontSize) * s, tk = px + I18N.lang; if (T.dataset.k !== tk) { if (!this._catT || this._catT.k !== tk) this._catT = { k: tk, c: InkArt.title(Tr('Harlow Mağazası').toLocaleUpperCase(I18N.lang === 'tr' ? 'tr' : 'en'), px, { top: '#c03a24', low: '#9c2517', side: '#d9a25a', ol: 0.5, depth: 0.045, space: 0.03, hatch: 0, head: 0.13 }) }; T.dataset.k = tk; const cv = this._catT.c; cv.style.height = cv.height / s + 'px'; T.replaceChildren(cv); }
    };
    const fit = () => { for (const id of ['cr-name', 'cr-horse']) { const i = $('#' + id, el); if (!i) continue; i.style.fontSize = ''; const f = parseFloat(getComputedStyle(i).fontSize); for (let s = f; s >= f * 0.5; s -= 1) { i.style.fontSize = s + 'px'; if (i.scrollWidth <= i.clientWidth + 1) break; } } };

    /* ---------------- davranış ---------------- */
    const setTab = (t, focusRows) => { tab = clamp(t, 0, last); seen.add(tab); build(); m.setFocus((focusRows && $('.cr-list .nav', el)) || $('#cr-go', el), true); Audio_.ui('move'); };
    const again = (sel) => { build(); const n = $(sel, el); if (n) m.setFocus(n, true); };
    const take = (n) => {
      const { k, id } = n.dataset, on = n.classList.contains('on');
      if (!on && !fits(k, id)) { Audio_.ui('error'); const s = $('.ct-left', el); s.classList.remove('no'); void s.offsetWidth; s.classList.add('no'); return; }
      if (k === 'hat') look.hat = on ? 'none' : id.slice(4); else if (k === 'coat') coat = on ? null : id; else if (on) gear.delete(id); else gear.add(id);
      Audio_.ui('move'); again(`.ct-it[data-id="${id}"]`);
    };
    const build = () => {
      Input.textFocus = false; el.dataset.tab = tab; const top = ($('.cr-list', el) || {}).scrollTop || 0, same = el.dataset.was === String(tab); el.dataset.was = tab; el.innerHTML = html(); if (same) $('.cr-list', el).scrollTop = top;
      keepFig(); drawFig(); drawCams(); drawInk(); leads(); fit();
      for (const [id, key, rn] of [['cr-name', 'name', () => { prof.name = rndName(look.sex); customName = false; }], ['cr-horse', 'horse', () => { prof.horse = pick(HORSE_NAMES.filter(n => n !== prof.horse)); customHorse = false; }]]) {
        const i = $('#' + id, el), row = $('#' + id + '-row', el), roll = () => { rn(); i.value = prof[key]; fit(); };
        i.onfocus = () => (Input.textFocus = true); i.onblur = () => (Input.textFocus = false); i.oninput = () => { prof[key] = i.value; if (key === 'name') customName = !!i.value.trim(); else customHorse = !!i.value.trim(); fit(); };
        i.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); i.blur(); } };
        row.onclick = (e) => { if (!e.target.closest('.cr-rand')) i.focus(); }; row._lr = roll; $('#' + id + '-rn', el).onclick = (e) => { e.preventDefault(); e.stopPropagation(); roll(); }; row.onmouseenter = () => m && m.setFocus(row, true);
      }
      $$('.cr-tab', el).forEach(n => (n.onclick = () => setTab(+n.dataset.t, true)));
      $$('.opt', el).forEach(n => {
        const r = rows[+n.dataset.i], setV = (v) => {
          if (r.prof) prof[r.k] = v; else look[r.k] = v;
          if (r.k === 'sex') { if (v === 'f') look.beard = 0; else if (LOOKS.hatF.includes(look.hat)) look.hat = 'none'; if (!customName) prof.name = rndName(v); }
          again(`.opt[data-i="${n.dataset.i}"]`);
        };
        n._lr = (d) => { const i = r.opts.indexOf(get(r)); setV(r.opts[(i + d + r.opts.length) % r.opts.length]); };
        n.onclick = (e) => { const j = e.target.closest('[data-j]'); if (j) setV(r.opts[+j.dataset.j]); else n._lr(1); };
        n.onmouseenter = () => m && m.setFocus(n, true);
      });
      $$('.ct-it', el).forEach(n => { n.onclick = () => take(n); n.onmouseenter = () => m && m.setFocus(n, true); });
      const rnd = $('#cr-rand', el); if (rnd) rnd.onclick = () => {
        // Sen sayfasında yüz ve renkler, Mağaza'da seçimler: Rastgele, bakılan sayfayı karıştırır
        if (tab === 0) { const n = randomLook(look.sex, null, true); for (const k of ['skin', 'hair', 'eyes', 'hairStyle', 'beard']) look[k] = n[k]; if (!customName) prof.name = rndName(look.sex); if (!customHorse) prof.horse = pick(HORSE_NAMES); }
        else { look.hat = 'none'; coat = null; gear.clear(); for (const [k, L] of [['hat', hatIds()], ['coat', OUTFITTER.COATS], ['gear', OUTFITTER.GEAR], ['gear', OUTFITTER.GEAR]]) { const ok = L.filter(id => fits(k, id) && !gear.has(id)); if (!ok.length || chance(0.2)) continue; const id = pick(ok); if (k === 'hat') look.hat = id.slice(4); else if (k === 'coat') coat = id; else gear.add(id); } look.hatCol = pick(LOOKS.hatCol); look.coat = pick(LOOKS.coat); look.shirt = pick(LOOKS.shirt); }
        build(); m.setFocus($('#cr-rand', el), true);
      };
      $('#cr-prev', el).onclick = () => m.onBack();
      $('#cr-go', el).onclick = () => {
        if (started || !m.alive) return;   // çift tıklama yeni hayatı iki kez başlatmasın
        if (tab < last) { setTab(tab + 1); return; } const miss = TABS.findIndex((t, i) => !seen.has(i)); if (miss >= 0) { setTab(miss); return; }
        prof.name = (prof.name || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim() || rndName(look.sex);   // isim birçok yerde metin içine yazılır
        Input.textFocus = false; started = true; this._catFig = null; this.pop(m);
        G.newGame({ name: prof.name, look, bg: prof.bg, difficulty: prof.difficulty, pace: prof.pace, story: prof.story, slot: prof.slot, horse: { name: prof.horse, own: customHorse }, coat, items: [...gear], money: left() }, true)
          .catch(e => { this.showLoading(false); this.showMainMenu(); if (!e.mapError) console.error(e); this.info(Tr('Oyun açılamadı'), '<p>' + escapeHtml(e.mapError ? e.message : Tr('Başlangıç hatası.')) + '</p>'); });
      };
    };
    InkArt.paper(); Icons.loadArt();
    m = this.makeModal(el, { onBack: () => { if (tab > 0) { setTab(tab - 1); return; } this._catFig = null; this.pop(m); this.showMainMenu(); }, onTab: (d) => setTab((tab + d + TABS.length) % TABS.length, true) });
    m.update = () => { const w = innerWidth + 'x' + innerHeight + (document.fonts ? document.fonts.status : ''); if (w !== m.crSize) { m.crSize = w; inkKey = ''; const T = $('.ct-title', el); if (T) T.dataset.k = ''; this._catT = null; drawInk(); drawFig(); leads(); fit(); } };
    this.push(m); build(); setTimeout(() => this.prepWorld(true), 700);
    if (document.fonts && document.fonts.load) document.fonts.load('40px Rye').then(() => { if (m.alive) { this._catT = null; const T = $('.ct-title', el); if (T) T.dataset.k = ''; drawInk(); } }, () => {});
    const go = $('#cr-go', el); m.setFocus(go, true);
    // klavyeyle oynayan doğrudan ismini yazabilsin; kolda, Steam Deck'te ve dokunmatikte ekran klavyesi kendiliğinden açılmaz
    if (Input.device !== 'pad' && Input.device !== 'touch' && !Platform.deck) { const ni = $('#cr-name', el); if (ni) { ni.focus(); ni.select(); } }
  },
});
