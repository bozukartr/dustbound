'use strict';
/* Telefon ve tablet (js/touch.js): dokunmatik telefonda ilk açılışta telefon ayarları (tam ekran, Orta grafik, 60 kare,
   kare hızı bekçisi); kısa ekranda ana menü sığar; ilk dokunuşta düğmeler belirir, klavye kullanılınca gizlenir; düğmeler
   ekranın içinde ve üst üste binmez; sol çubuk yürütür, halkanın dışına itince koşturur; Nişan açar ve kapatır, Ateş
   sürüklenince nişan aldırır ve bırakınca ateş eder, ortaya getirilince vazgeçilir; radara dokunmak haritayı açar;
   dokunuşun ardından gelen taklit fare olayları ateş sayılmaz ve
   cihazı klavyeye çevirmez; Etkileşim düğmesinde o anki iş yazar; Silah düğmesine kısa dokunuş yumruk ile son silah arasında
   geçirir; Nişan kişilere de kilitlenir; pencerelerin alt
   simgelerine dokunulur; harita parmakla kıstırılınca yakınlaşır, dokunuş hedef koyar, basılı tutmak işaret adı sorar;
   Silah düğmesi basılı tutulunca çark açık kalır (wheel*): parmak dilimi seçer, bırakınca kuşanılır, öbür yanda kaydırmak sekme değiştirir;
   Kontroller'de Dokunmatik sekmesi; dik tutulunca yön uyarısı. Masaüstünde (dokunmatik yok) düğmeler kurulmaz.
   3B bağlamı kopunca (telefonda uygulama arka plana geçince) çizici yeniden kurulur, ayar Melez'e dönmez.
   Ekran dolmasın: o an işe yaramayacak düğme görünmez (yumrukta Şarjör ve Dövüş, hedefsiz İş, gündüz Fener, seçeneksiz
   Seçenekler), üst sıra boşluksuz; saha notları tek özette, aynısı ×2; istem kutusu boş.
   Nişan: nişan kapalıyken Ateş köşe işaretli düşmana döner (kasabalıya değil), basılı tutunca seri atar; ekranda düşmana
   dokununca nişan açılıp ona kilitlenir (Klasik ve 3B).
   Telefon düzeni (kısa dokunmatik ekran): ana menü simgeli parmak boyu düğmeler; karakter ekranında sekmeler, satırlar ve
   düğmeler ekranda, Hikâye adımında solda belgenin arka yüzü; hoş geldin rehberinin satırları ve düğmesi iki sekmede de ekranda;
   pencereler ekranı doldurur, sekmeler tek satırda kayar ve seçili sekme görünür; 3B'de atta çubuk kameraya göredir. */
