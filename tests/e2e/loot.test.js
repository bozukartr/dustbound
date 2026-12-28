'use strict';
/* Cepten çıkanlar (js/loot.js) ve soldaki kazanım bildirimi (js/ui.js gain) */
module.exports = {
  name: 'Cepten çıkanlar ve kazanım bildirimi',
  async run(t) {
    const p = await t.newGame();

    await t.step('tablodaki her eşya var; yeni eşyaların adı, açıklaması, İngilizcesi ve alıcısı var', async () => {
      const r = await p.evaluate(() => {
        const ids = new Set(LOOT.DEAD); for (const k in LOOT) if (LOOT[k] && typeof LOOT[k] === 'object' && !Array.isArray(LOOT[k])) for (const id in LOOT[k]) ids.add(id);
        const no = [...ids, ...LOOT.PAPER].filter(id => !ITEMS[id]), own = Object.keys(ITEMS).filter(id => ITEMS[id].c === 'trinket'), sell = own.filter(id => !(G.sellPrice(id, 'general') > 0 && G.sellPrice(id, 'fence') > 0));
        return { n: ids.size, no, own: own.length, bare: [...ids].filter(id => !ITEMS[id].n || (ITEMS[id].c === 'trinket' && !ITEMS[id].d)), sell, cat: ITEM_CATS.some(c => c.id === 'trinket') && BAG_CATS.some(c => c && c.includes('trinket')) };
      });
      t.eq(r.no, [], 'olmayan eşya yok'); t.eq(r.bare, [], 'adsız, açıklamasız yok'); t.eq(r.sell, [], 'hepsi satılabiliyor'); t.ok(r.own >= 15 && r.n >= 70, 'eşya sayısı', r); t.ok(r.cat, 'çantada sekmesi var');
    });

    await t.step('çeşit: aynı cepten iki aynı eşya çıkmaz, kişi türüne göre değişir, değeri ölçülü', async () => {
      const r = await p.evaluate(() => {
        const mk = (o) => Object.assign({ dead: true, sex: 'm', look: {} }, o), W = { kadin: mk({ role: 'town', sex: 'f' }), erkek: mk({ role: 'town' }), haydut: mk({ role: 'bandit' }), kanun: mk({ role: 'law' }), madenci: mk({ role: 'town', res: { occ: 'miner' } }), papaz: mk({ role: 'town', res: { occ: 'keeper', work: { type: 'church' } } }), asker: mk({ role: 'law', post: { C: { k: 'fort' } } }) };
        G.player.inv = {}; const out = {}, all = new Set();
        for (const k in W) {
          const c = {}; let v = 0, none = 0, dup = 0, n = 0; const N = 3000;
          for (let i = 0; i < N; i++) { const L = G.pockets(W[k]); if (new Set(L).size !== L.length) dup++; if (!L.length) none++; n += L.length; for (const id of L) { c[id] = (c[id] || 0) + 1 / N; v += ITEMS[id].p; all.add(id); } }
          out[k] = { v: v / N, none: none / N, n: n / N, dup, kinds: Object.keys(c).length, c };
        }
        return { out, all: all.size };
      });
      const O = r.out;
      t.ok(r.all >= 55, 'toplam çeşit', r.all);
      for (const k in O) { const q = O[k]; t.eq(q.dup, 0, k + ': yinelenen yok'); t.ok(q.kinds >= 28, k + ': çeşit', q.kinds); t.ok(q.v > 0.8 && q.v < 2.8, k + ': ortalama değer', q.v); t.ok(q.none > 0.06 && q.none < 0.15 && q.n > 1.4 && q.n < 2, k + ': parça sayısı', [q.none, q.n]); }
      const more = (id, a, b, m) => t.ok((O[a].c[id] || 0) > m * (O[b].c[id] || 0.004), `${id}: ${a} > ${b}`, [O[a].c[id], O[b].c[id]]);
      more('prayer_book', 'papaz', 'erkek', 3); more('lawman_badge', 'kanun', 'erkek', 5); more('hairpin', 'kadin', 'erkek', 5); more('card_deck', 'haydut', 'papaz', 1.8); more('sardines', 'madenci', 'erkek', 1.8); more('hardtack', 'asker', 'kadin', 2);
    });

    await t.step('çürüyende yiyecek, kemikte kâğıt yok; soyulan altın dişini vermez; çantada yeri olmayan cepte kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, b = { dead: true, role: 'bandit', sex: 'm', look: {} }, keys = (o, live) => Object.keys(G.lootTable(Object.assign({}, b, o), live)); P.inv = {};
        const fresh = keys({}), rot = keys({ rot: REM.STAGE[0] + 0.01 }), bone = keys({ rot: REM.STAGE[2] + 0.01 }), live = keys({ dead: false }, true);
        P.inv = { matches: P.cap('matches') }; const full = keys({}); P.inv = {};
        return { fresh: fresh.includes('bread') && fresh.includes('gold_tooth') && fresh.includes('old_photo'), rot: rot.filter(id => ITEMS[id].c === 'food' && !/whiskey|cognac/.test(id)), rotP: rot.includes('old_photo'), bone: bone.filter(id => LOOT.PAPER.includes(id)), boneN: bone.length, live: live.includes('gold_tooth'), full: full.includes('matches') };
      });
      t.eq(r, { fresh: true, rot: [], rotP: true, bone: [], boneN: r.boneN, live: false, full: false }, 'cebin hâli'); t.ok(r.boneN > 8, 'kemikte de bir şeyler kalır', r.boneN);
    });

    await t.step('ceset, baygın ve soygun aynı tablodan; ölünün kim olduğu kayda geçiyor', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, mr = Math.random, out = {}, sum = () => Object.values(P.inv).reduce((a, b) => a + b, 0);
        const mk = (role, o) => { const e = new NPC(P.x + 20, P.y, role, Object.assign({ money: 0 }, o)); e.weapon = null; e.look = Object.assign({}, e.look, { mask: null }); return e; };
        let u = 0.5; Math.random = () => (u = (u * 16807 + 0.137) % 1);
        try {
          for (const [k, fn] of [['ceset', e => { e.dead = true; G.lootBody(e); }], ['baygın', e => { e.state = 'downed'; G.searchNpc(e); }], ['soygun', e => { G.robNpc(e); }]]) { let n = 0; for (let i = 0; i < 30; i++) { P.inv = {}; const e = mk('bandit'); fn(e); n += sum(); } out[k] = n; }
        } finally { Math.random = mr; }
        const m = mk('town'); m.res = { occ: 'miner' }; m.dead = true; m.rot = 0; const back = G.remUnpack(JSON.parse(JSON.stringify(G.remPack(m))));
        out.who = [G.lootWho(m).includes('miner'), back.res === undefined && G.lootWho(back).includes('miner')]; P.inv = {}; return out;
      });
      t.ok(r.ceset > 25 && r['baygın'] > 25 && r.soygun > 6 && r.soygun < 28, 'üçünde de eşya çıkıyor', r); t.eq(r.who, [true, true], 'kayıttan dönen ölü hâlâ madenci');
    });

    await t.step('bildirim: eşya kendi çizimiyle; aynısı gelince sayısı artıyor, para toplanıyor; giriş ve çıkış çok kısa', async () => {
      const r = await p.evaluate(async () => {
        const wait = (ms) => new Promise(q => setTimeout(q, ms)), F = document.querySelector('#feed'); for (const f of UI.feedItems) f.e.remove(); UI.feedItems.length = 0; UI._gnT = 0;
        const P = G.player; P.inv = {}; P.addItem('pipe'); P.addItem('cameo'); P.addItem('pipe'); G.earn(1.25, Tr('Ceset')); G.earn(0.5, Tr('Ceset')); UI.gainAmmo('pistol', 4);
        const A = F.getAnimations({ subtree: true }).map(a => a.effect.getComputedTiming()), end = Math.max(...A.map(x => x.endTime)), one = Math.max(...F.firstChild.getAnimations({ subtree: true }).map(a => a.effect.getComputedTiming().endTime));
        await wait(350);
        const cs = getComputedStyle(F.querySelector('.fg-i')), box = [cs.backgroundColor, cs.backgroundImage, cs.boxShadow];
        const rows = [...F.children].map(e => [e.className.trim(), (e.querySelector('b') || {}).textContent || '', e.querySelector('i').textContent, !!e.querySelector('.fg-i .ic')]);
        const life = Math.max(...UI.feedItems.map(f => f.t)), t0 = performance.now(); while (F.children.length && performance.now() - t0 < 12000) await wait(40);   // makine yüklüyken kareler seyrek: süre oyunun sayacından
        return { rows, end, one, life, out: GAIN.OUT, n: UI.feedItems.length, box, pipe: ITEMS.pipe.n, cameo: ITEMS.cameo.n, am: AMMO.pistol.n, money: '+' + fmtMoney(1.75) };
      });
      t.eq(r.rows, [['fg', r.pipe, '×2', true], ['fg rare', r.cameo, '', true], ['fg money', '', r.money, true], ['fg', r.am, '+4', true]], 'satırlar');
      t.ok(r.one <= 180, 'bir satırın girişi, ms', r.one); t.eq(r.box, ['rgba(0, 0, 0, 0)', 'none', 'none'], 'çizimin kutusu, çerçevesi yok'); t.ok(r.end <= 420, 'dördü birden ms', r.end); t.ok(r.life < 2.7 && r.out <= 0.15 && r.n === 0, 'kısa süre durup kendiliğinden kalkıyor', [r.life, r.n]);
    });

    await t.step('kısa ekranda satır yarım kesilmiyor: yer kalmayınca en eskisi bütünüyle çıkıyor', async () => {
      const v = p.viewportSize(); await p.setViewportSize({ width: 1280, height: 640 }); await t.sleep(400);
      const r = await p.evaluate(async () => {
        for (const f of UI.feedItems) f.e.remove(); UI.feedItems.length = 0; for (const id of ['pipe', 'cameo', 'spurs', 'old_photo', 'sardines', 'straight_razor', 'horn_comb']) G.player.addItem(id); UI.feed('deneme');
        await new Promise(k => setTimeout(k, 500)); const F = document.querySelector('#feed'), a = F.getBoundingClientRect(), L = [...F.children].map(e => e.getBoundingClientRect()); return { n: L.length, over: L.filter(b => b.top < a.top - 1.5 || b.bottom > a.bottom + 1.5).length, last: F.lastChild.textContent };
      });
      await p.setViewportSize(v); t.ok(r.n >= 2 && r.n < 8 && r.over === 0 && r.last === 'deneme', 'görünen satırlar bütün', r);
    });

    await t.step('telefonda: radarın altında en çok dört küçük satır, çubuğa değmiyor; deftere sessizce geçiyor', async () => {
      const q = await t.newGame({ touch: true, viewport: { width: 844, height: 390 } });
      await q.touchscreen.tap(420, 120); await q.waitForTimeout(400);
      const r = await q.evaluate(async () => {
        for (const f of UI.feedItems) f.e.remove(); UI.feedItems.length = 0; const P = G.player, u = MobileNotes.unread, n = MobileNotes.items.length; P.inv = {}; MobileNotes.preview = null;
        for (const id of ['pipe', 'cameo', 'spurs', 'old_photo', 'sardines']) P.addItem(id);
        await new Promise(k => setTimeout(k, 420)); const B = [...document.querySelectorAll('#feed .fg')].map(e => e.getBoundingClientRect());
        const st = document.querySelector('.tstick, #tstick, [data-tb="stick"]'), sb = st && st.getBoundingClientRect(), rb = document.querySelector('#hud-bl').getBoundingClientRect();
        return { dev: Input.device, rows: B.length, h: Math.max(...B.map(b => b.height)), top: Math.min(...B.map(b => b.top)), bottom: Math.max(...B.map(b => b.bottom)), stick: sb ? sb.top : 1e9, radar: rb.bottom, notes: MobileNotes.items.length - n, un: MobileNotes.unread - u, prev: !!MobileNotes.preview };
      });
      t.eq([r.dev, r.rows, r.notes, r.un, r.prev], ['touch', 4, 5, 0, false], 'satır ve defter'); t.ok(r.h <= 30 && r.top >= r.radar - 14 && r.bottom < 245, 'yer', r);
    });
  },
};
