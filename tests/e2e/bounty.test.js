'use strict';
/* Süren ödül avından vazgeçme (js/carry.js bountyDrop): günlükten ve ilan panosundan; ilan panoya döner, işaret ve hedef silinir, aranan
   sıradan haydut olur; ödülü bekleyen av bırakılmaz */
module.exports = {
  name: 'Ödül avını bırakma', timeout: 120000,
  async run(t) {
    const p = await t.newGame(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.frame = () => {}; });
    await t.step('panodan alınan iş panodan bırakılır; ilan geri gelir, haritadaki hedef silinir, başka iş alınabilir', async () => {
      const r = await p.evaluate(() => {
        const out = {}, L = () => TH.menuLabels(); UI.openBountyBoard(); const n = G.bounties.length, ad = G.bounties[0].name; TH.clickItem(new RegExp(ad)); out.al = [G.activeBounty.name === ad, G.bounties.length === n - 1, !!G.waypoint]; out.birak = L().includes('Bu İşi Bırak');
        TH.clickItem(/Bu İşi Bırak/); out.son = [G.activeBounty === null, G.bounties.length === n, G.bounties.some(b => b.name === ad && b.spawned === undefined), !G.waypoint, !L().includes('Bu İşi Bırak')];
        const ad2 = G.bounties[1].name; TH.clickItem(new RegExp(ad2)); out.yeni = G.activeBounty.name === ad2; UI.closeAll(); return out;
      });
      t.eq(r, { al: [true, true, true], birak: true, son: [true, true, true, true, true], yeni: true }, 'pano');
    });
    await t.step('günlükten iptal: çevredeki aranan sıradan haydut olur, kimse sonsuza dek kalmaz; oyuncunun başka hedefi durur', async () => {
      const r = await p.evaluate(() => {
        const out = {}, B = G.activeBounty; TH.goto(B.x + 300, B.y); B.spawned = false; G.spawnTick(); const h = G.ents.filter(e => e.camp === 'b' + B.id); out.dogdu = h.length > 1 && h.some(e => e.bountyId === B.id);
        const w = [G.player.x + 500, G.player.y]; G.setWaypoint(w[0], w[1]); UI.openJournal(); const b = [...document.querySelectorAll('[data-job][data-no]')]; out.dugme = b.length; if (b[0]) b[0].click(); UI.closeAll();
        out.son = [G.activeBounty === null, h.every(e => !e.keep && !e.bountyId && e.role === 'bandit'), !!G.waypoint && G.waypoint.x === w[0]]; const e = h[0]; out.deger = G.wantedValue(e); return out;
      });
      t.eq(r, { dogdu: true, dugme: 1, son: [true, true, true], deger: 5 }, 'günlük');
    });
    await t.step('etkisiz hâle getirilip ödülü bekleyen av bırakılmaz; suç işleyip kaçanın ilanı yeniden asılabilir', async () => {
      const r = await p.evaluate(() => {
        const out = {}; G.activeBounty = { id: 'b99', name: 'X', x: 1, y: 1, reward: 10, done: true }; out.done = [G.bountyDrop(), !!G.activeBounty, UI.jobList().some(j => j.no)];
        G.ncr.w.push({ id: 'z1', nm: 'Y', on: 1, k: 'steal' }); G.activeBounty = { id: 'b98', nc: 'z1', name: 'Y', x: 1, y: 1, reward: 10, done: false }; G.bounties = null; G.bountyDrop(); out.nc = G.ncr.w.find(q => q.id === 'z1').on; return out;
      });
      t.eq(r, { done: [false, true, false], nc: 0 }, 'kurallar'); t.eq(errs, [], 'sayfa hatası yok');
    });
  },
};
