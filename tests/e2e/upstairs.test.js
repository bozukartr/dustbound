'use strict';
/* Üst katlar (js/upstairs.js): dışarıdan iki katlı görünen her binanın içinde merdiven ve üst kat; merdivene kapıdan, odalara
   merdivenden varılır (kapısı başka yöne bakan evde de); yürüyerek çıkıp inme; oyun sürerken yükselen bina, kayıt ve yükleme;
   oyuncunun kendi döşediği dükkânda eşyasına dokunulmaması; üst katta arama ve kendi dükkânının yatağı */
module.exports = {
  name: 'Üst katlar',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      G.godMode = true; TH.clearNpcs(); G.eventT = G.travelT = 1e9; window.__at = (b, u, v) => { [G.player.x, G.player.y] = Facade.point(b, u, v); G.player.vx = G.player.vy = 0; };
      // binanın içinde (u, v) yerel noktasından yürünerek varılan yerler
      window.__flood = (b, u, v) => { const W = G.world, q = [[u, v]], S = new Set([u + ',' + v]), w = b.w * 16, h = b.h * 16; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const X = x + dx, Y = y + dy, k = X + ',' + Y; if (X < 0 || Y < 0 || X > w || Y > h || S.has(k) || W.blocked(...Facade.point(b, X, Y), 3)) continue; S.add(k); q.push([X, Y]); } } return S; };
      window.__has = (F, x, y, r = 8) => [...F].some(k => { const [X, Y] = k.split(',').map(Number); return Math.abs(X - x) <= r && Math.abs(Y - y) <= r; });
      window.__up = (type, own) => G.world.buildings.find(b => b.type === type && b._up && !b.facing && !b.home && (own || !G.bizOf(b)));
    });

    await t.step('dışarıdan iki katlı görünen her binada üst kat var; merdivene kapıdan, her odaya merdivenden varılır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, o = { two: 0, up: 0, none: [], st: [], bad: [], turned: 0 };
        for (const b of W.buildings) {
          if (!b.enter) continue; const L = BLook.of(b), st = L ? L.st : 1; if (UpFloor.storeys(b) !== st) o.st.push(b.type); if (st < 2 || b.type === 'armsworks') continue; o.two++;   /* fabrika tek, yüksek tavanlı bir salon */ if (!upPlan(b)) { o.none.push(b.type + ' ' + b.town); continue; } o.up++; if (!b._up) continue; if (b.facing) o.turned++;
          const left = b._up.stairs[0] === 1, w = b.w * 16, d = (b.w >> 1) * 16 + 8, f = __flood(b, d, b.type === 'house' ? b.h * 16 - 24 : b.h * 16 - 8), S = [];
          if (!__has(f, left ? 24 : w - 24, 72)) o.bad.push([b.type, b.town, 'merdivene yol yok']); if (b.staff && !__has(f, ...Facade.inv(b, b.staff.x, b.staff.y), 10)) o.bad.push([b.type, b.town, 'tezgâha yol yok']);
          W.setFloor(b, 1); const g = __flood(b, left ? 11 : w - 11, 72); b._up.rooms.forEach((R, i) => { if (!__has(g, (R.area[0] + R.area[2] + 1) * 8, R.side === 2 ? 40 : 100, 14)) o.bad.push([b.type, b.town, 'oda ' + i]);
            for (const q of R.items) { if (S.includes(q[0] + ',' + q[1]) || !INT_KEY[q[2]] || q[0] < R.area[0] || q[0] > R.area[2] || q[1] < R.area[1] || q[1] > R.area[3]) o.bad.push([b.type, 'eşya', q.join()]); S.push(q[0] + ',' + q[1]); } }); W.setFloor(b, 0);
        } return o;
      });
      t.ok(r.two > 30 && r.up === r.two, 'hepsinde üst kat', r); t.eq(r.st, [], 'kat sayısı dış görünüşle aynı'); t.eq(r.bad, [], 'yollar ve eşyalar'); t.ok(r.turned >= 3, 'kapısı güneye bakmayan evlerde de', r.turned);
    });

    await t.step('yürüyerek çıkılır ve inilir (saloon; kapısı kuzeye bakan ev)', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {};
        for (const [ad, b] of [['saloon', __up('saloon')], ['ev', G.world.buildings.find(b => b.type === 'house' && b._up && b.facing === 2)]]) {
          const left = b._up.stairs[0] === 1, X = u => left ? u : b.w * 16 - u, W = G.world, z = []; __at(b, X(25), 74); G.insideB = b;
          const step = (u, v) => { const [x0, y0] = Facade.inv(b, P.x, P.y), n = Math.ceil(Math.hypot(X(u) - x0, v - y0)); for (let i = 1; i <= n; i++) { const [x, y] = Facade.point(b, x0 + (X(u) - x0) * i / n, y0 + (v - y0) * i / n); if (W.blocked(x, y, 3)) return false; P.x = x; P.y = y; G.hotelStairsTick(); } z.push(Math.round(G.floorZ(P.x, P.y))); return true; };
          const cik = step(25, 40) && step(25, 24) && step(11, 24) && step(11, 74), f1 = b.floor | 0, in_ = step(11, 24) && step(25, 24) && step(25, 40) && step(25, 74); o[ad] = [cik, f1, in_, b.floor | 0, z.join()];
        } return o;
      });
      for (const k of ['saloon', 'ev']) t.ok(r[k][0] && r[k][1] === 1 && r[k][2] && r[k][3] === 0, k + ': çık ve in', r);
      t.eq(r.saloon[4], r.ev[4], 'yükseklik iki binada da aynı değişir');
    });

    await t.step('oyun sürerken yükselen bina: görünmezken üst kat kazanır, içindeki merdivenin altında kalmaz; kayıt ve yüklemede aynı', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player, b = W.buildings.find(b => b.enter && b.town && !b.facing && !b._up && !b.plan && b.staff && ['tailor', 'pharmacy', 'gunsmith', 'bakery'].includes(b.type) && bLvCap(b.type) >= 4), o = { tur: b.type }, key = G.bKey(b);
        TH.goto(b.door.x, b.door.y + 30); G.cam.x = P.x; G.cam.y = P.y; G.devSetFace(b, 4); for (let i = 0; i < W.buildings.length + 5; i++) G.upTick(); o.gorurken = !!b._up;
        const s = TH.openSpot(300 * TS, 300 * TS); TH.goto(s[0], s[1]); G.cam.x = P.x; G.cam.y = P.y; const n = new NPC((b.x + 1) * 16 + 8, (b.y + 2) * 16 + 8, 'townsfolk', {}), m = new NPC((b.x + b.w - 2) * 16 + 8, (b.y + 2) * 16 + 8, 'townsfolk', {}); G.ents.push(n, m);
        for (let i = 0; i < W.buildings.length + 5; i++) G.upTick(); o.sonra = !!b._up; o.gomulu = W.blocked(n.x, n.y, 3) || W.blocked(m.x, m.y, 3); n.remove = m.remove = true;
        const oz = (B) => { const V = []; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const i = (B.y + y) * WW + B.x + x; V.push(G.world.obj[i], G.world.solid[i]); } return V.join(); }; o.a = oz(b);
        G.hotelStairs(b, 1); G.insideB = b; const y0 = [P.x, P.y]; G.saveGame(); await G.loadGame(G.slot, 'manual'); const c = G.bByKey(key); o.kat = c.floor; o.yer = Math.hypot(G.player.x - y0[0], G.player.y - y0[1]); G.setFloor(c, 0); o.ayni = oz(c) === o.a; delete o.a; return o;
      });
      t.ok(!r.gorurken && r.sonra && !r.gomulu, 'oyuncu görürken değişmez', r); t.ok(r.kat === 1 && r.yer < 3 && r.ayni, 'üst katta kaydedip açınca orada, iç düzen aynı', r);
    });

    await t.step('kendi döşediğin dükkân: eşyana dokunulmaz, köşe boşalınca merdiven gelir, yerine eşya konmaz, yan kayıtta kalır', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player, o = {}, b = W.buildings.find(b => b.type === 'general' && !b._up && !b.facing && bLv(b) < 4), T = W.towns.find(t => t.id === b.town), z = G.bizNew({ bid: b.id, type: 'general', town: T.id }); G.biz.push(z); G.bizReady(); G.bizPlan(z, b);
        const w = b.w - 2; for (const x of [1, w]) for (let y = 1; y <= 2; y++) if (G.heCell(z.plan, x, y) === '.') G.heSet(z.plan, x, y, 's'); W.refurnish(b); const m0 = z.plan.m.join('/'); G.devSetFace(b, 4);
        const s = TH.openSpot(300 * TS, 300 * TS), uzak = () => { TH.goto(s[0], s[1]); G.cam.x = P.x; G.cam.y = P.y; G.insideB = null; for (let i = 0; i < W.buildings.length + 5; i++) G.upTick(); }; uzak(); o.dolu = !!b._up; o.plan = z.plan.m.join('/') === m0;
        for (let y = 1; y <= 5; y++) for (const x of [w]) if (G.heCell(z.plan, x, y) !== '@') G.heSet(z.plan, x, y, '.'); W.refurnish(b); uzak(); o.bos = !!b._up; o.up = z.plan.up; if (!b._up) { o.iz = [z.plan.m.join('/'), UpFloor.can(b), b._upNo === z.plan, UpFloor.reach(W, b, b.w - 2), b.staff && [b.staff.x - b.x * 16, b.staff.y - b.y * 16], b.off && b.off.dx - b.x, G.devSeenB(b), b.w, b.h]; return o; }
        const c = b._up.stairs[0], E = { b, h: { plan: z.plan }, sel: 's', cx: c, cy: 2, rot: 0, side: 1, biz: z }; o.why = G.heCheck(E).why; o.yol = G.heBlocked(z.plan, b); o.say = W.obj[(b.y + 2) * WW + b.x + c] === O.STAIRS;
        G.hotelStairs(b, 1); G.insideB = b; const oda = b._up.rooms.find(R => R.items.some(q => q[2] === 'B')), B = oda.items.find(q => q[2] === 'B'), i = (b.y + B[1]) * WW + b.x + B[0]; __at(b, (oda.area[0] + oda.area[2] + 1) * 8, 40); const f = G.furnActions(b, O.BED, i); o.yatak = f && f.acts.map(a => a.n); o.dose = G.bizDecoStart(z); G.setFloor(b, 0);
        G.saveGame(); await G.loadGame(G.slot, 'manual'); const n = G.world.buildings[b.id]; o.yuk = !!n._up && n._up.stairs[0] === c && G.bizOf(n) && G.bizOf(n).plan.up === o.up; return o;
      });
      t.ok(!r.dolu && r.plan, 'köşeler doluyken eşyalar yerinde', r); t.ok(r.bos && r.up && r.say && r.yuk, 'köşe boşalınca merdiven; kayıttan sonra aynı yanda', r);
      t.ok(/merdiven/i.test(r.why) && r.yol === '', 'merdivenin yeri', r); t.ok(r.yatak && r.yatak.includes('Uyu') && r.dose === false, 'kendi yatağın; üst katta döşeme kipi açılmaz', r);
    });

    await t.step('başkasının üst katında arama: alt kattaki eşyayı etkilemez, hırsızlıktır, bir hafta açık kalır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, o = {}, b = __up('bank'), R = b._up.rooms.find(R => R.items.some(q => q[2] === 'D')), q = R.items.find(q => q[2] === 'D'); TH.goto(b.door.x, b.door.y + 30); G.hotelStairs(b, 1); G.insideB = b; __at(b, q[0] * 16 + 8, 40);
        const i = (b.y + q[1]) * WW + b.x + q[0], f = G.furnActions(b, O.DESK, i); o.ad = f && f.acts[0].n; const c0 = G.crime; let suc = 0; G.crime = (k) => { suc += k === 'theft'; }; f.acts[0].fn(); G.crime = c0; o.suc = suc; o.sonra = G.furnActions(b, O.DESK, i); o.ust = W.searched.has(searchKey(b, i)); G.setFloor(b, 0); o.alt = W.searched.has(searchKey(b, i));
        for (const k of W.searched.keys()) W.searched.set(k, G.day - 1); G.ruinDayTick(); o.kalan = W.searched.size; return o;
      });
      t.ok(r.ad && r.suc === 1 && !r.sonra, 'çekmece aranır, hırsızlık', r); t.ok(r.ust && !r.alt && r.kalan === 0, 'katlar ayrı', r);
    });
    t.eq(errs, [], 'sayfa hatası yok');
  },
};
