'use strict';
/* ==========================================================
   FRONTIER'S END — yirmi bir (js/cards.js'teki masada)
   - Dört deste. Krupiye 17'de durur; iki kartla 21 bahsin bir buçuk katını öder. İkiye katlama, çiftleri bölme (en çok dört el,
     bölünen aslara birer kart), krupiyenin açık kartı assa sigorta (2'ye 1).
   - Bahis fişlere dokunarak konur; el bitince aynı bahis masada kalır (bir tuşla yeniden dağıtılır). Masanın sınırı yere göre.
   - Tutarlar sent. Kumarbaz yeteneği: 12'nin altındaki başlangıç elinde ikinci kart bazen yenilenir.
   ========================================================== */
const BJ_LIMITS = { saloon: [[5, 25, 100], 500], cantina: [[5, 25, 100], 500], gambling: [[25, 100, 500], 2500], club: [[100, 500, 2500, 10000], 50000] };   // fişler, en yüksek bahis
const BJ_HANDS = 4;

const BJ = {
  speed: 1,
  /* elin değeri: [toplam, as 11 sayılıyor mu] */
  val(h) { let v = 0, a = 0; for (const c of h) { v += c.r === 1 ? 11 : Math.min(10, c.r); if (c.r === 1) a++; } while (v > 21 && a) { v -= 10; a--; } return [v, a > 0]; },
  natural: h => h.length === 2 && BJ.val(h)[0] === 21,
  text(h, end) { const [v, soft] = BJ.val(h); return soft && v < 21 && h.length > 1 && !end ? `${v - 10}/${v}` : `${v}`; },
  /* Bir elin bahis dışında getirisi (sent): krupiyenin eline karşı */
  result(hand, dealer, split) {
    const p = BJ.val(hand.c)[0], d = BJ.val(dealer)[0], pn = !split && BJ.natural(hand.c), dn = BJ.natural(dealer);
    if (p > 21) return [-hand.bet, 'bust'];
    if (pn && !dn) return [Math.floor(hand.bet * 1.5), 'bj'];
    if (dn && !pn) return [-hand.bet, 'lose'];
    return d > 21 || p > d ? [hand.bet, 'win'] : p === d ? [0, 'push'] : [-hand.bet, 'lose'];
  },
};

