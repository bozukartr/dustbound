'use strict';
/* ==========================================================
   FRONTIER'S END — hata ayıklama modunun aletleri ve paneli (js/debug.js nesnesine eklenir)

   - Her alet KIT() listesinde bir satırdır: sekmeler, arama, sabitler ve Yenilikler aynı listeden çizilir.
     { id, t: sekme, s: bölüm, n: ad, k: tür, c: hile mi, w: uyarı rengi, r: işlev }
       act  düğme            r()            metin dönerse uyarı olarak yazılır
       tog  anahtar          o: Debug.opt adı
       sl   kaydırıcı        min, max, st, u, get, set
       pick seçim + düğme    L: () => [[değer, ad]], q: en çok adet, r(değer, adet)
   - Yenilikler (NEWS): son güncellemeler ve her birini denetecek aletler; denenen işaretlenir.
   - Sabitler: ★ açıkken (ya da alete sağ tıklayınca, telefonda basılı tutunca) alet sabitlenir.
   - Sekme, sabitler, denenenler ve panelin yeri tarayıcıda saklanır; hileler saklanmaz.
   ========================================================== */
const DEBUG_STORE = 'frontiersend_debug_v1';
const DebugKit = {
  q: '', pinEdit: false, sel: 0, min: false,

  /* ---------------- saklanan durum ---------------- */
  prefs() {
    if (this._pf) return this._pf;
    let d = null; try { d = JSON.parse(localStorage.getItem(DEBUG_STORE)); } catch (e) { /* bozuk ya da kapalı depo */ }
    d = d && typeof d === 'object' ? d : {};
    return this._pf = { tab: d.tab, pins: Array.isArray(d.pins) ? d.pins : ['god', 'nolaw', 'needs', 'money100', 'horseHere', 'tpWaypoint', 'timeScale', 'hour'], tried: Array.isArray(d.tried) ? d.tried : [], x: isFinite(d.x) ? d.x : null, y: isFinite(d.y) ? d.y : null };
  },
  keep() { try { localStorage.setItem(DEBUG_STORE, JSON.stringify(this.prefs())); } catch (e) { /* depo dolu */ } },

  /* ---------------- ortak yardımcılar ---------------- */
  /* toplantıyı kurar, saati yaklaştırır, kapısına götürür */
  meetNow(k) { for (const id in MAGNATES) G.magS(id).met = 1; G.meetClear(); const L = k === 'table' ? G.tableGuests() : [pick(G.magList())]; if (!L[0] || !G.meetSet({ k, who: L })) return Tr('Uygun bir masa bulunamadı.'); const b = G.meetB(); G.meet.at = G.clock + 15; if (k === 'table' && b.type === 'club' && !G.club) G.club = { since: G.day }; Debug.teleport(b.door.x, b.door.y + 26); return Tr`${b.name}: içeri gir, masaya otur.`; },
  town() { const P = G.player, W = G.world; return W.townAt(P.x, P.y, 40) || G.nearestTown(P.x, P.y); },
  near(L, f = () => true, r = 1e9) { const P = G.player; let b = null, bd = r * r; for (const e of L) { if (!f(e)) continue; const p = e.door || e, d = dist2(p.x, p.y, P.x, P.y); if (d < bd) { bd = d; b = e; } } return b; },
  person(r = 340) { return this.near(G.ents, e => e.kind === 'npc' && !e.dead && !e.remove && !e.hide, r); },
  bld(type) { const t = this.town(); return t.buildings.find(b => b.type === type && !b.shut) || G.world.buildings.find(b => b.type === type && !b.shut); },
  /* saati ileri alır: h geçmişse ertesi güne */
  goHour(h) { const m = ((h - G.hour + 24) % 24) * 60; if (m > 0.5) G.advanceClock(m); },
  needTown() { const P = G.player, t = this.town(); return dist2(t.cx, t.cy, P.x, P.y) < 2400 * 2400 ? t : null; },
  FAR() { return Tr('Önce bir kasabaya git.'); },

  /* ---------------- filmler ---------------- */
  FILMS() {
    const who = (w, k, town, n) => ['yuz:' + w + ':' + k + ':' + town, n];
    return [['acilis', Tr('Açılış')], ['varis', Tr('Varış')], ['uyanis', Tr('Ölümden dönüş')], who('garrick', 'garrick1', 'stclement', 'Garrick 1'), who('garrick', 'garrick2', 'stclement', 'Garrick 2'), who('reddick', 'reddick1', 'fortmercy', 'Reddick 1'), who('reddick', 'reddick2', 'fortmercy', 'Reddick 2'),
      who('marsh', 'marsh2', 'stclement', 'Marsh 1'), who('marsh', 'marsh3', 'stclement', 'Marsh 2'), who('oakes', 'oakes1', 'millbrook', 'Oakes 1'), who('oakes', 'oakes2', 'millbrook', 'Oakes 2'), who('reyes', 'reyes2', '', 'Reyes'),
      ['tas', Tr('Mezar taşı')], ['ates', Tr('Ateşin başı')], ['sonkis', Tr('Son kış')], ['cenaze', Tr('Cenaze (Tek Hayat)')], ['veda', Tr('Son akşam')], ['taslar', Tr('Taşın başı')]];
  },
  /* Bir filmi izletir; hikâye, onur, para ve saat filmden önceki hâline döner */
  film(v) {
    if (typeof Film === 'undefined' || !Film.can()) return Tr('Film bu ekranda oynatılamıyor (3B gerekir).');
    if (Film.cur || G.cine) return Tr('Zaten bir film oynuyor.');
    const [id, who, key, town] = v.split(':'), W = G.world, P = G.player, had = !!G.tale; if (!had) G.taleNew(true);
    const T = G.tale, S0 = { t: JSON.stringify(T), honor: G.honor, money: P.money, clock: G.clock, x: P.x, y: P.y };
    const back = () => {
      if (G.tale === T) { for (const k of Object.keys(T)) delete T[k]; Object.assign(T, JSON.parse(S0.t)); }
      if (!had) G.taleNew(false); G.honor = S0.honor; P.money = S0.money; G.clock = S0.clock; P.x = S0.x; P.y = S0.y; if (this.open) this.setMin(false);
    };
    const hill = () => { const g = G.taleGhost(), h = g && G.taleHillAt(g.x + 200, g.y + 260, 'dbg'); return h ? [h[0], h[1]] : [P.x, P.y]; };
    const o = id === 'yuz' ? { who, key, town } : id === 'uyanis' ? { b: W.towns.find(t => t.id === 'stclement').buildings.find(b => b.type === 'doctor') } : id === 'ates' || id === 'sonkis' ? { at: hill() } : {};
    if (id === 'cenaze') {
      const c = this.near(G.cemeteries || []); if (!c) { back(); return Tr('Mezarlık bulunamadı.'); }
      o.at = [(c.tx + 4) * TS + 8, c.ty * TS + 8]; o.folk = G.residents(this.town()).filter(r => !r.dead && r.occ !== 'baby').slice(0, 5).map(r => ({ look: r.look, age: r.age || 40, kid: OCCS[r.occ].kid }));
    }
    if (id === 'veda' || id === 'taslar') { Object.assign(o, { k: 'ecel' }, G.finStage()); if (id === 'taslar' && !o.grave) { back(); return Tr('Mezarlık bulunamadı.'); } }
    this.setMin(true); Film.play(id, o).then(r => { back(); if (r === false) this.say(Tr('Film açılamadı.'), 1); }, back);
  },

  /* ---------------- yeni özellikler ---------------- */
  fire(k) {
    const S = G._fireS, t = this.needTown();
    if (k === 'start') {
      if (S || G.tfire.cur) return Tr('Zaten bir yangın var.'); if (!t) return this.FAR();
      const L = t.buildings.filter(b => FIRE_B.has(b.type) && b.door && !b.staff && !b.shut && !b.wip && !b.burnt && !G.devProtected(b) && !G.hsaleOf(b)); while (L.length) { const b = this.near(L); if (G.fireLayout(t, b) && G.fireStart(t, b)) return; L.splice(L.indexOf(b), 1); }
      return Tr('Bu kasabada yanabilecek ev yok.');
    }
    if (k === 'fix') { const D = G.dev, L = Object.keys(D.bn || {}); for (const id of L) { const b = G.bByKey(id); if (b) { G.devRaised(b); G.world.buildingDirty(b); } } return L.length ? undefined : Tr('Yanmış bina yok.'); }
    if (!S || S.end) return Tr('Yangın yok.');
    if (k === 'out') { S.f.me = S.f.me || 4; G.fireOut(S); } else if (k === 'lost') G.fireLost(S); else { S.f.h = 1; S.f.d = Math.max(S.f.d, 0.55); }
  },
  fair(k) {
    const t = this.needTown();
    if (k === 'off') { if (!G.firm.fair) return Tr('Panayır yok.'); if (G._fairS) G.fairClean(); G.firm.fair = null; return; }
    if (k === 'race') { const S = G._fairS, e = S && S.open && S.ppl.find(n => n.cer && n.cer.k === 'hakem' && !n.dead && !n.remove); if (!e) return Tr('Önce panayırı kur ve yanına git.'); this.teleport(e.x + 18, e.y + 12); G.raceJoin(e); return; }
    if (!t) return this.FAR(); if (G._fairS) G.fairClean(); if (G.hour < 9 || G.hour > 19) this.goHour(10.5); G.firm.fair = { t: t.id, until: G.bday + 2 }; G._fairW = 99;   // yeri ekrandayken de hemen kurulur
    const s = G.fairSite(t); if (!s || s.none) return Tr('Bu kasabada panayıra yer yok.'); return ['ok', Tr`${Math.round(dist(s.x, s.y, G.player.x, G.player.y) / 16)} karo ötede`];
  },
  rite(k) {
    const t = this.needTown(), K = G.kin, d = G.day; if (!t) return this.FAR();
    if (k === 'go') {
      const E = K.ev.filter(e => e.t === t.id && e.d >= d).sort((a, b) => a.d - b.d)[0], c = t.buildings.find(b => b.type === 'church' && !b.shut); if (!E || !c) return Tr('Bu kasabada tören yok.');
      const at = E.d * 1440 + (E.k === 'wed' ? 10.7 : 9.45) * 60; if (at > G.clock) G.advanceClock(at - G.clock); const q = G.frontAt(c, 30, 90); this.teleport(q[0], q[1]); return;
    }
    const L = G.residents(t).filter(r => !r.dead && !r.temp);
    if (k === 'wed') {
      if (!t.buildings.some(b => b.type === 'church' && !b.shut)) return Tr('Bu kasabada kilise yok.');
      const free = (f) => L.filter(r => (r.sex === 'f') === f && !r.sp && !OCCS[r.occ].kid && !['baby', 'elder', 'keeper', 'drifter'].includes(r.occ)), a = free(true)[0], b = free(false)[0]; if (!a || !b) return Tr('Evlenecek iki bekâr yok.');
      if (K.ev.some(e => e.k === 'wed' && e.t === t.id && e.d >= d)) return Tr('Zaten bir düğün var. Törene git.'); G.mem(a).op = Math.max(50, G.mem(a).op || 0); G.wedPlan(t, a, b, d + 1, d); return;
    }
    const old = L.filter(r => r.age && !OCCS[r.occ].kid && r.occ !== 'baby' && r.occ !== 'keeper').sort((a, b) => b.age - a.age); for (const r of old) { G.mem(r).op = Math.max(40, G.mem(r).op || 0); if (G.kinDie(r, t, d)) return; }
    return Tr('Uygun kimse yok (görünenler ölmez).');
  },
  favor(k) {
    if (k === 'done') { const c = G.fav.cur, r = c && G.favRes(c.id); if (!r) return Tr('Açık rica yok.'); G.favDone(G.favEnt(r), r); return; }
    const e = this.near(G.ents, q => q.kind === 'npc' && q.res && !q.dead && !q.remove && !q.staffOf && !OCCS[q.res.occ].kid && q.res.occ !== 'baby' && !q.isLaw, 700); if (!e) return Tr('Yakında uygun bir sakin yok.');
    if (G.fav.cur) G.favClear(); if (G._favE) G.favDrop(G._favE); G.mem(e.res).op = Math.max(45, G.mem(e.res).op || 0);
    if (dist(e.x, e.y, G.player.x, G.player.y) > 80) this.teleport(e.x + 26, e.y + 14); if (G.favAsk(e, k) === false) return Tr('Bu rica şu an kurulamıyor (saat ya da yer uygun değil).');
  },
  mayor(k) {
    const t = this.needTown(), R = t && G.mayRec(t); if (!t) return this.FAR(); if (!R) return Tr('Köylerde seçim olmaz.');
    if (k === 'camp') { R.el = null; R.n = G.day + MAYOR.CAMP; G.mayOpen(t, R); }
    else if (k === 'vote') { if (G.hour > 9.2 && G.hour < 16) { /* bugün */ } else this.goHour(9.2); R.n = G.day; if (!R.el) G.mayOpen(t, R, true); }
    else if (k === 'count') { if (!R.el) return Tr('Seçim yok.'); G.mayClose(t, R); }
    else if (k === 'me') { if (G.mayMe(t)) return Tr('Zaten başkansın.'); R.el = { L: [{ id: 'me', n: G.player.name, k: 'tax', me: 1, b: 0 }] }; G.mayClose(t, R); R.c = Math.max(R.c, 100); }
    else G.mayPanel(t);
  },
  /* şerif ofisi: içeri al, salıver, kendin yat (js/jail.js) */
  jail(k) {
    const t = this.needTown(), b = t && G.jailOffice(t); if (!t) return this.FAR(); if (!b) return Tr('Bu kasabada şerif ofisi yok.');
    if (k === 'out') { const L = G.jailList(t); if (!L.length) return Tr('Hücre boş.'); G.jailFree(t, L[0]); }
    else if (k === 'me') { if (G.jail.me) G.jailMeOut(); else G.jailMeIn(b, 2); }
    else if (JAILK[k].w) G.jailPetty(t, k); else { const lk = randomLook(chance(0.85) ? 'm' : 'f'); G.jailPut(t, k, { lk, nm: randomName(lk.sex) }); }
    G.jailTick();
  },
  /* kasabada bir suç başlat: suçlunun yanına götürür (js/npccrime.js) */
  crimeGo(k) {
    const t = this.needTown(); if (!t) return this.FAR(); if (G._ncS) G.ncEnd(G._ncS, 'off'); let C = null; for (let n = 0; n < 12 && !C; n++) C = G.ncStart(t, k); if (!C) return Tr('Şimdi olmadı: kurban ya da at yok.');
    G.setWaypoint && G.setWaypoint(C.e.x, C.e.y); UI.feed(`${G.jailCrime(k)}: ${C.nm}${C.b ? ' → ' + C.pl8 : C.v ? ' → ' + C.vn : ''}`);
  },
  /* hapishanede ve kalede planlar (js/plotters.js) */
  plot(k) {
    const C = G.cmp[k === 'des' ? 'fort' : 'prison']; if (!C || C.X === undefined) return Tr('Bu kayıtta kurulamadı.'); if (!C.up) this.cmp(k === 'des' ? 'fort' : 'prison', 'go'); if (!C.up) return this.FAR(); const L = C.ents.filter(e => e.post && !e.dead && !e.post.pl && (k === 'des' ? e.post.r === 'squad' : e.post.con));
    if (L.length < 2) return Tr('Uygun kimse yok.'); if (k === 'fist') { G.plotFight(L[0], L[1]); return; } this.goHour(2); if (k === 'des') { const e = L[L.length - 1]; if (e.state === 'sleep') e.state = 'idle'; e.act3 = null; e.post.pl = { k: 'desert', st: 'bed', tm: 0 }; return; }
    const w = L.slice(0, 2); G.jail.plot = { d: G.day, n: G.plotNight(), w: w.map(e => e.post.rec.id), st: 'plan', kn: 1 }; G.plotGo(C, w);
  },
  /* yanına bir ölü bırakır ya da yakındakileri yaşlandırır (js/remains.js) */
  corpse(k) {
    const P = G.player, near = () => G.ents.filter(e => G.remCan(e) && !e.remove && dist2(e.x, e.y, P.x, P.y) < 500 * 500);
    if (k === 'age') { const L = near(); if (!L.length) return Tr('Yakında ölü yok.'); for (const e of L) { const s = G.rotStage(e); e.rot = s > 3 ? 0 : REM.STAGE[s] + 0.05; e.rd = G.clock - Math.round(e.rot * 1440); e.civil = false; } return ['ok', String(L.length)]; }
    const pos = G.findSpawnPos(P.x, P.y, 26, 60) || [P.x + 30, P.y], e = k === 'npc' ? new NPC(pos[0], pos[1], 'bandit', { money: rnd(1, 6), look: randomLook(chance(0.5) ? 'm' : 'f') }) : k === 'horse' ? new Horse(pos[0], pos[1], 'morgan', { owner: 'npc' }) : new Animal(pos[0], pos[1], k);
    e.ang = rnd(-3, 3); G.addEnt(e); if (k === 'horse') { e.dead = true; e.hp = 0; e.state = 'dead'; } else e.hurt(9999, 'npc', 'gun'); e.civil = false;
  },
  /* ateş: en yakındakini tutuşturur, takımı verir, hepsini söndürür (js/blaze.js, js/firetools.js) */
  burn(k) {
    const P = G.player, W = G.world, near = (f, r = 500) => this.near(G.ents, f, r);
    if (k === 'kit') { for (const [i, n] of [['matches', 3], ['lighter', 1], ['torch', 4], ['molotov', 5]]) P.addItem(i, n, true); return; }
    if (k === 'out') { for (const e of [...G.blzEnts]) G.blzOut(e, 'help'); for (const q of G.blz) q.life = Math.min(q.life, q.t); if (G._fireS) { G.fireClean(); G.tfire.cur = null; } return; }
    if (k === 'me') { return G.ignite(P, null) ? undefined : Tr('Suda tutuşmaz.'); }
    if (k === 'tree') { let b = null, bd = 1e9; const cx = P.x >> 4, cy = P.y >> 4; for (let y = cy - 14; y <= cy + 14; y++) for (let x = cx - 14; x <= cx + 14; x++) { const i = y * WW + x; if (!W.inb(x, y) || G.blzKind(i) !== 'tree') continue; const d = dist2(x * TS + 8, y * TS + 8, P.x, P.y); if (d < bd) { bd = d; b = i; } } return b !== null && G.igniteTile(b, null) ? undefined : Tr('Yakında ağaç yok.'); }
    if (k === 'home') { const b = G.fireBNear(P.x, P.y, 400).sort((a, c) => dist2(a.door.x, a.door.y, P.x, P.y) - dist2(c.door.x, c.door.y, P.x, P.y))[0]; return b && G.igniteB(b, null) ? undefined : Tr('Yakında yanabilecek bir bina yok.'); }
    if (k === 'molo') { const pos = G.findSpawnPos(P.x, P.y, 80, 110); if (!pos) return Tr('Uygun kimse yok.'); const e = new NPC(pos[0], pos[1], 'bandit', { hostile: true, money: 3 }); e.molo = 2; e.molCd = 0.5; e.aggro = true; G._molT = 0; G.addEnt(e); return; }
    const e = k === 'wagon' ? near(q => q.kind === 'wagon' && G.blzWagonOK(q)) : k === 'beast' ? near(q => (q.kind === 'animal' || q.kind === 'horse' && q !== G.horse) && !q.dead && !q.fire) : near(q => q.kind === 'npc' && !q.dead && !q.fire && !q.hide); return e && G.ignite(e, null) ? undefined : Tr('Uygun kimse yok.');
  },
  /* yakındaki bir kasabalıya kendi kararıymış gibi bir iş yaptırır (js/npcdaily.js) */
  freeWill(k) {
    const P = G.player, L = G.ents.filter(e => G.wlFree(e) && !G.isKid(e) && dist2(e.x, e.y, P.x, P.y) < 600 * 600).sort((a, b) => dist2(a.x, a.y, P.x, P.y) - dist2(b.x, b.y, P.x, P.y)), e = L[0], o = L[1]; if (!e || (['row', 'dice', 'woo'].includes(k) && !o)) return Tr('Uygun kimse yok.');
    if (k === 'aid') P.hp = Math.min(P.hp, P.maxHp * 0.35); if (['snitch', 'black', 'arrest'].includes(k)) G.law.bounty = Math.max(G.law.bounty, 30); if (k === 'row') G.wilSetWoe(e.res, 'grudge', { who: o.res.id }); if (k === 'horse' && (!G.horse || G.horse.dead || G.horse === P.riding)) return Tr('Uygun kimse yok.');
    if (!G.wlStart(e, k, { h: G.horse, f: o, d: o, w: o })) return Tr('Uygun kimse yok.'); e.mind = { q: 'day', k, why: '', wild: 0, L: [], t: G.t };
  },
  /* büyük fabrika: git, deposunu doldur ya da kömürsüz bırak (js/factory.js) */
  factory(k) {
    const N = G.fabNow(), b = G.fabB(), P = G.player; if (!N) return Tr('Bu kayıtta kurulamadı.');
    if (k === 'go') { P.x = b.door.x; P.y = b.door.y + 50; if (P.riding) { P.riding.x = P.x; P.riding.y = P.y; } G.cam.x = P.x; G.cam.y = P.y; G.fabTick(); }
    else if (k === 'cart') { let q = G.fab.tr.find(q => q.st === 0 && !q.w); if (!q) G.fab.tr.push(q = { id: Math.floor(G.clock / 1440) * 10 + 9, k: 'in', st: 0, c: ['coal', 'iron', 'wood', 'iron', 'coal', 'iron'] }); q.at = G.clock + 40; }
    else for (const g of FAB.RAW) N.g[g] = k === 'fill' ? 14 : g === 'coal' ? 0 : N.g[g];
    G._fabN = null;
  },
  /* surlu yerleşkeler: git, izin, alarm (js/compound.js) */
  cmp(k, act) {
    const C = G.cmp[k], P = G.player; if (!C || C.X === undefined) return Tr('Bu kayıtta kurulamadı.');
    if (act === 'go') { P.x = C.gx; P.y = C.gy + 70; if (P.riding) { P.riding.x = P.x; P.riding.y = P.y; } G.cam.x = P.x; G.cam.y = P.y; if (G.horse && !G.horse.dead && G.horse !== P.riding) G.horseBeside(G.horse, P.x + 20, P.y + 10); G.cmpTick(); }
    else if (act === 'pass') { C.pass = G.clock + 720; C.warn = C.al = 0; } else { C.warn = 10; C.al = 1; G.cmpGuard(C); }
  },
  gossip(k) {
    if (k === 'all') { for (const R of G.rum) { R.tw = R.tw || {}; for (const t of G.world.towns) R.tw[t.id] = { c: G.clock, kn: [], all: 1 }; R.go = null; } return G.rum.length ? undefined : Tr('Yayılan haber yok.'); }
    if (k === 'clear') { G.rum.length = 0; return; }
    const t = this.needTown(); if (!t) return this.FAR(); const r = pick(G.residents(t).filter(q => !q.dead)); G.rumAdd(k, { t, x: G.player.x, y: G.player.y, v: r ? r.name : 'John', who: 1 });
  },
  reflex(v, all) {
    const [k, zone] = v.split(':'), P = G.player, L = all ? G.ents.filter(e => e.kind === 'npc' && !e.dead && !e.remove && dist2(e.x, e.y, P.x, P.y) < 340 * 340) : [this.person()].filter(Boolean); if (!L.length) return Tr('Yakında kimse yok.');
    for (const e of L) { const a = Math.atan2(e.y - P.y, e.x - P.x); if (k === 'hands') { e.handsT = 3; continue; } Reflex.play(e, k, a, { pow: 1.1, zone, src: [P.x, P.y], go: k === 'push' || k === 'leap' ? 60 : 0 }); }
  },
  house(d) {
    const b = this.near(G.world.buildings, q => q.door && !q.burnt && !q.ext && !q.wip && bLvCap(q.type) > 1, 420); if (!b) return Tr('Yakında uygun bina yok.');
    const lv = clamp(bLv(b) + d, 0, bLvCap(b.type)); if (lv === bLv(b)) return d > 0 ? Tr('Bina en yüksek seviyede.') : Tr('Bina en düşük seviyede.'); G.devSetFace(b, lv); G.world.buildingDirty(b); return ['ok', `${b.name}: ${Tr(BL_NAMES[lv])}`];
  },
  /* Yakındaki iki katlı binanın öbür katına geç (js/upstairs.js) */
  upstairs() {
    const b = G.insideB && upPlan(G.insideB) ? G.insideB : this.near(G.world.buildings, q => q.enter && upPlan(q), 420); if (!b) return Tr('Yakında üst katı olan bina yok.');
    if (G.player.riding) return Tr('Önce binekten in.'); G.hotelStairs(b, b.floor === 1 ? 0 : 1);
  },
  trip(kind, id) {
    const W = G.world, P = G.player, B = W.towns.find(t => t.id === id), A = kind === 'train' ? this.near(W.towns.map(t => ({ t, x: t.cx, y: t.cy })), q => q.t.station && q.t !== B).t : this.town();
    if (A === B) return Tr('Zaten oradasın.'); if (P.carry) return Tr('Önce omzundaki yükü bırak.'); this.setMin(true); return (kind === 'train' ? G.trainStart(A, B) : G.stageStart(A, B)) === false ? Tr('Yolculuk başlatılamadı.') : undefined;
  },
  table(k) {
    this.setMin(true); const s = this.bld('saloon');
    if (k === 'holdem' || k === 'draw') UI.openPoker(s, k); else if (k === 'bj') UI.openBlackjack(s); else if (k === 'pool') UI.openBilliards(s); else if (k === 'darts') UI.openDarts(s); else UI.openArmWrestle();
  },
  event(k) { const n = G.events.length; G.forceEvent = k; G.spawnEvent(); if (G.events.length === n) return Tr('Uygun yer bulunamadı. Kasaba dışında, yol üstünde dene.'); const e = G.events[G.events.length - 1], q = e.camp || e.w || e, x = q.x, y = q.y; if (isFinite(x) && isFinite(y)) return ['ok', Tr`${Math.round(dist(x, y, G.player.x, G.player.y) / 16)} karo ötede`]; },
  horseGo(k) {
    const h = G.horse, P = G.player; if (!h || h.dead) return Tr('Atın yok.');
    if (k === 'shy') { Reflex.shyAt(h.x + Math.cos(h.ang) * 60, h.y + Math.sin(h.ang) * 60, 200); return; }
    if (P.riding) return Tr('Zaten binektesin.'); h.x = P.x + 14; h.y = P.y; h.state = 'idle'; h.spd = 0; P.mount(h);
  },
  /* Hata bildirirken yapıştırılacak özet: yer, saat, sürüm, kare hızı, son hatalar */
  report() {
    const P = G.player, W = G.world, p = this.perf, F = [...p.frames].filter(f => f > 0), avg = F.reduce((a, b) => a + b, 0) / Math.max(1, F.length), t = W.townAt(P.x, P.y, 20);
    return [`Frontier's End ${GAME_VERSION} · ${I18N.lang} · ${navigator.userAgent}`, `${Tr('Pencere')} ${innerWidth}×${innerHeight} · DPR ${window.devicePixelRatio || 1} · gfx ${G.settings.gfx}`, `${G.dateStr()} ${G.timeStr()} · ${Tr('Gün')} ${G.day + 1} · ${G.weather.type}`,
      `${Math.round(P.x)}, ${Math.round(P.y)} (${P.x >> 4}, ${P.y >> 4}) · ${t ? t.n : W.regionAt(P.x, P.y)}${G.insideB ? ' / ' + G.insideB.name : ''}`, `${Math.round(1000 / avg)} FPS · ${avg.toFixed(1)} ms · ${Tr('Güncelleme')} ${p.upd.toFixed(1)} · ${Tr('Çizim')} ${p.ren.toFixed(1)} · ${G.ents.length} ${Tr('varlık')}`,
      ...[...((typeof D3 !== 'undefined' && D3.faults) || [])].slice(-8).map(([k, q]) => `3B ×${q.n} ${k} @ ${q.at}`), ...this.log.filter(l => l.kind === 'error').slice(-8).map(l => `[${l.t}] ${l.msg}`)].join('\n');
  },
  copy(txt) { try { navigator.clipboard.writeText(txt).then(() => this.say(Tr('Panoya kopyalandı.')), () => this.say(Tr('Pano kapalı.'), 1)); } catch (e) { this.say(Tr('Pano kapalı.'), 1); } return ['quiet']; },

  /* ---------------- alet listesi ---------------- */
  TABS() {
    return [['pins', Tr('Sabitler'), 'star'], ['news', Tr('Yenilikler'), 'spark'], ['player', Tr('Oyuncu'), 'user'], ['world', Tr('Dünya'), 'globe'], ['spawn', Tr('Oluştur'), 'plus'], ['town', Tr('Kasaba'), 'home'], ['play', Tr('Filmler ve oyunlar'), 'play'],
      ['layers', Tr('Katmanlar'), 'layers'], ['overview', Tr('Bilgi'), 'gauge'], ['perf', Tr('Performans'), 'bolt'], ['log', Tr('Günlük'), 'list']];
  },
  KIT() {
    const W = G.world, A = (t, s, L) => L.map(([id, n, r, o]) => Object.assign({ id, t, s, n, k: 'act', r: typeof r === 'string' ? () => this.act(r) : r }, o)), T = (t, s, L) => L.map(([o, n, c]) => ({ id: o, t, s, n, k: 'tog', o, c })), c = { c: 1 };
    return [
      ...T('player', Tr('Hileler'), [['god', Tr('Ölümsüzlük'), 1], ['ammo', Tr('Sınırsız mermi'), 1], ['stamina', Tr('Sınırsız dayanıklılık ve odak'), 1], ['noclip', Tr('Duvarlardan geç'), 1], ['nolaw', Tr('Kanun görmez'), 1]]),
      { id: 'speed', t: 'player', s: Tr('Hileler'), n: Tr('Hareket hızı'), k: 'sl', min: 0.5, max: 8, st: 0.5, u: '×', get: () => this.opt.speed, set: v => { this.opt.speed = v; if (v !== 1) this.mark(); } },
      ...A('player', Tr('Durum'), [['heal', Tr('Canı doldur'), 'heal', c], ['needs', Tr('İhtiyaçları doldur'), 'needs', c], ['clean', Tr('Temizlen'), 'clean'], ['money10', '+$10', 'money10', c], ['money100', '+$100', 'money100', c], ['money1000', '+$1000', 'money1000', c]]),
      { id: 'honor', t: 'player', s: Tr('Durum'), n: Tr('Onur'), k: 'sl', min: -100, max: 100, st: 1, u: '', get: () => Math.round(G.honor), set: v => { G.honor = v; this.mark(); } },
      ...A('player', Tr('Donanım'), [['weapons', Tr('Bütün silahlar'), 'weapons', c], ['refill', Tr('Mermileri doldur'), 'refill', c], ['skills', Tr('Yetenekler 10'), 'skills', c]]),
      { id: 'give', t: 'player', s: Tr('Donanım'), n: Tr('Eşya ver'), b: Tr('Ver'), k: 'pick', q: 99, c: 1, L: () => Object.keys(ITEMS).map(id => [id, ITEMS[id].n]).sort((a, b) => a[1].localeCompare(b[1])), def: 'bread', r: (v, n) => { G.player.addItem(v, n); } },
      ...A('player', Tr('At'), [['horseHere', Tr('Atı yanına getir'), 'horseHere'], ['horseMount', Tr('Ata bin'), () => this.horseGo('mount')], ['horseShy', Tr('Atı ürküt'), () => this.horseGo('shy')], ['horseHeal', Tr('Atı iyileştir'), 'horseHeal', c], ['horseBond', Tr('Bağ en yüksek'), 'horseBond', c]]),
      ...A('player', Tr('Kanun'), [['clearLaw', Tr('Aranmayı temizle'), 'clearLaw', c], ['addBounty', Tr('+$10 ödül'), 'addBounty']]),

      { id: 'hour', t: 'world', s: Tr('Zaman'), n: Tr('Saat'), k: 'sl', min: 0, max: 23.75, st: 0.25, u: '', get: () => +G.hour.toFixed(2), txt: () => G.timeStr(), set: v => { G.clock = G.day * 1440 + v * 60; this.mark(); } },
      { id: 'timeScale', t: 'world', s: Tr('Zaman'), n: Tr('Oyun hızı'), k: 'sl', min: 0.1, max: 8, st: 0.1, u: '×', get: () => this.opt.timeScale, set: v => { this.opt.timeScale = v; } },
      ...T('world', Tr('Zaman'), [['freeze', Tr('Saati durdur')]]),
      ...A('world', Tr('Zaman'), [['h1', Tr('+1 saat'), 'h1', c], ['h6', Tr('+6 saat'), 'h6', c], ['d1', Tr('+1 gün'), 'd1', c], ['season', Tr('Sonraki mevsim'), 'season', c], ['y1', Tr('+1 yıl'), 'y1', c], ['y10', Tr('+10 yıl'), 'y10', c]]),
      { id: 'wx', t: 'world', s: Tr('Hava'), n: Tr('Hava'), k: 'seg', L: () => [['clear', Tr('Açık')], ['cloudy', Tr('Bulut')], ['rain', Tr('Yağmur')], ['storm', Tr('Fırtına')], ['fog', Tr('Sis')]], get: () => G.weather.type, r: v => this.setWeather(v) },
      { id: 'tp', t: 'world', s: Tr('Işınlan'), n: Tr('Işınlan'), b: Tr('Git'), k: 'pick', c: 1, L: () => [...W.towns.map(t => ['t:' + t.id, t.n]), ...(G.tycoon ? G.oilFields().map((F, i) => ['o:' + i, '· ' + Tr`Petrol: ${G.oilName(i)}`]) : []), ...W.pois.filter(p => p.n).map(p => ['p:' + p.id, '· ' + p.n])], r: v => this.tpTo(v) },
      ...A('world', Tr('Işınlan'), [['tpWaypoint', Tr('Hedef noktaya'), 'tpWaypoint', c], ['tpHorse', Tr('Atın yanına'), 'tpHorse', c], ['oilRival', Tr('En yakın sahaya rakip şirket kur'), () => { const P = G.player, L = G.oilFields(), d = (F) => dist2(F.x * TS, F.y * TS, P.x, P.y), F = [...L].sort((a, b) => d(a) - d(b))[0], f = F && G.tycoon.oil.f[F.i]; if (!f) return Tr('Petrol sahası yok.'); Object.assign(f, { own: F.co, w: [0, 1, 2, 3].map(() => ({ s: 'ok' })), tk: 0, hurt: 0, known: true, cy: G.year }); G.oilApply(F.i); G.secDirty(); return Tr`Kuruldu: ${OIL_COS[F.co]}, ${G.oilName(F.i)}`; }, c]]), ...T('world', Tr('Işınlan'), [['clickTp', Tr('Alt + tık ile ışınlan'), 1]]),
      ...A('world', Tr('Çete'), [['gangOwn', Tr('Dört adamla çete kur'), () => { if (!G.gang.own) { if (G.campFree()) { G.camp = new Camp(G.player.x, G.player.y + 20); G.camp.seen = G.clock; G.addEnt(G.camp); } G.gang.mem = null; G.gangOwn(GANG_NAMES()[0]); for (let k = 0; k < 4; k++) G.gang.own.crew.push(G.gangMate()); G.gang.own.purse = 60; } UI.openGang(); return G.gang.own.n; }, c], ['gangIn', Tr('En yakın çeteye üye yap'), () => { const L = G.gangCamps().map((p, i) => i).filter(i => !G.gangPoi(i).gone).sort((a, b) => dist2(G.gangPoi(a).x, G.gangPoi(a).y, G.player.x, G.player.y) - dist2(G.gangPoi(b).x, G.gangPoi(b).y, G.player.x, G.player.y)), i = L[0], p = G.gangPoi(i); G.gang.own = null; G.gang.mem = { g: i, rep: 60, test: 0, job: null, d: G.day }; G.gangFace(i); Debug.teleport(p.x, p.y + 60); return G.gangN(i); }, c], ['gangDone', Tr('Çete işini bitir'), () => { const J = G.gangJobs().find(J => !J.done); if (!J) return Tr('Süren iş yok.'); J.n = J.need - 1; G.gangStep(J); return G.gangJobText(J); }, c]]),
      ...A('world', Tr('Kasaba Kur'), [['fndHere', Tr('Burada kasaba kur'), () => { if (G.fndT) { this.tpTo('t:' + G.fndT.id); return G.fndT.n; } if (G.campFree()) { G.camp = new Camp(G.player.x, G.player.y + 20); G.camp.seen = G.clock; G.addEnt(G.camp); } G.fnd = { ch: 1 }; let c = G.fndBest(G.camp.x, G.camp.y, 0); if (c.why) c = G.fndBest(G.camp.x, G.camp.y, 1); if (c.why) return c.why; G.fndStart(c, pick(FND_NAMES), true); return G.fndT.n; }, c], ['fndUp', Tr('Şantiyeleri bitir'), () => { if (!G.fndT) return Tr('Önce kasaba kur.'); for (const s of G.fnd.site.slice()) { s.w = s.n; } G.fndSites(); return Tr`${G.fndT.buildings.length} bina`; }, c], ['fndGrow', Tr('Dört ev, dört aile'), () => { if (!G.fndT) return Tr('Önce kasaba kur.'); for (let k = 0; k < 4; k++) { const s = G.fndBuild('house', null, { free: 1 }); if (s) { s.w = s.n; G.fndSites(); } G.fndFamily({ k: 'fam' }); } G.fndRefresh(); G.fndTier(); return Tr`${G.fndPop()} kişi`; }, c], ['fndRaid', Tr('Kasabaya baskın'), () => { if (!G.fndT) return Tr('Önce kasaba kur.'); G.fndRaid(false, G.mayRec(G.fndT)); return 'ok'; }, c]]),
      ...A('world', Tr('Posta'), [['mailAll', Tr('On mektup getir'), () => { const L = Object.keys(LETTERS).filter(k => LETTERS[k].w), n0 = G.mail.seq; for (let q = 0; q < 60 && G.mail.seq - n0 < 10; q++) { const k = pick(L); let c = null; try { c = LETTERS[k].ok ? LETTERS[k].ok() : {}; } catch (e) { c = null; } if (c) G.mailPut(k, c, { delay: -1 }).st = 1; } for (const id in MAGNATES) G.magS(id).met = 1; return Tr('Günlük → Posta sekmesinde.'); }, c], ['mailWireNow', Tr('Telgrafçıyı çağır'), () => { G.mailPut('s_telwrong', {}, { delay: -1 }); return Tr('Kasabadaysan çırak yola çıktı.'); }, c], ['meetOne', Tr('Bir patronla hemen görüş'), () => this.meetNow('one'), c], ['meetTable', Tr('Baronlar Masası\'nı kur'), () => this.meetNow('table'), c], ['estNow', Tr('Bir şirketi terekeye çıkar'), () => { const id = pick(G.magList()); G.magDied({ patron: id, x: -9999, y: -9999 }); return `${MAGNATES[id].n0}: ${G.magCo(id)}`; }, c]]),
      ...A('world', Tr('Harita'), [['reveal', Tr('Haritayı aç'), 'reveal', c], ['discover', Tr('Bütün yerleri keşfet'), 'discover', c], ['visit', Tr('Kasabaları ziyaret et'), 'visit', c]]),

      { id: 'spawnNpc', t: 'spawn', s: Tr('İnsan'), n: Tr('İnsan'), b: Tr('Oluştur'), k: 'pick', L: () => [['bandit', Tr('Haydut')], ['banditR', Tr('Atlı haydut')], ['town', Tr('Kasabalı')], ['traveler', Tr('Gezgin')], ['rider', Tr('Atlı gezgin')], ['law', Tr('Kanun adamı')], ['lawR', Tr('Atlı kanun adamı')]], r: v => this.spawnNpc(v) },
      ...A('spawn', Tr('İnsan'), [['hunters', Tr('Ödül avcıları'), 'hunters']]),
      { id: 'spawnAni', t: 'spawn', s: Tr('Hayvan'), n: Tr('Hayvan'), b: Tr('Oluştur'), k: 'pick', q: 12, def: 'deer', L: () => Object.keys(ANIMALS).map(k => [k, ANIMALS[k].n]), r: (v, n) => { const [x, y] = this.ahead(60); for (let k = 0; k < n; k++) G.addEnt(new Animal(x + rnd(-20, 20), y + rnd(-20, 20), v)); } },
      ...A('spawn', Tr('Araç ve binek'), [['wagon', Tr('Yük arabası'), 'wagon'], ['stage', Tr('Posta arabası'), 'stage'], ['horse', Tr('Sahipsiz at'), 'horse']]),
      { id: 'event', t: 'spawn', s: Tr('Yol olayı'), n: Tr('Yol olayı'), b: Tr('Başlat'), k: 'pick', L: () => [['kidnap', Tr('Kaçırılan yolcu')], ['campfire', Tr('Kamp ateşindeki yabancı')], ['wreck', Tr('Devrilmiş araba')], ['robbery', Tr('Soygun')], ['ambush', Tr('Pusu')], ['duel', Tr('Düello')], ['peddler', Tr('Seyyar satıcı')], ['lostitem', Tr('Kayıp eşya')], ['wolves', Tr('Kurtlar')], ['lawchase', Tr('Kovalamaca')]], r: v => this.event(v) },
      { id: 'horseB', t: 'spawn', s: Tr('Araç ve binek'), n: Tr('At ırkı'), b: Tr('Oluştur'), k: 'pick', L: () => Object.keys(HORSE_BREEDS).map(k => [k, HORSE_BREEDS[k].n]), r: v => { const [x, y] = this.ahead(40), h = new Horse(x, y, v, { owner: 'npc' }); G.addEnt(h); return ['ok', `${h.name}: ${donN(h.look)}`]; } },
      { id: 'wardAll', t: 'player', s: Tr('Donanım'), n: Tr('Bütün giysiler'), b: Tr('Ver'), k: 'act', r: () => { let n = 0; for (const k in ITEMS) if (ITEMS[k].c === 'clothing' && !G.player.has(k) && G.player.addItem(k, 1, true)) n++; return ['ok', Tr`${n} giysi`]; } },
      ...A('town', Tr('Konuşma'), [['askMe', Tr('Yakındaki soru sorsun'), () => { const e = this.near(G.ents, o => o.kind === 'npc' && o.res && !o.dead && !o.hide && !OCCS[o.res.occ].kid, 400); if (!e) return Tr('Yakında kasabalı yok.'); G.askStart(e); return ['ok', e.name]; }, c], ['lifeAll', Tr('Hayat hikâyesini anlat'), () => { const e = this.near(G.ents, o => o.kind === 'npc' && o.res && !o.dead && !o.hide && !OCCS[o.res.occ].kid, 400); if (!e) return Tr('Yakında kasabalı yok.'); return ['ok', G.lifeOf(e.res).map(q => G.fmtTalk(LIFE[q.k].a[q.a][0], e.res.t)).join(' / ')]; }]]),
      { id: 'fallen', t: 'spawn', s: Tr('Yol olayı'), n: Tr('Yerde yatan'), b: Tr('Başlat'), k: 'pick', L: () => Object.keys(FALLEN).map(k => ['f:' + k, Tr(ENC_NAMES[k])]), r: v => this.event(v) },
      { id: 'meet', t: 'spawn', s: Tr('Yol olayı'), n: Tr('Karşılaşma'), b: Tr('Başlat'), k: 'pick', L: () => Object.keys(MEET).map(k => ['m:' + k, Tr(ENC_NAMES[k])]), r: v => this.event(v) },
      ...A('spawn', Tr('Temizle'), [['killHostile', Tr('Düşmanları öldür'), 'killHostile', { w: 1 }], ['clearDead', Tr('Cesetleri kaldır'), 'clearDead'], ['clearAni', Tr('Yakındaki hayvanları sil'), 'clearAni']]),

      ...A('town', Tr('Yangın'), [['fireStart', Tr('Yangın çıkar'), () => this.fire('start')], ['fireGrow', Tr('Alevi harla'), () => this.fire('grow')], ['fireOut', Tr('Söndür'), () => this.fire('out')], ['fireLost', Tr('Çatıyı çökert'), () => this.fire('lost')], ['fireFix', Tr('Yananları onar'), () => this.fire('fix')]].map(x => [...x, c])),
      ...A('town', Tr('Tören'), [['wed', Tr('Yarına düğün'), () => this.rite('wed')], ['fun', Tr('Yarına cenaze'), () => this.rite('fun')], ['riteGo', Tr('Törene git'), () => this.rite('go')]].map(x => [...x, c])),
      ...A('town', Tr('Panayır'), [['fairOn', Tr('Panayır kur'), () => this.fair('on')], ['fairRace', Tr('At yarışına yazıl'), () => this.fair('race')], ['fairOff', Tr('Panayırı kaldır'), () => this.fair('off')]].map(x => [...x, c])),
      ...A('town', Tr('Ricalar'), [['favHorse', Tr('Kaçan at'), () => this.favor('horse')], ['favMed', Tr('İlaç'), () => this.favor('med')], ['favDebt', Tr('Alacak'), () => this.favor('debt')], ['favDone', Tr('Ricayı bitir'), () => this.favor('done')]].map(x => [...x, c])),
      ...A('town', Tr('Seçim'), [['mayCamp', Tr('Kampanya'), () => this.mayor('camp')], ['mayVote', Tr('Seçim günü'), () => this.mayor('vote')], ['mayCount', Tr('Sonucu açıkla'), () => this.mayor('count')], ['mayMe', Tr('Beni başkan yap'), () => this.mayor('me')], ['mayPanel', Tr('Belediye'), () => this.mayor('panel')]].map(x => [...x, c])),
      ...A('town', Tr('Haber'), [['rumBad', Tr('Kötü haber yay'), () => this.gossip('kill')], ['rumGood', Tr('İyi haber yay'), () => this.gossip('help')], ['rumAll', Tr('Herkes duysun'), () => this.gossip('all')], ['rumClear', Tr('Haberleri sil'), () => this.gossip('clear')]].map(x => [...x, c])),
      ...A('town', Tr('Yakındaki bina'), [['bldUp', Tr('Seviye yükselt'), () => this.house(1), c], ['bldDown', Tr('Seviye düşür'), () => this.house(-1), c], ['bldFloor', Tr('Üst kata çık, in'), () => this.upstairs(), c]]),
      { id: 'crime', t: 'town', s: Tr('Suç ve ceza'), n: Tr('Suç sahnesi'), b: Tr('Başlat'), k: 'pick', L: () => ['burgle', 'horse', 'rob', 'murder', 'pick', 'arson'].map(q => [q, G.jailCrime(q)]), r: v => this.crimeGo(v) },
      { id: 'free', t: 'town', s: Tr('Kasabalının aklı'), n: Tr('Kendi başına iş'), b: Tr('Başlat'), k: 'pick', L: () => [['aid', Tr('Yara sar')], ['gift', Tr('Hediye')], ['horse', Tr('Atı çal')], ['snitch', Tr('İhbar et')], ['black', Tr('Şantaj')], ['arrest', Tr('Ödül avı')], ['revenge', Tr('Öç')], ['row', Tr('Hesap sor')], ['dice', Tr('Zar')], ['woo', Tr('Çiçek götür')], ['sing', Tr('Şarkı')], ['preach', Tr('Nutuk')], ['nap', Tr('Kestir')], ['follow', Tr('Takip et')]], r: v => this.freeWill(v) },
      ...A('town', Tr('Kasabalının aklı'), [['minds', Tr('Düşünceleri göster'), () => { MindMarks.toggle(); return ['ok', MindMarks.on ? Tr('Açık') : Tr('Kapalı')]; }], ['woes', Tr('Dertlileri listele'), () => { const t = this.needTown(); if (!t) return this.FAR(); const L = G.residents(t).filter(r => !r.dead && G.wilWoe(r)); for (const r of L.slice(0, 6)) UI.feed(`${r.name}: ${G.wilWoeText(r, G.wilWoe(r)) || ''}`); return ['ok', String(L.length)]; }]]),
      ...A('town', Tr('Suç ve ceza'), [['crimeCop', Tr('Kanunu peşine sal'), () => { const C = G._ncS, c = C && G.ncCops(C, C.e.x, C.e.y, 2000)[0]; if (!c) return Tr('Sahne ya da kanun adamı yok.'); G.ncAlarm(C, c); }]]),
      { id: 'jailIn', t: 'town', s: Tr('Suç ve ceza'), n: Tr('Hücreye al'), b: Tr('Al'), k: 'pick', L: () => Object.keys(JAILK).map(q => [q, G.jailCrime(q)]), r: v => this.jail(v) },
      ...A('town', Tr('Suç ve ceza'), [['jailOut', Tr('Birini salıver'), () => this.jail('out')], ['jailMe', Tr('Hücreye gir / çık'), () => this.jail('me')]]),
      { id: 'burn', t: 'world', s: Tr('Ateş'), n: Tr('Tutuştur'), b: Tr('Yak'), k: 'pick', L: () => [['tree', Tr('Ağaç')], ['npc', Tr('İnsan')], ['beast', Tr('Hayvan')], ['wagon', Tr('Araba')], ['home', Tr('Bina')], ['me', Tr('Kendim')]], r: v => this.burn(v) },
      ...A('world', Tr('Ateş'), [['fireKit', Tr('Ateş takımı ver'), () => this.burn('kit')], ['fireMolo', Tr('Molotoflu haydut'), () => this.burn('molo')], ['burnOut', Tr('Hepsini söndür'), () => this.burn('out')]]),
      { id: 'corpse', t: 'world', s: Tr('Geride kalanlar'), n: Tr('Ölü bırak'), b: Tr('Bırak'), k: 'pick', L: () => [['npc', Tr('İnsan')], ['horse', Tr('At')], ...['deer', 'elk', 'bison', 'cow', 'bear', 'wolf', 'boar', 'gator', 'rabbit', 'turkey', 'snake'].map(q => [q, ANIMALS[q].n])], r: v => this.corpse(v) },
      ...A('world', Tr('Geride kalanlar'), [['corpseAge', Tr('Yakındaki ölüleri yaşlandır'), () => this.corpse('age')]]),
      ...A('world', Tr('Kale ve hapishane'), [['fortGo', Tr('Kaleye git'), () => this.cmp('fort', 'go'), c], ['fortPass', Tr('Ziyaret izni ver'), () => this.cmp('fort', 'pass')], ['fortAl', Tr('Alarm'), () => this.cmp('fort', 'al')], ['prGo', Tr('Hapishaneye git'), () => this.cmp('prison', 'go'), c], ['prRun', Tr('Firar başlat'), () => this.plot('run')], ['prFist', Tr('Avlu kavgası'), () => this.plot('fist')], ['fortRun', Tr('Kaçan er'), () => this.plot('des')], ['prMe', Tr('Mahkûm ol / çık'), () => { const m = G.jail.me; if (m && m.pl === 'prison') G.prisonOut(); else if (!m && !G.prisonIn(100, 8)) return Tr('Bu kayıtta kurulamadı.'); }]]),
      ...A('world', Tr('Silah fabrikası'), [['fabGo', Tr('Fabrikaya git'), () => this.factory('go'), c], ['fabFill', Tr('Deposunu doldur'), () => this.factory('fill')], ['fabOut', Tr('Kömürünü bitir'), () => this.factory('out')], ['fabCart', Tr('Araba çağır'), () => this.factory('cart')]]),
      { id: 'reflex', t: 'town', s: Tr('Refleks'), n: Tr('Refleks'), b: Tr('Oynat'), k: 'pick', L: () => [['startle', Tr('İrkilme')], ['duck', Tr('Eğilme')], ['push', Tr('Sendeleme')], ['leap', Tr('Sıçrama')], ['brace', Tr('Yüzünü kapatma')], ['hands', Tr('Eller yukarı')], ['hit:torso', Tr('Vurulma: karın')], ['hit:leg', Tr('Vurulma: bacak')], ['hit:arm', Tr('Vurulma: kol')], ['hit:head', Tr('Vurulma: baş')]], r: v => this.reflex(v, true) },

      { id: 'film', t: 'play', s: Tr('Sinematikler'), n: Tr('Sinematik'), b: Tr('İzle'), k: 'pick', c: 1, L: () => this.FILMS(), r: v => this.film(v) },
      { id: 'tripTrain', t: 'play', s: Tr('Yolculuk filmi'), n: Tr('Trenle yolculuk'), b: Tr('Trenle'), k: 'pick', c: 1, L: () => W.towns.filter(t => t.station && t !== this.town()).map(t => [t.id, t.n]), r: v => this.trip('train', v) },
      { id: 'tripStage', t: 'play', s: Tr('Yolculuk filmi'), n: Tr('Arabayla yolculuk'), b: Tr('Arabayla'), k: 'pick', c: 1, L: () => W.towns.filter(t => t !== this.town()).map(t => [t.id, t.n]), r: v => this.trip('stage', v) },
      ...A('play', Tr('Oyun masaları'), [['tHoldem', Tr('Texas Hold\'em'), () => this.table('holdem')], ['tDraw', Tr('Beş Kart'), () => this.table('draw')], ['tBj', Tr('Yirmi Bir'), () => this.table('bj')], ['tPool', Tr('Bilardo'), () => this.table('pool')], ['tDarts', Tr('Dart'), () => this.table('darts')], ['tArm', Tr('Bilek Güreşi'), () => this.table('arm')]]),

      ...T('layers', Tr('Dünya'), [['ovHit', Tr('Çarpışma çemberleri')], ['ovSolid', Tr('Engel karoları')], ['ovChunks', Tr('Chunk ve karo ızgarası')]]),
      ...T('layers', Tr('Yapay zekâ'), [['ovLabels', Tr('NPC etiketleri')], ['ovRoutes', Tr('Sakin rotaları')], ['ovCombat', Tr('Çatışma ve yol bulma')], ['ovWagons', Tr('Arabalar')], ['ovLaw', Tr('Kanun ve tanıklar')]]),
      ...T('layers', Tr('Oyuncu'), [['ovAim', Tr('Nişan ve etkileşim')], ['hideHud', Tr('Arayüzü gizle')]]),

      ...A('overview', Tr('Oturum'), [['report', Tr('Hata özetini kopyala'), () => this.copy(this.report())], ['save', Tr('Kaydet'), 'save'], ['load', Tr('Kaydı yükle'), 'load']]),
    ];
  },
  /* son güncellemeler: [ad, gün, aletler] — en yenisi üstte. Yeni bir özellik eklenince buraya bir satır girer */
  NEWS() {
    return [
      [Tr('Üst katlar'), '30.12', ['bldUp', 'bldFloor']],
      [Tr('Çeşitlilik'), '27.12', ['fallen', 'meet', 'horseB', 'wardAll', 'askMe', 'lifeAll']],
      [Tr('Kanunun duyması ve ödüller'), '26.12', ['addBounty', 'clearLaw']],
      [Tr('Ateş'), '26.12', ['burn', 'fireKit', 'fireMolo', 'burnOut']],
      [Tr('Geride kalanlar'), '26.12', ['corpse', 'corpseAge']],
      [Tr('Hapishane ve kale planları'), '26.12', ['prRun', 'prFist', 'fortRun']],
      [Tr('Kasabalının aklı'), '26.12', ['free', 'minds', 'woes']],
      [Tr('Hapishane: Ironstone'), '26.12', ['prGo', 'prMe']],
      [Tr('Askerî kale: Fort Calder'), '26.12', ['fortGo', 'fortPass', 'fortAl']],
      [Tr('Kasabalıların suçları'), '26.12', ['crime', 'crimeCop']],
      [Tr('Şerifin hücresi ve tutuklular'), '26.12', ['jailIn', 'jailOut', 'jailMe']],
      [Tr('Binici animasyonları'), '25.12', ['horseMount', 'horseShy', 'wagon']],
      [Tr('NPC refleksleri'), '25.12', ['reflex']],
      [Tr('Yanma efekti ve yangın'), '25.12', ['fireStart', 'fireGrow', 'fireOut', 'fireLost', 'fireFix']],
      [Tr('Belediye başkanlığı'), '25.12', ['mayCamp', 'mayVote', 'mayCount', 'mayMe', 'mayPanel']],
      [Tr('Sokakta panayır'), '25.12', ['fairOn', 'fairRace', 'fairOff']],
      [Tr('Komşu ricaları'), '25.12', ['favHorse', 'favMed', 'favDebt', 'favDone']],
      [Tr('Yayılan haber'), '25.12', ['rumBad', 'rumGood', 'rumAll']],
      [Tr('Aileler, düğün, cenaze'), '25.12', ['wed', 'fun', 'riteGo']],
      [Tr('Cenaze filmi ve öbür sinematikler'), '25.12', ['film']],
      [Tr('Yolculuk filmi'), '24.12', ['tripTrain', 'tripStage']],
      [Tr('Gelişen binalar'), '24.12', ['bldUp', 'bldDown']],
      [Tr('Dart, Hold\'em ve masalar'), '24.12', ['tHoldem', 'tBj', 'tPool', 'tDarts']],
    ];
  },
  tools() { const v = I18N.lang; if (!this._kit || this._kitL !== v || this._kitW !== G.world) { this._kit = this.KIT(); this._kitL = v; this._kitW = G.world; this._kitM = new Map(this._kit.map(x => [x.id, x])); } return this._kit; },
  tool(id) { this.tools(); return this._kitM.get(id); },

  /* ---------------- panel ---------------- */
  ICON: {
    star: '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.300l-4.800 2.600 1-5.400-4-3.800 5.400-.7z"/>', spark: '<path d="M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600L4.500 11l5.600-1.900z"/><path d="M18.500 16.500v4M16.500 18.500h4"/>',
    gauge: '<path d="M12 14l4-4M4.9 17a8 8 0 1 1 14.2 0"/><circle cx="12" cy="14" r="1.6"/>', user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5z"/>', plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
    layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16L12 20.5 20.5 16"/>', home: '<path d="M4 11l8-6.5 8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>', bolt: '<path d="M13.5 3L5.5 13.5h5.5l-1 7.5 8-10.5h-5.5z"/>',
    list: '<path d="M8 7h12M8 12h12M8 17h12"/><circle cx="4.5" cy="7" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17" r="1"/>', play: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M10.500 9.200v5.600l4.500-2.800z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>', min: '<path d="M6 12h12"/>', max: '<path d="M7 14l5-5 5 5"/>', find: '<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20"/>',
  },
  icon(n) { return `<svg viewBox="0 0 24 24" class="dbg-ic" aria-hidden="true">${this.ICON[n]}</svg>`; },
  build() {
    const el = this.el = document.createElement('div'); el.id = 'dbg'; el.className = 'dbg hidden';
    el.innerHTML = `
      <div class="dk-head" id="dbg-drag"><b id="dbg-fps">–</b><span class="dk-ms" id="dbg-ft"></span><canvas id="dbg-spark" width="168" height="36"></canvas><span class="dk-clock" id="dbg-sub"></span>
        <button data-a="err" class="dk-err" id="dbg-badge" title="${Tr('Hata var')}">!</button>
        <button data-a="pin" class="dk-pin" title="${Tr('Sabitlemeyi aç / kapat')}" aria-pressed="false">${this.icon('star')}</button>
        <button data-a="min" title="${Tr('Küçült')}">${this.icon('min')}</button><button data-a="close" title="${Tr('Kapat (Ctrl+Alt+C)')}">${this.icon('close')}</button></div>
      <div class="dk-main"><nav class="dk-rail" id="dbg-tabs"></nav>
        <div class="dk-col"><label class="dk-find">${this.icon('find')}<input id="dbg-q" type="text" autocomplete="off" spellcheck="false" placeholder="${Tr('Araç ara')}"><span id="dbg-tabn"></span></label><div class="dk-body" id="dbg-body"></div><div class="dk-foot" id="dbg-foot"></div></div></div>`;
    document.body.appendChild(el); this.badge = el.querySelector('#dbg-badge');
    this.ov = document.createElement('canvas'); this.ov.id = 'dbg-ov'; document.body.appendChild(this.ov);
    // panel oyunun fare, dokunuş ve klavye girdisini yutmasın
    for (const ev of ['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointerup']) el.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    el.addEventListener('focusin', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type)) Input.textFocus = true; });
    el.addEventListener('focusout', () => { Input.textFocus = false; });
    el.addEventListener('keydown', e => this.onKey(e));
    el.addEventListener('click', e => this.onClick(e)); el.addEventListener('input', e => this.onInput(e)); el.addEventListener('change', e => this.onInput(e));
    el.addEventListener('contextmenu', e => { const t = e.target.closest('[data-t]'); if (t) { e.preventDefault(); this.pinTool(t.dataset.t); } }, { passive: false });
    // telefonda basılı tutmak sabitler
    let hold = 0; el.addEventListener('pointerdown', e => { const t = e.pointerType === 'touch' && e.target.closest('[data-t]'); clearTimeout(hold); if (t && !e.target.closest('input,select')) hold = setTimeout(() => { this.pinTool(t.dataset.t); this._held = performance.now(); }, 550); });
    for (const ev of ['pointerup', 'pointercancel', 'pointermove']) el.addEventListener(ev, e => { if (ev !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 5) clearTimeout(hold); });
    const hd = el.querySelector('#dbg-drag');
    hd.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return; const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; hd.setPointerCapture(e.pointerId); let moved = 0;
      const mv = ev => { moved += Math.abs(ev.movementX) + Math.abs(ev.movementY); if (moved > 4) this.place(ev.clientX - ox, ev.clientY - oy); }, up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); if (moved > 4) this.keep(); else if (this.min) this.setMin(false); };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up);
    });
    window.addEventListener('resize', () => { if (this.open) this.place(); });
    // telefonda klavye yok: FPS göstergesine bir saniye basılı tutmak paneli açar
    const f = document.querySelector('#fps'); if (f) { let h = 0; f.addEventListener('pointerdown', () => { clearTimeout(h); h = setTimeout(() => { this._fpsHeld = performance.now(); this.toggle(); }, 900); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) f.addEventListener(ev, () => clearTimeout(h)); f.addEventListener('click', e => { if (performance.now() - (this._fpsHeld || -1e9) < 900) e.stopImmediatePropagation(); }, true); }
    const t = this.prefs().tab; if (t && this.TABS().some(x => x[0] === t)) this.tab = t;
  },
  /* panelin yeri: köşeye 10 px'ten yakın bırakılırsa kenara yapışır */
  place(x, y) {
    const el = this.el, F = this.prefs(), w = el.offsetWidth, h = el.offsetHeight; if (x !== undefined) { F.x = x; F.y = y; } if (F.x === null || innerWidth < 560) { el.style.left = el.style.top = el.style.right = ''; return; }
    const cx = clamp(F.x, 0, Math.max(0, innerWidth - w)), cy = clamp(F.y, 0, Math.max(0, innerHeight - (this.min ? h : Math.min(h, innerHeight)))); el.style.left = (cx < 10 ? 8 : cx > innerWidth - w - 10 ? innerWidth - w - 8 : cx) + 'px'; el.style.top = Math.max(cy, 0) + 'px'; el.style.right = 'auto';
  },
  setMin(on) { this.min = on; this.el.classList.toggle('min', on); const b = this.el.querySelector('[data-a=min]'); b.innerHTML = this.icon(on ? 'max' : 'min'); b.title = on ? Tr('Büyüt') : Tr('Küçült'); this.place(); if (!on) this.renderTab(); },
  say(t, bad) { this.note = { t, bad, at: performance.now() }; this.foot(); },
  foot() {
    const f = this.el.querySelector('#dbg-foot'), n = this.note && performance.now() - this.note.at < 6000 ? this.note : null, used = G.debugUsed;
    const h = `<span class="${n ? (n.bad ? 'bad' : 'good') : ''}">${n ? this.esc(n.t) : used ? Tr('Hile kullanıldı: başarımlar kapalı') : Input.device === 'touch' ? Tr('Açmak için FPS göstergesine basılı tut') : 'Ctrl + Alt + C'}</span><i class="${used ? 'on' : ''}" title="${used ? Tr('Hile kullanıldı: başarımlar kapalı') : Tr('Hile kullanılmadı')}"></i>`; if (f._h !== h) { f._h = h; f.innerHTML = h; }
  },
  pinTool(id) { const F = this.prefs(), i = F.pins.indexOf(id); if (!this.tool(id)) return; if (i >= 0) F.pins.splice(i, 1); else F.pins.push(id); this.keep(); this.say(i >= 0 ? Tr('Sabitlerden çıkarıldı') : Tr('Sabitlendi')); this.renderTab(); },

  /* ---- aletin satırı ---- */
  esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); },
  star(x) { return `<u class="dk-star${this.prefs().pins.includes(x.id) ? ' on' : ''}" data-pin="${x.id}">${this.icon('star')}</u>`; },
  one(x) {
    const n = this.esc(x.n), D = `data-t="${x.id}"`, S = this.star(x);
    if (x.k === 'tog') return `<label class="dk-tog" ${D}><span>${n}</span>${S}<input type="checkbox" data-opt="${x.o}" ${this.opt[x.o] ? 'checked' : ''}><i></i></label>`;
    if (x.k === 'sl') return `<div class="dk-sl" ${D}><span>${n}</span><input type="range" data-sl="${x.id}" min="${x.min}" max="${x.max}" step="${x.st}" value="${x.get()}" aria-label="${n}"><b>${x.txt ? x.txt() : x.get() + x.u}</b>${S}</div>`;
    if (x.k === 'seg') return `<div class="dk-seg" ${D}>${x.L().map(([v, m]) => `<button data-seg="${x.id}" data-v="${v}" class="${x.get() === v ? 'on' : ''}">${this.esc(m)}</button>`).join('')}</div>`;
    if (x.k === 'pick') { const v = (this._pick || (this._pick = {}))[x.id] || x.def; return `<div class="dk-pick" ${D}><select data-pk="${x.id}" aria-label="${n}">${x.L().map(([k, m]) => `<option value="${this.esc(k)}"${k === v ? ' selected' : ''}>${this.esc(m)}</option>`).join('')}</select>${x.q ? `<input type="number" data-pn="${x.id}" min="1" max="${x.q}" value="1" aria-label="${Tr('Adet')}">` : ''}<button data-run="${x.id}" title="${n}">${this.esc(x.b)}</button>${S}</div>`; }
    return `<button class="dk-act${x.w ? ' warn' : ''}" ${D} data-run="${x.id}"><span>${n}</span>${S}</button>`;
  },
  /* ardışık düğmeler ikili ızgaraya girer */
  many(L) { let h = '', run = []; const flush = () => { if (run.length) { h += `<div class="dk-grid">${run.join('')}</div>`; run = []; } }; for (const x of L) if (x.k === 'act') run.push(this.one(x)); else { flush(); h += this.one(x); } flush(); return h; },
  sec(title, body, extra = '') { return `<section><header>${title}${extra}</header>${body}</section>`; },
  secs(L) { const S = new Map(); for (const x of L) { if (!S.has(x.s)) S.set(x.s, []); S.get(x.s).push(x); } return [...S].map(([n, l]) => this.sec(this.esc(n), this.many(l))).join(''); },
  rows(list) { return `<div class="dbg-rows">${list.map(([k, id]) => `<div class="dbg-r"><span>${k}</span><b id="dbg-v-${id}">–</b></div>`).join('')}</div>`; },
  btn(label, act) { return `<button class="dk-act" data-act="${act}"><span>${label}</span></button>`; },

  /* ---- arama: Türkçe harf farkı gözetmez, her sözcük ad, bölüm ya da sekmede geçmeli ---- */
  norm(s) { return String(s).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i'); },
  found() {
    const w = this.norm(this.q).split(/\s+/).filter(Boolean), tab = Object.fromEntries(this.TABS().map(([k, n]) => [k, n])); if (!w.length) return [];
    // sıra: adı böyle başlayan, adında geçen, bölümünde ya da sekmesinde geçen, seçim listesindeki tek bir satırda geçen
    return this.tools().map(x => {
      const n = this.norm(x.n), all = `${n} ${this.norm(x.s)} ${this.norm(tab[x.t])}`, has = (t) => w.every(q => t.includes(q));
      const r = has(n) ? (n.startsWith(w[0]) ? 0 : 1) : has(all) ? 2 : x.k === 'pick' && x.L().some(o => has(`${n} ${this.norm(o[1])}`)) ? 3 : -1; return r < 0 ? null : [r, x];
    }).filter(Boolean).sort((a, b) => a[0] - b[0]).slice(0, 14).map(a => a[1]);
  },
  /* aranan söz bir seçim listesinin içindeyse o satır seçili gelir ("boz ayı" → Hayvan: Boz Ayı) */
  aim(x) { if (x.k !== 'pick') return; const q = this.norm(this.q), o = x.L().find(v => this.norm(v[1]).includes(q)); if (o && q.length > 1) (this._pick || (this._pick = {}))[x.id] = o[0]; },

  renderTab() {
    if (this.min || !G.world) return;
    const F = this.prefs(), b = this.el.querySelector('#dbg-body'), P = G.player, W = G.world, L = this.tools(), of = (t) => this.secs(L.filter(x => x.t === t)); let h = '';
    this.el.querySelector('#dbg-tabs').innerHTML = this.TABS().map(([id, n, ic]) => `<button data-tab="${id}" class="${this.tab === id && !this.q ? 'on' : ''}" title="${n}" aria-label="${n}">${this.icon(ic)}</button>`).join('');
    this.el.querySelector('#dbg-tabn').textContent = this.q ? '' : (this.TABS().find(x => x[0] === this.tab) || ['', ''])[1];
    this.el.classList.toggle('pinning', this.pinEdit); this.el.querySelector('.dk-pin').setAttribute('aria-pressed', this.pinEdit);
    if (this.q) { const R = this.found(); R.forEach(x => this.aim(x)); h = R.length ? `<section class="dk-res"><header>${Tr`${R.length} araç`}</header>${R.map((x, i) => `<div class="dk-hit${i === this.sel ? ' on' : ''}"><small>${this.esc(x.s)}</small>${this.one(x)}</div>`).join('')}</section>` : `<div class="dbg-empty">${Tr('Sonuç yok')}</div>`; }
    else switch (this.tab) {
      case 'pins': { const S = F.pins.map(id => this.tool(id)).filter(Boolean); h = S.length ? this.sec(Tr('Sabitler'), this.many([...S.filter(x => x.k !== 'act'), ...S.filter(x => x.k === 'act')])) : `<div class="dbg-empty">${Tr('Yıldıza basıp araç sabitle.')}</div>`; break; }
      case 'news': h = this.NEWS().map(([n, d, ids]) => { const k = ids.filter(i => F.tried.includes(i)).length; return `<section class="dk-new${k === ids.length ? ' done' : ''}"><header>${this.esc(n)}<small>${d}</small><em title="${Tr('Denenen')}">${k}/${ids.length}</em></header>${this.many(ids.map(i => this.tool(i)))}</section>`; }).join(''); break;
      case 'overview':
        h = this.sec(Tr('Konum'), this.rows([[Tr('Piksel'), 'px'], [Tr('Karo / chunk'), 'tile'], [Tr('Zemin'), 'ground'], [Tr('Bölge'), 'region'], [Tr('Kasaba / bina'), 'place']])) + this.sec(Tr('Zaman ve hava'), this.rows([[Tr('Tarih'), 'date'], [Tr('Hava'), 'weather'], [Tr('Sıcaklık'), 'temp']]))
          + this.sec(Tr('Varlıklar'), this.rows([[Tr('Toplam'), 'ents'], ['NPC', 'npcs'], [Tr('Hayvan / at'), 'animals'], [Tr('Araba / diğer'), 'other'], [Tr('Parçacık / mermi'), 'parts'], [Tr('Chunk önbelleği'), 'chunks']])) + this.sec(Tr('Kanun ve onur'), this.rows([[Tr('Aranma'), 'law'], [Tr('Tanıklar'), 'wit'], [Tr('Onur'), 'honor']]))
          + this.sec(Tr('Oturum'), this.rows([[Tr('Sürüm'), 'ver'], [Tr('Dünya tohumu'), 'seed'], [Tr('Bellek'), 'mem'], [Tr('Başarımlar'), 'ach']]) + this.many(L.filter(x => x.t === 'overview'))); break;
      case 'perf':
        h = this.sec(Tr('Kare süresi'), `<canvas id="dbg-graph" width="720" height="120"></canvas>` + this.rows([[Tr('Ortalama / en uzun'), 'pavg'], [Tr('Güncelleme'), 'pupd'], [Tr('Çizim'), 'pren']]));
        if (GFX.OLD || G.hy) h += this.sec(Tr('Melez çizimin işlemci dökümü'), this.rows(this.SEGS().map(([k, n], i) => [n, 'sg' + i])) + this.rows([[Tr('Yükseklik tamponu: çizim / yama'), 'sgfg']]));
        h += this.sec(Tr('Darboğaz ölçümü'), `<p class="dbg-note">${Tr('Çizim aşamaları sırayla kapatılıp ölçülür. Yarım dakika yerinde dur.')}</p><div class="dk-grid">${this.btn(Tr('Ölç'), 'bench')}${this.btn(Tr('Uzun kareleri kopyala'), 'slowCopy')}${this.btn(Tr('Sonucu kopyala'), 'benchCopy')}</div><div class="dbg-bench" id="dbg-bench">${this.benchHtml || ''}</div>`); break;
      case 'town': {
        const id = this.townSel || this.town().id;
        const pick = `<div class="dk-pick"><select id="dbg-town" aria-label="${Tr('Kasaba')}">${W.towns.map(t => `<option value="${t.id}"${t.id === id ? ' selected' : ''}>${this.esc(t.n)}${t.spawned ? ' ●' : ''}</option>`).join('')}</select><button data-act="townReload">${Tr('Yenile')}</button></div>`;
        h = of('town') + this.sec(Tr('Nüfus'), pick + this.rows([[Tr('Sakin'), 'tpop'], [Tr('Dışarıda'), 'tout'], [Tr('İçeride'), 'tin'], [Tr('Kasaba dışında / ölü'), 'taway']]) + `<div class="dk-grid">${this.btn(Tr('Herkes sevsin'), 'loveTown')}${this.btn(Tr('Hafızayı sıfırla'), 'forget')}</div>`)
          + this.sec(Tr('Gelişim'), this.rows([[Tr('Basamak'), 'dtier'], [Tr('Türü'), 'dkind'], [Tr('Yıllık gelişim'), 'dgrow'], [Tr('Bu yıl'), 'dyr'], [Tr('Kader'), 'dfate'], [Tr('Görünür'), 'dphys']])) + `<div class="dbg-table" id="dbg-res"></div>`; break;
      }
      case 'log':
        h = `<div class="dk-seg" id="dbg-lf">${[['all', Tr('Tümü')], ['error', Tr('Hatalar')], ['warn', Tr('Uyarılar')], ['game', Tr('Oyun')]].map(([k, n]) => `<button data-lf="${k}" class="${this.logFilter === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="dbg-log" id="dbg-log"></div><div class="dk-grid">${this.btn(Tr('Temizle'), 'logClear')}${this.btn(Tr('Kopyala'), 'logCopy')}</div>`; this.badge.classList.remove('on'); break;
      default: h = of(this.tab);
    }
    const y = b._k === this.tab + (this.q ? '?' : '') ? b.scrollTop : 0; b._k = this.tab + (this.q ? '?' : ''); b.innerHTML = h; b.scrollTop = y; this.refresh(true);
  },

  /* ---------------- olaylar ---------------- */
  run(id) {
    const x = this.tool(id); if (!x || !(x.k === 'act' || x.k === 'pick')) return; let r;
    try { if (x.k === 'pick') { const s = this.el.querySelector(`[data-pk="${id}"]`), n = this.el.querySelector(`[data-pn="${id}"]`), v = s ? s.value : (this._pick || {})[id] || x.L()[0][0]; r = x.r(v, n ? clamp(Math.round(+n.value) || 1, 1, x.q) : 1); } else r = x.r(); }
    catch (e) { console.error(e); r = Tr('Hata: Günlük sekmesine bak.'); }
    const bad = typeof r === 'string', F = this.prefs(); if (!bad && x.c) this.mark();
    if (!bad && !F.tried.includes(id)) { F.tried.push(id); this.keep(); if (this.tab === 'news' && !this.min && !this.q) this.renderTab(); }
    if (!(Array.isArray(r) && r[0] === 'quiet')) this.say(bad ? r : Array.isArray(r) ? r[1] : x.n, bad); this.refresh(true); return r;
  },
  onClick(e) {
    const s = e.target.closest('[data-pin]'); if (s && (this.pinEdit || s.classList.contains('on') || matchMedia('(hover: hover)').matches)) { e.preventDefault(); return this.pinTool(s.dataset.pin); }
    if (performance.now() - (this._held || -1e9) < 700) { e.preventDefault(); return; }
    const t = e.target.closest('button,[data-res]'); if (!t) return; if (t.tagName === 'BUTTON') t.blur(); const D = t.dataset;
    if (D.a === 'close') return this.toggle(); if (D.a === 'min') return this.setMin(!this.min); if (D.a === 'pin') { this.pinEdit = !this.pinEdit; return this.min ? this.setMin(false) : this.renderTab(); }
    if (D.a === 'err') { this.tab = 'log'; this.logFilter = 'error'; this.find(''); return this.min ? this.setMin(false) : this.renderTab(); }
    if (D.tab) { this.tab = D.tab; this.prefs().tab = D.tab; this.keep(); this.find(''); return this.renderTab(); }
    if (D.seg) { this.tool(D.seg).r(D.v); this.say(this.tool(D.seg).n); return this.renderTab(); } if (D.lf) { this.logFilter = D.lf; return this.renderTab(); }
    if (D.res !== undefined) { const tw = G.world.towns.find(x => x.id === this.el.querySelector('#dbg-town').value), r = G.residents(tw)[+D.res]; if (r && r.ent) this.teleport(r.ent.x + 14, r.ent.y + 10); else if (r && r.inside && r.inside.door) this.teleport(r.inside.door.x, r.inside.door.y + 14); return; }
    if (D.run) return this.run(D.run); if (D.act) this.act(D.act);
  },
  onInput(e) {
    const t = e.target, D = t.dataset;
    if (t.id === 'dbg-q') { this.q = t.value; this.sel = 0; return this.renderTab(); }
    if (D.opt) { if (e.type !== 'change') return; const x = this.tool(D.opt); this.opt[D.opt] = t.checked; if (D.opt === 'hideHud') document.body.classList.toggle('dbg-nohud', t.checked); if (D.opt === 'god' && !t.checked) G.godMode = false; if (x && x.c && t.checked) this.mark(); return this.say(`${x ? x.n : D.opt}: ${t.checked ? Tr('açık') : Tr('kapalı')}`); }
    if (D.sl) { const x = this.tool(D.sl); x.set(+t.value); t.parentNode.querySelector('b').textContent = x.txt ? x.txt() : x.get() + x.u; return; }
    if (D.pk) { (this._pick || (this._pick = {}))[D.pk] = t.value; return; }
    if (t.id === 'dbg-town' && e.type === 'change') { this.townSel = t.value; this.refreshTown(true); }
  },
  find(q) { this.q = q; this.sel = 0; const i = this.el.querySelector('#dbg-q'); if (i.value !== q) i.value = q; },
  onKey(e) {
    if (e.code === 'KeyC' && e.ctrlKey) return; e.stopPropagation(); if (e.target.id !== 'dbg-q') return;
    const R = this.found();
    if (e.code === 'Escape') { e.preventDefault(); if (this.q) { this.find(''); this.renderTab(); } else e.target.blur(); }
    else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); if (R.length) { this.sel = (this.sel + (e.code === 'ArrowDown' ? 1 : R.length - 1)) % R.length; this.renderTab(); const h = this.el.querySelector('.dk-hit.on'); if (h) h.scrollIntoView({ block: 'nearest' }); } }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); const x = R[this.sel]; if (!x) return; if (x.k === 'tog') this.el.querySelector(`.dk-hit.on [data-opt="${x.o}"]`).click(); else this.run(x.id); }
  },
};
if (typeof module === 'object' && module.exports) module.exports = DebugKit;

