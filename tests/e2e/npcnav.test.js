'use strict';
/* NPC gezinmesi (js/npcmind.js NpcNav, js/entities.js Ent.unpin, js/city.js cityRideStep): katıya gömülen gövde çıkar,
   dükkâncı eşikteyken kapı kilitlenmez, park etmiş arabanın etrafından dolanılır, yol bulamayan atlı kanun adamı atından
   iner, ulaşılamayan hedefte duvara dayanılmaz, karşılıklı gelen atlılar kilitlenmez, sesli düşünme seyrektir ve kasaba
   yaşamında takılma (yürümeye çalışırken yerinde sayma) yok denecek kadar azdır */
module.exports = {
  name: 'NPC gezinmesi: takılmama ve plan B',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      G.godMode = true; G.eventT = 1e9; G.hunterTick = () => {};
      window.HOUR = (h) => { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; };
      UI.closeAll();
      // ekran kararması (UI.fade) zamanlayıcıyla biter; kareleri tek seferde ilerleten bu testte dünya onu beklerken durmasın
      UI.fade = function (fn) { try { fn(); } catch (e) { console.error(e); } this.state = null; };
      window.SIM = (sec, f) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { if (UI.isModal()) UI.closeAll(); G.fno++; G.update(1 / 30); if (f && f(i)) return i; } return -1; };
      // kasabanın içinde, sokakta açık bir yer (TH.openSpot kasaba dışını arar)
      window.TSPOT = (x, y, r = 8) => {
        const W = G.world;
        for (let d = 0; d < 400; d += 8) for (let k = 0; k < 16; k++) {
          const a = k / 16 * TAU, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          if (W.townAt(px, py, 0) && !W.blocked(px, py, r) && !W.indoorPx(px, py) && !W.isWaterPx(px, py)) return [px, py];
        }
        return null;
      };
      // takılma ölçer: walk çağrılırken (hız > 6) 3 sn'de 10 px'ten az yer değiştiren = takılma
      window.STUCK = (who) => {
        const S = { eps: 0, max: 0 }, L = new Map(), ow = NPC.prototype.walk;
        NPC.prototype.walk = function (dt, sp, dir) {
          const r = ow.call(this, dt, sp, dir);
          if (sp > 6 && !this.dead && (!who || who.includes(this))) {
            S.n = (S.n || 0) + 1;
            let l = L.get(this);
            if (!l || G.t - l.last > 0.3) { l = { t0: G.t, x0: this.x, y0: this.y, last: G.t, hit: false }; L.set(this, l); }
            l.last = G.t;
            if (Math.hypot(this.x - l.x0, this.y - l.y0) > 10) { l.t0 = G.t; l.x0 = this.x; l.y0 = this.y; l.hit = false; }
            else { S.max = Math.max(S.max, G.t - l.t0); if (G.t - l.t0 > 3 && !l.hit) { l.hit = true; S.eps++; } }
          }
          return r;
        };
        S.stop = () => { NPC.prototype.walk = ow; };
        return S;
      };
      HOUR(11);
    });

    await t.step('katıya gömülen gövde (üstüne kapanan kapı, koltuk) gitmek istediği yana çıkar; duvardan geçmez', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('harlow');
        TH.goto(T.cx, T.cy); SIM(0.5);
        const out = {};
        // 1) kapalı kapının eşiğinde: gövdesi kapının karosuna 2 px giren, 1 px'lik adımlarla çıkamaz; en yakın boş yere çıkar
        const b = W.buildings.find(q => q.town === T.id && q.door && q.enter && q.staff && q.type !== 'house');
        let dt0 = null;
        for (let dy = -2; dy <= 2 && !dt0; dy++) for (let dx = -2; dx <= 2 && !dt0; dx++) {
          const tx = (b.door.x >> 4) + dx, ty = (b.door.y >> 4) + dy, i = ty * WW + tx;
          if (W.solid[i] !== 3 || W.buildings[W.bid[i]] !== b) continue;
          for (const [ox, oy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (!dt0 && !W.buildingAtPx((tx + ox) * TS + 8, (ty + oy) * TS + 8)) dt0 = { tx, ty, ox, oy };
        }
        out.doorTile = !!dt0;
        b.shut = true; G.insideB = null; G.exitB = null;
        const nr = 3.6, cx = dt0.tx * TS + 8 + dt0.ox * (8 + nr - 2), cy = dt0.ty * TS + 8 + dt0.oy * (8 + nr - 2);
        const n = new NPC(cx, cy, 'clerk', { state: 'static' }); G.addEnt(n);
        out.door0 = W.blocked(n.x, n.y, n.r, true);
        const x0 = n.x, y0 = n.y, ok = n.move1(dt0.ox, dt0.oy);
        out.door = { ok, d: +((n.x - x0) * dt0.ox + (n.y - y0) * dt0.oy).toFixed(1), free: !W.blocked(n.x, n.y, n.r, true), out: !W.buildingAtPx(n.x, n.y) };
        b.shut = false; n.remove = true;
        // 2) koltuğun (tam katı karo) ortasında: aynı yapının içinde boş bir komşu karoya çıkar
        let ch = null;
        for (const q of W.buildings) {
          for (let y = q.y + 1; y < q.y + q.h - 1 && !ch; y++) for (let x = q.x + 1; x < q.x + q.w - 1 && !ch; x++) {
            const i = y * WW + x;
            if (W.obj[i] !== O.ARMCHAIR || W.solid[i] !== 1) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const cx = (x + dx) * TS + 8, cy = (y + dy) * TS + 8;
              if (!ch && W.buildingAtPx(cx, cy) === q && !W.blocked(cx, cy, 4)) ch = { q, x: x * TS + 8, y: y * TS + 8, dx, dy };
            }
          }
          if (ch) break;
        }
        out.chair = !!ch;
        if (ch) {
          const m = new NPC(ch.x, ch.y, 'clerk', { state: 'static' }); G.addEnt(m);
          out.chair0 = W.blocked(m.x, m.y, m.r, true);
          const ok2 = m.move1(ch.dx, ch.dy);
          out.chairR = { ok: ok2, free: !W.blocked(m.x, m.y, m.r, true), same: W.buildingAtPx(m.x, m.y) === ch.q, d: +Math.hypot(m.x - ch.x, m.y - ch.y).toFixed(1) };
          m.remove = true;
        }
        // 3) içeride dış duvara 1 px gömülü gövde dışarı doğru yürümek istiyor: duvardan geçip dışarı çıkmaz
        const q = W.buildings.find(z => z.town === T.id && z.door && z.enter && z.w >= 6 && z.h >= 5);
        const wy = (q.y + 2) * TS + 8, wx = q.x * TS + 5 + 3.6 - 1;   // sol duvar bandı karonun ilk 5 px'i
        const k = new NPC(wx, wy, 'clerk', { state: 'static' }); G.addEnt(k);
        out.wall0 = W.blocked(k.x, k.y, k.r, true);
        const ok3 = k.move1(-1, 0);
        out.wall = { ok: ok3, inside: W.buildingAtPx(k.x, k.y) === q, x: +(k.x - wx).toFixed(1) };
        k.remove = true;
        return out;
      });
      t.ok(r.door0, 'kapının eşiğinde gövde kapalı kapıya gömülü', r);
      t.ok(r.door.ok && r.door.free && r.door.out && r.door.d > 1, 'tek adımda kapının dışına çıktı', r.door);
      if (r.chair) {
        t.ok(r.chair0, 'koltuğun ortasındaki gövde gömülü', r);
        t.ok(r.chairR.ok && r.chairR.free && r.chairR.same, 'koltuktan aynı yapının içinde boş yere çıktı', r.chairR);
      }
      t.ok(r.wall0, 'duvara gömülü gövde', r);
      t.ok(!r.wall.ok && r.wall.inside, 'dışarı doğru yürümek istese de duvardan geçmedi', r.wall);
    });

    await t.step('dükkâncı kapanışta kapıdan çıkar; kapı, eşikten tamamen çıkınca kilitlenir (eşikte sıkışmaz)', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('harlow');
        const shops = W.buildings.filter(b => b.town === T.id && b.door && b.enter && b.staff && G.keeperRun(b));
        const out = { shops: shops.length, runs: [] };
        for (const b of shops.slice(0, 3)) {
          TH.goto(b.door.x + 70, b.door.y + 110); G.insideB = null;
          HOUR(15);
          SIM(30, () => b.staffNpc && !b.staffNpc.remove && b.staffNpc.staffOf === b);
          if (!b.staffNpc) continue;
          HOUR(23);
          let k = null;
          SIM(20, () => { const ko = G.keeperRun(b); k = ko && ko.ent && ko.ent.kind === 'npc' && !ko.ent.staffOf ? ko.ent : null; return !!k; });
          if (!k) continue;
          let pin = 0, maxPin = 0, lockOnDoor = null, out1 = -1;
          out1 = SIM(40, () => {
            if (W.blocked(k.x, k.y, k.r, true)) { pin += 1 / 30; maxPin = Math.max(maxPin, pin); } else pin = 0;
            if (!b.kOpen && lockOnDoor === null) lockOnDoor = G.onDoor(k, b);
            return k.remove || (!W.buildingAtPx(k.x, k.y) && Math.hypot(k.x - b.door.x, k.y - b.door.y) > 50);
          });
          out.runs.push({ type: b.type, out: out1, maxPin: +maxPin.toFixed(2), lockOnDoor, kOpen: !!b.kOpen });
        }
        return out;
      });
      t.ok(r.runs.length >= 1, 'kapanışı izlenen en az bir dükkân', r);
      for (const x of r.runs) {
        t.ok(x.out >= 0, x.type + ': dükkâncı kapıdan çıkıp uzaklaştı', x);
        t.ok(x.maxPin < 0.3, x.type + ': hiçbir an kapıya ya da duvara gömülü kalmadı', x);
        t.ok(x.lockOnDoor !== true, x.type + ': kapı dükkâncı eşikteyken kilitlenmedi', x);
      }
    });

    await t.step('yolu kesen park etmiş araba: takılmadan etrafından dolanılır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('harlow');
        TH.goto(T.cx, T.cy); SIM(0.5);
        // kasabada düz ve açık 150 px'lik bir yol parçası (iki ucu ve ortası bina dışında, gövdeyle yürünebilir)
        let A = null, B = null;
        for (let k = 0; k < 400 && !A; k++) {
          const x = T.cx + (Math.random() - 0.5) * 700, y = T.cy + (Math.random() - 0.5) * 500;
          for (const [dx, dy] of [[150, 0], [0, 150]]) {
            const a = [x, y], b = [x + dx, y + dy], m = [x + dx / 2, y + dy / 2];
            const clear = (q, rr) => !W.blocked(q[0], q[1], rr) && !W.indoorPx(q[0], q[1]) && !W.isWaterPx(q[0], q[1]);
            // arabanın çevresinde dolanacak yer olsun: orta noktanın iki yanında 40 px açık
            const sx = dy ? 40 : 0, sy = dx ? 40 : 0;
            if (clear(a, 6) && clear(b, 6) && clear(m, 20) && clear([m[0] + sx, m[1] + sy], 8) && clear([m[0] - sx, m[1] - sy], 8) && TownPath.walkable(a, b, 6)) { A = a; B = b; break; }
          }
        }
        if (!A) return { found: false };
        for (const e of G.ents) if ((e.kind === 'npc' || e.kind === 'wagon' || e.kind === 'horse') && Math.hypot(e.x - (A[0] + B[0]) / 2, e.y - (A[1] + B[1]) / 2) < 160) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove);
        // araba yolun ortasına, yola dik
        const ang = Math.atan2(B[1] - A[1], B[0] - A[0]) + Math.PI / 2, mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
        const w = new Wagon(null, 0, 1, false, { x: mx + Math.cos(ang) * 14, y: my + Math.sin(ang) * 14, ang });
        w.driver = null; w.bang = ang; w.bx = mx - Math.cos(ang) * 10; w.by = my - Math.sin(ang) * 10;
        G.addEnt(w); SIM(0.3);
        const n = new NPC(A[0], A[1], 'clerk', { state: 'static' }); G.addEnt(n);
        const S = STUCK([n]);
        let res = 'moving';
        const tA = SIM(25, () => { res = G.navStep(n, B[0], B[1], 1 / 30, 34); return res === 'arrived'; });
        S.stop();
        const out = { found: true, tA: +(tA / 30).toFixed(1), res, eps: S.eps, max: +S.max.toFixed(1), d: Math.round(Math.hypot(n.x - B[0], n.y - B[1])), block: n.nav && n.nav.block ? n.nav.block.length : 0 };
        n.remove = true; w.remove = true;
        return out;
      });
      t.ok(r.found, 'uygun yol parçası bulundu', r);
      if (r.found) {
        t.ok(r.tA >= 0 && r.tA < 20, 'hedefe vardı', r);
        t.eq(r.eps, 0, 'takılma yok (3 sn yerinde saymadı)');
      }
    });

    await t.step('yol bulamayan atlı kanun adamı kasabada atından iner; öbürü engelin kenarından dolanır ya da durup bekler', async () => {
      const r = await p.evaluate(() => {
        const T = TH.town('harlow');
        TH.goto(T.cx, T.cy); SIM(0.5);
        const s = TSPOT(T.cx + 60, T.cy + 40, 10);
        const law = new NPC(s[0], s[1], 'law', { mounted: randomLook('m') }); G.addEnt(law);
        const nh0 = G.ents.filter(e => e.kind === 'horse').length;
        const ns = G.navStep;
        G.navStep = () => 'fail';
        const r1 = G.navGo(law, s[0] + 200, s[1], 1 / 30, 110, {});
        G.navStep = ns;
        const out = { r1, town: !!G.world.townAt(s[0], s[1], 10), mounted: !!law.mounted, horses: G.ents.filter(e => e.kind === 'horse').length - nh0 };
        law.remove = true;
        // yaya: yol yok, düz yol açık değil → kenardan dolanmayı dener, sonunda bir kez 'fail' (vazgeçer) ve durur
        const c = new NPC(s[0], s[1], 'clerk', { state: 'static' }); G.addEnt(c);
        G.navStep = () => 'fail';
        const seg = G.segFree; G.segFree = () => false;
        let fails = 0, firstFail = -1;
        SIM(6, (i) => { const q = G.navGo(c, s[0] + 300, s[1] + 300, 1 / 30, 30, {}); if (q === 'fail') { fails++; if (firstFail < 0) firstFail = i; } });
        G.navStep = ns; G.segFree = seg;
        out.fails = fails; out.firstFail = +(firstFail / 30).toFixed(1); out.fb = !!c.navFb;
        c.remove = true;
        return out;
      });
      t.eq(r.mounted, false, 'kanun adamı atından indi');
      t.ok(r.horses >= 1, 'atı yanında bırakıldı', r);
      t.ok(r.r1 === 'moving', 'navGo yürümeye devam ediyor (yaya)', r);
      t.ok(r.fails >= 1 && r.firstFail > 3 && r.firstFail < 5, 'yaya kısa bir denemeden sonra bir kez vazgeçti', r);
    });

    await t.step('ulaşılamayan hedef (kilitli yapının içi): kapıya dayanıp kalmaz, vazgeçer', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('harlow');
        const b = W.buildings.find(q => q.town === T.id && q.door && q.enter && q.type !== 'house' && q.w >= 6);
        b.shut = true;
        TH.goto(b.door.x + 60, b.door.y + 90); SIM(0.3);
        const s = TSPOT(b.door.x, b.door.y + 120, 8);
        const n = new NPC(s[0], s[1], 'clerk', { state: 'static' }); G.addEnt(n);
        const tx = (b.x + b.w / 2) * TS, ty = (b.y + b.h / 2) * TS;
        const S = STUCK([n]);
        let fail = -1;
        SIM(30, (i) => { if (G.navGo(n, tx, ty, 1 / 30, 32, { enter: true }) === 'fail') { fail = i; return true; } });
        S.stop(); b.shut = false;
        const out = { fail: +(fail / 30).toFixed(1), eps: S.eps, max: +S.max.toFixed(1), inside: !!W.buildingAtPx(n.x, n.y) };
        n.remove = true;
        return out;
      });
      t.ok(r.fail > 0 && r.fail < 25, 'bir süre denedi, sonra vazgeçti', r);
      t.ok(!r.inside, 'kilitli yapının içine girmedi', r);
      t.ok(r.max < 3.2, 'kapıya ya da duvara 3 sn\'den uzun dayanmadı', r);
    });

    await t.step('kapısı kapalı yapının içinde kaçan: kapıya yığılmaz, içeride tehditten uzak bir yere gidip siner', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('harlow');
        const b = W.buildings.find(q => q.town === T.id && q.door && q.enter && q.type !== 'house' && q.w >= 6 && q.h >= 5);
        b.shut = true; G.insideB = null;
        TH.goto(b.door.x, b.door.y + 40); SIM(0.3);
        // kapının hemen içinde, kapıdan iki karo içeride
        let s = null;
        for (let dy = 14; dy < 60 && !s; dy += 4) for (const dx of [0, 8, -8, 16, -16]) { const x = b.door.x + dx, y = b.door.y - dy; if (!s && W.buildingAtPx(x, y) === b && !W.blocked(x, y, 5)) s = [x, y]; }
        const n = new NPC(s[0], s[1], 'clerk', { state: 'static' }); G.addEnt(n);
        const P = G.player, d0 = Math.hypot(n.x - P.x, n.y - P.y);
        let atDoor = 0, out = false;
        SIM(6, () => {
          G.fleeStep(n, P.x, P.y, 1 / 30, 80);
          if (G.onDoor(n, b)) atDoor += 1 / 30;
          if (W.buildingAtPx(n.x, n.y) !== b) out = true;
        });
        const res = { inside: W.buildingAtPx(n.x, n.y) === b, out, atDoor: +atDoor.toFixed(1), gain: Math.round(Math.hypot(n.x - P.x, n.y - P.y) - d0), mv: n.mv };
        b.shut = false; n.remove = true;
        return res;
      });
      t.ok(r.inside && !r.out, 'yapının içinde kaldı (kapalı kapıdan geçmedi)', r);
      t.ok(r.atDoor < 0.5, 'kapının eşiğine yığılmadı', r);
      t.ok(r.gain > 10 && r.mv === 0, 'tehditten uzaklaşıp durdu (siniyor)', r);
    });

    await t.step('karşılıklı gelen sokak atlıları burun buruna kilitlenmez: yana geçip yoluna devam eder', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = G.world.towns.find(t => t.ridePath && t.ridePath.length > 8 && !t.ghost);
        if (!T) return { found: false };
        const P = T.ridePath;
        // yolun düz bir parçası: iki atlı aynı çizgide karşılıklı (aralarında 90 px)
        let k = -1;
        for (let i = 2; i < P.length - 4 && k < 0; i++) {
          const a = P[i], b = P[i + 2];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 60 && TownPath.walkable(a, b, 7)) k = i;
        }
        if (k < 0) return { found: false };
        TH.goto(P[k][0] + 200, P[k][1] + 200); G.cam.x = P[k][0]; G.cam.y = P[k][1];
        for (const e of G.ents) if ((e.kind === 'npc' || e.kind === 'wagon' || e.kind === 'horse') && Math.hypot(e.x - P[k][0], e.y - P[k][1]) < 260) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove);
        T.nextRider = G.t + 1e9;
        const a = P[k], b = P[k + 2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const mk = (x, y, pts, ci, an) => { const n = new NPC(x, y, 'town', { mounted: randomLook('m') }); n.town = T.id; n.streetRide = n.cityRide = true; n.cpts = pts; n.cpi = ci; n.cspd = 45; n.ang = n.hAng = an; G.addEnt(n); return n; };
        const A = mk(a[0], a[1], P, k + 1, ang);
        const rev = P.slice().reverse(), kb = P.length - 1 - (k + 2);
        const B = mk(b[0], b[1], rev, kb + 1, ang + Math.PI);
        const S = STUCK([A, B]);
        const a0 = [A.x, A.y], b0 = [B.x, B.y];
        let passed = -1;
        // ikisi de öbürünün başladığı yerin ötesine geçti mi (rota doğrultusunda)
        const c = Math.cos(ang), s = Math.sin(ang);
        passed = SIM(25, () => ((A.x - b0[0]) * c + (A.y - b0[1]) * s) > 0 && ((B.x - a0[0]) * c + (B.y - a0[1]) * s) < 0);
        S.stop();
        const out = { found: true, passed: +(passed / 30).toFixed(1), eps: S.eps, max: +S.max.toFixed(1), rm: [A.remove, B.remove] };
        A.remove = B.remove = true;
        return out;
      });
      t.ok(r.found, 'sokak atlısı rotası olan bir kasaba ve düz bir parça bulundu', r);
      if (r.found) {
        t.ok(r.passed > 0, 'iki atlı birbirinin yanından geçti', r);
        t.eq(r.eps, 0, 'burun buruna kilitlenme yok');
      }
    });

    await t.step('sesli düşünme: yolu kesen ata uygun söz, kişi başına ve herkes için bekleme süresi', async () => {
      await p.evaluate(() => {
        const T = TH.town('harlow');
        TH.goto(T.cx, T.cy); SIM(0.3);
        const s = TSPOT(T.cx + 20, T.cy + 20, 8);
        TH.goto(s[0], s[1] + 30);
        const a = new NPC(s[0], s[1], 'town', {}), b = new NPC(s[0] + 10, s[1], 'town', {});
        a.state = b.state = 'static';
        G.addEnt(a); G.addEnt(b);
        window.__nt = { a, b };
      });
      // kamera (3B'de görüş alanı da) yeni yere birkaç karede oturur: "ekranda mı" ondan sonra doğru okunur
      await t.sleep(400);
      const r = await p.evaluate(() => {
        const { a, b } = window.__nt;
        const said = [], add = Bubbles.add;
        Bubbles.add = (e, txt, d) => { said.push([e === a ? 'a' : 'b', txt]); return add.call(Bubbles, e, txt, d); };
        const rnd0 = Math.random; Math.random = () => 0;   // chance() hep tutar, pick() ilk sözü seçer
        G._thinkT = 0; a.thinkT = 0; b.thinkT = 0;
        const scr = [G.onScreen(a.x, a.y, -10), G.onScreen(b.x, b.y, -10)];
        const r1 = G.navThink(a, 'horse'), r2 = G.navThink(b, 'npc'), r3 = G.navThink(a, 'stuck');
        G._thinkT = 0;
        const r4 = G.navThink(a, 'stuck'), r5 = G.navThink(b, 'wagon');
        Math.random = rnd0; Bubbles.add = add;
        a.remove = b.remove = true;
        return { scr, r1, r2, r3, r4, r5, said, horse: REACT.navHorse.includes(said[0] && said[0][1]), wagon: REACT.navWagon.includes(said[1] && said[1][1]) };
      });
      t.ok(r.r1 && r.horse, 'yolu kesen at için at sözü', r);
      t.ok(!r.r2 && !r.r3, 'hemen ardından kimse söylemez (herkes için 5 sn)', r);
      t.ok(!r.r4 && r.r5 && r.wagon, 'aynı kişi 25 sn tekrar etmez, başkası söyleyebilir', r);
    });

    await t.step('kasaba yaşamı (gündüz ve akşam, 2 × 60 sn): yürümeye çalışırken yerinde sayan yok denecek kadar az', async () => {
      const r = await p.evaluate(() => {
        const T = TH.town('harlow');
        TH.goto(T.cx, T.cy); G.insideB = null;
        const S = STUCK(null), t0 = G.t;
        HOUR(10); SIM(60);
        HOUR(18.5); SIM(60);
        S.stop();
        return { eps: S.eps, max: +S.max.toFixed(1), gt: Math.round(G.t - t0), walks: S.n || 0 };
      });
      t.ok(r.gt >= 118 && r.walks > 2000, 'dünya gerçekten 120 sn işledi, sakinler yürüdü', r);
      t.ok(r.eps <= 3, 'takılma bölümü 3 ya da daha az', r);
    });
  },
};
