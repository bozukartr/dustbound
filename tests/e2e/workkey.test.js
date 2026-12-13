'use strict';
/* İş tuşu (Q): basılı tutulan işler (deri yüzme, bağlama...) Q'dadır; E'de dokunulan eylemler, omuza alma ve yerden
   toplama (ot, mantar; E basılı tutulur) kalır. Yalnız işi olan hedefte E'ye basınca iş tuşu hatırlatılır. Odak Alt'a
   geçti; iş tuşundan önceki kayıtta Odak'ın Q ataması Alt'a taşınır (başka tuşa alınmışsa dokunulmaz) */
module.exports = {
  name: 'İş tuşu (Q) ve Odak (Alt)',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      window.WK = {
        // her adım başka bir açık yerde: önceki adımdan kalan post, leş ya da omuzdaki yük istemi çalmasın
        spot() {
          const P = G.player;
          if (P.carry) G.dropCarry();
          for (const e of G.ents) if (e.kind === 'pelt' || e.kind === 'crate' || (e.kind === 'animal' && e.dead)) e.remove = true;
          WK.k = (WK.k || 0) + 1;
          const s = TH.openSpot(P.x + 500 * WK.k, P.y + 260); TH.goto(s[0], s[1]); TH.clearNpcs(); P.ang = 0; P.aiming = false;
          // Testteki leşin hemen altında rastgele bir ot, etkileşimi devralmasın.
          const w = G.world;
          for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
            const i = ((P.y>>4)+dy)*WW + (P.x>>4)+dx;
            if (HARVEST[w.obj[i]]) w.obj[i] = 0;
          }
          if (G.horse) { G.horse.x = P.x + 1500; G.horse.y = P.y + 1500; }   // at uzakta: istemi çalmasın
          return P;
        },
        lines() { return [...document.querySelectorAll('#prompts .prompt')].map(e => e.textContent.trim()); },
        deer() { const P = WK.spot(), a = new Animal(P.x + 14, P.y, 'deer'); G.addEnt(a); a.hurt(9999, 'player', 'gun'); return a; },
      };
    });
    const until = (fn, arg, ms = 8000) => p.waitForFunction(fn, arg, { timeout: ms }).catch(() => {});

    await t.step('leşte istem E Omzuna Al ve Q Derisini Yüz (basılı tut); Q basılı tutunca deri yüzülür', async () => {
      await p.evaluate(() => { window.DEER = WK.deer(); });
      await until(() => { const it = UI.curInteract; return !!(it && it.actions.some(a => a.n === 'Derisini Yüz')); });
      await t.sleep(200);
      const lines = await p.evaluate(() => WK.lines());
      t.ok(lines.some(l => /^E\s*Omzuna Al$/.test(l)) && lines.some(l => /^Q\s*Derisini Yüz \(basılı tut\)$/.test(l)), 'istem', lines);
      t.ok(!lines.some(l => /Seçenekler/.test(l)), 'iki eylem de doğrudan: seçenekler satırı yok', lines);
      // basılı tutma oyun saatiyle dolar: yük altında daha uzun sürebilir, yüzülene dek (en çok 8 sn) basılı tutulur
      await p.keyboard.down('KeyQ');
      try { await until(() => DEER.skinned); } finally { await p.keyboard.up('KeyQ'); }
      // geyik postu büyüktür: yüzülünce omza alınır (leşin kendisi değil)
      t.ok(await p.evaluate(() => !!DEER.skinned && G.player.carry !== DEER), 'Q ile deri yüzüldü, leş omza alınmadı');
    });

    await t.step('E ile leş omuza alınır; E basılı tutmak deri yüzmez', async () => {
      await p.evaluate(() => { window.DEER2 = WK.deer(); });
      await until(() => { const it = UI.curInteract; return !!(it && it.alt && it.alt.n === 'Omzuna Al'); });
      await p.keyboard.press('KeyX'); await until(() => UI.isModal());
      const held = await p.evaluate(() => ({ skinned: !!DEER2.skinned, menu: TH.menuLabels() }));
      t.ok(!held.skinned && held.menu.includes('Omzuna Al') && held.menu.includes('Derisini Yüz'), 'X ile seçenekler açılır, deri yüzülmez', held);
      await p.evaluate(() => UI.closeAll());
      await until(() => !!UI.curInteract && !UI.isModal());
      await p.keyboard.down('KeyE');
      await until(() => G.player.carry === DEER2);
      await t.sleep(600);
      t.ok(await p.evaluate(() => !UI.isModal()), 'E basılıyken menü açılmaz');
      await p.keyboard.up('KeyE');
      const r = await p.evaluate(() => ({ carry: G.player.carry === DEER2, skinned: !!DEER2.skinned }));
      t.ok(r.carry && !r.skinned, 'E ile omuzda, derisi yüzülmedi', r);
      await p.evaluate(() => G.dropCarry());
    });

    await t.step('yalnız işi olan hedef (kementli haydut): istemde yalnız Q Bağla; E hatırlatır, Q bağlar', async () => {
      await p.evaluate(() => {
        const P = WK.spot(); if (!P.weapons.has('lasso')) P.giveWeapon('lasso', true); P.weapon = 'lasso';
        const n = window.LZ = new NPC(P.x + 14, P.y, 'bandit', { sex: 'm', hostile: true }); n.aggro = false; n.state = 'idle'; n.t = 99; G.addEnt(n);
        G.lassoHit(n); TH.feeds.length = 0;
      });
      await until(() => { const it = UI.curInteract; return !!(it && it.actions[0] && it.actions[0].n === 'Bağla'); });
      await t.sleep(200);
      const lines = await p.evaluate(() => WK.lines());
      t.ok(!lines.some(l => /^E/.test(l)) && lines.some(l => /^Q\s*Bağla \(basılı tut\)$/.test(l)), 'istemde yalnız Q Bağla', lines);
      await p.keyboard.press('KeyE'); await t.sleep(300);
      const r = await p.evaluate(() => ({ state: LZ.state, feeds: TH.feeds.slice() }));
      t.ok(r.state === 'lassoed' && r.feeds.some(f => /basılı tut/.test(f) && /Bağla/.test(f)), 'E bağlamaz, iş tuşu hatırlatılır', r);
      await p.keyboard.down('KeyQ');
      try { await until(() => LZ.state === 'tied'); } finally { await p.keyboard.up('KeyQ'); }
      t.eq(await p.evaluate(() => LZ.state), 'tied', 'Q ile bağlandı');
      await p.evaluate(() => { G.player.weapon = 'fists'; TH.clearNpcs(); });
    });

    await t.step('ot toplama E\'de basılı tutulur; Q toplamaz', async () => {
      await p.evaluate(() => {
        const P = WK.spot(), W = G.world, tx = (P.x + 12) >> 4, ty = P.y >> 4, i = window.HI = ty * WW + tx;
        W.obj[i] = O.SAGE; W.harvested.delete(i); W.invalidateChunkAt(tx * 16, ty * 16);
        window.SG0 = P.count('sage');
      });
      await until(() => { const it = UI.curInteract; return !!(it && it.actions.some(a => /Adaçayı/.test(a.n))); });
      await t.sleep(200);
      const lines = await p.evaluate(() => WK.lines());
      t.ok(lines.some(l => /^E\s*Adaçayı Topla \(basılı tut\)$/.test(l)) && !lines.some(l => /^Q/.test(l)), 'istemde E ile toplama', lines);
      await p.keyboard.down('KeyQ'); await t.sleep(1500); await p.keyboard.up('KeyQ'); await t.sleep(200);
      t.eq(await p.evaluate(() => G.player.count('sage') - SG0), 0, 'Q ile toplanmadı');
      await p.keyboard.down('KeyE');
      try { await until(() => G.player.count('sage') > SG0); } finally { await p.keyboard.up('KeyE'); }
      t.ok(await p.evaluate(() => G.player.count('sage') > SG0), 'E basılı tutunca toplandı');
    });

    await t.step('tuşlar: iş Q, Odak Alt; eski kayıtta Odak\'ın Q ataması Alt\'a taşınır, kolda iş Odak\'ın tuşunda', async () => {
      const r = await p.evaluate(() => {
        const cur = JSON.parse(JSON.stringify(Input.binds)), out = {};
        out.def = { work: Input.binds.kb.work[0], de: Input.binds.kb.deadeye[0], padW: Input.binds.pad.work, padD: Input.binds.pad.deadeye };
        // iş tuşundan önceki kayıt: work yok, Odak Q'da
        const old = JSON.parse(JSON.stringify(cur)); delete old.kb.work; delete old.pad.work; old.kb.deadeye = ['KeyQ']; old.pad.deadeye = PS.L3; old.pad.crouch = PS.R3;
        Input.setBinds(old); out.mig = { work: Input.binds.kb.work[0], de: Input.binds.kb.deadeye[0], padW: Input.binds.pad.work };
        // Odak başka tuşa alınmışsa dokunulmaz
        const own = JSON.parse(JSON.stringify(old)); own.kb.deadeye = ['KeyZ'];
        Input.setBinds(own); out.own = { work: Input.binds.kb.work[0], de: Input.binds.kb.deadeye[0] };
        // Q başka bir eylemdeyse iş tuşsuz kalır
        const taken = JSON.parse(JSON.stringify(own)); taken.kb.lantern = ['KeyQ'];
        Input.setBinds(taken); out.taken = { work: Input.binds.kb.work[0], lantern: Input.binds.kb.lantern[0] };
        Input.setBinds(cur);
        out.glyph = [Input.kbGlyph(Input.binds.kb.work[0]), Input.kbGlyph(Input.binds.kb.deadeye[0])].map(h => h.replace(/<[^>]*>/g, ''));
        return out;
      });
      t.eq(r.def, { work: 'KeyQ', de: 'AltLeft', padW: 11, padD: 11 }, 'varsayılan: iş Q, Odak Alt; kolda ikisi R3');
      t.eq(r.mig, { work: 'KeyQ', de: 'AltLeft', padW: 10 }, 'eski kayıt: Odak Alt\'a, iş Q; kolda iş Odak\'ın tuşunda');
      t.eq(r.own, { work: 'KeyQ', de: 'KeyZ' }, 'Odak başka tuştaysa dokunulmaz');
      t.eq(r.taken, { work: null, lantern: 'KeyQ' }, 'Q başka eylemdeyse iş tuşsuz');
      t.eq(r.glyph, ['Q', 'Alt'], 'tuş simgeleri');
    });
  },
};
