'use strict';
/* ==========================================================
   FRONTIER'S END — Texas Hold'em (js/poker.js'teki masada, aynı rakiplerle)
   - Limitsiz: küçük ve büyük kör, ikişer kapalı kart, flop, turn, river. Herkes elindekinin hepsini koyabilir; yan potlar
     ayrılır, karşılıksız kalan bahis geri döner. Oyuncunun masadaki parası cüzdanıdır (en zengin rakibin parası kadarı oynar).
   - Rakipler kartları görmez: kendi eliyle ortadaki kartlardan yüzlerce rastgele dağıtım dener (equity), artıran rakibe daha
     güçlü eller yakıştırır, kazanma payını bahsin fiyatıyla kıyaslar. Huyları POKER_STYLES (temkinli, gevşek, blöfçü).
   - Birim sent. st.seats[0] oyuncu; koltuk alanları js/poker.js ile ortaktır (hand, folded, contrib, total, act, str, win).
   ========================================================== */
const HOLDEM_BLINDS = [10, 20, 50];
const HOLDEM_CLUB = [100, 250, 500];
const HOLDEM_STREETS = ['pre', 'flop', 'turn', 'river'];

const Holdem = {
  id: 'holdem',
  get speed() { return Poker.speed; },
  name: () => Tr('Texas Hold\'em'),
  antes: b => (b && b.type === 'club' ? HOLDEM_CLUB : HOLDEM_BLINDS),
  minStack: bb => bb * 10,
  step: st => (st.ante >= 100 ? 50 : 5),   // bahsin en küçük artışı

  /* ---------------- el gücü ---------------- */
  /* 5-7 kartın en iyi beşlisi tek sayıda: kategori × 16^5 + eşitlik bozucular (büyük olan kazanır) */
  _c: new Uint8Array(15), _m: new Int32Array(4), _n: new Uint8Array(4),
  score(h, h2) {
    const C = Holdem._c, M = Holdem._m, N = Holdem._n; C.fill(0); M.fill(0); N.fill(0);
    let all = 0;
    for (let p = 0; p < 2; p++) { const H = p ? h2 : h; if (H) for (let i = 0; i < H.length; i++) { const r = H[i].r === 1 ? 14 : H[i].r, s = H[i].s; C[r]++; M[s] |= 1 << r; N[s]++; all |= 1 << r; } }
    const run = (m) => { if (m & 16384) m |= 2; for (let r = 14; r >= 5; r--) if (((m >> (r - 4)) & 31) === 31) return r; return 0; };
    const top = (m, n) => { let v = 0; for (let r = 14; r >= 2 && n; r--) if (m & (1 << r)) { v = v * 16 + r; n--; } while (n-- > 0) v *= 16; return v; };
    let fs = -1; for (let s = 0; s < 4; s++) if (N[s] >= 5) fs = s;
    if (fs >= 0) { const r = run(M[fs]); if (r) return (r === 14 ? 9 : 8) * 1048576 + r * 65536; }
    let q = 0, t = 0, t2 = 0, p1 = 0, p2 = 0;
    for (let r = 14; r >= 2; r--) { const n = C[r]; if (n === 4) q = q || r; else if (n === 3) { if (!t) t = r; else t2 = t2 || r; } else if (n === 2) { if (!p1) p1 = r; else p2 = p2 || r; } }
    if (q) return 7 * 1048576 + q * 65536 + top(all & ~(1 << q), 1) * 4096;
    if (t && (t2 || p1)) return 6 * 1048576 + t * 65536 + Math.max(t2, p1) * 4096;
    if (fs >= 0) return 5 * 1048576 + top(M[fs], 5);
    const sr = run(all); if (sr) return 4 * 1048576 + sr * 65536;
    if (t) return 3 * 1048576 + t * 65536 + top(all & ~(1 << t), 2) * 256;
    if (p2) return 2 * 1048576 + p1 * 65536 + p2 * 4096 + top(all & ~(1 << p1) & ~(1 << p2), 1) * 256;
    if (p1) return 1048576 + p1 * 65536 + top(all & ~(1 << p1), 3) * 16;
    return top(all, 5);
  },
  cat: v => Math.floor(v / 1048576),
  /* Eli kuran beş kart (el gösterirken öne çıkar) */
  best(cs) {
    if (cs.length <= 5) return cs.slice();
    let b = null, bv = -1; const n = cs.length;
    const go = (from, got) => { if (got.length === 5) { const v = Holdem.score(got); if (v > bv) { bv = v; b = got.slice(); } return; } for (let i = from; i <= n - (5 - got.length); i++) { got.push(cs[i]); go(i + 1, got); got.pop(); } };
    go(0, []); return b;
  },
  /* Elin adı: "Döper", "Per" … kart azsa (flop öncesi) çift ya da yüksek kart */
  handName(st, s) { return s.hand.length ? POKER_HANDS()[Holdem.cat(Holdem.score(s.hand, st.board))] : ''; },
  /* Elin kazanma payı (0-1): n rakip, rakiplerin artırma sayısı kadar aday el çekip en iyisini tutar */
  equity(hand, board, foes, sims = 160) {
    const used = new Uint8Array(56), key = c => c.r * 4 + c.s; for (const c of hand) used[key(c)] = 1; for (const c of board) used[key(c)] = 1;
    const D = []; for (let r = 1; r <= 13; r++) for (let s = 0; s < 4; s++) if (!used[r * 4 + s]) D.push({ r, s });
    const hole = (a, b) => { const x = a.r === 1 ? 14 : a.r, y = b.r === 1 ? 14 : b.r; return Math.max(x, y) * 1.6 + Math.min(x, y) + (x === y ? 16 + x : 0) + (a.s === b.s ? 3 : 0) - Math.min(5, Math.abs(x - y)); };
    let win = 0; const need = 5 - board.length;
    for (let k = 0; k < sims; k++) {
      let n = D.length; const take = () => { const i = Math.floor(Math.random() * n--), c = D[i]; D[i] = D[n]; D[n] = c; return c; };
      const opp = foes.map(a => {
        let bh = null, bv = -1;
        for (let t = 0; t <= Math.min(3, a); t++) { const h = [take(), take()], v = board.length ? Holdem.score(h, board) : hole(h[0], h[1]); if (v > bv) { bv = v; bh = h; } }
        return bh;
      });
      const full = board.slice(); for (let i = 0; i < need; i++) full.push(take());
      const me = Holdem.score(hand, full); let tie = 1, lose = false;
      for (const h of opp) { const v = Holdem.score(h, full); if (v > me) { lose = true; break; } if (v === me) tie++; }
      if (!lose) win += 1 / tie;
    }
    return win / sims;
  },

  /* ---------------- bir elin akışı ---------------- */
  stack: (st, s) => (s.me ? st.mine : s.o.stack),
  deal(st) {
    st.deck = Cards.deck(); st.board = []; st.pot = 0; st.reveal = false; st.msg = ''; st.winners = []; st.lastPot = 0; st.runout = false;
    const cash = Math.floor(G.player.money * 100 + 1e-6);
    for (const s of st.seats) {
      Object.assign(s, { hand: [], folded: false, contrib: 0, total: 0, act: '', allin: false, agg: 0, bluff: false, say: '', sayT: 0, win: false, best: null, tell: '' });
      s.out = !s.me && s.o.stack < st.ante; if (s.out) s.folded = true;
    }
    st.mine = Math.min(cash, Math.max(...st.seats.filter(s => !s.me && !s.out).map(s => s.o.stack)));   // en zengin rakibin parası kadarı oynar
    const n = st.seats.length, live = i => !st.seats[i].folded, after = i => { do i = (i + 1) % n; while (!live(i)); return i; };
    st.btn = after(st.btn);
    const heads = Holdem.live(st).length === 2, sb = heads ? st.btn : after(st.btn), bb = after(sb);
    Holdem.put(st, st.seats[sb], Math.round(st.ante / 10) * 5); Holdem.put(st, st.seats[bb], st.ante);
    st.seats[sb].act = Tr('Küçük kör'); st.seats[bb].act = Tr('Büyük kör'); st.sb = sb; st.bb = bb;
    for (let k = 0; k < 2; k++) for (let j = 1; j <= n; j++) { const s = st.seats[(st.btn + j) % n]; if (!s.folded) s.hand.push(st.deck.pop()); }
    st.phase = 'pre'; st.cur = st.ante; st.minR = st.ante; st.raises = 1;
    st.pending = Holdem.order(st, bb);
    st.wait = 1.1;
    Holdem.read(st);
    if (!st.pending.length) Holdem.next(st);
  },
  put(st, s, c) {
    c = Math.min(c, Holdem.stack(st, s)); if (c <= 0) return 0;
    if (s.me) { G.player.money = Math.round(G.player.money * 100 - c) / 100; st.mine -= c; } else s.o.stack -= c;
    s.contrib += c; s.total += c; st.pot += c; if (Holdem.stack(st, s) <= 0) s.allin = true;
    Poker.fly(st, st.seats.indexOf(s), c, false);
    return c;
  },
  live: st => st.seats.filter(s => !s.folded),
  /* i'den sonraki oturanlar, konuşabilenler (i sonda: büyük körün söz hakkı) */
  order(st, i) { const n = st.seats.length, out = []; for (let k = 1; k <= n; k++) { const j = (i + k) % n, s = st.seats[j]; if (!s.folded && !s.allin) out.push(j); } return out; },
  betting: st => HOLDEM_STREETS.includes(st.phase) && !st.runout,
  toAct: st => (Holdem.betting(st) && st.pending.length ? st.pending[0] : -1),
  toCall: (st, s) => Math.min(Math.max(0, st.cur - s.contrib), Holdem.stack(st, s)),
  /* Artırmanın sınırları (turdaki toplam bahis olarak): en az, en çok; artıramıyorsa null */
  range(st, s) {
    const max = s.contrib + Holdem.stack(st, s);
    if (max <= st.cur || !st.seats.some(x => x !== s && !x.folded && !x.allin)) return null;
    const cap = Math.max(...st.seats.filter(x => x !== s && !x.folded).map(x => x.contrib + Holdem.stack(st, x)));   // rakiplerin karşılayabileceğinden fazlası boşa
    const hi = Math.min(max, Math.max(cap, st.cur + st.minR));
    return { min: Math.min(st.cur + st.minR, hi), max: hi };
  },
  act(st, i, kind, to) {
    const s = st.seats[i]; if (Holdem.toAct(st) !== i) return false;
    if (kind === 'fold') { Holdem.fold(st, i); return true; }
    const R = kind === 'raise' ? Holdem.range(st, s) : null;
    st.pending.shift();
    if (R) {
      const t = clamp(Math.round(to || R.min), R.min, R.max), open = st.cur === 0;
      Holdem.put(st, s, t - s.contrib);
      st.minR = Math.max(st.minR, t - st.cur); st.cur = t; st.raises++; s.agg++;
      s.act = s.allin ? Tr('Hepsi!') : open ? Tr`Bahis ${fmtMoney(t / 100)}` : Tr`Artırdı: ${fmtMoney(t / 100)}`;
      st.pending = Holdem.order(st, i).filter(j => j !== i);
    } else {
      const c = Holdem.put(st, s, st.cur - s.contrib);
      s.act = s.allin ? Tr('Hepsi!') : c ? Tr('Gördü') : Tr('Pas');
    }
    Holdem.next(st);
    return true;
  },
  fold(st, i) {
    const s = st.seats[i]; if (s.folded) return;
    s.folded = true; s.act = Tr('Çekildi'); st.pending = st.pending.filter(j => j !== i);
    Holdem.next(st);
  },
  next(st) {
    st.wait = rnd(0.5, 0.95);
    if (Holdem.live(st).length === 1) { Holdem.finish(st); return; }
    if (st.pending.length) {
      // tek kişi kaldı ve ona düşen bahis yok: konuşacak bir şey yok
      const s = st.seats[st.pending[0]]; if (st.pending.length > 1 || st.cur > s.contrib || Holdem.order(st, 0).length > 1) return;
      st.pending = [];
    }
    Holdem.street(st);
  },
  /* Bahis turu bitti: sıradaki kartlar açılır; konuşacak kimse yoksa eller açılıp kalan kartlar sırayla gelir */
  street(st) {
    if (st.phase === 'river') { Holdem.finish(st); return; }
    st.phase = HOLDEM_STREETS[HOLDEM_STREETS.indexOf(st.phase) + 1];
    st.deck.pop(); st.board.push(...st.deck.splice(-(st.phase === 'flop' ? 3 : 1)));
    st.cur = 0; st.minR = st.ante; st.raises = 0;
    for (const s of st.seats) { s.contrib = 0; if (!s.folded && !s.allin) s.act = ''; }
    st.pending = Holdem.order(st, st.btn);
    if (st.pending.length <= 1) { st.runout = st.reveal = true; st.pending = []; st.wait = 1.5; } else { st.wait = 1.0; Holdem.read(st); }
  },
  /* Rakiplerin elini tartması ve yüzü */
  read(st) {
    for (const s of st.seats) if (!s.me && !s.folded) {
      const foes = st.seats.filter(x => x !== s && !x.folded), n = foes.length;
      const eq = Holdem.equity(s.hand, st.board, foes.map(() => 0), 90), fair = 1 / (n + 1);
      s.str = clamp(0.35 + (eq - fair) / (1 - fair) * 0.7, 0, 1);
      if (st.phase === 'pre' || !s.bluff) s.bluff = s.str < 0.34 && chance(POKER_STYLES[s.o.style].bluff);
      Poker.tell(s);
    }
  },
  aiAct(st) {
    const i = Holdem.toAct(st); if (i < 0 || st.seats[i].me) return false;
    const s = st.seats[i], y = POKER_STYLES[s.o.style], tc = Holdem.toCall(st, s), R = Holdem.range(st, s), have = Holdem.stack(st, s);
    const foes = st.seats.filter(x => x !== s && !x.folded), n = foes.length;
    // oyuncu her eli yükseltiyorsa artırması daha az ciddiye alınır
    const loose = st.table && st.table.hands > 5 ? st.table.push / st.table.hands : 0;
    // salondakiler acemi: elini fazla beğenir, bırakmayı sevmez; kulüptekiler hesabı bilir
    const soft = st.ante >= 100 ? 0.03 : 0.1;
    const eq = Holdem.equity(s.hand, st.board, foes.map(x => (x.agg ? (x.me && loose > 0.45 ? 0 : x.agg) : 0))) + rnd(-0.03 - soft * 0.8, 0.03 + soft * 0.9);
    const fair = 1 / (n + 1), rel = (eq - fair) / (1 - fair), odds = tc / (st.pot + tc), pre = st.phase === 'pre', big = tc / Math.max(1, have + s.contrib);
    const want = 0.27 + y.tight * 0.6 - y.aggr * 0.8 + Math.max(0, st.raises - (pre ? 1 : 0)) * 0.13;   // değer için artırma eşiği
    const size = (k) => { const st5 = Holdem.step(st), base = st.cur ? st.cur + (st.pot + tc) * k : st.pot * k; const t = Math.round(base / st5) * st5; return R ? (t > R.max * 0.72 ? R.max : clamp(t, R.min, R.max)) : 0; };
    const preTo = () => clamp(st.cur * (st.raises > 1 ? 2.7 : 2.5 + rndi(0, 2) * 0.5), R.min, R.max);
    let kind = 'call', to = 0;
    if (!tc) {
      if (R && rel > want && !chance(rel > 0.8 ? 0.22 : 0.1)) { kind = 'raise'; to = pre ? preTo() : size(rnd(0.45, 0.85)); }
      else if (R && !pre && (s.bluff || (rel > -0.1 && chance(y.aggr * 0.5))) && st.raises === 0 && chance(0.7)) { kind = 'raise'; to = size(rnd(0.45, 0.7)); }
    } else if (R && rel > want + 0.1 + big * 0.2 && !chance(0.15)) { kind = 'raise'; to = pre ? preTo() : size(rnd(0.55, 0.95)); }
    else if (R && s.bluff && st.raises <= 1 && big < 0.2 && chance(0.4)) { kind = 'raise'; to = pre ? preTo() : size(0.6); }
    else if (eq < odds + 0.02 - soft + y.tight * 0.35 + big * (0.05 + soft * 0.4) - (pre && tc <= st.ante ? 0.05 : 0)) kind = 'fold';
    if (kind === 'fold' && chance(0.2)) Poker.say(s, 'fold');
    if (kind === 'raise' && chance(0.28)) Poker.say(s, 'raise');
    Holdem.act(st, i, kind, to);
    return true;
  },
  /* Konuşacak kimse yokken kartları açan zamanlayıcı (arayüz ve runOut çağırır) */
  tick(st) { if (st.runout && st.phase !== 'idle') { Holdem.street(st); return true; } return false; },
  finish(st) {
    const live = Holdem.live(st), S = st.seats;
    // karşılığı olmayan fazla bahis sahibine döner
    const T = S.map(s => s.total).sort((a, b) => b - a), over = S.find(s => s.total === T[0]);
    if (T[0] > T[1]) { const c = T[0] - T[1]; over.total -= c; over.contrib = Math.max(0, over.contrib - c); st.pot -= c; if (over.me) { G.player.money = Math.round(G.player.money * 100 + c) / 100; st.mine += c; } else over.o.stack += c; }
    const pot = st.pot; st.pot = 0; st.lastPot = pot; let main = null;
    if (live.length > 1) { st.reveal = true; for (const s of live) { s.ev = Holdem.score(s.hand, st.board); s.best = Holdem.best([...s.hand, ...st.board]); } }
    for (const s of S) s.got = 0;
    let prev = 0;
    for (const lv of [...new Set(live.map(s => s.total))].sort((a, b) => a - b)) {
      let sum = 0; for (const s of S) sum += Math.max(0, Math.min(s.total, lv) - prev);
      if (lv === Math.max(...live.map(s => s.total))) for (const s of S) sum += Math.max(0, s.total - lv);   // çekilenlerin fazlası son pota
      const el = live.filter(s => s.total >= lv); let win = el;
      if (live.length > 1) { const m = Math.max(...el.map(s => s.ev)); win = el.filter(s => s.ev === m); }
      const share = Math.floor(sum / win.length); let rest = sum - share * win.length;
      for (const s of win) { s.got += share + rest; rest = 0; }
      main = main || win; prev = lv;
    }
    const W = S.filter(s => s.got > 0);
    for (const s of W) { if (s.me) { G.player.money = Math.round(G.player.money * 100 + s.got) / 100; st.mine += s.got; } else s.o.stack += s.got; s.win = true; Poker.fly(st, S.indexOf(s), s.got, true); }
    const me = S[0], name = st.reveal ? POKER_HANDS()[Holdem.cat(main[0].ev)] : '', who = main.map(s => (s.me ? Tr('Sen') : s.name)).join(', ');
    st.msg = main.length > 1 ? Tr`Pot bölündü: ${who} (${name})`
      : me.got ? (st.reveal ? Tr`Kazandın! ${fmtMoney(me.got / 100)} · ${POKER_HANDS()[Holdem.cat(me.ev)]}` : Tr`Herkes çekildi. ${fmtMoney(me.got / 100)} senin.`)
      : (st.reveal ? Tr`${who} kazandı · ${name}` : Tr`${who} potu aldı.`);
    if (me.got > me.total) { G.stat('pokerWins', 1); Audio_.ui('cash'); }
    else if (!me.got) { if (me.total > st.ante) G.qEvent('gambleLost'); const w = main.find(s => !s.me); if (w && chance(0.4)) Poker.say(w, 'win'); }
    st.phase = 'idle'; st.pending = []; st.runout = false;
  },
  runOut(st) { for (let n = 0; n < 200 && st.phase !== 'idle'; n++) if (!Holdem.tick(st) && !Holdem.aiAct(st)) break; },
};
