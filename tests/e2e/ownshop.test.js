'use strict';
/* Kendi dükkânından alma (js/ownshop.js) ve silah stoku: alışveriş ekranında para gitmez, raftan ya da depodan düşer; stok
   bitince alınmaz; rafta satılan şey geri satılamaz, rafa konur; hizmetler malzeme yer; silahçıda bütün silahlar ve mermiler
   raftadır, silah sandığından çıkar, müşteriye satılır, toptan alınıp satılır; kullanılmış silah satılır */
module.exports = {
  name: 'Kendi dükkânından alma ve silah stoku',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      G.godMode = true; G.eventT = G.travelT = 1e9; G.player.money = 100;
      window.MK = (type) => { for (const q of G.biz.slice()) G.bizRemove(q); const b = G.world.buildings.find(b => b.type === type && b.town && !b.shut), z = G.bizNew({ bid: b.id, type, town: b.town }); z.mgr.trait = 'honest'; z.src = 'self'; G.biz.push(z); G.bizReady(); return z; };
      // dükkânın alışveriş ekranını aç; ada göre satırı bul
      window.SHOP = (z, tab = 0) => { UI.closeAll(); const b = G.bizBuilding(z); TH.goto(b.door.x, b.door.y + 10); UI.openShop(b.def.shop, b.name, b); const m = UI.top ? UI.top() : UI.stack[UI.stack.length - 1]; if (tab) { m.tab = tab; } return m; };
      window.ROWS = (z, tab = 0) => { const S = {}; const mk = UI.menu; let o; UI.menu = (q) => { o = q; return q; }; const b = G.bizBuilding(z); UI.openShop(b.def.shop, b.name, b); UI.menu = mk; for (const r of o.build({ tab })) if (r.label) S[r.label] = r; return Object.assign(S, { _o: o }); };
      window.TXT = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
    });

    await t.step('genel mağaza: raftan bedava alınır, stok düşer, bitince alınmaz; gider deftere yazılır', async () => {
      const r = await p.evaluate(() => {
        const z = MK('general'), P = G.player, o = {}; z.sh.beans = 3; P.inv.beans = 0; const c0 = z.cur.cogs, n = ITEMS.beans.n; o.once = TXT(ROWS(z)[n].right);
        for (let i = 0; i < 5; i++) ROWS(z)[n].fn(); o.al = P.count('beans'); o.kalan = z.sh.beans; o.para = P.money; o.gider = z.cur.cogs - c0; o.sonra = TXT(ROWS(z)[n].right);
        z.g.dry = 1; const d0 = z.g.dry, q = ITEMS.peaches.n; o.depo = TXT(ROWS(z)[q].right); ROWS(z)[q].fn(); o.dus = d0 - z.g.dry; o.para2 = P.money;
        z.g = {}; const e = P.count('peaches'); ROWS(z)[q].fn(); o.bos = P.count('peaches') === e; const yk = G.bizBuilding(z); for (const y of G.biz.slice()) G.bizRemove(y); let F; const mk = UI.menu; UI.menu = (x) => { F = x; }; UI.openShop('general', yk.name, yk); UI.menu = mk; o.baska = TXT(F.build({ tab: 0 }).find(x => x.label === n).right); return o;
      });
      t.ok(/rafta 3/.test(r.once) && r.al === 3 && r.kalan === 0 && /bitti/.test(r.sonra), 'üç konserve, sonra bitti', r); t.eq([r.para, r.para2], [100, 100], 'para gitmez'); t.ok(r.gider > 0.1, 'malın bedeli giderde', r.gider);
      t.ok(/depodan/.test(r.depo) && r.dus > 0.02 && r.dus < 0.1 && r.bos, 'rafta tutulmayan depodaki maldan', r); t.ok(/[\$¢]/.test(r.baska), 'başkasının dükkânında fiyat', r.baska);
    });

    await t.step('raftaki ürün geri satılamaz: rafa konur, para gelmez; öbür eşya eskisi gibi satılır', async () => {
      const r = await p.evaluate(() => {
        const z = MK('general'), P = G.player, o = {}; z.sh.beans = 1; P.inv.beans = 2; P.inv.gold_ring = 1; const m0 = P.money, S = ROWS(z, 1); S[ITEMS.beans.n].fn(); o.raf = z.sh.beans; o.el = P.count('beans'); o.para = P.money - m0; const y = S[ITEMS.gold_ring.n]; if (y) y.fn(); o.yuzuk = P.money - m0; return o;
      });
      t.eq([r.raf, r.el, r.para], [2, 1, 0], 'rafa kondu'); t.ok(r.yuzuk > 0, 'değerli eşya satılır', r.yuzuk);
    });

    await t.step('silahçı: bütün silahlar ve mermiler rafta; sandıktan çıkar, müşteriye satılır, usta sandık yapar', async () => {
      const r = await p.evaluate(() => {
        const z = MK('gunsmith'), P = G.player, o = {}, L = G.bizProds(z); o.eksikW = SHOPS.gunsmith.weapons.filter(w => !L.some(q => q.wp === w && q.k === 'shelf')); o.eksikA = SHOPS.gunsmith.ammo.filter(a => !L.some(q => q.am === a && q.k === 'shelf')); o.eksikE = SHOPS.gunsmith.sell.filter(i => !L.some(q => q.it === i));
        for (const k in z.sh) z.sh[k] = 0; z.g = { guns: 5, arms: 2, iron: 3, wood: 3, hide: 1, coal: 1 }; z.mt = 60; for (let i = 0; i < 30; i++) { z.mt = 60; G.bizMake(z); } o.raf = L.filter(q => q.wp).map(q => [q.wp, z.sh[q.id]]); o.sandik = z.g.guns;
        const W = L.find(q => q.wp === 'winchester'), n0 = z.sh.winchester = 2; z.cash = 0; let R; for (let i = 0; i < 9 && z.sh.winchester === n0; i++) R = G.bizServe(z, { want: [W], self: true }); o.sat = n0 - z.sh.winchester; o.kasa = z.cash; o.fiyat = G.prodPrice(z, W);
        P.weapons.delete('winchester'); const m0 = P.money, a0 = P.ammo.repeater; ROWS(z)[WEAPONS.winchester.n].fn(); o.aldim = P.weapons.has('winchester') && z.sh.winchester === 0 && P.money === m0 && P.ammo.repeater > a0; ROWS(z)[WEAPONS.rifle.n];
        P.equipWeapon('winchester'); ROWS(z, 1)[WEAPONS.winchester.n].fn(); o.koydum = !P.weapons.has('winchester') && z.sh.winchester === 1 && P.money === m0 && P.weapon === 'fists';
        z.off = {}; for (const q of L) if (q.k !== 'bulk') z.off[q.id] = 1; z.g = { iron: 3, wood: 1.5, coal: 2.4, arms: 1.5, guns: 0 }; for (let i = 0; i < 40; i++) { z.mt = 90; G.bizMake(z); } o.usta = z.g.guns; return o;
      });
      t.eq([r.eksikW, r.eksikA, r.eksikE], [[], [], []], 'silahçının sattığı her şey stokta'); t.ok(r.raf.every(q => q[1] >= 1), 'her silah raflandı', r.raf); t.ok(r.sandik < 1.5, 'silah sandığından', r.sandik);
      t.ok(r.sat === 1 && r.kasa >= r.fiyat * 0.99, 'müşteriye satılır, para kasada', r); t.ok(r.aldim && r.koydum, 'raftan silah al, geri koy', r); t.ok(r.usta > 0.3, 'usta silah sandığı yapar', r.usta);
    });

    await t.step('silah sandığı toptan alınıp satılır; başka silahçı kullanılmış silahı alır', async () => {
      const r = await p.evaluate(() => {
        for (const q of G.biz.slice()) G.bizRemove(q); const P = G.player, o = {}, b = G.world.buildings.find(q => q.type === 'gunsmith' && q.town && !q.shut); o.toptan = G.goodsAt(b).map(q => q.g).includes('guns'); o.alir = !!G.goodsBuyer(b, 'guns'); o.kar = G.goodsBuyPrice(b, 'guns');
        P.weapons.add('schofield'); P.clip.schofield = 6; let F; const mk = UI.menu; UI.menu = (x) => { F = x; }; UI.openShop('gunsmith', b.name, b); UI.menu = mk; const m0 = P.money, S = F.build({ tab: 1 }).find(x => x.label === WEAPONS.schofield.n); S.fn(); o.para = P.money - m0; o.gitti = !P.weapons.has('schofield'); return o;
      });
      t.ok(r.toptan && r.alir && r.kar > 25, 'toptan mal', r); t.ok(r.gitti && r.para > 10 && r.para < 20, 'Schofield yarı fiyatının altında gider', r.para);
    });

    await t.step('hizmetler: kendi çamaşırhanende banyo bedava, sabun ve kömür depodan; malzeme bitince olmaz', async () => {
      const r = await p.evaluate(() => {
        const z = MK('laundry'), b = G.bizBuilding(z), P = G.player, o = {}; z.g = { soap: 0.02, coal: 0.04 }; P.clean = 10; const m0 = P.money, S = () => UI.svcItems(b, 'bath').find(q => /Banyo/.test(q.label)); o.yazi = S().right; S().fn(); o.temiz = P.clean; o.sabun = z.g.soap; o.para = P.money - m0; P.clean = 10; o.yazi2 = S().right; S().fn(); o.temiz2 = P.clean; return o;
      });
      t.ok(/Ücretsiz/.test(r.yazi) && r.temiz === 100 && r.sabun < 0.01 && r.para === 0, 'bedava, sabun gider', r); t.ok(/malzeme/.test(r.yazi2) && r.temiz2 < 100, 'malzemesiz olmaz', r);
    });
    t.eq(errs, [], 'sayfa hatası yok');
  },
};