/* ---------------- düşünceler ---------------- */
/* Kişilerin başında son kararları: seçtikleri, nedeni, öbür seçenekler ve puanları (js/npcwill.js e.mind). Yıldız: huyuna rağmen beklenmedik seçim */
const MindMarks = {
  on: false, map: new Map(),
  toggle() { this.on = !this.on; if (this.on) this.loop(); else this.clear(); return this.on; },
  clear() { for (const el of this.map.values()) el.remove(); this.map.clear(); },
  loop() { if (!this.on) return; this.draw(); requestAnimationFrame(() => this.loop()); },
  text(e) { const M = e.mind, why = I18N.lang === 'tr' && M.why ? M.why : M.k, w = e.res && G.wilWoe(e.res), h = (s) => String(s).replace(/[&<>]/g, ''); return `<b>${M.wild ? '★ ' : ''}${h(why)}</b><br>${M.L.map(q => h(q[0]) + ' ' + q[1]).join(' · ')}${w ? '<br><i>' + h(w.k) + '</i>' : ''}`; },
  draw() {
    const P = G.player, C = G.cam; if (!P || G.state !== 'play') { this.clear(); return; } const L = new Set(), r = G.canvasRect(), kx = r.width / G.vw, d3 = typeof D3 !== 'undefined' && D3.markShift ? D3.markShift : null, root = document.getElementById('bubbles') || document.body;
    for (const e of G.ents) {
      if (e.kind !== 'npc' || !e.mind || e.dead || e.remove || G.t - e.mind.t > 25 || dist2(e.x, e.y, P.x, P.y) > 460 * 460) continue; L.add(e); let el = this.map.get(e);
      if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;z-index:5;pointer-events:none;max-width:230px;padding:3px 7px;border-radius:5px;background:rgba(18,14,10,.82);border:1px solid rgba(214,170,92,.5);color:#eadfc8;font:11px/1.35 sans-serif;text-align:center'; root.appendChild(el); this.map.set(e, el); }
      if (el._t !== e.mind.t) { el._t = e.mind.t; el.innerHTML = this.text(e); } let x = r.left + (e.x - C.ox) * kx, y = r.top + (e.y - C.oy + 13) * kx; const q = d3 && d3(e.x, e.y); if (q) { x += q[0]; y += q[1]; } el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    }
    for (const [e, el] of this.map) if (!L.has(e)) { el.remove(); this.map.delete(e); }
  },
};
