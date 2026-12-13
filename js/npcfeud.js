'use strict';
/* ==========================================================
   FRONTIER'S END — NPC'ler arası çatışma (G nesnesine eklenir)
   Vahşi batı yalnızca oyuncuya karşı işlemez:
   - Yırtıcılar avlanır: kurt, çakal, puma ve ayı yakındaki av
     hayvanlarına (geyik, antilop, tavşan, hindi), çiftlik tavuklarına
     ve kasaba dışındaki yaya NPC'lere (kurt ve puma; geceleyin daha
     sık) saldırır. Av kaçar; düşürdüğü avın başında bir süre yer.
     Oyuncu yaklaşırsa ona döner.
   - Haydutlar yoldan geçen yolcuyu soyar: silahını çekip yaklaşır,
     "Paran ya da canın!" der, parayı alıp kampına çekilir. Silahlı
     yolcu bazen direnir: çatışma çıkar.
   - Yakındaki kanun adamları ve silahlı NPC'ler soyguncuya ve saldıran
     yırtıcıya ateş eder; silahsızlar tehditten kaçar.
   - Oyuncu araya girebilir: kurtardığı kişi teşekkür eder, ödül verir.
   Sahneler yalnızca oyuncunun çevresinde (FEUD.R) işler.
   ========================================================== */

const FEUD = {
  R: 1500,                      // sahnelerin işlediği uzaklık (oyuncudan, px)
  // yırtıcı → avladığı türler, av arama yarıçapı, saniye başına avlanma olasılığı (gündüz, gece), NPC'ye saldırır mı
  PRED: {
    wolf:   { prey: ['deer', 'pronghorn', 'rabbit', 'turkey', 'elk', 'chicken'], r: 230, p: [0.06, 0.25], npc: true },
    coyote: { prey: ['rabbit', 'turkey', 'chicken', 'fox'], r: 160, p: [0.05, 0.18], npc: false },
    cougar: { prey: ['deer', 'pronghorn', 'elk', 'rabbit', 'whorse'], r: 260, p: [0.08, 0.16], npc: true },
    bear:   { prey: ['deer', 'elk'], r: 160, p: [0.03, 0.05], npc: true },
  },
  NPC_PREY: new Set(['traveler', 'farmer', 'stranger', 'teamster', 'town']),
  EAT: [18, 35],                // avın başında yeme süresi (sn)
  ROB_R: 240,                   // haydudun yoldan geçen yolcuyu fark ettiği uzaklık
  ROB_P: 0.3,                   // saniye başına soygun olasılığı (yolcu menzildeyken)
  ROB_CD: 150,                  // aynı haydudun yeniden soymadan önce beklediği süre (sn)
  LAW_R: 460,                   // kanun adamının soyguna müdahale ettiği uzaklık
  DEF_R: 320,                   // silahlı NPC'nin saldırgana karşılık verdiği uzaklık
};

