'use strict';
/* ==========================================================
   FRONTIER'S END — suç anında akıl (G nesnesine eklenir)
   js/npccrime.js sahneyi oynatır, burası karar verir. Her düğümde
   seçenekler tartılır (js/npcwill.js wilPick):
   - suçlu: gören varsa bekler, masum rolü yapar, taş atıp dikkat
     dağıtır, başka kapıya bakar, vazgeçer ya da göze alır. Peşine
     takılanı fark eder: atlatır, döner sorar, pusu kurar, ortak eder.
     Kaçarken saklanır, üstünü değiştirip kalabalığa karışır, bağlı
     ata atlar, yükü bırakır, teslim olur. Kendi cinayetini kendi
     ihbar eden de çıkar.
   - kurban: verir, kaçar, blöf yapar, dövüşür; arkasından yaklaşanı
     duyabilir.
   - gören: bağırır, kanuna koşar, araya girer, saklanıp susar, parayla
     anlatır, suçludan sus payı alır.
   - kanun: yalnız gördüğünü kovalar; gözden kaybederse son gördüğü
     yere gider, saklanılacak yerlere bakar, oyuncuya sorar, öbürü
     çıkışı tutar; kim olduğunu biliyorsa evinde bekler.
   C.fx = { düğüm: seçenek } testler ve panel içindir.
   ========================================================== */
const CM = { TAIL: 5.5, CASE: 7 };
const CM_COATS = ['#5a4632', '#3f4a58', '#6a5a3c', '#4a3a44', '#41503f', '#7a6a52'];

