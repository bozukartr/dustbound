'use strict';
/* Sully'nin Senedi, İkinci Kısım (Bölüm 11–16) ve senaryo sistemi: sıradaki görevin işareti, başlık ve bitiş kartı,
   at üstünde konuşma ve takip, takip edilen hedef, kulak misafirliği, başarısızlık ve kontrol noktası, ölümde
   kontrol noktası, kayıttan yükleme, gece baskını, mezat seçimi, hesaplaşma, eve dönüş */
module.exports = {
  name: 'Sully: İkinci Kısım',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ story: true, init: () => { window.__errs = []; const ce = console.error; console.error = (...a) => { window.__errs.push(String(a[0] && a[0].stack || a[0]).slice(0, 300)); ce(...a); }; } });
    await p.evaluate(() => { window.__storyFast = true; window.__testNoCine = true; UI.el.help.classList.add('hidden'); });
    const S = () => p.evaluate(() => { const s = G.story; return { ch: s.ch, st: s.st, wait: s.wait, aw: s.await, done: !!s.done }; });
    const waitStep = (ch, st, ms = 15000) => p.waitForFunction(([ch, st]) => G.story && G.story.ch === ch && G.story.st === st && !G.story.wait && G.story.await === undefined, [ch, st], { timeout: ms });
    const waitAwait = (i, ms = 15000) => p.waitForFunction((i) => G.story && G.story.await === i, i, { timeout: ms });
    // bölümün başlama yerine, istenen saatte git (gerekirse ertesi güne)
    const startAt = async (i, h) => {
      await waitAwait(i);
      await p.evaluate(([i, h]) => { const S = G.story; S.flags.p1Day = S.flags.p13Day = S.flags.p15Day = -5; G.sSkipTo(h); const A = G.scnStart(); TH.goto(A.x, A.y); }, [i, h]);
      await waitStep(i, 0, 20000);
    };
    const kill = (f) => p.evaluate((f) => { const L = G.ents.filter(e => e.kind === 'npc' && !e.dead && new Function('e', 'return ' + f)(e)); for (const e of L) e.hurt(999, 'player'); return L.length; }, f);

    await t.step('Birinci kısmın sonu: bitiş kartı, ödüller, Bölüm 11 haritada işaretli bekler', async () => {
      await p.waitForFunction(() => G.story && G.story.ch === 0 && G.story.st === 0, null, { timeout: 20000 });
      await p.evaluate(() => { const S = G.story; S.jack = 'delivered'; S.deed = true; S.alive = true; S.talkQ = null; S.talkCb = null; S.ch = 9; S.st = 6; S.wait = false; G.qNext(); });
      await p.waitForFunction(() => document.getElementById('scn-end') && !document.getElementById('scn-end').classList.contains('hidden'), null, { timeout: 5000 });
      const card = await p.evaluate(() => document.getElementById('scn-end').textContent);
      t.ok(/Bölüm Tamamlandı/.test(card) && /Kızıl Jack/.test(card) && /\d+:\d\d/.test(card), 'bitiş kartı (süre)', card.slice(0, 160));
      t.ok(/canlı yakala/.test(card) && /Kimseyi öldürmeden/.test(card), 'ek hedefler kartta', card);
      await waitAwait(10);
      const r = await p.evaluate(() => ({ ach: !!G.achieved.story, rep: G.player.weapons.has('repeater'), hud: document.getElementById('hud-quest').textContent, mark: G.questMark(), ranch: G.story.ranch, done: G.story.done }));
      t.ok(r.ach && r.rep, 'Sully\'nin tüfeği ve başarım (tapu sahibine döndü)', r);
      t.ok(!r.done, 'hikâye sürüyor');
      t.ok(/Sıradaki Görev/.test(r.hud) && /Bankadan Gelen Mektup/.test(r.hud), 'HUD: sıradaki görev', r.hud);
      t.ok(r.mark && Math.abs(r.mark.x - r.ranch.x) < 1, 'işaret Sully\'nin çiftliğinde', r.mark);
      // aynı gün başlamaz: ertesi gün
      const same = await p.evaluate(() => { const R = G.story.ranch; G.sSkipTo(10); G.story.flags.p1Day = G.day; TH.goto(R.x, R.y); return G.day; });
      await t.sleep(700);
      t.ok((await S()).aw === 10, 'birinci kısmın bittiği gün başlamaz', same);
    });

    await t.step('Bölüm 11: başlık kartı, at üstünde konuşma, takip; banka, şerif, tütün, Jack konuşur', async () => {
      await startAt(10, 10);
      const ttl = await p.evaluate(() => document.getElementById('scn-title').textContent);
      t.ok(/Bölüm 11/.test(ttl) && /Bankadan Gelen Mektup/.test(ttl) && /İkinci Kısım/.test(ttl), 'başlık kartı', ttl);
      await p.waitForFunction(() => G.story.st === 0 && !G.story.wait && !G.storyTalking(), null, { timeout: 15000 });
      // at üstünde konuşma: oyuncu uzaktayken satır bekler
      // Sully yerinde dursun (atlıyken uzaklaşan oyuncunun önünde belirir; burada beklemeyi sınıyoruz)
      const g0 = await p.evaluate(() => { const e = G.sullyEnt(), g = G.story.sully; G.story.sully = { x: e.x, y: e.y }; TH.goto(e.x + 600, e.y + 600); return g; });
      const hold = await p.evaluate(() => { const S = G.story, st = G.qStep(); G.qSay(st.ride.call(G, S), null, 0, st, 'ride'); return G.story.talkQ.length; });
      await t.sleep(600);
      const held = await p.evaluate(() => G.story.talkQ && G.story.talkQ.length);
      t.ok(held === hold, 'uzaktayken at üstündeki konuşma bekler', [hold, held]);
      await p.evaluate(() => { const e = G.sullyEnt(); TH.goto(e.x + 30, e.y + 10); });
      await p.waitForFunction(() => !G.story.talkQ || G.story.talkQ.length === 0, null, { timeout: 8000 });
      await p.evaluate((g) => { G.story.sully = g; }, g0);
      t.ok(true, 'yanına dönünce konuşma sürer');
      // takip: atlı oyuncu, atlı ve hareket eden akıl hocasının yanında kontrolleri bırakınca at onu izler
      const fol = await p.evaluate(async () => {
        const P = G.player, h = G.horse, e = G.sullyEnt();
        h.x = e.x + 20; h.y = e.y + 20; P.x = h.x; P.y = h.y; P.mount(h, true); P.mountAnim = null;
        for (let k = 0; k < 150; k++) { G.fno++; G.update(1 / 30); if (G.scnAuto) break; }
        const on = !!G.scnAuto, bars = document.body.classList.contains('scn-bars');
        const d0 = dist(P.x, P.y, e.x, e.y);
        for (let k = 0; k < 120; k++) { G.fno++; G.update(1 / 30); }
        return { on, bars, d0, d1: dist(P.x, P.y, e.x, e.y), mv: e.mounted && !!G.story.sully.ride };
      });
      t.ok(fol.on && fol.bars, 'takip açıldı, sinema bantları indi', fol);
      t.ok(fol.d1 < 160, 'at akıl hocasının yanında gidiyor', fol);
      await p.evaluate(() => { G.scnAutoOff(); const P = G.player; if (P.riding) { P.dismount(); P.mountAnim = null; } const q = G.sDoor(G.s2Bank(), 4); TH.goto(q.x, q.y + 20); });
      await waitStep(10, 1);
      await p.evaluate(() => TH.inside(G.s2Bank()));
      await waitStep(10, 2);
      t.ok(await p.evaluate(() => { const g = G.story.sully, d = G.sDoor(G.sBld('sheriff'), 22); return g.ride && Math.abs(g.x - (d.x - 14)) < 1; }), 'Harlow\'a dönüş: Sully atla şerife');
      await p.evaluate(() => TH.inside(G.sBld('sheriff')));
      await waitStep(10, 3);
      await p.evaluate(() => { G.player.money += 1; G.qEvent('buy', { id: 'tobacco' }); G.player.addItem('tobacco', 1, true); });
      await waitStep(10, 4);
      await p.evaluate(() => TH.inside(G.sBld('sheriff')));
      await waitAwait(11, 20000);
      t.ok(await p.evaluate(() => !G.player.has('tobacco')), 'tütün Jack\'e verildi');
    });

    await t.step('Bölüm 12: sahne kurulur; gözetle; takip edilen fark ederse görev başarısız, kontrol noktasından yeniden', async () => {
      await startAt(11, 8);
      const sc = await p.evaluate(() => ({ d: !!G.scnFind('danner'), t: !!G.scnFind('thorne'), tent: !!G.scnFind('dtent'), p2: G.story.p2, foes: G.ents.filter(e => e.scnFoe && !e.dead).length }));
      t.ok(sc.d && sc.t && sc.tent && sc.foes === 2, 'ölçümcülerin kampı, Danner, Thorne', sc);
      await p.evaluate(() => { const q = G.story.p2.ridge; TH.goto(q.x, q.y); });
      await waitStep(11, 1);
      await p.evaluate(() => { G.toggleBinoc(); const C = G.story.p2.survey, P = G.player; G.binoc.x = C.x - P.x; G.binoc.y = C.y - P.y; });
      await waitStep(11, 2);
      await p.evaluate(() => { if (G.binoc) G.binocOff(); });
      const ai = await p.evaluate(() => { const e = G.scnFind('danner'); return e && e.scnAI && e.scnAI.k; });
      t.eq(ai, 'tail', 'Danner yola çıktı (takip edilen)');
      const cp = await p.evaluate(() => G.story.cp && G.story.cp.st);
      t.eq(cp, 2, 'kontrol noktası: takip adımı');
      await p.evaluate(() => { G.scnFind('danner').aw = 2; });
      await p.waitForFunction(() => UI.isModal() && /Görev Başarısız/.test(document.querySelector('.modal:last-child') ? document.body.textContent : ''), null, { timeout: 8000 });
      const fx = await p.evaluate(() => ({ gray: document.body.classList.contains('scn-failfx'), why: document.body.textContent.includes('Danner seni fark etti') }));
      t.ok(fx.gray && fx.why, 'başarısızlık: gri, ağır çekim, sebep', fx);
      await p.evaluate(() => { const it = [...document.querySelectorAll('.p-item')].find(n => /Kontrol noktasından/.test(n.textContent)); it.click(); });
      await waitStep(11, 2);
      const back = await p.evaluate(() => { const e = G.scnFind('danner'), C = G.story.p2.survey; return { ai: e && e.scnAI && e.scnAI.k, aw: e && e.aw, d: e && dist(e.x, e.y, C.x, C.y), gray: document.body.classList.contains('scn-failfx') }; });
      t.ok(back.ai === 'tail' && !back.aw && back.d < 120 && !back.gray, 'yeniden: Danner kampta, şüphesi sıfır', back);
    });

    await t.step('Bölüm 12: buluşmaya kulak misafiri ol (çok yakın ve ayaktaysan görürler), haritayı al, kaç, Sully\'ye götür', async () => {
      await p.evaluate(() => { const e = G.scnFind('danner'), M = G.story.p2.shack; e.x = M.x + 20; e.y = M.y + 8; e.mounted = null; e.scnAI = { k: 'stand' }; e.scnAt = true; TH.goto(M.x + 260, M.y + 200); });
      await waitStep(11, 3);
      // ayakta çok yakına gidersen görürler
      await p.evaluate(() => { const t = G.scnFind('thorne'), P = G.player; P.crouch = false; TH.goto(t.x + 90, t.y + 30); });
      await p.waitForFunction(() => UI.isModal() && document.body.textContent.includes('seni gördü'), null, { timeout: 8000 });
      await p.evaluate(() => { const it = [...document.querySelectorAll('.p-item')].find(n => /Kontrol noktasından/.test(n.textContent)); it.click(); });
      await waitStep(11, 3);
      const re = await p.evaluate(() => { const d = G.scnFind('danner'), M = G.story.p2.shack; return d && dist(d.x, d.y, M.x, M.y) < 80 && d.scnAt; });
      t.ok(re, 'kontrol noktası: Danner buluşma yerinde');
      await p.evaluate(() => { const t = G.scnFind('thorne'), d = G.scnFind('danner'), P = G.player, mx = (t.x + d.x) / 2, my = (t.y + d.y) / 2; P.crouch = true; const a = Math.atan2(P.y - my, P.x - mx); TH.goto(mx + Math.cos(a) * 138, my + Math.sin(a) * 138); G.player.crouch = true; });
      await waitStep(11, 4, 20000);
      const r = await p.evaluate(() => ({ heard: G.story.flags.heard, tAI: G.scnFind('thorne') && G.scnFind('thorne').scnAI.k }));
      t.ok(r.heard && r.tAI === 'ride', 'konuşma duyuldu; Thorne gidiyor', r);
      const acts = await p.evaluate(() => { const e = G.scnFind('dtent'); return G.storyPropActions(e).map(a => a.n); });
      t.eq(acts, ['Haritayı Al'], 'çadırda harita');
      await p.evaluate(() => { const e = G.scnFind('dtent'); TH.goto(e.x, e.y + 16); G.storyPropActions(e)[0].fn(); });
      await waitStep(11, 5);
      const pur = await p.evaluate(() => G.ents.filter(e => e.scnId === 'pur' && !e.dead).length);
      t.eq(pur, 3, 'üç atlı peşinde');
      await kill("e.scnId === 'pur'");
      await waitStep(11, 6);
      await p.evaluate(() => { const R = G.story.ranch; TH.goto(R.x, R.y + 20); });
      await p.waitForFunction(() => G.sullyEnt() && dist(G.sullyEnt().x, G.sullyEnt().y, G.player.x, G.player.y) < 300, null, { timeout: 15000 });
      await p.evaluate(() => { const e = G.sullyEnt(); TH.goto(e.x + 14, e.y); G.sullyActions(e).find(a => a.n === Tr('Konuş')).fn(); });
      await waitAwait(12, 20000);
      t.ok(true, 'Bölüm 13 bekliyor');
    });

    await t.step('Bölüm 13: nöbet, dalgalar (Sully destek atışı), kundakçı ahırı yakar ve kaçar; kementle düşür, üstünü ara', async () => {
      await startAt(12, 20);
      await p.evaluate(() => { const b = G.s2Barn(); TH.goto(b.x, b.y + 30); });
      await waitStep(12, 1, 20000);
      // dalgalar gelince öldür (yük altında yavaş: adım ilerleyene dek, en çok ~60 sn)
      for (let k = 0, t0 = Date.now(); Date.now() - t0 < 60000; k++) {
        const r = await p.evaluate(() => {
          const S = G.story, a = G.scnFind('arson'), b = G.s2Barn();
          if (a && !S.flags.fire) { a.x = b.x; a.y = b.y + 14; }
          for (const e of G.ents) if (e.scnFoe && e.wave13 !== undefined && !e.dead) e.hurt(999, 'player');
          G.player.hp = G.player.maxHp;
          return { st: S.st, ch: S.ch, wave: S.wave, fire: S.flags.fire, sup: S.supOn };
        });
        if (r.st >= 2 || r.ch > 12) break;
        await t.sleep(300);
      }
      // kundakçı ahıra varmadan çapraz ateşte düşebilir: o zaman kovalamaca atlanır
      await p.waitForFunction(() => G.story.ch === 12 && G.story.st >= 2 && !G.story.wait, null, { timeout: 15000 });
      if (await p.evaluate(() => G.story.st === 2)) {
        const f = await p.evaluate(() => ({ fires: G.ents.filter(e => e.scnFire && !e.remove).length, ai: G.scnFind('arson').scnAI.k, sup: !!G.story.supAt }));
        t.ok(f.fires >= 3 && f.ai === 'flee', 'ahır yanıyor, kundakçı kaçıyor', f);
        t.ok(f.sup, 'Sully destek atışına hazır (savunulan yer)');
        await p.evaluate(() => { const a = G.scnFind('arson'); TH.goto(a.x + 30, a.y); G.lassoHit(a); G.hogtie(a); });
      } else t.ok(await p.evaluate(() => G.story.flags.arsonDown), 'kundakçı ahıra varmadan düştü: kovalamaca atlandı');
      // kundakçının cesedi kalkmışsa üstünü arama adımı hemen geçer
      await p.waitForFunction(() => G.story.ch > 12 || (G.story.st >= 3 && !G.story.wait), null, { timeout: 15000 });
      await p.evaluate(() => { const a = G.scnFind('arson'); if (a && G.story.st === 3) TH.goto(a.x + 10, a.y); });
      await waitStep(12, 4);
      t.ok(await p.evaluate(() => G.story.flags.note && (G.story.flags.arsonAlive || G.story.flags.arsonDown)), 'Thorne\'un notu bulundu');
      await p.evaluate(() => { const R = G.story.ranch; TH.goto(R.x, R.y + 10); });
      await waitAwait(13, 20000);
      t.ok(await p.evaluate(() => !G.ents.some(e => e.scnFire && !e.remove)), 'yangın söndü');
    });

    await t.step('Bölüm 14: mezat; seçim (planı ortaya dök); hapishane baskını', async () => {
      await startAt(13, 11);
      const sc = await p.evaluate(() => ({ auct: !!G.scnFind('auct'), pell: !!G.scnFind('pell'), crowd: G.ents.filter(e => e.scnCrowd).length }));
      t.ok(sc.auct && sc.pell && sc.crowd === 6, 'mezatçı, Pell, kalabalık', sc);
      await p.evaluate(() => { const q = G.s2Square(); TH.goto(q.x, q.y + 10); });
      await p.waitForFunction(() => G.story.ch === 13 && G.story.st === 2 && UI.isModal(), null, { timeout: 20000 });
      const opts = await p.evaluate(() => [...document.querySelectorAll('.p-item')].map(n => n.textContent));
      t.ok(opts.some(o => /Haritayı ve notu/.test(o)), 'seçim: planı ortaya dök', opts);
      await p.evaluate(() => [...document.querySelectorAll('.p-item')].find(n => /Haritayı ve notu/.test(n.textContent)).click());
      await waitStep(13, 3, 20000);
      const raid = await p.evaluate(() => ({ n: G.ents.filter(e => e.scnId === 'raid' && !e.dead).length, crowd: G.ents.filter(e => e.scnCrowd && !e.remove).length, choice: G.story.choice }));
      t.ok(raid.n === 3 && raid.crowd === 0 && raid.choice === 'expose', 'baskın başladı, kalabalık dağıldı', raid);
      await kill("e.scnId === 'raid'");
      await p.evaluate(() => { const q = G.sDoor(G.sBld('sheriff'), 4); TH.goto(q.x, q.y + 30); });
      await waitStep(14, 0, 20000);
      t.ok(true, 'Bölüm 15 hemen başladı');
    });

    await t.step('Bölüm 15: kampa sür, Jack ölürse başarısız; görevde ölünce kontrol noktası; kayıttan yükleme', async () => {
      const sc = await p.evaluate(() => ({ foes: G.ents.filter(e => e.scnFoe && !e.dead).length, jack: !!G.scnFind('jack2'), thorne: !!G.scnFind('thorne') }));
      t.ok(sc.foes === 5 && sc.jack && sc.thorne, 'kampta beş silahlı, bağlı Jack, Thorne', sc);
      await p.evaluate(() => { const q = G.story.p2.ridge; TH.goto(q.x, q.y); });
      await waitStep(14, 1);
      await p.evaluate(() => { G.scnFind('jack2').hurt(999, 'npc'); });
      await p.waitForFunction(() => UI.isModal() && document.body.textContent.includes('Jack öldü'), null, { timeout: 8000 });
      await p.evaluate(() => { const it = [...document.querySelectorAll('.p-item')].find(n => /Kontrol noktasından/.test(n.textContent)); it.click(); });
      await waitStep(14, 1);
      const again = await p.evaluate(() => ({ jack: G.scnFind('jack2') && !G.scnFind('jack2').dead, foes: G.ents.filter(e => e.scnFoe && !e.dead && !e.remove).length }));
      t.ok(again.jack && again.foes === 5, 'yeniden: Jack sağ, kamp kalabalık', again);
      // görevde ölüm: ölüm ekranında kontrol noktası
      await p.evaluate(() => { G.playerDied('test'); });
      await p.waitForFunction(() => document.getElementById('ds-cp'), null, { timeout: 8000 });
      await p.evaluate(() => document.getElementById('ds-cp').click());
      await waitStep(14, 1);
      const alive = await p.evaluate(() => ({ state: G.state, hp: G.player.hp, max: G.player.maxHp, dying: document.body.classList.contains('dying') }));
      t.ok(alive.state === 'play' && alive.hp === alive.max && !alive.dying, 'ölümden sonra kontrol noktasından devam', alive);
      // kayıttan yükleme: sahne kontrol noktasından yeniden kurulur
      await p.evaluate(() => G.saveGame(true));
      await p.evaluate(async () => { await G.loadGame(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 60000 });
      await t.helpers(p);
      await p.evaluate(() => { window.__storyFast = true; window.__testNoCine = true; UI.el.help.classList.add('hidden'); });
      await waitStep(14, 1);
      const ld = await p.evaluate(() => ({ foes: G.ents.filter(e => e.scnFoe && !e.dead && !e.remove).length, jack: !!G.scnFind('jack2'), thorne: !!G.scnFind('thorne') }));
      t.ok(ld.foes === 5 && ld.jack && ld.thorne, 'yüklemede kamp yeniden kuruldu', ld);
    });

    await t.step('Bölüm 15: kampı temizle, Jack\'i çöz, kaçan Thorne\'u kementle yakala, şerife teslim et', async () => {
      await kill('e.scnFoe');
      await waitStep(14, 2);
      const acts = await p.evaluate(() => { const j = G.scnFind('jack2'); TH.goto(j.x + 14, j.y); return G.npcActions(j).map(a => a.n); });
      t.ok(acts.includes('İpleri Kes'), 'Jack\'in ipleri', acts);
      await p.evaluate(() => { const j = G.scnFind('jack2'); G.npcActions(j).find(a => a.n === 'İpleri Kes').fn(); });
      await waitStep(14, 3);
      const fl = await p.evaluate(() => { const t = G.scnFind('thorne'); return { ai: t.scnAI.k, m: !!t.mounted, hp: t.hp }; });
      t.ok(fl.ai === 'flee' && fl.m && fl.hp === 100, 'Thorne atla kaçıyor', fl);
      await p.evaluate(() => { const t = G.scnFind('thorne'); TH.goto(t.x + 30, t.y); G.lassoHit(t); G.hogtie(t); });
      await waitStep(14, 4);
      await p.evaluate(() => { const t = G.scnFind('thorne'); TH.goto(t.x + 8, t.y); G.pickUp(t); });
      const m0 = await p.evaluate(() => G.player.money);
      await p.evaluate(() => { const b = G.sBld('sheriff'), P = G.player; P.x = b.door.x; P.y = b.door.y + 10; G.deliverToSheriff({ e: P.carry, h: null }); });
      await waitAwait(15, 20000);
      const m1 = await p.evaluate(() => G.player.money);
      t.ok(m1 - m0 >= 29.9, 'Thorne teslim edildi, ödül', m1 - m0);
    });

    await t.step('Bölüm 16: Eve Dönüş; zincir, aile gelir, hikâye biter; aile çiftliği haritada', async () => {
      await startAt(15, 10);
      const deed = await p.evaluate(() => G.story.flags.homeDeed);
      t.ok(deed, 'Pell ailenin senedini verdi');
      await p.evaluate(() => { const H = G.story.p2.home; TH.goto(H.x, H.y); });
      await waitStep(15, 1);
      await p.evaluate(() => { const e = G.scnFind('chain'); TH.goto(e.x, e.y + 14); G.storyPropActions(e)[0].fn(); });
      await waitStep(15, 2);
      await p.waitForFunction(() => G.scnFind('father'), null, { timeout: 8000 });
      await p.evaluate(() => { const f = G.scnFind('father'); TH.goto(f.x + 20, f.y); });
      await p.waitForFunction(() => G.story.done, null, { timeout: 30000 });
      const r = await p.evaluate(() => { const H = G.story.p2.home, hp = G.world.pois.find(q => q.pid === H.pid); return { hud: document.getElementById('hud-quest').classList.contains('hidden'), poi: hp && hp.n, name: G.player.name, errs: window.__errs }; });
      t.ok(r.hud, 'izleyici kapanır');
      t.ok(!r.poi || r.poi.includes(r.name.split(' ').slice(-1)[0]), 'aile çiftliği adıyla', r.poi);
      t.eq(r.errs, [], 'konsolda hata yok');
    });

    await t.step('ilerleme: Rehber\'de tamamlanma yüzdesi ve geçmiş görevlerin özetleri; Görevler sekmesinde çubuk; bitiş kartı kendiliğinden kapanır', async () => {
      const r = await p.evaluate(() => {
        const P = G.scnProgress(), st = P.parts.find(x => x.k === 'story');
        UI.openJournal('iler'); const hb = document.querySelector('.journal').textContent; UI.closeAll();
        UI.openJournal('insan'); const qj = document.querySelector('.journal').textContent, bars = document.querySelectorAll('.journal .pg-bar').length; UI.closeAll();
        return { pct: P.pct, st: st && [st.have, st.total], hb, qj, bars, m: (hb.match(/Bölüm \d+ · /g) || []).length };
      });
      t.ok(r.st && r.st[0] === 16 && r.st[1] === 16, 'hikâye 16/16', r.st);
      t.ok(r.pct > 40 && r.pct <= 100, 'tamamlanma yüzdesi', r.pct);
      t.ok(/Tamamlanma: %/.test(r.hb) && /Geçmiş Görevler/.test(r.hb), 'Rehber: ilerleme ve geçmiş görevler', r.hb.slice(0, 200));
      t.eq(r.m, 16, 'on altı görevin özeti');
      t.ok(/Harlow'a döndün/.test(r.hb) && /ailen toprağına döndü/.test(r.hb), 'ilk ve son bölümün özeti');
      t.ok(/Tamamlanma: %/.test(r.qj) && r.bars >= 2, 'Görevler sekmesinde tamamlanma çubuğu', r.bars);
      // bitiş kartı küçük ve kendiliğinden kaybolur (tuş beklemez)
      const card = await p.evaluate(async () => {
        window.__storyFast = false;
        const S = G.story, c = G.storyDef().chapters[3];
        S.m = { t: 95, shots: 4, hits: 3, kills: 0, earn: 0.3 }; S.hensSaved = 6; S.cleanShot = true;
        let fired = 0; const ch0 = S.ch;
        G.scnEnd(c, S, () => { fired++; });
        await new Promise(r => setTimeout(r, 400));
        const el = document.getElementById('scn-end'), shown = el.classList.contains('show'), txt = el.textContent, w = el.getBoundingClientRect().width;
        await new Promise(r => setTimeout(r, 3200));
        window.__storyFast = true;
        return { shown, txt, w, gone: !el.classList.contains('show'), fired, ch: S.ch === ch0 };
      });
      t.ok(card.shown && /Kümesteki Çakallar/.test(card.txt) && /1:35/.test(card.txt) && /%75 isabet/.test(card.txt), 'kart: süre ve isabet', card.txt);
      t.ok(/✓Bütün tavukları kurtar/.test(card.txt.replace(/\s+/g, '')) || /Bütün tavukları kurtar/.test(card.txt), 'ek hedefler kartta', card.txt);
      t.ok(card.w < 600, 'kart küçük', card.w);
      t.ok(card.gone && card.fired === 1, '~2,6 sn sonra kendiliğinden kapandı', card);
    });
  },
};
