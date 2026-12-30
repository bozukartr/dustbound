'use strict';
/* ==========================================================
   FRONTIER'S END — gündelik özgür irade (G nesnesine eklenir)
   Sakin yalnız programını izlemez: yürürken çevresine bakar, bir
   fırsat, bir dert ya da bir hesap görürse kendi kararını verir
   (js/npcwill.js). Cesedin ceplerine bakar ya da başında dua eder;
   yerde bulduğunu cebine atar ya da sahibine getirir; kinli olduğuna
   sataşır, dövüşür; yaralıysan yaranı sarar, sana borçluysa kavganda
   yanına geçer; başında ödül varsa ihbar eder, sus payı ister ya da
   kendi yakalamaya kalkar; canı isterse şarkı söyler, nutuk atar,
   yarışır, kestirir, ata atlayıp ava gider. Bağsız bırakılan atını
   çalmaya kalkan da olur: ıslık çalarsan at onu sırtından atar.
   Hiçbiri sık değildir: çoğu zaman en iyi karar yoluna devam etmektir.
   Durum: e.wl = { k, st, tm, ... }; kaydedilmez.
   ========================================================== */
const WL = {
  R: 560, MAX: 3, STAY: 0.46,       // düşünenlerin uzaklığı, aynı anda en çok iş, "yoluna bak" puanı
  CD: { horse: 6 * 1440, revenge: 3 * 1440, arrest: 2 * 1440, black: 2 * 1440, snitch: 1440, gift: 1440, treat: 1440, beg: 900, row: 260, aid: 260, repay: 120, follow: 260, sing: 900, preach: 1700, race: 320, nap: 420, trip: 620, woo: 700, dice: 500, grab: 60, loot: 5, pray: 5, pet: 260 },   // aynı işin arası (oyun dk)
};
const WL_OF = { loot: 'body', pray: 'body', grab: 'it', horse: 'h', pet: 'h', row: 'f', repay: 'foe', race: 'o', woo: 'w', dice: 'd' };   // işin hedefi wlThink'in gördüklerinden hangisi
const WL_LONG = ['horse', 'revenge', 'arrest', 'black', 'snitch'];   // arası kayda da yazılır

