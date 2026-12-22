'use strict';

// Ekrana yeni ışıklar girse bile aynı dünya noktasına ulaşan kaynaklar değişmemeli.
module.exports = {
  name: '3B aydınlatma · yürüyüş, hücre sınırları ve yoğun sokaklar',
  async run(t) {
    const page = await t.page();
    await page.evaluate(() => {
      const grid = new D3.LightGrid();
      const lamp = (x, z, k) => ({ p: [x, 12, z], r: 85, c: [1, 0.75, 0.5], k });
      // Üst üste 30 kaynak, seyrek bir sokak ve görüşe girip çıkan uzak ışıklar.
      const street = Array.from({length: 30}, (_, i) => lamp(i - 15, i - 10, i + 1));
      street.push(lamp(-168, 24, 31), lamp(195, -32, 32));
      // FS_COMP ile aynı başlık adresleme. Sadece noktaya ulaşan kayıtları döndür.
      function at(x, z) {
        const a = grid.data, col = Math.floor(x/96) - grid.x, row = Math.floor(z/96) - grid.z;
        if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return [];
        let h = 4 * (row * grid.cols + col);
        if (a[h+1] < 0) h = 4 * (a[h] + (Math.floor(x/48) & 1) + 2 * (Math.floor(z/48) & 1));
        const ids = [];
        for (let i = 0, j = 4*a[h]; i < a[h+1]; i++, j += 12) {
          if (Math.hypot(x - a[j], a[j+1], z - a[j+2]) < a[j+3]) ids.push(a[j+7]);
        }
        return ids;
      }
      for (const target of GFX.LIGHTS) {
        for (const edge of [-650, 650, -350]) {
          grid.build([...street, lamp(edge, 350, 33)], target);
          for (let x = -240; x <= 240; x += 12) for (let z = -120; z <= 120; z += 12) {
            const expected = street.filter(l => Math.hypot(x-l.p[0], l.p[1], z-l.p[2]) < l.r).map(l => l.k);
            if (at(x, z).join() !== expected.join()) throw Error('Işık kaybı veya tekrarı ' + [target, edge, x, z]);
          }
        }
        grid.build([], target);
        if (grid.used || at(0, 0).length) throw Error('Önceki karenin ışıkları kaldı');
        grid.build([lamp(0, 0, 44)], target);
        if (at(0, 0).join() !== '44') throw Error('Tek fener geri gelmedi');
      }
    });
  }
};