const CrimeMind = {
  cmThink(C, q, L, e = C.e) {
    const f = C.fx && C.fx[q], o = (f && L.find(x => x && x.k === f)) || this.wilPick(e, L, q); if (!o) return null;
    if (f) e.mind = { q, k: o.k, why: o.why || '', wild: 0, L: [], t: this.t }; (C.log || (C.log = [])).push(q + ':' + o.k); if (C.log.length > 60) C.log.shift(); return o;
  },
  cmCops(C) { return this.ents.filter(o => o.nc && o.nc.r === 'cop' && o.nc.C === C && !o.dead && !o.remove); },
  cmNear(C) { let b = null, bd = 1e12; for (const o of this.cmCops(C)) { const d = dist2(o.x, o.y, C.e.x, C.e.y); if (d < bd) { bd = d; b = o; } } return b ? [b, Math.sqrt(bd)] : [null, 1e6]; },
  /* gözden ırak köşe: bakanların görmediği, duvara yakın, lambadan uzak, ulaşılır bir yer */
  cmHide(e, from, r = 230, r0 = 46) {
    const W = this.world, lamps = this.hour >= 19 || this.hour < 6 ? W.lightsIn(e.x - r - 60, e.y - r - 60, e.x + r + 60, e.y + r + 60).filter(l => l.type === 'lamp').map(l => [l.x, l.y]) : []; let best = null;
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * TAU, d = r0 + Math.random() * (r - r0), x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d; if (W.blocked(x, y, 5) || W.indoorPx(x, y) || W.isWaterPx(x, y)) continue;
      if (from.some(o => this.los(o.x, o.y, x, y))) continue; let s = -d * 0.5; for (const o of from) s += Math.min(260, dist(o.x, o.y, x, y)) * 0.3; for (const [i, j] of [[15, 0], [-15, 0], [0, 15], [0, -15]]) if (W.blocked(x + i, y + j, 2)) s += 16; if (lamps.some(l => dist2(l[0], l[1], x, y) < 58 * 58)) s -= 70;
      if (!best || s > best.s) best = { x, y, s };
    }
    return best;
  },
  /* binanın arkası: arka pencereden çıkılan yer */
  cmBack(b) { const W = this.world, [w, h] = [b.w * TS, b.h * TS], X = b.x * TS, Y = b.y * TS, L = [[X + w * 0.3, Y - 9], [X + w * 0.7, Y - 9], [X - 9, Y + h * 0.4], [X + w + 9, Y + h * 0.4]]; return L.find(p => !W.blocked(p[0], p[1], 4.4) && !W.indoorPx(p[0], p[1])) || null; },
  cmGarb(C, on) { const e = C.e; if (!on) { this.ncMask(C, false); return; } C.mask = false; e.name = C.nm; e.look = Object.assign({}, C.look, { mask: null, coat: pick(CM_COATS), hat: C.look.hat === 'none' ? 'flat' : 'none' }); e.carry2 = null; },
  cmDrop(C) { const e = C.e; if (e.carry2 !== 'crate') return; e.carry2 = null; const g = new Crate(e.x - Math.cos(e.ang) * 10, e.y - Math.sin(e.ang) * 10, 'dry'); g.crime = 1; this.addEnt(g); C.bag = g; },

  /* ---------------- peşine takılan oyuncu ---------------- */
  cmTail(C, dt, pd) {
    const e = C.e, P = this.player; if (C.pal || C.v === P || C.aim) return false; const W = this.wil(e); if ((C.gl = (C.gl === undefined ? rnd(2, 5) : C.gl) - dt) <= 0) C.gl = rnd(3.5, 7);   // arada omzunun üstünden bakar
    const look = C.gl < 0.7, a = Math.atan2(P.y - e.y, P.x - e.x), dark = this.litK() < 0.7, step = C.tx === undefined ? 0 : Math.hypot(P.x - C.tx, P.y - C.ty) / Math.max(dt, 0.001), near = pd > 34 && pd < 270 && step > 9; C.tx = P.x; C.ty = P.y; e.lookAt = look ? e.ang + (angDiff(e.ang, a) > 0 ? 1.9 : -1.9) : null;
    if (!near) { C.tail = Math.max(0, (C.tail || 0) - dt * 0.5); return false; }
    const sees = (look || Math.abs(angDiff(e.ang, a)) < 1.3 || pd < 80) && this.los(e.x, e.y, P.x, P.y) && pd < (P.crouch ? 90 : dark ? 170 : 270);
    C.tail = (C.tail || 0) + dt * (0.35 + 0.5 * W.wits) * (P.crouch ? 0.4 : 1) * (sees ? 2 : pd < 110 ? 0.8 : 0.25); if (C.tail < CM.TAIL || !sees) return false; C.tail = 0; C.tn = (C.tn || 0) + 1; return this.cmTailed(C, pd);
  },
  cmTailed(C, pd) {
    const e = C.e, P = this.player, W = this.wil(e), bad = clamp(0.5 - this.honor / 140, 0.05, 0.95), dark = this.hour >= 19.5 || this.hour < 5.5;
    const o = this.cmThink(C, 'tail', [
      { k: 'shake', v: 0.55, p: 0.4 + W.wits * 0.35 - C.tn * 0.12, c: 0.1, why: 'peşinde biri var' },
      { k: 'face', v: 0.5, p: 0.35 + W.nerve * 0.4, c: 0.2, b: W.temper * 0.12, why: 'yüzüne sorar' },
      dark && !C.did && !P.riding && { k: 'ambush', v: 0.4 + W.greed * 0.35 + W.temper * 0.2, p: 0.25 + W.nerve * 0.5 - (P.isArmed ? 0.12 : 0), c: 0.6, b: -W.heart * 0.3, why: 'takip edeni soyar' },
      !C.off && !C.did && C.k !== 'murder' && C.k !== 'arson' && C.k !== 'pick' && { k: 'offer', v: 0.6, p: bad, c: 0.35, b: W.wits * 0.08, why: 'ortak eder' },
      !C.did && { k: 'drop', v: 0.3, p: 1, c: 0, b: W.heart * 0.2 - W.greed * 0.15 + C.tn * 0.08, why: 'riske değmez' },
      { k: 'go', v: 0.3, p: 0.5, c: 0.4, b: W.whim * 0.1, why: 'aldırmaz' }]);
    if (!o || o.k === 'go') return false; C.back = C.st;
    if (o.k === 'drop') { this.ncMask(C, false); e.say(sayPick([Tr('Bu gece olmaz.'), Tr('Neyse. Uykum geldi.')]), 2.2); this.ncEnd(C, 'off'); return true; }
    if (o.k === 'shake') { C.sp = this.cmTurn(C); if (!C.sp) return false; this.ncGo(C, 'shake'); return true; }
    if (o.k === 'ambush') { const s = this.cmHide(e, [P], 190, 40); if (!s) return false; C.sp = s; this.ncGo(C, 'ambush'); return true; }
    this.ncMask(C, false); this.ncGo(C, o.k); return true;
  },
  /* iki köşe dönüp izini kaybettirecek bir sokak noktası */
  cmTurn(C) { const e = C.e, P = this.player, L = (C.t.streetPts || []).filter(s => { const d = dist2(s.x, s.y, e.x, e.y); return d > 90 * 90 && d < 340 * 340 && !this.world.blocked(s.x, s.y, 5); }).map(s => [s, dist(s.x, s.y, P.x, P.y) + (this.los(P.x, P.y, s.x, s.y) ? 0 : 160) + rnd(0, 60)]).sort((a, b) => b[1] - a[1]); return L.length ? { x: L[0][0].x, y: L[0][0].y } : null; },

  /* ---------------- işe başlarken ---------------- */
  /* w: bakan kişi. Kapının ya da atın başında birine yakalandı */
  cmSeen(C, w, pd) {
    const e = C.e, P = this.player, W = this.wil(e), me = w === P, n = C.shy = (C.shy || 0) + 1, wd = dist(w.x, w.y, e.x, e.y), bad = clamp(0.5 - this.honor / 140, 0.05, 0.95);
    const o = this.cmThink(C, 'seen', [
      { k: 'lurk', v: 0.55, p: 0.6 + W.wits * 0.2 - n * 0.08, c: 0.06, why: 'kuytuda bekler' },
      { k: 'act', v: 0.45, p: 0.35 + W.wits * 0.45 - (me ? 0.1 : 0) - n * 0.08, c: 0.08, why: 'masum rolü yapar' },
      !me && { k: 'stone', v: 0.55, p: 0.3 + W.wits * 0.4, c: 0.18, b: W.whim * 0.1, why: 'dikkatini dağıtır' },
      C.b && !C.at && n < 4 && { k: 'other', v: 0.5, p: 0.62, c: 0.08, why: 'başka kapıya bakar' },
      me && !C.off && C.k !== 'murder' && C.k !== 'arson' && C.k !== 'pick' && { k: 'offer', v: 0.6, p: bad, c: 0.3, why: 'ortak eder' },
      { k: 'rush', v: 0.5, p: 0.2 + W.nerve * 0.4 + clamp((wd - 60) / 300, 0, 0.2), c: 0.5, b: W.whim * 0.12, why: 'göze alır' },
      { k: 'drop', v: 0.28, p: 1, c: 0, b: n * 0.1 - 0.16 + W.heart * 0.12 - (C.why && WOES[C.why.k].g ? 0.08 : 0), why: 'vazgeçer' }]);
    if (!o) return true; const say = (L, d = 2.6) => e.say(sayPick(L), d);
    switch (o.k) {
      case 'lurk': { const s = this.cmHide(e, [w], 170, 36); if (!s) { C.tm = 0.8; return true; } this.ncMask(C, false); C.sp = s; C.lw = 0; this.ncGo(C, 'lurk'); return true; }
      case 'act': this.ncMask(C, false); this.ncGo(C, 'act'); if (me || wd < 90) say(C.b ? [Tr('Yanlış kapıymış. İyi geceler.'), Tr('Anahtarımı düşürmüştüm de.'), Tr('Güzel gece. Sadece hava alıyordum.')] : [Tr('Güzel at. Sadece bakıyordum.'), Tr('Yelesi dolaşmış, düzeltiyordum.')], 3); C.act = w; return true;
      case 'stone': C.act = w; this.ncGo(C, 'stone'); return true;
      case 'other': { const b = this.cmOther(C); if (!b) { C.tm = 0.8; return true; } C.b = b; C.pl8 = this.ncPlace(C.t, b); this.ncGo(C, 'go'); return true; }
      case 'offer': this.ncMask(C, false); C.back = 'look'; this.ncGo(C, 'offer'); return true;
      case 'rush': C.bold = 1; return this.cmDoor(C);
      default: this.ncMask(C, false); say([Tr('Bu gece olmaz.'), Tr('Talih yanımda değil.'), Tr('Gözler üstümde. Boş ver.')]); this.ncEnd(C, 'off'); return true;
    }
  },
  cmOther(C) { const e = C.e, P = this.player, L = C.t.buildings.filter(b => b !== C.b && b.enter && !b.shut && this.ncCanRob(b) && b !== this.insideB && (b.type === 'house' || !this.isOpen(b)) && !b.facing && !(C.who.res && b === C.who.res.home) && dist2(b.door.x, b.door.y, e.x, e.y) < 520 * 520 && dist2(b.door.x, b.door.y, P.x, P.y) > 150 * 150); return L.length ? this.wilHouse(C.t, C.who.res, L) : null; },
  /* hedefindeki kişi gözden kayboldu: eve girdi, kalabalığa karıştı. Başkasını arar, evine girer, kapısını çalar ya da vazgeçer */
  cmGone(C) {
    const e = C.e, v = C.v, W = this.wil(e), r = v && v.res, hb = r && r.inside && r.inside !== 'away' && r.inside === r.home && !r.home.facing && !this.world.indoorPx(v.x, v.y) ? r.home : null; C.gone = (C.gone || 0) + 1; if (C.gone > 3) { this.ncEnd(C, 'off'); return true; }
    const nx = this.ncVictim(C.t, C.k, e, C.who.res, true), ok = nx && nx !== v, o = this.cmThink(C, 'gone', [
      ok && { k: 'next', v: 0.6, p: 0.6, c: 0.15, b: C.k === 'murder' && C.why && C.why.who ? -0.3 : 0.05, why: 'başkasını seçer' }, hb && C.k === 'rob' && this.ncCanRob(hb) && { k: 'house', v: 0.65, p: 0.35 + W.wits * 0.3, c: 0.2, b: W.greed * 0.1, why: 'peşinden evine girer' },
      hb && C.k === 'murder' && { k: 'lure', v: 0.7, p: 0.35 + W.nerve * 0.3, c: 0.3, b: W.temper * 0.12, why: 'kapısını çalar' }, { k: 'drop', v: 0.3, p: 1, c: 0, b: W.heart * 0.15 + C.gone * 0.06 - 0.06, why: 'bu gece olmaz' }]);
    if (v && v.nc && v.nc.C === C) { v.nc = null; v.anim = null; } if (!o || o.k === 'drop') { this.ncMask(C, false); this.ncEnd(C, 'off'); return true; }
    if (o.k === 'next') { C.v = nx; C.vn = nx === this.player ? nx.name : nx.name; if (nx !== this.player) nx.nc = { r: 'vic', C, st: 'free' }; this.ncGo(C, 'go'); return true; }
    C.v = null; if (o.k === 'house') { C.k = 'burgle'; C.b = hb; C.vn = ''; C.pl8 = this.ncPlace(C.t, hb); this.ncGo(C, 'go'); return true; } C.lr = r; C.lb = hb; this.ncGo(C, 'lure'); return true;
  },
  /* içeri nasıl girilir */
  cmDoor(C) {
    if (!C.b) { this.ncGo(C, 'calm'); return true; } const e = C.e, W = this.wil(e), home = C.b.type === 'house';
    const o = this.cmThink(C, 'door', [
      { k: 'pick', v: 0.7, p: 0.5 + W.wits * 0.35 - (C.bad || 0) * 0.3, c: 0.12, why: 'kilidi açar' },
      { k: 'smash', v: 0.7, p: 0.35 + W.nerve * 0.25 + (C.bad || 0) * 0.2, c: 0.35, b: W.temper * 0.1 + W.whim * 0.06, why: 'camı kırar' },
      home && !C.knk && { k: 'knock', v: 0.72, p: 0.35 + W.wits * 0.5, c: 0.12, why: 'evde kimse var mı yoklar' },
      C.bad && { k: 'other', v: 0.55, p: 0.6, c: 0.05, why: 'başka kapıya bakar' }]);
    if (o && o.k === 'other') { const b = this.cmOther(C); if (b) { C.b = b; C.bad = 0; C.knk = 0; C.pl8 = this.ncPlace(C.t, b); this.ncGo(C, 'go'); return true; } } this.ncGo(C, o && o.k !== 'other' ? o.k : 'pick'); C.pn = -1; return true;
  },
  cmIn(C, loud) { const e = C.e; this.ncGo(C, 'in'); e.hide = true; C.did = 1; C.loud = loud; C.cash = Math.round(rnd(2, 9) * (C.b.type === 'house' ? 1 : 1.5) * 100) / 100; C.wake = C.wake === -1 ? 0 : C.b.type === 'house' && chance(loud ? 0.6 : 0.26) ? rnd(2.5, 9) : 0; },
  /* içerideyken ev uyandı ya da kapıya kanun geldi */
  cmTrap(C, q) {
    const e = C.e, W = this.wil(e), bk = this.cmBack(C.b), cop = q === 'siege'; C.trap = q;
    const o = this.cmThink(C, q, [
      bk && { k: 'window', v: 0.75, p: 0.5 + W.wits * 0.35, c: 0.2, why: 'arka pencereden çıkar' },
      { k: 'burst', v: 0.6, p: cop ? 0.2 + W.nerve * 0.3 : 0.65, c: cop ? 0.5 : 0.25, b: W.temper * 0.08, why: 'kapıdan fırlar' },
      !cop && { k: 'hush', v: 0.8, p: 0.2 + W.nerve * 0.45, c: 0.4, b: -W.heart * 0.25, why: 'susturur, işini bitirir' },
      cop && { k: 'yield', v: 0.4, p: 1, c: 0, b: (1 - W.nerve) * 0.2 + W.heart * 0.1, why: 'kaçacak yer yok' },
      { k: 'wait', v: 0.5, p: 0.25 + W.wits * 0.3, c: 0.3, why: 'içeride sessizce bekler' }]); if (!o) return;
    switch (o.k) {
      case 'window': e.hide = false; e.x = bk[0]; e.y = bk[1]; e.ang = Math.atan2(bk[1] - (C.b.y + C.b.h / 2) * TS, bk[0] - (C.b.x + C.b.w / 2) * TS); Audio_.play('door_open', { x: e.x, y: e.y, vol: 0.3 }); e.carry2 = C.tm > 5 ? 'crate' : null; C.run = 1; this.ncGo(C, 'flee'); break;
      case 'burst': C.tm = Math.max(C.tm, C.len - 0.6); C.run = 1; break;
      case 'hush': C.len += 4; C.cash = Math.round(C.cash * 170) / 100; C.kick = 1; { const o2 = this.ents.find(x => x.nc && x.nc.C === C && x.nc.r === 'wit' && dist2(x.x, x.y, C.b.door.x, C.b.door.y) < 60 * 60); if (o2) { o2.nc = null; o2.state = 'cower'; o2.cowerT = 8; o2.say(Tr('Tamam! Bağırmıyorum!'), 2.4); } } break;
      case 'yield': e.hide = false; e.x = C.b.door.x; e.y = C.b.door.y + 5; this.ncHeld(C, this.cmNear(C)[0]); break;
      default: C.len += rnd(7, 12); C.tm = Math.min(C.tm, C.len - 6);
    }
  },

  /* ---------------- kaçarken ---------------- */
  cmFlee(C, pd) {
    const e = C.e, P = this.player, W = this.wil(e), cs = this.cmCops(C), [cop, cd] = this.cmNear(C), seen = cs.some(c => this.t - (c.nc.seen === undefined ? -9 : c.nc.seen) < 0.7) || (!cs.length && C.alarm && C.tm < 1), tired = C.tm > 7, day = this.hour >= 8 && this.hour < 23, hot = C.alarm || cs.length;
    if (!hot && !C.pl) return false; if (cs.length === 0 && C.tm < 3) return false;
    const h = !e.mounted && C.k !== 'horse' && this.ents.filter(q => q.kind === 'horse' && q.hitch && q.owner === 'npc' && !q.rider && !q.dead && !q.remove && dist2(q.x, q.y, e.x, e.y) < 230 * 230).sort((a, b) => dist2(a.x, a.y, e.x, e.y) - dist2(b.x, b.y, e.x, e.y))[0];
    const from = cs.length ? cs : [P], hs = !seen && !e.mounted && (C.nh || 0) < 3 ? this.cmHide(e, from, 200) : null, mix = !seen && !C.id && !e.mounted && !C.bl ? this.cmCrowd(C) : null;
    const o = this.cmThink(C, 'flee', [
      { k: 'run', v: 0.62, p: clamp(0.3 + cd / 500 - (tired ? 0.2 : 0), 0.08, 0.85), c: 0.3, why: 'koşar' },
      hs && { k: 'stash', v: 0.78, p: 0.4 + W.wits * 0.35, c: 0.3, why: 'gözden kayboldu, saklanır' },
      mix && { k: 'blend', v: 0.82, p: 0.2 + W.wits * 0.5 + (day ? 0.08 : -0.1), c: 0.35, b: W.whim * 0.06, why: 'kalabalığa karışır' },
      h && { k: 'swipe', v: 0.85, p: 0.45 + W.nerve * 0.3 - (cd < 70 ? 0.3 : 0), c: 0.35, b: W.whim * 0.08, why: 'bağlı ata atlar' },
      e.carry2 === 'crate' && seen && cd < 170 && { k: 'loot', v: 0.66, p: 0.55 + W.wits * 0.2, c: 0.15, b: -W.greed * 0.2, why: 'yükü bırakır, hafifler' },
      !seen && C.who.res && cd > 200 && { k: 'home', v: 0.6, p: 0.5 - (C.id ? 0.3 : 0), c: 0.25, why: 'evine döner' },
      cop && cd < 95 && { k: 'yield', v: 0.36, p: 1, c: 0, b: (1 - W.nerve) * 0.12 + W.heart * 0.12 + (tired ? 0.14 : 0) + (C.k === 'murder' ? -0.25 : 0), why: 'nefesi bitti' },
      cop && e.weapon && seen && !e.mounted && cd < 170 && !C.fo && { k: 'shoot', v: 0.6, p: 0.1 + W.nerve * 0.45, c: 0.75, b: W.temper * 0.1 + (C.k === 'murder' ? 0.14 : 0) - W.heart * 0.2, why: 'silahına davranır' }]);
    if (!o || o.k === 'run') return false;
    switch (o.k) {
      case 'stash': C.nh = (C.nh || 0) + 1; C.sp = hs; C.sw = 0; this.ncGo(C, 'stash'); return true;
      case 'blend': C.bl = 1; this.cmDrop(C); this.cmGarb(C, true); C.sp = mix; C.sw = 0; this.ncGo(C, 'blend'); return true;
      case 'swipe': C.h = h; this.ncGo(C, 'swipe'); return true;
      case 'loot': this.cmDrop(C); C.leg = (C.leg || 0) + 7; e.say(sayPick([Tr('Al, sizin olsun!'), Tr('Bir sandık için ölünmez!')]), 2); return false;
      case 'home': C.to = null; this.ncGo(C, 'home'); return true;
      case 'yield': this.ncHeld(C, cop); return true;
      case 'shoot': C.fo = 1; this.ncFight(C, cop); return true;
    } return false;
  },
  /* karışılacak yer: insanların yanı, bank, açık saloonun kapısı */
  cmCrowd(C) {
    const e = C.e, L = []; const s = this.freeSeat(C.t, e); if (s && dist2(s.x, s.y, e.x, e.y) < 330 * 330) L.push({ x: s.x, y: s.y, sit: 1, ang: s.ang });
    for (const o of this.ents) if (o !== e && o.res && !o.nc && !o.hide && !o.dead && !o.child && !this.world.indoorPx(o.x, o.y) && dist2(o.x, o.y, e.x, e.y) < 330 * 330 && L.length < 5) L.push({ x: o.x + rnd(-1, 1) * 18, y: o.y + 14, who: o });
    const b = C.t.buildings.find(q => (q.type === 'saloon' || q.type === 'cantina') && !q.shut && this.doorOpen(q)); if (b && dist2(b.door.x, b.door.y, e.x, e.y) < 420 * 420) L.push({ x: b.door.x, y: b.door.y + 8, b }); return L.length ? pick(L) : null;
  },
  /* saklandığı yerde bulundu ya da şüphe çekti */
  cmFound(C, cop) {
    const e = C.e, W = this.wil(e), o = this.cmThink(C, 'found', [
      { k: 'run', v: 0.6, p: 0.3 + W.nerve * 0.25, c: 0.3, b: W.whim * 0.05, why: 'yeniden kaçar' }, { k: 'yield', v: 0.45, p: 1, c: 0, b: (1 - W.nerve) * 0.15 - (C.k === 'murder' ? 0.2 : 0), why: 'bitti' },
      e.weapon && !C.fo && { k: 'shoot', v: 0.6, p: 0.1 + W.nerve * 0.4, c: 0.7, b: W.temper * 0.1 - W.heart * 0.2 + (C.k === 'murder' ? 0.12 : 0), why: 'son çare' }]);
    e.floorSit = false; if (e.state === 'sit') e.state = 'idle'; if (o && o.k === 'yield') { this.ncHeld(C, cop); return; } if (o && o.k === 'shoot') { C.fo = 1; this.ncFight(C, cop); return; } C.run = 1; C.to = null; this.ncGo(C, 'flee'); C.thk = 3;
  },

  /* ---------------- cinayetten sonra ---------------- */
  cmAfter(C) {
    const e = C.e, W = this.wil(e), P = this.player, w = this.ncWatched(C), alone = !w;
    const o = this.cmThink(C, 'after', [
      alone && this.bodyOn(C.body) && { k: 'hide', v: 0.85, p: 0.45 + W.wits * 0.35, c: 0.3, why: 'cesedi yok eder' },
      { k: 'run', v: 0.55, p: 0.55, c: 0.3, b: (1 - W.wits) * 0.1 + (alone ? 0 : 0.2), why: 'arkasına bakmadan kaçar' },
      !C.alarm && !C.wit && { k: 'cry', v: 0.8, p: 0.1 + W.wits * 0.45 + W.nerve * 0.1, c: 0.45, b: W.whim * 0.1 - 0.04, why: 'kendi cinayetini ihbar eder' },
      !C.looted && { k: 'purse', v: 0.6, p: 0.6, c: 0.25, b: W.greed * 0.16 - W.heart * 0.1, why: 'ceplerine bakar' }]);
    if (o && o.k === 'purse') { C.looted = 1; this.ncGo(C, 'purse'); return; } if (o && o.k === 'hide' && this.ncHide(C)) return;
    if (o && o.k === 'cry') { this.cmGarb(C, false); e.weapon = null; C.cry = 1; C.acc = dist2(P.x, P.y, e.x, e.y) < 420 * 420 && !this.insideB && !this.anonymous() && this.honor < 45 && chance(0.6) ? P : null; this.ncGo(C, 'cry'); return; }
    this.ncGo(C, 'flee'); C.run = 1;
  },

  /* ---------------- kurban ---------------- */
  /* silah doğrultulan kasabalı ne yapar */
  cmVictim(C) {
    const v = C.v, W = this.wil(v), R = this.wil(C.e), arm = !!v.weapon || (v.res && v.res.occ !== 'homemaker' && hash2(W.seed, 3, 88) < 0.3);
    const o = this.cmThink(C, 'victim', [
      { k: 'give', v: 0.5, p: 0.92, c: 0.2, b: (1 - W.nerve) * 0.12, why: 'canı daha değerli' }, { k: 'run', v: 0.7, p: 0.3 + W.nerve * 0.25, c: 0.45, why: 'kaçar' },
      { k: 'bluff', v: 0.72, p: 0.2 + W.wits * 0.5 - R.wits * 0.25, c: 0.3, b: W.whim * 0.08, why: 'arkanda biri var der' }, { k: 'fight', v: 0.8, p: 0.05 + W.nerve * 0.55 + (arm ? 0.12 : 0), c: 0.8, b: W.temper * 0.16, why: 'boyun eğmez' }], v);
    if (!o) return; C.vk = o.k; const e = C.e;
    if (o.k === 'run' || o.k === 'bluff') {
      if (o.k === 'bluff') { v.say(sayPick([Tr('Şerif! Tam arkanda!'), Tr('Arkana bak. Yavaşça.')]), 2.2); if (chance(0.25 + R.wits * 0.55)) { C.vk = 'give'; e.say(sayPick([Tr('Bunu her gece biri dener.'), Tr('Güzel deneme.')]), 2.2); return; } C.fool = 1.5; e.ang = v.ang; }
      else v.say(sayPick([Tr('Yardım edin!'), Tr('Beni yakalaman lazım önce!')]), 2);
      v.anim = null; if (v.nc) v.nc.st = 'run'; v.nc.t = 7; v.nav = null; C.ran = 0.5; return;
    }
    if (o.k === 'fight') { v.anim = null; v.say(sayPick([Tr('Benden bir şey alamazsın!'), Tr('Yumruğumu al, istersen!')]), 2.2); if (v.nc) v.nc.st = 'scrap'; if (chance(0.45)) { this.dropNpcWeapon(e); e.weapon = null; } e.gAim = false; this.ncGo(C, 'scrap'); return; }
    v.say(sayPick([Tr('Al, al! Hepsi bu!'), Tr('Saatim babamındı!'), Tr('Tamam! Sadece vurma!')]), 2.5);
  },
  /* yolunu kestiği oyuncu: verir, blöf yapar, konuşur, silah çeker ya da kaçar (cevaplar ncActs) */
  ncStick(C, dt, pd) {
    const e = C.e, P = this.player, W = this.wil(e), a = Math.atan2(P.y - e.y, P.x - e.x); e.mv = 0; e.ang = turnTo(e.ang, a, dt * 8); e.gAim = true; e.weapon = e.weapon || 'cattleman';
    if (!C.said) { C.said = 1; C.pl = 1; C.pt = rnd(10, 13); this.ncSeen(C); e.say(C.amb ? pick([Tr('Beni mi arıyordun? Keseni çıkar.'), Tr('Peşimden gelen sendin. Bedelini öde.')]) : pick([Tr('Ellerini görebileyim. Keseni bırak.'), Tr('Güzel gece. Paran benim, canın senin.')]), 4); Juice.kick && Juice.kick(0.4); }
    if (P.hp <= 0 || P.riding && C.tm < 1) { this.ncEnd(C, 'off'); return true; } if (pd > 150) { if (!this.los(e.x, e.y, P.x, P.y) || pd > 260) { this.cmRan(C); return true; } }
    if (P.isArmed && (P.aiming || P.rsAim) && Math.abs(angDiff(P.aimAng, a + Math.PI)) < 0.5) { const o = this.cmThink(C, 'drawn', [{ k: 'shoot', v: 0.6, p: 0.15 + W.nerve * 0.5, c: 0.75, b: W.temper * 0.12 - W.heart * 0.1, why: 'önce o ateş eder' }, { k: 'flee', v: 0.5, p: 0.6, c: 0.3, why: 'kolay lokma değil' }, { k: 'yield', v: 0.4, p: 1, c: 0, b: (1 - W.nerve) * 0.2, why: 'eli titriyor' }]); if (o && o.k === 'yield') this.ncHeld(C, null); else if (o && o.k === 'flee') { e.say(sayPick([Tr('Sakin ol! Şaka yaptım!'), Tr('Tamam, tamam! Gidiyorum!')]), 2.4); C.run = 1; this.ncGo(C, 'flee'); } else { this.ncEnd(C, 'fight'); this.cmTurnOn(e); } return true; }
    if (C.tm > C.pt * 0.55 && !C.nag) { C.nag = 1; e.say(sayPick([Tr('Üçe kadar sayarım. İki dedim bile.'), Tr('Bütün gece bekleyemem!')]), 2.4); } if (C.tm > C.pt) this.cmRan(C); return true;
  },
  ncStickActs(C) {
    const e = C.e, P = this.player, W = this.wil(e), m = Math.min(P.money, Math.round(clamp(P.money * 0.14, 1, 20) * 100) / 100), out = () => { C.run = 1; this.ncGo(C, 'flee'); }, tough = () => { C.tm = Math.max(C.tm, C.pt * 0.6); };
    return [{ n: Tr`Paranı Ver (${fmtMoney(m)})`, mt: 1, fn: () => { P.money = Math.round((P.money - m) * 100) / 100; C.cash = m; C.mine = 1; C.did = 1; e.say(sayPick([Tr('Akıllıca. İyi geceler.'), Tr('Seninle iş yapmak güzeldi.')]), 2.6); out(); } },
      ...(C.blf ? [] : [{ n: Tr('Blöf Yap'), mt: 1, fn: () => { C.blf = 1; UI.subtitle(P.name, sayPick([Tr('Şerif yardımcısı tam arkanda.'), Tr('Dostum çatıda. Tüfeği sana bakıyor.')]), 1.8, true); if (chance(clamp(0.62 - W.wits * 0.45 + this.skill('charisma') * 0.05, 0.08, 0.9))) { C.fool = 1.6; e.ang += Math.PI; this.skillXp('charisma', 2); C.blk = 1; } else { e.say(sayPick([Tr('Bunu her gece biri dener.'), Tr('Güzel deneme.')]), 2.2); tough(); } } }]),
      ...(C.tlk ? [] : [{ n: Tr('Vazgeçir'), mt: 1, fn: () => { C.tlk = 1; const v = C.why; if (chance(clamp(0.12 + W.heart * 0.4 + this.honor / 260 + this.skill('charisma') * 0.05, 0.05, 0.85))) { e.say(v && v.k === 'sick' ? Tr('Evde hasta var. Başka çarem yoktu... Git, hadi.') : pick([Tr('Haklısın. Annem görse utanırdı.'), Tr('Git. Fikrimi değiştirmeden.')]), 3.4); this.skillXp('charisma', 3); this.ncMask(C, false); this.ncGo(C, 'home'); C.aim = 1; } else { e.say(sayPick([Tr('Vaaz pazar günü.'), Tr('Karnım laf ile doymuyor.')]), 2.4); tough(); } } }])];
  },
  /* iki kişi yumruk yumruğa: 'a' ya da 'b' kazanınca döner (js/npcdaily.js de kullanır). Yenilen bayılır, ölmez */
  npcBout(a, b, dt, S) {
    const d = dist(a.x, a.y, b.x, b.y); S.bt = (S.bt || 0) + dt; if (S.ha === undefined) { S.ha = 34 + this.wil(a).nerve * 26; S.hb = 34 + this.wil(b).nerve * 26; S.ta = 0.5; S.tb = 0.9; a.anim = b.anim = null; }
    for (const [x, y, t, h] of [[a, b, 'ta', 'hb'], [b, a, 'tb', 'ha']]) {
      if (x === b && x.swing > 0) x.swing -= dt * 4; const g = Math.atan2(y.y - x.y, y.x - x.x); x.ang = turnTo(x.ang, g, dt * 8); Strike.guard(x); if (d > 17) { x.walk(dt, 46, g); continue; } x.mv = 0; if (d < 13.5 && !this.world.blocked(x.x - Math.cos(g) * 4, x.y - Math.sin(g) * 4, 3)) { x.x -= Math.cos(g) * dt * 16; x.y -= Math.sin(g) * dt * 16; x.mv = 0.25; }   // kol boyu açar
      if ((S[t] -= dt) > 0) continue; S[t] = rnd(0.7, 1.35);
      x.swing = 1; Strike.start(x, 'fists'); const hit = chance(0.68); Audio_.play(hit ? 'punch' : 'swing', { x: x.x, y: x.y }) || (hit && Audio_.thud(0.4, x.x, x.y)); if (hit) { S[h] -= rnd(6, 13); Reflex.play(y, 'hit', g, { pow: rnd(0.5, 1), zone: pick(['head', 'body']) }); }
    }
    const L = S.ha <= 0 ? a : S.hb <= 0 ? b : null; if (!L) { if (S.bt > 40) return 'x'; return null; } L.hp = Math.max(8, Math.min(L.hp, L.maxHp * 0.35)); L.swing = 0; (L === a ? b : a).swing = 0; Juice.unconscious(L, L === a ? b : a); L.down(rnd(10, 16), true); return L === a ? 'b' : 'a';
  },
  /* kurban kaçtı: soyguncu ne yapar */
  cmRan(C) {
    const e = C.e, W = this.wil(e), v = C.v, me = v === this.player, o = this.cmThink(C, 'ran', [
      { k: 'chase', v: 0.6, p: 0.35 + W.nerve * 0.25, c: 0.25, b: W.greed * 0.12, why: 'kovalar' }, { k: 'let', v: 0.42, p: 1, c: 0, b: W.heart * 0.12 + W.wits * 0.06, why: 'değmez' },
      e.weapon && { k: 'shoot', v: 0.5, p: 0.3, c: 0.6, b: W.temper * 0.3 - W.heart * 0.4, why: 'öfkesine yenilir' }]);
    if (o && o.k === 'shoot') { if (me) { this.ncEnd(C, 'fight'); this.cmTurnOn(e); } else this.cmShot(C); return; } if (o && o.k === 'chase' && !me) { this.ncGo(C, 'chase'); return; } e.say(sayPick([Tr('Koş bakalım!'), Tr('Aramızda kalsın!')]), 2); C.run = 1; this.ncGo(C, 'flee');
  },
  cmShot(C) {   // kurbana ateş eder: yaralar, bazen öldürür
    const e = C.e, v = C.v, a = Math.atan2(v.y - e.y, v.x - e.x); e.ang = a; Audio_.shot('pistol', 0.9, e.x, e.y); this.parts.add('flash', e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, 0, 0, 0.06, 3.5); this.noise(e.x, e.y, 620, 'gun'); C.did = 1; C.shot = 1; if (chance(0.6)) { v.hurtBy = null; const nc = v.nc; v.nc = null; v.hurt(chance(0.4) ? 999 : 34, 'npc', 'gun'); if (v.dead) { C.k = 'murder'; C.body = v; v.looted = false; } else v.nc = nc; } C.run = 1; this.ncGo(C, 'flee'); const c = this.ncCops(C, e.x, e.y, 700)[0]; if (c) C.ear = c;
  },
  cmTurnOn(e) { const P = this.player; e.hostile = true; e.aggro = true; e.weapon = e.weapon || 'cattleman'; e.lkp = { x: P.x, y: P.y }; if (e.ammoInit && e.mag === undefined) e.ammoInit(); },
  /* arkasından sessizce yaklaşan biri: kurban duyar mı */
  cmHear(C, d, dt) {
    const v = C.v, W = this.wil(v); if ((C.hr = (C.hr === undefined ? 0.7 : C.hr) - dt) > 0) return false; C.hr = 0.7; const fr = Math.abs(angDiff(v.ang, Math.atan2(C.e.y - v.y, C.e.x - v.x))) < 1.2; if (d > 95 || !chance((0.02 + W.wits * 0.1) * (fr ? 2.4 : 0.7))) return false;
    v.ang = Math.atan2(C.e.y - v.y, C.e.x - v.x); v.say(sayPick([Tr('Kim var orada?'), Tr('Kimsin? Yaklaşma!'), Tr('Bu saatte ne arıyorsun?')]), 2.2); const X = this.wil(C.e), o = this.cmThink(C, 'heard', [
      { k: 'rush', v: 0.7, p: 0.35 + X.nerve * 0.3 + (d < 50 ? 0.2 : 0), c: 0.4, b: X.temper * 0.1, why: 'üstüne atılır' }, { k: 'chat', v: 0.7, p: 0.15 + X.wits * 0.5, c: 0.2, why: 'tanıdık gibi yaklaşır' }, { k: 'drop', v: 0.35, p: 1, c: 0, b: X.heart * 0.2, why: 'cesareti kırılır' }]);
    if (!o || o.k === 'drop') { this.ncMask(C, false); C.e.say(sayPick([Tr('Kusura bakma, birine benzettim.'), Tr('Hava alıyordum.')]), 2.6); this.ncEnd(C, 'off'); return true; }
    if (o.k === 'chat') { this.ncMask(C, false); C.chat = 1; C.e.say(sayPick([Tr('Benim ben. Ateşin var mı?'), Tr('Saat kaç acaba?')]), 2.4); v.pauseT = 6; return false; }
    C.rush = 1; if (v.nc) { v.nc.st = 'run'; v.nc.t = 6; } v.say(sayPick([Tr('Yardım edin!'), Tr('Dur! Yaklaşma!')]), 2); return false;
  },

  /* ---------------- gören ---------------- */
  cmWitness(C, o) {
    const W = this.wil(o), k = C.k, kin = o.res && C.who.res && this.kinOf(o.res).some(q => q.r === C.who.res), d = dist(o.x, o.y, C.e.x, C.e.y), strong = o.sex === 'm' && !(o.res && o.res.occ === 'elder') ? 0.14 : -0.12, big = k === 'murder' || k === 'rob';
    return this.cmThink(C, 'witness', [
      { k: 'yell', v: 0.6, p: 0.7, c: 0.2, b: 0.08, why: 'bağırır, kanuna koşar' },
      d < 210 && !C.e.mounted && { k: 'stop', v: 0.85, p: W.nerve * 0.55 + strong - (C.e.weapon ? 0.25 : 0), c: 0.7, b: W.heart * 0.12 + W.temper * 0.08, why: 'araya girer' },
      { k: 'hush', v: 0.42, p: 0.95, c: 0.05, b: (1 - W.nerve) * 0.26 - W.heart * 0.16 + (kin ? 0.6 : 0) + (big ? 0.06 : -0.04), why: kin ? 'akrabasını ele vermez' : 'başını belaya sokmaz' },
      W.greed > 0.5 && k !== 'pick' && { k: 'sell', v: 0.8, p: 0.2 + W.wits * 0.4, c: 0.3, b: W.greed * 0.14 - W.heart * 0.22, why: 'bildiğini paraya çevirir' }], o);
  },
  /* susan ya da satan: gördüğünü saklar; sorulunca (ya da parayla) anlatır */
  cmSecret(C, o, sell) {
    if (!o.res) return; const N = this.ncr; if (!N.k) N.k = []; N.k = N.k.filter(q => q.r !== o.res.id).slice(-7); N.k.push({ r: o.res.id, d: this.day, sell: sell ? 1 : 0, s: { k: C.k, t: C.t.id, c: Math.round(this.clock), by: { nm: C.nm, lk: C.look, sx: C.who.sx, r: C.who.res ? C.who.res.id : null }, v: C.vn || C.pl8 || '', sure: 1 } });
  },
  cmSecretActs(e) {
    const r = e.res, L = this.ncr && this.ncr.k; if (!r || !L || !L.length || e.hostile || e.nc) return []; const q = L.find(x => x.r === r.id); if (!q) return []; if (this.day - q.d > 5) { L.splice(L.indexOf(q), 1); return []; } const W = this.wil(r), pr = q.sell || W.greed > 0.6 ? Math.round((1 + W.greed * 2) * 2) / 2 : 0;
    if (!q.on && !chance(1)) return []; return [{ n: pr ? Tr`Ne Gördün? (${fmtMoney(pr)})` : Tr('Ne Gördün?'), mt: 1, fn: () => this.cmTellMe(e, q, pr) }];
  },
  cmTellMe(e, q, pr) {
    const P = this.player, L = this.ncr.k; if (pr && P.money < pr) { e.say(Tr('Hafızam para görünce açılır.'), 2.6); return; } if (!pr && this.opOf(e.res) < -10) { e.say(Tr('Hiçbir şey görmedim. Sen de beni görmedin.'), 2.8); return; }
    if (pr) { P.money = Math.round((P.money - pr) * 100) / 100; Audio_.ui('cash'); this.wilPay(e.res, pr); } L.splice(L.indexOf(q), 1); this.ncr.s = Object.assign({}, q.s, { c: Math.round(this.clock), sure: 1 }); e.say(q.s.v ? Tr`${q.s.by.nm}. ${q.s.v}. Kendi gözlerimle. Benden duymadın.` : Tr`${q.s.by.nm}. Kendi gözlerimle. Benden duymadın.`, 4); this.setAnim(e, 'point'); UI.feed(`⚖ ${q.s.by.nm}: ${this.jailCrime(q.s.k)}`, 'law');
  },

  /* ---------------- kanun ---------------- */
  /* c, suçluyu şu an görüyor mu */
  cmSees(c, C) {
    const e = C.e; if (e.hide || C.st === 'blend') return false; const d2 = dist2(c.x, c.y, e.x, e.y), dark = this.hour >= 20 || this.hour < 5.5, R = C.st === 'stash' ? (c.lantern || !dark ? 66 : 36) : dark ? (c.lantern ? 320 : 240) : 420; return d2 < R * R && this.los(c.x, c.y, e.x, e.y);
  },
  /* saklanmış birinin olabileceği yerler: son görüldüğü yerin çevresinde kendisinin göremediği köşeler */
  cmSearch(c, x, y) { const L = [], W = this.world, w = this.wil(c); for (let k = 0; k < 40 && L.length < 3 + Math.round(w.wits * 3); k++) { const a = Math.random() * TAU, d = rnd(40, 190), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (W.blocked(px, py, 6) || W.indoorPx(px, py) || W.isWaterPx(px, py) || (k < 26 && this.los(x, y, px, py)) || L.some(q => dist2(q[0], q[1], px, py) < 60 * 60)) continue; L.push([px, py]); } return L.sort((a, b) => dist2(a[0], a[1], c.x, c.y) - dist2(b[0], b[1], c.x, c.y)); },
  /* arama, takip, çıkışı tutma. true: bu karede işi buradan yürüdü */
  cmCopMind(c, q, C, dt) {
    const e = C.e, P = this.player; if ((q.lk = (q.lk || 0) - dt) <= 0) {
      q.lk = 0.22; const s = this.cmSees(c, C); if (s) { if (q.m && q.m !== 'chase' && q.seen !== undefined && this.t - (C.seenT || -99) > 3) c.say(sayPick([Tr('Orada!'), Tr('Buldum onu!'), Tr('Kaçma!')]), 2); q.seen = C.seenT = this.t; C.px = e.x; C.py = e.y; if (!C.mask) C.id = 1; if (q.m !== 'cut') q.m = 'chase'; q.L = null; q.ask = 0; if (C.st === 'stash') { this.cmFound(C, c); return true; } }
      else if (C.seenT !== undefined && this.t - C.seenT < 1 && q.m !== 'cut') { q.m = 'chase'; q.L = null; } else if (q.m === 'chase' && this.t - Math.max(q.seen || -99, C.seenT || -99) > 1.3) { q.m = 'last'; c.nav = null; }
    }
    if (C.st === 'blend' && dist2(c.x, c.y, e.x, e.y) < 80 * 80 && (q.sus = (q.sus === undefined ? 1 : q.sus) - dt) <= 0) { q.sus = 1.4; if (this.los(c.x, c.y, e.x, e.y) && chance(clamp(0.1 + this.wil(c).wits * 0.3 - this.wil(e).wits * 0.2 + (C.id ? 0.35 : 0), 0.03, 0.8))) { c.say(sayPick([Tr('Sen! Dur bakayım. Nefes nefesesin.'), Tr('Şapkan nerede? Az önce vardı.')]), 2.8); C.id = 1; q.seen = C.seenT = this.t; q.m = 'chase'; this.cmFound(C, c); return true; } }
    if (q.m === 'cut') {   // öbürü çıkışı tutar
      if (!q.gt) { const g = C.to || this.ncEdge(C.t, e); if (!g) { q.m = 'last'; return false; } q.gt = [g[0], g[1]]; } const d = dist2(c.x, c.y, q.gt[0], q.gt[1]); if (dist2(c.x, c.y, e.x, e.y) < 130 * 130 && this.t - (C.seenT || -99) < 1) { q.m = 'chase'; return false; }
      if (d > 26 * 26) this.navGo(c, q.gt[0], q.gt[1], dt, 72, { near: 18 }); else { c.mv = 0; c.gAim = true; c.ang = turnTo(c.ang, Math.atan2(C.t.cy - c.y, C.t.cx - c.x) + Math.sin(this.t * 0.9 + c.id) * 0.8, dt * 3); if ((q.cw = (q.cw || 0) + dt) > 22) { q.m = 'last'; } } return true;
    }
    if (q.m === 'last') { c.gAim = false; if (C.px === undefined) { C.px = e.x; C.py = e.y; } if (this.navGo(c, C.px, C.py, dt, 70, { near: 12 }) !== 'moving') { q.m = 'seek'; q.L = this.cmSearch(c, C.px, C.py); q.i = 0; q.w = 1.2; q.s = 0; c.say(sayPick([Tr('Nereye kayboldu?'), Tr('Buralarda bir yerde.'), Tr('Ayak sesleri kesildi.')]), 2.2); } return true; }
    if (q.m === 'seek') {
      q.s += dt; q.t = Math.max(q.t, 4); if (q.ask > 0) { q.ask -= dt; c.mv = 0; c.ang = turnTo(c.ang, Math.atan2(P.y - c.y, P.x - c.x), dt * 6); return true; }
      if (!C.askd && dist2(c.x, c.y, P.x, P.y) < 120 * 120 && !P.masked && this.law.level === 0 && P.hp > 0 && this.los(c.x, c.y, P.x, P.y)) { C.askd = 1; q.ask = 7; c.say(sayPick([Tr('Sen! Koşan birini gördün mü?'), Tr('Buradan biri geçti mi?')]), 3.2); return true; }
      const p = q.L && q.L[q.i]; if (!p || q.s > 34) { this.cmGiveUp(c, q, C); return true; } if (q.w > 0) { q.w -= dt; c.mv = 0; c.ang += Math.sin(this.t * 2.4 + c.id) * dt * 3.4; return true; }
      if (this.navGo(c, p[0], p[1], dt, 46, { near: 8 }) !== 'moving') { q.i++; q.w = 1.3; } return true;
    }
    if (q.m === 'camp') { const b = C.who.res && C.who.res.home; if (!b) { this.ncFree(c); return true; } const f = this.frontAt(b, 16, 12); if (dist2(c.x, c.y, f[0], f[1]) > 14 * 14) this.navGo(c, f[0], f[1], dt, 52, { near: 9 }); else { c.mv = 0; c.ang = turnTo(c.ang, Math.PI / 2 + Math.sin(this.t * 0.7) * 0.9, dt * 3); } if (dist2(c.x, c.y, e.x, e.y) < 90 * 90 && !e.hide && this.los(c.x, c.y, e.x, e.y)) { c.say(Tr('Seni bekliyordum.'), 2.4); this.cmFound(C, c); q.m = 'chase'; q.seen = C.seenT = this.t; } return true; }
    return false;
  },
  cmGiveUp(c, q, C) {
    const W = this.wil(c); if (C.id && C.who.res && !C.camp && !C.over) { const o = this.cmThink(C, 'lost', [{ k: 'camp', v: 0.7, p: 0.3 + W.wits * 0.5, c: 0.1, why: 'evinde bekler' }, { k: 'quit', v: 0.35, p: 1, c: 0, why: 'yarın yakalar' }], c); if (o && o.k === 'camp') { C.camp = 1; q.m = 'camp'; q.t = 50; c.say(sayPick([Tr('Nasılsa evine dönecek.'), Tr('Kim olduğunu biliyorum. Acelesi yok.')]), 2.6); return; } }
    c.say(sayPick([Tr('Kaçırdık.'), Tr('Yer yarıldı, içine girdi.'), Tr('Yarın bakarız. Yarın hep var.')]), 2.6); this.ncFree(c);
  },
  /* arayan kanun adamına cevap */
  cmCopActs(e, q) {
    const C = q.C; if (!(q.ask > 0)) return null; const go = (x, y, s) => { q.ask = 0; C.px = x; C.py = y; q.m = 'last'; e.nav = null; e.say(s, 2.2); };
    return [{ n: C.pl || dist2(C.e.x, C.e.y, this.player.x, this.player.y) < 300 * 300 ? Tr('Saklandığı Yeri Göster') : Tr('Kaçtığı Yönü Göster'), mt: 1, fn: () => { this.addHonor(1); C.told = 1; go(C.e.x, C.e.y, Tr('Sağ ol. Geride dur.')); } },
      { n: Tr('Yanlış Yönü Göster'), mt: 1, fn: () => { this.addHonor(-2); C.sv = 1; const a = Math.atan2(e.y - C.e.y, e.x - C.e.x); go(e.x + Math.cos(a) * 260, e.y + Math.sin(a) * 260, Tr('O tarafa! Koş!')); } }, { n: Tr('Görmedim'), mt: 1, fn: () => { q.ask = 0; e.say(sayPick([Tr('Bir şey görürsen seslen.'), Tr('Kimse bir şey görmez zaten.')]), 2.4); } }];
  },
  /* iftira: kanun adamı oyuncuya gelip sorar */
  cmBlame(C, c) { c.nc = { r: 'quiz', C: { over: 0, own: C, e: C.e }, t: 13, body: C.body }; c.nav = null; c.anim = null; c.say(Tr('Sen orada! Bir dakika.'), 2.4); },
  cmQuiz(c, q, dt) {
    const P = this.player, d = dist(c.x, c.y, P.x, P.y); q.t -= dt; if (this.law.level > 0 || P.hp <= 0 || c.hostile) { c.nc = null; return false; }
    if (d > 30) this.navGo(c, P.x, P.y, dt, 58, { near: 24, ignore: P }); else { c.mv = 0; c.ang = turnTo(c.ang, Math.atan2(P.y - c.y, P.x - c.x), dt * 6); if (!q.said) { q.said = 1; q.t = 9; c.say(Tr('Senin yaptığını söylüyorlar. Doğru mu?'), 3.6); } }
    if (d > 330 || q.t <= 0) { if (q.said || d > 330) this.cmVerdict(c, d > 330 ? 'run' : 'mute'); else { c.nc = null; } } return true;
  },
  cmVerdict(c, how) {
    const q = c.nc, C = q && q.C.own; c.nc = null; c.state = 'idle'; if (how === 'blame' && C && !C.over && !C.alarm) { const ok = chance(C.pl ? 0.92 : 0.45); if (ok) { c.say(Tr('Demek öyle. Hey! Kıpırdama!'), 3); this.addHonor(1); C.told = 1; C.cry = 0; this.ncAlarm(C, c, true); return; } c.say(Tr('O gelip haber verdi. Sen ise burada dikiliyordun.'), 3.2); }
    const base = how === 'run' ? 0.1 : how === 'mute' ? 0.35 : 0.55, ok = chance(clamp(base + this.honor / 130 + this.skill('charisma') * 0.05, 0.04, 0.97)); if (how !== 'blame' && ok) c.say(sayPick([Tr('Tamam. Kasabadan ayrılma.'), Tr('Sana inanıyorum. Şimdilik.')]), 3); else if (how !== 'blame' || !ok) { this.law.bounty = Math.round((this.law.bounty + 6) * 100) / 100; if (this.recAdd) this.recAdd('assault', 6); c.say(how === 'run' ? Tr('Suçsuz olan kaçmaz!') : Tr('Adını yazdım. Bunu unutma.'), 3); UI.feed(Tr`Üstüne atılan suç: ${fmtMoney(6)} ödül`, 'law'); }
  },
  cmQuizActs(c) { const q = c.nc, C = q.C.own, b = q.body; return [{ n: Tr('Ben Yapmadım'), mt: 1, fn: () => this.cmVerdict(c, 'deny') }, ...(C && C.e && !C.over ? [{ n: Tr`Katil: ${C.nm}`, mt: 1, fn: () => this.cmVerdict(c, 'blame') }] : [])]; },

  /* ---------------- gündüz keşfi ---------------- */
  /* gece işini seçen kişi gündüzden hedefinin önünden geçer: durur bakar, kapıyı süzer, bir sigara yakar */
  cmPlot(t, q, now) {
    if (q.r0 || q.x || q.k === 'pick' || q.k === 'rob' || q.m - now > 560 || q.m - now < 90) return; q.r0 = 1; const w = this.ncWho(t, q.k, false); if (!w.res) return; q.r = w.res.id; if (q.k === 'burgle') { const L = t.buildings.filter(b => b.enter && !b.shut && this.ncCanRob(b) && !b.facing && b !== w.res.home && !['saloon', 'cantina', 'gambling', 'hotel', 'station'].includes(b.type)), b = L.length ? this.wilHouse(t, w.res, L) : null; if (b) q.b = b.id; }
  },
  cmCase(t, q) {   // canlı kasabada: planı olan kişi dışarıdaysa keşfe çıkar (js/npcdaily.js)
    if (!q.b || q.cs) return; const r = this.residents(t).find(z => z.id === q.r), b = this.world.buildings.find(z => z.id === q.b); if (!r || !b || !r.ent || r.ent.remove || r.ent.nc || r.ent.wl || r.ent.state === 'sit' || r.ent.talk || !this.wlStart) return; if (this.wlStart(r.ent, 'case', { b })) q.cs = 1;
  },

  /* ---------------- ertesi gün ---------------- */
  /* aranan, kaçan, soyulan ne yapar: kimi teslim olur, kimi kasabayı terk eder, kimi uslanır */
  cmMorning() {
    const N = this.ncr; for (const w of [...N.w]) {
      const t = this.world.towns.find(q => q.id === w.t); if (!t || this.day - w.d < 1) continue; const r = w.r ? this.jailFind(w.r) : null; if (w.r && (!r || r.dead || this.jailRes().has(w.r))) { N.w.splice(N.w.indexOf(w), 1); continue; } if (!r || w.on) continue; const W = this.wil(r);
      const o = this.wilPick(r, [{ k: 'low', v: 0.5, p: 0.55, c: 0.2, b: 0.12 }, { k: 'confess', v: 0.3, p: 1, c: 0, b: W.heart * 0.34 - W.nerve * 0.2 - (w.k === 'murder' ? 0.12 : 0) }, { k: 'caught', v: 0.36, p: 0.5 + (1 - W.wits) * 0.4, c: 0, b: this.jailOffice(t) ? 0.02 : -1 }, { k: 'again', v: 0.5, p: 0.2 + W.nerve * 0.3, c: 0.4, b: W.greed * 0.2 - W.heart * 0.2 }], 'morning'); if (!o || o.k === 'low') continue;
      if (o.k === 'again') { this.wilLearn(r, w.k, true); continue; } if (!this.jailOffice(t)) continue; N.w.splice(N.w.indexOf(w), 1); if (!this.visited.has(t.id)) continue; this.jailPut(t, w.k, { res: r }); this.wilMem(r).jail = this.day; this.ncNews(t, w.k, { c: 1, nm: r.name, v: '' }); if (o.k === 'confess' && this.curTown === t.id) UI.feed(`⚖ ${Tr`${r.name} sabah kendi ayağıyla gelip teslim oldu.`}`, 'law');
    }
    this.plotDay();
    if (N.k) N.k = N.k.filter(q => { if (this.day - q.d > 5) return false; if (!q.sell || q.paid) return true; const a = this.jailFind(q.r), b = q.s.by.r && this.jailFind(q.s.by.r); if (!a || !b || a.dead || b.dead) return true; q.paid = 1; const m = Math.min(4, this.wilPurse(b)); this.wilPay(b, -m); this.wilPay(a, m); this.wilSetWoe(b, 'grudge', { who: a.id, d: 9 }); return true; });   // sus payı: ödeyen, alandan nefret eder
  },
  /* iş bitti: para keseye girer, derdi çözülür, deneyim olur */
  cmDone(C, how) {
    const r = C.who && C.who.res, e = C.e; if (!C.did) { if (how === 'off' && C.st !== 'go') this.wilLearn(e, C.k, false); return; } const ok = how === 'free'; this.wilLearn(e, C.k, ok); if (!r) return;
    if (!ok) { this.wilMem(r).jail = this.day; return; } const m = C.k === 'horse' ? rnd(6, 14) : C.mine ? C.cash : (C.cash || 0) * (C.bag ? 0 : 1); this.wilPay(r, Math.round(m * 100) / 100); const v = this.wilWoe(r); if (v && ((WOES[v.k].g && m >= v.a * 0.5) || C.k === 'murder')) this.wilMem(r).woe = { k: 'none', u: this.day + WOE_DAYS }; if (C.v && C.v !== this.player && C.v.res && !C.v.dead) this.wilSetWoe(C.v.res, C.id && C.who.res ? 'grudge' : 'robbed', C.id ? { who: r.id } : {});
  },
};
