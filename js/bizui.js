'use strict';
/* ==========================================================
   FRONTIER'S END — işletme arayüzü
   - İşletme Defteri (K, Günlük → İşlerim, dükkânın tezgâhı): tam ekran. Solda şirket ve dükkânlar, sağda sekmeler.
     Şirket: Genel Bakış, Sözleşmeler, Piyasa, Finans. Dükkân: Genel, Raf, Depo, Çalışanlar, Donanım, Tanıtım, Defter.
     Her düğme data-do / data-a taşır (FB.H işler); .fb-step artı eksi düğmesidir (sol sağ tuşları da değiştirir).
   - HUD: kendi dükkânının içinde ya da kapısındayken dükkân kartı; bekleyen karar varsa küçük bir uyarı.
   - Satışta kişinin üstünde yükselen tutar (UI.bizFloat).
   - Tezgâhtarlık (G.counter): oyuncu tezgâha geçer, müşterinin istediğini numaralı raftan verir; hızlıysa bahşiş alır. Müşteriyi
     selamlayıp sohbet edebilir (counterTalk): hoşnut müşteri daha sabırlıdır ve daha çok bahşiş bırakır, sıradakiler bekler.
     Kapalı dükkânda tezgâha geçmek dükkânı açar (js/bizcore.js bizSet).
   ========================================================== */

/* ================= TEZGÂH (G nesnesine eklenir) ================= */
const COUNTER = { PAT: 17, SLOTS: 8, HI: 5, CHAT: 4, CHATS: 2 };   // HI, CHAT: selamın ve sohbetin kazandırdığı sabır (sn); CHATS: müşteri başına sohbet
const BizDesk = {
  counterWhy(z, b) {
    const P = this.player;
    if (!z || z.site || z.fin || !b.staff) return Tr('Bu dükkânın tezgâhı yok.');
    if (this.law.level > 0) return Tr('Aranırken tezgâha geçilmez.');
    if (P.carry) return Tr('Önce omzundakini bırak.');
    return '';
  },
  counterStart(z, b) {
    const why = this.counterWhy(z, b), P = this.player;
    if (why) { UI.feed(why, 'warn'); return false; }
    if (!this.bizOpenAt(z)) this.bizSet(z, true);
    UI.closeAll(); document.body.classList.add('counter-on');
    const s = b.staffNpc;
    this.counter = { z, b, q: [], cur: null, next: 1.5, n: 0, sum: 0, tips: 0, streak: 0, best: 0, sel: 0, x0: P.x, y0: P.y };
    if (s && !s.remove) { s.say && s.say(pick([Tr('Tezgâh senin patron, ben bir mola vereyim.'), Tr('Buyur patron, geç bakalım.')]), 2.5); s.remove = true; b.staffNpc = null; }
    P.x = b.staff.x; P.y = b.staff.y; P.ang = Math.PI / 2; P.vx = P.vy = P.mv = 0; P.aiming = false;
    this.hintOnce('counter', Tr`Müşterinin istediği ürünlerin <b>numarasına</b> bas. Hızlı ve doğru verirsen bahşiş bırakır, dükkânın puanı yükselir; sırada çok bekleyen çıkıp gider.`, 9);
    Audio_.ui('ok');
    return true;
  },
  counterEnd(silent) {
    const C = this.counter, P = this.player;
    if (!C) return;
    this.counter = null; document.body.classList.remove('counter-on');
    for (const c of C.q) c.e.bizDone = undefined;
    if (P && !P.dead && this.world.buildingAtPx(P.x, P.y) === C.b) { P.x = C.x0; P.y = C.y0; }
    UI.counterHide();
    if (!silent && C.n) UI.feed(Tr`🏪 Tezgâhta ${C.n} müşteriye baktın: ${fmtMoney(C.sum)} satış, ${fmtMoney(C.tips)} bahşiş.`);
    if (C.n) { this.stat('served', C.n); this.advanceClock(1); }
  },
  /* Bakınması biten müşteri: oyuncu tezgâhtaysa sıraya girer ve bekler (js/townlife.js browseDone) */
  counterHold(e, b) {
    const C = this.counter;
    if (!C || C.b !== b || e.bizDone === b.id || !e.res || e.res.occ === 'employee') return false;
    if (!C.q.some(c => c.e === e)) {
      const L = (e.want && e.want.length ? e.want : this.bizWish(C.z)).slice(0, 3);
      if (!L.length) return false;
      C.q.push({ e, want: L.map(p => ({ p, ok: 0 })), pat: COUNTER.PAT, max: COUNTER.PAT });
    }
    e.pauseT = 0.4; e.browseB = b;
    return true;
  },
  /* Rafın numaralı ürünleri: satıştakiler, en çok istenenler başta */
  counterShelf(z) { return this.bizProds(z).filter(p => p.w > 0 && !z.off[p.id]).sort((a, c) => c.w - a.w).slice(0, COUNTER.SLOTS); },
  counterTick(dt) {
    const C = this.counter;
    if (!C) return;
    const { z, b } = C, P = this.player;
    if (this.insideB !== b || P.dead || this.law.level > 0 || !this.biz.includes(z)) { this.counterEnd(); return; }
    if (!this.bizOpenAt(z)) this.bizSet(z, true);   // kapanış saati geçti: sen tezgâhtayken dükkân açık kalır
    P.x = b.staff.x; P.y = b.staff.y; P.mv = 0; if (!P.aiming) P.ang = turnTo(P.ang, Math.PI / 2, dt * 6);
    // yeni müşteri: günün saatine göre sık ya da seyrek
    if ((C.next -= dt) <= 0) {
      const k = clamp(BIZ_CURVE[BIZ_T[z.type].cv][Math.floor(this.hour)] * 14 * this.bizPull(z).v, 0.5, 2);
      C.next = rnd(6, 10) / k;
      if (this.customers(b) < WALKIN.MAX && this.bizCaller(z, b)) z.acc = Math.max(-1, z.acc - 1);
    }
    C.q = C.q.filter(c => !c.e.remove && !c.e.dead);
    const c = C.q[0] || null;
    if (c !== C.cur) {
      C.cur = c;
      if (c) {
        C.sel = 0; Audio_.ui('pick'); c.e.ang = Math.atan2(P.y - c.e.y, P.x - c.e.x);
        // sırası gelen müşteri söze kendisi başlar
        const w = c.want.map(q => this.prodName(q.p)), day = this.hour < 17;
        c.e.say(w.length > 1 ? Tr`${day ? Tr('İyi günler') : Tr('İyi akşamlar')}. ${w.slice(0, -1).join(', ')} ve ${w[w.length - 1]} alacaktım.` : Tr`${day ? Tr('İyi günler') : Tr('İyi akşamlar')}. ${w[0]} alacaktım.`, 3);
      }
    }
    C.q.forEach((q, i) => { q.pat -= dt * (i ? 0.35 : 1); });
    for (const q of C.q.slice()) if (q.pat <= 0) { this.counterDone(q, null); q.e.say(pick([Tr('Bekleyemem, işim var.'), Tr('Başka dükkâna giderim ben de.')]), 2.2); z.rat = clamp(z.rat - 0.012, 1, 5); z.cur.lw++; z.cur.n++; C.streak = 0; UI.bizFloat(q.e.x, q.e.y - 22, Tr('Çok bekledim'), 'bad'); }
    UI.counterDraw(C);
  },
  counterInput() {
    const C = this.counter, I = Input;
    if (I.pressed('pause') || I.pressed('back') || I.pressed('context')) { this.counterEnd(); return; }
    const L = this.counterShelf(C.z);
    for (let k = 0; k < L.length; k++) if (I.justKeys.has('Digit' + (k + 1)) || I.justKeys.has('Numpad' + (k + 1))) { this.counterPick(k); return; }
    if (I.device === 'pad' || I.justKeys.has('ArrowLeft') || I.justKeys.has('ArrowRight')) {
      if (I.pressed('left')) { C.sel = (C.sel + L.length - 1) % L.length; Audio_.ui('move'); }
      if (I.pressed('right')) { C.sel = (C.sel + 1) % L.length; Audio_.ui('move'); }
    }
    if (I.pressed('interact')) { this.counterTalk(); return; }
    if (I.pressed('confirm')) this.counterPick(C.sel);
  },
  /* Öndeki müşteriyle konuş: önce selam, sonra en çok iki sohbet. Selam ve sohbet sabrını ve bahşişini artırır; konuşurken
     arkadakiler bekler */
  counterTalkN(c) { return !c ? '' : !c.hi ? Tr('Selamla') : (c.chat || 0) < COUNTER.CHATS && c.e.res && !this.player.masked ? Tr('Sohbet Et') : ''; },
  counterTalk() {
    const C = this.counter, c = C && C.cur, e = c && c.e;
    if (!c || !this.counterTalkN(c)) return false;
    if (this.t < (C.talkT || 0)) return false;   // karşılığını dinle
    C.talkT = this.t + 1.8; Audio_.ui('pick');
    if (!c.hi) { c.hi = 1; c.pat = Math.min(c.max, c.pat + COUNTER.HI); this.greet(e); }
    else { c.chat = (c.chat || 0) + 1; c.pat = Math.min(c.max, c.pat + COUNTER.CHAT); this.smallTalk(e); if (this.resOpinion) this.resOpinion(e, 1); this.skillXp('charisma', 0.5); }
    return true;
  },
  /* Raftan bir ürün ver */
  counterPick(k) {
    const C = this.counter;
    if (!C || !C.cur) return;
    const c = C.cur, z = C.z, p = this.counterShelf(z)[k];
    if (!p) return;
    C.sel = k;
    const w = c.want.find(q => !q.ok && q.p.id === p.id);
    if (!w) { c.pat -= 3; C.streak = 0; Audio_.ui('error'); if (chance(0.5)) c.e.say(pick([Tr('Bunu istememiştim.'), Tr('Yok, öbüründen.')]), 1.6); C.shake = this.t; return; }
    if (this.prodReady(z, p)) { w.ok = 1; Audio_.ui('pick'); } else { w.ok = -1; Audio_.ui('error'); c.e.say(Tr`${this.prodName(p)} kalmamış mı? Peki...`, 1.6); }
    if (c.want.every(q => q.ok)) this.counterDone(c, c.want.map(q => q.p));
  },
  counterDone(c, L) {
    const C = this.counter, z = C.z, k = C.q.indexOf(c);
    if (k >= 0) C.q.splice(k, 1);
    c.e.bizDone = C.b.id; c.e.pauseT = 0.3; C.cur = null;
    if (!L) return;
    const f = clamp(c.pat / c.max, 0, 1), R = this.bizServe(z, { self: true, want: L, wait: 0.55 + f * 0.45, live: true, name: c.e.name });
    C.n++; C.sum += R.sum;
    if (R.sum > 0) {
      C.streak++; C.best = Math.max(C.best, C.streak);
      // bahşiş doğrudan sana: hız ve art arda doğru servis
      const tip = f > 0.4 ? bizR2(Math.max(0.01, R.sum * (0.06 + 0.2 * f) * (1 + Math.min(1, C.streak * 0.08)) * (1 + (c.hi ? 0.2 : 0) + (c.chat || 0) * 0.15) * (this.hasPerk('counter') ? 1.5 : 1))) : 0;
      if (tip) { this.player.money += tip; C.tips += tip; }
      UI.bizFloat(c.e.x, c.e.y - 22, '+' + fmtMoney(R.sum + tip), tip ? 'tip' : '');
      Audio_.ui('coin'); if (chance(0.4)) c.e.say(pick([Tr('Eline sağlık.'), Tr('Hızlısın maşallah.'), Tr('Hayırlı işler.')]), 1.8);
      this.skillXp('trade', 1); this.skillXp('charisma', 0.6); this.firmXp(0.3);
    } else UI.bizFloat(c.e.x, c.e.y - 22, R.why === 'price' ? Tr('Pahalı') : Tr('Yok mu?'), 'bad');
  },
  /* Dükkânı süpür: yarım saat, temizlik artar (günde birkaç kez) */
  bizSweep(z) {
    if (z.cln > 92) { UI.feed(Tr('Yerler zaten pırıl pırıl.')); return; }
    UI.closeAll();
    UI.fade(() => { this.advanceClock(30); z.cln = Math.min(100, z.cln + 28); this.player.energy = Math.max(0, this.player.energy - 3); this.player.clean = Math.max(0, this.player.clean - 4); this.bizTouch(z); UI.feed(Tr`🧹 ${this.bizName(z)} süpürüldü: temizlik %${Math.round(z.cln)}.`); }, Tr('Süpürüyorsun...'));
  },
  /* Yöneticinin gözlemleri: dünün sayılarından çıkan öneriler [{ t, go }] (go: defterin sekmesi) */
  bizAdvice(z) {
    const D = z.led.length ? z.led[z.led.length - 1] : z.cur, out = [], n = Math.max(1, D.n), F = this.bizFx(z);
    const add = (t, go, w = 1) => out.push({ t, go, w });
    if (D.lw / n > 0.1) add(z.staff.some(s => s.role === 'clerk') ? Tr`${D.lw} müşteri kuyrukta sıkılıp gitti. Bir tezgâhtar daha ya da yazar kasa işe yarar.` : Tr`${D.lw} müşteri bakan olmadığı için gitti. Bir tezgâhtar tutalım.`, 3, D.lw / n * 6);
    const ms = Object.entries(D.ms || {}).sort((a, c) => c[1] - a[1])[0];
    if (ms && ms[1] > 1) { const p = this.bizProds(z).find(q => q.id === ms[0]); if (p) add(p.k === 'shelf' && this.goodsFor(z, p.r) >= 1 ? Tr`${this.prodName(p)} ${ms[1]} kez istendi, rafta yoktu. Rafı artır ya da usta tut.` : Tr`${this.prodName(p)} ${ms[1]} kez istendi, verilemedi. Malı ya da ustası eksik.`, 1, 2); }
    if (D.lp / n > 0.05) add(Tr`${D.lp} müşteri fiyatı görünce vazgeçti. Biraz indirelim mi?`, 1, 3);
    const avg = this.bizPull(z).parts[0][1];
    if (D.lp / n < 0.02 && z.rat > 3.6 && avg > 0.97) add(Tr('Puanımız iyi, kimse fiyattan yakınmıyor. Fiyatları biraz artırabiliriz.'), 1, 0.8);
    const sh = this.bizShort(z, 0.8);
    if (sh.length) add(Tr`Bitmek üzere: ${sh.slice(0, 3).map(s => GOODS[s.g].n).join(', ')}.`, 2, 4);
    if (this.depotFree(z) < 1.5 && z.type !== 'warehouse') add(Tr('Depo ağzına kadar dolu. Depo rafı koyalım ya da saklanan payı düşürelim.'), 4, 1);
    if (z.cln < 45) add(Tr('Yerler kirli, müşteri burun kıvırıyor. Bir hamal tutalım ya da süpür.'), 3, 2);
    if (!z.staff.some(s => s.role === 'maker') && this.bizSlots(z) > z.staff.length && (PRODS[z.type] || []).length) add(Tr`Bir ${BIZ_T[z.type].maker} tutarsak hem daha çok hem daha iyi iş çıkar.`, 3, 1.5);
    const br = Object.keys(z.wear).filter(k => z.wear[k] < 25 && F.n && this.bizEqCount(z)[k]);
    if (br.length) add(Tr`${BIZ_EQ[br[0]].n} yıprandı, yakında işe yaramaz.`, 4, 2.5);
    const sad = z.staff.find(s => s.mood < 38); if (sad) add(Tr`${sad.name} mutsuz; yakında gidebilir.`, 3, 3);
    if (z.aw < 0.42 && !z.ads.length) add(Tr('Kasabada bizi bilen az. Bir ilan versek?'), 5, 1);
    if (z.cash > 45 && F.sec < 0.3) add(Tr`Kasada ${fmtMoney(z.cash)} birikti; soyguncunun iştahı kabarır. Uğrayıp al ya da bankaya bağla.`, 0, 1.6);
    return out.sort((a, c) => c.w - a.w).slice(0, 4);
  },
};