module.exports = {
  name: 'Dokunmatik kontroller ve telefon ekranı',
  timeout: 300000,
  async run(t) {
    await t.step('masaüstünde (dokunmatik yok) düğmeler kurulmaz, telefon ayarları uygulanmaz', async () => {
      const d = await t.page();
      const r = await d.evaluate(() => ({ avail: Touch.avail, el: !!document.getElementById('touch'), dev: document.body.classList.contains('touchdev'), mob: G.isMobile(), preset: G.settings.gfxPreset, fs: !!G.settings.fullscreen }));
      t.eq(r, { avail: false, el: false, dev: false, mob: false, preset: 2, fs: false }, 'masaüstü olduğu gibi');
    });

    const W = 844, H = 390;
    const p = await t.page({ touch: true, viewport: { width: W, height: H } });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const center = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
    const tap = async (sel) => { const c = await center(sel); t.ok(c, `${sel} ekranda`); await p.touchscreen.tap(c[0], c[1]); await frames(3); };

    await t.step('telefonda ilk açılış: tam ekran, Orta grafik, 60 kare, kare hızı bekçisi; kısa ekranda ana menü sığar', async () => {
      const r = await p.evaluate(() => ({ mob: G.isMobile(), fs: G.settings.fullscreen, preset: G.settings.gfxPreset, fps: GFX.FPS[G.settings.fpsCap], gm: G.settings.gfxMobile, dev: document.body.classList.contains('touchdev') }));
      t.eq(r, { mob: true, fs: true, preset: 1, fps: 60, gm: true, dev: true }, 'telefon ayarları');
      const fit = await p.evaluate(() => [...document.querySelectorAll('#mm-items .mm-item')].map(e => Math.round(e.getBoundingClientRect().bottom)));
      t.ok(fit.length >= 4 && fit.every(b => b <= H), 'ana menünün bütün seçenekleri ekranda', fit);
    });

    await t.step('ilk dokunuşta dokunmatik kip ve tam ekran (parmak kalkınca); menünün alt satırı tuşsuz', async () => {
      await p.touchscreen.tap(W * 0.7, H * 0.5);
      await frames(3);
      const r = await p.evaluate(() => ({ dev: Input.device, on: Touch.on, cls: document.body.classList.contains('touch'), fs: !!document.fullscreenElement, foot: document.getElementById('mm-foot').textContent }));
      t.eq([r.dev, r.on, r.cls, r.fs], ['touch', true, true, true], 'dokunmatik kip açık, tam ekran');
      t.ok(/dokun/i.test(r.foot) && !/Enter/.test(r.foot), 'alt satır dokunmaya göre', r.foot);
    });

    // kutuların ekranda ve parmak boyunda olduğunu ölçer: [ad, sol, üst, sağ, alt]
    const boxes = (sel, root) => p.evaluate(([s, rt]) => [...(rt ? document.querySelector(rt) : document).querySelectorAll(s)].filter(e => e.offsetParent !== null).map(e => { const b = e.getBoundingClientRect(); return [e.dataset.id || e.dataset.t || e.dataset.act || e.id || e.className, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }), [sel, root]);
    const inView = (B) => B.every(b => b[1] >= 0 && b[2] >= 0 && b[3] <= W && b[4] <= H);
    const overlap = (B) => { const o = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const A = B[i], C = B[j]; if (A[1] < C[3] - 1 && C[1] < A[3] - 1 && A[2] < C[4] - 1 && C[2] < A[4] - 1) o.push(A[0] + '/' + C[0]); } return o; };

    await t.step('telefon ana menüsü: seçenekler simgeli, parmak boyu düğmeler (ilki geniş); hepsi ekranda, birbirine binmez', async () => {
      await p.evaluate(() => Promise.all(document.querySelector('#mm-items').getAnimations({ subtree: true }).filter(a => a.effect.getComputedTiming().endTime < 1e5).map(a => a.finished.catch(() => {}))));   // düğmeler sırayla kayarak gelir: yerlerine otursunlar
      const B = await boxes('#mm-items .mm-item');
      t.ok(B.length >= 4 && inView(B), 'düğmeler ekranda', B);
      t.ok(B.every(b => b[4] - b[2] >= 40), 'en az 40 px yükseklik', B);
      t.eq(overlap(B), [], 'birbirine binmez');
      t.ok(B[0][3] - B[0][1] > (B[1][3] - B[1][1]) * 1.6, 'ilk seçenek geniş', B);
      t.ok(await p.evaluate(() => getComputedStyle(document.querySelector('#mm-items .mm-ic')).display !== 'none'), 'simgeler görünür');
    });

    await t.step('telefonda karakter ekranı: sekmeler, satırlar ve düğmeler parmak boyu ve ekranda; Hikâye adımında solda belgenin arka yüzü', async () => {
      await tap('.mm-item[data-id="new"]');
      await p.waitForFunction(() => !!document.querySelector('#cr-go'), null, { timeout: 20000 });
      await t.sleep(300);
      const tabs = await boxes('.cr-tab'), rows = await boxes('.cr-left .cr-row.nav'), btns = await boxes('.cr-btns .p-item');
      t.ok(tabs.length === 4 && inView(tabs) && tabs.every(b => b[4] - b[2] >= 36), 'sekmeler ekranda, parmak boyu', tabs);
      t.ok(rows.length >= 4 && rows.every(b => b[4] - b[2] >= 40), 'satırlar en az 40 px', rows);
      t.ok(inView(btns) && btns.every(b => b[4] - b[2] >= 40), 'alt düğmeler ekranda, parmak boyu', btns);
      const side = () => p.evaluate(() => ({ stage: getComputedStyle(document.querySelector('.cr-stage')).display !== 'none', back: getComputedStyle(document.querySelector('.cr-right')).display !== 'none', tab: document.querySelector('.create').dataset.tab }));
      t.eq(await side(), { stage: true, back: false, tab: '0' }, 'Kimlik: solda portre');
      await tap('.cr-tab[data-t="3"]');
      t.eq(await side(), { stage: false, back: true, tab: '3' }, 'Hikâye: solda belgenin arka yüzü');
      const go = await boxes('#cr-go');
      t.ok(inView(go), 'Hayata Başla ekranda', go);
      // ana menüye dön (yeni hayat aşağıda klavyeyle başlar)
      await p.evaluate(() => { UI.closeAll(); UI.showMainMenu(); });
      await frames(3);
    });

    await t.newGame({ page: p });
    await p.evaluate(() => {
      UI.closeAll(); TH.clearNpcs();
      const s = TH.openSpot(); TH.goto(s[0], s[1]);
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
    });

    await t.step('dokununca düğmeler belirir; hepsi ekranın içinde ve birbirine binmez', async () => {
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(3);
      const r = await p.evaluate(() => {
        const R = [...document.querySelectorAll('#touch .tb')].filter(e => getComputedStyle(e).display !== 'none').map(e => { const b = e.getBoundingClientRect(); return { a: e.dataset.tb, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
        const over = [];
        for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const A = R[i], B = R[j]; if (A.l < B.r - 1 && B.l < A.r - 1 && A.t < B.b - 1 && B.t < A.b - 1) over.push(A.a + '/' + B.a); }
        return { vis: Touch.vis, hidden: document.getElementById('touch').classList.contains('hidden'), n: R.length, out: R.filter(b => b.l < 0 || b.t < 0 || b.r > innerWidth || b.b > innerHeight).map(b => b.a), over };
      });
      t.ok(r.vis && !r.hidden, 'düğmeler görünür', r);
      t.ok(r.n >= 10, 'düğmeler kuruldu (o an işe yaramayanlar gizli)', r.n);
      t.eq(r.out, [], 'hepsi ekranın içinde');
      t.eq(r.over, [], 'hiçbiri üst üste binmiyor');
    });

    await t.step('sol çubuk yürütür; halkanın dışına itince koşturur; bırakınca durur', async () => {
      const x0 = await p.evaluate(() => G.player.x), sx = 130, sy = H - 110;
      await touch('touchStart', [[sx, sy, 1]]);
      for (let i = 1; i <= 4; i++) { await touch('touchMove', [[sx + i * 8, sy, 1]]); await frames(1); }
      await t.sleep(500);
      const walk = await p.evaluate(() => ({ x: G.player.x, run: G.player.sprinting, ax: Input.axes[0] }));
      t.ok(walk.x > x0 + 5 && !walk.run && walk.ax > 0.4, 'itince sağa yürür', { x0, walk });
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[sx + 32 + i * 10, sy, 1]]); await frames(1); }
      await t.sleep(300);
      const run = await p.evaluate(() => ({ run: G.player.sprinting, ring: document.querySelector('#touch .t-stick').classList.contains('run') }));
      t.ok(run.run && run.ring, 'halkanın dışında koşar, halka parlar', run);
      await touch('touchEnd', []);
      await frames(3);
      const stop = await p.evaluate(() => ({ ax: Input.axes[0], mv: Input.moveVec().m }));
      t.eq([stop.ax, stop.mv], [0, 0], 'bırakınca durur');
    });

    await t.step('Nişan düğmesi açar ve kapatır; Ateş bir mermi atar', async () => {
      await p.evaluate(() => { const P = G.player; P.weapons.add('cattleman'); P.weapon = 'cattleman'; P.clip.cattleman = 6; P.ammo.pistol = 24; P.reloadT = 0; });
      await frames(3);
      await tap('#touch [data-tb="aim"]');
      await t.sleep(400);
      const on = await p.evaluate(() => ({ aiming: G.player.aiming, act: Touch.btns.aim.el.classList.contains('act'), ad: Touch.btns.aim.lb.textContent }));
      t.ok(await p.evaluate(() => Touch.btns.reload.el.classList.contains('off')), 'dolu şarjörle Şarjör gizli');
      t.ok(on.aiming && on.act && on.ad === 'Bırak', 'dokununca nişan açık kalır, düğme Bırak olur', on);
      const c0 = await p.evaluate(() => G.player.clip.cattleman);
      await tap('#touch [data-tb="fire"]');
      await t.sleep(300);
      t.eq(await p.evaluate(() => G.player.clip.cattleman), c0 - 1, 'Ateş bir mermi attı');
      await tap('#touch [data-tb="aim"]');
      await t.sleep(200);
      await frames(3);
      t.eq(await p.evaluate(() => [G.player.aiming, Touch.aimOn, Touch.btns.aim.lb.textContent]), [false, false, 'Nişan'], 'yeniden dokununca kapanır');
    });

    const k0 = await p.evaluate(() => Touch.tk);
    await t.step('Ateş düğmesi sürüklenince o yöne nişan alınır, bırakınca bir mermi gider; ortaya getirip bırakmak vazgeçirir', async () => {
      const f = await center('#touch [data-tb="fire"]');
      await p.evaluate(() => { const P = G.player; P.clip.cattleman = 6; P.reloadT = 0; window.__ents = G.ents; G.ents = G.ents.filter(e => e === P || e === G.horse); });
      await touch('touchStart', [[f[0], f[1], 7]]);
      await touch('touchMove', [[f[0], f[1] - 24 * k0, 7]]);
      await touch('touchMove', [[f[0], f[1] - 50 * k0, 7]]);
      await t.sleep(350); await frames(6);
      const d = await p.evaluate(() => ({ aiming: G.player.aiming, clip: G.player.clip.cattleman, ang: G.player.aimAng, halka: document.querySelector('#touch .t-aim').classList.contains('show'), want: Math.atan2(-Math.cos(D3.on3D() ? D3.state.yaw : 0), -Math.sin(D3.on3D() ? D3.state.yaw : 0)) }));
      t.ok(d.aiming && d.halka && d.clip === 6, 'sürüklerken nişan açık, halka görünür, ateş yok', d);
      t.ok(Math.abs(Math.atan2(Math.sin(d.ang - d.want), Math.cos(d.ang - d.want))) < 0.05, 'yukarı sürüklemek ekranın yukarısına nişan aldırır', d);
      await touch('touchEnd', []);
      await t.sleep(250); await frames(3);
      const a = await p.evaluate(() => ({ clip: G.player.clip.cattleman, ang: G.player.aimAng, aiming: G.player.aiming }));
      t.ok(a.clip === 5 && a.aiming && Math.abs(a.ang - d.ang) < 0.05, 'bırakınca aynı yöne tek mermi, nişan kısa süre kalır', a);
      await t.sleep(1500); await frames(3);
      t.eq(await p.evaluate(() => [G.player.aiming, Touch.act.aim]), [false, false], 'sonra kendiliğinden kapanır');
      await touch('touchStart', [[f[0], f[1], 7]]);
      await touch('touchMove', [[f[0] - 50 * k0, f[1], 7]]);
      await frames(3);
      await touch('touchMove', [[f[0] - 3, f[1] + 2, 7]]);
      await frames(3);
      await touch('touchEnd', []);
      await t.sleep(300); await frames(3);
      t.eq(await p.evaluate(() => [G.player.clip.cattleman, G.player.aiming]), [5, false], 'ortada bırakınca ateş edilmez');
      await p.evaluate(() => { G.ents = window.__ents; });
    });

    await t.step('kilitliyken ekranın sağında hızla yana savurmak o yandaki hedefe geçirir', async () => {
      await p.evaluate(() => {
        const P = G.player; P.clip.cattleman = 6; P.ang = 0; window.__ents = G.ents; G.ents = G.ents.filter(e => e === P || e === G.horse);
        const spot = (l) => l.find(([x, y]) => G.los(P.x, P.y, P.x + x, P.y + y)) || l[0];
        const mk = ([x, y]) => { const n = new NPC(P.x + x, P.y + y, 'bandit', { sex: 'm' }); n.say = () => {}; n.update = () => {}; n.hostile = true; n.hp = n.maxHp = 99999; G.addEnt(n); return n; };
        window.__sol = mk(spot([[-60, 0], [-50, 20], [-50, -20], [-40, 0]])); window.__sag = mk(spot([[60, 0], [50, 20], [50, -20], [40, 0]]));
      });
      await tap('#touch [data-tb="aim"]');
      await frames(4);
      const swipe = async (dx) => { const x0 = W * 0.66 - dx / 2, y = H * 0.3; await touch('touchStart', [[x0, y, 4]]); await touch('touchMove', [[x0 + dx * 0.5, y, 4]]); await touch('touchMove', [[x0 + dx, y + 2, 4]]); await touch('touchEnd', []); await frames(4); };
      const who = () => p.evaluate(() => (G.player.lockTarget === window.__sag ? 'sağ' : G.player.lockTarget === window.__sol ? 'sol' : 'yok'));
      await swipe(-90 * k0); const a = await who();
      await swipe(90 * k0); const b = await who();
      t.eq([a, b], ['sol', 'sağ'], 'sola, sonra sağa');
      await p.evaluate(() => { Touch.clearAim(); G.ents = window.__ents; });
      await frames(3);
    });

    await t.step('Nişan düğmesi kişilere de kilitlenir: kasabalı, hayvan, saldıran önce; çocuk hedef değil; hedef düşünce yanındaki kasabalıya geçmez', async () => {
      await p.evaluate(() => {
        const P = G.player; P.clip.cattleman = 6; P.reloadT = 0; P.weapon = 'cattleman'; P.ang = 0; window.__ents = G.ents; G.ents = G.ents.filter(e => e === P || e === G.horse);
        window.__los = G.los; G.los = () => true;
        window.KOY = (l) => { Touch.clearAim(); G.ents = G.ents.filter(e => e === P || e === G.horse); const o = {}; for (const [k, kind, x, y, f] of l) { const e = kind === 'animal' ? new Animal(P.x + x, P.y + y, 'deer') : new NPC(P.x + x, P.y + y, kind, { sex: 'm' }); e.say = () => {}; e.update = () => {}; e.hp = e.maxHp = 99999; Object.assign(e, f || {}); G.addEnt(e); o[k] = e; } return (window.KIM = o); };
        window.AD = () => Object.keys(KIM).find(k => KIM[k] === G.player.lockTarget) || null;
      });
      const bas = async (l) => { await p.evaluate((l) => { KOY(l); }, l); await frames(2); await tap('#touch [data-tb="aim"]'); await frames(5); return p.evaluate(() => AD()); };
      t.eq(await bas([['kasabalı', 'traveler', 60, 6]]), 'kasabalı', 'yalnız kasabalı varken ona');
      const isaret = await p.evaluate(() => [G.player.aiming, Math.abs(angDiff(G.player.aimAng, G.player.angTo(KIM['kasabalı']))) < 0.02, G.player.targetClass(KIM['kasabalı']) >= 2.5]);
      t.eq(isaret, [true, true, false], 'nişan onun üstünde, köşeler beyaz (düşman değil)');
      t.eq(await bas([['kasabalı', 'traveler', 45, 0], ['geyik', 'animal', 110, 10]]), 'kasabalı', 'yakındaki kişi uzaktaki hayvandan önce');
      t.eq(await bas([['kasabalı', 'traveler', 120, 0], ['geyik', 'animal', 45, 10]]), 'geyik', 'yakındaki hayvan uzaktaki kişiden önce');
      t.eq(await bas([['kasabalı', 'traveler', 40, 0], ['haydut', 'bandit', -90, 20, { hostile: true, aggro: true }]]), 'haydut', 'saldıran varken önce o (arkada bile)');
      t.eq(await bas([['çocuk', 'traveler', 40, 0, { child: true }]]), null, 'çocuk hedef değil');
      t.eq(await bas([['kanun', 'deputy', 50, 0]]), 'kanun', 'kanun adamı da hedeftir');
      // elini kaldırınca kilit düşmez; bir an kapanınca da; haydut düşünce yanındaki kasabalıya geçmez, kamera ona dönünce geçer
      await p.evaluate(() => { KIM.kanun.state = 'surrender'; }); await frames(6); t.eq(await p.evaluate(() => AD()), 'kanun', 'teslim olana kilit sürer');
      const r = await bas([['haydut', 'bandit', 60, 0, { hostile: true, aggro: true }], ['kasabalı', 'traveler', 70, 6]]);
      await p.evaluate(() => { G.los = () => false; }); await frames(3); const gizli = await p.evaluate(() => AD()); await p.evaluate(() => { G.los = () => true; });
      await p.evaluate(() => { KIM.haydut.dead = true; }); await frames(20); const sonra = await p.evaluate(() => [AD(), Touch.aimOn]);
      t.eq([r, gizli, sonra], ['haydut', 'haydut', [null, true]], 'kısa süre gizlenince kilit sürer; düşünce kasabalıya geçmez, nişan açık kalır');
      await p.evaluate(() => { Touch.shy = false; G.player.aimAng = G.player.angTo(KIM['kasabalı']); if (D3.on3D()) D3.state.yaw = Math.atan2(-Math.cos(G.player.aimAng), -Math.sin(G.player.aimAng)); }); await frames(12);
      t.eq(await p.evaluate(() => AD()), 'kasabalı', 'kamera ona çevrilince kilitlenir');
      // Ateş sürüklenince de kişiye yapışır
      await p.evaluate(() => { KOY([['kasabalı', 'traveler', 60, 0]]); }); const f = await center('#touch [data-tb="fire"]');
      const d = await p.evaluate(() => { const a = G.player.angTo(KIM['kasabalı']), y = D3.on3D() ? D3.state.yaw : 0, c = Math.cos(y), s = Math.sin(y), x = Math.cos(a), z = Math.sin(a); return [c * x - s * z, s * x + c * z]; });
      await touch('touchStart', [[f[0], f[1], 7]]); for (const k of [24, 50]) { await touch('touchMove', [[f[0] + d[0] * k * k0, f[1] + d[1] * k * k0, 7]]); await frames(2); }
      await frames(4); t.eq(await p.evaluate(() => AD()), 'kasabalı', 'sürükleyince o yöndeki kişiye');
      await touch('touchMove', [[f[0], f[1], 7]]); await frames(2); await touch('touchEnd', []); await frames(3);
      await p.evaluate(() => { Touch.clearAim(); G.los = window.__los; G.ents = window.__ents; const h = G.horse; if (h) { h.state = 'idle'; h.t = 0; h.spd = 0; } }); await frames(3);
    });

    // bağlama göre düğmeler: (ad → görünür mü)
    const vis = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#touch .tb')].map(e => [e.dataset.tb, getComputedStyle(e).display !== 'none'])));
    await t.step('düğmeler bağlama göre: o an işe yaramayacak düğme görünmez (Şarjör, Dövüş, İş, Fener, Seçenekler); üst sıra boşluksuz dizilir', async () => {
      await p.evaluate(() => { const P = G.player; P.weapon = 'fists'; P.addItem('lantern', 1, true); P.lantern = false; G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60; const h = G.horse; if (h) { h.x = P.x + 300; h.y = P.y; } });
      await t.sleep(500);   // üst sıra saniyede dört kez yoklanır
      let v = await vis();
      t.eq([v.reload, v.melee, v.work, v.lantern, v.context, v.deadeye], [false, false, false, false, false, false], 'yumrukla, gündüz, hedefsiz');
      t.ok(v.fire && !v.aim && v.interact && v.wheel && v.crouch, 'yumrukla Nişan gizli, ana düğmeler yerinde', v);
      t.eq(v.whistle, await p.evaluate(() => !!G.horse), 'Islık yalnız atın varken');
      await p.evaluate(() => { G.player.weapon = 'cattleman'; G.player.clip.cattleman = 4; G.clock = Math.floor(G.clock / 1440) * 1440 + 22 * 60; });
      await t.sleep(500);
      v = await vis();
      t.eq([v.reload, v.melee, v.lantern], [true, true, true], 'tabancayla Şarjör ve Dövüş, gece Fener');
      const row = await p.evaluate(() => ({ tk: Touch.tk, xs: CTX_ROW.filter(a => getComputedStyle(Touch.btns[a].el).display !== 'none').map(a => Touch.btns[a].el.getBoundingClientRect().left) }));
      t.ok(row.xs.length >= 2 && row.xs.every((x, i) => !i || Math.abs(x - row.xs[i - 1] - 52 * row.tk) < 1.5), 'üst sırada görünenler boşluksuz', row);
      await p.evaluate(() => { G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60; });
    });

    await t.step('nişan kapalıyken Ateş köşe işaretli düşmana döner (arkadaki saldırgan dahil, kasabalı hariç); basılı tutunca seri atar; ekranda birine dokununca nişan açılıp ona kilitlenir', async () => {
      await p.evaluate(() => {
        const P = G.player; P.weapon = 'cattleman'; P.clip.cattleman = 6; P.ammo.pistol = 24; P.reloadT = 0; P.ang = 0; Touch.aimOn = false; Touch.act.aim = false;
        // kıpırdamayan haydut (arkada-yanda) ve önde bir kasabalı
        const mk = (a, d, role, hostile) => { const n = new NPC(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, role, { sex: 'm' }); n.say = () => {}; n.update = () => {}; n.hostile = hostile; n.hp = n.maxHp = 99999; G.addEnt(n); return n; };
        window.__b = mk(2.2, 70, 'bandit', true); window.__f = mk(0.1, 40, 'traveler', false);
      });
      await frames(12);
      t.ok(await p.evaluate(() => G.player.autoT === window.__b), 'yumuşak kilit haydutta (öndeki kasabalı seçilmez)');
      await tap('#touch [data-tb="fire"]');
      const r = await p.evaluate(() => { const P = G.player; return { clip: P.clip.cattleman, da: Math.abs(angDiff(P.aimAng, P.angTo(window.__b))), face: Math.abs(angDiff(P.ang, P.angTo(window.__b))) }; });
      t.ok(r.clip === 5 && r.da < 0.05 && r.face < 0.3, 'Ateş haydutun yönünde, oyuncu ona döndü', r);
      const f = await center('#touch [data-tb="fire"]');
      await touch('touchStart', [[f[0], f[1], 7]]);
      await t.sleep(1600);
      await touch('touchEnd', []);
      await frames(2);
      const n2 = await p.evaluate(() => G.player.clip.cattleman);
      t.ok(n2 <= 3, 'basılı tutunca seri atış', n2);
      await p.evaluate(() => { const P = G.player; P.clip.cattleman = 6; P.reloadT = 0; });
      // ekranda kasabalıya dokunmak ona, haydutun üstüne dokunmak haydute kilitler; çubuk yarısındaki dokunuş kasabalıya silah doğrultmaz
      const at = (k) => p.evaluate((k) => { const e = window[k], q = G.toScreen(e.x, e.y - 8); return [q.x, q.y]; }, k);
      const qf = await at('__f');
      t.eq(await p.evaluate((q) => { const r = [Touch.tapAim(q[0], q[1], true), Touch.aimOn]; return r; }, qf), [false, false], 'çubuk yarısında kasabalıya dokunuş nişan açmaz');
      await p.touchscreen.tap(Math.max(qf[0], W / 2 + 4), qf[1]);
      await frames(6);
      const fk = await p.evaluate(() => [Touch.aimOn, G.player.lockTarget === window.__f, G.player.aiming]);
      t.eq(fk, [true, true, true], 'kasabalıya dokununca nişan ona kilitlenir');
      const qb = await at('__b');
      await p.touchscreen.tap(qb[0], qb[1]);
      await frames(8);
      const k = await p.evaluate(() => ({ lock: G.player.lockTarget === window.__b, aiming: G.player.aiming, on: Touch.aimOn }));
      t.ok(k.lock && k.aiming && k.on, 'dokunulan haydut kilitlendi, nişan açık', k);
      await tap('#touch [data-tb="aim"]');
      await frames(3);
      t.ok(await p.evaluate(() => !Touch.aimOn && !G.player.lockTarget), 'Nişana dokunmak gerçek hedefi bırakır');
      // silah sesi atı ürkütür (G.noise): sonraki adımlar için sakinleştir
      await p.evaluate(() => { window.__b.remove = true; window.__f.remove = true; const h = G.horse; if (h) { h.state = 'idle'; h.t = 0; h.spd = 0; } });
      await frames(3);
    });

    await t.step('saha notlarında tek özet, tekrar sayacı, dokunarak okuma ve güvenli kapatma', async () => {
      await p.evaluate(() => {
        for (const f of UI.feedItems) f.e.remove(); UI.feedItems.length = 0;
        UI.el.toasts.replaceChildren(); UI.toastQ = [];
        for (let i = 0; i < 5; i++) UI.feed('deneme ' + i);
        UI.feed('aynı'); UI.feed('aynı');
        UI.toast('Bir', 'iki', 'ach'); UI.toast('Üç', 'dört', 'skill');
        const P = G.player, h = G.horse; if (h) { h.x = P.x + 16; h.y = P.y; h.vx = h.vy = 0; }
      });
      await frames(8);
      const r = await p.evaluate(() => ({
        n: UI.el.feed.children.length, toasts: UI.el.toasts.children.length,
        count: MobileNotes.items.find(n => n.html === 'aynı')?.count,
        news: MobileNotes.items.some(n => n.kind === 'news' && n.html.includes('dört')),
        preview: document.querySelectorAll('#touch .tn-button.show').length, unread: MobileNotes.unread,
        clip: G.player.clip.cattleman, pr: UI.el.prompts.innerHTML, hint: !!UI.touchHint?.e,
      }));
      t.eq([r.n, r.toasts, r.count, r.news, r.preview], [0, 0, 2, true, 1], 'akış ve pankart yerine tek özet, sayaç ve haber');
      t.ok(r.unread > 0, 'okunmamış not rozeti');
      if (r.hint) t.eq(r.pr, '', 'istem kutusu boş (iş düğmede yazar)');
      const B = [...await boxes('#touch .tb'), ...await boxes('#touch .tn-button'), ...await boxes('#hud-bl')];
      t.eq(overlap(B).filter(o => /tn-button|hud-bl/.test(o)), [], 'özet ve radar düğmelere ve birbirine binmez');
      await tap('#touch .tn-button');
      // okununca sayaç sıfırlanır (pencere açıkken gelen yeni bir olay yeniden saydırabilir: açılır açılmaz bakılır)
      await p.waitForFunction(() => UI.isModal() && UI.top().el.classList.contains('tn-panel') && !Touch.vis, null, { timeout: 3000 }).catch(() => {});
      const not = await p.evaluate(() => ({ cls: UI.top() && UI.top().el.className, var: !!UI.top() && UI.top().el.textContent.includes('aynı'), unread: MobileNotes.unread, son: MobileNotes.items[0] && MobileNotes.items[0].html, vis: Touch.vis }));
      t.ok(/tn-panel/.test(not.cls) && not.var && !not.vis && not.unread <= 1, 'notlar okundu, kontroller gizli', not);
      await tap('.tn-panel .p-close');
      await t.sleep(400);
      t.eq(await p.evaluate(() => [!!UI.isModal(), Touch.vis, G.player.clip.cattleman]), [false, true, r.clip], 'ateş etmeden oyuna geri dönüldü');
    });

    await t.step('pencere: düğmeyle açılır, alttaki ✕ simgesine dokununca kapanır; dokunuş ateş sayılmaz, kip dokunmatikte kalır', async () => {
      const c0 = await p.evaluate(() => G.player.clip.cattleman);
      await tap('#touch [data-tb="satchel"]');
      await t.sleep(400);
      const open = await p.evaluate(() => ({ m: UI.isModal(), cls: UI.top() && UI.top().el.className, vis: Touch.vis, back: (document.querySelector('.modal [data-act="back"]') || {}).textContent }));
      t.ok(open.m && /satchel/.test(open.cls) && !open.vis, 'çanta açıldı, düğmeler gizlendi', open);
      t.ok(/✕/.test(open.back || ''), 'kapatma simgesi dokunmatik', open.back);
      await tap('.modal [data-act="back"]');
      await t.sleep(400);
      const r = await p.evaluate(() => ({ m: UI.isModal(), dev: Input.device, clip: G.player.clip.cattleman, vis: Touch.vis }));
      t.eq([r.m, r.dev, r.clip, r.vis], [false, 'touch', c0, true], 'kapandı, ateş edilmedi, düğmeler geri geldi');
    });

    await t.step('Etkileşim düğmesinde o an yapılacak iş yazar ve düğme parlar', async () => {
      await p.evaluate(() => { const P = G.player, h = G.horse; if (h) { h.x = P.x + 16; h.y = P.y; h.vx = h.vy = 0; } });
      await frames(8);
      const r = await p.evaluate(() => { const b = document.querySelector('#touch [data-tb="interact"]'); return { hint: UI.touchHint && UI.touchHint.e, lbl: b.querySelector('.tl').textContent, ctx: b.classList.contains('ctx'), horse: !!G.horse }; });
      if (!r.horse) return;
      t.ok(r.hint && r.lbl === r.hint.replace(/<[^>]*>/g, '').trim() && r.ctx, 'düğmede işin adı', r);
    });

    await t.step('dokunarak geniş radar ve atın diğer seçenekleri açılır', async () => {
      await tap('#touch [data-tb="radar"]'); await frames(3);
      t.ok(await p.evaluate(() => UI.hudX > 0), 'radar genişledi');
      await tap('#touch [data-tb="radar"]'); await frames(3);
      t.ok(await p.evaluate(() => !(UI.hudX > 0)), 'radar küçüldü');
      await p.evaluate(() => { const P = G.player, h = G.horse; h.x = P.x + 16; h.y = P.y; });
      // Seçenekler düğmesi birden çok seçeneği olan hedefin yanında belirir (üst sıra saniyede dört kez yoklanır)
      await p.waitForFunction(() => getComputedStyle(Touch.btns.context.el).display !== 'none', null, { timeout: 5000 });
      await tap('#touch [data-tb="context"]'); await frames(4);
      t.ok(await p.evaluate(() => TH.menuLabels().length > 1 && !G.player.riding), 'ata binmeden seçenekler açıldı');
      await p.evaluate(() => UI.closeAll()); await frames(4);
    });

    await t.step('Silah düğmesine kısa dokunmak yumruk ile son silah arasında geçirir, çark açılmaz; elde alet varsa silaha döner', async () => {
      await p.evaluate(() => { const P = G.player; P.weapons.add('knife'); P.weapons.add('cattleman'); P.equipWeapon('knife'); P.lastWeapon = 'cattleman'; window.__ac = 0; const o = UI.openWheel; UI.openWheel = function () { window.__ac++; return o.apply(this, arguments); }; });
      await frames(3); const w = [];
      for (let i = 0; i < 4; i++) { await tap('#touch [data-tb="wheel"]'); await frames(4); w.push(await p.evaluate(() => G.player.weapon + (G.wheelOpen ? ' çark' : ''))); }
      t.eq(w, ['fists', 'knife', 'fists', 'knife'], 'yumruk, son silah, yumruk, son silah');
      await p.evaluate(() => { const P = G.player; P.addItem('lantern', 1, true); P.equipWeapon('cattleman'); P.heldTool = 'lantern'; }); await frames(2);
      await tap('#touch [data-tb="wheel"]'); await frames(4);
      t.eq(await p.evaluate(() => [G.player.heldTool || null, G.player.weapon, window.__ac, Touch.vis]), [null, 'cattleman', 0, true], 'alet kalkar, silah gelir; çark hiç açılmadı, düğmeler yerinde');
      await p.evaluate(() => { G.player.equipWeapon('knife'); });
    });

    await t.step('Silah düğmesi basılı tutulunca çark açık kalır; aynı parmak dilimi seçer, bırakınca kuşanır, ortada bırakmak vazgeçer', async () => {
      await p.evaluate(() => { G.player.weapons.add('knife'); G.player.weapons.add('cattleman'); G.player.equipWeapon('fists'); });
      const c = await center('#touch [data-tb="wheel"]'), yon = (id) => p.evaluate((id) => { const N = WHEEL_SLOTS.length, i = WHEEL_SLOTS.findIndex(sl => sl.w.includes(id)), a = (i / N) * TAU - Math.PI / 2; return [i, Math.cos(a), Math.sin(a)]; }, id);
      const [i, kx, ky] = await yon('knife');
      await touch('touchStart', [[c[0], c[1], 1]]); t.eq(await p.evaluate(() => G.wheelOpen), false, 'basar basmaz açılmaz'); await t.sleep(350); await frames(3);
      t.eq(await p.evaluate(() => [G.wheelOpen, G.wheelHold, Touch.vis, getComputedStyle(document.querySelector('#touch .tb-fire')).visibility]), [true, true, true, 'hidden'], 'çark açık, düğmeler gizli');
      for (const k of [12, 28, 44]) { await touch('touchMove', [[c[0] + kx * k, c[1] + ky * k, 1]]); await frames(1); }
      await frames(3); t.eq(await p.evaluate(() => [UI.wheelSelP[0], UI.wheelHover]), [i, true], 'parmağın yönündeki dilim');
      // yön değişince seçim de değişir (taban parmağı izler)
      const [i2, qx, qy] = await yon('cattleman'); for (const k of [0.3, 0.7, 1]) { await touch('touchMove', [[c[0] + (kx + (qx - kx) * k) * 44, c[1] + (ky + (qy - ky) * k) * 44, 1]]); await frames(1); }
      await frames(3); t.eq(await p.evaluate(() => UI.wheelSelP[0]), i2, 'başka yöne kayınca başka dilim');
      await touch('touchEnd', []); await frames(5);
      t.eq(await p.evaluate(() => [G.wheelOpen, G.player.weapon, Touch.wh, document.querySelector('#touch').classList.contains('wheeling')]), [false, 'cattleman', null, false], 'bırakınca kuşanıldı');
      await touch('touchStart', [[c[0], c[1], 1]]); await t.sleep(300); await touch('touchMove', [[c[0] + kx * 44, c[1] + ky * 44, 1]]); await frames(3); const b = await p.evaluate(() => [Touch.wh.x0, Touch.wh.y0]);
      await touch('touchMove', [[b[0], b[1], 1]]); await frames(3); await touch('touchEnd', []); await frames(5);
      t.eq(await p.evaluate(() => [G.wheelOpen, G.player.weapon]), [false, 'cattleman'], 'ortada bırakınca silah değişmez');
    });
    await t.step('çark basılıyken öbür yanda sağa ya da sola kaydırmak sekme değiştirir, dokunmak aynı türde sıradakine geçer; yürüyen parmak yürümeyi sürdürür', async () => {
      const c = await center('#touch [data-tb="wheel"]'), Y = H * 0.6, sayfa = () => p.evaluate(() => UI.wheelPage);
      const kay = async (x0, x1) => { await touch('touchStart', [[c[0], c[1], 1], [x0, Y, 2]]); for (let k = 1; k <= 4; k++) await touch('touchMove', [[c[0], c[1], 1], [x0 + (x1 - x0) * k / 4, Y, 2]]); await touch('touchEnd', [[x1, Y, 2]]); await frames(3); };   // touchEnd: kalkan parmak
      await touch('touchStart', [[c[0], c[1], 1]]); await t.sleep(300); await frames(2); t.eq(await sayfa(), 0, 'Silahlar');
      await kay(100, 170); t.eq(await sayfa(), 1, 'sağa kaydır: Eşyalar'); await kay(170, 100); t.eq(await sayfa(), 0, 'sola: Silahlar'); await kay(170, 100); t.eq(await sayfa(), 2, 'sola: Aletler');
      t.eq(await p.evaluate(() => [...document.querySelectorAll('.t-sw span')].map(n => n.textContent)), ['Eşyalar', 'Silahlar'], 'kaydırma alanında komşu sekmeler');
      await kay(100, 170); await p.evaluate(() => { G.player.weapons.add('schofield'); });
      const [ax, ay] = await p.evaluate(() => { const i = WHEEL_SLOTS.findIndex(sl => sl.w.includes('cattleman')), a = (i / WHEEL_SLOTS.length) * TAU - Math.PI / 2; UI.renderWheel(); return [Math.cos(a), Math.sin(a)]; }), m = [c[0] + ax * 40, c[1] + ay * 40, 1];
      await touch('touchMove', [m]); await frames(3); const sec = () => p.evaluate(() => UI.wheelPickOf(0, UI.wheelSelP[0]).id), n = await p.evaluate(() => UI.wheelEntries(0, UI.wheelSelP[0]).length), a = await sec();
      await touch('touchStart', [m, [120, Y, 2]]); await touch('touchEnd', [[120, Y, 2]]); await frames(3); const b = await sec(); t.ok(n > 1 && a !== b, 'aynı türde sıradaki', { n, a, b });
      await touch('touchEnd', []); await frames(5); t.eq(await p.evaluate(() => [G.wheelOpen, G.player.weapon]), [false, b], 'sıradaki silah kuşanıldı');
      // yürürken: sol parmak çubukta, sağ parmak çarkta
      await touch('touchStart', [[120, H - 100, 2]]); await touch('touchMove', [[190, H - 100, 2]]); await frames(4); const run = await p.evaluate(() => Input.axes[0]);
      await touch('touchStart', [[190, H - 100, 2], [c[0], c[1], 1]]); await t.sleep(300); await frames(2); const ic = await p.evaluate(() => [G.wheelOpen, Input.axes[0], UI.wheelPage]);
      await touch('touchMove', [[250, H - 100, 2], [c[0], c[1], 1]]); await frames(3); const kaydi = await sayfa(); await touch('touchEnd', [[c[0], c[1], 1]]); await frames(5);
      const son = await p.evaluate(() => [G.wheelOpen, Input.axes[0], !!Touch.stick]); await touch('touchEnd', []); await frames(3);
      t.ok(run > 0.5 && ic[0] && ic[1] === run && ic[2] === 0 && kaydi === 1, 'çark açıkken aynı yöne yürür, aynı parmak sekme kaydırır', { run, ic, kaydi }); t.ok(!son[0] && son[1] > 0.5 && son[2], 'kapanınca çubuk sürer', son);
      t.eq(await p.evaluate(() => [Input.axes[0], Touch.stick]), [0, null], 'parmak kalkınca durur');
      // pencere odağı kaybolunca (arama geldi) seçmeden kapanır
      const w0 = await p.evaluate(() => G.player.weapon); await touch('touchStart', [[c[0], c[1], 1]]); await t.sleep(300); await touch('touchMove', [[c[0], c[1] - 44, 1]]); await frames(3); await p.evaluate(() => Touch.reset()); await frames(4); await touch('touchEnd', []); await frames(3);
      t.eq(await p.evaluate(() => [G.wheelOpen, G.wheelHold, G.player.weapon, Touch.vis]), [false, false, w0, true], 'seçmeden kapandı');
      // solak düzen: düğme solda, sekmeler sağda kaydırılır; Aletler'de bırakınca kullanılır
      await p.evaluate(() => { G.settings.tkLeft = true; Touch.layout(); G.player.addItem('lantern', 1, true); G.player.lantern = false; }); await frames(2);
      const s = await center('#touch [data-tb="wheel"]'); await touch('touchStart', [[s[0], s[1], 1]]); await t.sleep(300); await frames(2);
      const yan = async (x0, x1) => { await touch('touchStart', [[s[0], s[1], 1], [x0, Y, 2]]); for (let k = 1; k <= 4; k++) await touch('touchMove', [[s[0], s[1], 1], [x0 + (x1 - x0) * k / 4, Y, 2]]); await touch('touchEnd', [[x1, Y, 2]]); await frames(3); return sayfa(); };
      t.eq([await yan(200, 130), await yan(W - 100, W - 170)], [0, 2], 'yalnız öbür yarı sayılır, sola: Aletler');
      const [fx, fy] = await p.evaluate(() => { const S = UI.wheelSlots(2), i = S.findIndex(q => q.includes('lantern')), a = (i / S.length) * TAU - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; });
      await touch('touchMove', [[s[0] + fx * 44, s[1] + fy * 44, 1]]); await frames(3); await touch('touchEnd', []); await frames(5); t.eq(await p.evaluate(() => [G.wheelOpen, G.player.lantern]), [false, true], 'fener yakıldı');
      await p.evaluate(() => { G.settings.tkLeft = false; Touch.layout(); G.player.lantern = false; G.player.heldTool = null; G.player.equipWeapon('knife'); UI.wheelSelP[2] = 0; }); await frames(2);
    });
    await p.evaluate(() => { G.player.weapons.delete('schofield'); G.player.equipWeapon('knife'); });
    await t.step('radara dokunmak haritayı açar; radarın üstünden sürüklemek açmaz', async () => {
      const r = await center('#radar'), z = await p.evaluate(() => { const a = document.querySelector('#touch .tz-map').getBoundingClientRect(), b = document.querySelector('#radar').getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.right - b.right, a.bottom - b.bottom].map(v => Math.abs(v)); });
      t.ok(z.every(v => v < 14), 'dokunma alanı radarın üstünde', z);
      await touch('touchStart', [[r[0], r[1], 5]]); await touch('touchMove', [[r[0] + 90, r[1] + 10, 5]]); await touch('touchEnd', []);
      await t.sleep(200);
      t.eq(await p.evaluate(() => UI.mapShown()), false, 'sürükleyince açılmaz');
      await p.touchscreen.tap(r[0], r[1]);
      await t.sleep(500);
      t.eq(await p.evaluate(() => UI.mapShown()), true, 'dokununca harita açıldı');
      await p.evaluate(() => UI.closeAll());
      await frames(3);
    });

    await t.step('harita: düğmeyle açılır; kıstırınca yakınlaşır, dokunuş hedef koyar, basılı tutmak işaret adı sorar', async () => {
      await p.evaluate(() => G.setWaypoint(null));
      await tap('#touch [data-tb="map"]');
      await t.sleep(500);
      t.ok(await p.evaluate(() => UI.mapShown()), 'harita açık');
      const z0 = await p.evaluate(() => UI.map.zoom);
      await touch('touchStart', [[W / 2 - 40, H / 2, 1], [W / 2 + 40, H / 2, 2]]);
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[W / 2 - 40 - i * 12, H / 2, 1], [W / 2 + 40 + i * 12, H / 2, 2]]); await frames(1); }
      await touch('touchEnd', []);
      await frames(2);
      const z1 = await p.evaluate(() => UI.map.zoom);
      t.ok(z1 > z0 * 1.5, 'iki parmakla açınca yakınlaştı', { z0, z1 });
      await p.touchscreen.tap(W / 2 + 60, H / 2 + 30);
      await frames(3);
      t.ok(await p.evaluate(() => !!G.waypoint), 'dokunuş hedef koydu');
      await touch('touchStart', [[W / 2 - 80, H / 2 - 20, 4]]);
      await t.sleep(750);
      await touch('touchEnd', []);
      await t.sleep(300);
      const ask = await p.evaluate(() => !!document.querySelector('.modal .ask-in'));
      t.ok(ask, 'basılı tutunca işaret adı soruldu');
      await p.evaluate(() => UI.closeAll());
      await t.sleep(300);
      await frames(3);
    });

    await t.step('balık tutma: panele basılı tutunca olta gerilir, bırakınca atılır (tıklama ikinci basış sayılmaz); ✕ kapatır', async () => {
      const r0 = await p.evaluate(() => {
        const W = G.world, P = G.player, tw = W.towns[0];
        const wet = (x, y) => { const q = W.tileAtPx(x, y); return q === T.WATER || q === T.DEEP; };
        let best = null;
        for (let rr = 2; rr < 200 && !best; rr++) for (let dy = -rr; dy <= rr && !best; dy++) for (let dx = -rr; dx <= rr && !best; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
          const x = (tw.cx / TS | 0) + dx, y = (tw.cy / TS | 0) + dy;
          if (!W.inb(x, y) || wet(x * TS + 8, y * TS + 8) || W.blocked(x * TS + 8, y * TS + 8, 4)) continue;
          if (wet(x * TS + 24, y * TS + 8) && wet(x * TS + 40, y * TS + 8) && wet(x * TS + 56, y * TS + 8)) best = [x * TS + 8, y * TS + 8];
        }
        if (!best) return { none: true };
        TH.goto(best[0], best[1]); P.ang = 0; P.addItem('fishing_rod', 1);
        UI.startFishing();
        return { open: !!G.fishing, phase: G.fishing && G.fishing.st.phase };
      });
      if (r0.none) return;
      t.ok(r0.open && r0.phase === 'cast', 'balık paneli açık', r0);
      await frames(3);
      const c = await p.evaluate(() => { const e = document.querySelector('.fishing .f-msg') || document.querySelector('.fishing'); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await touch('touchStart', [[c[0], c[1], 5]]);
      await t.sleep(700);
      const pw = await p.evaluate(() => G.fishing.st.power);
      await touch('touchEnd', []);
      await t.sleep(400);
      const ph = await p.evaluate(() => G.fishing.st.phase);
      t.ok(pw > 0.3 && ph === 'wait', 'basılı tutunca güç doldu, bırakınca olta atıldı (erken çekilmedi)', { pw, ph });
      await tap('.fishing [data-act="back"]');
      await t.sleep(300);
      t.ok(await p.evaluate(() => !G.fishing && !UI.isModal()), '✕ ile kapandı');
    });

    await t.step('telefonda rehber: iki sekme, satırlar kaydırmadan sığar, düğme ekranda ve parmak boyu; dokunarak sonuna gidilir', async () => {
      await p.evaluate(() => { UI.closeAll(); UI.openWelcome(); });
      await frames(3);
      await t.sleep(500);
      for (const [k, go] of [[0, 'next'], [1, 'done']]) {
        const b = await boxes('.welcome [data-go]'), rows = await boxes('.welcome .wl-row');
        t.ok(b.length === 1 && inView(b) && b[0][4] - b[0][2] >= 38, `${k + 1}. sekmede düğme ekranda`, b);
        t.ok(rows.length === 8 && inView(rows) && rows.every(x => x[4] <= b[0][2]), `${k + 1}. sekmede bütün satırlar ekranda, düğmenin üstünde`, [rows, b]);
        await tap(`.welcome [data-go="${go}"]`);
        await t.sleep(500);
      }
      t.ok(!(await p.evaluate(() => UI.isModal())), 'rehber kapandı');
    });

    await t.step('telefonda pencereler ekranı doldurur; sekmeler tek satırda kayar ve seçili sekme görünür; satırlar parmak boyu', async () => {
      const r = await p.evaluate(() => {
        UI.closeAll(); UI.openJournal(6);
        const el = UI.top().el, bar = el.querySelector('.p-tabs'), on = bar.querySelector('.tab.on');
        const rb = bar.getBoundingClientRect(), pn = el.getBoundingClientRect();
        return { barH: Math.round(rb.height), wrap: getComputedStyle(bar).flexWrap, panel: [Math.round(pn.left), Math.round(pn.top), Math.round(pn.right), Math.round(pn.bottom)], onTab: on.textContent };
      });
      await frames(2);
      const vis = await p.evaluate(() => { const bar = UI.top().el.querySelector('.p-tabs'), b = bar.getBoundingClientRect(), o = bar.querySelector('.tab.on').getBoundingClientRect(); return o.left >= b.left - 1 && o.right <= b.right + 1; });
      t.ok(r.barH < 52 && r.wrap === 'nowrap', 'sekmeler tek satır', r);
      t.ok(vis, 'seçili sekme (Görevler) şeritte görünür', r.onTab);
      t.ok(r.panel[0] >= 0 && r.panel[1] >= 0 && r.panel[2] <= W && r.panel[3] <= H && r.panel[3] - r.panel[1] > H * 0.9, 'Günlük ekranı dolduruyor ve taşmıyor', r.panel);
      await p.evaluate(() => { UI.closeAll(); UI.openSatchel(); });
      await frames(2);
      const rows = await boxes('.modal .p-item'), side = await p.evaluate(() => getComputedStyle(UI.top().el.querySelector('.p-side')).display);
      t.ok(rows.length >= 3 && rows.every(b => b[4] - b[2] >= 40), 'çanta satırları en az 40 px', rows);
      t.ok(side !== 'none', 'eşya ayrıntısı yanda görünür', side);
      await p.evaluate(() => { UI.closeAll(); UI.openPause(); });
      await frames(2);
      const pz = await boxes('.panel.pause .p-item');
      t.ok(pz.length >= 8 && inView(pz) && pz.every(b => b[4] - b[2] >= 40), 'duraklatma menüsünün bütün seçenekleri ekranda', pz);
      await p.evaluate(() => UI.closeAll());
      await frames(2);
    });

    await t.step('klavye kullanılınca düğmeler gizlenir, dokununca geri gelir', async () => {
      // eylemi olmayan bir tuş (X Seçenekler'dir: yanında at varken pencere açar ve düğmeler gizli kalır)
      await p.keyboard.press('Semicolon');
      await frames(3);
      const kb = await p.evaluate(() => ({ dev: Input.device, vis: Touch.vis, cls: document.body.classList.contains('touch') }));
      t.eq(kb, { dev: 'kb', vis: false, cls: false }, 'klavyede gizli');
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(3);
      t.ok(await p.evaluate(() => Input.device === 'touch' && Touch.vis), 'dokununca geri geldi');
    });

    await t.step('Kontroller ekranında Dokunmatik sekmesi; dik tutulunca yön uyarısı', async () => {
      const r = await p.evaluate(() => { UI.openControls(); const m = UI.top(); const o = { tab: m.tab, tabs: [...m.el.querySelectorAll('.tab')].map(e => e.textContent), n: m.el.querySelectorAll('.p-item').length }; UI.closeAll(); return o; });
      t.ok(r.tab === 2 && r.tabs.includes('Dokunmatik') && r.n >= 10, 'dokunmatik sekmesi açıldı ve dolu', r);
      // tam ekrandan çık (tarayıcı tam ekranda pencereyi boyutlandırmaz); ayar kapalı: yeniden istenmez
      await p.evaluate(() => { G.settings.fullscreen = false; if (document.fullscreenElement) return document.exitFullscreen(); });
      await t.sleep(300);
      await p.setViewportSize({ width: H, height: W });
      await t.sleep(200);
      t.eq(await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'flex', 'dikte uyarı görünür');
      await p.setViewportSize({ width: W, height: H });
      await t.sleep(600);
      t.eq(await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'none', 'yatayda gizli');
      t.ok(await p.evaluate(() => !Touch.held), 'çevrilince oyun sürer');
    });

    await t.step('3B: fareyle oynarken dokununca kilit bırakılır, duraklamaz; bağlam kopunca çizici yeniden kurulur, ayar 3B kalır', async () => {
      await p.evaluate(() => { window.__d3Soft = true; G.settings.gfx = 2; G.applySettings(); UI.closeAll(); });
      await frames(4);
      const r0 = await p.evaluate(() => ({ ok: D3.state.ok, ren: !!D3.renderer }));
      t.ok(r0.ok && r0.ren, '3B açık', r0);
      // dokunmatik ekranlı dizüstü: klavye/fareyle oynarken (3B'de fare kilitli) ekrana dokununca kilit bırakılır, oyun
      // duraklamaz (kilidin bırakılması Esc sayılmaz), taklit fare hareketi cihazı klavyeye çevirmez
      await p.keyboard.press('Semicolon');
      await frames(3);
      const lk = await p.evaluate(() => !!document.pointerLockElement);
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(4);
      const r1 = await p.evaluate(() => ({ lock: !!document.pointerLockElement, dev: Input.device, modal: UI.isModal(), vis: Touch.vis }));
      if (lk) t.eq(r1, { lock: false, dev: 'touch', modal: false, vis: true }, 'dokununca kilit bırakıldı, duraklamadı, düğmeler görünür');
      else t.eq([r1.dev, r1.modal, r1.vis], ['touch', false, true], 'dokunmatik kipte, duraklamadı');
      await p.evaluate(() => { window.__oldRen = D3.renderer; D3.renderer.gl.getExtension('WEBGL_lose_context').loseContext(); });
      await frames(5);
      const r = await p.evaluate(() => ({ gfx: G.settings.gfx, ok: D3.state.ok, fresh: !!D3.renderer && D3.renderer !== window.__oldRen, lost: D3.state.lost, f0: D3.state.frames }));
      t.ok(r.gfx === 2 && r.ok && r.fresh && !r.lost, 'yeni çizici kuruldu, ayar 3B', r);
      await frames(3);
      t.ok(await p.evaluate((f0) => D3.state.frames > f0, r.f0), '3B kareler sürüyor');
    });

    await t.step('3B: atta sol çubuk kameraya göre; çubuk sabit tutulup kamera dönünce at yeni yöne gider', async () => {
      await p.evaluate(() => {
        UI.closeAll();
        const P = G.player, h = G.horse; h.dead = false; h.x = P.x + 10; h.y = P.y; h.spd = 0; h.ang = 0; P.mount(h, true); P.mountAnim = null;
        D3.state.yaw = 0;
      });
      await frames(2);
      // kameranın ileri yönü (yürüyüş kancasıyla aynı: view3d.js updAim)
      const want = (yaw) => Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
      const diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const sx = 130, sy = H - 110;
      await touch('touchStart', [[sx, sy, 1]]);
      for (let i = 1; i <= 4; i++) { await touch('touchMove', [[sx, sy - i * 9, 1]]); await frames(1); }
      await t.sleep(1500);
      const a0 = await p.evaluate(() => ({ ang: G.player.riding.ang, yaw: D3.state.yaw, spd: G.player.riding.spd }));
      // çubuk yerinde, kamera döner: at ekranda yukarı olan yeni yöne döner (dünyanın kuzeyine değil)
      await p.evaluate(() => { D3.state.yaw = 1.3; });
      await t.sleep(1800);
      const a1 = await p.evaluate(() => ({ ang: G.player.riding.ang, yaw: D3.state.yaw }));
      await touch('touchEnd', []);
      await frames(2);
      t.ok(a0.spd > 5 && diff(a0.ang, want(a0.yaw)) < 0.25, 'çubuk yukarı: at kameranın baktığı yöne gider', a0);
      t.ok(diff(a1.ang, want(1.3)) < 0.3 && diff(a1.ang, want(0)) > 1, 'kamera dönünce at da döner (kuzeyde kalmaz)', a1);
      await p.evaluate(() => { G.player.dismount && G.player.dismount(); D3.state.yaw = 0; });
    });

    await t.step('3B: ekranda düşmana dokununca nişan açılıp ona kilitlenir', async () => {
      await p.evaluate(() => {
        UI.closeAll(); const P = G.player; P.weapon = 'cattleman'; P.clip.cattleman = 6; Touch.aimOn = false; Touch.act.aim = false;
        // at nerede durduysa: oyuncuyla arasında ağaç olmayan bir yer
        const o = [[50, 10], [-50, 10], [45, -30], [-45, -30], [0, -50], [0, 45]].find(([x, y]) => G.los(P.x, P.y, P.x + x, P.y + y) && !G.world.blocked(P.x + x, P.y + y, 4)) || [50, 10];
        const n = new NPC(P.x + o[0], P.y + o[1], 'bandit', { sex: 'm' }); n.say = () => {}; n.update = () => {}; n.hostile = true; n.hp = n.maxHp = 99999; G.addEnt(n); window.__b3 = n;
      });
      // kamera hâlâ süzülüyorsa ölçülen yer dokununcaya kadar kayar: haydut ekranda durana dek beklenir
      const at = () => p.evaluate(() => { const e = window.__b3, r = G.canvasRect(), k = r.width / G.vw, s = D3.w2s(e.x, e.y, 11 + (G.floorZ ? G.floorZ(e.x, e.y) : 0)); return [r.left + s[0] * k, r.top + s[1] * k]; });
      let q = await at();
      for (let i = 0; i < 25; i++) { await frames(4); const z = await at(), d = Math.hypot(z[0] - q[0], z[1] - q[1]); q = z; if (i > 1 && d < 0.5) break; }
      // basış ve kalkış arasında kare beklenmez: yazılım 3B'sinde tek kare 300 ms'yi aşar, dokunuş uzun basış sayılırdı
      await Promise.all([touch('touchStart', [[q[0], q[1], 6]]), touch('touchEnd', [])]);
      await frames(8);
      const k = await p.evaluate(([x, y]) => { const P = G.player, e = window.__b3, u = document.elementFromPoint(x, y); return { lock: P.lockTarget === e, aiming: P.aiming, d3: D3.on3D(), nisan: Touch.canAim(P), uygun: Touch.targetOK(P, e, P.W.range || 200), gor: G.los(P.x, P.y, e.x, e.y), yer: [Math.round(e.x - P.x), Math.round(e.y - P.y)], alt: u && (u.className || u.id), nokta: [Math.round(x), Math.round(y)] }; }, q);
      t.ok(k.d3 && k.lock && k.aiming, 'dokunulan haydut kilitlendi', k);
      await p.evaluate(() => { Touch.aimOn = false; Touch.act.aim = false; window.__b3.remove = true; });
    });
  },
};