const DailySystems = {
  wlCd(k) { const N = this.ncr, c = WL_LONG.includes(k) ? (N.cd || (N.cd = {})) : (this._wlC || (this._wlC = {})); return !(c[k] > this.clock); },
  wlCdSet(k) { const N = this.ncr, c = WL_LONG.includes(k) ? (N.cd || (N.cd = {})) : (this._wlC || (this._wlC = {})); c[k] = Math.round(this.clock + (WL.CD[k] || 60) * rnd(0.8, 1.3)); },
  wlFree(e) {
    return e.kind === 'npc' && !!e.res && !e.res.temp && !e.dead && !e.remove && !e.hide && !e.bound && !e.hostile && !e.nc && !e.jail && !e.wl && !e.cer && !e.race && !e.job && !e.quest && !e.tale && !e.event && !e.staffOf && !e.seatB && !e.talk && !e.mourning && !e.feud && !e.fire && !e.favAsk && !e.witness && !e.guard && !e.bizS && e.shopFor === undefined && !e.browseB && !e.walkStyle && !e.mounted
      && (e.state === 'idle' || e.state === 'walk' || e.state === 'sit') && !(e.plan && ['cer', 'fire', 'lamps', 'church', 'school', 'in'].includes(e.plan.act)) && !this.world.indoorPx(e.x, e.y) && !this.fabBusy(e.res);   // fabrika işçisi mesaisinde boşta değildir (js/factory.js)
  },
  /* saniyede bir (js/ceremony.js lifeTick): sırası gelen bir kişi çevresine bakar */
  wlTick() {
    const P = this.player; if (this.state !== 'play' || P.hp <= 0 || (this.jail && this.jail.me) || (typeof Film !== 'undefined' && Film.cur) || this._fireS) return; let n = 0; const H = this.horse; if (H && H.thief && (H.thief.remove || H.thief.dead || H.thief.bound || !H.thief.wl || !this.ents.includes(H.thief))) this.wlLoose(H.thief, false); const L = [];
    for (const e of this.ents) { if (e.wl) { n++; continue; } if (e.kind !== 'npc' || !e.res || Math.abs(e.x - P.x) > WL.R || Math.abs(e.y - P.y) > WL.R) continue; if (e.wlT === undefined) { e.wlT = this.t + rnd(4, 20); continue; } if (e.wlT <= this.t && this.wlFree(e)) L.push(e); }
    L.sort((a, b) => a.wlT - b.wlT); const e = L[0]; if (e) { e.wlT = this.t + rnd(12, 26); if (n < WL.MAX) this.wlThink(e); }
  },
  /* gördükleri, bildikleri ve derdiyle seçenekler */
  wlThink(e) {
    const P = this.player, r = e.res, W = this.wil(e), v = this.wilWoe(r), op = this.opOf(r), kid = this.isKid(e), h = this.hour, night = h >= 20.5 || h < 5.5, pd = dist(e.x, e.y, P.x, P.y), w = this.wilHas(r), O = [{ k: 'on', v: WL.STAY, p: 1, c: 0, why: 'yoluna bakar' }], own = r._did || (r._did = {}), cd = (k) => this.wlCd(k) && !(own[k] > this.clock), g = v ? WOES[v.k].g : 0;
    const see = (o, R) => dist2(o.x, o.y, e.x, e.y) < R * R && this.los(e.x, e.y, o.x, o.y), seen = {}, watch = (R = 150) => R in seen ? seen[R] : seen[R] = this.ents.some(o => o !== e && o.kind === 'npc' && !o.dead && !o.hide && o.state !== 'sleep' && dist2(o.x, o.y, e.x, e.y) < R * R && this.los(o.x, o.y, e.x, e.y)) || (pd < R && this.los(P.x, P.y, e.x, e.y)), T = {};
    if (!kid) {
      const b = this.ents.find(o => o.kind === 'npc' && o.dead && !o.remove && !o.gr && P.carry !== o && !o.wlSeen && !(o.rot > 3) && see(o, 210)); if (b) { T.body = b; if (!b.looted && cd('loot')) O.push({ k: 'loot', v: 0.45 + W.greed * 0.4 + g * 0.12, p: watch(170) ? 0.4 : 0.85, c: 0.5, b: -W.heart * 0.42, why: 'cepleri dolu olabilir' }); if (cd('pray')) O.push({ k: 'pray', v: 0.5, p: 0.95, c: 0, b: W.heart * 0.26 - 0.1, why: 'ölünün başında durur' }); }
      const it = cd('grab') && this.ents.find(o => (o.kind === 'gun' || o.kind === 'pelt') && !o.remove && !o.keep && o.age > 15 && see(o, 170) && dist2(o.x, o.y, P.x, P.y) > 70 * 70); if (it) { T.it = it; O.push({ k: 'grab', v: 0.5 + W.greed * 0.2, p: 0.85, c: 0.1, why: 'yerde bir şey var' }); }
      const H = this.horse; if (H && !H.dead && !H.rider && !H.thief && H !== P.riding && !H.remove && !this.favHorseIs(H) && see(H, 210)) { const far = dist(P.x, P.y, H.x, H.y); T.h = H; if (far > 210 && this.day > 3 && cd('horse') && !(H.load && H.load.length)) O.push({ k: 'horse', v: 0.3 + W.greed * 0.4 + g * 0.2 + (v && v.k === 'dream' ? 0.15 : 0), p: 0.25 + W.nerve * 0.35 + (night ? 0.15 : 0) - (watch() ? 0.35 : 0), c: 0.75, b: -W.heart * 0.4 - (op > 15 ? 0.4 : 0), why: 'sahipsiz duran at' }); else if (cd('pet')) O.push({ k: 'pet', v: 0.4, p: 1, c: 0, b: W.heart * 0.14 - 0.04, why: 'atı sever' }); }
      if (!P.masked && pd < 330 && this.los(e.x, e.y, P.x, P.y) && !this.insideB) {
        if (P.hp < P.maxHp * 0.42 && this.law.level === 0 && cd('aid')) O.push({ k: 'aid', v: 0.62, p: 0.95, c: 0.05, b: W.heart * 0.34 + op / 300 - 0.16, why: 'yarasını sarar' });
        const foe = this.ents.find(o => o.kind === 'npc' && o.hostile && o.aggro && !o.dead && !o.bound && !o.isLaw && dist2(o.x, o.y, P.x, P.y) < 330 * 330); if (foe && cd('repay') && ((w && w.owe) || op > 45)) { T.foe = foe; O.push({ k: 'repay', v: 0.85, p: 0.35 + W.nerve * 0.5, c: 0.5, b: w && w.owe ? 0.16 : 0, why: 'borcunu öder' }); }
        const bo = this.law.bounty; if (bo >= 8 && this.law.level === 0 && !this.anonymous()) {
          if (cd('snitch') && op < 40) O.push({ k: 'snitch', v: 0.72, p: 0.62, c: 0.2, b: W.greed * 0.1 - op / 250 + W.heart * 0.05 - 0.12, why: 'başındaki ödülü biliyor' }); if (cd('black') && pd > 40) O.push({ k: 'black', v: 0.6, p: 0.2 + W.wits * 0.3 + W.nerve * 0.15, c: 0.35, b: W.greed * 0.2 - W.heart * 0.25 - 0.06, why: 'susmak para eder' });
          if (bo >= 25 && cd('arrest') && e.sex === 'm' && r.occ !== 'elder') O.push({ k: 'arrest', v: 0.8, p: 0.05 + W.nerve * 0.5 - (P.isArmed ? 0.12 : 0), c: 0.75, b: g * 0.12, why: 'ödülü kendi alır' });
        }
        if (op <= -42 && cd('revenge') && this.day > 2) O.push({ k: 'revenge', v: 0.75, p: 0.05 + W.nerve * 0.5, c: 0.6, b: W.temper * 0.3 - W.heart * 0.2, why: 'hesabı kapanmadı' });
        if (op >= 24 && this.law.level === 0 && pd < 200) { if (cd('gift')) O.push({ k: 'gift', v: 0.5, p: 1, c: 0, b: W.heart * 0.16 + op / 500 - 0.14, why: 'gönlünden koptu' }); }
        if (v && v.k !== 'grudge' && v.k !== 'rival' && g === 1 && op > -10 && cd('beg') && pd < 240 && P.money > v.a) O.push({ k: 'beg', v: 0.55, p: 0.3 + W.wits * 0.2, c: 0.1, b: (1 - W.nerve) * 0.06 - 0.03, why: 'yardım ister' });
        if (cd('follow') && pd < 200 && this.moodOf(r) !== 'shy') O.push({ k: 'follow', v: 0.4, p: 0.9, c: 0, b: W.whim * 0.14 + (this.moodOf(r) === 'gossip' ? 0.08 : 0) + (P.carry && P.carry.kind === 'npc' ? 0.2 : 0) - 0.05, why: 'merak eder' });
      }
      const f = v && v.who && cd('row') && this.wilWho(r, v.who), fe = f && f.ent; if (fe && this.wlFree(fe) && dist2(fe.x, fe.y, e.x, e.y) < 620 * 620) { T.f = fe; O.push({ k: 'row', v: 0.6, p: 0.55 + W.nerve * 0.3, c: 0.15, b: W.temper * 0.24 - (see(fe, 200) ? 0 : 0.06), why: 'hesap sorar' }); }   // kinli olan arar bulur
      if (v && v.k === 'rival' && cd('woo')) { const x = this.ents.find(o => o.res && o.sex !== e.sex && !o.res.sp && !this.isKid(o) && o.res.occ !== 'elder' && o.res.id !== v.who && this.wlFree(o) && dist2(o.x, o.y, e.x, e.y) < 420 * 420); if (x) { T.w = x; O.push({ k: 'woo', v: 0.62, p: 0.4 + W.nerve * 0.4, c: 0.1, why: 'çiçek götürür' }); } }
      if (h > 9 && cd('dice') && this.moodOf(r) !== 'pious' && (W.greed > 0.5 || W.whim > 0.55) && this.wilPurse(r) > 1) { const x = this.ents.find(o => o !== e && !this.isKid(o) && this.wlFree(o) && see(o, 130)); if (x && this.wilPurse(x.res) > 1) { T.d = x; O.push({ k: 'dice', v: 0.46, p: 0.8, c: 0.1, b: W.greed * 0.08 + W.whim * 0.08, why: 'zar atalım mı?' }); } }
      if (!night && h > 8) { if (cd('sing') && W.whim > 0.45 && this.moodOf(r) !== 'grumpy' && this.moodOf(r) !== 'shy') O.push({ k: 'sing', v: 0.36, p: 1, c: 0, b: W.whim * 0.14, why: 'canı şarkı çekti' }); if (cd('preach') && (this.moodOf(r) === 'pious' || W.whim > 0.7) && W.nerve > 0.4) O.push({ k: 'preach', v: 0.36, p: 1, c: 0, b: W.whim * 0.1 + 0.02, why: 'söyleyecek sözü var' }); if (cd('nap') && (r.occ === 'elder' || r.occ === 'drifter' || (h > 12 && h < 15)) && e.state !== 'sit') O.push({ k: 'nap', v: 0.38, p: 1, c: 0, b: 0.06, why: 'gözleri kapanıyor' }); if (cd('trip') && h > 8 && h < 15 && ['drifter', 'laborer', 'lumberman', 'farmhand', 'miner', 'dockhand'].includes(r.occ) && r.sex === 'm') O.push({ k: 'trip', v: 0.4, p: 0.9, c: 0.05, b: W.nerve * 0.1 + (this.wilPurse(r) < 3 ? 0.07 : 0) - 0.03, why: 'ava gider' }); }
    } else if (!night) {
      if (cd('race')) { const o = this.ents.find(q => q !== e && this.isKid(q) && this.wlFree(q) && see(q, 90)); if (o) { T.o = o; O.push({ k: 'race', v: 0.6, p: 0.9, c: 0, why: 'var mısın?' }); } } if (cd('follow') && pd < 160 && !P.masked) O.push({ k: 'follow', v: 0.5, p: 0.9, c: 0, b: W.whim * 0.1, why: 'kovboyun peşine düşer' });
    }
    if (O.length < 2) return false; const o = this.wilPick(e, O, 'day'); if (!o || o.k === 'on') return false; return this.wlStart(e, o.k, T);
  },
  favHorseIs(h) { return !!(h && h.fav); },
  wlStart(e, k, o = {}) {
    if (!this.wlFree(e) || (WL_OF[k] && !o[WL_OF[k]])) return false; const w = { k, st: 'go', tm: 0, age: 0, o: o[WL_OF[k]] || null, b: o.b || null, q: o.q || null }; if (k === 'trip') { w.o = this.ents.filter(q => q.kind === 'horse' && q.hitch && q.owner === 'npc' && !q.rider && !q.dead && !q.remove && !q.fav && dist2(q.x, q.y, e.x, e.y) < 420 * 420).sort((a, b) => dist2(a.x, a.y, e.x, e.y) - dist2(b.x, b.y, e.x, e.y))[0]; if (!w.o) return false; }
    if (k === 'nap') { const s = this.freeSeat(e.res.t, e); if (!s || dist2(s.x, s.y, e.x, e.y) > 320 * 320) return false; w.s = s; } if (e.state === 'sit') e.state = 'idle'; e.goal = null; e.nav = null; e.anim = null; e.pauseT = 0; e.carry2 = null; e.wl = w; this.wlCdSet(k); (e.res._did || (e.res._did = {}))[k] = this.clock + (WL.CD[k] || 60) * 3;   // aynı kişi aynı şeyi üst üste yapmaz
   
    if (k === 'row' || k === 'race' || k === 'dice' || k === 'woo') { const t = w.o; if (t.state === 'sit') t.state = 'idle'; t.goal = null; t.nav = null; t.anim = null; t.wl = { k: k + '2', st: 'go', tm: 0, age: 0, o: e }; } return true;
  },
  wlEnd(e, line, d = 2.4) {
    const w = e.wl; if (!w) return; e.wl = null; e.act3 = null; if (e.low) { e.low.on = false; e.low.hold = 0; } e.gAim = false; e.floorSit = false; e.anim = null; e.swing = 0; e.goal = null; e.nav = null; e.navFb = null; if (w.arm) e.weapon = null; if (e.state === 'sit') e.state = 'idle'; if (w.k === 'horse' && this.horse && this.horse.thief === e) this.wlLoose(e, false); if (line) { e.say(line, d); if (dist2(e.x, e.y, this.player.x, this.player.y) > 180 * 180) Bubbles.add(e, line, d); }
    const o = w.o; if (o && o.wl && o.wl.o === e && (w.k === 'row' || w.k === 'race' || w.k === 'dice' || w.k === 'woo')) this.wlEnd(o);
  },
  /* NPC.update kancası */
  wlNpc(e, dt, pd) {
    const w = e.wl, P = this.player; w.tm += dt; w.age += dt; if (!e.res || (w.o && w.o.wl && !w.o.res) || w.age > 100 || e.hostile || e.dead || e.bound || e.talk || (e.state !== 'idle' && e.state !== 'sit' && e.state !== 'walk')) { this.wlEnd(e); return false; } if (e.state === 'walk') e.state = 'idle';
    if (w.k !== 'horse' && w.k !== 'trip' && this.perceive(e, dt)) return true; const S = this['wl_' + w.k]; if (!S) { this.wlEnd(e); return false; }
    const go = (x, y, sp, near = 8, ig = null) => this.navGo(e, x, y, dt, sp, { near, ignore: ig }), face = (o, k = 6) => { e.ang = turnTo(e.ang, Math.atan2(o.y - e.y, o.x - e.x), dt * k); }, st = (s) => { w.st = s; w.tm = 0; e.nav = null; e.navFb = null; }, say = (L, d = 2.6) => { const s = pick(L); e.say(s, d); if (pd > 180) Bubbles.add(e, s, d); };
    S.call(this, e, w, { dt, pd, P, go, face, st, say }); return true;
  },
  wlCrowd(e, r, L) { let n = 0; for (const o of this.ents) if (o !== e && o.kind === 'npc' && o.res && !o.wl && !o.talk && !o.hide && !o.dead && !o.nc && o.state !== 'sit' && dist2(o.x, o.y, e.x, e.y) < r * r && n < 4) { n++; o.pauseT = Math.max(o.pauseT || 0, rnd(4, 7)); o.ang = Math.atan2(e.y - o.y, e.x - o.x); if (L && chance(0.4)) Bubbles.add(o, sayPick(L), 2.2); } return n; },

  /* ---------------- ölü, eşya ---------------- */
  wl_loot(e, w, q) {
    const b = w.o; if (!b || b.remove || b.looted || !this.bodyOn(b)) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.go(b.x, b.y, 38, 11, b) !== 'moving') q.st(dist2(e.x, e.y, b.x, b.y) < 24 * 24 ? 'look' : 'x'); return; } if (w.st === 'x') { this.wlEnd(e); return; }
    e.mv = 0; if (w.st === 'look') { e.ang += Math.sin(w.tm * 2.6) * q.dt * 3; if (w.tm > 1.8) q.st('take'); return; } q.face(b, 8); LowPose.hold(e, 'loot', { x: b.x, y: b.y, dur: 3.2 }); if (q.pd < 130 && w.tm > 0.8 && !w.hey && this.los(e.x, e.y, q.P.x, q.P.y)) { w.hey = 1; q.say([Tr('Nabzına bakıyordum.'), Tr('Bana borcu vardı.')]); }
    if (w.tm < 3.2) return; b.looted = true; b.wlSeen = 1; this.wilPay(e.res, Math.round((rnd(0.5, 3) + (b.money || 0)) * 100) / 100); b.money = 0; const c = this.ents.find(o => o.isLaw && !o.hide && !o.dead && dist2(o.x, o.y, e.x, e.y) < 200 * 200 && this.los(o.x, o.y, e.x, e.y)); this.wlEnd(e); if (c) { c.say(Tr('Hey! Ölüyü rahat bırak!'), 2.6); e.state = 'flee'; e.t = 7; e.threat = c; }
  },
  wl_pray(e, w, q) {
    const b = w.o; if (!b || b.remove || !this.bodyOn(b)) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.go(b.x, b.y, 34, 18, b) !== 'moving') q.st('pray'); return; } e.mv = 0; q.face(b); LowPose.hold(e, LowPose.grief(e)); if (!w.said && w.tm > 0.8) { w.said = 1; q.say([Tr`Toprağın bol olsun, ${b.name}.`, Tr('Kim yaptı bunu sana?'), Tr('Dün konuşmuştuk. Dün.')], 3.2); } if (w.tm > 6.5) { b.wlSeen = 1; this.wlEnd(e); e.shockT = this.clock + 200; }
  },
  wl_grab(e, w, q) {
    const o = w.o, P = q.P, W = this.wil(e); if (w.st === 'back') { if (q.pd > 420 || w.tm > 20) { this.wlEnd(e); return; } if (q.pd > 24) { q.go(P.x, P.y, 50, 20, P); return; } o.remove = false; o.x = P.x + Math.cos(P.ang) * 11; o.y = P.y + Math.sin(P.ang) * 11; o.age = 0; o.keepT = 1; this.addEnt(o); this.wlEnd(e, pick([Tr('Bunu sen düşürdün galiba.'), Tr('Yerde buldum. Benim değil, sende dursun.')]), 3); return; }
    if (!o || ((o.remove || !this.ents.includes(o)) && !w.took)) { this.wlEnd(e); return; } if (w.st !== 'take' && q.go(o.x, o.y, 38, 9) === 'moving') return; if (w.st === 'go') { q.st('take'); return; } e.mv = 0; LowPose.hold(e, 'pick', { x: o.x, y: o.y, dur: 1.05 }); if (w.tm < 0.6) return; if (!w.took) { o.remove = true; w.took = 1; } if (w.tm < 1) return; if (W.heart > 0.5 && q.pd < 340 && !q.P.masked) { q.st('back'); return; } this.wilPay(e.res, rnd(0.5, 3)); this.wlEnd(e, W.greed > 0.5 ? pick([Tr('Bulan alır.'), Tr('Bugün talihim döndü.')]) : null, 2);
  },

  /* ---------------- atın ---------------- */
  wl_pet(e, w, q) { const h = w.o; if (!h || h.remove || h.rider || h.dead || dist2(h.x, h.y, e.x, e.y) > 320 * 320) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.go(h.x + 11, h.y + 8, 32, 8, h) !== 'moving') q.st('pat'); return; } e.mv = 0; q.face(h); if (!e.anim) this.setAnim(e, 'pat', 4); if (!w.said) { w.said = 1; q.say([Tr('Sen ne güzel şeysin.'), Tr('Aç mısın, kızım?'), Tr('Sahibin sana iyi bakıyor mu?')]); } if (w.tm > 5) this.wlEnd(e); },
  wl_horse(e, w, q) {
    const h = this.horse, P = q.P, dt = q.dt; if (!h || h.dead || (w.st !== 'ride' && (h.rider || h.remove || P.riding === h))) { this.wlEnd(e); return; }
    if (w.st === 'go') { const near = dist(P.x, P.y, h.x, h.y) < 120; e.act3 = dist2(e.x, e.y, h.x, h.y) < 110 * 110 ? NC_POSE.sneak : null; if (near) { this.wlEnd(e, pick([Tr('Senin mi? Güzel at.'), Tr('Boştaydı, bağlayacaktım.')]), 2.6); return; } if (q.go(h.x + 11, h.y + 8, 40, 8, h) !== 'moving') { if (dist2(e.x, e.y, h.x, h.y) > 24 * 24) this.wlEnd(e); else q.st('calm'); } return; }
    if (w.st === 'calm') { e.act3 = null; e.mv = 0; q.face(h); if (!e.anim) this.setAnim(e, 'pat', 3); if (dist2(P.x, P.y, h.x, h.y) < 90 * 90) { this.wlEnd(e, Tr('Senin mi? Güzel at.')); return; } if (w.tm < 2.6) return; const i = this.ents.indexOf(h); if (i < 0) { this.wlEnd(e); return; } this.ents.splice(i, 1); h.thief = e; e.mounted = Object.assign({}, h.look); const sx = e.x, sy = e.y; e.x = h.x; e.y = h.y; e.ang = e.hAng = h.ang; Juice.hop(e, true, { sx, sy, hx: h.x, hy: h.y, ha: h.ang }); Audio_.neigh(e.x, e.y); e.ncw = { k: 'horse', u: this.clock + NC.WANT, nm: e.name, lk: e.look, r: e.res.id }; UI.feed(Tr`🐴 ${e.name} atını çalıyor! Islık çal.`, 'warn'); q.st('ride'); return; }
    h.x = e.x; h.y = e.y; h.ang = e.hAng === undefined ? e.ang : e.hAng; if (!e.mounted) { this.wlLoose(e, true); return; }
    if (!w.way) { const g = this.ncEdge(e.res.t, e) || [e.x, e.y + 300], a = Math.atan2(g[1] - P.y, g[0] - P.x); w.way = [g, [g[0] + Math.cos(a) * 1500, g[1] + Math.sin(a) * 1500]]; w.age = 0; } const g = w.way[0]; w.age = Math.min(w.age, 40); const r = this.navGo(e, g[0], g[1], dt, 116, { near: 40 }); if (r !== 'moving' && w.way.length > 1) w.way.shift(); if (w.tm > 50 || (q.pd > 1000 && !this.onScreen(e.x, e.y, 60))) { this.wlLoose(e, false); e.wl = null; e.remove = true; e.res.inside = null; UI.feed(Tr('Atın uzaklaştı. Islık çalarsan döner.'), 'warn'); this.ncWanted(e.res.t, 'horse', { res: e.res, nm: e.name, lk: e.look }); this.wilLearn(e, 'horse', true); }
  },
  /* biniciden kalan at: çalınmışsa oyuncunun kendi atıdır */
  mountDrop(e, p) { const h = this.horse; if (h && h.thief === e) { h.thief = null; h.x = p[0]; h.y = p[1]; h.spd = 0; e.wl = null; const i = this.ents.indexOf(h); if (i >= 0) this.ents.splice(i, 1); return h; } return new Horse(p[0], p[1], 'mustang', { look: e.mounted, owner: 'npc' }); },
  /* at yeniden oyuncunun: thrown ise hırsızı sırtından atmıştır */
  wlLoose(e, thrown) {
    const h = this.horse; if (!h || h.thief !== e) return; h.thief = null; h.x = e.x; h.y = e.y; h.spd = 0; h.state = 'idle'; h.t = 2; if (!this.ents.includes(h)) this.ents.push(h); e.mounted = null; e.hAng = undefined; if (!thrown) return;
    e.wl = null; e.act3 = null; const a = h.ang + Math.PI / 2, land = this.fallSpot(h.x, h.y, a, 15); Juice.fall(e, { x0: h.x, y0: h.y, x1: land[0], y1: land[1], dur: 0.45, peak: 6, then: (n) => { if (!n.dead && !n.bound) { n.down(7, true); } } }); this.wilLearn(e, 'horse', false); this.setAnim(e, null);
  },
  /* ıslık (js/systems.js whistle): çalınan at duyarsa şaha kalkıp hırsızı atar */
  wlWhistle() { const h = this.horse, e = h && h.thief; if (!e || dist2(e.x, e.y, this.player.x, this.player.y) > 900 * 900) return; Audio_.neigh(e.x, e.y); UI.feed(Tr`🐴 ${h.name} seni duydu, ${e.name} yere yapıştı!`, 'ok'); h.addBond(4); this.wlLoose(e, true); },

  /* ---------------- oyuncuyla ---------------- */
  wl_aid(e, w, q) { const P = q.P; if (q.pd > 420 || P.hp > P.maxHp * 0.8) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.pd > 24) { q.go(P.x, P.y, 58, 20, P); return; } q.st('wrap'); q.say([Tr('Dur, kanıyorsun. Kıpırdama.'), Tr('Otur şuraya. Bakayım.')]); return; } e.mv = 0; q.face(P); if (!e.anim) this.setAnim(e, 'tie', 2.6); if (q.pd > 40) { q.st('go'); return; } if (w.tm < 2.6) return; P.hp = Math.min(P.maxHp, P.hp + 28); Audio_.play('cloth', { vol: 0.5 }); UI.feed(Tr`${e.name} yaranı sardı.`, 'ok'); this.resOpinion(e, 3); this.wlEnd(e, pick([Tr('Doktora görün yine de.'), Tr('Bana da biri yapmıştı.')]), 2.6); },
  wl_repay(e, w, q) { const f = w.o; if (!f || f.dead || !f.hostile) { this.wlEnd(e); return; } e.weapon = e.weapon || 'cattleman'; const m = this.wilHas(e.res); if (m) delete m.owe; e.wl = null; e.say(sayPick([Tr('Yalnız değilsin! Sana borcum var!'), Tr('Çekil önünden, serseri!')]), 2.8); if (dist2(e.x, e.y, f.x, f.y) < 680 * 680) this.defStart(e, f); },
  wl_gift(e, w, q) { const P = q.P; if (q.pd > 300 || this.insideB || P.riding) { this.wlEnd(e); return; } if (q.pd > 26) { q.go(P.x, P.y, 44, 22, P); return; } e.mv = 0; q.face(P); if (!w.said) { w.said = 1; w.tm = 0; const id = pick(['bread', 'jerky', 'apple', 'tobacco', 'coffee'].filter(i => ITEMS[i])); P.addItem(id); this.setAnim(e, 'gesture'); q.say([Tr('Bunu sana ayırmıştım.'), Tr('Fazla geldi. Sen ye.'), Tr('Geçen günkü iyiliğin için.')], 3); } if (w.tm > 2.2) this.wlEnd(e); },
  wl_beg(e, w, q) { const P = q.P, v = this.wilWoe(e.res); if (!v || q.pd > 340 || this.insideB) { this.wlEnd(e); return; } if (!w.said && q.pd > 26) { q.go(P.x, P.y, 42, 22, P); return; } e.mv = 0; q.face(P); if (!w.said) { w.said = 1; w.tm = 0; e.res._told = 1; const s = this.wilWoeText(e.res, v); e.say(s || Tr('Bir dakikan var mı?'), 4); this.setAnim(e, 'shrug'); } if (w.tm > 11) this.wlEnd(e, pick([Tr('Peki. Sormamış olayım.'), Tr('Anladım. Herkesin derdi kendine.')])); },
  wl_follow(e, w, q) {
    const P = q.P, body = P.carry && P.carry.kind === 'npc', kid = this.isKid(e); if (q.pd > 330 || this.insideB || P.riding || w.age > 26) { this.wlEnd(e, kid && w.age > 10 ? pick([Tr('Ben de büyüyünce böyle yürüyeceğim!'), Tr('Annem çağırıyor!')]) : null); return; }
    const look = Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))) < 0.6; if (body && q.pd < 150) { if (!w.said) { w.said = 1; w.tm = 0; q.say([Tr('Omzundaki... uyuyor mu?'), Tr('Arkadaşın iyi mi?')], 3); } e.mv = 0; q.face(P); if (w.tm > 3) { this.wlEnd(e, Tr('Ben bir şey görmedim!')); e.state = 'flee'; e.t = 5; } return; }
    if (look && q.pd < 130 && !kid) { e.mv = 0; if (!w.act) { w.act = 1; this.setAnim(e, 'watch'); e.ang += 1.8; } if ((w.lk = (w.lk || 0) + q.dt) > 4) this.wlEnd(e, pick([Tr('Ne? Ben de bu tarafa gidiyorum.'), Tr('Yeni yüzleri merak ederim.')])); return; } w.act = 0; if (kid && !w.said && w.age > 3) { w.said = 1; q.say([Tr('Silahını gösterir misin?'), Tr('Hiç haydut gördün mü?'), Tr('Atın ne kadar hızlı?')], 3); }
    if (q.pd > (kid ? 34 : 62)) q.go(P.x, P.y, kid ? 56 : 40, kid ? 28 : 54, P); else { e.mv = 0; q.face(P); }
  },
  wl_snitch(e, w, q) {   // başındaki ödülü bilen kanuna gider
    if (this.law.level > 0 || this.law.bounty < 3) { this.wlEnd(e); return; } if (!w.tg || w.tm > 3) { w.tg = this.reportTarget(e); w.tm = 0; if (!w.tg) { this.wlEnd(e); return; } } const g = w.tg, x = g.door ? g.door.x || g.x : g.x, y = g.y; if (!w.said) { w.said = 1; if (q.pd < 220) q.say([Tr('Bu yüzü bir yerden tanıyorum...'), Tr('İlandaki yüz bu.')]); } if (q.go(x, y, 60, g.door ? 9 : 22, g.door ? null : g) === 'moving') return;
    const P = q.P; if (dist2(P.x, P.y, e.x, e.y) < 1300 * 1300 && !this.anonymous()) { this.law.level = 1; this.law.lastX = P.x; this.law.lastY = P.y; this.law.spawnT = 8; UI.feed(Tr`${e.name} seni kanuna bildirdi.`, 'law'); this.wilPay(e.res, 2); } if (g.kind === 'npc') g.say(Tr('İlandaki mi? Nerede?'), 2.4); this.wlEnd(e, Tr('Şu yana gitti! Ödülümü unutma!'));
  },
  wl_black(e, w, q) {
    const P = q.P; if (this.law.bounty < 3 || q.pd > 340 || this.insideB) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.pd > 26) { q.go(P.x, P.y, 46, 22, P); return; } q.st('ask'); w.m = Math.max(2, Math.round(Math.min(P.money * 0.4, this.law.bounty * 0.25))); q.say([Tr`Yüzünü ilanda gördüm. ${fmtMoney(w.m)} verirsen kör olurum.`, Tr`Şerif şurada, ben buradayım. ${fmtMoney(w.m)}.`], 4.4); this.setAnim(e, 'rub'); return; } e.mv = 0; q.face(P); if (w.tm > 12 || q.pd > 150) { this.wlEnd(e, Tr('Sen bilirsin. Şerif de bilsin.')); this.wlForce(e, 'snitch'); }
  },
  wl_arrest(e, w, q) {   // ödülü kendi almaya kalkan
    const P = q.P, W = this.wil(e); if (this.law.bounty < 6 || this.law.level > 0 || this.insideB || q.pd > 380) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.pd < 120) e.act3 = NC_POSE.sneak; if (q.pd > 34) { q.go(P.x, P.y, q.pd < 120 ? 36 : 48, 28, P); return; } e.act3 = null; e.weapon = e.weapon || 'cattleman'; w.arm = 1; q.st('hold'); q.say([Tr`Başında ${fmtMoney(this.law.bounty)} var. Ellerini görebileyim.`, Tr('Kıpırdama! Bu benim ilk yakalamam, ellerim titriyor!')], 4.4); return; }
    e.mv = 0; e.gAim = true; q.face(P, 8); if (P.isArmed && (P.aiming || P.rsAim) && Math.abs(angDiff(P.aimAng, Math.atan2(e.y - P.y, e.x - P.x))) < 0.5) { if (W.nerve > 0.62) { this.wlEnd(e); this.cmTurnOn(e); } else { this.wlEnd(e, Tr('Tamam! Ben sadece sordum!')); e.state = 'flee'; e.t = 8; } return; } if (q.pd > 120 || w.tm > 14) { this.wlEnd(e, W.nerve > 0.5 ? Tr('Kaçtığını herkese söylerim!') : Tr('Neyse. Zaten evdekiler istemiyordu.')); if (W.nerve > 0.5) this.wlForce(e, 'snitch'); }
  },
  wl_revenge(e, w, q) {   // senden kötülük görmüş
    const P = q.P, W = this.wil(e); if (this.insideB || q.pd > 400) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.pd > 40) { q.go(P.x, P.y, 50, 34, P); return; } q.st('talk'); const m = this.mem(e.res); q.say(m.slain ? [Tr`${m.slain.n || ''} için geldim. Hatırlıyor musun?`] : [Tr('Bana yaptığını unuttum mu sandın?'), Tr('Şimdi yüzüme bak.')], 3.4); this.setAnim(e, 'fist', 2.6); return; } e.mv = 0; q.face(P); if (w.tm < 3) return;
    const o = this.wilPick(e, [{ k: 'gun', v: 0.7, p: W.nerve * 0.7, c: 0.6, b: W.temper * 0.16 - W.heart * 0.2, why: 'kan ister' }, { k: 'fist', v: 0.6, p: 0.4 + W.nerve * 0.3, c: 0.2, why: 'yumruk konuşur' }, { k: 'spit', v: 0.4, p: 1, c: 0, why: 'tükürür gider' }], 'revenge'); this.wlEnd(e); if (o.k === 'gun') { e.say(Tr('Çek silahını!'), 2); this.cmTurnOn(e); } else if (o.k === 'fist') { e.brawl = { hits: 0, free: 0, fought: true, yielded: false, won: false, t: this.t }; this.brawlStart(e); } else { e.say(sayPick([Tr('Tüh! Sana kurşun bile yazık.'), Tr('Tanrı seni görüyor.')]), 2.6); this.resOpinion(e, 6); }
  },
  wlForce(e, k) { const s = this.ncr.cd && this.ncr.cd[k]; if (this.ncr.cd) delete this.ncr.cd[k]; const ok = this.wlStart(e, k); if (!ok && s && this.ncr.cd) this.ncr.cd[k] = s; return ok; },

  /* ---------------- kendi aralarında ---------------- */
  wl_row(e, w, q) {   // kavga: laf, itiş, yumruk ya da barış
    const o = w.o, W = this.wil(e); if (!o || o.dead || o.remove || !o.wl || o.wl.o !== e || dist2(o.x, o.y, e.x, e.y) > 330 * 330) { this.wlEnd(e); return; } const v = this.wilWoe(e.res), d = dist(e.x, e.y, o.x, o.y);
    if (w.st === 'go') { if (d > 24) { q.go(o.x, o.y, 48, 20, o); return; } q.st('talk'); w.i = 0; return; }
    if (w.st === 'talk') {
      e.mv = 0; q.face(o); if (w.tm < w.i * 2.7) return; const L = [[e, this.wlGripe(v)], [o, pick([Tr('Yine mi sen? Bırak bu işi.'), Tr('Neyden bahsettiğini bilmiyorum.'), Tr('Herkes duydu, sesini alçalt.')])], [e, pick([Tr('Herkes duysun!'), Tr('Bana bunu ödeyeceksin!')])]][w.i]; if (L) { Bubbles.add(L[0], L[1], 2.6); this.setAnim(L[0], L[0] === e ? 'fist' : 'cross', 2.4); if (w.i === 0) this.wlCrowd(e, 130, [Tr('Yine başladılar.'), Tr('Kavga var!'), Tr('Şerifi çağırsak mı?')]); w.i++; return; }
      const c = this.ents.find(z => z.isLaw && !z.dead && !z.hide && !z.nc && !z.post && dist2(z.x, z.y, e.x, e.y) < 190 * 190), X = this.wil(o), k = this.wilPick(e, [{ k: 'hit', v: 0.7, p: 0.3 + W.nerve * 0.4 - (c ? 0.35 : 0), c: 0.35, b: W.temper * 0.2 - W.heart * 0.15, why: 'yumruğunu sıkar' }, { k: 'go', v: 0.45, p: 1, c: 0, why: 'söylenip gider' }, { k: 'sorry', v: 0.4, p: 0.4 + X.heart * 0.5, c: 0.1, b: W.heart * 0.22, why: 'barışır' }], 'row');
      if (k.k === 'go') { Bubbles.add(e, sayPick([Tr('Bu burada bitmedi.'), Tr('Gözüm üstünde.')]), 2.4); this.wlEnd(e); return; } if (k.k === 'sorry') { Bubbles.add(e, sayPick([Tr('Neyse. İkimiz de haksızdık.'), Tr('Yoruldum kızmaktan. Bir bira?')]), 2.8); const m = this.wilMem(e.res); m.woe = { k: 'none', u: this.day + 6 }; this.setAnim(o, 'tiphat'); this.wlEnd(e); return; } w.S = {}; q.st('fight'); o.wl.st = 'fight'; return;
    }
    const c = w.tm > 3 && this.ents.find(z => z.isLaw && !z.dead && !z.hide && !z.nc && !z.post && dist2(z.x, z.y, e.x, e.y) < 150 * 150); if (c) { c.say(sayPick([Tr('Ayrılın! İkiniz de!'), Tr('Bir tanesi daha vurursa ikisi de içeride!')]), 2.8); this.wlEnd(e); return; } if (Math.random() < q.dt * 0.25) this.wlCrowd(e, 130, [Tr('Sol taraf!'), Tr('Bir dolar şuna!'), Tr('Ayırın şunları!')]);
    const r = this.npcBout(e, o, q.dt, w.S); if (!r) return; const win = r === 'a' ? e : r === 'b' ? o : null, lose = r === 'a' ? o : e; e.wl = o.wl = null; for (const z of [e, o]) { z.act3 = null; z.goal = null; z.swing = 0; } if (win) { Bubbles.add(win, sayPick([Tr('Bu konu kapandı.'), Tr('Bir daha düşün.')]), 2.4); this.wilLearn(e, 'row', win === e); this.wilLearn(e, 'hit', win === e); if (win === e) this.wilMem(e.res).woe = { k: 'none', u: this.day + 6 }; else if (chance(this.wil(lose).temper)) this.wilSetWoe(lose.res, 'grudge', { who: win.res.id, d: 8 }); else this.wilMem(lose.res).woe = { k: 'none', u: this.day + 6 }; }
  },
  wl_row2(e, w, q) { const o = w.o; if (!o || !o.wl || o.wl.o !== e) { this.wlEnd(e); return; } if (w.st === 'fight') return; if (dist2(o.x, o.y, e.x, e.y) < 60 * 60 || w.tm > 3) { e.mv = 0; q.face(o); } },
  /* kaldırım kenarında zar: kaybeden borçlanabilir; oyuncu da bir dolar koyabilir */
  wl_dice(e, w, q) {
    const o = w.o; if (!o || o.dead || o.remove || !o.wl || o.wl.o !== e) { this.wlEnd(e); return; } if (w.st === 'go') { if (dist2(e.x, e.y, o.x, o.y) > 27 * 27) { q.go(o.x, o.y, 40, 24, o); return; } q.st('roll'); w.D = LowPose.diceNew(e, o); w.v = rndi(0, 1); Bubbles.add(e, sayPick([Tr('Bir el zar?'), Tr('Bir dolarına, hemen burada.')]), 2.4); return; }
    // ikişer atış: kim attıysa zar onun elinden çıkar, toplamı büyük olan alır (duruş ve zarlar js/lowpose.js)
    const D = w.D; e.mv = 0; q.face(o); D.t += q.dt; [e, o].forEach((a, i) => LowPose.hold(a, 'dice', { D, side: i, v: w.v, dd: LowPose.reach(D, a), hold: 0.25 }));
    const T = LowPose.turn(D), by = T.who ? o : e, near = q.pd < 260, once = (k) => D.ev !== T.i + k && (D.ev = T.i + k, true);
    if (T.i < 0) return; if (T.i < 4) {
      if (T.u > 0.6 && T.u < 1.3) { if ((D.rt = (D.rt || 0) - q.dt) <= 0) { D.rt = 0.13; if (near) Audio_.play('chip', { x: by.x, y: by.y, vol: 0.12 }); } if (T.u < 0.8 && D.wish !== T.i) { D.wish = T.i; if (T.i % 3 === 1 || chance(0.35)) Bubbles.add(T.i % 3 === 1 ? (T.who ? e : o) : by, T.i % 3 === 1 ? Tr('Nefesini üfle, üfle!') : Tr('Yedi! Hadi yedi!'), 1.8); } }
      if (T.u >= LOW.THROW && D.i !== T.i) LowPose.roll(D, T.i); if (T.u > LOW.THROW + 0.17 && T.u < 2.2 && once('a') && near) Audio_.play('chip', { x: D.x, y: D.y, vol: 0.4 });
      if (T.u > 2.3 && once('b')) { const s = D.f[0] + D.f[1]; if (s === 7 || s === 11) Bubbles.add(by, s === 7 ? Tr('Yedi! İşte bu!') : Tr('On bir! Öde bakalım.'), 2); else if (s === 3) Bubbles.add(by, Tr('Üç mü? Yine mi üç?'), 2); else if (s < 6 && chance(0.6)) Bubbles.add(by, Tr('Bir daha at, sayılmaz.'), 2); }
      return;
    }
    if (T.i === 4 && T.u < 1.5) return;
    const win = D.sum[0] >= D.sum[1] ? e : o, lose = win === e ? o : e, m = Math.round(Math.min(this.wilPurse(lose.res), rnd(0.5, 3)) * 100) / 100; this.wilPay(win.res, m); this.wilPay(lose.res, -m); Bubbles.add(win, sayPick([Tr('Teşekkür ederim, gelin yine.'), Tr('Zarlar beni seviyor.')]), 2.4); if (w.bet) { const y = chance(0.5); if (y) { this.earn(2, Tr('Zar')); } UI.feed(y ? Tr('Zar senden yana düştü.') : Tr('Zar sana gülmedi.'), y ? 'ok' : 'warn'); }
    if (this.wil(lose).temper > 0.6 && chance(0.4)) { Bubbles.add(lose, Tr('Bu zarlar hileli!'), 2.4); this.wilSetWoe(lose.res, 'grudge', { who: win.res.id, d: 4 }); } else if (this.wilPurse(lose.res) < 1 && chance(0.4)) this.wilSetWoe(lose.res, 'debt', { a: rndi(4, 9) }); this.wilLearn(lose, 'dice', false); this.wilLearn(win, 'dice', true); this.wlEnd(e);
  },
  wl_dice2(e, w, q) { const o = w.o; if (!o || !o.wl || o.wl.o !== e) { this.wlEnd(e); return; } e.mv = 0; q.face(o); },
  /* gönlünü almaya gider: gülümseme ya da omuz silkme */
  wl_woo(e, w, q) {
    const o = w.o; if (!o || o.dead || o.remove || !o.wl || o.wl.o !== e || w.tm > 30) { this.wlEnd(e); return; } if (w.st === 'go') { if (dist2(e.x, e.y, o.x, o.y) > 24 * 24) { q.go(o.x, o.y, 38, 20, o); return; } q.st('ask'); this.setAnim(e, 'tiphat'); Bubbles.add(e, sayPick([Tr('Bunu yolda gördüm, aklıma geldin.'), Tr('Akşam yürür müsün benimle?'), Tr('Ezberlemiştim, unuttum. Çiçek bu.')]), 3); return; }
    e.mv = 0; q.face(o); if (w.tm < 3.2) return; if (!w.r) { w.r = 1; const yes = chance(0.25 + this.wil(o).heart * 0.5); this.wilLearn(e, 'woo', yes); Bubbles.add(o, yes ? pick([Tr('Ne ince düşünmüşsün.'), Tr('Akşam yedide. Geç kalma.')]) : pick([Tr('Şey... teşekkürler. Başım ağrıyor.'), Tr('Bunu geçen hafta başkası da getirdi.')]), 3); this.setAnim(o, yes ? 'laugh' : 'cross', 2); this.setAnim(e, yes ? 'chest' : 'shrug', 2); if (yes) this.wilMem(e.res).woe = { k: 'none', u: this.day + 8 }; } if (w.tm > 6) this.wlEnd(e);
  },
  wl_woo2(e, w, q) { const o = w.o; if (!o || !o.wl || o.wl.o !== e) { this.wlEnd(e); return; } if (dist2(o.x, o.y, e.x, e.y) < 80 * 80) { e.mv = 0; q.face(o); } },
  wlGripe(v) { return v && v.k === 'rival' ? pick([Tr('O gülü ona sen mi verdin?'), Tr('Ondan uzak dur!')]) : pick([Tr('Sana güvenmiştim!'), Tr('O gün söylediğini unutmadım.'), Tr('Köpeğimin adını hatırlıyor musun?')]); },
  wl_race(e, w, q) {
    const o = w.o; if (!o || o.dead || o.remove || !o.wl) { this.wlEnd(e); return; } if (w.st === 'go') { e.mv = 0; q.face(o); if (!w.said) { w.said = 1; Bubbles.add(e, sayPick([Tr('Köşeye kadar yarış!'), Tr('Son varan tavuk!')]), 2); } if (w.tm < 1.8) return; const L = (e.res.t.streetPts || []).filter(s => { const d = dist2(s.x, s.y, e.x, e.y); return d > 150 * 150 && d < 300 * 300; }); if (!L.length) { this.wlEnd(e); return; } w.to = pick(L); o.wl.to = w.to; q.st('run'); o.wl.st = 'run'; return; } if (q.go(w.to.x, w.to.y, w.sp || (w.sp = rnd(76, 88)), 9) !== 'moving' || w.tm > 12) { Bubbles.add(e, sayPick([Tr('Kazandım!'), Tr('İlk ben!')]), 2); this.setAnim(o, 'laugh'); this.wlEnd(e); }
  },
  wl_race2(e, w, q) { const o = w.o; if (!o || !o.wl) { this.wlEnd(e, w.st === 'run' ? Tr('Sayılmaz! Önce başladın!') : null); return; } if (w.st !== 'run') { e.mv = 0; q.face(o); return; } if (q.go(w.to.x, w.to.y, w.sp || (w.sp = rnd(74, 90)), 9) !== 'moving') { Bubbles.add(e, Tr('Ben kazandım!'), 2); this.wlEnd(o); } },

  /* ---------------- canı istedi ---------------- */
  wl_sing(e, w, q) { e.mv = 0; e.ang += Math.sin(w.tm) * q.dt * 0.6; if (w.tm > (w.i || 0) * 3.1) { w.i = (w.i || 0) + 1; const L = [Tr('♪ Uzun yol, kısa gölge... ♪'), Tr('♪ Atım yorgun, ben yorgun... ♪'), Tr('♪ Bir ışık yanar karşı tepede... ♪'), Tr('♪ Yolum hep eve çıkar... ♪')]; if (w.i > 4) { this.wlCrowd(e, 110, [Tr('Bravo!'), Tr('Bir daha!'), Tr('Bir daha asla!')]); this.setAnim(e, 'tiphat'); e.wl = null; e.goal = null; return; } Bubbles.add(e, L[w.i - 1], 2.8); this.setAnim(e, 'chest', 2.6); if (w.i === 2) this.wlCrowd(e, 110); } },
  wl_preach(e, w, q) { e.mv = 0; if (w.tm > (w.i || 0) * 3.3) { w.i = (w.i || 0) + 1; const L = [Tr('Dinleyin! Bir dakikanızı alacağım!'), Tr('Demiryolu geldi, dürüstlük gitti!'), Tr('Dedemin zamanında kapı kilitlenmezdi!'), Tr('Söyleyeceğim bu kadar. Şapkama bozuk para atabilirsiniz.')]; if (w.i > 4) { this.wilPay(e.res, rnd(0.1, 0.8)); this.wlEnd(e); return; } Bubbles.add(e, L[w.i - 1], 3); this.setAnim(e, w.i % 2 ? 'point' : 'gesture', 2.8); if (w.i < 3) this.wlCrowd(e, 120, [Tr('Haklı aslında.'), Tr('Yine o.'), Tr('Otur aşağı!')]); } },
  wl_nap(e, w, q) { const s = w.s; if (w.st === 'go') { const r = q.go(s.x, s.y, 28, 9); if (r === 'moving') return; if (r === 'fail') { this.wlEnd(e); return; } e.state = 'sit'; e.x = s.x; e.y = s.y; if (s.ang !== undefined) e.ang = s.ang; q.st('nap'); w.age = 0; return; } e.mv = 0; e.act3 = (p) => { p[3] = [0, 0.1, 0.55]; }; if ((w.z = (w.z || 0) - q.dt) <= 0) { w.z = 2.6; Bubbles.add(e, 'z z z', 1.6); } if (q.pd < 34 && w.tm > 4 && (q.P.mv || 0) > 0.5) { this.wlEnd(e, pick([Tr('Ha? Uyumuyordum.'), Tr('Gözlerimi dinlendiriyordum.')])); return; } if (w.tm > 40) this.wlEnd(e); },
  /* ata atlar, kasabadan çıkar; birkaç saat sonra avıyla döner (js/townlife.js spawnResident) */
  wl_trip(e, w, q) {
    const h = w.o, r = e.res; if (w.st === 'go') { if (!h || h.remove || h.rider || h.dead) { this.wlEnd(e); return; } if (q.go(h.x + 11, h.y + 8, 36, 9, h) !== 'moving') { if (dist2(e.x, e.y, h.x, h.y) > 26 * 26) { this.wlEnd(e); return; } h.remove = true; const sx = e.x, sy = e.y; e.mounted = Object.assign({ blanket: '#5a4a3a' }, h.look); e.x = h.x; e.y = h.y; e.ang = e.hAng = h.ang; Juice.hop(e, true, { sx, sy, hx: h.x, hy: h.y, ha: h.ang }); if (q.pd < 240) q.say([Tr('Akşam yemeğine geyik var!'), Tr('Deh! Tüfeğimi aldım mı? Aldım.')]); q.st('ride'); } return; }
    if (!w.g) { const g = this.ncEdge(r.t, e) || [e.x + 400, e.y]; w.g = g; } const k = this.navGo(e, w.g[0], w.g[1], q.dt, 74, { near: 36 }); if (k === 'moving' && w.tm < 45) return; e.wl = null; e.remove = true; e.entered = true; r.ent = null; r.inside = 'away'; r.until = this.clock + rnd(150, 300); r.trip = 1;
  },
  wlBack(n) {   // avdan dönen: sırtında yükle kasaba girer, satar
    const r = n.res; if (!r.trip) return; r.trip = 0; const ok = chance(0.35 + this.wil(r).nerve * 0.5); this.wilLearn(r, 'trip', ok); if (!ok) { Bubbles.add(n, sayPick([Tr('Bir tavşan bile yok.'), Tr('Geyik benden akıllıydı.')]), 2.6); return; } n.carry2 = 'crate'; this.wilPay(r, rnd(2, 5)); Bubbles.add(n, sayPick([Tr('İki geyik! Kasap sevinecek.'), Tr('Bu akşam et var.')]), 2.6);
  },
  wl_case(e, w, q) {   // gece soyacağı yeri gündüzden süzer
    const b = w.b; if (!b) { this.wlEnd(e); return; } if (!w.p) { const s = chance(0.5) ? 1 : -1; w.p = [[b.door.x + s * 34, b.door.y + 44], [b.door.x - s * 46, b.door.y + 30]].map(p => this.reachSpot(p[0], p[1], 16) || { x: p[0], y: p[1] }); w.i = 0; } const p = w.p[w.i]; if (!p) { this.wlEnd(e); return; } if (w.st === 'go') { if (q.go(p.x, p.y, 28, 8) !== 'moving') q.st('look'); return; } e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(b.door.y - e.y, b.door.x - e.x) + Math.sin(w.tm * 0.8) * 0.35, q.dt * 4); if (!e.anim && w.tm < 1) this.setAnim(e, w.i ? 'watch' : this.smoker(e) ? 'smoke' : 'hips', 6); if (w.tm > (w.i ? 4 : 8)) { w.i++; q.st('go'); }
  },

  /* ---------------- cevaplar (js/systems.js npcActions) ---------------- */
  wlActs(e) {
    const w = e.wl, P = this.player, pay = (m) => { P.money = Math.round((P.money - m) * 100) / 100; Audio_.ui('cash'); }; switch (w.k) {
      case 'black': return w.st !== 'ask' ? null : [...(P.money >= w.m ? [{ n: Tr`Sus Payı Ver (${fmtMoney(w.m)})`, fn: () => { pay(w.m); this.wilPay(e.res, w.m); this.ncr.cd.snitch = Math.round(this.clock + 3 * 1440); this.wilLearn(e, 'black', true); this.wlEnd(e, pick([Tr('Gözlerim zaten iyi görmüyor.'), Tr('Seni hiç görmedim.')])); } }] : []), { n: Tr('Gözdağı Ver'), mt: 1, fn: () => { const ok = chance(clamp(0.75 - this.wil(e).nerve * 0.7 + (P.isArmed ? 0.2 : 0) + (this.honor < -20 ? 0.12 : 0), 0.05, 0.95)); this.wilLearn(e, 'black', false); this.addHonor(-1); if (ok) { this.ncr.cd.snitch = Math.round(this.clock + 1440); this.wlEnd(e, pick([Tr('Şaka yapmıştım! Şaka!'), Tr('Tamam. Ben gidiyorum. Sessizce.')])); } else { this.wlEnd(e, Tr('Korkutamazsın beni! Şerif!')); this.wlForce(e, 'snitch'); } } }];
      case 'arrest': return w.st !== 'hold' ? null : [{ n: Tr('Vazgeçir'), mt: 1, fn: () => { const ok = chance(clamp(0.45 - this.wil(e).greed * 0.3 + this.skill('charisma') * 0.05 + this.honor / 250, 0.06, 0.9)); this.skillXp('charisma', 2); if (ok) this.wlEnd(e, pick([Tr('Bu parayla uyuyamam zaten.'), Tr('Peki. Ama şapkanı değiştir.')])); else { e.say(Tr('Yürü dedim!'), 2); w.tm = Math.max(w.tm, 9); } } }, ...(P.money >= 4 ? [{ n: Tr`Para Öner (${fmtMoney(Math.max(3, Math.round(this.law.bounty * 0.3)))})`, fn: () => { const m = Math.min(P.money, Math.max(3, Math.round(this.law.bounty * 0.3))); pay(m); this.wilPay(e.res, m); this.wlEnd(e, Tr('Ödülden az, dertten çok. Anlaştık.')); } }] : []), { n: Tr('Teslim Ol'), mt: 1, fn: () => { this.wlEnd(e); this.surrender(e); } }];
      case 'beg': { const v = this.wilWoe(e.res); return !w.said || !v ? null : [...(P.money >= v.a ? [{ n: Tr`Yardım Et (${fmtMoney(v.a)})`, fn: () => { this.wlEnd(e); this.wilHelp(e, v); } }] : []), { n: Tr('Reddet'), mt: 1, fn: () => { this.resOpinion(e, -3); this.wlEnd(e, pick([Tr('Peki. Sormamış olayım.'), Tr('Anladım. Herkesin derdi kendine.')])); } }]; }
      case 'row': case 'row2': { const a = w.k === 'row' ? e : w.o; return a.wl && a.wl.st === 'fight' ? [] : [{ n: Tr('Araya Gir'), mt: 1, fn: () => { const ok = chance(clamp(0.4 + this.skill('charisma') * 0.06 + this.honor / 200 - this.wil(a).temper * 0.2, 0.1, 0.95)); this.skillXp('charisma', 2); if (ok) { this.addHonor(1); this.wilMem(a.res).woe = { k: 'none', u: this.day + 6 }; Bubbles.add(a, sayPick([Tr('Haklı. Bir bira içelim.'), Tr('Peki. Bu seferlik.')]), 2.6); this.wlEnd(a); } else Bubbles.add(a, Tr('Sen karışma!'), 2); } }]; }
      case 'dice': case 'dice2': { const a = w.k === 'dice' ? e : w.o; return a && a.wl && a.wl.st === 'roll' && !a.wl.bet && P.money >= 1 ? [{ n: Tr`Zara Katıl (${fmtMoney(1)})`, fn: () => { pay(1); a.wl.bet = 1; Bubbles.add(a, Tr('Para masada. Yani, yerde.'), 2.2); } }] : null; }
      case 'case': return [{ n: Tr('Neye Bakıyorsun?'), mt: 1, fn: () => { const W = this.wil(e); for (const id in this.ncr.d) for (const q of this.ncr.d[id].L) if (q.r === e.res.id && !q.x && chance(0.75 - W.nerve * 0.4)) q.x = 1; this.wlEnd(e, pick([Tr('Çatıya. Akıyor mu diye.'), Tr('Hiç. Boyası dökülmüş.'), Tr('Güzel kapı. Sağlam kilit.')]), 3); } }];
      default: return null;
    }
  },
};
