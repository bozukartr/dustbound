'use strict';
/* ==========================================================
   FRONTIER'S END — poker masasının görünümü (beş kart çekmeli ve Texas Hold'em aynı masada)
   - Pencere bir kez kurulur; değişen yazı ve kartlar güncellenir (js/cards.js Felt). Üstte üç rakip (yüzü, parası, kartları),
     ortada pot ve ortak kartlar, altta oyuncunun eli; düğmeler masaüstünde altta, telefonda sağda.
   - Kolaylıklar: çekilince el hızlanır, masaya basınca oyun hızlanır, son bahis ve oyun türü hatırlanır, "?" ellerin sırası.
   - Tuşlar: onay = pas/gör, iş tuşu = artır, ikinci iş = çekil; ◀ ▶ artırma tutarı ya da kart seçimi.
   ========================================================== */
Object.assign(UI, {
  /* bahis ya da giriş parası: − tutar + (fare ve parmak; klavyede ◀ ▶) */
  betStep(n, v, lo, hi) { return `<span class="pk-ante"><button type="button" class="pk-b" data-n="-1" aria-label="−"${lo ? '' : ' disabled'}>−</button><span><small>${n}</small><b>${v}</b></span><button type="button" class="pk-b" data-n="1" aria-label="+"${hi ? '' : ' disabled'}>+</button></span>`; },

  /* Oyun masası penceresi: başlık, çuha, düğme çubuğu */
  gameTable(cls, title, mid = '') {
    const el = el_('div', 'modal panel gtable ' + cls);
    el.innerHTML = `<div class="p-head"><div class="p-title">${title}</div>${mid}<div class="gt-cash"></div></div><div class="gt-main"><div class="gt-felt"><canvas class="gt-cloth"></canvas><div class="gt-cards"></div></div></div><div class="gt-bar"></div>`;
    return el;
  },
  setT(e, t) { if (e._t !== t) { e._t = t; e.innerHTML = t; } },

  /* Ellerin sırası: örnek kartlarla */
  pokerRanks() {
    const H = (s) => s.split(' ').map(x => ({ r: { A: 1, K: 13, Q: 12, J: 11, T: 10 }[x[0]] || +x[0], s: 'shcd'.indexOf(x[1]) }));
    const ex = ['Ah Kh Qh Jh Th', '9s 8s 7s 6s 5s', 'Qs Qh Qc Qd 4s', 'Ks Kh Kd 7c 7d', 'Ad Jd 8d 6d 3d', '9h 8c 7s 6d 5h', '8s 8h 8d Kc 4s', 'Jh Js 5c 5d As', 'Ts Td Kh 7c 2s', 'As Qd 9c 6h 3s'], used = [5, 5, 4, 5, 5, 5, 3, 4, 2, 1];
    const N = POKER_HANDS(), el = el_('div', 'modal panel pk-ranks');
    el.innerHTML = `<div class="p-head"><div class="p-title">${Tr('Ellerin Sırası')}</div></div><div class="pk-rk">${ex.map((h, i) => `<div><b>${N[9 - i]}</b><span>${H(h).map((c, k) => Cards.html(c, k < used[i] ? '' : 'dim')).join('')}</span></div>`).join('')}</div>`;
    const m = this.makeModal(el, { customInput: true, noFocus: true });
    m.update = () => { if (m.born < this.frame - 1 && (Input.pressed('back') || Input.pressed('confirm'))) this.pop(m); };
    el.addEventListener('click', (e) => { if (!e.target.closest('.p-close')) this.pop(m); });
    this.push(m);
  },

  openPoker(b, kind) {
    const P = G.player, table = G.pokerTable(b);
    if (!table.opps.length) { this.feed(Tr('Masada oynayacak kimse kalmadı. Yarın yine gel.'), 'warn'); return; }
    table.hands = table.hands || 0; table.push = table.push || 0;
    let E = (kind || G.settings.poker) === 'draw' ? Poker : Holdem;
    const club = b && b.type === 'club', antes = () => E.antes(b);
    const st = { ante: antes()[0], phase: 'idle', btn: rndi(0, table.opps.length), pot: 0, pending: [], sel: new Set(), cursor: 0, wait: 0, msg: '', table, board: [], raises: 0, cur: 0,
      seats: [{ me: true, name: Tr('Sen'), hand: [], folded: true, contrib: 0 }, ...table.opps.map(o => ({ o, name: o.name, hand: [], folded: true, contrib: 0 }))] };
    const el = this.gameTable('poker', Tr('Poker'), `<div class="gt-seg"><button type="button" data-v="holdem">${Holdem.name()}</button><button type="button" data-v="draw">${Poker.name()}</button></div><button type="button" class="gt-q" data-a="ranks" aria-label="${Tr('Ellerin Sırası')}">?</button>`);
    const felt = el.querySelector('.gt-felt'), n = table.opps.length;
    felt.insertAdjacentHTML('beforeend', `${st.seats.slice(1).map((s, k) => `<div class="pk-seat" data-s="${k + 1}" style="left:${(k + 0.5) / n * 100}%"><canvas class="pk-face" width="100" height="120"></canvas><div class="pk-id"><b class="pk-name">${escapeHtml(s.name)}</b><span class="pk-stack"></span></div><div class="pk-act"></div><div class="pk-tell"></div><div class="pk-say"></div></div>`).join('')}
      ${st.seats.map((_, i) => `<div class="pk-bet" data-b="${i}"></div>`).join('')}<div class="pk-pot"></div><div class="pk-d gchip" style="${Cards.bg(7, 4)}"></div><div class="pk-me"><div class="pk-hn"></div><div class="pk-act"></div></div><div class="gt-msg"></div>`);
    const F = new Felt(felt), $ = (s) => felt.querySelector(s), bar = el.querySelector('.gt-bar');
    const seatEl = [$('.pk-me'), ...felt.querySelectorAll('.pk-seat')].map(e => ({ e, act: e.querySelector('.pk-act'), stack: e.querySelector('.pk-stack'), tell: e.querySelector('.pk-tell'), say: e.querySelector('.pk-say') }));
    const bets = [...felt.querySelectorAll('.pk-bet')], pot = $('.pk-pot'), dl = $('.pk-d'), msg = $('.gt-msg'), hn = $('.pk-hn');
    st.seats.forEach((s, i) => { if (i) drawFace(seatEl[i].e.querySelector('canvas'), s.o); });
    const cloth = { art: Cards.wheel };
    let L = null, fast = 1, to = 0, sig = '', handNo = 0;

    /* yerleşim: masanın boyuna göre (px) */
    const layout = () => {
      const W = F.w, H = F.h, sm = H < 420, hold = E === Holdem, top = sm ? 58 : 98;
      const cm = Math.min(H * (hold ? 0.215 : 0.24), W * 0.115), co = Math.min(H * (hold ? 0.115 : 0.135), W / n * (hold ? 0.24 : 0.2)), cb = Math.min(H * 0.185, W * 0.1);
      const oy = top + co * 0.7, my = H - cm * 0.7 - (sm ? 13 : 30);
      L = { W, H, sm, cm, co, cb, oy, my, mid: hold ? (oy + co * 0.7 + my - cm * 0.7) / 2 : (oy + co * 0.7 + my - cm * 0.7) / 2 - (sm ? 0 : 6) };
      F.from = { x: W * 0.5, y: -40 };
      const sx = (i) => (i - 0.5) / n * W;
      L.seat = st.seats.map((_, i) => (i ? { x: sx(i), y: oy } : { x: W / 2, y: my }));
      L.bet = st.seats.map((_, i) => (i ? (hold ? { x: sx(i) + co * 1.35 + (sm ? 16 : 30), y: oy + co * 0.25 } : { x: sx(i), y: oy + co * 0.7 + (sm ? 13 : 26) }) : { x: W / 2 - cm * (hold ? 1.35 : 2.9) - (sm ? 18 : 34), y: my }));
      L.pot = hold ? { x: Math.max(W * 0.115, W / 2 - cb * 2.8 - (sm ? 52 : 100)), y: L.mid } : { x: W / 2, y: L.mid - (sm ? 2 : 8) };
      bets.forEach((e, i) => { e.style.left = L.bet[i].x + 'px'; e.style.top = L.bet[i].y + 'px'; });
      pot.style.left = L.pot.x + 'px'; pot.style.top = L.pot.y + 'px';
      felt.style.setProperty('--cm', cm + 'px'); felt.style.setProperty('--my', (H - my) + 'px'); felt.classList.toggle('sm', sm); felt.classList.toggle('five', !hold);
      const rx = W / 2 + cm * 1.15;   // yazı: Hold'em'de elin sağında, beş kartta ortada
      felt.style.setProperty('--mx', (hold ? (rx + W - 14) / 2 : W / 2) + 'px'); felt.style.setProperty('--mt', (hold ? my : L.mid + (sm ? 24 : 40)) + 'px'); felt.style.setProperty('--mw', (hold ? W - 28 - rx : W * 0.6) + 'px');
    };
    /* bütün kartların yeri */
    const cards = (still) => {
      const out = [], { cm, co, cb, W, mid } = L, hold = E === Holdem, idle = st.phase === 'idle';
      const winB = st.reveal && idle ? st.seats.find(s => s.win && s.best) : null, lit = c => !winB || winB.best.includes(c);
      let dn = 0; const order = hold ? st.seats.length * 2 : 0;
      st.seats.forEach((s, i) => {
        const k = s.hand.length; if (!k) return;
        const w = i ? co : cm, up = !i || (st.reveal && !s.folded), gap = i ? (hold ? 0.62 : Math.min(0.8, (W / n - 14 - co) / 4 / co)) : hold ? 1.04 : 1.06;
        s.hand.forEach((c, j) => {
          const off = j - (k - 1) / 2, sel = !i && st.sel.has(j), pickable = !i && st.phase === 'draw' && !s.folded;
          out.push({ k: handNo + ':' + i + ':' + c.r + '.' + c.s, c, up, x: L.seat[i].x + off * w * gap, y: L.seat[i].y + (i ? Math.abs(off) * w * 0.02 : 0), w, r: i ? off * (hold ? 7 : 3) : 0, z: 10 + j, on: sel ? cm * 0.24 : 0, slot: i ? undefined : j,
            d: s.fresh === 2 ? 0 : hold ? (j * st.seats.length + (i || st.seats.length)) * 70 : (i * 3 + j) * 45, fd: i ? 0 : undefined,
            cls: (i ? 'opp ' : 'mine pk-slot ') + (pickable ? 'pickable ' : '') + (sel ? 'sel ' : '') + (pickable && st.cursor === j && Input.device !== 'touch' ? 'cur ' : '') + (s.folded && !idle ? 'fold ' : '') + (winB && !(s.win && s.best && s.best.includes(c)) ? 'dim ' : '') + (winB && s === winB && lit(c) ? 'lit' : '') });
        });
      });
      if (hold) st.board.forEach((c, j) => out.push({ k: handNo + ':b' + j, c, up: true, x: W / 2 + (j - 2) * cb * 1.08, y: mid, w: cb, r: 0, z: 5, d: j < 3 ? j * 110 : 0, fd: j < 3 ? 160 + j * 110 : 160, cls: 'com ' + (winB ? (lit(c) ? 'lit' : 'dim') : '') }));
      F.put(out, still);
    };
    const key = Cards.key;
    const seatsLeft = () => st.seats.filter(s => !s.me && s.o.stack >= (E === Holdem ? st.ante : E.minStack(st.ante)));
    /* düğme çubuğu: yalnız içeriği değişince yazılır */
    const barHtml = () => {
      const me = st.seats[0], turn = E.toAct(st) === 0, B = (a, t, c = '') => `<button type="button" class="pk-b ${c}" data-a="${a}">${t}</button>`;
      if (st.phase === 'idle') {
        const A = antes(), k = A.indexOf(st.ante);
        return this.betStep(E === Holdem ? Tr('Kör') : Tr('Giriş'), E === Holdem ? `${fmtMoney(Math.round(st.ante / 10) * 5 / 100)} / ${fmtMoney(st.ante / 100)}` : fmtMoney(st.ante / 100), k > 0, k < A.length - 1) + B('deal', key('confirm') + Tr('Dağıt'), 'pref big');
      }
      if (st.phase === 'draw' && !me.folded) return B('draw', key('alt') + (st.sel.size ? Tr`${st.sel.size} Kart Değiştir` : Tr('Kart Almadan Devam')), 'pref big');
      if (turn) {
        const tc = E.toCall(st, me);
        if (E === Holdem) {
          const R = Holdem.range(st, me);
          const q = R ? [['half', '½ ' + Tr('Pot')], ['pot', Tr('Pot')], ['max', Tr('Hepsi')]] : [];
          return `<div class="pk-raise ${R ? '' : 'off'}"><div class="pk-qk">${q.map(([a, t]) => B(a, t, 'q')).join('')}</div><div class="pk-sl"><button type="button" class="pk-b" data-n="-1" aria-label="−">−</button><input type="range" min="0" max="1000" aria-label="${Tr('Bahis')}"><button type="button" class="pk-b" data-n="1" aria-label="+">+</button></div></div>`
            + B('fold', key('alt2') + Tr('Çekil')) + B('call', key('confirm') + (tc ? Tr`Gör ${fmtMoney(tc / 100)}` : Tr('Pas')), 'pref') + (R ? B('raise', '', 'hot') : '');
        }
        const size = Poker.betSize(st);
        return B('fold', key('alt2') + Tr('Çekil')) + B('call', key('confirm') + (tc ? Tr`Gör ${fmtMoney(tc / 100)}` : Tr('Pas')), 'pref') + (Poker.canRaise(st) ? B('raise', key('alt') + (st.cur ? Tr`Artır (${fmtMoney((tc + size) / 100)})` : Tr`Bahis (${fmtMoney(size / 100)})`), 'hot') : '');
      }
      return `<div class="pk-wait">${me.folded ? Tr('Çekildin') : ''}</div>`;
    };
    /* artırma tutarı: kaydırma çubuğu ve düğme aynı değeri gösterir */
    const showTo = () => {
      const me = st.seats[0], R = E === Holdem && E.toAct(st) === 0 ? Holdem.range(st, me) : null; if (!R) return;
      to = clamp(to, R.min, R.max);
      const s = bar.querySelector('input'), r = bar.querySelector('[data-a=raise]');
      if (s && document.activeElement !== s || s && !s._drag) s.value = R.max > R.min ? Math.round(Math.pow((to - R.min) / (R.max - R.min), 1 / 1.8) * 1000) : 1000;
      if (s) s.style.setProperty('--v', s.value / 10 + '%');
      if (r) this.setT(r, key('alt') + (to >= R.max && R.max === me.contrib + st.mine ? Tr`Hepsi ${fmtMoney((to - me.contrib) / 100)}` : st.cur ? Tr`Artır: ${fmtMoney(to / 100)}` : Tr`Bahis ${fmtMoney(to / 100)}`));
    };
    const setTo = (v) => { const g = Holdem.step(st); to = Math.round(v / g) * g; showTo(); };
    const potTo = (k) => { const me = st.seats[0], tc = Holdem.toCall(st, me); return st.cur + (st.pot + tc) * k; };

    const draw = (still) => {
      const me = st.seats[0], cur = E.toAct(st), perk = G.hasPerk('gambler'), on = st.phase !== 'idle', hold = E === Holdem;
      st.seats.forEach((s, i) => {
        const q = seatEl[i]; q.e.classList.toggle('folded', s.folded && on); q.e.classList.toggle('turn', cur === i); q.e.classList.toggle('win', !!s.win); q.e.classList.toggle('out', !!s.out);
        const show = st.reveal && !s.folded && s.hand.length;
        if (!i) { this.setT(q.act, on && s.act && st.phase !== 'draw' ? s.act : ''); return; }
        this.setT(q.stack, fmtMoney(s.o.stack / 100));
        this.setT(q.act, s.out ? Tr('Bu el oynamıyor') : show ? (hold ? Holdem.handName(st, s) : Poker.handName(s.hand)) : s.act || '');
        this.setT(q.tell, perk && on && !s.folded && !s.out && s.tell ? s.tell : '');
        this.setT(q.say, s.sayT > 0 ? s.say : ''); q.say.classList.toggle('on', s.sayT > 0);
        this.setT(bets[i], on && s.contrib ? Cards.pile(s.contrib, L.sm ? 4 : 6) + `<b>${fmtMoney(s.contrib / 100)}</b>` : '');
      });
      this.setT(bets[0], on && me.contrib ? Cards.pile(me.contrib, L.sm ? 4 : 6) + `<b>${fmtMoney(me.contrib / 100)}</b>` : '');
      const inPot = st.pot - (on ? st.seats.reduce((a, s) => a + (s.contrib || 0), 0) : 0);
      this.setT(pot, on && st.pot ? (inPot > 0 ? Cards.pile(inPot, L.sm ? 6 : 10) : '') + `<b>${Tr`Pot: ${fmtMoney(st.pot / 100)}`}</b>` : '');
      this.setT(hn, me.hand.length && !me.folded ? (hold ? Holdem.handName(st, me) : Poker.handName(me.hand)) : '');
      const B = st.btn, bp = L.seat[B], sw = Math.min(L.W * (L.sm ? 0.3 : 0.31), 330); dl.style.transform = `translate(${B ? bp.x - sw / 2 - (L.sm ? 7 : 12) : bp.x + L.cm * (hold ? 1.12 : 2.72)}px,${B ? (L.sm ? 38 : 66) : L.H - (L.sm ? 34 : 70)}px)`; dl.style.display = me.hand.length ? '' : 'none';
      this.setT(msg, st.msg || (st.phase === 'draw' && !me.folded ? Tr`Değiştireceğin kartlara dokun (en fazla ${POKER_MAXDRAW})` : ''));
      msg.className = 'gt-msg' + (st.msg ? (me.win ? ' won' : ' end') : '');
      this.setT(el.querySelector('.gt-cash'), fmtMoney(P.money));
      el.querySelectorAll('.gt-seg button').forEach(x => { x.classList.toggle('on', x.dataset.v === E.id); x.disabled = on; });
      el.classList.toggle('playing', on);
      const h = barHtml(); if (h !== sig) { sig = h; bar.innerHTML = h; showTo(); const s = bar.querySelector('input'); if (s) { s.addEventListener('input', () => { const R = Holdem.range(st, me); if (!R) return; s._drag = true; const q = Math.pow(s.value / 1000, 1.8); to = s.value >= 995 ? R.max : R.min; if (s.value < 995) setTo(R.min + (R.max - R.min) * q); else showTo(); s._drag = false; }); s.addEventListener('change', () => s.blur()); } }
      cards(still);
      // fişler: oturandan pota, kazanınca pottan kazanana
      const Q = st.fly; st.fly = []; if (Q && !still) Q.forEach((f, k) => F.chips(f.win ? L.pot : L.seat[f.i], f.win ? L.seat[f.i] : hold || f.win ? L.bet[f.i] : L.bet[f.i], f.c, k * 60));
    };
    const poor = () => { st.msg = Tr`Bu masa için en az ${fmtMoney(E.minStack(st.ante) / 100)} gerekir.`; Audio_.ui('error'); draw(); };
    const deal = () => {
      if (st.phase !== 'idle') return;
      if (!seatsLeft().length) { st.msg = Tr('Bu girişle oynayacak kimse kalmadı.'); Audio_.ui('error'); draw(); return; }
      if (P.money * 100 < E.minStack(st.ante) - 0.001) { poor(); return; }
      handNo++; fast = 1; st.sel.clear(); st.board = []; table.hands++; st.pushed = false;
      if (table.hands > 40) { table.hands *= 0.8; table.push *= 0.8; }
      for (const s of st.seats) s.fresh = 1;
      E.deal(st); G.advanceClock(3); draw();
    };
    const leave = () => {
      if (st.phase !== 'idle') { E.fold(st, 0); E.runOut(st); }
      table.opps = table.opps.filter(o => o.stack >= Poker.minStack(Poker.antes(b)[0]));
      this.pop(m);
    };
    const doAct = (a) => {
      if (a === 'leave') { leave(); return; }
      if (a === 'ranks') { this.pokerRanks(); return; }
      if (a === 'deal') { deal(); return; }
      if (a === 'draw') { if (st.phase !== 'draw') return; const n0 = st.sel.size; E.drawAll(st, st.sel); for (const s of st.seats) s.fresh = 2; if (n0) Audio_.ui('pick'); draw(); return; }
      if (E.toAct(st) !== 0) return;
      if (E === Holdem) {
        const R = Holdem.range(st, st.seats[0]);
        if (a === 'half' || a === 'pot' || a === 'max') { if (R) { if (a === 'max') { to = R.max; showTo(); } else setTo(potTo(a === 'half' ? 0.5 : 1)); Audio_.ui('move'); } return; }
        if (a === 'raise') { if (!R) return; if (!st.pushed) { st.pushed = true; table.push++; } }
      }
      E.act(st, 0, a, to); if (a === 'fold') { Audio_.ui('back'); fast = 3.5; } else Audio_.ui('pick');
      to = 0; draw();
    };
    const pickVar = (v) => {
      if (st.phase !== 'idle' || E.id === v) return;
      E = v === 'draw' ? Poker : Holdem; G.settings.poker = v; G.saveSettings();
      st.ante = antes()[0]; st.board = []; st.msg = ''; st.reveal = false; for (const s of st.seats) Object.assign(s, { hand: [], act: '', win: false, contrib: 0, out: false, best: null });
      Audio_.ui('move'); layout(); draw();
    };
    const ante = (d) => { const A = antes(), v = A[A.indexOf(st.ante) + d]; if (st.phase === 'idle' && v) { st.ante = v; st.msg = ''; Audio_.ui('move'); draw(); } };
    const nudge = (d) => { const R = Holdem.range(st, st.seats[0]); if (!R) return; const g = Math.max(Holdem.step(st), st.ante / 2) * (to > st.ante * 12 ? 4 : 1); setTo(to + d * g); Audio_.ui('move'); };
    const toggle = (i) => {
      if (st.sel.has(i)) st.sel.delete(i);
      else if (st.sel.size < POKER_MAXDRAW) st.sel.add(i);
      else { Audio_.ui('error'); return; }
      st.cursor = i; Audio_.ui('move'); draw();
    };
    const m = this.makeModal(el, { customInput: true, noFocus: true, onBack: leave });
    m.poker = st; m.pokerAct = doAct; m.pokerTo = (v) => { to = v; showTo(); }; m.game = () => E;
    let last = -1, dev = Input.device;
    m.update = (dt) => {
      const I = Input; let dirty = false;
      if (F.fit(cloth)) { layout(); draw(true); }
      if (dev !== I.device) { dev = I.device; dirty = true; }
      for (const s of st.seats) if (s.sayT > 0 && (s.sayT -= dt) <= 0) dirty = true;
      const cur = E.toAct(st), sp = dt * Poker.speed * fast;
      // sıra oyuncuya geçti: makul bir artırma önerisi
      if (cur === 0 && last !== 0 && E === Holdem) { const R = Holdem.range(st, st.seats[0]); if (R) { const g = Holdem.step(st); to = clamp(Math.round((st.phase === 'pre' ? st.cur * 3 : potTo(0.5)) / g) * g, R.min, R.max); dirty = true; } }
      last = cur;
      if (cur > 0 && (st.wait -= sp) <= 0) { E.aiAct(st); dirty = true; }
      else if (E === Holdem && st.runout && (st.wait -= sp) <= 0) { Holdem.tick(st); st.wait = 1.35; dirty = true; }
      else if (st.phase === 'draw' && st.seats[0].folded) { Poker.drawAll(st, []); dirty = true; }
      if (m.born >= this.frame - 1 || this.top() !== m) { if (dirty) draw(); return; }
      if (I.pressed('back')) { leave(); return; }
      if (st.phase === 'idle') {
        if (I.nav('left', dt)) ante(-1);
        if (I.nav('right', dt)) ante(1);
        if (I.pressed('confirm')) { deal(); return; }
      } else if (st.phase === 'draw' && !st.seats[0].folded) {
        if (I.nav('left', dt)) { st.cursor = (st.cursor + 4) % 5; dirty = true; }
        if (I.nav('right', dt)) { st.cursor = (st.cursor + 1) % 5; dirty = true; }
        if (I.pressed('confirm')) { toggle(st.cursor); return; }
        if (I.pressed('alt')) { doAct('draw'); return; }
      } else if (E.toAct(st) === 0) {
        if (E === Holdem) { if (I.nav('left', dt)) nudge(-1); if (I.nav('right', dt)) nudge(1); }
        if (I.pressed('confirm')) { doAct('call'); return; }
        if (I.pressed('alt')) { doAct('raise'); return; }
        if (I.pressed('alt2')) { doAct('fold'); return; }
      } else if (I.pressed('confirm')) fast = 5;
      if (dirty) draw();
    };
    el.addEventListener('click', (e) => {
      const v = e.target.closest('[data-v]'); if (v) { pickVar(v.dataset.v); return; }
      const bs = e.target.closest('[data-n]'); if (bs) { if (st.phase === 'idle') ante(+bs.dataset.n); else nudge(+bs.dataset.n); return; }
      const btn = e.target.closest('[data-a]'); if (btn) { doAct(btn.dataset.a); return; }
      const slot = e.target.closest('.pk-slot.pickable'); if (slot) { toggle(+slot.dataset.i); return; }
      if (e.target.closest('.gt-felt')) { if (st.phase !== 'idle' && E.toAct(st) !== 0 && st.phase !== 'draw') fast = 5; }
    });
    this.push(m);
    F.fit(cloth); if (!F.w) { F.w = 800; F.h = 420; } layout(); draw(true);
  },
});
