'use strict';
/* Arabaya yük: kendi yük arabası dışında, sürücüsü olmayan (ele geçirilmiş ya da başından ayrılınmış) yük ve posta
   arabalarının arkasına da eşya, insan ve hayvan konur. Omza sığmayan iri hayvan doğrudan arabaya çekilir. Yük indirilir,
   teslim edilir, kayda girer; sürücü geri gelirse yükü indirir. */
module.exports = {
  name: 'Arabaya yük: posta arabasının arka bagajı, insan, hayvan, eşya',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9; G.trafficTick = () => {};
      window.WLT = {
        wagon(stage, o = {}) {
          for (const e of G.ents) if (e.kind === 'wagon' && e !== G.myWagon) e.remove = true;
          const s = TH.openSpot(undefined, undefined, 90) || TH.openSpot(undefined, undefined, 60); TH.goto(s[0], s[1]); TH.clearNpcs();
          const w = new Wagon(null, 0, 1, stage, { x: s[0] + 40, y: s[1], ang: 0 }); w.driver = null; w.owner = 'player'; Object.assign(w, o); G.addEnt(w); WLT.w = w;
          WLT.tail(w); return w;
        },
        tail(w) { const P = G.player; P.x = w.bx - Math.cos(w.bang) * 34; P.y = w.by - Math.sin(w.bang) * 34; P.ang = w.bang; },
        npc(dead) { const n = new NPC(G.player.x, G.player.y, 'bandit', { name: 'Kel Bob' }); if (dead) { n.dead = true; n.hp = 0; n.state = 'dead'; } else { n.state = 'tied'; n.tieT = 120; } n.looted = true; return n; },
        ani(type, tied) { const a = new Animal(G.player.x, G.player.y, type); if (tied) { a.state = 'tied'; a.tieT = 150; } else { a.dead = true; a.hp = 0; a.state = 'dead'; } return a; },
        load(re = /Arabaya Yükle/) { return TH.act(re); },
        st(w = WLT.w) { return { used: G.wagonUsed(w), cap: G.wagonCap(w), crates: w.crates.slice(), load: w.load.map(e => e.kind + (e.type ? ':' + e.type : '') + (e.dead ? '' : ':canlı')) }; },
      };
    });

    await t.step('Posta arabasının arkasında: sandık, bağlı kişi, ceset, post, leş ve bağlı hayvan yüklenir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.wagon(true), g = Object.keys(GOODS)[0], out = [];
        for (const mk of [() => new Crate(P.x, P.y, g), () => WLT.npc(false), () => WLT.npc(true), () => new Pelt(P.x, P.y, 'deer_hide', 1), () => WLT.ani('deer'), () => WLT.ani('coyote', true)]) {
          P.carry = mk(); const a = TH.actions().find(n => /Arabaya Yükle/.test(n)); WLT.load(); out.push([a, !P.carry]);
        }
        P.carry = WLT.npc(true); TH.feeds.length = 0; WLT.load(); const full = !!P.carry && TH.feeds.join();
        P.carry = null;
        return { out, st: WLT.st(w), full };
      });
      t.ok(r.out.every((q, k) => q[0] === `Arabaya Yükle (${k}/6)` && q[1]), 'her tür yük arkasına konur', r.out);
      t.ok(r.st.used === 6 && r.st.crates.length === 1 && r.st.load.length === 5 && /npc:canlı/.test(r.st.load.join()) && /coyote:canlı/.test(r.st.load.join()), 'yükler arabada', r.st);
      t.ok(/dolu/.test(r.full), 'altı yer dolunca almaz', r.full);
    });
    await t.step('Yüklü arabaya yaklaşınca indirme seçenekleri; indirilen omza gelir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.w; WLT.tail(w);
        const acts = TH.actions(), ok = TH.act(/İndir: Kel Bob \(bağlı\)/), c = P.carry && P.carry.kind + ':' + P.carry.state; P.carry = null;
        const ok2 = TH.act(new RegExp('İndir: ' + GOODS[w.crates[0]].n)); const c2 = P.carry && P.carry.kind; P.carry = null;
        return { acts, ok, c, ok2, c2, st: WLT.st(w) };
      });
      t.ok(r.acts.includes('Arabayı Sür') && r.acts.filter(n => /^İndir/.test(n)).length === 6, 'sür ve altı indirme', r.acts);
      t.ok(r.ok && r.c === 'npc:tied' && r.ok2 && r.c2 === 'crate' && r.st.used === 4, 'kişi ve sandık omza alınır', r);
    });
    await t.step('Omza sığmayan iri hayvan arabanın yanındaysa doğrudan yüklenir, indirilince yere iner', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.wagon(false), b = WLT.ani('bison'); b.x = P.x; b.y = P.y + 6; G.addEnt(b);
        const it = G.findInteraction(), alt = it.alt && it.alt.n; it.alt.fn();
        const st = WLT.st(w), inWorld = G.ents.includes(b); WLT.tail(w);
        const ok = TH.act(/İndir: Bizon/), down = G.ents.includes(b), behind = b.x < w.bx - 20;
        const far = WLT.ani('bison'); far.x = P.x - 90; far.y = P.y; b.remove = true; G.ents = G.ents.filter(e => e !== b); G.addEnt(far); P.x = far.x; P.y = far.y + 6;
        const it2 = G.findInteraction(); far.remove = true;
        return { alt, st, inWorld, ok, down, behind, carry: !!P.carry, farAlt: it2 && it2.alt && it2.alt.n };
      });
      t.ok(r.alt === 'Arabaya Yükle (0/8)' && r.st.used === 2 && !r.inWorld, 'bizon iki yer kaplar', r);
      t.ok(r.ok && r.down && r.behind && !r.carry, 'arabanın arkasına iner, omza çıkmaz', r);
      t.ok(!r.farAlt, 'araba uzaktaysa omza da alınamaz', r);
    });
    await t.step('Omuzda yükle arabaya binilince yük arkaya geçer; sürücülü ve nakliyeci arabasına yüklenmez', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.wagon(true); P.carry = WLT.npc(true); P.mount(w, true); P.mountAnim = null;
        const rode = P.riding === w && !P.carry && w.load.length === 1; P.dismount(); P.mountAnim = null;
        const no = [];
        for (const o of [{ driver: { look: randomLook('m'), name: 'A' } }, { hauler: {} }, { motor: 'car' }]) { const q = WLT.wagon(true, o); P.carry = WLT.npc(true); no.push(!!G.wagonReach(P.x, P.y)); P.carry = null; q.remove = true; }
        return { rode, no };
      });
      t.ok(r.rode, 'binerken arkaya yüklenir', r);
      t.ok(r.no.every(q => !q), 'sürücülü, nakliyeci, otomobil: yok', r.no);
    });
    await t.step('Şerife ve dükkâna arabadan teslim; ödüllü arabadayken yeniden doğmaz', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.wagon(true), b = G.world.buildings.find(q => q.type === 'sheriff' && !q.shut), n = WLT.npc(false);
        G.activeBounty = { id: 'zz', name: 'Kel Bob', reward: 40, status: null, x: 0, y: 0 }; n.bountyId = 'zz'; w.load.push(n);
        const all = G.carriedAll().some(it => it.e === n && it.h === w); G.noteBountyState(); const st = G.activeBounty.status;
        w.x = b.door.x + 20; w.y = b.door.y + 26; w.bx = undefined; w.trail(true); P.mount(w, true); P.mountAnim = null; P.x = w.x; P.y = w.y;
        const acts = TH.actions(), m0 = P.money, ok = TH.act(/Şerife Teslim Et/), paid = P.money - m0; P.dismount(); P.mountAnim = null;
        return { all, st, acts, ok, paid, left: w.load.length, bounty: G.activeBounty };
      });
      t.ok(r.all && r.st === 'carried', 'taşınan sayılır', r);
      t.ok(r.ok && r.paid === 40 && r.left === 0 && !r.bounty, 'araba üstünden teslim', r);
    });
    await t.step('Kayıt: sürdüğün posta arabası ve arkasındaki yükler yerinde kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = WLT.wagon(true), g = Object.keys(GOODS)[0]; w.crates.push(g, g); w.load.push(WLT.npc(false), WLT.ani('coyote', true), WLT.ani('bison'));
        P.mount(w, true); P.mountAnim = null; const x = Math.round(w.x), hx = Math.round(G.horse.x);
        G.saveGame();
        const d = JSON.parse(Platform.get(slotKey(G.slot, 'manual')));
        return { x, hx, b: d.world.ents.filter(e => e.k === 'wagon').map(e => ({ c: e.crates, l: e.load && e.load.length, rid: e.rid })), riding: d.player.riding };
      }).catch(e => ({ err: e.message }));
      t.ok(!r.err && r.b.length === 1 && r.b[0].c.length === 2 && r.b[0].l === 3 && r.b[0].rid === 1 && r.riding === 2, 'kayıtta', r);
      const q = await p.evaluate(async () => {
        await G.loadGame(G.slot, 'manual'); UI.closeAll(); if (G.state !== 'play') G.startPlay();
        const P = G.player, w = P.riding;
        return { kind: w && w.kind, stage: w && w.stage, st: w && w.kind === 'wagon' ? WLT.st(w) : null, at: w && [Math.round(w.x), Math.round(P.x)], horse: !!G.horse && !G.horse.rider };
      }).catch(e => ({ err: e.message }));
      t.ok(q.kind === 'wagon' && q.stage && q.st.crates.length === 2 && q.st.load.join() === 'npc:canlı,animal:coyote:canlı,animal:bison' && q.horse, 'yüklenince araba, yükler ve koltuk yerinde', q);
    });
    await t.step('Sürücü geri gelince yükler arkaya, yere iner', async () => {
      const r = await p.evaluate(() => {
        const P = G.player; if (P.riding) { P.dismount(); P.mountAnim = null; }
        const w = WLT.wagon(false), g = Object.keys(GOODS)[0]; w.crates.push(g); w.load.push(WLT.npc(true)); const n0 = G.ents.filter(e => e.kind === 'crate').length;
        const k = G.wagonDump(w), body = G.ents.find(e => e.kind === 'npc' && e.dead && e.name === 'Kel Bob');
        return { k, used: G.wagonUsed(w), crate: G.ents.filter(e => e.kind === 'crate').length - n0, body: !!body && body.x < w.bx };
      });
      t.ok(r.k === 2 && r.used === 0 && r.crate === 1 && r.body, 'yük yerde', r);
    });
  },
};