const FeudSystems = {
  /* ---------------- saniyelik tarama (spawnTick) ---------------- */
  feudTick() {
    const P = this.player, W = this.world, night = this.isNight, ents = this.ents;
    const near = (e) => dist2(e.x, e.y, P.x, P.y) < FEUD.R * FEUD.R;
    for (const a of ents) {
      // yırtıcı: boşta ya da gezinirken menzilindeki bir avı seçer
      if (a.kind !== 'animal' || a.dead || a.bound || a.legend || a.storyCoy || !near(a)) continue;
      const D = FEUD.PRED[a.type];
      if (!D || (a.state !== 'idle' && a.state !== 'wander') || (a.huntCd = (a.huntCd || 0) - 1) > 0) continue;
      if (Math.random() > D.p[night ? 1 : 0]) continue;
      const prey = this.feudPrey(a, D, night);
      if (prey) this.feudHunt(a, prey);
    }
    // haydut: yoldan geçen yaya yolcuyu soyar
    for (const b of ents) {
      if (b.kind !== 'npc' || b.role !== 'bandit' || !b.hostile || b.aggro || b.dead || b.bound || b.feud || b.mounted || b.quest || b.event || b.storyNpc || !near(b)) continue;
      if ((b.robCd || 0) > this.t || Math.random() > FEUD.ROB_P) continue;
      let v = null, vd = FEUD.ROB_R;
      for (const e of ents) {
        if (e.kind !== 'npc' || e.role !== 'traveler' || e.hostile || e.dead || e.bound || e.feud || e.mounted || e.hide || e.quest || e.event) continue;
        const d = dist(e.x, e.y, b.x, b.y);
        if (d < vd && !W.townAt(e.x, e.y, 10) && this.los(b.x, b.y, e.x, e.y)) { vd = d; v = e; }
      }
      if (v) this.robStart(b, v);
    }
    // kanun adamı: yakındaki soyguna müdahale eder
    for (const r of ents) {
      if (r.kind !== 'npc' || !r.feud || r.feud.k !== 'rob' || r.feud.role !== 'robber' || r.dead || r.feud.st === 'leave') continue;
      for (const l of ents) {
        if (l.kind !== 'npc' || !l.isLaw || l.hostile || l.dead || l.bound || l.feud || l.guard || l.hide || !l.weapon) continue;
        if (dist2(l.x, l.y, r.x, r.y) > FEUD.LAW_R * FEUD.LAW_R || !this.los(l.x, l.y, r.x, r.y)) continue;
        this.defStart(l, r, pick([Tr('Kanun adına! Silahını bırak!'), Tr('Dur orada, haydut!'), Tr('Şerif burada! Teslim ol!')]));
        break;
      }
    }
  },
  /* yırtıcının avı: türüne göre en yakın av hayvanı; kurt ve puma kasaba dışındaki yaya NPC'ye de saldırır (gece daha sık) */
  feudPrey(a, D, night) {
    const W = this.world, R = D.r * (night ? 1.3 : 1);
    let best = null, bd = R;
    for (const e of this.ents) {
      if (e === a || e.dead || e.remove || e.hide || e.bound) continue;
      let ok = false;
      if (e.kind === 'animal') ok = D.prey.includes(e.type) && !e.legend && !e.storyCoy && !(e.def.owned && !night && a.type !== 'coyote');
      else if (e.kind === 'npc') ok = D.npc && (night || chance(0.35)) && FEUD.NPC_PREY.has(e.role) && !e.hostile && !e.mounted && !e.quest && !e.keep && !e.guard && !e.storyNpc && !e.event && !W.townAt(e.x, e.y, 6) && !W.indoorPx(e.x, e.y);
      if (!ok) continue;
      const d = dist(e.x, e.y, a.x, a.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  /* av başlar: yırtıcı koşar, av hayvanı kaçar; NPC silahlıysa karşılık verir, değilse kaçar */
  feudHunt(a, prey) {
    a.prey = prey; a.state = 'hunt'; a.t = rnd(20, 30); a.huntCd = 0;
    if (a.type === 'wolf' || a.type === 'cougar' || a.type === 'bear') Audio_.growl(a.type, a.x, a.y);
    // sürü birlikte avlanır
    for (const o of this.ents) if (o !== a && o.kind === 'animal' && o.type === a.type && !o.dead && (o.state === 'idle' || o.state === 'wander') && dist2(o.x, o.y, a.x, a.y) < 160 * 160) { o.prey = prey; o.state = 'hunt'; o.t = a.t; }
    this.feudThreat(prey, a);
  },
  /* tehdit altındaki: av hayvanı kaçar; NPC silahlıysa savunur, değilse çığlık atıp kaçar */
  feudThreat(e, src) {
    if (!e || e.dead || e.bound) return;
    if (e.kind === 'animal') { e.threat = src; e.state = 'flee'; e.t = rnd(8, 12); e.fleeFrom(src); return; }
    if (e.kind !== 'npc' || e.hostile || e.guard || e.quest) return;
    if (e.feud && e.feud.role === 'def') return;
    if (e.weapon && !(e.feud && e.feud.role === 'victim' && e.feud.st === 'held')) { this.defStart(e, src, src.kind === 'animal' ? pick([Tr('Defol, pis yaratık!'), Tr('Yaklaşma!')]) : pick([Tr('Kendini kolla!'), Tr('Bunu hiç sanmıyorum!')])); return; }
    if (e.feud && e.feud.role === 'victim') return;
    e.threat = src; e.state = 'flee'; e.t = rnd(7, 10); e.fleePt = null; e.nav = null;
    e.say(src.kind === 'animal' ? pick([Tr`İmdat! ${src.def.n}!`, Tr('Yardım edin! Saldırıyor!'), Tr('Uzak dur benden!')]) : pick([Tr('İmdat! Haydutlar!'), Tr('Vurmayın!'), Tr('Kaçın!')]), 2.5);
  },
  /* NPC başka bir NPC'den ya da hayvandan yara aldı (js/entities.js NPC.hurt) */
  feudHurt(e, src) {
    if (!src || src === this.player || e.dead || e.hostile) return;
    if (src.kind === 'animal' || (src.kind === 'npc' && src.hostile)) this.feudThreat(e, src);
  },

  /* ---------------- soygun ---------------- */
  robStart(b, v, opt = {}) {
    b.feud = { k: 'rob', role: 'robber', v, st: 'approach', t: 25 };
    v.feud = { k: 'rob', role: 'victim', r: b, st: 'walk', t: 40 };
    b.robCd = this.t + FEUD.ROB_CD;
    b.state = 'robbing'; b.nav = null;
    if (opt.say !== false) b.say(pick([Tr('Hey sen! Olduğun yerde kal!'), Tr('Kıpırdama, yabancı!'), Tr('Dur bakalım, acelen ne?')]), 2.5);
  },
  /* soygun sahnesinin bitişi: ikisi de kendi hayatına döner (kurban kaçar ya da yoluna devam eder) */
  robEnd(b, v, how) {
    if (b && b.feud && b.feud.k === 'rob') { b.feud = null; if (!b.dead && b.state === 'robbing') b.state = 'idle'; }
    if (v && v.feud && v.feud.k === 'rob' && v.feud.role === 'victim') {
      v.feud = null;
      if (!v.dead && !v.bound && v.state !== 'surrender') {
        if (how === 'saved') { v.state = 'idle'; v.t = 2; }
        else { v.state = 'flee'; v.t = rnd(6, 9); v.threat = b && !b.dead ? b : null; v.fleePt = null; v.nav = null; }
      }
    }
  },
  /* soygunun soyguncu adımları; true: bu kare onun işi bitti (NPC.update dönmeli) */
  robberStep(b, dt, pd) {
    const F = b.feud, v = F.v, P = this.player;
    // oyuncu müdahale etti (vurdu ya da silahını çekip yaklaştı): soygun biter, haydut oyuncuyla çatışır
    if (b.aggro && !b.foe) { this.robEnd(b, v, F.player ? 'saved' : 'fled'); return false; }
    if (!b.foe && P.isArmed && (P.aiming || P.rsAim) && pd < 150 && this.los(b.x, b.y, P.x, P.y)) {
      b.say(pick([Tr('Bu işe karışma!'), Tr('Senin derdin ne?!')]), 2);
      b.aggro = true; b.awState = 'alert'; b.lkp = { x: P.x, y: P.y }; F.player = true;
      this.robEnd(b, v, 'saved');
      return false;
    }
    // çatışmada: fight() hedefini (foe: kurban ya da kanun adamı) vurur; hedef kalmayınca ve oyuncu karışmadıysa ganimeti alıp çekilir
    if (F.st === 'fight') {
      if (b.foe && !b.foe.dead && !b.foe.remove) return false;
      if (F.player || pd < 260) { this.robEnd(b, v, 'saved'); return false; }
      b.aggro = false; b.foe = null; b.awState = null; F.st = v && v.dead ? 'loot' : 'leave'; F.t = 4;
    }
    if (!v || v.remove || (v.dead && F.st !== 'loot')) { F.st = 'leave'; }
    F.t -= dt;
    b.mv = 0;
    switch (F.st) {
      case 'approach': {
        const d = dist(b.x, b.y, v.x, v.y);
        const a = Math.atan2(v.y - b.y, v.x - b.x);
        if (d > 26) { if (this.navStep(b, v.x, v.y, dt, 62, { near: 22 }) === 'fail') { b.ang = turnTo(b.ang, a, dt * 5); b.walk(dt, 55); } }
        else { b.ang = turnTo(b.ang, a, dt * 6); F.st = 'demand'; F.t = rnd(3.5, 5.5); b.say(pick([Tr('Paran ya da canın!'), Tr('Keseni ver, yoksa ölürsün!'), Tr('Ellerini kaldır! Neyin varsa ver!')]), 3); }
        b.lookAt = a;
        if (F.t <= 0) { this.robEnd(b, v, 'fled'); return true; }
        return true;
      }
      case 'demand': {
        b.ang = turnTo(b.ang, Math.atan2(v.y - b.y, v.x - b.x), dt * 6);
        if (F.t > 0) return true;
        // silahlı yolcu bazen direnir
        if (v.weapon && !v.dead && chance(0.35)) {
          v.say(pick([Tr('Bunu hiç sanmıyorum!'), Tr('Benden bir şey alamazsın!')]), 2.5);
          this.defStart(v, b);
          F.st = 'fight'; b.aggro = true; b.foe = v; b.foeT = 20; b.state = 'idle';
          return false;
        }
        const m = Math.max(0, v.money || 0), took = Math.round(m * rnd(0.6, 1) * 100) / 100;
        v.money = Math.max(0, m - took); b.money = (b.money || 0) + took;
        v.say(pick([Tr('Al, al! Hepsi bu!'), Tr('Tamam, tamam! Vurma!'), Tr('Bütün param bu, yemin ederim!')]), 2.5);
        setTimeout(() => { if (!b.dead) b.say(pick([Tr('Akıllı adam. Şimdi kaybol!'), Tr('Bir dahaki sefere daha dolu gel.'), Tr('Teşekkürler, dostum. Ha ha!')]), 2.5); }, 1200);
        F.st = 'leave'; F.t = 30;
        if (v.feud) v.feud.st = 'robbed';
        return true;
      }
      case 'loot': {
        if (!v.looted && v.dead) {
          if (dist(b.x, b.y, v.x, v.y) > 12) {
            F.searchT = 0;
            if (this.navStep(b, v.x, v.y, dt, 50, { near: 10 }) === 'fail') {
              b.ang = turnTo(b.ang, Math.atan2(v.y - b.y, v.x - b.x), dt * 5);
              b.walk(dt, 45);
            }
            return true;
          }
          b.ang = turnTo(b.ang, Math.atan2(v.y - b.y, v.x - b.x), dt * 8);
          F.searchT = (F.searchT || 0) + dt;
          if (F.searchT < ActorMotion.lootDuration) return true;
          b.money = (b.money || 0) + (v.money || 0); v.money = 0; v.looted = true;
        }
        F.st = 'leave'; F.t = 30;
        return true;
      }
      case 'leave': {
        // kampına (ya da oyuncudan uzağa) yürür; gözden çıkınca sahne biter
        b.state = 'idle';
        const H = b.home || { x: b.x + (b.x - P.x), y: b.y + (b.y - P.y) };
        const d = dist(b.x, b.y, H.x, H.y);
        if (d > 30 && F.t > 0) { if (this.navStep(b, H.x, H.y, dt, 50, { near: 24 }) === 'fail') { b.ang = turnTo(b.ang, Math.atan2(H.y - b.y, H.x - b.x), dt * 4); b.walk(dt, 45); } return true; }
        this.robEnd(b, v, 'robbed');
        return true;
      }
    }
    return false;
  },
  /* kurbanın adımları: soyguncu yaklaşınca durur, eller havada siner; soyulunca kaçar */
  victimStep(v, dt) {
    const F = v.feud, b = F.r;
    if (!b || b.dead || b.remove || !b.feud || b.feud.v !== v) { this.robEnd(b, v, b && b.dead ? 'saved' : 'fled'); return false; }
    if (F.st === 'walk') {
      if (dist2(v.x, v.y, b.x, b.y) < 95 * 95) {
        F.st = 'held';
        // oyuncu yakındaysa yardım ister
        const P = this.player, near = dist2(v.x, v.y, P.x, P.y) < 300 * 300;
        v.say(near ? Tr('Yardım edin! Soyuluyorum!') : pick([Tr('Ne istiyorsun?'), Tr('Lütfen... ailem var...'), Tr('Silahım yok! Vurma!')]), 2.5);
      }
      else return false;   // yoluna devam eder (haydut yetişene dek)
    }
    v.mv = 0; v.state = 'cower';
    v.ang = turnTo(v.ang, Math.atan2(b.y - v.y, b.x - v.x), dt * 4);
    if (F.st === 'robbed' && b.feud.st === 'leave' && dist2(v.x, v.y, b.x, b.y) > 60 * 60) {
      v.say(pick([Tr('Soyuldum! Şerife haber vermeliyim!'), Tr('Lanet haydutlar...')]), 2.5);
      this.robEnd(b, v, 'fled');
      return false;
    }
    return true;
  },

  /* ---------------- savunma: kanun adamı ve silahlı NPC ---------------- */
  defStart(e, tg, line) {
    if (!e || e.dead || !e.weapon) return;
    const keep = e.feud && e.feud.k === 'rob' && e.feud.role === 'victim' ? e.feud : null;
    e.feud = { k: 'def', role: 'def', tgt: tg, t: 40, was: keep };
    e.state = 'idle'; e.nav = null; e.gAim = true;
    if (line) e.say(line, 2.2);
    // haydut karşılık verir (fight foe ile ona döner)
    if (tg.kind === 'npc' && tg.hostile && !tg.dead) {
      tg.aggro = true; tg.foe = e; tg.foeT = 20; tg.awState = 'alert';
      if (tg.feud && tg.feud.k === 'rob') tg.feud.st = 'fight';
      if (tg.state === 'robbing') tg.state = 'idle';
    }
  },
  defEnd(e) {
    e.feud = null; e.gAim = false;
    if (!e.dead && !e.bound) { e.state = 'idle'; e.t = 2; }
  },
  /* hedefe menzile göre yaklaşır, yan adım atar, dolu silahla ateş eder (js/guards.js'teki gibi; arada masum varsa beklemez:
     NPC atışı masumu vurabilir) */
  defendStep(e, dt) {
    const F = e.feud, tg = F.tgt, P = this.player;
    const gone = !tg || tg.dead || tg.remove || tg.bound || (tg.kind === 'npc' && (!tg.hostile || tg.state === 'surrender')) || (tg.kind === 'animal' && tg.state !== 'hunt' && tg.state !== 'attack' && tg.state !== 'eat');
    if (gone || (F.t -= dt) <= 0 || dist2(e.x, e.y, tg.x, tg.y) > 700 * 700) {
      if (tg && tg.dead && !e.dead) e.say(pick([Tr('İşi bitti.'), Tr('Bir daha kimseyi soyamaz.'), Tr('Tehlike geçti.')]), 2);
      this.defEnd(e);
      return false;
    }
    const W = WEAPONS[e.weapon] || WEAPONS.cattleman;
    if (e.mag === undefined) e.ammoInit();
    const d = dist(e.x, e.y, tg.x, tg.y), a = Math.atan2(tg.y - e.y, tg.x - e.x), clip = W.clip || 6;
    if (e.reloadT > 0) { if ((e.reloadT -= dt) <= 0) { e.mag = clip; e.spare--; } }
    else if (e.mag <= 0) { if (e.spare > 0) e.npcReload(W); else { e.say(Tr('Mermim bitti!'), 2); this.defEnd(e); e.threat = tg; e.state = 'flee'; e.t = 6; return true; } }
    const pref = e.weapon === 'shotgun' ? 55 : W.kind === 'long' ? 150 : 100;
    let mx = 0, my = 0;
    if (d > pref + 30) { mx = Math.cos(a); my = Math.sin(a); } else if (d < pref - 40) { mx = -Math.cos(a); my = -Math.sin(a); }
    if ((e.strafeT = (e.strafeT || 0) - dt) <= 0) { e.strafe = chance(0.5) ? 1 : -1; e.strafeT = rnd(1, 2.5); }
    mx += -Math.sin(a) * 0.6 * e.strafe; my += Math.cos(a) * 0.6 * e.strafe;
    e.walk(dt, e.mounted ? 100 : d > W.range * 0.9 ? 60 : 44, Math.atan2(my, mx));
    if (e.stuck > 0.25) { e.strafe *= -1; e.stuck = 0; }
    if (!e.mounted) { e.mv = 1; e.phase += dt * 9; }
    e.ang = turnTo(e.ang, a, dt * 8); e.lookAt = null;
    if (e.reloadT > 0 || e.mag <= 0 || e.cool > 0 || d > W.range * 0.9 || Math.abs(angDiff(e.ang, a)) > 0.15 || !this.los(e.x, e.y, tg.x, tg.y)) return true;
    e.cool = W.rate * rnd(2.2, 3.6);
    e.mag--;
    const acc = (e.isLaw ? 0.06 : 0.1) + (tg.kind === 'animal' ? 0.03 : 0) + this.hgSpread(e, tg), n = W.pellets ? 4 : 1, ox = e.x + Math.cos(e.ang) * 7, oy = e.y + Math.sin(e.ang) * 7;
    const dmg = e.weapon === 'shotgun' ? 8 : e.weapon === 'repeater' ? 14 : e.weapon === 'rifle' ? 24 : 12;
    for (let i = 0; i < n; i++) this.fireRay(ox, oy, a + acc * (Math.random() - Math.random()), W.range * this.hgRange(e, tg), dmg, e, { def: true, gd: d + rnd(4, 40) });
    this.parts.add('flash', ox + Math.cos(e.ang), oy + Math.sin(e.ang), 0, 0, 0.06, 3.5);
    Juice.muzzle(ox + Math.cos(e.ang), oy + Math.sin(e.ang));
    if (dist2(e.x, e.y, P.x, P.y) < 500 * 500) FX.gunSmoke(ox, oy, e.ang, W.kind === 'long');
    Audio_.shot(Audio_.gunKind(e.weapon), 0.85, e.x, e.y);
    return true;
  },

  /* ---------------- NPC güncellemesine kanca (js/entities.js NPC.update) ---------------- */
  feudNpc(e, dt, pd) {
    const F = e.feud;
    if (!F) return false;
    if (e.dead || e.bound) { e.feud = null; return false; }
    if (F.role === 'def') return this.defendStep(e, dt);
    if (F.role === 'robber') return this.robberStep(e, dt, pd);
    if (F.role === 'victim') return this.victimStep(e, dt);
    return false;
  },
  /* soyguncu öldü: kurban yaşıyorsa ve oyuncu yardım ettiyse teşekkür eder, ödül verir */
  feudDied(e, byPlayer) {
    const F = e.feud;
    if (F && F.k === 'rob' && F.role === 'robber') {
      const v = F.v;
      this.robEnd(e, v, 'saved');
      if (v && !v.dead && (byPlayer || F.player)) this.feudThanks(v, Tr('Hayatımı kurtardın! Al, bu senin.'));
    }
  },
  /* yırtıcıyı oyuncu vurdu: avı olan NPC kurtulduysa teşekkür eder */
  preyKilled(a) {
    const v = a.prey;
    if (!v || v.kind !== 'npc' || v.dead) return;
    if (this.ents.some(o => o !== a && o.kind === 'animal' && !o.dead && o.prey === v && (o.state === 'hunt' || o.state === 'eat'))) return;
    this.feudThanks(v, pick([Tr('Tam zamanında geldin! Beni parçalayacaklardı...'), Tr('Allah razı olsun! Sen olmasan ölmüştüm.')]));
  },
  feudThanks(v, line) {
    if (v.thanked) return;
    v.thanked = true;
    setTimeout(() => {
      if (v.dead) return;
      v.say(line, 3);
      const m = Math.min(v.money || 0, rnd(0.5, 2)) || rnd(0.25, 1);
      this.earn(Math.max(0.25, Math.round(m * 4) / 4), Tr('Teşekkür'));
      this.addHonor(5); this.stat('helped', 1);
    }, 700);
  },

  /* ---------------- olaylar (spawnEvent) ---------------- */
  /* yolda soygun: yolcu yürür, bir ya da iki haydut yanından çıkıp soyar; oyuncu müdahale etmezse soygun tamamlanır */
  feudRobberyEvent(ev, x, y) {
    const v = new NPC(x, y, 'traveler', { money: rnd(1, 6), weapon: chance(0.3) ? 'cattleman' : null });
    const P = this.player;
    v.ang = Math.atan2(P.y - y, P.x - x) + rnd(-1, 1); v.event = ev; v.eventType = 'victim';
    this.addEnt(v);
    const n = chance(0.3) ? 2 : 1;
    let first = null;
    for (let k = 0; k < n; k++) {
      const p = this.findSpawnPos(x + rnd(-60, 60), y + rnd(-60, 60), 60, 110);
      if (!p) continue;
      const b = new NPC(p[0], p[1], 'bandit', { hostile: true, home: { x: p[0] + (p[0] - x), y: p[1] + (p[1] - y), r: 40 }, money: rnd(1, 6) });
      b.aggro = false; b.event = ev; this.addEnt(b);
      if (!first) { first = b; this.robStart(b, v); }
      else { b.feud = { k: 'rob', role: 'robber', v, st: 'approach', t: 25 }; b.state = 'robbing'; b.robCd = this.t + FEUD.ROB_CD; }
    }
    ev.bandit = first; ev.victim = v;
  },
  /* kurtlar (ya da puma) bir yolcuyu, geyiği ya da tavukları avlıyor */
  feudHuntEvent(ev, x, y) {
    const night = this.isNight;
    const pred = night ? 'wolf' : pick(['wolf', 'cougar', 'wolf']);
    let prey;
    if (chance(night ? 0.65 : 0.4)) { prey = new NPC(x, y, 'traveler', { money: rnd(0.5, 4), weapon: chance(0.35) ? 'cattleman' : null }); prey.event = ev; prey.eventType = 'prey'; }
    else prey = new Animal(x, y, pick(['deer', 'deer', 'pronghorn', 'elk']));
    this.addEnt(prey);
    const n = pred === 'wolf' ? rndi(2, 3) : 1;
    for (let k = 0; k < n; k++) {
      const p = this.findSpawnPos(x, y, 90, 150);
      if (!p) continue;
      const a = new Animal(p[0], p[1], pred);
      this.addEnt(a);
      a.prey = prey; a.state = 'hunt'; a.t = 30;
    }
    const hunter = this.ents.find(o => o.prey === prey);
    if (!hunter) return;   // yırtıcıya yer bulunamadı: av kendi hâlinde kalır
    if (pred === 'wolf' || pred === 'cougar') Audio_.growl(pred, x, y);
    this.feudThreat(prey, hunter);
  },
  /* kanun adamları bir haydudu kovalıyor: haydut karşılık vererek kaçar */
  feudChaseEvent(ev, x, y) {
    const b = new NPC(x, y, 'bandit', { hostile: true, weapon: 'cattleman', money: rnd(3, 12), home: { x, y, r: 40 } });
    b.event = ev; this.addEnt(b);
    const n = chance(0.5) ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const p = this.findSpawnPos(x, y, 120, 180);
      if (!p) continue;
      const l = new NPC(p[0], p[1], 'law', { weapon: chance(0.5) ? 'repeater' : 'cattleman' });
      l.event = ev; this.addEnt(l);
      this.defStart(l, b, k === 0 ? pick([Tr('Kaçamazsın, haydut!'), Tr('Teslim ol, alçak!'), Tr('Peşindeyiz!')]) : null);
    }
    b.say(pick([Tr('Beni asla yakalayamayacaksınız!'), Tr('Gelin bakalım, kanun köpekleri!')]), 2.5);
  },
};