Object.assign(UI, {
  openBlackjack(b) {
    const P = G.player, [chips, max] = BJ_LIMITS[b && b.type] || BJ_LIMITS.saloon, cash = () => Math.floor(P.money * 100 + 1e-6), pay = (c) => { P.money = Math.round(P.money * 100 + c) / 100; };
    const st = { phase: 'bet', bet: Math.min(chips[1], cash()) >= chips[0] ? Math.floor(Math.min(chips[1], cash()) / 5) * 5 : 0, deck: [], hands: [], cur: 0, dh: [], hide: true, ins: 0, wait: 0, msg: '', net: 0, no: 0 };
    const el = this.gameTable('blackjack', Tr('Yirmi Bir')), felt = el.querySelector('.gt-felt'), bar = el.querySelector('.gt-bar');
    felt.insertAdjacentHTML('beforeend', '<div class="bj-dv bj-v"></div><div class="bj-ps"></div><div class="gt-msg"></div><canvas class="bj-tx"></canvas>');
    const F = new Felt(felt), $ = (s) => felt.querySelector(s), key = Cards.key, dv = $('.bj-dv'), ps = $('.bj-ps'), msg = $('.gt-msg');
    const cloth = { col: '#2c5a4a', art: (g, w, h, sm) => {
      const r = w * 0.62, cy = -r + h * (sm ? 0.49 : 0.47), z = sm ? 15 : 25;
      g.strokeStyle = 'rgba(236,204,122,0.3)'; g.lineWidth = sm ? 1 : 1.6; for (const d of [-z * 0.95, z * 0.95]) { g.beginPath(); g.arc(w / 2, cy, r + d, Math.PI * 0.27, Math.PI * 0.73); g.stroke(); }
    } };
    let L, sig = '', sigP = '';
    const layout = () => {
      const W = F.w, H = F.h, sm = H < 420, w = Math.min(H * 0.235, W * 0.125);
      L = { W, H, sm, w, dy: w * 0.7 + (sm ? 19 : 38), py: H - w * 0.7 - (sm ? 17 : 38) };
      F.from = { x: W - (sm ? 30 : 70), y: sm ? 24 : 50 };
      // çuhadaki yazı ayrı katmandadır: ileti çıkınca söner
      const tx = $('.bj-tx'), q = Math.min(2, window.devicePixelRatio || 1), g = tx.getContext('2d'), R = W * 0.62; tx.width = W * q; tx.height = H * q; g.scale(q, q);
      Cards.arc(g, Tr('Yirmi bir üçe iki öder'), W / 2, -R + H * (sm ? 0.49 : 0.47), R, sm ? 15 : 25, 'rgba(236,204,122,0.45)');
      felt.style.setProperty('--cm', w + 'px'); felt.style.setProperty('--mt', H * (sm ? 0.49 : 0.47) + 'px'); felt.style.setProperty('--mw', '80%');
    };
    const handX = (i) => { const n = Math.max(1, st.hands.length); return L.W * (n === 1 ? 0.5 : 0.5 + (i - (n - 1) / 2) * Math.min(0.25, 0.86 / n)); };
    const act = (i) => st.phase === 'play' && st.cur === i;
    const cards = (still) => {
      const out = [], w = L.w, n = st.hands.length;
      const row = (h, x, y, k, o) => { const step = h.length < 3 ? (n > 2 && k !== 'd' ? 0.45 : 0.62) : Math.min(0.5, (n > 1 && k !== 'd' ? Math.min(L.W * 0.86 / n - 6, w * 2) - w : w * 3) / w / (h.length - 1)); h.forEach((c, j) => out.push({ k: c.id, c, up: !(k === 'd' && j === 1 && st.hide), x: x + (j - (h.length - 1) / 2) * w * step, y, w, r: (hash2(c.id, 7, 3) - 0.5) * 2.4, z: 10 + j, d: c.d || 0, ...o })); };
      row(st.dh, L.W / 2, L.dy, 'd', {});
      st.hands.forEach((h, i) => row(h.c, handX(i), L.py - (act(i) && n > 1 ? L.w * 0.08 : 0), i, { cls: (st.phase === 'play' && !act(i) ? 'dim ' : '') + (h.res && h.res[0] > 0 ? 'lit' : h.res && h.res[0] < 0 ? 'dim' : '') }));
      F.put(out, still);
    };
    const B = (a, t, c = '', dis) => `<button type="button" class="pk-b ${c}" data-a="${a}"${dis ? ' disabled' : ''}>${t}</button>`;
    const can = { dbl: () => { const h = st.hands[st.cur]; return h && h.c.length === 2 && !h.ace && cash() >= h.bet; }, split: () => { const h = st.hands[st.cur]; return h && h.c.length === 2 && Math.min(10, h.c[0].r) === Math.min(10, h.c[1].r) && st.hands.length < BJ_HANDS && !h.ace && cash() >= h.bet; } };
    const barHtml = () => {
      if (st.phase === 'bet') return `<div class="bj-chips">${chips.map((c, i) => `<button type="button" class="bj-chip" data-chip="${c}" aria-label="+${Cards.money(c)}"${st.bet + c > Math.min(max, cash()) ? ' disabled' : ''}>${Cards.chip(CHIPS.indexOf(c))}</button>`).join('')}</div><span class="bj-bet"><small>${Tr('Bahis')}</small><b>${Cards.money(st.bet)}</b></span>${B('clear', Tr('Temizle'), '', !st.bet)}${B('deal', key('confirm') + Tr('Dağıt'), 'pref big', !st.bet)}`;
      if (st.phase === 'ins') return B('noins', key('confirm') + Tr('Sigortasız Devam'), 'pref') + B('ins', key('alt') + Tr`Sigorta (${Cards.money(Math.floor(st.hands[0].bet / 2))})`);
      if (st.phase === 'play') return B('hit', key('confirm') + Tr('Kart Çek'), 'pref') + B('stand', key('alt') + Tr('Dur')) + B('dbl', key('alt2') + Tr('İkiye Katla'), '', !can.dbl()) + (can.split() ? B('split', key('up') + Tr('Böl'), 'hot') : '');
      return '';
    };
    const RES = { bust: Tr('Battın'), bj: Tr('Yirmi bir!'), win: Tr('Kazandın'), lose: Tr('Kaybettin'), push: Tr('Berabere') };
    const draw = (still) => {
      const d = st.dh.length ? (st.hide ? BJ.text(st.dh.slice(0, 1)) : BJ.text(st.dh, true)) : '';
      this.setT(dv, d); dv.style.cssText = `left:${L.W / 2 - L.w * (st.dh.length < 3 ? 0.95 : 0.6 + Math.min(1.5, (st.dh.length - 1) * 0.25)) - (L.sm ? 22 : 34)}px;top:${L.dy}px;display:${d ? '' : 'none'}`;
      const p = st.hands.map((h, i) => {
        const t = h.res ? RES[h.res[1]] + (h.res[0] > 0 ? ` +${Cards.money(h.res[0])}` : '') : '', hw = L.w * (h.c.length < 3 ? 0.9 : 1.1), one = st.hands.length === 1;
        return `<div class="bj-h ${one ? 'one' : ''} ${act(i) ? 'on' : ''} ${h.res ? (h.res[0] > 0 ? 'won' : h.res[0] < 0 ? 'lost' : '') : ''}" style="${one ? `left:${L.W / 2 - L.w * (h.c.length < 3 ? 0.95 : 0.6 + Math.min(1.5, (h.c.length - 1) * 0.25)) - (L.sm ? 22 : 34)}px;top:${L.py}px;--rx:${L.w * (h.c.length < 3 ? 1.9 : 1.2 + Math.min(3, (h.c.length - 1) * 0.5)) + (L.sm ? 34 : 54)}px` : `left:${handX(i)}px;top:${L.py - L.w * 0.7}px`}"><span class="bj-v">${BJ.text(h.c, h.res)}</span>${t ? `<em>${t}</em>` : ''}</div><div class="pk-bet" style="left:${one ? L.W / 2 - L.w * 2.2 - (L.sm ? 34 : 60) : handX(i) + hw * 0.15}px;top:${one ? L.py : L.H - (L.sm ? 17 : 30)}px">${Cards.pile(h.bet, L.sm ? 6 : 9)}<b>${Cards.money(h.bet)}</b></div>`;
      }).join('') || (st.bet ? `<div class="pk-bet bj-set" style="left:${L.W / 2}px;top:${L.py}px">${Cards.pile(st.bet, 12)}<b>${Cards.money(st.bet)}</b></div>` : '');
      if (p !== sigP) { sigP = p; ps.innerHTML = p; }
      this.setT(msg, st.msg); msg.className = 'gt-msg' + (st.net > 0 ? ' won' : ' end');
      this.setT(el.querySelector('.gt-cash'), fmtMoney(P.money));
      const h = barHtml(); if (h !== sig) { sig = h; bar.innerHTML = h; }
      cards(still);
    };
    const take = (h, d = 0) => { if (!st.deck.length) st.deck = Cards.deck(4); const c = st.deck.pop(); c.id = ++st.no; c.d = d; h.push(c); return c; };
    const pile = (i) => ({ x: handX(i), y: L.py }), bank = () => ({ x: L.W / 2, y: -20 });
    const put = (c, i) => { pay(-c); F.chips({ x: L.W / 2, y: L.H + 10 }, pile(i), c); };
    const deal = () => {
      if (st.phase !== 'bet' || st.wait > 0) return;
      if (st.bet > cash() || !st.bet) { this.feed(Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return; }
      if (st.deck.length < 52) st.deck = Cards.deck(4);
      Object.assign(st, { hands: [{ c: [], bet: st.bet }], dh: [], cur: 0, hide: true, ins: 0, msg: '', net: 0 });
      sigP = ''; put(st.bet, 0); const h = st.hands[0];
      take(h.c, 0); take(st.dh, 170); take(h.c, 340);
      if (G.hasPerk('gambler') && BJ.val(h.c)[0] < 12 && chance(0.25)) { h.c.pop(); take(h.c, 340); }
      take(st.dh, 510);
      G.advanceClock(2); Audio_.ui('pick');
      st.phase = 'deal'; st.wait = 0.95; draw();
    };
    /* dağıtım bitti: sigorta sorusu, krupiyenin ya da oyuncunun iki kartla yirmi biri */
    const opened = () => {
      const h = st.hands[0];
      if (st.dh[0].r === 1 && !BJ.natural(h.c) && cash() >= Math.floor(h.bet / 2) && h.bet >= 10) { st.phase = 'ins'; st.msg = Tr('Krupiyede as var.'); draw(); return; }
      peek();
    };
    const peek = () => {
      const h = st.hands[0]; st.msg = '';
      if (BJ.natural(st.dh)) { finish(); return; }
      if (st.ins) { st.msg = Tr('Krupiyede yirmi bir yok.'); }
      if (BJ.natural(h.c)) { finish(); return; }
      st.phase = 'play'; draw();
    };
    const nextHand = () => {
      const i = st.hands.findIndex((h, k) => k > st.cur && !h.done);
      if (i >= 0) { st.cur = i; if (st.hands[i].ace || BJ.val(st.hands[i].c)[0] === 21) { st.hands[i].done = true; nextHand(); return; } draw(); return; }
      // bütün eller battıysa krupiye kart çekmez
      if (st.hands.every(h => BJ.val(h.c)[0] > 21)) { st.wait = 0; finish(); return; }
      st.phase = 'dealer'; st.hide = false; st.wait = 0.75; draw();
    };
    const finish = () => {
      st.hide = false; let net = 0;
      for (const h of st.hands) { h.res = BJ.result(h, st.dh, st.hands.length > 1 || h.split); net += h.res[0]; if (h.res[0] > -h.bet) { pay(h.bet + h.res[0]); F.chips(bank(), pile(st.hands.indexOf(h)), Math.max(5, h.res[0]), 260); } else F.chips(pile(st.hands.indexOf(h)), bank(), h.bet, 260); }
      if (st.ins) { if (BJ.natural(st.dh)) { pay(st.ins * 3); net += st.ins * 2; st.msg = Tr`Sigorta ödedi: ${Cards.money(st.ins * 2)}`; } else net -= st.ins; }
      st.net = net; st.phase = 'bet'; st.wait = 0.45;
      if (!st.msg || !st.ins) st.msg = st.hands.length > 1 ? (net > 0 ? Tr`Toplam +${Cards.money(net)}` : net < 0 ? Tr`Toplam −${Cards.money(-net)}` : Tr('Berabere.')) : '';
      if (net > 0) { G.stat('bjWins', 1); Audio_.ui('cash'); } else if (net < 0) G.qEvent('gambleLost');
      if (st.bet > cash()) st.bet = Math.floor(cash() / 5) * 5;
      draw();
    };
    const doAct = (a, v) => {
      if (a === 'leave') { leave(); return; }
      if (st.phase === 'bet') {
        if (a === 'chip') { const c = Math.min(max, cash(), st.bet + v); if (c <= st.bet) { Audio_.ui('error'); return; } if (st.hands.length) clearTable(); F.chips({ x: L.W * 0.7, y: L.H + 20 }, { x: L.W / 2, y: L.py }, v); st.bet = Math.floor(c / 5) * 5; draw(); }
        else if (a === 'n') { const S = steps(), i = S.findIndex(x => x >= st.bet), k = clamp((i < 0 ? S.length - 1 : i) + v, 0, S.length - 1); if (S[k] <= cash()) { if (st.hands.length) clearTable(); st.bet = S[k]; Audio_.play('chip'); draw(); } }
        else if (a === 'clear') { clearTable(); st.bet = 0; Audio_.ui('move'); draw(); }
        else if (a === 'deal') deal();
        return;
      }
      if (st.wait > 0) return;
      if (st.phase === 'ins') { if (a === 'ins') { st.ins = Math.floor(st.hands[0].bet / 2); put(st.ins, 0); } else if (a !== 'noins') return; peek(); return; }
      if (st.phase !== 'play') return;
      const h = st.hands[st.cur]; st.msg = '';
      if (a === 'hit') { take(h.c); if (BJ.val(h.c)[0] >= 21) { h.done = true; draw(); st.wait = BJ.val(h.c)[0] > 21 ? 0.5 : 0.35; st.then = nextHand; } else draw(); }
      else if (a === 'stand') { h.done = true; Audio_.ui('pick'); nextHand(); }
      else if (a === 'dbl' && can.dbl()) { put(h.bet, st.cur); h.bet *= 2; h.done = true; take(h.c); draw(); st.wait = 0.55; st.then = nextHand; }
      else if (a === 'split' && can.split()) {
        put(h.bet, st.cur); const n = { c: [h.c.pop()], bet: h.bet, split: true }; h.split = true; st.hands.splice(st.cur + 1, 0, n);
        const ace = h.c[0].r === 1; take(h.c, 120); take(n.c, 260); n.c[0].d = 0; h.c[0].d = 0; if (ace) h.ace = n.ace = true;
        draw(); if (ace || BJ.val(h.c)[0] === 21) { h.done = true; st.wait = 0.6; st.then = nextHand; }
      } else if (a !== 'leave') Audio_.ui('error');
    };
    const steps = () => { const o = []; for (const k of [1, 2, 3, 5, 10, 20, 50, 100, 200, 500]) { const c = k * chips[0]; if (c <= max) o.push(c); } if (o[o.length - 1] !== max) o.push(max); return o; };
    const clearTable = () => { st.hands = []; st.dh = []; st.msg = ''; st.net = 0; };
    /* el sürerken kalkılırsa kalan eller olduğu gibi durur ve krupiye oynar */
    const leave = () => {
      if (st.phase !== 'bet') { st.then = null; st.hide = false; if (!st.hands.every(h => BJ.val(h.c)[0] > 21) && !BJ.natural(st.dh) && !BJ.natural(st.hands[0].c)) while (BJ.val(st.dh)[0] < 17) take(st.dh); finish(); this.feed(st.net > 0 ? Tr`Kazandın: ${Cards.money(st.net)}` : st.net < 0 ? Tr`Kaybettin: ${Cards.money(-st.net)}` : Tr('Berabere.')); }
      this.pop(m);
    };
    const m = this.makeModal(el, { customInput: true, noFocus: true, onBack: leave });
    m.bj = st; m.bjAct = doAct; let dev = Input.device;
    m.update = (dt) => {
      const I = Input;
      if (F.fit(cloth)) { layout(); sigP = ''; draw(true); }
      if (dev !== I.device) { dev = I.device; draw(true); }
      if (st.wait > 0 && (st.wait -= dt * BJ.speed) <= 0) {
        st.wait = 0; const f = st.then; st.then = null;
        if (f) f(); else if (st.phase === 'deal') opened();
        else if (st.phase === 'dealer') { if (BJ.val(st.dh)[0] < 17) { take(st.dh); st.wait = 0.62; draw(); } else finish(); }
      }
      if (m.born >= this.frame - 1 || this.top() !== m) return;
      if (I.pressed('back')) { leave(); return; }
      if (st.phase === 'bet') { if (I.nav('left', dt)) doAct('n', -1); if (I.nav('right', dt)) doAct('n', 1); if (I.pressed('confirm')) deal(); }
      else if (st.phase === 'ins') { if (I.pressed('confirm')) doAct('noins'); else if (I.pressed('alt')) doAct('ins'); }
      else if (st.phase === 'play') { if (I.pressed('confirm')) doAct('hit'); else if (I.pressed('alt')) doAct('stand'); else if (I.pressed('alt2')) doAct('dbl'); else if (I.pressed('up')) doAct('split'); }
    };
    el.addEventListener('click', (e) => {
      const c = e.target.closest('[data-chip]'); if (c) { doAct('chip', +c.dataset.chip); return; }
      const a = e.target.closest('[data-a]'); if (a) { doAct(a.dataset.a); return; }
      if (st.phase === 'bet' && st.bet && !(st.wait > 0) && e.target.closest('.gt-felt')) deal();
    });
    this.push(m);
    F.fit(cloth); if (!F.w) { F.w = 800; F.h = 420; } layout(); draw(true);
  },
});
