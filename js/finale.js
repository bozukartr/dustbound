'use strict';
/* ==========================================================
   FRONTIER'S END — ömrün sonu (G nesnesine eklenir)
   Bir hayatın sonu vardır:
   - 60 yaşından sonra kendi yatağında "Köşene Çekil" denebilir: hikâye orada biter;
   - ömür 79 ile 84 yaş arasındadır (her kurtarılışın izi biraz kısaltır). Son yıla girince haber verilir; yıl dolunca,
     sakin bir anda, oyuncu uykusunda ölür. Kavganın, yolculuğun, görevin ortasında olmaz;
   - kapanış: tepede ateşin başında bir akşam, bir çocuk (js/film.js 'veda'); ölümde ardından mezarlık ('taslar'); sonra
     gazetede hayatın özeti (UI.showLegacy).
   Ömür sınırı gelmeden önce bu yaşı geçmiş kayıtta da bir yıl daha vardır. Normal'de kayıt silinmez; Tek Hayat'ta her ölümde
   olduğu gibi silinir.
   ========================================================== */
const FIN = {
  REST: 60,            // köşene çekilebileceğin yaş
  SPAN: 82, VAR: 3,    // ömür: 82-84; her on puanlık kalıcı iz bir yıl eksiltir
  HOLD: 3,             // yıl dolunca sakin bir an bu kadar gün beklenir
};