/* ================= DEFTER (UI nesnesine eklenir) ================= */
const FB_COTABS = ['Genel Bakış', 'Sözleşmeler', 'Piyasa', 'Finans'];
const FB_ONETAB = ['Genel'];
const FB_TABS = ['Genel', 'Raf', 'Depo', 'Çalışanlar', 'Donanım', 'Tanıtım', 'Defter'];
const FB_PULL = { price: 'Fiyatlar', rat: 'Puan ve yönetici', aw: 'Tanınırlık', stock: 'Ürün çeşidi', clean: 'Temizlik', decor: 'Görünüm ve donanım', rival: 'Rakipler', sector: 'Pazar hakimiyeti', ad: 'Tanıtım', season: 'Mevsim, hava, panayır' };
const BizUI = {
  /* Donanımın küçük resmi (döşeme katalogundaki) */
  eqThumb(k) { return G.heThumb(k); },
  /* Toptan malın simgesi: görünüşü (çuval, fıçı...) ve rengi (js/icons.js) */
  goodIcon(g, cls = 'ic') { return Icons.good(g, cls); },
  /* Kişinin üstünde yükselen yazı: satış tutarı ya da yakınma */
  bizFloat(x, y, txt, cls = '') {
    if (G.state !== 'play' || this.mapShown()) return;
    const root = this._bf && this._bf.isConnected ? this._bf : (this._bf = $('#bizfloats') || $('#hud').appendChild(Object.assign(document.createElement('div'), { id: 'bizfloats' })));
    if (root.childElementCount > 10) root.firstChild.remove();
    const r = G.canvasRect(), k = r.width / G.vw, d3 = typeof D3 !== 'undefined' && D3.on3D && D3.on3D() && D3.w2s, q = d3 ? D3.w2s(x, y + 22, 24 + (G.floorZ ? G.floorZ(x, y + 22) : 0)) : [x - G.cam.ox, y - G.cam.oy];
    const e = document.createElement('div'); e.className = 'bf ' + cls; e.textContent = txt;
    e.style.left = Math.round(r.left + q[0] * k) + 'px'; e.style.top = Math.round(r.top + q[1] * k) + 'px';
    e.onanimationend = () => e.remove();
    root.appendChild(e);
  },

  /* ---------------- HUD kartı ---------------- */
  bizHud() {
    const el = this.cache.bizhud || (this.cache.bizhud = $('#hud-biz'));
    if (!el) return;
    // telefonda karta dokunmak defteri açar
    if (!el._tap) { el._tap = 1; el.addEventListener('click', () => { if (Input.device === 'touch' && G.state === 'play' && !this.isModal()) { const b = G.insideB; this.openFirm((b && G.bizOf(b)) || el._z || null); } }); }
    let h = ''; el._z = null;
    if (G.biz.length && !G.counter && G.state === 'play') {
      const P = G.player, z = G.insideB ? G.bizOf(G.insideB) : G.biz.find(q => { const b = !q.site && G.bizBuilding(q); return b && Math.abs(b.door.x - P.x) < 46 && Math.abs(b.door.y - P.y) < 46; });
      el._z = z || null;
      if (z && !z.site && !z.fin) {
        const open = G.bizOpenAt(z), sh = G.bizShort(z, 0.6)[0], ask = z.ev.find(e => e.ask), f = G.bizFillness(z);
        h = `<div class="hb-t"><span class="hb-n">${escapeHtml(G.bizName(z))}</span><span class="hb-r">${this.fbStars(z.rat)}</span></div>
          <div class="hb-g"><span>${Icons.glyph('coin', '#e2c070')}<b>${fmtMoney(z.cash)}</b></span><span>${Icons.glyph('feet', '#efe6d2')}<b>${z.cur.n}</b></span><span class="st-${G.bizStockCls(z)}">${Icons.glyph('crate', 'currentColor')}<b>%${Math.round(f * 100)}</b></span></div>
          <div class="hb-s ${open ? '' : 'off'}">${open ? Tr`Açık · bugün ${fmtMoney(z.cur.rev + z.cur.tip)}` : Tr`Kapalı · açılış ${pad2(z.hrs[0])}:00`}</div>`;
        if (ask) h += `<div class="hb-a">${Icons.glyph('question', '#f0cc60')}${BIZ_EVENTS[ask.k].n}</div>`;
        else if (sh) h += `<div class="hb-a low">${this.goodIcon(sh.g)}${Tr`${GOODS[sh.g].n} bitiyor`}</div>`;
        h += `<div class="hb-k">${Input.glyph('firm')} ${Tr('Defter')}</div>`;
      } else {
        const n = G.biz.reduce((a, q) => a + (q.ev ? q.ev.filter(e => e.ask).length : 0), 0);
        if (n) h = `<div class="hb-pill">${Icons.glyph('question', '#f0cc60')}${n > 1 ? Tr`${n} işletme kararı bekliyor` : Tr('Bir işletme kararı bekliyor')} ${Input.glyph('firm')}</div>`;
      }
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; el.classList.toggle('hidden', !h); }
  },
  fbStars(r) { return `<span class="fb-stars" title="${r.toFixed(1)}/5"><i style="width:${(clamp(r, 0, 5) / 5 * 100).toFixed(0)}%">★★★★★</i>★★★★★</span>`; },

  /* ---------------- tezgâh paneli ---------------- */
  counterDraw(C) {
    let el = $('#counter');
    if (!el) { el = document.createElement('div'); el.id = 'counter'; $('#hud').appendChild(el); el.addEventListener('click', (e) => { const n = e.target.closest('[data-k]'), q = e.target.closest('[data-q]'); if (n && G.counter) G.counterPick(+n.dataset.k); else if (e.target.closest('[data-t]')) G.counterTalk(); else if (q) G.counterEnd(); }); }
    const L = G.counterShelf(C.z), c = C.cur, tk = G.counterTalkN(c), key = [tk, c ? c.e.id + ':' + c.want.map(w => w.ok).join('') : '-', C.q.length, C.sel, C.n, Input.device, L.map(p => G.prodReady(C.z, p) ? (p.k === 'shelf' ? Math.floor(C.z.sh[p.id] || 0) : 1) : 0).join()].join('|');
    if (el._k !== key) {
      el._k = key; el.classList.remove('hidden');
      const pad = Input.device === 'pad';
      el.innerHTML = `<div class="ct-top"><div class="ct-c">${c ? `<b>${escapeHtml(c.e.name)}</b><span class="ct-w">${c.want.map(w => `<i class="${w.ok > 0 ? 'ok' : w.ok < 0 ? 'no' : ''}">${G.prodIcon(w.p)}<u>${G.prodName(w.p)}</u></i>`).join('')}</span>${tk ? `<button type="button" class="ct-t" data-t="1">${Input.device === 'touch' ? Icons.glyph('talk', '#efe6d2') : Input.glyph('interact')} ${tk}</button>` : ''}` : `<span class="dim">${Tr('Müşteri bekleniyor...')}</span>`}</div>
        <div class="ct-s"><span>${Icons.glyph('feet', '#efe6d2')}${C.n}</span><span>${Icons.glyph('coin', '#e2c070')}${fmtMoney(C.sum)}</span><span>${Tr('Bahşiş')} ${fmtMoney(C.tips)}</span>${C.q.length > 1 ? `<span class="ct-q">${Tr`Sırada ${C.q.length - 1}`}</span>` : ''}</div></div>
        <div class="ct-bar"><i></i></div>
        <div class="ct-l">${L.map((p, k) => `<button type="button" class="ct-p${G.prodReady(C.z, p) ? '' : ' out'}${pad && k === C.sel ? ' on' : ''}" data-k="${k}"><kbd>${k + 1}</kbd>${G.prodIcon(p)}<span>${G.prodName(p)}</span><small>${fmtMoney(G.prodPrice(C.z, p))}${p.k === 'shelf' ? ` · ${Math.floor(C.z.sh[p.id] || 0)}` : ''}</small></button>`).join('')}</div>
        <button type="button" class="ct-x" data-q="1">${Input.device === 'touch' ? '' : Input.glyph('back')} ${Tr('Tezgâhı Bırak')}</button>`;
      this._ctBar = $('.ct-bar i', el);
      if (el._n !== L.length + Input.device + innerWidth) { el._n = L.length + Input.device + innerWidth; document.body.style.setProperty('--cth', el.offsetHeight + 'px'); }   // altyazı panelin üstünde durur
    }
    if (this._ctBar) { const f = c ? clamp(c.pat / c.max, 0, 1) : 0, v = f.toFixed(2); if (el._f !== v) { el._f = v; this._ctBar.style.transform = `scaleX(${v})`; this._ctBar.className = f < 0.3 ? 'low' : f < 0.6 ? 'mid' : ''; } }
    if (C.shake) { C.shake = 0; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  },
  counterHide() { const el = $('#counter'); if (el) { el.classList.add('hidden'); el._k = null; } },

  /* ================= İŞLETME DEFTERİ ================= */
  /* sel: işletme (z) ya da boş (şirket); tab: sekme */
  openFirm(sel = null, tab = 0) {
    const el = el_('div', 'modal panel firmbook');
    const m = this.makeModal(el, { scroll: true, noFocus: true, onTab: (d) => { const n = tabs().length; m.tab = (m.tab + d + n) % n; m.fk = null; render(true); Audio_.ui('move'); } });
    m.sel = sel && G.biz.includes(sel) ? sel : null; m.tab = tab; m.gt = null;
    const tabs = () => m.sel ? (m.sel.fin || m.sel.site ? FB_ONETAB : FB_TABS) : G.unlocked('trade') ? FB_COTABS : FB_COTABS.slice(0, 1);   // ilk işletmeden önce yalnız nasıl başlanacağı
    const run = (n, d) => {
      const f = this.FB_DO[n.dataset.do];
      if (!f) return;
      if (n.classList.contains('dis')) { Audio_.ui('error'); if (n.dataset.why) this.feed(n.dataset.why, 'warn'); return; }
      m.fk = n.dataset.fk;
      if (d === undefined && !n.dataset.quiet) Audio_.ui('ok');
      const keep = f.call(this, m, n.dataset.a, d);
      if (m.alive && keep !== false) render();
    };
    const render = (top) => {
      if (m.sel && !G.biz.includes(m.sel)) { m.sel = null; m.tab = 0; }
      const z = m.sel, T_ = tabs(); if (m.tab >= T_.length) m.tab = 0;
      const oldS = $('.fb-main', el), sy = !top && oldS ? oldS.scrollTop : 0, oldN = $('.fb-nav', el), ny = oldN ? oldN.scrollTop : 0;
      const body = z ? this['fbShop' + m.tab](z, m) : this['fbCo' + m.tab](m);
      el.innerHTML = `${this.fbHead(m)}<div class="fb-cols"><div class="fb-nav">${this.fbNav(m)}</div><div class="fb-right">
        <div class="p-tabs">${Input.glyph('tabL')}${T_.map((t, i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${Tr(t)}${this.fbTabMark(z, i)}</span>`).join('')}${Input.glyph('tabR')}</div>
        <div class="fb-main scroll">${body}</div></div></div><div class="p-foot">${this.footer({ okLabel: Tr('Seç') }, null, m)}</div>`;
      $('.fb-main', el).scrollTop = sy; if (oldN) $('.fb-nav', el).scrollTop = ny;
      $$('.tab', el).forEach(n => (n.onclick = () => { m.tab = +n.dataset.tab; m.fk = null; render(true); }));
      this.tabsInView(el);
      $$('[data-do]', el).forEach(n => {
        n.onmouseenter = () => { if (m.focusEl !== n) m.setFocus(n, true); };
        if (n.dataset.lr !== undefined) {
          n._lr = (d) => run(n, d);
          n.onclick = (e) => { const q = e.target.closest('[data-d]'); run(n, q ? +q.dataset.d : 1); };
        } else n.onclick = () => run(n);
      });
      const c = $('#fb-emb', el); if (c) this.fbEmblem(c);
      const f = m.fk && $$('[data-fk]', el).find(n => n.dataset.fk === m.fk);
      m.focusEl = null;
      if (f && f.offsetParent !== null) { m.setFocus(f, true); $('.fb-main', el).scrollTop = sy; }
      else if (top || !m.once) m.setFocus($('.fb-main .nav', el) || $('.fb-nav .nav.on', el) || $('.nav', el), true);
      if (!m.once || top) $('.fb-main', el).scrollTop = 0;
      m.once = true;
    };
    m.render = render; m.go = (z, t) => { m.sel = z; m.tab = t || 0; m.fk = null; render(true); };
    this.push(m); render(true);
    return m;
  },
  /* ---- parçalar ---- */
  fbBtn(d, a, label, o = {}) { return `<button type="button" class="fb-btn nav ${o.cls || ''}${o.dis ? ' dis' : ''}" data-do="${d}" data-a="${a === undefined ? '' : a}" data-fk="${d}:${a === undefined ? '' : a}"${o.dis ? ` data-why="${escapeHtml(o.dis === true ? '' : o.dis)}"` : ''}>${o.ic ? `<span class="fb-ic">${o.ic}</span>` : ''}<span class="fb-l">${label}</span>${o.r !== undefined ? `<span class="fb-r">${o.r}</span>` : ''}</button>`; },
  fbStep(d, a, val, o = {}) { return `<span class="fb-step nav ${o.cls || ''}" data-lr data-do="${d}" data-a="${a}" data-fk="${d}:${a}"${o.t ? ` title="${o.t}"` : ''}><b data-d="-1">−</b><span>${val}</span><b data-d="1">+</b></span>`; },
  fbTog(d, a, on, label, o = {}) { return `<button type="button" class="fb-tog nav ${on ? 'on' : ''} ${o.cls || ''}" data-do="${d}" data-a="${a}" data-fk="${d}:${a}"><i></i><span>${label}</span></button>`; },
  fbTile(l, v, sub = '', cls = '') { return `<div class="fb-tile ${cls}"><span>${l}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`; },
  fbBar(v, cls = '') { return `<div class="fb-bar ${cls}"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%"></i></div>`; },
  fbMoney(v) { return `<span class="${v < -0.004 ? 'st-low' : v > 0.004 ? 'st-ok' : ''}">${v < 0 ? '−' : ''}${fmtMoney(Math.abs(v))}</span>`; },
  fbH(t, r = '') { return `<h3 class="fb-h"><span>${t}</span>${r ? `<span class="fb-hr">${r}</span>` : ''}</h3>`; },
  fbHead(m) {
    const F = G.firm, lv = G.firmLv(), L = FIRM_LV[lv], N = FIRM_LV[lv + 1], P = G.player;
    return `<div class="p-head fb-head"><canvas id="fb-emb" width="96" height="96"></canvas><div class="fb-id"><div class="p-title">${escapeHtml(G.firmName())}</div>
      <div class="fb-lv"><b>${L.n}</b>${N ? `${this.fbBar((F.xp - L.need) / (N.need - L.need))}<span>${Tr`sonraki: ${N.n}`}</span>` : ''}</div></div>
      <div class="p-purse"><div class="p-wallet acct"><span>${Tr('Bankada')}</span><b>${fmtMoney(G.bank)}</b></div><div class="p-wallet"><span>${Tr('Cüzdan')}</span><b>${fmtMoney(P.money)}</b></div></div></div>`;
  },
  /* Şirketin arması: renkli kalkan, adın baş harfleri */
  fbEmblem(c) {
    const x = c.getContext('2d'), w = c.width, col = FIRM_COLS[G.firm.col % FIRM_COLS.length], n = G.firmName().split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0].toLocaleUpperCase()).join('');
    x.clearRect(0, 0, w, w); x.save(); x.translate(w / 2, w / 2);
    x.beginPath(); x.moveTo(-36, -38); x.lineTo(36, -38); x.lineTo(36, 6); x.quadraticCurveTo(34, 30, 0, 44); x.quadraticCurveTo(-34, 30, -36, 6); x.closePath();
    x.fillStyle = col; x.fill(); x.lineWidth = 4; x.strokeStyle = '#d8b468'; x.stroke();
    x.lineWidth = 1; x.strokeStyle = 'rgba(255,240,200,.35)'; x.scale(0.86, 0.86); x.stroke();
    x.fillStyle = '#f4e6c4'; x.font = '700 38px "Playfair Display", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 0, 0); x.restore();
  },
  fbNav(m) {
    const row = (on, d, a, ic, n, sub, mark, cls = '') => `<button type="button" class="fb-row nav ${on ? 'on' : ''} ${cls}" data-do="${d}" data-a="${a}" data-fk="${d}:${a}" data-quiet="1"><span class="fb-ic">${ic}</span><span class="fb-l"><b>${n}</b><small>${sub}</small></span>${mark || ''}</button>`;
    const act = G.conActive().length, ask = G.biz.reduce((a, z) => a + (z.ev ? z.ev.filter(e => e.ask).length : 0), 0);
    let h = row(!m.sel, 'sel', '', Icons.glyph('scroll', '#efe6d2'), Tr('Şirket'), act ? Tr`${act} sözleşme` : Tr('Genel durum'), ask ? `<em>${ask}</em>` : '');
    if (G.biz.length) h += `<div class="fb-sep">${Tr('Dükkânların')}</div>`;
    G.biz.forEach((z, i) => {
      const t = G.bizTown(z.town), ic = Icons.glyph(BICON[z.type] || 'store', '#efe6d2'), n = escapeHtml(z.site ? BUILDINGS[z.type].n : G.bizName(z));
      if (z.site) { h += row(m.sel === z, 'sel', i, Icons.glyph('hammer', '#e2b64a'), n, `${t ? t.n + ' · ' : ''}${Tr`${Math.max(0, z.ready - G.day)} gün`}`); return; }
      if (z.fin) { h += row(m.sel === z, 'sel', i, ic, n, `${t ? t.n + ' · ' : ''}${fmtMoney(z.fin.prof || 0)}`, z.fin.run ? '<em>!</em>' : ''); return; }
      const e = z.ev.filter(q => q.ask).length, warn = !e && (z.broke || G.bizFillness(z) < 0.25);
      h += row(m.sel === z, 'sel', i, ic, n, `${t ? t.n + ' · ' : ''}<u class="${(z.last || 0) < 0 ? 'st-low' : 'st-ok'}">${z.last < 0 ? '−' : '+'}${fmtMoney(Math.abs(z.last || 0))}</u> · ★${z.rat.toFixed(1)}`, e ? `<em>${e}</em>` : warn ? '<em class="w">!</em>' : '');
    });
    const oil = G.tycoon && G.tycoon.oil.f.some(f => f.own === 'p');
    if (oil) h += row(false, 'oil', '', Icons.glyph('derrick', '#f0cc60'), Tr('Petrol İşlerin'), fmtMoney(G.tycoon.oil.rev || 0) + Tr`/gün`);
    h += `<div class="fb-sep"></div>` + row(false, 'find', '', Icons.glyph('pin', '#efe6d2'), Tr('Satılık Dükkân Bul'), Tr('En yakınını haritada gösterir'));
    return h;
  },
  fbTabMark(z, i) {
    let on = false;
    if (!z) on = i === 0 ? G.biz.some(q => q.ev && q.ev.some(e => e.ask)) : i === 1 ? G.firm.con.some(c => c.on && c.until - G.day <= 1) : i === 3 ? !!G.firm.due || (G.firm.loan && G.firm.loan.miss > 0) : false;
    else if (!z.site && !z.fin) on = i === 0 ? z.ev.some(e => e.ask) : i === 2 ? G.bizShort(z, 0.6).length > 0 : i === 3 ? z.staff.some(s => s.mood < 35) : i === 4 ? Object.keys(z.wear).some(k => z.wear[k] < 20 && G.bizEqCount(z)[k]) : false;
    return on ? '<i class="tab-new"></i>' : '';
  },
  /* Günlük kâr çubukları: sıfır çizgisi üstünde altın, altında kızıl; üstüne gelince gün ve tutar */
  fbChart(L, get, tip) {
    if (!L.length) return `<p class="jr-note">${Tr('İlk günün sonunda burada kâr çizelgen başlar.')}</p>`;
    const V = L.map(get), hi = Math.max(0.5, ...V), lo = Math.min(0, ...V), R = hi - lo, z0 = hi / R * 100;
    return `<div class="fb-chart" style="--z:${z0.toFixed(1)}%"><span class="fb-ax hi">${fmtMoney(hi)}</span>${lo < 0 ? `<span class="fb-ax lo">−${fmtMoney(-lo)}</span>` : ''}<div class="fb-cols2">${L.map((d, i) => { const v = V[i], h = Math.abs(v) / R * 100; return `<span class="fb-col" title="${tip(d, v)}"><i class="${v < 0 ? 'neg' : ''}" style="${v < 0 ? `top:${z0}%` : `bottom:${100 - z0}%`};height:${Math.max(0.8, h).toFixed(1)}%"></i></span>`; }).join('')}</div></div>`;
  },
  fbDate(d) { return Tr`${SEASONS[Math.floor((d % G.dpy) / (G.dpy / 4)) % 4] || ''} ${START_YEAR + Math.floor(d / G.dpy)}, gün ${d % G.dpy + 1}`; },
  /* Bekleyen karar kartı */
  fbEvent(z, e, i) {
    const E = BIZ_EVENTS[e.k], zi = G.biz.indexOf(z);
    return `<div class="fb-ev"><div class="fb-ev-t"><b>${E.n}</b><span>${escapeHtml(G.bizName(z))} · ${Tr`${Math.max(0, e.until - G.day)} gün içinde karar ver`}</span></div><p>${escapeHtml(G.bizEventText(z, e))}</p><div class="fb-acts">${E.opts.map((o, k) => { const c = G.bizEventCost(z, e, k); return this.fbBtn('ev', zi + ',' + i + ',' + k, o, { r: c ? fmtMoney(c) : undefined, dis: c && G.player.money < c ? Tr('Yeterli paran yok.') : 0 }); }).join('')}</div></div>`;
  },

  /* ---------------- şirket sayfaları ---------------- */
  fbCo0(m) {
    const F = G.firm, L = G.biz.filter(z => !z.site), shops = L.filter(z => !z.fin);
    let h = '';
    if (!G.biz.length) {
      h += `<div class="fb-start"><h3>${Tr('Kendi işinin patronu ol')}</h3><p>${Tr`Bir dükkânın tezgâhında sahibine satın almak istediğini söyle ya da ilçe binasından satılık işletmelere ve arsalara bak. Küçük bir berber ya da fırın ${fmtMoney(BIZ.laundry.p)} civarındadır.`}</p><p>${Tr('Aldığın dükkân sen yokken de çalışır: müşterisi, rafı, deposu, çalışanları ve defteri vardır. Hepsini buradan yönetirsin.')}</p><div class="fb-acts">${this.fbBtn('find', '', Tr('En Yakın Satılık Dükkânı Haritada Göster'))}</div></div>`;
    }
    const day = L.reduce((a, z) => a + (z.last || 0), 0), hw = G.haulWages(), cash = L.reduce((a, z) => a + z.cash, 0), H7 = F.hist.slice(-7);
    h += `<div class="fb-tiles">${this.fbTile(Tr('Dünkü kâr'), this.fbMoney(day - hw), hw ? Tr`nakliyeci ücreti düşülmüş` : '')}${this.fbTile(Tr('7 günlük ortalama'), this.fbMoney(H7.length ? H7.reduce((a, d) => a + d.n, 0) / H7.length : 0))}${this.fbTile(Tr('Kasalarda bekleyen'), fmtMoney(cash), Tr`${L.filter(z => z.bank).length} dükkân bankaya bağlı`)}${this.fbTile(Tr('Şirketin değeri'), fmtMoney(G.firmValue()))}</div>`;
    const ev = []; for (const z of shops) z.ev.forEach((e, i) => { if (e.ask) ev.push(this.fbEvent(z, e, i)); });
    if (ev.length) h += this.fbH(Tr('Kararını Bekleyenler')) + ev.join('');
    if (F.hist.length) h += this.fbH(Tr('Günlük Kâr'), `<small>${Tr`son ${Math.min(30, F.hist.length)} gün`}</small>`) + this.fbChart(F.hist.slice(-30), d => d.n, (d, v) => `${this.fbDate(d.d)}: ${v < 0 ? '−' : ''}${fmtMoney(Math.abs(v))}`);
    if (shops.length) {
      h += this.fbH(Tr('Dükkânlar')) + `<table class="fb-tab"><tr><th>${Tr('Dükkân')}</th><th>${Tr('Kasaba')}</th><th>${Tr('Puan')}</th><th>${Tr('Müşteri')}</th><th>${Tr('Ciro')}</th><th>${Tr('Kâr')}</th><th>${Tr('Mal')}</th><th>${Tr('@işletme|Kasa')}</th></tr>`;
      for (const z of shops) { const D = z.led[z.led.length - 1] || z.cur, t = G.bizTown(z.town); h += `<tr class="lnk" data-do="sel" data-a="${G.biz.indexOf(z)}" data-fk="t:${G.biz.indexOf(z)}"><td>${escapeHtml(G.bizName(z))}</td><td>${t ? t.n : ''}</td><td>${z.rat.toFixed(1)}</td><td>${D.n}</td><td>${fmtMoney(D.rev + D.bulk + D.tip)}</td><td>${this.fbMoney(z.last || 0)}</td><td class="st-${G.bizStockCls(z)}">${G.bizStockWord(z)}</td><td>${z.bank ? Tr('bankaya') : fmtMoney(z.cash)}</td></tr>`; }
      h += '</table>';
    }
    const lv = G.firmLv(), N = FIRM_LV[lv + 1], A = FIRM_LV[lv], perk = (X) => `<li>${Tr`Her dükkâna ${X.slots} ek çalışan`}</li><li>${Tr`${HAUL_MAX + X.haul} nakliyeci`}</li><li>${Tr`Aynı anda ${X.con} sözleşme`}</li><li>${Tr`Toptan malda %${Math.round(X.disc * 100)} indirim`}</li><li>${Tr`Şirket değerinin %${Math.round(X.loan * 100)} kadarı kredi`}</li>`;
    h += this.fbH(Tr('Şirket Basamağı')) + `<div class="fb-lvs"><div class="on"><b>${A.n}</b><ul>${perk(A)}</ul></div>${N ? `<div><b>${N.n}</b><ul>${perk(N)}</ul><small>${Tr`${Math.ceil(N.need - F.xp)} puan kaldı: ciro, sözleşme, teslimat ve yüksek puan kazandırır.`}</small></div>` : ''}</div>`;
    h += this.fbH(Tr('Kimlik')) + `<div class="fb-acts">${this.fbBtn('name', '', Tr('Şirketin Adını Değiştir'), { ic: Icons.glyph('quill', '#efe6d2') })}${FIRM_COLS.map((c, i) => `<button type="button" class="fb-sw nav ${F.col === i ? 'on' : ''}" style="--c:${c}" data-do="col" data-a="${i}" data-fk="col:${i}"></button>`).join('')}</div>`;
    const free = G.lotsOwned.filter(id => !G.biz.some(z => z.lot === id)).length;
    if (free) h += `<p class="jr-note">${Tr`Boş arsaların: ${free}. Tabelasından ya da ilçe binasından inşaata başlayabilirsin.`}</p>`;
    return h;
  },
  fbCo1() {
    const C = G.firm.con, on = C.filter(c => c.on), off = C.filter(c => !c.on), max = FIRM_LV[G.firmLv()].con;
    const row = (c) => {
      const t = G.bizTown(c.town), K = GOODS[c.g], src = G.goodsSource(c.g, G.player.x, G.player.y), own = G.bizMakers(c.g).reduce((a, z) => a + G.bizSpare(z, c.g), 0), i = C.indexOf(c), left = c.until - G.day;
      const mk = K.p * c.n, info = `<small>${src ? Tr`En yakın satıcı: ${src.name}` : ''}${own ? ` · ${Tr`kendi deponda ${own}`}` : ''} · ${Tr`malın piyasa değeri ${fmtMoney(G.goodTown(c.g, c.town) * c.n)}`}</small>`;
      return `<div class="fb-con ${c.on ? 'on' : ''}"><span class="fb-big">${this.goodIcon(c.g)}</span><div class="fb-cb"><b>${c.who}</b><div>${Tr`${c.n} ${K.n} → ${t ? t.n : ''}`}</div>${c.on ? this.fbBar(c.done / c.n) + `<small class="${left <= 1 ? 'st-low' : ''}">${c.done}/${c.n} ${Tr('teslim')} · ${left <= 0 ? Tr('bugün son gün') : Tr`${left} gün kaldı`}</small>` : `<small>${Tr`${c.days} gün süre · teklif ${Math.max(0, c.exp - G.day)} gün geçerli`}</small>`}${info}</div><div class="fb-pay"><b>${fmtMoney(c.pay)}</b></div>
        <div class="fb-acts">${c.on ? this.fbBtn('conmap', i, Tr('Haritada İşaretle')) + (src ? this.fbBtn('srcmap', c.g, Tr('Satıcıyı İşaretle')) : '') + (G.haulers.length ? this.fbTog('conhaul', i, c.hl, Tr('Nakliyeciye ver')) : '') + this.fbBtn('condrop', i, Tr('Cay'), { cls: 'bad', r: fmtMoney(c.pay * 0.1) }) : this.fbBtn('contake', i, Tr('Sözleşmeyi İmzala'), { cls: 'gold', dis: on.length >= max ? Tr`Aynı anda en fazla ${max} sözleşme yürütebilirsin. Şirketin büyüdükçe artar.` : 0 })}</div></div>`;
    };
    let h = `<p class="fb-lead">${Tr('Ordu, demiryolu, oteller ve kilise toptan malı piyasanın üstünde bir fiyata alır. Malı kendi deponda üret, toptancıdan al ya da nakliyecine toplat; binanın kapısında teslim et. Süresinde yetişmezsen cayma bedeli kesilir.')}</p>`;
    h += this.fbH(Tr('Yürüyenler'), `<small>${on.length}/${max}</small>`) + (on.map(row).join('') || `<p class="jr-note">${Tr('İmzalı sözleşmen yok.')}</p>`);
    h += this.fbH(Tr('Teklifler')) + (off.map(row).join('') || `<p class="jr-note">${G.biz.some(z => !z.site) ? Tr('Bugün yeni teklif yok. Her gün yenileri gelir.') : Tr('Teklifler ilk dükkânını açınca gelmeye başlar.')}</p>`);
    return h;
  },
  fbCo2(m) {
    const T_ = G.world.towns.filter(t => G.visited.has(t.id) || G.biz.some(z => z.town === t.id)); if (!T_.length) T_.push(G.nearestTown(G.player.x, G.player.y));
    if (!m.gt || !T_.includes(m.gt)) m.gt = T_.includes(G.nearestTown(G.player.x, G.player.y)) ? G.nearestTown(G.player.x, G.player.y) : T_[0];
    const t = m.gt, N = G.firm.news, fair = G.firm.fair && G.bizTown(G.firm.fair.t);
    let h = `<div class="fb-filter">${Tr('Kasaba')} ${this.fbStep('town', '', t.n)}</div>`;
    if (N.length || fair) h += `<div class="fb-news">${N.map(n => `<p>${this.goodIcon(n.g)}<span>${MARKET_NEWS[n.i].t} <small>${Tr`${Math.max(0, n.until - G.day)} gün daha`}</small></span></p>`).join('')}${fair ? `<p>${Icons.glyph('star', '#f0cc60')}<span>${Tr`${fair.n} kasabasında panayır var: dükkânlar dolup taşıyor.`}</span></p>` : ''}</div>`;
    h += `<table class="fb-tab fb-mk"><tr><th colspan="2">${Tr('Mal')}</th><th>${Tr('Fiyat')}</th><th>${Tr('Gidiş')}</th><th>${Tr('Satan')}</th><th>${Tr('İsteyen dükkânların')}</th></tr>`;
    for (const g in GOODS) {
      const K = GOODS[g]; if (!K.src.length) continue;
      const p = G.goodTown(g, t), d = p / K.p - 1, mk = G.goodMk(g) - 1, sell = K.src.filter(s => t.buildings.some(b => b.type === s[0] && !b.shut)).map(s => BUILDINGS[s[0]].n), use = G.biz.filter(z => !z.site && !z.fin && G.bizTakes(z, g) && z.type !== 'warehouse').length, own = G.bizMakers(g).length;
      h += `<tr><td class="gi">${this.goodIcon(g)}</td><td>${K.n}${own ? ` <span class="fb-tag">${Tr('sen üretiyorsun')}</span>` : ''}</td><td class="num">${fmtMoney(p)}</td><td class="num ${mk > 0.08 ? 'st-low' : mk < -0.08 ? 'st-ok' : ''}">${mk > 0.02 ? '▲' : mk < -0.02 ? '▼' : '•'} %${Math.abs(Math.round(mk * 100))}</td><td class="dim">${sell.length ? sell.join(', ') : Tr('bu kasabada yok')}</td><td class="num">${use || ''}</td></tr>`;
    }
    return h + `</table><p class="jr-note">${Tr('Fiyatlar kasabadan kasabaya ve günden güne değişir; üreticisinin olduğu kasabada mal ucuzdur. Ucuza alıp pahalı olduğu yerdeki toptancıya, limana ya da o malı kullanan dükkâna satabilirsin.')}</p>`;
  },
  fbCo3(m) {
    const F = G.firm, max = G.loanMax(), poor = Tr('Yeterli paran yok.');
    m.loan = clamp(m.loan === undefined ? Math.round(max / 20) * 10 : m.loan, 0, max);
    let h = this.fbH(Tr('Şirket Kredisi'));
    if (F.loan) h += `<div class="fb-two">${this.fbTile(Tr('Kalan borç'), fmtMoney(F.loan.left))}${this.fbTile(Tr('Günlük taksit'), fmtMoney(F.loan.pay), F.loan.miss ? `<span class="st-low">${Tr`${F.loan.miss} taksit ödenmedi`}</span>` : Tr('hesabından ödenir'))}</div>${this.fbBar(1 - F.loan.left / (F.loan.v * 1.2))}<div class="fb-acts">${this.fbBtn('loanclose', '', Tr('Borcun Tamamını Kapat'), { r: fmtMoney(F.loan.left * 0.98), dis: G.bank < F.loan.left * 0.98 && G.player.money < F.loan.left * 0.98 ? poor : 0 })}</div>`;
    else h += `<p>${Tr`Banka, şirketinin değerine göre en çok <b>${fmtMoney(max)}</b> verir. ${FIRM_FIN.days} günde günlük taksitlerle ödersin; art arda beş taksit ödenmezse banka bir dükkânına el koyar.`}</p><div class="fb-acts">${this.fbStep('loanv', '', fmtMoney(m.loan))}${this.fbBtn('loan', '', Tr('Krediyi Çek'), { dis: m.loan < 10 ? Tr('Kredi için önce bir dükkânın olmalı.') : 0, r: m.loan >= 10 ? Tr`günde ${fmtMoney(G.loanTotal(m.loan) / FIRM_FIN.days)}` : '' })}</div>`;
    h += this.fbH(Tr('Vergi')) + `<div class="fb-two">${this.fbTile(Tr('Bu yıl biriken'), fmtMoney(F.tax), Tr`${G.dpy - G.day % G.dpy} gün sonra kesilir`)}${this.fbTile(Tr('Ödenecek'), F.due ? `<span class="st-low">${fmtMoney(F.due)}</span>` : fmtMoney(0), F.due ? Tr`${Math.max(0, F.dueT - G.day)} gün içinde öde, yoksa ceza biner` : '')}</div>${F.due ? `<div class="fb-acts">${this.fbBtn('tax', '', Tr('Vergiyi Öde'), { cls: 'gold', r: fmtMoney(F.due), dis: G.bank < F.due && G.player.money < F.due ? poor : 0 })}</div>` : ''}`;
    const S = G.biz.filter(z => !z.site && !z.fin);
    if (S.length) h += this.fbH(Tr('Sigorta')) + `<p class="dim">${Tr`Soygunda ve arızada zararın %${Math.round(FIRM_FIN.insPay * 100)} kadarını sigorta karşılar.`}</p><div class="fb-list">${S.map(z => this.fbTog('ins', G.biz.indexOf(z), z.ins, `${escapeHtml(G.bizName(z))} <small>${Tr`günde ${fmtMoney(G.bizValue(z) * FIRM_FIN.ins)}`}</small>`)).join('')}</div>`;
    h += this.fbH(Tr('Nakliyeciler'), `<small>${G.haulers.length}/${G.haulMax()}</small>`);
    h += G.haulers.length ? `<table class="fb-tab">${G.haulers.map((x, i) => `<tr><td><b>${escapeHtml(x.name)}</b> <span class="dim">(${HAUL_TRAITS[x.trait].n})</span></td><td class="${x.state === 'raid' ? 'st-low' : ''}">${escapeHtml(G.haulStatus(x))}</td><td class="num">${fmtMoney(HAUL_TRAITS[x.trait].wage)}${Tr`/gün`}</td><td>${this.fbBtn('haulmap', i, Tr('Yerini Göster'))}</td></tr>`).join('')}</table>` : `<p class="jr-note">${Tr`Nakliyecin yok. Ahırdan ya da posta ofisinden ${fmtMoney(HAUL_HIRE)} peşinle tutulur; malı toptancıdan ucuza getirir, sözleşmeleri taşır.`}</p>`;
    const oil = G.tycoon && G.tycoon.oil.f.some(f => f.own === 'p');
    if (S.length || oil || G.biz.some(z => z.fin)) h += this.secJournal();
    return h;
  },

  /* ---------------- dükkân sayfaları ---------------- */
  fbSite(z) { return `<div class="fb-start"><h3>${Tr('İnşaat sürüyor')}</h3><p>${Tr`${BUILDINGS[z.type].n} ${Math.max(0, z.ready - G.day)} gün sonra kapılarını açacak. Yöneticin ${z.mgr.name} ilk malları da getirecek.`}</p>${this.fbBar(1 - (z.ready - G.day) / BUILD_DAYS)}</div>`; },
  fbOpts(d, L, on) { return `<div class="fb-src">${L.map(([k, n, s, r]) => `<button type="button" class="fb-opt nav ${on === k ? 'on' : ''}" data-do="${d}" data-a="${k}" data-fk="${d}:${k}"><b>${n}${r ? ` <i>${r}</i>` : ''}</b><small>${s}</small></button>`).join('')}</div>`; },
  fbBank(z) {
    const F = z.fin, v = G.bankVault(F), fr = G.bankFree(z), M = G.player.money, no = Tr('Yeterli paran yok.'), t = G.bizTown(z.town);
    let h = `<div class="fb-shop"><div><b class="fb-name">${escapeHtml(G.bizName(z))}</b></div><div class="fb-chips"><span>${t.n}</span><span class="${F.tr > 0.35 ? 'ok' : 'off'}">${Tr('Güven')}: ${G.bankTrustWord(F.tr)}</span></div></div>`;
    if (F.run) h += `<div class="fb-ev"><div class="fb-ev-t"><b>${Tr('Bankaya hücum var')}</b><span>${Tr`${Math.max(0, F.run.until - G.day)} gün içinde karar ver`}</span></div><p>${Tr`Ödemeler durdu: kuyruktakiler ${fmtMoney(F.run.need)} bekliyor. ${Math.max(0, F.run.until - G.day)} gün içinde sermaye eklemezsen banka batar.`}</p><div class="fb-acts">${this.fbBtn('bkadd', F.run.need, Tr('Sermaye Ekle'), { cls: 'red', r: fmtMoney(F.run.need), dis: M < F.run.need ? no : 0 })}</div></div>`;
    h += `<div class="fb-tiles">${this.fbTile(Tr('Mevduat'), fmtMoney(F.d), Tr('halkın yatırdığı para'))}${this.fbTile(Tr('Krediler'), fmtMoney(F.l), Tr('dışarıda faiz getiren para'))}${this.fbTile(Tr('Kasa'), v < F.d * 0.2 ? `<span class="st-low">${fmtMoney(Math.max(0, v))}</span>` : fmtMoney(v), Tr`mevduatın ${G.pct(F.d ? Math.max(0, v) / F.d : 1)} kadarı`)}${this.fbTile(Tr('Dünkü kâr'), this.fbMoney(F.prof), z.bank ? Tr('hesabına yatar') : Tr`kasada ${fmtMoney(z.cash)}`)}</div>`;
    if (F.h && F.h.length) h += this.fbH(Tr('Günlük Kâr'), `<small>${Tr`son ${F.h.length} gün`}</small>`) + this.fbChart(F.h, d => d.net, (d, q) => `${this.fbDate(d.d)}: ${q < 0 ? '−' : ''}${fmtMoney(Math.abs(q))}`);
    h += this.fbH(Tr('Mevduat Faizi')) + this.fbOpts('bkrate', BANK.rates.map((R, i) => [i, R.n, R.d, Tr`yıllık ${G.pct(R.r, 1)}`]), F.rd);
    h += this.fbH(Tr('Kredi Politikası')) + this.fbOpts('bklend', BANK.lends.map((L, i) => [i, L.n, L.d, Tr`faiz ${G.pct(L.r, 1)}`]), F.rl);
    h += this.fbH(Tr('Güvenlik ve Sermaye'), `<small>${Tr`Sermaye: ${fmtMoney(F.e)}`}</small>`) + `<p class="dim">${Tr('Sermaye, bankanın kendi parasıdır: zararları karşılar, kasayı doldurur ve güven verir. Panik anında kuyruktakilere önce sermaye ödenir.')}</p><div class="fb-acts">${this.fbTog('bkguard', '', F.g, Tr`Silahlı bekçi: günde ${fmtMoney(BANK.guard)}`)}${[100, 500].map(q => this.fbBtn('bkadd', q, Tr('Sermaye Ekle'), { r: fmtMoney(q), dis: M < q ? no : 0 })).join('')}${this.fbBtn('bktake', 100, Tr('Sermaye Çek'), { r: fmtMoney(Math.min(100, fr)), dis: fr < 0.01 ? Tr('Kasada çekilebilecek sermaye yok.') : 0 })}</div>`;
    return h + this.fbH(Tr('Kasa')) + `<div class="fb-acts">${this.fbBtn('cash', '', Tr('Kasayı Al'), { cls: 'gold', r: fmtMoney(z.cash), dis: z.cash < 0.01 ? Tr('Kasa boş.') : G.insideB === G.bizBuilding(z) || dist2(G.player.x, G.player.y, G.bizBuilding(z).door.x, G.bizBuilding(z).door.y) < 3600 ? 0 : Tr('Kasayı almak için dükkâna uğra ya da kasayı bankaya bağla.') })}${this.fbTog('bank', '', z.bank, Tr('Kâr banka hesabıma yatsın'))}${this.fbBtn('map', '', Tr('Haritada İşaretle'))}</div>` + this.fbH(Tr('Dükkân')) + `<div class="fb-acts">${this.fbBtn('rename', '', Tr('Adını ve Tabelasını Değiştir'), { ic: Icons.glyph('quill', '#efe6d2') })}${this.fbBtn('sell', '', Tr('Dükkânı Sat'), { cls: 'bad', r: fmtMoney(G.bizSellPrice(z)) })}</div>`;
  },
  fbShop0(z) {
    if (z.site) return this.fbSite(z);
    if (z.fin) return this.fbBank(z);
    const D = z.cur, Y = z.led[z.led.length - 1], P = G.bizPull(z), open = G.bizOpenAt(z), T = MGR_TRAITS[z.mgr.trait], zi = G.biz.indexOf(z), b = G.bizBuilding(z), here = G.insideB === b, near = here || (b && dist2(G.player.x, G.player.y, b.door.x, b.door.y) < 60 * 60);
    let h = `<div class="fb-shop"><div><b class="fb-name">${escapeHtml(G.bizName(z))}</b> ${this.fbStars(z.rat)} <span class="dim">${z.rat.toFixed(1)}</span></div><div class="fb-chips"><span class="${open ? 'ok' : 'off'}">${open ? Tr('Açık') : Tr('Kapalı')}</span><span>${G.bizTown(z.town).n}</span>${z.tier ? `<span>${BUILD_TIERS[z.tier].n}</span>` : ''}<span>${Tr`${BIZ_TIERS[BIZ[z.type].tier]} işletme`}</span></div></div>`;
    z.ev.forEach((e, i) => { if (e.ask) h += this.fbEvent(z, e, i); });
    h += `<div class="fb-tiles">${this.fbTile(Tr('Bugün satış'), fmtMoney(D.rev + D.tip), Tr`${D.n} müşteri`)}${this.fbTile(Tr('Dünkü kâr'), this.fbMoney(z.last || 0), Y ? Tr`ciro ${fmtMoney(Y.rev + Y.bulk + Y.tip)}` : Tr('henüz gün dolmadı'))}${this.fbTile(Tr('Kaçan müşteri'), `<span class="${D.ls + D.lp + D.lw > D.n * 0.25 ? 'st-low' : ''}">${D.ls + D.lp + D.lw}</span>`, Tr`yok ${D.ls} · pahalı ${D.lp} · bekledi ${D.lw}`)}${this.fbTile(Tr('@işletme|Kasa'), fmtMoney(z.cash), z.bank ? Tr('gün sonunda bankaya') : '')}</div>`;
    h += `<div class="fb-acts">${this.fbBtn('cash', '', Tr('Kasayı Al'), { cls: 'gold', ic: Icons.glyph('coin', '#2a1a08'), r: fmtMoney(z.cash), dis: z.cash < 0.01 ? Tr('Kasa boş.') : near ? 0 : Tr('Kasayı almak için dükkâna uğra ya da kasayı bankaya bağla.') })}${here ? this.fbBtn('desk', '', Tr('Tezgâha Geç'), { ic: Icons.glyph('talk', '#efe6d2'), dis: G.counterWhy(z, b) }) + this.fbBtn('sweep', '', Tr('Dükkânı Süpür')) : ''}${this.fbTog('bank', '', z.bank, Tr`Kasayı her akşam bankaya yolla (%${Math.round(FIRM_FIN.wire * 100)} kesinti)`)}${!here ? this.fbBtn('map', '', Tr('Haritada İşaretle')) : ''}</div>`;
    const A = G.bizAdvice(z);
    if (A.length) h += this.fbH(Tr`Yönetici ${escapeHtml(z.mgr.name)} diyor ki`) + `<div class="fb-adv">${A.map((a, i) => this.fbBtn('tab', a.go + ',' + i, a.t, { cls: 'adv' })).join('')}</div>`;
    const tot = P.v;
    h += this.fbH(Tr('Müşteri Neden Geliyor?'), `<small>${Tr`toplam çekicilik ×${tot.toFixed(2)}`}</small>`) + `<div class="fb-pull">${P.parts.map(([k, v]) => { const d = v - 1, w = Math.min(50, Math.abs(d) * 80); return `<div><span>${Tr(FB_PULL[k])}</span><i class="${d < 0 ? 'neg' : ''}"><u style="${d < 0 ? `right:50%` : `left:50%`};width:${w.toFixed(0)}%"></u></i><b class="${d < -0.03 ? 'st-low' : d > 0.03 ? 'st-ok' : ''}">${d >= 0 ? '+' : '−'}%${Math.abs(Math.round(d * 100))}</b></div>`; }).join('')}</div>`;
    h += this.fbH(Tr('Saatler ve Temizlik')) + `<div class="fb-acts">${this.fbStep('h0', '', Tr`Açılış ${pad2(z.hrs[0])}:00`)}${this.fbStep('h1', '', Tr`Kapanış ${pad2(z.hrs[1] % 24)}:00`)}${this.fbTog('closed', '', !z.closed, z.closed ? Tr('Dükkân tatilde') : Tr('Dükkân çalışıyor'))}${this.fbBtn('openn', '', open ? Tr('Şimdi Kapat') : Tr('Şimdi Aç'), { ic: Icons.glyph('door', '#efe6d2'), dis: open || here ? 0 : Tr('Mesai dışında açmak için dükkânda olmalısın.') })}</div>${this.fbHours(z)}<div class="fb-kv"><span>${Tr('Temizlik')}</span>${this.fbBar(z.cln / 100, z.cln < 40 ? 'low' : '')}<b>%${Math.round(z.cln)}</b><span>${Tr('Tanınırlık')}</span>${this.fbBar(z.aw)}<b>%${Math.round(z.aw * 100)}</b><span>${Tr('Kalite')}</span>${this.fbBar(G.bizQual(z) / 100)}<b>${G.bizQual(z)}</b></div>`;
    h += this.fbH(Tr('Yönetici')) + `<div class="fb-man"><div><b>${escapeHtml(z.mgr.name)}</b> <span class="fb-tag">${T.n}</span><p>${T.d} ${Tr`Günlüğü ${fmtMoney(MGR_WAGE[BIZ[z.type].tier])}.`}${z.skimmed ? ` <span class="st-low">${Tr`Kasadan ${fmtMoney(z.skimmed)} eksildi.`}</span>` : ''}</p></div><div class="fb-acts">${this.fbBtn('mgr', '', Tr('Yöneticiyi Değiştir'), { r: fmtMoney(5) })}</div></div>`;
    h += this.fbH(Tr('Emanet Raf')) + `<p class="dim">${Tr('Çantandan rafa koyduğun değerli eşya, takı ve giysileri müşteriler tam fiyatına alır; dükkân onda birini keser.')}</p><div class="fb-cons">${Object.keys(z.con).map(id => `<span class="fb-chip2">${Icons.item(id)}${ITEMS[id].n} ×${z.con[id]}${here ? this.fbBtn('conback', id, Tr('Geri Al')) : ''}</span>`).join('') || `<span class="dim">${Tr('Raf boş.')}</span>`}</div>${here ? `<div class="fb-acts">${this.fbConsItems().map(id => this.fbBtn('conadd', id, ITEMS[id].n, { ic: Icons.item(id), r: `×${G.player.count(id)} · ${fmtMoney(ITEMS[id].p * 0.9)}` })).join('') || `<span class="dim">${Tr('Çantanda rafa konacak bir şey yok.')}</span>`}</div>` : ''}`;
    h += this.fbH(Tr('Dükkân')) + `<div class="fb-acts">${this.fbBtn('rename', '', Tr('Adını ve Tabelasını Değiştir'), { ic: Icons.glyph('quill', '#efe6d2') })}${this.fbBtn('sell', '', Tr('Dükkânı Sat'), { cls: 'bad', r: fmtMoney(G.bizSellPrice(z)) })}</div>`;
    return h;
  },
  fbConsItems() { const P = G.player; return Object.keys(P.inv).filter(id => P.count(id) > 0 && ITEMS[id].p >= 0.5 && ['valuable', 'collect', 'clothing', 'animal'].includes(ITEMS[id].c) && !ITEMS[id].heir && P.coat !== id && !(ITEMS[id].hat && P.look.hat === ITEMS[id].hat)).slice(0, 12); },
  /* Günün saatlerine göre müşteri: açık saatler parlak, kapalılar sönük; şimdiki saat işaretli */
  fbHours(z) {
    const cv = BIZ_CURVE[BIZ_T[z.type].cv], mx = Math.max(...cv), now = Math.floor(G.hour);
    return `<div class="fb-hours">${cv.map((v, i) => `<span class="${G.bizOpenAt(z, i + 0.01) ? 'on' : ''}${i === now ? ' now' : ''}" title="${pad2(i)}:00 · ${Tr`yaklaşık ${Math.round(v * BIZ_T[z.type].cust * G.bizTownPull(z) * G.bizPull(z).v)} müşteri`}"><i style="height:${Math.max(3, v / mx * 100).toFixed(0)}%"></i>${i % 6 === 0 ? `<b>${pad2(i)}</b>` : ''}</span>`).join('')}</div>`;
  },
  fbShop1(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    const L = G.bizProds(z), D = z.led[z.led.length - 1] || z.cur, tol = G.bizTol(z), sell = L.filter(p => p.w > 0), bulk = L.filter(p => p.k === 'bulk'), cut = G.bizCut(z);
    const word = (m) => m * cut > tol + 0.12 ? ['low', Tr('çok pahalı')] : m * cut > tol ? ['mid', Tr('pahalı')] : m * cut < 0.85 ? ['ok', Tr('ucuz')] : ['', Tr('uygun')];
    let h = `<div class="fb-filter">${Tr('Bütün fiyatlar')} ${this.fbStep('pall', '', '±%5')} ${Tr('Raf doluluğu')} ${this.fbStep('fill', '', '%' + Math.round(z.fill * 100))}<span class="dim">${Tr`Müşterin en çok %${Math.round(tol * 100)} fiyata razı`}${cut < 1 ? ` · ${Tr`indirim −%${Math.round((1 - cut) * 100)}`}` : ''}</span></div>`;
    h += `<table class="fb-tab fb-shelf"><tr><th colspan="2">${Tr('Ürün')}</th><th>${Tr('Fiyat')}</th><th>${Tr('Kazancı')}</th><th>${Tr('Rafta')}</th><th>${Tr('Dün')}</th><th>${Tr('Satışta')}</th></tr>`;
    for (const p of sell) {
      const m = G.prodMul(z, p), w = word(m), pr = G.prodPrice(z, p), c = G.prodCost(z, p), par = p.k === 'shelf' ? G.parOf(z, p) : 0, n = Math.floor(z.sh[p.id] || 0), off = !!z.off[p.id], rec = Object.keys(p.r);
      h += `<tr class="${off ? 'off' : ''}"><td class="gi">${G.prodIcon(p)}</td><td><b>${G.prodName(p)}</b><small>${rec.length ? rec.map(g => GOODS[g].n).join(', ') : Tr('malzeme gerekmez')}</small></td><td>${this.fbStep('price', p.id, fmtMoney(pr))}<small class="st-${w[0]}">${w[1]}</small></td><td class="num">${this.fbMoney(pr - c)}</td><td>${p.k === 'shelf' ? `${this.fbBar(n / par, n < par * 0.25 ? 'low' : '')}<small>${n}/${par}</small>` : `<small class="${G.prodReady(z, p) ? 'dim' : 'st-low'}">${G.prodReady(z, p) ? Tr('istenince') : Tr('malzeme yok')}</small>`}</td><td class="num">${D.it[p.id] || 0}</td><td>${this.fbTog('off', p.id, !off, '')}</td></tr>`;
    }
    h += '</table>';
    if (bulk.length) {
      h += this.fbH(Tr('Toptan Üretim')) + `<p class="dim">${Tr('Ustaların boş kalan zamanında yapılır. Ayırdığın pay depoda kalır: öbür dükkânların, sözleşmelerin ve kendi satışın için. Fazlası her akşam toptancıya gider; bir günde çok satılırsa ucuzlar.')}</p><table class="fb-tab"><tr><th colspan="2">${Tr('Mal')}</th><th>${Tr('Depoda')}</th><th>${Tr('Sakla')}</th><th>${Tr('Kazancı')}</th><th>${Tr('Dün')}</th><th>${Tr('Üret')}</th></tr>`;
      for (const p of bulk) { const c = Object.keys(p.r).reduce((a, g) => a + p.r[g] * G.goodCost(z, g), 0), k = G.bizKeep(z, p.out); h += `<tr class="${z.off[p.id] ? 'off' : ''}"><td class="gi">${this.goodIcon(p.out)}</td><td><b>${GOODS[p.out].n}</b><small>${Object.keys(p.r).map(g => `${p.r[g]} ${GOODS[g].n}`).join(' + ') || Tr('malzeme gerekmez')}</small></td><td class="num">${(z.g[p.out] || 0).toFixed(1)}</td><td>${this.fbStep('keep', p.out, k >= 99 ? Tr('hepsi') : k)}</td><td class="num">${this.fbMoney(G.goodTown(p.out, z.town) * 0.86 - c)}</td><td class="num">${(D.it['b_' + p.out] || 0) + (D.it['c_' + p.out] || 0)}</td><td>${this.fbTog('off', p.id, !z.off[p.id], '')}</td></tr>`; }
      h += '</table>';
    }
    const by = {}; for (const p of PRODS[z.type] || []) if (p.by) for (const g in p.by) by[g] = 1;
    for (const g in by) h += `<p class="jr-note">${this.goodIcon(g)} ${Tr`Kesimden çıkan ${GOODS[g].n}: depoda ${(z.g[g] || 0).toFixed(1)}. Saklanan pay:`} ${this.fbStep('keep', g, G.bizKeep(z, g) >= 99 ? Tr('hepsi') : G.bizKeep(z, g))}</p>`;
    return h;
  },
  fbShop2(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    const need = G.bizNeed(z), use = Math.round(G.depotUsed(z) * 10) / 10, cap = G.depotCap(z), SRC = [['auto', Tr('Toptancı getirsin'), Tr('Azalan mal her sabah kapıya gelir; taşıma payı %18.')], ['haul', Tr('Nakliyecilerim getirsin'), Tr('Kendi adamların en ucuz yerden toplar, kendi depolarından da taşır.')], ['self', Tr('Ben getiririm'), Tr('Kimse mal getirmez: sandıkları kendin taşı ya da buradan sipariş ver.')]];
    let h = `<div class="fb-kv one"><span>${Tr('Depo')}</span>${this.fbBar(use / cap, use > cap * 0.95 ? 'low' : '')}<b>${use}/${cap}</b></div>` + this.fbH(Tr('Mal Kaynağı')) + `<div class="fb-src">${SRC.map(([k, n, d]) => `<button type="button" class="fb-opt nav ${z.src === k ? 'on' : ''}${k === 'haul' && !G.haulers.length ? ' dis' : ''}" data-do="src" data-a="${k}" data-fk="src:${k}" data-why="${Tr('Önce ahırdan ya da posta ofisinden bir nakliyeci tut.')}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>`;
    h += this.fbH(Tr('Mallar'), this.fbBtn('fillall', '', Tr('Eksikleri Sipariş Et'), { cls: 'sm' })) + `<table class="fb-tab"><tr><th colspan="2">${Tr('Mal')}</th><th>${Tr('Depoda')}</th><th>${Tr('Yeter')}</th><th>${Tr('Günlük')}</th><th>${Tr('Sipariş fiyatı')}</th><th></th></tr>`;
    const Gs = z.type === 'warehouse' ? G.bizGoods(z) : [...new Set([...Object.keys(need), ...G.bizGoods(z).filter(g => z.g[g] > 0.05)])];
    for (const g of Gs.sort((a, c) => G.goodDays(z, a) - G.goodDays(z, c))) {
      const n = need[g] || 0, d = n ? (z.g[g] || 0) / n : 99, inc = z.ord.reduce((a, o) => a + (o.g === g ? o.n : 0), 0), p = G.orderPrice(z, g), own = G.bizMakers(g).filter(o => o !== z).reduce((a, o) => a + G.bizSpare(o, g), 0);
      h += `<tr><td class="gi">${this.goodIcon(g)}</td><td><b>${GOODS[g].n}</b>${own ? `<small class="st-ok">${Tr`kendi depolarında ${own}`}</small>` : ''}</td><td class="num">${(z.g[g] || 0).toFixed(1)}${inc ? ` <small class="st-ok">+${inc}</small>` : ''}</td><td class="num st-${d < 0.8 ? 'low' : d < 2 ? 'mid' : 'ok'}">${d > 30 ? '—' : Tr`${d.toFixed(1)} gün`}</td><td class="num dim">${n ? n.toFixed(2) : ''}</td><td class="num">${fmtMoney(own ? G.chainPrice(z, g) : p)}</td><td><div class="fb-acts">${[1, 3].map(k => this.fbBtn('order', g + ',' + k, '+' + k, { cls: 'sm', dis: G.depotFree(z) < 1 ? Tr('Depo dolu.') : z.cash + G.bank < p ? Tr('Kasada ve bankada yeterli para yok.') : 0 })).join('')}</div></td></tr>`;
    }
    h += '</table>';
    if (z.ord.length) h += this.fbH(Tr('Yoldaki Siparişler')) + `<div class="fb-list">${z.ord.map((o, i) => `<div class="fb-line">${this.goodIcon(o.g)}<span>${o.n} ${GOODS[o.g].n}${o.own !== undefined ? ` <span class="fb-tag">${Tr('kendi deponundan')}</span>` : ''}</span><span class="dim">${Tr`${Math.max(1, Math.ceil((o.at - G.clock) / 60))} saat sonra`}</span>${this.fbBtn('unorder', i, Tr('Geri Çevir'), { cls: 'sm' })}</div>`).join('')}</div>`;
    const dl = G.bizBuilding(z) ? G.deliverables(G.bizBuilding(z)) : [];
    if (dl.length) h += `<div class="fb-acts">${this.fbBtn('deliver', '', Tr`Yanındaki Malı Teslim Et (${dl.length})`, { cls: 'gold' })}</div>`;
    return h + `<p class="jr-note">${Tr('Siparişin parası dükkânın kasasından, yetmezse bankadan çıkar. Kendi değirmenin, imalathanen ya da deponun fazlası varsa önce oradan gelir. Malı kendin getirmek en ucuzudur: haritada satıcıları piyasa sayfasından bul.')}</p>`;
  },
  fbShop3(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    const N = G.bizSlots(z), pip = (n) => `<span class="fb-sk">${'★'.repeat(n)}<u>${'★'.repeat(5 - n)}</u></span>`, tr = (t) => t ? `<span class="fb-tag ${STAFF_TRAITS[t].bad ? 'bad' : ''}" title="${STAFF_TRAITS[t].d}">${STAFF_TRAITS[t].n}</span>` : '';
    let h = this.fbH(Tr('Çalışanlar'), `<small>${z.staff.length}/${N}</small>`);
    h += z.staff.map((s, i) => { const f = G.fairWage(s.role, s.sk, s.tr, BIZ[z.type].tier), sick = s.sick > G.day; return `<div class="fb-staff"><span class="fb-big">${Icons.glyph(BIZ_ROLES[s.role].ic, '#e8d8b0')}</span><div class="fb-cb"><b>${escapeHtml(s.name)}</b> <span class="dim">${G.roleName(z, s.role)}</span> ${pip(s.sk)} ${tr(s.tr)}<small>${s.tr ? STAFF_TRAITS[s.tr].d : BIZ_ROLES[s.role].d}</small><div class="fb-mood"><span>${sick ? `<span class="st-low">${Tr`hasta, ${s.sick - G.day} gün`}</span>` : s.mood > 65 ? Tr('mutlu') : s.mood > 40 ? Tr('idare eder') : `<span class="st-low">${Tr('mutsuz')}</span>`}</span>${this.fbBar(s.mood / 100, s.mood < 38 ? 'low' : '')}</div></div>
      <div class="fb-acts">${this.fbStep('wage', i, Tr`${fmtMoney(s.w)}/gün`, { cls: s.w < f * 0.93 ? 'low' : s.w > f * 1.07 ? 'ok' : '', t: Tr`Emsali ${fmtMoney(f)}` })}${this.fbBtn('bonus', i, Tr('İkramiye'), { cls: 'sm', r: fmtMoney(s.w * 2), dis: G.player.money < s.w * 2 ? Tr('Yeterli paran yok.') : 0 })}${this.fbBtn('fire', i, Tr('İşten Çıkar'), { cls: 'sm bad' })}</div></div>`; }).join('') || `<p class="jr-note">${Tr('Dükkânı yöneticin tek başına çeviriyor.')}</p>`;
    h += this.fbH(Tr('İş Arayanlar'), `<small>${Tr('her gün değişir')}</small>`) + `<div class="fb-cands">`;
    for (const c of G.staffPool(z)) h += `<div class="fb-staff c"><span class="fb-big">${Icons.glyph(BIZ_ROLES[c.role].ic, '#c9a45c')}</span><div class="fb-cb"><b>${escapeHtml(c.name)}</b> <span class="dim">${G.roleName(z, c.role)}</span> ${pip(c.sk)} ${tr(c.tr)}<small>${c.tr ? STAFF_TRAITS[c.tr].d : BIZ_ROLES[c.role].d}</small></div>${this.fbBtn('hire', c.id, Tr('İşe Al'), { cls: 'gold', r: Tr`${fmtMoney(c.w)}/gün`, dis: z.staff.length >= N ? (N ? Tr`Bu dükkân en fazla ${N} çalışan alır. Şirketin büyüdükçe artar.` : Tr('Bu dükkâna çalışan alınamaz.')) : 0 })}</div>`;
    h += `</div><div class="fb-kv">${[[Tr('Tezgâh gücü'), G.bizServeCap(z) / (BIZ_T[z.type].cust / 11 * 2.4), Tr`saatte ${G.bizServeCap(z).toFixed(1)} müşteri`], [Tr('Usta gücü'), G.bizMakePool(z) / ((G.bizWorkUnit(z.type).m + G.bizWorkUnit(z.type).b) * 3.4), Tr`saatte ${Math.round(G.bizMakePool(z))} dk iş`]].map(([n, v, t]) => `<span>${n}</span>${this.fbBar(v)}<b>${t}</b>`).join('')}</div>`;
    return h + `<p class="jr-note">${Tr('Emsalinin altında ücret alan, uzun saat çalışan ya da kirli dükkânda çalışanın morali düşer; mutsuz çalışan yavaşlar ve gider. Her gün işini biraz daha öğrenir.')}</p>`;
  },
  fbEqFx(E) {
    const F = E.fx, o = [], pc = (v) => (v > 0 ? '+' : '−') + '%' + Math.abs(Math.round(v * 100));
    if (F.serve) o.push(Tr`Tezgâh hızı +${F.serve}`); if (F.make) o.push(Tr`Üretim ${pc(F.make)}`); if (F.qual) o.push(Tr`Kalite +${F.qual}`); if (F.attr) o.push(Tr`Çekicilik ${pc(F.attr)}`); if (F.shelf) o.push(Tr`Raf ${pc(F.shelf)}`); if (F.depot) o.push(Tr`Depo +${F.depot} sandık`);
    if (F.spoil) o.push(Tr`Bozulma −%${Math.round(F.spoil * 100)}`); if (F.skim) o.push(Tr('Kasa eksilmez')); if (F.sec) o.push(Tr`Güvenlik ${pc(F.sec)}`); if (F.clean) o.push(Tr('Daha temiz')); if (F.joy) o.push(Tr('Çalışanı neşelendirir')); if (F.decor) o.push(Tr`Görünüm +${F.decor}`);
    if (F.prod) { const X = BIZ_PRODFX[F.prod], seen = new Set(); for (const t in PRODS) for (const p of PRODS[t]) if (X[p.id] && !seen.has(p.id)) { seen.add(p.id); o.push(F.prod === 'slot' ? Tr`Yeni gelir: ${G.prodName(p)}` : Tr`${G.prodName(p)} isteği ${pc(X[p.id] - 1)}`); } }
    return o;
  },
  fbShop4(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    const C = G.bizEqCount(z), here = G.insideB === G.bizBuilding(z), F = G.bizFx(z);
    let h = `<div class="fb-acts">${this.fbBtn('deco', '', Tr('Döşeme Modu: Dükkânını Düzenle'), { cls: 'gold', ic: Icons.glyph('hammer', '#2a1a08'), dis: here ? 0 : Tr('Eşyaların yerini değiştirmek için dükkânın içinde olmalısın.') })}<span class="dim">${Tr`Görünüm puanı ${Math.round(F.decor)} · günlük bakım ${fmtMoney(BIZ[z.type].p * 0.0007 + F.up)}`}</span></div>`;
    for (const c of BIZ_EQ_CATS) {
      const L = Object.keys(BIZ_EQ).filter(k => BIZ_EQ[k].c === c.id && (!BIZ_EQ[k].t || BIZ_EQ[k].t.includes(z.type)) && (!BIZ_EQ[k].from || G.year >= BIZ_EQ[k].from));
      if (!L.length || c.id === 'decor' || c.id === 'rug') continue;
      h += this.fbH(c.n) + '<div class="fb-eqs">' + L.map(k => {
        const E = BIZ_EQ[k], n = C[k] || 0, st = z.store[k] || 0, w = E.wear && n ? (z.wear[k] === undefined ? 100 : z.wear[k]) : null, rp = G.bizRepairCost(z, k);
        return `<div class="fb-eq ${n ? 'have' : ''}"><img src="${this.eqThumb(k)}" alt=""><div class="fb-cb"><b>${E.n}</b> <span class="dim">${n}/${E.max}${st ? ` · ${Tr`depoda ${st}`}` : ''}</span><small class="fx">${this.fbEqFx(E).join(' · ')}</small>${E.d ? `<small>${E.d}</small>` : ''}${w !== null ? `<div class="fb-mood"><span>${w <= 0 ? `<span class="st-low">${Tr('bozuk')}</span>` : Tr`durumu %${Math.round(w)}`}</span>${this.fbBar(w / 100, w < 30 ? 'low' : '')}</div>` : ''}</div><div class="fb-acts">${this.fbBtn('eq', k, n + st >= E.max ? Tr('Yeterli') : Tr('Satın Al'), { cls: 'sm', r: n + st >= E.max ? undefined : fmtMoney(G.bizEqPrice(z, k)), dis: n + st >= E.max ? Tr('Bu eşyadan daha fazlasının etkisi olmaz.') : G.player.money < G.bizEqPrice(z, k) ? Tr('Yeterli paran yok.') : 0 })}${w !== null && w < 80 ? this.fbBtn('fix', k, Tr('Onart'), { cls: 'sm', r: fmtMoney(rp), dis: G.player.money < rp ? Tr('Yeterli paran yok.') : 0 }) : ''}</div></div>`;
      }).join('') + '</div>';
    }
    return h + `<p class="jr-note">${Tr('Satın aldığın donanımı yönetici uygun bir yere koydurur; yer bulamazsa depoda bekler. Süs eşyaları, halılar ve yer değişikliği döşeme modundadır.')}</p>`;
  },
  fbShop5(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    let h = `<div class="fb-kv one"><span>${Tr('Tanınırlık')}</span>${this.fbBar(z.aw)}<b>%${Math.round(z.aw * 100)}</b></div>` + this.fbH(Tr('Tanıtım')) + '<div class="fb-ads">';
    for (const k in BIZ_ADS) { const A = BIZ_ADS[k], on = z.ads.find(a => a.k === k), c = G.adCost(z, k); h += `<div class="fb-ad ${on ? 'on' : ''}"><b>${A.n}</b><small>${A.d}</small><small class="fx">${Tr`Müşteri +%${Math.round(A.attr * 100)} · ${A.days} gün`}</small>${on ? `<span class="st-ok">${Tr`${Math.max(0, on.until - G.day)} gün daha`}</span>` : this.fbBtn('ad', k, Tr('Başlat'), { cls: 'sm', r: c ? fmtMoney(c) : Tr('Ücretsiz'), dis: c > G.player.money ? Tr('Yeterli paran yok.') : 0 })}</div>`; }
    h += '</div>' + this.fbH(Tr('Müşteri Yorumları'), `${this.fbStars(z.rat)} <small>${z.rat.toFixed(1)}</small>`) + (z.rev.length ? `<div class="fb-revs">${z.rev.map(r => `<div class="fb-rev"><span class="s">${'★'.repeat(r.s)}<u>${'★'.repeat(5 - r.s)}</u></span><p>${G.reviewText(z, r)}</p><small>${escapeHtml(r.n)}</small></div>`).join('')}</div>` : `<p class="jr-note">${Tr('Henüz yorum yok.')}</p>`);
    return h;
  },
  fbShop6(z) {
    if (z.site) return this.fbSite(z); if (z.fin) return this.fbBank(z);
    const L = z.led, D = L[L.length - 1];
    if (!D) return `<p class="jr-note">${Tr('Defterin ilk satırı gün sonunda yazılır.')}</p>`;
    let h = this.fbH(Tr('Günlük Kâr'), `<small>${Tr`son ${L.length} gün`}</small>`) + this.fbChart(L, d => d.net, (d, v) => `${this.fbDate(d.d)}: ${v < 0 ? '−' : ''}${fmtMoney(Math.abs(v))} · ${Tr`${d.n} müşteri`}`);
    const c = (v, neg) => v ? `${neg ? '−' : ''}${fmtMoney(Math.abs(v))}` : '·';
    h += `<div class="fb-ledger"><table><tr><th>${Tr('Gün')}</th><th>${Tr('Müşteri')}</th><th>${Tr('Satış')}</th><th>${Tr('Toptan')}</th><th>${Tr('Mal')}</th><th>${Tr('Ücret')}</th><th>${Tr('Bakım')}</th><th>${Tr('Tanıtım')}</th><th>${Tr('Vergi')}</th><th>${Tr('Taşıma ve diğer')}</th><th>${Tr('Kâr')}</th></tr>${L.slice(-12).reverse().map(d => `<tr><td>${this.fbDate(d.d)}</td><td>${d.n}</td><td>${c(d.rev + d.tip)}</td><td>${c(d.bulk)}</td><td>${c(d.cogs, 1)}</td><td>${c(d.wage, 1)}</td><td>${c(d.up, 1)}</td><td>${c(d.ad, 1)}</td><td>${c(d.tax, 1)}</td><td>${d.oth < 0 ? '+' + fmtMoney(-d.oth) : c(d.oth, 1)}</td><td class="${d.net < 0 ? 'neg' : 'pos'}">${d.net < 0 ? '−' : ''}${fmtMoney(Math.abs(d.net))}</td></tr>`).join('')}</table></div>`;
    const S = Object.keys(D.mo).map(k => ({ k, v: D.mo[k], n: D.it[k] || 0 })).sort((a, b) => b.v - a.v), mx = S.length ? S[0].v : 1;
    const nm = (k) => { if (k === '_con') return Tr('Emanet raf'); if (k.startsWith('b_')) return Tr`${GOODS[k.slice(2)].n} (toptancıya)`; if (k.startsWith('c_')) return Tr`${GOODS[k.slice(2)].n} (kendi dükkânına)`; const p = G.bizProds(z).concat(PRODS[z.type] || []).find(q => q.id === k); return p ? G.prodName(p) : k; };
    if (S.length) h += this.fbH(Tr('Dün Ne Satıldı?')) + `<div class="fb-rank">${S.slice(0, 12).map(s => `<div><span>${nm(s.k)}</span><i><u style="width:${(s.v / mx * 100).toFixed(0)}%"></u></i><b>${fmtMoney(s.v)}</b><small>×${s.n}</small></div>`).join('')}</div>`;
    return h + `<p class="jr-note">${Tr('Mal sütunu, satılan ürünlerin malzemesinin kasabadaki değeridir. Siparişin taşıma payı, bozulan işler ve cezalar son sütundadır; kendi deponundan gelen mal oraya artı yazılır.')}</p>`;
  },
};

