'use strict';
/* Eşya görselleri: tabaka ve harita uyumu, her eşyanın kendi görseli, büyük görünüm, çevrimdışı takım, resim gelmezse SVG çizim */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');

module.exports = {
  name: 'Eşya, silah ve giysi görselleri',
  async run(t) {
    const p = await t.newGame();

    await t.step('her eşyanın, silahın, malın ve merminin kendi görseli var; hiçbiri başkasının yerine geçmiyor', async () => {
      const r = await p.evaluate(() => {
        const out = { eksik: [], ayni: [] }, seen = new Map();
        const look = (key, h) => { if (!/<x-ic[^>]*\bpic\b/.test(h) || /undefined|NaN/.test(h)) { out.eksik.push(key); return; } const pos = (/\bpw\b/.test(h) ? 'w' : '') + h.match(/background-position:([^"]+)"/)[1]; if (seen.has(pos)) out.ayni.push(key + ' = ' + seen.get(pos)); seen.set(pos, key); };
        for (const id in ITEMS) look(id, Icons.item(id));
        for (const id in WEAPONS) look('silah ' + id, Icons.weapon(id));
        for (const g in GOODS) look('mal ' + g, Icons.good(g));
        for (const a in AMMO) look('mermi ' + a, Icons.ammo(a));
        for (const k of ['bag', 'saddle']) look('takım ' + k, Icons.gear(k));
        out.n = seen.size;
        return out;
      });
      t.eq(r.eksik, [], 'görseli olmayan yok');
      t.eq(r.ayni, [], 'iki eşya aynı görseli kullanmıyor');
      t.ok(r.n > 250, 'görsel sayısı', r.n);
    });

    await t.step('tabakalar yükleniyor, ölçüleri haritayla uyuşuyor; hücreler dolu, ortalı ve kenarından taşmıyor', async () => {
      const r = await p.evaluate(async () => {
        await Promise.all(Icons.sheets.map(im => im.complete ? 0 : new Promise((ok, no) => { im.onload = ok; im.onerror = no; })));
        const out = { bos: [], tasan: [], kayik: [], css: [] };
        for (const [k, im] of [['item', Icons.sheets[0]], ['wpn', Icons.sheets[1]]]) {
          const A = ICON_ART[k], w = im.naturalWidth / A.cols, h = im.naturalHeight / A.rows, c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
          out[k] = [w, h]; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
          A.ids.forEach((id, i) => { const d = g.getImageData(i % A.cols * w, Math.floor(i / A.cols) * h, w, h).data; let n = 0, e = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; for (let q = 3, j = 0; q < d.length; q += 4, j++) if (d[q] > 128) { n++; const x = j % w, y = j / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (!x || !y || x === w - 1 || y === h - 1) e++; } if (n < w * h * 0.03) out.bos.push(id); if (e) out.tasan.push(id); if (Math.abs(x0 + x1 + 1 - w) > 8 || Math.abs(y0 + y1 + 1 - h) > 8 || Math.max((x1 - x0) / w, (y1 - y0) / h) < 0.8) out.kayik.push(id); });
          out.css.push(getComputedStyle(document.documentElement).getPropertyValue('--ic-' + k).trim() === `${A.cols * 100}% ${A.rows * 100}%`);
        }
        return out;
      });
      t.eq(r.item, [128, 128], 'eşya hücresi'); t.eq(r.wpn, [256, 128], 'silah hücresi');
      t.eq(r.bos, [], 'boş hücre yok'); t.eq(r.tasan, [], 'taşan görsel yok'); t.eq(r.kayik, [], 'görseller hücrede ortalı ve hücreyi dolduruyor'); t.eq(r.css, [true, true], 'CSS tabaka ölçüleri haritadan');
    });

    await t.step('büyük görünüm: dosyası var; dükkânda ve çantada tam boy görünüyor', async () => {
      const ids = await p.evaluate(() => [...ICON_ART.item.ids, ...ICON_ART.wpn.ids.map(w => 'w_' + w)]);
      t.eq(ids.filter(i => !fs.existsSync(path.join(ROOT, 'img/icons/b', i + '.webp'))), [], 'eksik büyük resim yok');
      const r = await p.evaluate(async () => {
        const P = G.player; P.inv = { apple: 3, coat_duster: 1, lg_ghost_pelt: 1 }; UI.openSatchel(); await new Promise(q => setTimeout(q, 350));
        const c = document.querySelector('.igrid .ig-c .ic.pic'), b = document.querySelector('.igrid .ps-big .ic.big.pic > b'), R = c.getBoundingClientRect(), cell = c.closest('.ig-c').getBoundingClientRect(), lg = document.querySelectorAll('.igrid .ic.lg').length;
        const im = new Image(); im.src = b.style.backgroundImage.slice(5, -2); await im.decode();
        const out = { fit: R.left >= cell.left - 1 && R.right <= cell.right + 1 && R.top >= cell.top - 1 && R.bottom <= cell.bottom + 1, frac: R.width / cell.width, big: im.naturalWidth, w: b.getBoundingClientRect().width, lg };
        UI.closeAll(); return out;
      });
      t.ok(r.fit && r.frac > 0.8, 'görsel hücreyi dolduruyor, taşmıyor', r); t.eq(r.big, 256, 'büyük resim'); t.ok(r.w >= 110, 'ayrıntıda büyük', r.w); t.ok(r.lg >= 1, 'efsanevi eşya haleli', r.lg);
    });

    await t.step('göstergede ve silah çarkında silah görselleri; bildirimde satır içi küçük görsel', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player; P.heldTool = null; P.giveWeapon('cattleman'); P.weapon = 'cattleman'; UI.updateHud && UI.updateHud(0.1); await new Promise(q => setTimeout(q, 300));
        UI.feed(`${Icons.item('apple', 'ic inl')} +1`); await new Promise(q => setTimeout(q, 200));
        const f = document.querySelector('.feed-item .ic.pic');
        return { hud: !!document.querySelector('#w-icon .ic.pic.pw'), feed: f ? f.getBoundingClientRect().height : 0 };
      });
      t.ok(r.hud, 'göstergede silah görseli', r); t.ok(r.feed > 12 && r.feed < 40, 'bildirimde küçük görsel', r.feed);
    });

    await t.step('çevrimdışı takım tabakaları kapsıyor; resim gelmezse SVG çizimler devreye giriyor', async () => {
      const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
      t.ok(/url\(\.\.\/img\/icons\/esya\.webp\)/.test(css) && /url\(\.\.\/img\/icons\/silah\.webp\)/.test(css), 'tabakalar stil dosyasında (sw.js oradan toplar)');
      const r = await p.evaluate(() => {
        Icons.sheets[0].onerror(); const L = [Icons.item('apple'), Icons.weapon('rifle'), Icons.good('flour'), Icons.ammo('pistol'), Icons.gear('saddle'), Icons.item('fe_opal'), Icons.item('land_deed')];
        const out = L.map(h => /<svg/.test(h)); Icons.artOn = true; Icons.cache.clear(); return out;
      });
      t.eq(r, [true, true, true, true, true, true, true], 'yedek çizimler');
    });
    await p.close();
  },
};