const FinaleSystems = {
  finNew() { return { last: null, due: null, th: 0 }; },
  /* bu hayatın ömrü (yaş) */
  finSpan() { return FIN.SPAN + Math.floor(hash2(this.personalSeed(this.player.name), 5, 81) * FIN.VAR) - Math.floor(Math.min(30, this.scars || 0) / 10); },
  /* gün dönümü */
  finDaily(d) {
    const L = this.life || (this.life = this.finNew()), a = this.age; if (this.state !== 'play') return;
    if (a >= FIN.REST) this.hintOnce('kose', Tr('Artık istediğin gün köşene çekilebilirsin: kendi yatağında. Hikâyen orada biter.'), 12);
    if (L.last === null) {
      if (a >= this.finSpan() - 1) { L.last = d + this.dpy; UI.toast(Tr('Son Yılın'), Tr('Doktor kalbini dinledi, başını salladı. İşlerini yoluna koy.'), 'year'); }
      return;
    }
    const left = L.last - d;
    if (L.th < 1 && left <= this.dpy / 2) { L.th = 1; this.taleThink(Tr('Merdiveni iki kerede çıktım. Acelem yok.')); }
    else if (L.th < 2 && left <= 2) { L.th = 2; this.taleThink(Tr('Bu akşam ateşin başında oturmak istiyorum.')); }
    if (left <= 0 && L.due === null) L.due = d;
  },
  /* sakin bir an mı */
  finCalm() {
    const P = this.player; if (this.cine || (typeof Film !== 'undefined' && Film.on) || P.dead || UI.state === 'fade' || UI.isModal()) return false;
    if (this.day >= this.life.due + FIN.HOLD) return true;
    return !this.law.level && !this.upB?.depth && !(this.jail && this.jail.me) && !P.carry && !P.riding && Math.hypot(P.vx || 0, P.vy || 0) < 12 && !this.ents.some(e => e.hostile && !e.dead && !e.remove && dist2(e.x, e.y, P.x, P.y) < 600 * 600);
  },
  finTick() { const L = this.life; if (L && L.due !== null && this.state === 'play' && this.finCalm()) this.finGo('ecel'); },
  /* kendi yatağında: Uyu'nun yanında */
  finActs() {
    return this.age < FIN.REST ? [] : [{ n: Tr('Köşene Çekil'), fn: () => UI.confirm(Tr('Köşene Çekil'), Tr('Silahını duvara asarsın. Bu hayatın hikâyesi burada biter.'), () => this.finGo('emekli'), Tr('Daha Değil'), Tr('Köşene Çekil')) }];
  },
  /* k: 'ecel' ya da 'emekli' */
  finGo(k) {
    if (this.state !== 'play' || this._fin) return; this._fin = k; const P = this.player, o = this.finStage();
    if (k === 'ecel' && this.difficulty !== 'hard') this.saveGame(true);
    UI.closeAll(); if (P.riding) P.dismount(); P.deadeye = false; this.state = 'dead'; this.deathCause = Tr('yaşlılık'); this.deathInfo = null;
    if (k === 'ecel' && this.difficulty === 'hard') this.deleteSave();
    Audio_.stopMusic();
    const done = () => { this._fin = null; if (this.state !== 'dead' || this.player !== P) return; Audio_.mode = null; Audio_.playMusic('death'); UI.showLegacy(k); };
    if (typeof Film === 'undefined' || !Film.has('veda') || !Film.can()) return UI.fade(done, k === 'ecel' ? Tr('Uykunda gittin...') : Tr('Silahını duvara astın...'));
    Film.play('veda', Object.assign({ k }, o)).then(() => (k === 'ecel' && o.grave ? Film.play('taslar', Object.assign({ k }, o)) : 0)).then(done, done);
  },
  /* filmin yerleri ve kişileri: kasabaya bakan tepe, mezar, çocuk, gelenler */
  finStage() {
    const P = this.player, W = this.world, hm = (this.homes || []).find(h => h.done && h.tx), t = this.nearestTown(hm ? hm.tx * TS : P.x, hm ? hm.ty * TS : P.y), F = this.family;
    const H = t ? this.finHill(t) : null, at = H || (this.insideB ? [this.insideB.door.x, this.insideB.door.y + 40] : [P.x, P.y]);
    const own = F.children.find(c => { const a = this.year - c.born; return a >= 6 && a <= 13; }), R = new RNG(this.personalSeed((own ? own.name : 'torun:' + P.name))), kid = randomLook(own ? own.sex : R.chance(0.5) ? 'f' : 'm', R); kid.hat = 'none'; kid.beard = 0; kid.coatLen = 0; Object.assign(kid, { kid: 1, hatCol: '#000000', shirt: '#d9d0bc', coat: '#8d7f6a', pants: '#4a4034', skin: P.look.skin }); if (!own && R.chance(0.6)) kid.hair = P.look.hair;
    const c = this.taleGraves ? this.taleGraves(t ? t.cx : P.x, t ? t.cy : P.y) : null;
    return { at, town: t ? [t.cx, t.cy] : [P.x + 400, P.y], kid, grave: c, folk: this.taleMourn ? this.taleMourn() : [] };
  },
  /* kasabaya bakan, kasabanın dışında yüksekçe boş bir yer */
  finHill(t) {
    const W = this.world, z0 = W.groundZ(t.cx, t.cy); let best = null, bs = -1e9;
    for (let r = 950; r <= 1950; r += 100) for (let k = 0; k < 20; k++) {
      const a = k / 20 * TAU + r, x = Math.round(t.cx + Math.cos(a) * r), y = Math.round(t.cy + Math.sin(a) * r); if (W.townAt(x, y, 10) || !this.cfFree(x, y) || W.pois.some(p => dist2(p.x, p.y, x, y) < 200 * 200)) continue;
      const s = (W.groundZ(x, y) - z0) * 3 - Math.abs(r - 1250) * 0.06; if (s > bs) { bs = s; best = [x, y]; }
    }
    return best;
  },
  /* taşa yazılan söz */
  finEpitaph() { return this.honor > 50 ? Tr('Kapısı açıktı.') : this.honor < -50 ? Tr('Kimse unutmadı.') : Tr('Yolunu yürüdü.'); },
  /* hayatın özetindeki satırlar: geride ne kaldı (en çok dört) */
  finLines() {
    const L = [], W = this.world, T = this.tale, n = this.biz.filter(z => !z.site).length, me = W.towns.find(t => this.mayMe(t)), F = this.fndT, O = this.gang && this.gang.own;
    if (T && T.end) L.push(Tr('Beş imzanın hesabını gördü.'));
    if (F) L.push(Tr`${F.n} kasabasını boş bir düzlükte kurdu. Bugün ${this.fndPop(F)} kişi yaşıyor.`);
    if (this.estate) L.push(Tr('Malikânesinin ışıkları hâlâ yanıyor.'));
    if (n) L.push(n > 1 ? Tr`${n} dükkânın tabelasında onun adı vardı.` : Tr('Bir dükkânın tabelasında onun adı vardı.'));
    if (me) L.push(Tr`${me.n} onu başkan seçti.`);
    if (O) L.push(Tr('Adıyla anılan bir çetesi vardı.'));
    if (this.law.bounty > 50) L.push(Tr`Başındaki ${fmtMoney(this.law.bounty)} ödülü kimse alamadı.`);
    const t = [...W.towns].filter(q => q !== F && this.visited.has(q.id)).sort((a, b) => this.devBuilt(b) - this.devBuilt(a))[0], b = t ? this.devBuilt(t) : 0;
    if (b > 7) L.push(Tr`${t.n} onun gözünün önünde büyüdü: ${b} yeni bina.`);
    if (this.stats.animals > 150) L.push(Tr('Dağlar onu tanırdı.'));
    return L.slice(0, 4);
  },
};

