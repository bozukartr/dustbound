'use strict';
/* Eski sürümlerin kayıtları bugünkü oyunda açılır. tests/fixtures/saves/ altındakiler geçmiş yayınların kendi koduyla
   üretilmiş gerçek kayıtlardır (171 ve 172 başka haritalardandır; 189'lar köprüler, yeni evler ve otel bodrumundan önce, tam
   onların yerinde kaydedilmiştir: yakin en çok kaç piksel kayabileceği, kat aynı kalması gereken bina ve kat). Yeni bir yayında kayıt biçimi değiştiyse o sürümün kaydı
   buraya eklenir; hiçbiri silinmez, SAVE_V artırılmaz. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const DIR = path.join(__dirname, '..', 'fixtures', 'saves');
module.exports = {
  name: 'Eski sürümlerin kayıtları',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      G.render = () => {}; G.saveGame();
      window.KS = {
        put(raw, meta) { for (const k of ['auto', 'manual']) Platform.set(slotKey(2, k), raw); const M = G.slotMetaAll(); M[2] = { auto: meta, manual: meta }; Platform.set(SLOT_META, JSON.stringify(M)); },
        raw(k = 'auto') { return JSON.parse(Platform.get(slotKey(2, k))); },
        async open(k = 'manual') { UI.closeAll(); const ok = await G.loadGame(2, k); await new Promise(r => setTimeout(r, 300)); return ok; },
        sum() { const P = G.player; return { para: P.money, banka: G.bank, onur: G.honor, gun: G.day, isletme: G.biz.map(z => [z.type, G.bizBuilding(z) && G.bizBuilding(z).type, G.bizBuilding(z) && G.bizBuilding(z).town]), ev: G.homes.map(h => [h.type, !!h.done, !!G.homeBuilding(h)]), mulk: G.props, koruma: G.guards.length, nak: G.haulers.length, malikane: !!G.estate, inv: JSON.stringify(P.inv), silah: [...P.weapons].sort(), kapali: G.world.blocked(P.x, P.y, 4) }; },
      };
    });
    for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json.gz')).sort()) {
      await t.step(`#${f.replace('.json.gz', '')}: açılır, hiçbir şey kaybolmaz, yeniden kaydedilip açılır`, async () => {
        const S = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f)))), o = S.ozet;
        const r = await p.evaluate(async (S) => {
          KS.put(S.raw, S.meta); const ok = await KS.open(), a = KS.sum(), note = G.loadNote, P = G.player, ib = G.world.buildingAtPx(P.x, P.y), h = G.horse;
          const pos = { x: P.x, y: P.y, kat: ib ? [ib.id, ib.floor | 0] : null, ev: !!ib && ib.type === 'house', at: !h || (!P.riding && (G.world.blocked(h.x, h.y, 5) || G.world.indoorPx(h.x, h.y))) ? 'kapalı' : 'boş' };
          G.saveGame(true); const b0 = KS.raw(), was = JSON.parse(S.raw), gone = Object.keys(was).filter(k => was[k] != null && b0[k] == null);
          const ok2 = await KS.open('auto'); return { ok, ok2, a, pos, b: KS.sum(), note, again: G.loadNote, gone, map: b0.mapId === G.world._mapId, bt: (b0.bt || []).length };
        }, S);
        t.ok(r.ok && !r.note.bad.length, 'açılmalı, bölüm atlanmamalı', r.note);
        for (const [k, v] of [['para', o.para], ['banka', o.banka], ['onur', o.onur], ['gun', o.gun], ['mulk', o.mulk], ['koruma', o.koruma], ['nak', o.nak], ['malikane', o.malikane], ['inv', o.inv], ['silah', [...o.silah].sort()]]) t.eq(r.a[k], v, k);
        t.eq(r.a.isletme, o.isletme.map(([ty, town]) => [ty, ty, town]), 'işletmeler aynı türden binada, aynı kasabada');
        t.eq(r.a.ev, o.ev.map(h => [h[0], h[3], h[3]]), 'evler dikili');
        t.ok(!r.a.kapali, 'oyuncu duvarın içinde değil');
        // dünya kodla değişti (köprü korkuluğu, kasabaya eklenen ev, otel katı): oyuncu kaydettiği yerde kalır, kasabaya atılmaz
        if (o.yakin) { t.ok(Math.hypot(r.pos.x - o.yer[0], r.pos.y - o.yer[1]) <= o.yakin, `kaydedilen yerin en çok ${o.yakin} piksel ötesinde`, [r.pos, o.yer]); t.eq(r.pos.at, 'boş', 'at boş yerde'); t.ok(!r.pos.ev, 'yeni dikilen evin içinde değil', r.pos); }
        if (o.kat) t.eq(r.pos.kat, o.kat, 'aynı binada, aynı katta');
        t.eq(r.gone.filter(k => k !== 'train'), [], 'yeniden kaydedince bölüm kaybolmaz');
        t.ok(r.ok2 && !r.again.moved && r.map && r.bt > 200, 'yeniden kaydedilen kayıt artık bu haritanın', r);
        t.eq(r.b, r.a, 'ikinci açılışta aynı hayat');
      });
    }
    await t.step('kayıttan sonra kasabalara eklenen evler atın, eşyanın, ölünün, kampın ve hazinenin üstüne dikilmez', async () => {
      const r = await p.evaluate(async (raw) => {
        // bugünkü oyunda yeni evlerin dikildiği yerler: eski kayıtta tam oralarda bir şeyler olsun
        const d = JSON.parse(raw), own = new Set(d.homes.list.map(h => h.bid)), at = G.world.buildings.filter(b => b.type === 'house' && b.id >= 234 && b.dkey !== undefined && !own.has(b.id)).map(b => [b.x * 16 + 48, b.y * 16 + 48]);
        const [h, c, k, ...rest] = at; Object.assign(d.horse, { x: h[0], y: h[1] }); d.camps = Object.assign({}, d.camps, { own: { x: c[0], y: c[1] } }); d.treasure = { x: k[0], y: k[1], hint: '', region: '' };
        d.world.ents = rest.map(([x, y]) => ({ k: 'crate', x, y, g: 'flour' }));
        Platform.set(slotKey(2, 'auto'), JSON.stringify(d)); const ok = await KS.open('auto'), W = G.world, bad = (e) => !e || W.indoorPx(e.x, e.y) || W.blocked(e.x, e.y, 4), far = (e, [x, y]) => Math.round(Math.hypot(e.x - x, e.y - y));
        const L = G.ents.filter(e => e.kind === 'crate'), hs = W.buildings.filter(b => b.type === 'house' && b.dkey !== undefined).length;
        return { ok, n: at.length, hs, horse: [bad(G.horse), far(G.horse, h)], camp: [bad(G.camp), far(G.camp, c)], tr: [bad(G.treasure), far(G.treasure, k)], ents: L.length, inside: L.filter(bad).length, note: G.loadNote.bad };
      }, JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, '189-yeni-ev.json.gz')))).raw);
      t.ok(r.ok && !r.note.length && r.n >= 10 && r.hs >= 10, 'açılır, kasabalara evler eklenir', r);
      t.ok(!r.horse[0] && r.horse[1] < 60 && !r.camp[0] && r.camp[1] < 8 && !r.tr[0] && r.tr[1] < 8, 'at, kamp ve hazine yerinde, açıkta', r);
      t.ok(r.ents >= r.n - 3 && r.inside === 0, 'yerdeki sandıklar evin içinde ya da duvarında kalmaz', r);
    });
    await t.step('oturarken kaydedilen oyun: oturmadan önceki yerde, aynı binada açılır', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player; if (P.riding) { P.riding.rider = null; P.riding = null; } let s = null;
        for (const b of W.buildings) { if (b.type !== 'saloon' || s) continue; for (let y = b.y + 1; y < b.y + b.h - 1 && !s; y++) for (let x = b.x + 1; x < b.x + b.w - 1 && !s; x++) { const X = x * 16 + 8, Y = y * 16 + 8; if (W.blocked(X, Y, 4)) continue; P.x = X; P.y = Y; G.insideB = b; const q = G.restSpot(); if (q && q.b === b) s = q; } }
        const p0 = [P.x, P.y]; G.restSit(s); const seat = [P.x, P.y]; G.saveGame(true); const d = KS.raw().player, ok = await KS.open('auto'), Q = G.player, b = G.world.buildingAtPx(Q.x, Q.y);
        // önceki sürümler sandalyenin yerini yazıyordu: yine aynı binada, boş bir yerde açılır
        const e = KS.raw(); e.player.x = seat[0]; e.player.y = seat[1]; Platform.set(slotKey(2, 'auto'), JSON.stringify(e)); const at = [Q.x, Q.y]; await KS.open('auto'); const Z = G.player, z = G.world.buildingAtPx(Z.x, Z.y);
        return { ok, p0, kayit: [d.x, d.y], at, b: b && b.type, old: { b: z && z.type, same: !!z && z.id === b.id, far: Math.round(Math.hypot(Z.x - seat[0], Z.y - seat[1])), kapali: G.world.blocked(Z.x, Z.y, 4) } };
      });
      t.ok(r.ok, 'açılır'); t.eq(r.kayit, r.p0, 'kayda oturmadan önceki yer yazılır'); t.eq([r.at, r.b], [r.p0, 'saloon'], 'aynı yerde açılır');
      t.ok(r.old.same && r.old.far < 40 && !r.old.kapali, 'sandalyenin yerini yazan eski kayıt da aynı binada açılır', r.old);
    });
    await t.step('harita sonradan değişirse: bina sırası karışsa da işletme, malikâne ve ev yerini bulur', async () => {
      const r = await p.evaluate(async () => {
        // son kayıttan "başka haritanın kaydı" üret: ilk binaların numaraları ters çevrilmiş, listenin sonuna olmayan bir bina eklenmiş
        const d = KS.raw(), n = d.bt.length, old = (i) => (i < n ? n - 1 - i : i + 1); G.buyBiz(G.world.buildings.find(b => G.bizForSale(b) && b.type === 'general')); G.saveGame(true);
        const e = KS.raw(), names = G.biz.map(z => G.bizBuilding(z).name).sort(), man = G.world.buildings[G.estate.bid].name, home = G.homes.map(h => [h.tx, h.ty]);
        e.mapId = 'world4-eski'; e.bt = [...e.bt].reverse(); e.bt.push('general@harlow:1,1');
        for (const z of e.biz.list) z.bid = old(z.bid); e.estate.estate.bid = old(e.estate.estate.bid); for (const h of e.homes.list) if (h.bid !== undefined) h.bid = old(h.bid);
        for (const op of e.dev.ops || []) if (op[0] === 'b') op[6] = old(op[6]); e.dev.face = {}; e.dev.shut = []; e.robbed = { [old(3)]: 7 };
        Platform.set(slotKey(2, 'auto'), JSON.stringify(e)); const ok = await KS.open('auto');
        return { ok, note: G.loadNote, names, now: G.biz.map(z => G.bizBuilding(z).name).sort(), man, man2: G.world.buildings[G.estate.bid].name, home, home2: G.homes.map(h => [h.tx, h.ty]), robbed: G.robbed, d: d.v };
      });
      t.ok(r.ok && r.note.moved && !r.note.bad.length && !r.note.paid.length, 'taşındı', r.note); t.eq(r.now, r.names, 'işletmeler'); t.eq(r.man2, r.man, 'malikâne'); t.eq(r.home2, r.home, 'ev yerinde'); t.eq(r.robbed, { 3: 7 }, 'soyulan dükkân');
    });
    await t.step('bir bölüm açılamazsa kayıt yine açılır, bölüm silinmez; düzelince geri gelir', async () => {
      const r = await p.evaluate(async () => {
        G.saveGame(true); const n = G.homes.length, money = G.player.money, f = G.loadHomes; let ok;
        G.loadHomes = () => { throw new Error('deneme'); }; try { ok = await KS.open('auto'); } finally { G.loadHomes = f; }
        const mid = { homes: G.homes.length, bad: G.loadNote.bad, money: G.player.money, biz: G.biz.length };
        G.saveGame(true); const kept = KS.raw().lost; const ok2 = await KS.open('auto'); const end = { homes: G.homes.length, bad: G.loadNote.bad, bld: G.homes.every(h => G.homeBuilding(h)) };
        G.saveGame(true); return { n, money, ok, ok2, mid, end, kept: !!(kept && kept.homes && kept.homes.list.length), left: KS.raw().lost };
      });
      t.ok(r.ok && r.n > 0 && r.mid.homes === 0 && r.mid.biz > 0, 'geri kalanı açılır', r); t.eq(r.mid.bad, ['homes'], 'atlanan bölüm'); t.eq(r.mid.money, r.money, 'para'); t.ok(r.kept, 'ham hâli kayıtta', r);
      t.ok(r.ok2 && r.end.homes === r.n && r.end.bld && !r.end.bad.length, 'ev geri geldi', r.end); t.ok(!r.left, 'geçici saklama kalktı', r.left);
    });
    await t.step('daha yeni bir sürümün kaydı: tanınmayan bölüm ve eşya silinmez', async () => {
      const r = await p.evaluate(async () => {
        const d = KS.raw(); d.gelecekBolum = { a: [1, 2] }; d.player.inv.uzay_gemisi = 2; d.player.weapons.push('lazer'); Platform.set(slotKey(2, 'auto'), JSON.stringify(d));
        const ok = await KS.open('auto'), inBag = 'uzay_gemisi' in G.player.inv; G.saveGame(true); const e = KS.raw(); return { ok, inBag, sec: e.gelecekBolum, x: e.invX, w: G.player.weapons.has('lazer') };
      });
      t.ok(r.ok && !r.inBag && !r.w, 'oyun bilinmeyen eşyayla açılmaz', r); t.eq(r.sec, { a: [1, 2] }, 'bölüm durur'); t.eq(r.x, { uzay_gemisi: 2 }, 'eşya kayıtta durur');
    });
  },
};
