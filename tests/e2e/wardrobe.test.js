'use strict';
/* Gardırop (js/wardrobe.js): bez maskeler, gömlek/pantolon/etek/boyun, desenler, kasabalıların giyimi */
module.exports = {
  name: 'Gardırop: maskeler, giysiler, kasabalıların giyimi', timeout: 110000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; });
    await t.step('yeni giysilerin simgesi var, bir yerde satılır; bezlerin çeşidi tabloda', async () => {
      const r = await p.evaluate(() => { const W = Object.keys(ITEMS).filter(k => ITEMS[k].c === 'clothing'), sold = new Set(Object.values(SHOPS).flatMap(s => s.sell || [])), art = new Set(ICON_ART.item.ids);
        return { n: W.length, wear: W.filter(k => ITEMS[k].wear).length, mask: W.filter(k => ITEMS[k].mask).length, noArt: W.filter(k => !art.has(k)), unsold: W.filter(k => !sold.has(k) && !ITEMS[k].made), badV: W.filter(k => ITEMS[k].mask && !MASKV[maskV(k)]), badHat: W.filter(k => ITEMS[k].hat && !LOOKS.hatShape[ITEMS[k].hat]) }; });
      t.ok(r.n >= 58 && r.wear >= 18 && r.mask >= 12, 'sayılar', r); t.eq([r.noArt, r.unsold, r.badV, r.badHat], [[], [], [], []], 'eksik yok');
    });
    await t.step('giyilen gömlek, pantolon ve fular görünür; palto üstüne gelir; kayıtta kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; P.coat = null; P.wear = {}; P._lk = null; const L0 = P.lookNow(); o.base = [L0.outfit, L0.skirt | 0];
        for (const id of ['shirt_plaid', 'pants_overall', 'pants_jean', 'neck_red', 'skirt_plain', 'coat_frock', 'coat_serape']) P.addItem(id, 1, true);
        G.consume('shirt_plaid'); let L = P.lookNow(); o.shirt = [L.outfit, L.sp, L.shirt]; G.consume('pants_overall'); o.over = P.lookNow().outfit; G.consume('pants_jean'); L = P.lookNow(); o.jean = [L.pants, L.outfit, L.overall]; G.consume('neck_red'); o.tie = P.lookNow().tie;
        G.consume('coat_frock'); L = P.lookNow(); o.frock = [L.outfit, L.vestC, L.shirt, L.sp]; G.consume('coat_serape'); L = P.lookNow(); o.serape = [L.outfit, Math.floor(L.cp)]; G.consume('skirt_plain'); o.skirt = P.lookNow().skirt; o.worn = ['shirt_plaid', 'skirt_plain', 'neck_red', 'pants_jean'].map(k => UI.isWorn(k));
        o.save = JSON.parse(JSON.stringify(P.wear)); G.consume('neck_red'); o.off = P.lookNow().tie | 0; P.inv.shirt_plaid = 0; delete P.inv.shirt_plaid; P._lk = null; P.lookNow(); o.gone = P.wear.s; return o;
      });
      t.eq(r.base, ['jacket', 0]); t.eq(r.shirt, ['linen', 12, '#8a2f28'], 'alınan gömlek ceketsiz giyilir', r); t.eq(r.over, 'overall'); t.eq(r.jean.slice(0, 2), ['#34496a', 'linen'], 'kot', r); t.eq(r.tie, 3); t.eq(r.frock, ['frock', '#6a2f2a', '#8a2f28', 12], 'redingot, altında gömlek', r); t.eq(r.serape, ['poncho', 4]); t.eq(r.skirt, 1);
      t.eq(r.worn, [true, true, true, false]); t.eq(r.save, { s: 'shirt_plaid', p: 'skirt_plain', n: 'neck_red' }); t.eq([r.off, r.gone], [0, null], 'çıkarılan ve elden çıkan', r);
    });
    await t.step('kayıt: giyilenler ve maske geri gelir; bilinmeyen eşya kaydı bozmaz', async () => {
      const r = await p.evaluate(async () => { const P = G.player; P.addItem('shirt_dot', 1, true); P.addItem('mask_skull', 1, true); P.wear = { s: 'shirt_dot', p: 'yok_boyle', n: null }; P.coat = 'yok_palto'; G.toggleMask('mask_skull'); G.saveGame(true); const slot = G.slot; await G.loadGame(slot); UI.closeAll(); const Q = G.player, L = Q.lookNow(); return { w: Q.wear, c: Q.coat, m: [L.mask, L.maskV, L.sp], st: G.state }; });
      t.eq(r.w, { s: 'shirt_dot' }); t.eq([r.c, r.m], [null, ['bandana', 5, 3]], 'görünüş', r);
    });
    await t.step('maske: V son takılanı takar, başka bez doğrudan değişir, atkı ısıtır', async () => {
      const r = await p.evaluate(() => { const P = G.player, o = {}; if (P.masked) G.toggleMask(); for (const k of ['mask_blue', 'mask_wool', 'mask_hood']) P.addItem(k, 1, true); G.toggleMask('mask_blue'); o.a = [P.masked, P.lookNow().maskV]; G.toggleMask('mask_wool'); o.b = [P.masked, P.lookNow().maskV]; G.toggleMask(); o.c = P.masked; G.toggleMask(); o.d = P.lookNow().maskV; G.toggleMask('mask_hood'); o.e = P.lookNow().mask; G.toggleMask(); o.warm = ITEMS.mask_wool.warm; return o; });
      t.eq(r, { a: [true, 2], b: [true, 8], c: false, d: 8, e: 'sack', warm: 3 });
    });
    await t.step('kasabalılar: çok kesim, kadınların çoğu etekli; aynı kişi hep aynı giyinir, oyunun zarı harcanmaz', async () => {
      const r = await p.evaluate(() => {
        const o = {}, M = [], F = []; for (let i = 0; i < 160; i++) { M.push(randomLook('m')); F.push(randomLook('f')); } o.cuts = new Set(M.map(l => l.outfit)).size; o.top = Math.max(...Object.values(M.reduce((a, l) => (a[l.outfit] = (a[l.outfit] || 0) + 1, a), {}))) / 160; o.skirt = F.filter(l => l.skirt).length / 160; o.uniq = new Set(M.concat(F).map(l => [l.outfit, l.coat, l.shirt, l.sp | 0, l.cp | 0, l.pants, l.tie | 0, l.skirt | 0].join())).size / 320;
        const a = randomLook('m', new RNG(5)), b = randomLook('m', new RNG(5)); o.same = JSON.stringify(Object.assign({}, a, { coatLen: 0 })) === JSON.stringify(Object.assign({}, b, { coatLen: 0 }));
        let n = 0; const mr = Math.random; Math.random = () => { n++; return mr(); }; dressLook({ sex: 'm', skin: '#f2d3b3', hair: '#1a1410' }); dressRole(randomLook('m', new RNG(9)), 'bandit'); dressOcc(randomLook('f', new RNG(9)), 'keeper', 'bakery'); Math.random = mr; o.dice = n;
        const T = G.world.towns.find(q => q.id === 'harlow'), R = G.residents(T); o.occ = new Set(R.map(q => q.look.outfit)).size; const sm = dressOcc(randomLook('m', new RNG(3)), 'keeper', 'smith'); o.smith = !!sm.apron || sm.outfit;
        o.band = 0; for (let i = 0; i < 80; i++) { const e = new NPC(0, 0, 'bandit', {}); if (e.look.mask) o.band++; } o.law = new NPC(0, 0, 'law', {}).look.badge; return o;
      });
      t.ok(r.cuts >= 7 && r.top < 0.5, 'erkek kesimleri', r); t.ok(r.skirt > 0.7 && r.skirt < 0.97, 'etek', r); t.ok(r.uniq > 0.9, 'giyimler tekil', r); t.ok(r.same, 'kararlı', r); t.ok(r.dice <= 2, 'zar', r); t.ok(r.occ >= 6, 'kasabada kesimler', r); t.ok(r.band > 15 && r.band < 60 && r.law === 1, 'haydutların kimi maskeli, kanun rozetli', r);
    });
    await t.step('hikâyenin insanları ve askerler kendi giysisinde kalır', async () => {
      const r = await p.evaluate(() => { const k = Object.keys(STORY_CAST), a = new NPC(0, 0, 'town', { look: STORY_CAST[k[0]] }); return { same: a.look === STORY_CAST[k[0]], fort: G.cmpLook ? G.cmpLook(Object.values(G.comps || {}).find(c => c.k === 'fort') || { k: 'fort', D: { look: { outfit: 'cavalry', coat: '#2a3a58' } } }, 'x') : null }; });
      t.ok(r.same && (!r.fort || (r.fort.outfit === 'cavalry' && !r.fort.skirt)), 'değişmedi', r);
    });
  },
};
