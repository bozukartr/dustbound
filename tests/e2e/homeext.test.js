'use strict';
/* Evin dışı ve boyutu (js/homestead.js): metrekareyle fiyat (taban, iç döşeme, cephe, çatı, veranda, eşyalar), arsada
   kendi tasarımınla yeni yapı, bitmiş evin önünde dış tasarım (canlı önizleme, iple yeni taban, döküm, ustaların işi,
   büyütme ve küçültme, bekleyen işi değiştirme), bostanın sınırı, kayıt ve 3B'de cephe ve çatı malzemeleri */
module.exports = {
  name: 'Evin dışı',
  timeout: 480000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      G.godMode = true;
      const tw = TH.town('harlow'), spots = [];
      for (let ty = 10; ty < WH - 30 && spots.length < 2; ty += 5) for (let tx = 10; tx < WW - 30 && spots.length < 2; tx += 5) {
        if (G.homeCheck(tx, ty) || Math.hypot(tx - tw.x - 120, ty - tw.y) > 500 || spots.some(s => Math.abs(s[0] - tx) < HOME_FW + 26 && Math.abs(s[1] - ty) < HOME_FH + 26)) continue;
        spots.push([tx, ty]);
      }
      window.S = spots;
      const P = G.player; P.money = 2000;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      UI.closeAll(); TH.clearNpcs();
    });

    await t.step('fiyat metrekareyle: taban, iç döşeme, cephe, çatı, veranda ve eşyalar; inşaat alana göre', async () => {
      const r = await p.evaluate(() => {
        const x = G.homeDesign('hs_house', 'std'), q = G.homeBuildQuote('hs_house', x), A = G.heAreas(x);
        const big = Object.assign({}, x, { w: 12, h: 8, fa: 'brick', ro: 'slate' }), qb = G.homeBuildQuote('hs_house', big);
        return { L: q.L.map(l => [l.q, l.p, l.c]), names: q.L.map(l => l.n), A, total: q.total, sum: +q.L.reduce((a, l) => a + l.c, 0).toFixed(2),
          frame: HOME_FRAME.p, fin: HOME_FINISH.std.p, fac: HOME_FACADES.plank.p, roof: HOME_ROOFS.shingle.p, days: G.homeDays(x), bigDays: G.homeDays(big), bigMore: qb.total > q.total * 1.8, preset: G.homePrice('hs_house', 'std') };
      });
      t.eq(r.A, { floor: 63, facade: 77, roof: 80, front: 9 }, 'çiftlik evi: 63 m² taban, 77 m² cephe, 80 m² çatı, 9 m ön');
      t.eq(r.L.slice(0, 4).map(l => l[0]), [63, 63, 77, 80], 'kalemler alanla');
      t.eq(r.L.slice(0, 4).map(l => l[1]), [r.frame, r.fin, r.fac, r.roof], 'birim fiyatlar tablodan');
      t.ok(/Eşyalar/.test(r.names[r.names.length - 1]), 'başlangıç eşyaları ayrı kalem', r.names);
      t.eq(r.total, r.sum, 'toplam kalemlerin toplamı'); t.eq(r.total, r.preset, 'hazır türün fiyatı aynı döküm');
      t.eq(r.days, 7, '63 m²: 7 gün'); t.eq(r.bigDays, 12, '96 m² tuğla: 12 gün'); t.ok(r.bigMore, 'büyük tuğla ev çok daha pahalı');
    });

    await t.step('kendi tasarımınla yeni yapı: arsada panel, türü ve boyu seçilir, inşaat ödenen dökümle başlar', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, s = S[0];
        P.addItem('stakes', 1, true); P.addItem('land_deed', 1, true);
        TH.goto((s[0] + (HOME_FW >> 1)) * TS + 8, (s[1] + HOME_FH - 2) * TS + 8); TH.clearNpcs();
        G.consume('stakes');
        const m = UI.top(), it = m && m.items.find(i => /^Kendi Tasarımın$/.test(i.label));
        it.fn();
        const E = G.homeEdit, rows = G.heExtRows(E).slice(), panel = !!document.querySelector('#hedit.ext:not(.hidden) .hx-img img');
        const row = (k) => { E.row = G.heExtRows(E).indexOf(k); };
        row('type'); G.heExtStep(-1);   // kütük kulübe (türün kendi tasarımı)
        const type = E.type, cabin = Object.assign({}, E.draft);
        row('w'); G.heExtStep(1); G.heExtStep(1);   // 9 m
        row('fa'); while (E.draft.fa !== 'stone') G.heExtStep(1);
        row('ro'); while (E.draft.ro !== 'tile') G.heExtStep(1);
        row('po'); G.heExtStep(1);
        const x = Object.assign({}, E.draft), want = G.homePrice(E.type, x.fin, x), days = G.homeDays(x), m0 = P.money;
        const ok = G.homeExtCommit(), h = G.homes[0];
        window.H1 = h;
        return { rows, panel, type, cabin: [cabin.w, cabin.h, cabin.fa], x: [x.w, x.h, x.fa, x.ro, x.po], ok, off: !G.homeEdit, paid: +(m0 - P.money).toFixed(2), want, need: h && h.need, days,
          ext: h && [h.ext.w, h.ext.h, h.ext.fa, h.ext.ro, h.ext.po], fin: h && h.ext.fin, plan: h && !!h.plan && h.plan.m.length === x.h - 2 && h.plan.m.every(r => r.length === x.w - 2), deed: P.count('land_deed') };
      });
      t.eq(r.rows, ['type', 'w', 'h', 'fin', 'fa', 'fc', 'ro', 'rc', 'tr', 'po'], 'satırlar: tür, boy, iç döşeme, cephe, çatı, pervaz, veranda'); t.ok(r.panel, 'panelde önizleme resmi');
      t.eq(r.type, 'hs_cabin', 'tür değişti'); t.eq(r.cabin, [7, 6, 'log'], 'türün kendi tasarımı: 7 × 6 m kütük');
      t.eq(r.x, [9, 6, 'stone', 'tile', 2], 'tasarım: 9 × 6 m, taş, kiremit, veranda');
      t.ok(r.ok && r.off, 'inşaat başladı, panel kapandı'); t.eq(r.paid, r.want, 'döküm ödendi'); t.eq(r.need, r.days, 'inşaat günü alandan');
      t.eq(r.ext, r.x, 'evin tasarımı kaydedildi'); t.ok(r.fin === undefined, 'iç döşeme evin kademesinde'); t.ok(r.plan, 'plan yeni boya uyduruldu'); t.eq(r.deed, 0, 'tapu harcandı');
    });

    await t.step('inşaat biter: bina tasarımın boyunda ve cephesinde, eşyaları yerinde', async () => {
      const r = await p.evaluate(() => {
        for (let k = 0; k < 9; k++) G.advanceClock(1440);
        const h = H1, b = G.homeBuilding(h); window.B1 = b;
        let bed = 0, chest = 0; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const o = G.world.obj[y * WW + x]; bed += o === O.BED; chest += o === O.HOMECHEST; }
        const rr = G.homeRect(h);
        return { done: h.done, b: [b.w, b.h, b.ext.fa, b.ext.ro, b.ext.po], rect: [b.x === rr.x, b.y === rr.y], bed, chest, enter: b.enter, look: bCol(b).x === h.ext };
      });
      t.ok(r.done, 'bitti'); t.eq(r.b, [9, 6, 'stone', 'tile', 2], 'bina tasarımın boyunda ve görünüşünde'); t.eq(r.rect, [true, true], 'arsada ortalı');
      t.ok(r.bed >= 1 && r.chest >= 1, 'yatak ve sandık yerinde', r); t.ok(r.enter && r.look, 'girilir; çizim evin tasarımını okur');
    });

    await t.step('evin önünde Kamp tuşu dış tasarımı açar; değişiklik evde hemen görünür, boy iple çizilir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player; UI.closeAll();
        TH.goto(B1.door.x, B1.door.y + 30); TH.clearNpcs();
        const near = G.homeExtNear() === H1;
        G.setupCamp();
        const E = G.homeEdit, on = !!(E && E.ext && !E.lot), rows = G.heExtRows(E).slice();
        const row = (k) => { E.row = rows.indexOf(k); };
        row('fa'); while (E.draft.fa !== 'paint') G.heExtStep(1);
        const prev = B1.ext.fa, kept = H1.ext.fa;
        row('fc'); G.heExtStep(1); const fc = E.draft.fc;
        row('w'); G.heExtStep(1); G.heExtStep(1);   // 11 m (önizlemede bina büyümez)
        G.homeEditHud(); const hud = document.querySelector('#hedit.ext').textContent;
        const X = { ops: [], beginPath() {}, moveTo(x, y) { this.ops.push(['m', x, y]); }, lineTo(x, y) { this.ops.push(['l', x, y]); }, closePath() {}, stroke() {}, fillRect() {}, fillText(t) { this.ops.push(['t', t]); }, setLineDash() {}, save() {}, restore() {} };
        G.homeEditDraw(X, false);
        const xs = X.ops.filter(o => o[0] !== 't').map(o => o[1]);
        return { near, on, rows, prev, kept, fc, inPal: HOME_FACADES.paint.cols.includes(fc), bw: B1.w, hud: /Ek alan/.test(hud) && /Cephe: Boyalı Tahta/.test(hud), labels: [...new Set(X.ops.filter(o => o[0] === 't').map(o => o[1]))], span: Math.round((Math.max(...xs) - Math.min(...xs) + 1) / TS) };
      });
      t.ok(r.near && r.on, 'evin önünde dış tasarım açıldı'); t.eq(r.rows.length, 9, 'dokuz satır');
      t.eq(r.prev, 'paint', 'bina önizlemeyi gösterir'); t.eq(r.kept, 'stone', 'evin kaydı değişmez'); t.ok(r.inPal, 'renk malzemenin renklerinden');
      t.eq(r.bw, 9, 'boy önizlemede değişmez'); t.ok(r.hud, 'panelde ek alan ve cephe kalemleri');
      t.eq(r.labels, ['11 m', '6 m'], 'iple çizilen tabanın ölçüleri'); t.eq(r.span, 11, 'yeni taban 11 m');
    });

    await t.step('yaptır: döküm ödenir, ustalar çalışır (ev eski hâlinde), bitince bina büyür ve yeni cephesine kavuşur', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, E = G.homeEdit, q = G.heQuote(E.base, E.draft), m0 = P.money, x = Object.assign({}, E.draft);
        const lines = q.L.map(l => l.n), ok = G.homeExtCommit(), R = H1.plan.reno, job = R.find(j => j.t === 'x');
        const out = { lines, ok, off: !G.homeEdit, paid: +(m0 - P.money).toFixed(2), total: q.total, job: !!job, need: job && job.need, hrs: Math.round(q.hrs * 60), look: B1.ext.fa, w0: B1.w };
        out.sign = G.homeSignLabel(H1);
        // yardım: bir saatte iş iki kat ilerler
        const d0 = job.done; P.energy = 90; G.homeRenoWork(H1); out.help = job.done - d0;
        G.advanceClock(Math.ceil(job.need / 60 + 2) * 60);
        const b = G.homeBuilding(H1), rr = G.homeRect(H1), poi = G.world.pois.find(q2 => q2.id === 'home_' + H1.id);
        out.after = [b.w, b.h, b.ext.fa, b.ext.fc === x.fc, H1.ext.w, H1.plan.reno.length];
        out.plan = H1.plan.m.length === b.h - 2 && H1.plan.m.every(r2 => r2.length === b.w - 2);
        out.solid = G.world.isSolidPx((b.x) * TS + 4, (b.y + 2) * TS + 8) && !G.world.isSolidPx(b.door.x, b.door.y + 12);
        out.poi = poi && poi.tx === rr.x + (rr.w >> 1) && poi.ty === rr.y + rr.h + 1;
        out.free = !G.world.blocked(P.x, P.y, 3);
        out.cost = H1.cost > 0;
        return out;
      });
      t.ok(r.ok && r.off && r.job, 'iş sıraya girdi, panel kapandı'); t.eq(r.paid, r.total, 'döküm ödendi'); t.eq(r.need, Math.max(30, r.hrs), 'süre ustaların saatinden');
      t.ok(r.lines.includes('Ek alan') && r.lines.some(n => /Cephe: Boyalı Tahta/.test(n)), 'kalemler', r.lines);
      t.eq(r.look, 'stone', 'beklerken ev eski hâlinde'); t.eq(r.w0, 9, 'beklerken eski boyda'); t.ok(/ustalar çalışıyor/.test(r.sign), 'tabelada', r.sign);
      t.eq(r.help, 120, 'yardımla bir saatte iki saatlik iş');
      t.eq(r.after, [11, 6, 'paint', true, 11, 0], 'iş bitti: 11 m, boyalı tahta, seçilen renk'); t.ok(r.plan, 'plan yeni boyda');
      t.ok(r.solid, 'yeni duvar katı, kapı açık'); t.ok(r.poi, 'haritadaki işaret kapının önünde'); t.ok(r.free, 'oyuncu sıkışmadı'); t.ok(r.cost, 'evin değeri güncellendi');
    });

    await t.step('küçültünce sığmayan eşya depoya; bekleyen işi yeni tasarım değiştirir, eskisinin parası geri gelir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, out = {};
        G.homeExtStart(H1);
        let E = G.homeEdit; const rows = G.heExtRows(E);
        E.row = rows.indexOf('po'); G.heExtStep(1);   // veranda: yok
        const m0 = P.money; G.homeExtCommit(); const first = +(m0 - P.money).toFixed(2);
        G.homeExtStart(H1); E = G.homeEdit;
        out.draftKept = E.draft.po === 0;   // bekleyen işin tasarımı açılır
        E.row = rows.indexOf('w'); for (let i = 0; i < 6; i++) G.heExtStep(-1);   // 5 m
        E.row = rows.indexOf('h'); G.heExtStep(-1);   // 5 m
        const q = G.heQuote(E.base, E.draft), m1 = P.money;
        G.homeExtCommit();
        out.net = +(m1 - P.money).toFixed(2); out.want = +(q.total - first).toFixed(2);
        out.shrink = q.L.some(l => /Sökülen alan/.test(l.n));
        const n0 = Object.values(H1.store || {}).reduce((a, v) => a + v, 0);
        G.advanceClock(48 * 60);
        out.jobs = H1.plan.reno.filter(j => j.t === 'x').length;
        const b = G.homeBuilding(H1);
        out.b = [b.w, b.h, b.ext.po];
        out.stored = Object.values(H1.store || {}).reduce((a, v) => a + v, 0) - n0;
        out.bed = H1.plan.m.some(r2 => r2.includes('B'));
        return out;
      });
      t.ok(r.draftKept, 'bekleyen işin tasarımı açılır'); t.eq(r.net, r.want, 'yeni döküm ödendi, eskisinin parası geri');
      t.eq(r.jobs, 0, 'iş bitti'); t.ok(r.shrink, 'sökülen alan kalemi'); t.eq(r.b, [5, 5, 0], 'ev 5 × 5 m, verandasız');
      t.ok(r.stored > 0, 'sığmayan eşyalar depoda', r); t.ok(r.bed, 'yatak yerinde');
    });

    await t.step('bostanı olan evde geniş ev derin olamaz; sınırın dışı reddedilir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player; P.money = 2000;
        H1.addons.push({ k: 'garden', work: 1, need: 1, done: true }); G.homeApply(H1);
        G.homeExtStart(H1);
        const E = G.homeEdit, rows = G.heExtRows(E);
        E.row = rows.indexOf('w'); for (let i = 0; i < 6; i++) G.heExtStep(1);   // 11 m
        E.row = rows.indexOf('h'); G.heExtStep(1); G.heExtStep(1);   // 6 → 7: bostan
        const h = E.draft.h, msg = E.msg;
        E.row = rows.indexOf('w'); for (let i = 0; i < 4; i++) G.heExtStep(1);
        const w = E.draft.w, max = E.msg;
        G.homeExtEnd();
        return { h, msg, w, max, look: G.homeBuilding(H1).ext === H1.ext };
      });
      t.eq(r.h, 6, 'derinlik 6 m\'de kaldı'); t.ok(/Bostan/.test(r.msg), 'bostan uyarısı', r.msg);
      t.eq(r.w, 12, 'genişlik en çok 12 m'); t.ok(/En çok/.test(r.max), 'sınır uyarısı', r.max); t.ok(r.look, 'vazgeçince önizleme biter');
    });

    await t.step('kayıt ve yükleme: tasarım, boy ve bekleyen dış iş korunur', async () => {
      const r0 = await p.evaluate(() => {
        G.homeExtStart(H1); const E = G.homeEdit, rows = G.heExtRows(E);
        E.row = rows.indexOf('ro'); G.heExtStep(1); G.homeExtCommit();
        G.saveGame();
        return { ext: JSON.stringify(H1.ext), job: JSON.stringify(H1.plan.reno.map(j => Object.assign({}, j, { done: 0 }))) };
      });
      await p.evaluate(async () => { await G.loadGame(1, 'manual'); });
      await p.waitForFunction(() => G.state === 'play' && G.homes.length && G.homeBuilding(G.homes[0]), null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        const h = G.homes[0], b = G.homeBuilding(h); window.H1 = h; window.B1 = b;
        return { ext: JSON.stringify(h.ext), job: JSON.stringify(h.plan.reno.map(j => Object.assign({}, j, { done: 0 }))), b: [b.w, b.h], same: b.ext === h.ext };   // ilerleme yüklemeden sonra da sürer
      });
      t.eq(r.ext, r0.ext, 'tasarım aynı'); t.eq(r.job, r0.job, 'bekleyen dış iş aynı'); t.eq(r.b, [5, 5], 'boy aynı'); t.ok(r.same, 'bina evin tasarımını okur');
    });

    await t.step('3B: her cephe ve çatı malzemesi binanın parçasında çizilir; panelin düğmeleri çalışır', async () => {
      await p.evaluate(() => { window.__d3Soft = true; G.settings.gfx = 2; G.resize(); const P = G.player; UI.closeAll(); P.x = B1.door.x; P.y = B1.door.y + 30; TH.clearNpcs(); });
      await p.waitForFunction(() => typeof D3 !== 'undefined' && D3.renderer && D3.renderer.gl, null, { timeout: 30000 }).catch(() => {});
      const r = await p.evaluate(() => {
        const out = { v: {}, err: '' }, x0 = Object.assign({}, B1.ext);
        try {
          for (const fa of Object.keys(HOME_FACADES)) for (const ro of Object.keys(HOME_ROOFS)) {
            B1.ext = Object.assign({}, x0, { fa, ro, po: (fa.length + ro.length) % 3 });
            const pt = D3.buildingPart(D3.renderer.gl, G.world, B1);
            out.v[fa + '/' + ro] = pt.mesh.count || pt.mesh.n || 1;
            pt.mesh.dispose();
          }
        } catch (e) { out.err = String(e); }
        B1.ext = H1.ext;
        // panel: satıra tıkla, ▶ değeri değiştirir
        G.homeExtStart(H1);
        const E = G.homeEdit, el = document.getElementById('hedit'), i = G.heExtRows(E).indexOf('tr');
        const t0 = E.draft.tr;
        el.querySelector(`.hx-row[data-r="${i}"] .he-btn[data-d="1"]`).click();
        out.click = [E.row === i, E.draft.tr !== t0];
        el.querySelector('.he-btn[data-he="done"]').click();
        out.closed = !G.homeEdit;
        return out;
      });
      t.eq(r.err, '', 'çizimde hata yok'); t.eq(Object.keys(r.v).length, 24, 'altı cephe × dört çatı');
      t.ok(r.click[0] && r.click[1], 'tıklanan satırda değer değişti'); t.ok(r.closed, 'Vazgeç kapatır');
    });
  },
};
