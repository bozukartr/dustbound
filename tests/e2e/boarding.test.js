'use strict';
/* Arabaya ve otomobile biniş, iniş (js/boarding.js): basamağa yürür, basamaklara basarak çıkar, kapıyı açıp kapatır;
   sürücü kasabalı ve posta arabasının yolcuları da aynı yolu kullanır. */
module.exports = {
  name: 'Arabaya biniş ve iniş',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.spawnEvent = () => {}; const P = G.player, W = G.world; let q = null;
      for (let i = 0; i < 90000 && !q; i++) { const x = rnd(900, WW * 16 - 900), y = rnd(900, WW * 16 - 900); if (!W.blocked(x, y, 80) && !W.isWaterPx(x, y) && !G.remCivil({ x, y }) && !W.townAt(x, y, 80)) q = [x, y]; }
      window.Q = q; P.x = q[0]; P.y = q[1]; for (const e of G.ents) if (e !== G.horse) e.remove = true; if (G.horse) G.horse.x += 900;
      window.__u = G.update.bind(G); G.update = () => {}; window.STEP = (n, f) => { for (let i = 0; i < n; i++) { __u(1 / 60); if (f && f(i)) return i; } return n; };
      window.CARRIAGE = (kind, ang = 0.4) => { const w = kind === 'car' ? Wagon.ownedCar(q[0], q[1], ang) : Wagon.owned(q[0], q[1], ang); if (kind === 'stage') w.stage = true; w.trail(true); G.addEnt(w); STEP(3); return w; };
      window.LOCAL = (w, x, y) => { const c = Math.cos(w.bang), s = Math.sin(w.bang), dx = x - w.bx, dy = y - w.by; return [dx * c + dy * s, dy * c - dx * s]; };
      window.CLEAR = () => { const P = G.player; P.riding = null; P.mountAnim = null; for (const e of G.ents) if (e !== P && e !== G.horse) e.remove = true; STEP(2); };
    });

    await t.step('oyuncu arkadan, yandan, önden: gövdenin içinden geçmeden basamağa yürür, oturur', async () => {
      const r = await p.evaluate(() => {
        const out = [], P = G.player;
        for (const kind of ['wagon', 'stage', 'car']) for (const [fx, fz] of [[-1, 0], [0.2, 1], [0.2, -1], [1, 0.9]]) {
          CLEAR(); const w = CARRIAGE(kind), HL = kind === 'car' ? CAR_DIM.len / 2 : WAGON_HL, HW = kind === 'car' ? 8 : WAGON_HW - 2, c = Math.cos(w.bang), s = Math.sin(w.bang), a = fx * (HL + 12), b = fz * (HW + 12);
          P.x = w.bx + c * a - s * b; P.y = w.by + s * a + c * b; P.mount(w); let inside = 0, jump = 0, lx = P.x, ly = P.y, walked = !!(P.mountAnim && P.mountAnim.wk > 0);
          const n = STEP(300, () => { const A = P.mountAnim; if (A && A.wk > 0) { const q = LOCAL(w, P.x, P.y); if (Math.abs(q[0]) < HL - 2 && Math.abs(q[1]) < HW) inside++; } jump = Math.max(jump, Math.hypot(P.x - lx, P.y - ly)); lx = P.x; ly = P.y; return !A; });
          out.push({ kind, fx, fz, n, inside, jump: +jump.toFixed(1), walked, seated: P.riding === w && !P.mountAnim, boarder: !!w.boarder });
        }
        return out;
      });
      for (const q of r) t.ok(q.seated && q.walked && !q.inside && q.jump < 4 && q.n < 170 && !q.boarder, 'biniş düzgün', q);
    });

    await t.step('iniş: basamaktan yere, gövdenin dışına', async () => {
      const r = await p.evaluate(() => {
        const out = [], P = G.player;
        for (const kind of ['wagon', 'stage', 'car']) {
          CLEAR(); const w = CARRIAGE(kind); P.mount(w, true); STEP(5); P.dismount(false, true); const A = P.mountAnim, side = A && A.side, n = STEP(200, () => !P.mountAnim), q = LOCAL(w, P.x, P.y);
          out.push({ kind, side, n, z: Math.abs(q[1]), HW: kind === 'car' ? 9 : WAGON_HW, off: !P.riding && !w.rider && !w.boarder });
        }
        return out;
      });
      for (const q of r) t.ok(q.off && q.side && q.z > q.HW + 3 && q.n > 30 && q.n < 90, 'iniş düzgün', q);
    });

    await t.step('duruş: gövde sıçramaz, ayak basamakta sabit, eller sonunda dizginde', async () => {
      const r = await p.evaluate(() => {
        const out = [];
        for (const kind of ['wagon', 'stage', 'car', 'cabin']) for (const s of [-1, 1]) {
          const g = [kind === 'car' ? 6 : 14.4, 0, s * 18.4], seat = kind === 'car' ? [1, 8, -4] : [14.4, 16, 0], sit = kind === 'cabin' ? { t: { 1: [0, 0, 0] } } : kind === 'car' ? D3.POSE.drive(1, 0) : D3.POSE.coach(1, 0, 0);
          let jump = 0, turn = 0, bad = 0, L = null, end; for (let i = 0; i <= 120; i++) {
            const q = Board.pose(1, 0, i / 120, kind, s, g, seat, sit, { left: [20, 25, -1.5], right: [20, 25, 1.5] });
            for (const k in q.p) for (const v of k === 't' ? Object.values(q.p.t).flat() : q.p[k]) if (!Number.isFinite(v)) bad++;
            if (L) { jump = Math.max(jump, Math.hypot(...q.at.map((v, j) => v - L.at[j]))); turn = Math.max(turn, Math.abs(q.yaw - L.yaw)); } L = q; end = q;
          }
          out.push({ kind, s, bad, jump: +jump.toFixed(2), turn: +turn.toFixed(3), wl: end.hold.wl, wr: end.hold.wr });
        }
        return out;
      });
      for (const q of r) { t.ok(!q.bad && q.jump < 1 && q.turn < 0.06, 'yumuşak', q); if (q.kind !== 'cabin') t.ok(q.wl > 0.99 && q.wr > 0.99, 'eller yerinde', q); }
    });

    await t.step('otomobilin kapısı binerken açılır, sonunda kapanır; motor çalışınca sarsılır', async () => {
      const r = await p.evaluate(() => {
        CLEAR(); const P = G.player, w = CARRIAGE('car'), sp = Board.spot(w, -1); [P.x, P.y] = sp; STEP(3); P.mount(w); let mx = 0, last = 0, fire = 0;
        STEP(200, () => { const b = Board.on(w); last = b ? Board.doorK(b.k) : 0; mx = Math.max(mx, last); fire = Math.max(fire, w.fireT || 0); return !P.mountAnim; }); STEP(5, () => { fire = Math.max(fire, w.fireT || 0); });
        const mid = fire; STEP(90); return { mx, last, fire: mid, after: w.fireT };
      });
      t.ok(r.mx > 0.95 && r.last < 0.05, 'kapı açıldı ve kapandı', r); t.ok(r.fire > 0.5 && !(r.after > 0), 'motor çalıştı', r);
    });

    await t.step('sürücü ve yolcular: inişte basamak, dönüşte yeniden sürücü yerine', async () => {
      const r = await p.evaluate(() => {
        CLEAR(); const T0 = G.world.towns.find(o => o.buildings.length > 6), w = CARRIAGE('stage'); w.mine = false; w.city = true; w.driver = { look: G.player.look, name: 'X' }; w.stopT = T0; w.parkT = 30; G.player.x = w.bx - 60; G.player.y = w.by;
        G.wagonArrive(w); const d = w.driverEnt, H = d && d.hop, ps = G.ents.filter(e => e.job && e.job.kind === 'passenger'); STEP(2); const cab = ps.map(e => !!(e.hop && e.hop.cab)); let door = 0; STEP(90, () => { const f = Board.fare(w); if (f) door = Math.max(door, f.k); });
        const down = !d.hop && Math.abs(LOCAL(w, d.x, d.y)[1]) > WAGON_HW; w.parkT = 0; let board = false; const n = STEP(1500, () => { if (d.hop && d.hop.on) board = true; return !w.driverEnt; });
        STEP(150); return { hop: !!H && H.h === w, n: ps.length, cab, door, down, board, back: !!w.driver && d.remove, ticks: n, fare: !!Board.fare(w) || !!w.fare };
      });
      t.ok(r.hop && r.down, 'sürücü tekerlekten indi', r); t.ok(r.n > 0 && r.cab.every(Boolean) && r.door > 0.9 && !r.fare, 'yolcular kapıdan indi', r); t.ok(r.board && r.back, 'sürücü yeniden bindi', r);
    });
  },
};
