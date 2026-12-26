'use strict';
/* ==========================================================
   FRONTIER'S END — refleksler ve tepkiler
   Kişiler olana bedenleriyle karşılık verir. Kısa refleksler (e.rf) bir kez oynar:
     startle  ses: omuzlar kalkar, eller göğse çekilir, dizler kırılır, baş sese döner
     duck     yakından geçen mermi: eğilir, bir kolu başının üstünde
     hit      vuruş: yönüne ve yerine göre (gövde, kol, bacak, baş) sarsılır, yarasını tutar
     push     çarpma: bir iki adım sendeler, kollarını açar
     leap     atın, arabanın önünden kaçış sıçraması; sonra arkasından yumruk sallar
     brace    patlama: yüzünü koluyla kapatıp savrulur
   Süren tepkiler (e.rs) yumuşak artar ve söner: yangının sıcağına, toz fırtınasına karşı kol (sh), doğrultulan
   silahın yakınında geri çekilme (wa), yarayı tutma ve aksama (cl).
   Ses uzaktakine daha geç gelir, herkesin tepki süresi ayrıdır; üst üste gelen sese alışılır.
   Bakış (head): sese, geçen atlıya, yangına döner; kaçan arada bir omzunun üstünden arkasına bakar.
   Duruşlar js/models3d.js kemikleriyledir ve o anki duruşun üstüne eklenir (js/view3d.js body, arms).
   ========================================================== */
const RFX = {
  //        çıkış, tutma, bitiş (sn), öncelik, kıpırdamadan kaldığı süre
  startle: { a: 0.07, h: 0.34, d: 0.95, p: 2, hold: 0.4 },
  duck: { a: 0.06, h: 0.46, d: 1.0, p: 3, hold: 0.5 },
  hit: { a: 0.05, h: 0.34, d: 1.05, p: 6, hold: 0.42 },
  push: { a: 0.08, h: 0.18, d: 0.7, p: 4, hold: 0.34 },
  leap: { a: 0.09, h: 0.3, d: 0.8, p: 4, hold: 0 },
  brace: { a: 0.07, h: 0.8, d: 1.55, p: 5, hold: 0.95 },
  R: 440,          // oyuncunun bu çevresindeki kişiler tepki verir (px)
  WHIZ: 24,        // merminin bu kadar yakınından geçtiği kişi eğilir
  HEAT: 74,        // yanan duvara bu kadar yakınken yüzünü kapatır
  HOT: 30,         // bu kadar yakınken geri çekilir
  CLUTCH: 9,       // yarayı tutma ve aksama süresi (sn)
};

