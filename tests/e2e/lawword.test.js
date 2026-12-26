/* Kanun bir suçu nasıl duyar (js/lawword.js): ıssızda kalan kanun adamı, haberin yayılması, atlıların yola çıkışı, ödülün ölçüsü */
module.exports = {
  name: 'Haberin yayılması ve ödül', timeout: 110000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => {
      UI.closeAll(); UI.fade = f => f(); G.spawnEvent = () => {}; G.wlTick = () => {}; G.ncTick = () => {}; G.spawnTraveler = () => {}; G.spawnAnimals = () => {}; G.hunterTick = () => {}; G.evidence0 = G.evidenceTick; const U = G.update.bind(G), W = G.world, P = G.player;
      window.up = (n, f) => { for (let i = 0; i < n; i++) { P.hunger = P.thirst = P.energy = 90; P.hp = P.maxHp; U(0.05); if (f && f()) return i; } return n; };
      window.mk = (dx, dy, role, o = {}) => { const e = new NPC(P.x + dx, P.y + dy, role, Object.assign({ look: randomLook('m') }, o)); G.addEnt(e); return e; };
      window.reset = (x, y) => { for (const e of G.ents) if (e !== G.horse) e.remove = true; G.reports.length = 0; G.rem.length = 0; G.lawLoc = null; Object.assign(G.law, { level: 0, bounty: 0, maskBounty: 0, masked: false, desc: null, unseen: 0, resist: false, arrestT: 0, spawnT: 0, rec: [] }); P.x = x; P.y = y; P.crouch = false; P.dead = false; G.state = 'play'; if (G.horse) { G.horse.x = x + 300; G.horse.y = y; } G.clock = Math.floor(G.clock / 1440) * 1440 + 12 * 60; up(3); G.reports.length = 0; };
      window.far = (() => { let b = null; for (let i = 0; i < 40000; i++) { const x = rnd(1200, WW * 16 - 1200), y = rnd(1200, WW * 16 - 1200); if (W.blocked(x, y, 60) || W.isWaterPx(x, y) || G.remCivil({ x, y }) || G.remRoad(x, y)) continue; const d = Math.min(...W.towns.map(q => dist(q.cx, q.cy, x, y))); if (!b || d > b.d) b = { x, y, d }; if (d > 5200) break; } return b; })();
      window.riders = () => G.ents.filter(e => e.kind === 'npc' && e.isLaw && !e.dead && !e.remove && e.mounted).length; window.hush = (e) => { e.weapon = null; e.act3 = null; e.state = 'static'; };
    });
    await t.step('ıssızda tek başına kanun adamı: yaralanınca peşine düşer ama atlı gelmez, ödül yazılmaz; ölünce kanun hiç duymaz', async () => {
      const r = await p.evaluate(() => {
        const o = { d: Math.round(far.d) }; reset(far.x, far.y); const e = mk(90, 0, 'law'); up(1); e.hurt(20, 'player', 'gun'); o.hit = [G.law.level, G.law.bounty, !!G.lawLoc, e.hostile]; let mx = 0; up(400, () => { e.hp = Math.max(e.hp, 60); e.x = G.player.x + 90; e.y = G.player.y; mx = Math.max(mx, riders()); }); o.wait = [G.law.level, G.law.bounty, mx, !!G.lawLoc];
        e.hurt(999, 'player', 'gun'); up(20); o.dead = [e.dead, G.law.level, G.law.bounty, !!G.lawLoc, (G.law.rec || []).length]; mx = 0; up(500, () => { mx = Math.max(mx, riders()); }); o.after = [G.law.level, mx]; o.ev = e.evidence;
        reset(far.x, far.y); const f = mk(90, 0, 'law'); up(1); f.hurt(999, 'player', 'gun'); up(20); o.one = [f.dead, G.law.level, G.law.bounty]; return o;
      });
      t.ok(r.hit[0] >= 1 && r.hit[0] <= 2 && r.hit[1] === 0 && r.hit[2] && r.hit[3], 'yalnız o peşinde', r); t.ok(r.wait[0] > 0 && r.wait[1] === 0 && r.wait[2] === 0, 'yirmi saniyede atlı gelmez', r); t.eq(r.dead, [true, 0, 0, false, 0], 'duyan yok', r); t.eq(r.after, [0, 0], 'sonra da gelmez', r); t.ok(r.ev, 'ceset kanıttır'); t.eq(r.one, [true, 0, 0], 'tek atışta', r);
    });
    await t.step('haber yayılır: kasabada, başka kanun adamının yakınında, elinden kaçınca; bağlanan kurtulunca anlatır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player, keep = (e, dx, dy = 0) => { e.hp = e.maxHp; e.x = P.x + dx; e.y = P.y + dy; }, T = G.world.towns.find(q => !q.ghost && q.buildings.some(b => b.type === 'sheriff'));
        reset(T.cx, T.cy); for (const e of G.ents) if (e.kind === 'npc') e.remove = true; let e = mk(60, 0, 'law'); up(1); e.hurt(5, 'player', 'gun'); const lv = G.law.bounty; let n = up(300, () => { keep(e, 60); return G.law.bounty > 0; }); o.town = [lv, +(n * 0.05).toFixed(1), G.law.bounty > 0];
        reset(far.x, far.y); e = mk(80, 0, 'law'); const e2 = mk(430, 0, 'law'); hush(e2); up(1); e.hurt(5, 'player', 'gun'); n = up(300, () => { keep(e, 80); if (!e2.hostile) keep(e2, 430); return G.law.bounty > 0; }); o.ear = +(n * 0.05).toFixed(1);
        reset(far.x, far.y); e = mk(80, 0, 'law'); up(1); e.hurt(5, 'player', 'gun'); n = up(700, () => { e.hp = e.maxHp; e.x = far.x + 900; e.y = far.y; e.sees = false; return G.law.bounty > 0; }); o.lost = +(n * 0.05).toFixed(1); o.lb = G.law.bounty;
        reset(far.x, far.y); e = mk(40, 0, 'law'); up(1); e.hurt(5, 'player', 'gun'); e.state = 'tied'; e.tieT = 99; up(30); o.tied = [G.law.level, G.law.bounty, !!e.lawMem]; e.recover(); up(1); o.free = [G.law.level > 0, G.law.bounty]; return o;
      });
      t.ok(r.town[0] === 0 && r.town[1] > 3 && r.town[1] < 8 && r.town[2], 'kasabada birkaç saniye', r); t.ok(r.ear > 2 && r.ear < 8, 'öbür kanun adamı duyar', r); t.ok(r.lost > 6 && r.lost < 30 && r.lb > 0, 'elinden kaçan anlatır', r); t.eq(r.tied, [0, 0, true], 'bağlı kalan anlatamaz', r); t.ok(r.free[0] && r.free[1] > 0, 'kurtulunca anlatır', r);
    });
    await t.step('gören başka biri varsa kanun adamı ölünce o koşar', async () => {
      const r = await p.evaluate(() => { reset(far.x, far.y); const e = mk(70, 0, 'law'), w = mk(40, 40, 'traveler'); up(1); hush(w); w.x = G.player.x + 40; w.y = G.player.y + 40; w.ang = Math.atan2(-40, 30); w.seeT = 0; e.hurt(5, 'player', 'gun'); const civ = G.lawLoc && G.lawLoc.civ.size; e.hurt(999, 'player', 'gun'); up(16); const R = G.reports.find(q => !q.done); return { civ, lv: G.law.level, b: G.law.bounty, st: w.state, rep: R && [R.type, R.parts && R.parts.length] }; });
      t.ok(r.civ === 1 && r.lv === 0 && r.b === 0 && r.st === 'report' && r.rep && r.rep[0] === 'murderLaw' && r.rep[1] === 2, 'tanık haber vermeye koşar', r);
    });
    await t.step('atlılar uzaklığa göre gelir: ıssızda dakikaya yakın, kasabada altı saniye; sayıları yıldıza göre', async () => {
      const r = await p.evaluate(() => {
        const o = {}, T = G.world.towns.find(q => !q.ghost && q.buildings.some(b => b.type === 'sheriff')); G.law.lastX = far.x; G.law.lastY = far.y; o.far = Math.round(G.lawETA()); G.law.lastX = T.cx; G.law.lastY = T.cy; o.town = Math.round(G.lawETA()); reset(far.x, far.y);
        G.applyCrime({ type: 'murder', name: 'Cinayet', bounty: 30, lvl: 2, masked: false, desc: G.outfit(), x: far.x, y: far.y }, true); let first = -1; const L = G.law; up(Math.round(o.far / 0.05) - 60, () => { L.unseen = 0; L.lastX = G.player.x; L.lastY = G.player.y; if (riders()) { first = 1; return true; } }); o.early = first; up(260, () => { L.unseen = 0; return riders() > 0; }); o.came = riders(); o.want = LAWW.WANT[2]; return o;
      });
      t.ok(r.far >= 30 && r.town <= 8 && r.early === -1 && r.came > 0 && r.came <= r.want, 'varış', r);
    });
    await t.step('ödül: suç arttıkça daha az ekler, üst sınırı aşmaz; eski kayıt yeni ölçüye bir kez iner', async () => {
      const r = await p.evaluate(() => {
        const o = {}, L = G.law; reset(far.x, far.y); o.first = G.lawAdd('murderLaw', 50); const add = []; for (let i = 0; i < 10; i++) add.push(G.lawAdd('murderLaw', LAWW.CHASE)); o.add = add; o.ten = L.bounty; for (let i = 0; i < 60; i++) G.lawAdd('bankrob', 90); o.cap = L.bounty; o.none = G.lawAdd('murder', 30);
        Object.assign(L, { bounty: 640, v2: 0, rec: [{ t: 'murderLaw', b: 100, m: 0, d: 1 }] }); G.lawMigrate(); o.mig = [L.bounty, L.rec[0].b]; Object.assign(L, { bounty: 100, v2: 0 }); G.lawMigrate(); o.m2 = L.bounty; G.lawMigrate(); o.m3 = L.bounty; L.bounty = 0; L.rec = []; return o;
      });
      t.ok(r.first === 50 && r.add.every((v, i) => !i || v <= r.add[i - 1]) && r.ten < 130, 'giderek az', r); t.eq([r.cap, r.none], [250, 0], 'üst sınır', r); t.eq([r.mig, r.m2, r.m3], [[250, 55], 55, 55], 'eski kayıt', r);
    });
    await t.step('kayıt: haber yayılmadan kaydedilen oyunda ödül yok, kayıt şişmez', async () => {
      const r = await p.evaluate(() => { reset(far.x, far.y); const e = mk(80, 0, 'law'); up(1); e.hurt(5, 'player', 'gun'); const s = JSON.stringify(G.law); const o = { loc: !!G.lawLoc, b: G.law.bounty, n: s.length }; reset(far.x, far.y); return o; });
      t.ok(r.loc && r.b === 0 && r.n < 900, 'kayıt', r);
    });
  },
};