/* Defter düğmeleri: this UI, m pencere, a düğmenin değeri, d artı eksi yönü. false dönerse yeniden çizilmez */
BizUI.FB_DO = {
  sel(m, a) { m.go(a === '' ? null : G.biz[+a], m.sel && a !== '' ? m.tab : 0); return false; },
  tab(m, a) { m.go(m.sel, +a.split(',')[0]); return false; },
  oil() { this.openOilOverview(); return false; },
  find() {
    const P = G.player; let best = null, bd = 1e18;
    for (const b of G.world.buildings) if (G.bizForSale(b)) { const v = dist2(P.x, P.y, b.door.x, b.door.y) * (1 + G.bizPrice(b) / 600); if (v < bd) { bd = v; best = b; } }
    if (!best) { this.feed(Tr('Şu an satılık dükkân yok.'), 'warn'); return; }
    this.closeAll(); G.setWaypoint(best.door.x, best.door.y); this.openMap(best.door.x, best.door.y);
    this.feed(Tr`${best.name} satılık: ${fmtMoney(G.bizPrice(best))}. Haritada işaretlendi.`);
    return false;
  },
  name(m) { this.askText(Tr('Şirketin Adı'), G.firmName(), (v) => { G.firm.n = String(v || '').trim().slice(0, 24); m.render(); }); return false; },
  col(m, a) { G.firm.col = +a; },
  ev(m, a) { const [z, i, k] = a.split(',').map(Number), Z = G.biz[z], e = Z && Z.ev[i]; if (e) G.bizEvent(Z, e, k); },
  /* sözleşmeler */
  contake(m, a) { G.conTake(G.firm.con[+a]); },
  condrop(m, a) { const c = G.firm.con[+a]; this.confirm(Tr('Sözleşmeden Cay'), Tr`${c.who} ile sözleşmeyi bozmak ${fmtMoney(c.pay * 0.1)} cayma bedeli tutar.`, () => { G.conDrop(c); m.render(); }); return false; },
  conhaul(m, a) { const c = G.firm.con[+a]; c.hl = !c.hl; },
  conmap(m, a) { const c = G.firm.con[+a], b = G.conBuilding(c); if (b) { G.setWaypoint(b.door.x, b.door.y); this.feed(Tr`${b.name} haritada işaretlendi.`); } },
  srcmap(m, g) { const b = G.goodsSource(g, G.player.x, G.player.y); if (b) { G.setWaypoint(b.door.x, b.door.y); this.feed(Tr`${b.name} haritada işaretlendi.`); } },
  town(m, a, d) { const T_ = G.world.towns.filter(t => G.visited.has(t.id) || G.biz.some(z => z.town === t.id)); if (T_.length) m.gt = T_[(T_.indexOf(m.gt) + d + T_.length) % T_.length]; },
  /* finans */
  loanv(m, a, d) { const x = G.loanMax(), s = x > 1000 ? 50 : 10; m.loan = clamp(m.loan + d * s, 0, x); },
  loan(m) { this.confirm(Tr('Şirket Kredisi'), Tr`${fmtMoney(m.loan)} kredi çekilsin mi? Taksitler her gün hesabından kesilir.`, () => { G.loanTake(m.loan); m.render(); }); return false; },
  loanclose() { G.loanClose(); },
  tax() { G.taxPay(); },
  ins(m, a) { const z = G.biz[+a]; z.ins = !z.ins; },
  haulmap(m, a) { const h = G.haulers[+a]; if (h) { this.closeAll(); G.setWaypoint(h.x, h.y); this.openMap(h.x, h.y); return false; } },
  /* dükkân */
  bankm(m) { this.openBankMgmt(m.sel); return false; },
  bkrate(m, a) { m.sel.fin.rd = +a; },
  bklend(m, a) { m.sel.fin.rl = +a; },
  bkguard(m) { m.sel.fin.g = !m.sel.fin.g; },
  bkadd(m, a) { G.bankAdd(m.sel, +a); },
  bktake(m, a) { G.bankTake(m.sel, +a); },
  cash(m) { G.bizCollect(m.sel); },
  bank(m) { m.sel.bank = !m.sel.bank; },
  desk(m) { const z = m.sel; G.counterStart(z, G.bizBuilding(z)); return false; },
  sweep(m) { G.bizSweep(m.sel); return false; },
  map(m) { const b = G.bizBuilding(m.sel); G.setWaypoint(b.door.x, b.door.y); this.feed(Tr`${b.name} haritada işaretlendi.`); },
  h0(m, a, d) { const z = m.sel; z.hrs[0] = (z.hrs[0] + d + 24) % 24; if (z.hrs[0] === z.hrs[1] % 24) z.hrs[0] = (z.hrs[0] + d + 24) % 24; z._pk = 0; z.man = null; },
  h1(m, a, d) { const z = m.sel; let v = z.hrs[1] + d; if (v > 24) v = 1; if (v < 1) v = 24; if (v % 24 === z.hrs[0]) v += d; z.hrs[1] = v < 1 ? 24 : v > 24 ? 1 : v; z._pk = 0; z.man = null; },
  closed(m) { m.sel.closed = !m.sel.closed; m.sel.man = null; },
  openn(m) { G.bizSet(m.sel, !G.bizOpenAt(m.sel)); },
  mgr(m) { const z = m.sel; this.confirm(Tr('Yöneticiyi Değiştir'), Tr`${z.mgr.name} gönderilir, yerine yeni biri gelir.`, () => { G.bizNewMgr(z); m.render(); }); return false; },
  conadd(m, id) { const P = G.player, z = m.sel; if (P.count(id) > 0) { P.removeItem(id, 1); z.con[id] = (z.con[id] || 0) + 1; } },
  conback(m, id) { const z = m.sel; if (z.con[id] > 0 && G.player.addItem(id, 1) !== false) { if (--z.con[id] <= 0) delete z.con[id]; } },
  rename(m) { const z = m.sel; this.askText(Tr('Dükkânın Adı'), G.bizName(z), (v) => { G.bizRename(z, v); m.render(); }, 22); return false; },
  sell(m) { const z = m.sel; this.confirm(Tr('Dükkânı Sat'), Tr`${G.bizName(z)} ${fmtMoney(G.bizSellPrice(z))} karşılığında satılsın mı? İçindeki mal, donanım ve çalışanlar yeni sahibine kalır; kasadaki para sana ödenir.`, () => { G.bizSell(z); m.render(true); }); return false; },
  /* raf */
  price(m, id, d) { const z = m.sel; G.prodSet(z, id, (z.pm[id] || 1) + d * 0.05); },
  pall(m, a, d) { const z = m.sel; for (const p of G.bizProds(z)) if (p.w > 0) G.prodSet(z, p.id, (z.pm[p.id] || 1) + d * 0.05); },
  fill(m, a, d) { const z = m.sel; z.fill = clamp(Math.round((z.fill + d * 0.1) * 10) / 10, 0.3, 2); },
  off(m, id) { const z = m.sel; if (z.off[id]) delete z.off[id]; else z.off[id] = 1; z._pk = 0; },
  keep(m, g, d) { const z = m.sel; let v = G.bizKeep(z, g); v = v >= 99 ? (d < 0 ? 20 : 99) : v + d * (v >= 6 ? 2 : 1); z.exp[g] = v > 20 ? 99 : Math.max(0, v); },
  /* depo */
  src(m, k) { m.sel.src = k; },
  order(m, a) { const [g, n] = a.split(','), k = G.bizOrder(m.sel, g, +n); this.feed(k ? Tr`${k} ${GOODS[g].n} yarın sabah kapıda.` : Tr('Sipariş verilemedi: depo dolu ya da para yetmiyor.'), k ? '' : 'warn'); },
  unorder(m, i) { G.bizUnorder(m.sel, m.sel.ord[+i]); },
  fillall(m) { const z = m.sel; let n = 0; for (const s of G.bizShort(z, 2.5)) n += G.bizOrder(z, s.g, G.orderTarget(z, s.g, s.need)); this.feed(n ? Tr`${n} sandık yarın sabah kapıda.` : Tr('Eksik mal yok ya da depo dolu.'), n ? '' : 'warn'); },
  deliver(m) { G.deliverGoods(G.bizBuilding(m.sel)); },
  /* çalışanlar */
  hire(m, id) { const c = G.staffPool(m.sel).find(q => q.id === id); if (c) G.staffHire(m.sel, c); },
  wage(m, i, d) { const s = m.sel.staff[+i]; if (s) G.staffWage(m.sel, s, s.w + d * 0.05); },
  bonus(m, i) { const s = m.sel.staff[+i]; if (s) G.staffBonus(m.sel, s); },
  fire(m, i) { const s = m.sel.staff[+i]; if (s) this.confirm(Tr('İşten Çıkar'), Tr`${s.name} ile yollarını ayırmak istiyor musun?`, () => { G.staffFire(m.sel, s); m.render(); }); return false; },
  /* donanım ve tanıtım */
  deco(m) { const z = m.sel; this.closeAll(); G.bizDecoStart(z); return false; },
  eq(m, k) { G.bizEqBuy(m.sel, k); },
  fix(m, k) { G.bizEqFix(m.sel, k); },
  ad(m, k) { G.adStart(m.sel, k); },
};
for (const k in BizUI) UI[k] = BizUI[k];