const Reflex = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
  const on3 = () => typeof D3 !== 'undefined' && !!D3.on3D && D3.on3D();
  /* tepki verebilir mi: ayakta ya da oturan, bilinci yerinde, filmde oynamayan */
  const able = (e) => !!e && !e.dead && !e.remove && !e.hide && !e.bound && !e.fall && !e.rise && !e.hop && !e.act3 && !e.asleep && !e.collapse && !e.die && e.state !== 'sleep' && e.state !== 'hurt' && !G.floorHid(e);
  const still = (e) => !!(e.tale || e.quest || e.cine || e.held || e.mounted || e.state === 'sit' || e.state === 'static' || e.state === 'surrender');   // bedeni tepki verir, yeri değişmez
  const calm = (e) => e.isLaw || e.guard || e.role === 'hunter' || e.role === 'bandit' || e.role === 'target';

  /* ---------------- başlatma ---------------- */
  /* ang: kuvvetin gittiği yön (dünyada). o: { pow, zone, side, src: [x, y] bakılacak yer, go: itilme hızı px/sn, hold } */
  function play(e, k, ang, o = {}) {
    const D = RFX[k], now = e.rf;
    if (!D || !able(e)) return null;
    if (now) {
      const c = RFX[now.k];
      if (c.p > D.p && now.t < c.h + 0.1) return null;
      if (now.k === k && now.t < (k === 'hit' ? 0.12 : c.h)) return null;
    }
    const pow = clamp(o.pow === undefined ? 1 : o.pow, 0.15, 1.5), H = o.hold !== undefined ? o.hold : D.hold * Math.min(1, 0.45 + pow * 0.55);
    const f = now ? env(now) : 0;
    e.rf = { k, t: 0, ang: ang || 0, pow, sd: o.side || (Math.random() < 0.5 ? -1 : 1), zone: o.zone || null, src: o.src || null, hold: H, go: still(e) ? 0 : o.go || 0,
      was: f > 0.06 ? { rf: now, k: f, t: 0 } : null };
    if (now) now.was = null;
    if (o.src) { e.rfLook = { x: o.src[0], y: o.src[1], until: G.t + (o.look || rnd(1.4, 2.8)) }; }
    return e.rf;
  }
  /* gecikmeli: ses yolu ve kişinin tepki süresi */
  function later(e, w, k, ang, o) {
    const q = e.rfQ; if (q && RFX[q.k].p >= RFX[k].p && q.w < w) return;
    e.rfQ = { w, k, ang, o };
  }
  const quick = (e) => 0.05 + hash2(e.id | 0, 41, 7) * 0.17 + (e.walkStyle === 'drunk' ? 0.35 : 0) + (e.age > 60 ? 0.1 : 0);
  function env(R) {
    const D = RFX[R.k], t = R.t;
    return t < D.a ? E(t / D.a) : t < D.h ? 1 : 1 - E((t - D.h) / (D.d - D.h));
  }

  /* ---------------- olaylar ---------------- */
  /* silah, patlama, kapı kırılması: çevredekiler irkilir (js/systems.js noise) */
  function sound(x, y, r, type) {
    const R = type === 'gun' ? Math.min(r, 520) : type === 'loud' || type === 'glass' ? Math.min(r, 240) : 0; if (!R) return;
    const P = G.player; if (dist2(x, y, P.x, P.y) > (RFX.R + R) * (RFX.R + R)) return;
    if (type === 'gun') shyAt(x, y, Math.min(260, R));
    for (const e of G.ents) {
      if (e.kind !== 'npc' || Math.abs(e.x - x) > R || Math.abs(e.y - y) > R || !able(e)) continue;
      const d = dist(e.x, e.y, x, y); if (d > R || d < 9) continue;   // ateş edenin kendisi irkilmez
      if (e.aggro || (e.hostile && e.isLaw) || e.gAim || e.state === 'fightFist') continue;   // çatışmanın içinde olan
      const hab = e.rfHab && G.t - e.rfHab.t < 7 ? e.rfHab : (e.rfHab = { n: 0, t: G.t });
      const fl = e.state === 'flee';   // zaten kaçan durmaz, koşarken irkilir
      const pow = (0.5 + 0.7 * (1 - d / R)) * (calm(e) ? 0.45 : 1) / (1 + hab.n * 0.55); hab.n++; hab.t = G.t;
      later(e, quick(e) + d / 2600, 'startle', Math.atan2(e.y - y, e.x - x), { pow, src: [x, y], wait: !fl, hold: calm(e) ? 0.12 : fl ? 0 : undefined });
    }
  }
  /* gök gürültüsü */
  function sky() {
    const P = G.player; for (const e of G.ents) if (e.kind === 'npc' && !e.aggro && Math.abs(e.x - P.x) < RFX.R && Math.abs(e.y - P.y) < RFX.R && able(e) && !(e.rfSky > G.t)) {
      e.rfSky = G.t + 20; if (!calm(e) && chance(0.7)) later(e, quick(e) + rnd(0.5, 1.3), 'startle', rnd(0, TAU), { pow: rnd(0.35, 0.7) });
    }
  }
  /* camın patlaması, çatının inmesi (js/burning.js) */
  function crack(x, y, r, pow) {
    for (const e of G.ents) if (e.kind === 'npc' && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r && able(e)) {
      const d = dist(e.x, e.y, x, y); if (d < r) later(e, quick(e), pow > 1 ? 'brace' : 'startle', Math.atan2(e.y - y, e.x - x), { pow: pow * (1 - 0.6 * d / r), src: [x, y], go: pow > 1 ? 34 : 14, hold: 0.45 });
    }
  }
  /* merminin yanından geçtiği kişi eğilir (js/systems.js fireRay) */
  function whiz(ox, oy, dx, dy, len, owner, hit) {
    for (const e of G.ents) {
      if (e.kind !== 'npc' || e === owner || e === hit) continue;
      const rx = e.x - ox, ry = e.y - oy; if (Math.abs(rx) > len + 12 || Math.abs(ry) > len + 12) continue;
      const u = rx * dx + ry * dy, s = rx * dy - ry * dx; if (u < 14 || u > len + 10 || Math.abs(s) > RFX.WHIZ || e.rfDk > G.t || !able(e)) continue;
      const war = !!(e.aggro || e.hostile || e.gAim); e.rfDk = G.t + (war ? 2.4 : 1.2);
      const side = s > 0 ? 1 : -1;   // mermiden uzağa
      later(e, 0.03 + hash2(e.id | 0, 9, 3) * 0.05, 'duck', Math.atan2(-dx * side, dy * side), { pow: war ? 0.55 : 1, hold: war ? 0 : undefined, src: [ox, oy] });
    }
  }
  /* isabet: açı ve güç (js/juice.js flinch). Yer, vuruşun gövdeye göre geldiği yandan seçilir */
  function hit(e, ang, pow, how) {
    const rel = angDiff(e.ang, ang), side = Math.sin(rel) > 0 ? -1 : 1, q = Math.random();   // kuvvet sağa gidiyorsa sol yandan geldi
    const zone = how === 'fist' ? (q < 0.72 ? 'head' : 'torso') : q < 0.5 ? 'torso' : q < 0.76 ? 'arm' : 'leg', P = G.player;
    const war = e !== P && (e.aggro || e.hostile || e.state === 'fightFist'), stun = e === P || e.rfSt > G.t ? 0 : war ? 0.24 * Math.min(1.2, pow) : undefined;
    if (e !== P && stun !== 0) e.rfSt = G.t + 1.1;   // art arda isabet donup bıraktırmaz
    if (!play(e, 'hit', ang, { pow, zone, side, go: e === P ? 0 : 30 * pow, hold: stun })) return;
    if (e !== P && how !== 'fist') { const S = e.rs || (e.rs = {}); S.cl = { zone, side, until: G.t + RFX.CLUTCH * (0.6 + 0.5 * pow) }; }
  }
  /* gövde gövdeye çarpma: a giden, b çarpılan, v hız (js/bodies.js) */
  function bump(a, b, v, big) {
    if (!able(b) || b.rfBp > G.t || v < 18) return;
    const pow = clamp(big ? 0.7 + v / 160 : v / 95, 0.2, 1.4), an = Math.atan2(b.y - a.y, b.x - a.x);
    b.rfBp = G.t + (pow > 0.7 ? 1.4 : 5); if (b === G.player) { if (big || pow > 0.6) play(b, 'push', an, { pow: pow * 0.5, hold: 0 }); return; }
    if (b.aggro || b.state === 'fightFist') return;
    const w = play(b, 'push', an, { pow, go: pow > 0.45 ? 62 * pow : 16, hold: pow > 0.45 ? undefined : 0.1, src: [a.x, a.y] });
    if (w && a !== G.player && a.kind === 'npc' && !(a.rfBp > G.t)) { a.rfBp = G.t + 5; play(a, 'push', an + Math.PI, { pow: pow * 0.6, hold: 0 }); }
    else if (w && a === G.player && pow > 0.6 && !G.player.riding) play(a, 'push', an + Math.PI, { pow: 0.45, hold: 0 });
  }
  /* patlama: yakındaki savrulur, ayaktakiler yüzünü kapatıp sendeler (js/systems.js explode) */
  function blast(x, y, R) {
    shyAt(x, y, 340);
    for (const e of G.ents) {
      if (e.kind !== 'npc' || !able(e) || Math.abs(e.x - x) > 170 || Math.abs(e.y - y) > 170) continue;
      const d = dist(e.x, e.y, x, y), a = Math.atan2(e.y - y, e.x - x); if (d > 170) continue;
      if (d < R && !still(e) && !e.guard) {   // hayatta kalan yere savrulur, sonra kalkar
        const L = G.fallSpot(e.x, e.y, a, 16 + 18 * (1 - d / R)); Juice.fall(e, { x1: L[0], y1: L[1], dur: 0.5, peak: 7 + 6 * (1 - d / R), then: (n) => { if (!n.dead && !n.bound) Juice.rise(n, 1); } }); continue;
      }
      play(e, 'brace', a, { pow: 0.55 + 0.8 * (1 - d / 170), src: [x, y], go: 90 * (1 - d / 170), hold: e.aggro ? 0.5 : undefined });
    }
    const P = G.player, d = dist(P.x, P.y, x, y); if (d < 190 && !P.riding) play(P, 'brace', Math.atan2(P.y - y, P.x - x), { pow: 0.4 + 0.6 * (1 - d / 190), hold: 0 });
  }
  /* atlının, arabanın önünden sıçrama (js/npcmind.js perceive, js/townlife.js) */
  function leap(e, ang, src) { play(e, 'leap', ang, { src: src ? [src.x, src.y] : null, look: 2.2 }); }

  /* silah sesini duyan kanun adamı kaçmaz: elini kılıfına atar, sese döner ve bakmaya gider */
  function alert(e, x, y) {
    if (e.quest || e.tale || e.job || e.cer || e.mounted || e.state === 'static' || e.state === 'sit') { e.rfLook = { x, y, until: G.t + 4 }; return; }
    const d = dist(e.x, e.y, x, y), k = Math.max(0, d - 34), a = Math.atan2(y - e.y, x - e.x), go = Math.min(k, 190);
    e.talk = null; e.rfLook = { x, y, until: G.t + 7 }; G.setAnim(e, 'holster', 1.4);
    const s = go > 20 && !G.insideB ? G.reachSpot(e.x + Math.cos(a) * go, e.y + Math.sin(a) * go, 26, e) : null; if (s) { e.target = s; e.state = 'walk'; e.t = 14; e.nav = null; e.pauseT = Math.max(e.pauseT || 0, 0); } else { e.state = 'idle'; e.t = 4; }
  }

  /* ---------------- her kare ---------------- */
  /* refleks sürerken olduğu yerde kalır, itildiyse sendeler (js/entities.js NPC.update). true: bu karede başka iş yapmaz */
  function held(e, dt) {
    const R = e.rf, q = e.rfQ; if (q && q.o.wait && !still(e)) { e.mv = 0; return true; }   // ses henüz ulaşmadı: önce irkilir, sonra koşar
    if (!R || R.t >= R.hold || still(e)) return false;
    e.mv = 0; e.spd = 0;
    if (R.go) {
      const v = R.go * Math.pow(1 - Math.min(1, R.t / Math.max(0.1, R.hold)), 1.4), x = e.x, y = e.y;
      if (v > 5) { e.move(Math.cos(R.ang) * v * dt, Math.sin(R.ang) * v * dt); e.mv = Math.min(0.9, Math.hypot(e.x - x, e.y - y) / Math.max(dt, 1e-3) / 46); }
    }
    return true;
  }
  function step(e, dt) {
    const q = e.rfQ; if (q && (q.w -= dt) <= 0) { e.rfQ = null; play(e, q.k, q.ang, q.o); }
    const R = e.rf;
    if (R) {
      R.t += dt; if (R.was && (R.was.t += dt) > 0.14) R.was = null;
      if (R.t >= RFX[R.k].d) {
        e.rf = null;
        // önünden kaçtığının arkasından bakar, söylenir
        if (R.k === 'leap' && R.src && e !== G.player && !e.anim && able(e) && !still(e) && e.state !== 'flee') { e.ang = Math.atan2(R.src[1] - e.y, R.src[0] - e.x); e.pauseT = Math.max(e.pauseT || 0, 1.8); G.setAnim(e, chance(0.6) ? 'fist' : 'chest', 1.7); }
      }
    }
    const S = e.rs; if (!S) return;
    const k = 1 - Math.exp(-dt * 5); let live = 0;
    for (const n of ['sh', 'wa']) { const T = S[n + 'T'] || 0; S[n] = (S[n] || 0) + (T - (S[n] || 0)) * k; if (S[n] < 0.004 && !T) S[n] = 0; else live++; }
    if (S.cl && (S.cl.until < G.t || e.dead)) S.cl = null;
    if (!live && !S.cl) e.rs = null;
  }
  /* çevre: sıcak, toz, doğrultulan silah, geçen atlı (saniyede ~4 kez) */
  function sense(e) {
    const P = G.player, fire = G._fireS, S0 = e.rs; let sh = 0, wa = 0, src = null, look = null;
    const V = G.envCache || {};
    if (fire && fire.v && fire.v.live > 0.2) {
      const b = fire.b, x0 = b.x * TS, y0 = b.y * TS, nx = clamp(e.x, x0, x0 + b.w * TS), ny = clamp(e.y, y0, y0 + b.h * TS), d = dist(e.x, e.y, nx, ny), h = Math.min(1, fire.v.heat * 1.15 + 0.15) * fire.v.live;
      if (d < RFX.HEAT) {
        const duty = e.plan && e.plan.act === 'fire'; sh = (1 - Math.max(0, d - 16) / (RFX.HEAT - 16)) * h * (e.carry2 || (duty && e.anim) ? 0.35 : 1); src = [nx, ny];
        if (d < RFX.HOT && h > 0.35 && !duty && !still(e) && !e.rf && e.state !== 'flee' && !e.aggro) play(e, 'push', Math.atan2(e.y - ny, e.x - nx), { pow: 0.35, go: 44, hold: 0.5, src });
        if (d < 60 && h > 0.3 && !e.anim && !still(e) && chance(0.05)) G.setAnim(e, 'cough');
      } else if (d < 260 && fire.b.fire) look = [nx, ny];
    }
    if (!sh && (V.dust || 0) > 0.4 && !G.world.indoorPx(e.x, e.y) && typeof FX !== 'undefined') { sh = Math.min(0.8, V.dust * 0.9); src = [e.x - FX.wind.x * 60, e.y - FX.wind.y * 60]; }
    const dx = P.x - e.x, dy = P.y - e.y, d2 = dx * dx + dy * dy, civil = !calm(e) && !e.hostile;
    if (civil && P.isArmed && (P.aiming || P.rsAim) && d2 < 105 * 105 && !(e.handsT > 0) && e.state !== 'cower') { wa = 0.4 + 0.6 * (1 - Math.sqrt(d2) / 105); look = [P.x, P.y]; }
    const R = P.riding; if (!look && R && R.spd > 95 && d2 < 170 * 170) look = [P.x, P.y];   // dörtnala geçene bakar
    if (!look && !e.talk && !e.rfLook && e.mv < 0.1 && G.wagonsNow) for (const w of G.wagonsNow) if (w.spd > 25 && Math.abs(w.x - e.x) < 70 && Math.abs(w.y - e.y) < 70) { look = [w.x, w.y]; break; }
    if (look && !(e.rfLook && e.rfLook.until > G.t + 0.3)) e.rfLook = { x: look[0], y: look[1], until: G.t + 0.7 };
    if (sh || wa || S0) { const S = S0 || (e.rs = {}); S.shT = sh; S.waT = wa; if (src) S.src = src; }
  }
  function tick(dt) {
    const P = G.player; if (!P) return;
    step(P, dt); clk += dt; const f = (tk += 1);
    for (const e of G.ents) {
      if (e.kind !== 'npc') continue;
      if (e.dead) { if (e.rf || e.rs) e.rf = e.rs = e.rfQ = null; continue; }
      if (e.rf || e.rfQ || e.rs) step(e, dt);
      if ((f + e.id) % 15 === 0 && Math.abs(e.x - P.x) < RFX.R && Math.abs(e.y - P.y) < RFX.R && able(e)) sense(e);
    }
  }
  let tk = 0, clk = 0;

  /* silah doğrultulan ellerini kaldırır, namlu üstündeyken indirmez; sonra çömelir (js/entities.js) */
  function hands(e, dt) {
    if (!(e.handsT > 0)) return;
    const P = G.player, a = Math.atan2(P.y - e.y, P.x - e.x), on = P.isArmed && (P.aiming || P.rsAim) && dist2(P.x, P.y, e.x, e.y) < 120 * 120 && Math.abs(angDiff(P.aimAng, a + Math.PI)) < 0.34;
    e.ang = turnTo(e.ang, a, dt * 6); e.handsT = on ? 1.2 : e.handsT - dt; if (on) e.cowerT = Math.max(e.cowerT || 0, 1.8);
    if (!e.anim || e.anim.k !== 'handsup') e.anim = { k: 'handsup', t: 0, dur: 9 }; e.anim.dur = e.anim.t + (e.handsT > 0 ? 0.6 : 0.2);
  }
  const standing = (e) => e.handsT > 0 || !!(e.rf && e.rf.t < Math.min(0.42, e.rf.hold));   // sinmeden önce: elleri havada ya da hâlâ irkiliyor

  /* ---------------- bakış ve yürüyüş ---------------- */
  function head(e) {
    if (e.dead) return 0;
    let a = null; const L = e.rfLook, R = e.rf;
    if (R && R.src && R.k !== 'duck' && R.t > 0.06) a = Math.atan2(R.src[1] - e.y, R.src[0] - e.x);
    else if (e.state === 'flee' && !e.mounted) { const th = e.threat || G.player, u = (G.t * 0.5 + (e.id % 7) * 0.31) % 1; if (u < 0.3) a = Math.atan2(th.y - e.y, th.x - e.x); }
    else if (L) { if (L.until > G.t) a = Math.atan2(L.y - e.y, L.x - e.x); else e.rfLook = null; }
    if (a === null && e.lookAt != null) return clamp(angDiff(e.ang, e.lookAt), -1.2, 1.2);
    return a === null ? 0 : clamp(angDiff(e.ang, a), -1.45, 1.45);
  }
  function gait(e, g) {
    const C = e.rs && e.rs.cl; if (C && C.zone === 'leg') return 'limp';
    if (e.hp < e.maxHp * 0.3) return 'limp';
    return e.state === 'flee' && !e.isLaw && !e.hostile && !g ? 'panic' : g;
  }

  /* ---------------- duruş: gövde, kalça, baş (ayaklar yere basmadan önce) ---------------- */
  // yerel eksen: x ileri, z sağ. Gövdede z+ geriye, x+ sağa yatar; y+ sola döner
  const add = (p, i, x, y, z) => { const o = p[i] || [0, 0, 0]; p[i] = [o[0] + x, o[1] + y, o[2] + z]; };
  const off = (p, i, x, y, z) => { const o = p.t[i] || [0, 0, 0]; p.t[i] = [o[0] + x, o[1] + y, o[2] + z]; };
  const lp = (p, i, q, k) => { const o = p[i] || [0, 0, 0]; p[i] = [o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, o[2] + (q[2] - o[2]) * k]; };
  const shake = (e, k) => (Math.sin(clk * 34 + e.id) * 0.016 + Math.sin(clk * 51 + e.id * 2) * 0.012) * k;
  /* sarsılma: vuruş anındaki sert savrulma, sonra içe kapanma */
  const jerk = (R) => { const t = R.t; return t < 0.05 ? E(t / 0.05) : 1 - E((t - 0.05) / 0.24); };
  const curl = (R) => E((R.t - 0.1) / 0.2) * (1 - E((R.t - 0.42) / (RFX.hit.d - 0.42)));
  function bodyOne(p, R, w, ang, st) {
    const q = R.pow, rel = angDiff(ang, R.ang), fx = Math.cos(rel), fz = Math.sin(rel), f = env(R) * w, low = st.low;
    if (!p.t) p.t = {};
    switch (R.k) {
      case 'startle': { const k = f * q, s = 0.75 * k; add(p, 2, fz * 0.13 * k, 0, -fx * 0.2 * k - 0.05 * k); add(p, 3, 0, 0, -0.13 * k);
        off(p, 4, 0, s, 0); off(p, 6, 0, s, 0); off(p, 3, 0, -0.3 * k, 0); if (!low) off(p, 1, fx * 0.5 * k, -1.05 * k, fz * 0.4 * k); break; }
      case 'duck': { const k = f * Math.min(1.1, q); add(p, 2, fz * 0.2 * k, 0, -0.66 * k); add(p, 3, 0, 0, -0.1 * k); if (!low) off(p, 1, -0.7 * k, -3.1 * k, fz * 0.5 * k); break; }
      case 'push': { const k = f * q, wob = Math.sin(R.t * 15) * 0.09 * k * (1 - f * 0.4); add(p, 2, fz * 0.36 * k + wob, -fz * 0.25 * k, -fx * 0.34 * k); add(p, 3, -fz * 0.22 * k, 0, fx * 0.2 * k); if (!low) off(p, 1, fx * 0.7 * k, -0.75 * k, fz * 0.6 * k); break; }
      case 'leap': { const k = f, up = Math.sin(Math.PI * Math.min(1, R.t / 0.34)); add(p, 2, 0, 0, -0.36 * k); add(p, 3, 0, 0, 0.22 * k); if (!low) off(p, 1, 0.5 * k, 0.9 * up - 1.4 * k * E((R.t - 0.26) / 0.12), 0); break; }
      case 'brace': { const k = f * q, s = fz > 0 ? 1 : -1, sway = Math.sin(R.t * 9) * 0.05 * k; add(p, 2, fz * 0.34 * k + sway, s * 0.42 * k * Math.max(0.25, -fx), -fx * 0.3 * k - 0.2 * k); add(p, 3, 0, s * 0.35 * k, -0.24 * k); if (!low) off(p, 1, fx * 0.8 * k, -1.7 * k, fz * 0.6 * k); break; }
      case 'hit': {
        const j = jerk(R) * q * w, c = curl(R) * Math.min(1, 0.5 + q * 0.6) * w, s = R.sd, z = R.zone;
        add(p, 2, fz * 0.42 * j, 0, -fx * 0.42 * j); add(p, 3, -fz * 0.3 * j, 0, fx * 0.34 * j);
        if (z === 'arm') { add(p, 2, s * 0.1 * c, -s * 0.5 * j - s * 0.16 * c, -0.16 * c); add(p, 3, 0, -s * 0.28 * c, -0.14 * c); if (!low) off(p, 1, 0, -0.6 * c, 0); }
        else if (z === 'leg') { add(p, 2, s * 0.24 * c, 0, -0.36 * c); add(p, 3, 0, 0, 0.06 * c); if (!low) off(p, 1, 0, -2.1 * Math.max(c, j * 0.8), -s * 0.7 * c); }
        else if (z === 'head') { add(p, 3, fz * 0.3 * j, -s * 0.75 * j, -fx * 0.25 * j); add(p, 2, 0, -s * 0.3 * j, -0.1 * c); add(p, 3, 0, 0, -0.2 * c); if (!low) off(p, 1, 0, -0.7 * c, 0); }
        else { add(p, 2, 0, 0, -0.52 * c); add(p, 3, 0, 0, -0.12 * c); if (!low) off(p, 1, -0.5 * c, -1.25 * c, 0); }
      }
    }
  }
  /* p: duruş, e: kişi, ang: gövdenin yönü, st: { low: oturuyor ya da binekte } */
  function body(p, e, ang, st) {
    const R = e.rf, S = e.rs;
    if (R) { const W = R.was; if (W) bodyOne(p, W.rf, W.k * (1 - W.t / 0.14) / Math.max(0.05, env(W.rf)), ang, st); bodyOne(p, R, 1, ang, st); }
    if (S) {
      if (!p.t) p.t = {};
      if (S.sh > 0.01 && S.src) { const a = angDiff(ang, Math.atan2(S.src[1] - e.y, S.src[0] - e.x)), sx = Math.cos(a), sz = Math.sin(a), k = S.sh; add(p, 2, -sz * 0.15 * k, 0, sx * 0.15 * k); add(p, 3, 0, sz * 0.34 * k * Math.max(0, sx + 0.4), -0.16 * k); if (!st.low) off(p, 1, -sx * 0.4 * k, -0.5 * k, 0); }
      if (S.wa > 0.01) { const k = S.wa; add(p, 2, 0, 0, 0.1 * k + shake(e, k)); if (!st.low) off(p, 1, -0.5 * k, -0.6 * k, 0); }
      if (S.cl && !(R && R.k === 'hit')) { const s = S.cl.side; add(p, 2, S.cl.zone === 'leg' ? s * 0.08 : 0, 0, S.cl.zone === 'torso' ? -0.24 : -0.1); add(p, 3, 0, 0, 0.08); }
    }
    if (e.handsT > 0) add(p, 2, 0, 0, 0.07 + shake(e, 1));
  }
  /* sinmiş kişi titrer; arada başını kaldırıp bakar, yeniden kapanır */
  function cower(p, e, k) {
    const u = (clk * 0.21 + (e.id % 9) * 0.37) % 1, up = E((u - 0.62) / 0.06) * (1 - E((u - 0.86) / 0.04)) * k, s = shake(e, 1.5) * k;
    add(p, 2, s, 0, 0.2 * up + s * 0.6); add(p, 3, s * 1.2, 0.35 * up * Math.sin(u * 40), 0.34 * up); add(p, 4, 0, 0, -0.5 * up); add(p, 6, 0, 0, -0.9 * up); add(p, 5, s * 2, 0, 0); add(p, 7, -s * 2, 0, 0);
  }

  /* ---------------- duruş: kollar ---------------- */
  // önbellekli hedefler (D3.reach gövde ekseninde): yüz, baş üstü, karın, uyluk, çene
  const G1 = {};
  const grab = (p, side, T, key, k) => { D3.reach(G1, side, T, 'rf-' + key); const i = side < 0 ? 4 : 6; lp(p, i, G1[i], k); lp(p, i + 1, G1[i + 1], k); };
  function armsOne(p, R, w, ang, H) {
    const q = Math.min(1, 0.4 + R.pow * 0.7), rel = angDiff(ang, R.ang), fz = Math.sin(rel), f = env(R) * w * q, near = fz > 0 ? -1 : 1;   // near: kuvvetin geldiği yandaki kol
    for (const s of [-1, 1]) {
      const i = s < 0 ? 4 : 6, free = s < 0 ? H.l : H.r; if (!free) continue;
      switch (R.k) {
        case 'startle': lp(p, i, [-s * 0.34, 0, 0.62 + (s === near ? 0.35 : 0)], f * 0.9 * free); lp(p, i + 1, [0, 0, 1.72], f * 0.9 * free); break;
        case 'duck': if (s === near) { lp(p, i, [-s * 0.5, 0, 2.45], f * free); lp(p, i + 1, [0, 0, 1.9], f * free); } else { lp(p, i, [-s * 0.45, 0, 1.15], f * free); lp(p, i + 1, [0, 0, 1.3], f * free); } break;
        case 'push': { const m = Math.sin(R.t * 17 + s * 1.3) * 0.5; lp(p, i, [-s * 0.95, 0, 0.45 + m], f * free); lp(p, i + 1, [0, 0, 0.6 - m * 0.4], f * free); break; }
        case 'leap': lp(p, i, [-s * 0.5, 0, 1.35 - 0.8 * E(R.t / 0.5)], f * free); lp(p, i + 1, [0, 0, 0.75], f * free); break;
        case 'brace': if (s === near) grab(p, s, [4.2, 21.4, s * 0.7], 'face', f * free); else { lp(p, i, [-s * 0.8, 0, 0.7 + 0.3 * Math.sin(R.t * 11)], f * free); lp(p, i + 1, [0, 0, 0.9], f * free); } break;
        case 'hit': {
          const j = jerk(R) * R.pow * w, c = curl(R) * w * free, z = R.zone, own = s === R.sd; lp(p, i, [-s * 0.75, 0, (p[i] || [0, 0, 0])[2] + 0.35], Math.min(0.8, j) * free);
          if (z === 'torso') { if (own) grab(p, s, [3.5, 11.4, s * 0.8], 'belly', c); else { lp(p, i, [-s * 0.2, 0, 0.5], c * 0.7); lp(p, i + 1, [0, 0, 1.3], c * 0.7); } }
          else if (z === 'arm') { if (own) { lp(p, i, [-s * 0.04, 0, 0.1], c); lp(p, i + 1, [0, 0, 0.75], c); } else grab(p, s, [2.6, 13.4, -s * 3.4], 'arm', c); }
          else if (z === 'leg') { if (own) grab(p, s, [3.0, 9.8, s * 2.4], 'thigh', c); else { lp(p, i, [-s * 0.7, 0, 0.4], c * 0.8); lp(p, i + 1, [0, 0, 0.6], c * 0.8); } }
          else if (own) grab(p, s, [2.6, 19.6, s * 1.5], 'jaw', c);
        }
      }
    }
  }
  /* H: { l, r } boş eller (0–1) */
  function arms(p, e, ang, H) {
    const R = e.rf, S = e.rs;
    if (S) {
      if (S.cl && !(R && R.k === 'hit')) { const C = S.cl, s = C.zone === 'arm' ? -C.side : C.side, fr = s < 0 ? H.l : H.r, k = 0.85 * fr * Math.min(1, (C.until - G.t) / 0.8); if (k > 0) { if (C.zone === 'arm') grab(p, s, [2.6, 13.4, -s * 3.4], 'arm', k); else if (C.zone === 'leg') grab(p, s, [3.0, 9.8, s * 2.4], 'thigh', k * 0.6); else if (C.zone === 'torso') grab(p, s, [3.5, 11.4, s * 0.8], 'belly', k); } }
      if (S.sh > 0.01 && S.src) { const a = angDiff(ang, Math.atan2(S.src[1] - e.y, S.src[0] - e.x)); if (Math.abs(a) < 2.2) { const s = Math.sin(a) > 0 ? 1 : -1, fr = s < 0 ? H.l : H.r, o = fr ? s : -s, fo = o < 0 ? H.l : H.r; if (fo) grab(p, o, [4.3, 21.7, o * 0.5], 'heat', Math.min(1, S.sh * 1.25) * fo); } }
      if (S.wa > 0.01) for (const s of [-1, 1]) { const fr = s < 0 ? H.l : H.r, i = s < 0 ? 4 : 6; if (!fr) continue; lp(p, i, [-s * 0.3, 0, 0.72 + shake(e, 2)], S.wa * fr); lp(p, i + 1, [0, 0, 1.5], S.wa * fr); }
    }
    if (R) { const W = R.was; if (W) armsOne(p, W.rf, W.k * (1 - W.t / 0.14) / Math.max(0.05, env(W.rf)), ang, H); armsOne(p, R, 1, ang, H); }
  }
  /* atın ürkmesi: silah ve patlama sesinde gövdesini geri ve yana kaçırır, başını kaldırır. e: at, atlı NPC ya da araba */
  const HSH = { k: 0, sd: 1 }, SHY = new WeakMap();
  function shyAt(x, y, r, me) {
    const P = G.player; if (dist2(x, y, P.x, P.y) > (RFX.R + r) * (RFX.R + r)) return;
    for (const e of G.ents) {
      if (!(e.kind === 'horse' || e.kind === 'wagon' || (e.kind === 'npc' && e.mounted)) || e.dead || e.motor || Math.abs(e.x - x) > r || Math.abs(e.y - y) > r) continue;
      const d = dist(e.x, e.y, x, y), mine = e === P.riding || e === G.horse, own = d < 14; if (d > r || (SHY.has(e) && G.t - SHY.get(e).t < 1.1)) continue;
      const pow = (0.45 + 0.55 * (1 - d / r)) * (own ? 0.4 : 1) * (mine ? 1 / Math.max(1, (e.bondLv || 1) * 0.6) : 1) * (e.isLaw || e.hostile ? 0.6 : 1); if (pow < 0.12) continue;
      const a = Math.atan2(y - e.y, x - e.x) - (e.hAng === undefined ? e.ang : e.hAng); SHY.set(e, { t: G.t + (own ? 0 : 0.05 + d / 2600), p: Math.min(1, pow), sd: Math.sin(a) > 0 ? -1 : 1 });
    }
  }
  function shy(e) {
    const S = SHY.get(e); if (!S) return null; const u = G.t - S.t; if (u > 1.15 || u < -1) { SHY.delete(e); return null; } if (u < 0) return null;
    HSH.k = S.p * E(u / 0.09) * (1 - E((u - 0.38) / 0.77)); HSH.sd = S.sd; return HSH;
  }
  /* atlının sağ elini dizginden ayıran pay (0–1) */
  const loose = (e) => { const R = e.rf, S = e.rs; return R && (R.k === 'hit' || R.k === 'duck' || R.k === 'brace') ? env(R) : S ? Math.min(1, Math.max(S.sh || 0, S.cl ? 0.9 : 0)) : 0; };
  const busy = (e) => !!(e.rf || e.rs || e.handsT > 0 || e.state === 'cower');
  return { play, later, sound, sky, crack, whiz, hit, bump, blast, leap, alert, held, tick, hands, standing, head, gait, body, arms, cower, busy, able, env, on3, shy, shyAt, loose };
})();