if (typeof Film !== 'undefined' && Film.taleKit) (() => {
  const E = Film.ease, L = FILM_LIGHT, K = Film.taleKit, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sub = (t, a, b) => E(cl((t - a) / (b - a), 0, 1)), slow = (t, d = 9) => E(cl(t / d, 0, 1));
  const KID = { scale: 0.6, headK: 1.16, headY: -0.7, age: 20 };

  /* ================= son akşam ================= */
  Film.add('veda', (S, o) => {
    const H = o.at, F = K.fireStage(S, H), z = S.z(F.x, F.y), d = Math.hypot(o.town[0] - H[0], o.town[1] - H[1]) || 1, ux = (o.town[0] - H[0]) / d, uy = (o.town[1] - H[1]) / d; let dawn = false;
    S.extra.length = 0; for (const [h, r, k] of [[9, 104, 0.4], [4, 36, 0.26]]) S.light(F.x, F.y, z + h, { r, c: [1.0, 0.62, 0.30], k: () => (dawn ? 0 : k) });   // gün batarken ateşin ışığı hafiftir
    S.enter = 'black'; S.exit = 'black'; S.fadeIn = 2.2; S.fadeOut = 1.8; S.hour = 19.6; S.noCam = true; S.look = Object.assign({}, L.dusk, { sat: 0.82, fogD: 2400, cloud: 0.5 }); S.clear(F.x - ux * 60, F.y - uy * 60, 46);
    const A = S.actor('P', K.myLook(), F.lx, F.ly, Math.atan2(F.y - F.ly, F.x - F.lx), { age: G.age }), C = S.actor('C', o.kid, F.px, F.py, Math.atan2(F.y - F.py, F.x - F.px), KID); K.seat(S, A); K.seat(S, C); A.act.other = C; C.act.other = A;
    if (G.horse && !G.horse.dead) S.horse(G.horse.look, F.x + 62, F.y - 40, 2.6); const cup = S.add(new TaleProp(F.x - 12, F.y + 10, 'cupdown')); cup.hide = true;
    const T1 = 6.6, T2 = 4.6, T3 = 3.8, T4 = 5.0; A.act.look = (t) => (t < T1 + 2.6 ? S.pt(F.x + ux * 300, F.y + uy * 300, 20) : t < T1 + T2 + 0.4 ? S.pt(F.x, F.y, 6) : C.head); C.act.look = (t) => (t < T1 + T2 - 0.6 ? S.pt(F.x, F.y, 6) : A.head); A.act.brow = -0.2;
    // arkalarından: aşağıda kasabanın ışıkları
    S.shot(T1, (t, u) => ({ eye: [F.x - ux * (104 - 20 * E(u)) - uy * 20, z + 33 - 6 * E(u), F.y - uy * (104 - 20 * E(u)) + ux * 20], at: [F.x + ux * 40, z + 11, F.y + uy * 40], fov: 40 - 3 * E(u), look: { dof: 0.25, focus: 110 } }), { mow: [[F.x, F.y, 30]] });
    S.shot(T2, (t) => { const h = A.head; return { eye: [h[0] + 24 - 2.5 * slow(t), h[1] + 0.4, h[2] + 13], at: [h[0] + 0.4, h[1] - 1.2, h[2]], fov: 26, look: { dof: 1.2, focus: 27 } }; });
    S.shot(T3, (t) => { const h = C.head; return { eye: [h[0] - 19 + 1.6 * slow(t), h[1] + 3.2, h[2] + 10], at: [h[0], h[1] - 0.8, h[2]], fov: 27, look: { dof: 1.25, focus: 22 } }; });
    S.shot(T4, (t) => ({ eye: [F.x + 4 - 7 * slow(t, 12), z + 20, F.y + 72], at: [F.x - 1, z + 9.5, F.y], fov: 36, look: { dof: 0.4, focus: 72 } }));
    S.line(T1 + T2 + 0.7, 'C', Tr('Yarın da anlatır mısın?'), { dir: {} }); S.line(T1 + T2 + T3 + 0.8, 'P', Tr('Yarın sen anlatırsın.'), { dir: {} });
    const t5 = T1 + T2 + T3 + T4, name = (at) => S.line(at, null, Tr('Günün sonunda geriye bir isim kalır.'), { dir: {} });
    if (o.k === 'emekli') {
      S.shot(8.0, (t, u) => ({ eye: [F.x - ux * (80 + 60 * E(u)), z + 26 + 44 * E(u), F.y - uy * (80 + 60 * E(u))], at: [F.x + ux * (20 + 60 * E(u)), z + 9, F.y + uy * (20 + 60 * E(u))], fov: 38, look: { dof: 0.2, focus: 130 } })); name(t5 + 2.2);
    } else {
      // sabah: ateş sönmüş, kupa yıkanıp ters çevrilmiş
      S.shot(6.4, (t, u) => ({ eye: [F.x + 15 - 5 * E(u), z + 5.2, F.y + 31 - 4 * E(u)], at: [F.x - 8, z + 2.2, F.y + 9], fov: 30, look: { dof: 1.4, focus: 28 } }), { cut: 'dip', dipD: 1.2, hour: 6.2, look: Object.assign({}, L.dawn, { sat: 0.72, sun: [104, 8], fogD: 1700 }), enter() { dawn = true; A.n.hide = C.n.hide = true; F.f.hide = true; cup.hide = false; const a = new TaleProp(F.x, F.y, 'ash'); a.warm = 6; G.ents.push(S.add(a)); } });
      S.cue(t5 + 1.6, 'bird', { vol: 0.3 }); S.cue(t5 + 3.6, 'crow', { vol: 0.12, rev: 1 });
    }
    S.ambAt = (t) => (t > t5 && o.k !== 'emekli' ? { wind: 0.14, meadow: 0.05 } : { wind: 0.07, crickets: 0.07, fire: 0.24 }); S.cue(2.6, 'owl', { vol: 0.16, rev: 1 }); S.music = { at: 1.2, from: 0, vol: 0.6, fade: 4 };
  });

  /* ================= taşın başı ================= */
  Film.add('taslar', (S, o) => {
    const [X, Y] = o.grave, z = S.z(X, Y), face = (x, y) => Math.atan2(Y + 12 - y, X - x), T1 = 6.0, T2 = 4.4, T3 = 7.0, T4 = 5.6, t3 = T1 + T2;
    S.at = [X - 30, Y + 10]; S.radius = 900; S.enter = 'black'; S.exit = 'black'; S.fadeIn = 1.6; S.fadeOut = 2.0; S.hour = 10.4; S.wx = { type: 'clear', i: 0, cloud: 0.5 }; S.look = Object.assign({}, L.day, { sat: 0.68, fogD: 1700, cloud: 0.7 }); S.clear(X, Y + 10, 36);
    S.mesh((m, D) => { const w = K.headstone(S, m, D, X, Y); w(G.player.name, 9.4, 4.8, 1.75); w(`${START_YEAR - START_AGE} – ${G.year}`, 7.0, 3.6, 1.25); w(G.finEpitaph(), 5.1, 4.2, 1.1, true); });
    const box = S.add(new TownProp(X, Y + 13, 'coffin', { ang: Math.PI / 2 })), pit = S.add(new TaleProp(X, Y + 13, 'cukur')), at = [[-15, 2], [-17, 12], [-15, 23], [12, -4], [-24, 7], [-23, 19], [16, 24]], crowd = [], mound = S.add(new TaleProp(X, Y + 13, 'toprak')); mound.hide = true;
    o.folk.slice(0, 7).forEach((f, i) => { const [dx, dy] = at[i], a = S.actor('F' + i, Object.assign({}, f.look, f.kid ? {} : { coat: '#24211f' }), X + dx, Y + dy, face(X + dx, Y + dy), { age: f.age || 40, scale: f.kid ? 0.72 : 1, headK: f.kid ? 1.12 : 0, headY: f.kid ? -0.5 : 0 }); a.act.look = () => S.pt(X, Y + 13, 4); a.act.arms = 'hang'; a.act.pose = (p) => { p[3] = [0, 0, -0.2]; }; crowd.push(a); });
    const pr = S.actor('R', { sex: 'm', skin: '#caa080', hair: '#8c867c', hairStyle: 6, beard: 2, beardLen: 0.5, hat: 'none', hatCol: '#1a1614', coat: '#1c1a1a', shirt: '#e6e1d6', pants: '#1c1a1a', eyes: '#5d6a74', coatLen: 0.9 }, X - 9, Y - 7, face(X - 9, Y - 7), { age: 58 }); pr.act.look = () => S.pt(X, Y + 13, 4); pr.act.pose = (p) => { p[3] = [0, 0, -0.16]; }; crowd.push(pr);
    // yıllar sonra: o akşamki çocuk büyümüş, yanında başka bir çocuk
    const G1 = [X - 15, Y + 25], G2 = [X + 7, Y + 27], look = Object.assign({}, o.kid, { kid: 0, coat: '#5a4a38', coatLen: 0.4 }), B = S.actor('B', look, G1[0], G1[1], face(...G1), { age: 38 }), R = new RNG(G.personalSeed('sonra:' + G.player.name)), k2 = randomLook(o.kid.sex === 'f' ? 'm' : 'f', R); k2.hat = 'none'; k2.beard = 0; k2.coatLen = 0; Object.assign(k2, { kid: 1, hatCol: '#000000', shirt: '#cfc4a8', coat: '#6f6a58', skin: o.kid.skin });
    const D2 = S.actor('D', k2, G2[0], G2[1], face(...G2), KID), stones = S.add(new TaleProp(X + 9, Y + 9, 'cakil', { n: 16 })); B.n.hide = D2.n.hide = true; stones.hide = true; B.act.other = D2; D2.act.other = B; B.act.arms = 'hang';
    B.act.look = (t) => (t > t3 + 2.6 && t < t3 + 6 ? D2.head : S.pt(X, Y, 8)); D2.act.look = (t) => (t > t3 + 1.0 && t < t3 + 5.4 ? B.head : S.pt(X, Y, 8));
    const later = Object.assign({}, L.dusk, { sat: 0.86, fogD: 2300, cloud: 0.35 });
    S.shot(T1, (t, u) => ({ eye: [X + 64 - 14 * E(u), z + 23 - 3 * u, Y + 58 - 10 * E(u)], at: [X - 9, z + 10.5, Y + 6], fov: 33 - 3 * E(u), look: { dof: 0.9, focus: 78 - 8 * u } }), { mow: [[X, Y + 12, 17]] });
    S.shot(T2, (t, u) => ({ eye: [X + 3.4 - 2.2 * E(u), z + 10.2, Y + 25 - 4 * E(u)], at: [X + 0.2, z + 7.3, Y - 1], fov: 27, look: { dof: 1.1, focus: 26 - 4 * u } }), { cut: 'dip', dipD: 0.6, hour: 11, mow: [[X, Y + 12, 17]], enter() { box.hide = pit.hide = true; mound.hide = false; } });
    S.shot(T3, (t, u) => ({ eye: [X + 46 - 8 * E(u), z + 19, Y + 62 - 6 * E(u)], at: [X - 4, z + 11.5, Y + 14], fov: 32, look: { dof: 0.7, focus: 66 } }), { cut: 'dip', dipD: 1.4, hour: 17.2, look: later, mow: [[X, Y + 14, 18]], enter() { for (const a of crowd) a.n.hide = true; box.hide = pit.hide = mound.hide = true; B.n.hide = D2.n.hide = false; stones.hide = false; } });
    S.shot(T4, (t, u) => ({ eye: [X + 15 - 5 * E(u), z + 8.5 + 1.5 * u, Y + 27 - 5 * E(u)], at: [X + 1, z + 7.6 + 2.6 * E(u), Y - 1], fov: 28, look: { dof: 1.1, focus: 29 - 5 * u } }), { hour: 17.3, look: later, mow: [[X, Y + 14, 18]] });
    S.line(t3 + 1.5, 'D', Tr('Kimdi o?'), { dir: {} }); S.line(t3 + 3.6, 'B', Tr('Otur, anlatayım.'), { dir: {} }); S.line(t3 + T3 + 1.0, null, Tr('Günün sonunda geriye bir isim kalır.'), { dir: {} });
    S.ambAt = (t) => (t > t3 ? { wind: 0.12, meadow: 0.08 } : { wind: 0.20, meadow: 0.02 }); S.cue(0.3, 'church_bell', { vol: 0.26, rev: 1 }); S.cue(3.7, 'church_bell', { vol: 0.2, rev: 1 }); S.cue(T1 + 1.4, 'crow', { vol: 0.13, rev: 1 }); S.cue(t3 + 0.8, 'bird', { vol: 0.3 }); S.music = { at: 0.6, from: 0, vol: 0.5, fade: 3 };
  });
})();
