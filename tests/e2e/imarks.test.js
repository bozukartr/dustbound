'use strict';
/* Etkileşim belirteçleri (js/imarks.js): yaklaşılan şeyin üstünde birkaç saniyelik sade tuş simgesi, solma, yeniden
   görünme; önündeki şeyin (odak) simgesi genişleyip eylemin adını gösterir. Ayar, atlıyken ve nişan alırken gizlenme,
   bina içinde yalnız aynı binanın eşyaları, yan yana aynı eylemin tek simgesi */
module.exports = {
  name: 'Etkileşim belirteçleri',
  async run(t) {
    const p = await t.newGame();
    // kuyunun (karo sırası anahtarlı) belirteci görünüyor mu; odaktaki belirtecin yazısı
    const wellMark = (w) => p.evaluate((w) => { const s = InteractMarks.st.get((w.y >> 4) * WW + (w.x >> 4)); return !!(s && s.el && s.el.classList.contains('on')); }, w);
    const waitWell = (w) => p.waitForFunction((w) => { const s = InteractMarks.st.get((w.y >> 4) * WW + (w.x >> 4)); return !!(s && s.el && s.el.classList.contains('on')); }, w, { timeout: 4000 });
    const shown = () => p.evaluate(() => [...document.querySelectorAll('#imarks .imk.on')].length);
    // kuyunun simgesi odakta mı (genişlemiş): yazısı, değilse null. Yoldan geçen birinin ya da atın odağı sayılmaz
    const focusTxt = () => p.evaluate((w) => { const s = InteractMarks.st.get((w.y >> 4) * WW + (w.x >> 4)), e = s && s.el; return e && e.classList.contains('on') && e.classList.contains('f') ? e.textContent : null; }, well);
    // kasabanın kuyusu ya da yalağı; yanında (70 px) açık, bina dışı ve başka su kaynağı olmayan bir bekleme yeri olan.
    // Dünya her koşuda başka: yer haritaya göre seçilir
    const well = await p.evaluate(() => {
      G.godMode = true; G.eventT = 1e9; G.hunterTick = () => {};
      if (G.horse) { G.horse.x += 2400; G.horse.y += 2400; }   // at uzakta: istemi çalmasın
      const t = TH.town('harlow'), W = G.world, WATER = [O.WELL, O.PUMP, O.TROUGH, O.FOUNTAIN];
      const waterNear = (x, y, r) => { for (let ty = (y - r) >> 4; ty <= (y + r) >> 4; ty++) for (let tx = (x - r) >> 4; tx <= (x + r) >> 4; tx++) if (WATER.includes(W.obj[ty * WW + tx])) return true; return false; };
      let best = null;
      for (let ty = (t.cy - 700) >> 4; ty < (t.cy + 700) >> 4; ty++) for (let tx = (t.cx - 700) >> 4; tx < (t.cx + 700) >> 4; tx++) {
        const o = W.obj[ty * WW + tx];
        if (o !== O.WELL && o !== O.PUMP && o !== O.TROUGH) continue;
        const x = tx * TS + 8, y = ty * TS + 8;
        if (W.indoorPx(x, y)) continue;
        let side = null;
        for (const [dx, dy] of [[70, 2], [-70, 2], [2, 70], [2, -70]]) { const sx = x + dx, sy = y + dy; if (!W.blocked(sx, sy, 6) && !W.indoorPx(sx, sy) && !waterNear(sx, sy, 48)) { side = [dx, dy]; break; } }
        if (!side) continue;
        if (!best || dist(x, y, t.cx, t.cy) < dist(best.x, best.y, t.cx, t.cy)) best = { x, y, side };
      }
      return best;
    });
    t.ok(well, 'kasabada kuyu ya da yalak var');
    // uzaklaş: kasabanın dışında açık bir yer (orada kuyu ya da başka bir şey yok)
    const away = () => p.evaluate(() => { const t = TH.town('harlow'), s = TH.openSpot(t.cx + 1500, t.cy + 1300, 40); TH.goto(s[0], s[1]); });
    const near = () => p.evaluate((w) => { TH.goto(w.x + w.side[0], w.y + w.side[1]); G.player.ang = Math.atan2(w.side[1], w.side[0]); }, well);
    // kuyunun hemen yanı (etkileşim menzili 22 px), yüzü kuyuya dönük: odak
    const atWell = () => p.evaluate((w) => {
      const h = G.horse; if (h && dist(h.x, h.y, w.x, w.y) < 120) { h.x += 600; h.y += 600; }
      for (const [dx, dy] of [[0, 16], [16, 0], [-16, 0], [0, -16], [12, 12], [-12, 12]]) if (!G.world.blocked(w.x + dx, w.y + dy, 4)) { TH.goto(w.x + dx, w.y + dy); G.player.ang = Math.atan2(-dy, -dx); return true; }
      return false;
    }, well);

    await t.step('yaklaşınca kuyunun üstünde sade tuş simgesi belirir; birkaç saniye sonra solar', async () => {
      await away(); await t.sleep(700);
      await near();
      await waitWell(well);
      const r = await p.evaluate((w) => { const s = InteractMarks.st.get((w.y >> 4) * WW + (w.x >> 4)), e = s.el, R = e.getBoundingClientRect(); return { btn: !!e.querySelector('.btn'), txt: e.querySelector('i').textContent, focus: e.classList.contains('f'), w: R.width, h: R.height }; }, well);
      t.ok(r.btn && !r.focus && r.txt === '', 'yalnız tuş simgesi (yazı yok)', r);
      t.ok(r.w > 10 && r.w < 40 && r.h > 10, 'küçük simge', r);
      await t.sleep(3200 + 900);
      t.ok(!(await wellMark(well)), 'birkaç saniye sonra soldu');
    });

    await t.step('yakında beklerken yeniden çıkmaz; uzaklaşıp dönünce yeniden belirir', async () => {
      await t.sleep(1500);
      t.ok(!(await wellMark(well)), 'beklerken yeniden çıkmadı');
      const again = await p.evaluate(() => IMARK.AGAIN);
      // bekleme süresini kısalt: uzaklaş, dön
      await p.evaluate(() => { IMARK.AGAIN = 1.5; IMARK.GONE = 0.6; });
      await away(); await t.sleep(1600);
      await near();
      await waitWell(well);
      await p.evaluate(v => { IMARK.AGAIN = v; IMARK.GONE = 2; }, again);
    });

    await t.step('önündeki şeyin simgesi genişler, eylemin adını gösterir; odak sürdükçe kalır', async () => {
      t.ok(await atWell(), 'kuyunun yanında boş yer var');
      await p.waitForFunction(() => !!document.querySelector('#imarks .imk.on.f'), null, { timeout: 4000 });
      const a = await focusTxt(), prompt = await p.evaluate(() => TH.actions());
      t.ok(a && prompt.length >= 2 && a.includes(prompt[1]), 'odaktaki simge istemin ilk eylemini yazar', { a, prompt });
      await t.sleep(4200);
      t.ok(await focusTxt(), 'odak sürdükçe görünür (süreyle solmaz)');
      await near(); await t.sleep(900);
      t.eq(await focusTxt(), null, 'odak bitince genişleyen simge kalkar');
    });

    await t.step('ayar kapalıyken, atlıyken ve nişan alırken belirteç yok', async () => {
      await away(); await t.sleep(400);
      await p.evaluate(() => { G.settings.imarks = false; InteractMarks.clear(); });
      await near(); await t.sleep(1200);
      t.eq(await shown(), 0, 'ayar kapalı: simge yok');
      await atWell(); await t.sleep(600);
      t.eq(await shown(), 0, 'ayar kapalı: odakta da yok');
      await p.evaluate(() => { G.settings.imarks = true; });
      await away(); await t.sleep(400);
      // atlı: atı yanına getirip bin
      await p.evaluate((w) => { InteractMarks.clear(); const P = G.player, h = G.horse; TH.goto(w.x + w.side[0], w.y + w.side[1]); h.dead = false; h.x = P.x; h.y = P.y; P.mount(h, true); P.mountAnim = null; }, well);
      await t.sleep(1200);
      t.eq(await shown(), 0, 'atlıyken simge yok');
      // inince at uzağa (yoksa istem atı gösterir); kuyunun yanında yeniden simge
      await p.evaluate((w) => { const P = G.player, h = G.horse; P.dismount(); TH.goto(w.x + w.side[0], w.y + w.side[1]); h.x += 2400; h.y += 2400; }, well);
      // Yoldan geçenler iki simgeyi de alabilse bile bu kez kuyuya odaklan.
      await atWell();
      await waitWell(well);
      // nişan alınca görünen simge hemen solar (nişan tuşu basılı, elde tabanca)
      await p.evaluate(() => { const P = G.player; P.giveWeapon('cattleman'); P.weapon = 'cattleman'; window.__d0 = Input.down; Input.down = function (a) { return a === 'aim' ? true : window.__d0.call(this, a); }; });
      await t.sleep(700);
      const aimed = await shown(), wasAim = await p.evaluate(() => G.player.aiming);
      await p.evaluate(() => { Input.down = window.__d0; G.player.weapon = 'fists'; });
      t.ok(wasAim, 'oyuncu nişan alıyordu');
      t.eq(aimed, 0, 'nişan alırken simge yok');
    });

    await t.step('bina içinde yalnız aynı binanın eşyaları; yan yana aynı eylem tek simge', async () => {
      await away(); await t.sleep(500);
      await p.evaluate(() => { InteractMarks.clear(); const b = G.world.buildings.find(b => b.town === 'harlow' && b.type === 'general'); TH.inside(b); G.player.ang = -Math.PI / 2; });
      await p.waitForFunction(() => document.querySelectorAll('#imarks .imk.on').length > 0, null, { timeout: 4000 });
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, pb = W.bid[(P.y >> 4) * WW + (P.x >> 4)];
        const st = [...InteractMarks.st.values()].filter(s => s.el && s.el.classList.contains('on'));
        const acts = st.map(s => s.act + '@' + Math.round(s.c.x / 56) + ',' + Math.round(s.c.y / 56));
        return { pb, out: st.filter(s => s.kd === 'in' ? W.bid[s.c.key] !== pb : W.indoorPx(s.c.x, s.c.y) !== W.indoorPx(P.x, P.y)).length, acts, n: st.filter(s => !s.el.classList.contains('f')).length };
      });
      t.ok(r.pb >= 0, 'oyuncu binanın içinde', r);
      t.eq(r.out, 0, 'dışarıdaki ya da başka binadaki şeyin simgesi yok');
      const dup = r.acts.filter((x, i) => r.acts.indexOf(x) !== i);
      t.eq(dup, [], 'aynı eylem yan yana iki kez yok (ör. tezgâhın karoları)');
      t.ok(r.n <= 2, 'aynı anda en çok iki sıradan simge', r);
    });

    await t.step('sağ alttaki istem değişmedi; tarama kipi anahtarlı aday listesi döner', async () => {
      await atWell(); await t.sleep(300);
      const a = await p.evaluate(() => TH.actions());
      t.ok(a.length >= 2 && a.includes('Su İç'), 'istem kuyunun eylemlerini verir', a);
      const scan = await p.evaluate(() => { const c = G.findInteraction(IMARK.SCAN); return Array.isArray(c) && c.every(x => 'key' in x); });
      t.ok(scan, 'tarama kipi anahtarlı aday listesi döner');
    });
    await t.step('Kalabalıkta duran oyuncuya iki simge, yürüyene bir simge, koşana yalnız görev gösterilir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, M = InteractMarks;
        const old = { mv:P.mv, sprinting:P.sprinting, it:UI.curInteract, scan:G.findInteraction, goal:G.qPromptGoal, story:G.story };
        const list = [13, 29, 46, 62, 94].map((d,i) => ({
          key: {door:{x:P.x+d,y:P.y},def:{}}, x:P.x+d, y:P.y, d, actions:[{ n:'test'+i, goal:i===4 }]
        }));
        const count = (mv,sprinting,dt=.04) => {
          P.mv=mv; P.sprinting=sprinting; M.update(dt);
          const visible = [...M.root().querySelectorAll('.imk.on')];
          return [visible.filter(e=>!e.classList.contains('q')).length,
            visible.filter(e=>e.classList.contains('q')).length,
            visible.filter(e=>e.classList.contains('f')).length];
        };
        try {
          M.clear();
          G.story = {on:true};
          G.findInteraction = radius => list.filter(c => c.d <= radius);
          G.qPromptGoal = it => it.actions.findIndex(a=>a.goal);
          UI.curInteract = list[0];
          const idle=count(0,false), walk=count(.8,false), run=count(1.2,true);
          UI.curInteract = null;
          const rest=count(0,false,1.9);
          return {idle,walk,run,rest};
        } finally {
          G.findInteraction=old.scan; G.qPromptGoal=old.goal; G.story=old.story;
          P.mv=old.mv; P.sprinting=old.sprinting; UI.curInteract=old.it;
          M.clear();
        }
      });
      t.eq(r, {idle:[2,1,1], walk:[1,1,0], run:[0,1,0], rest:[0,1,0]}, 'sıradan, görev ve genişleyen simge sayısı');
    });
    await t.step('Kullanılan eylem gizlenir, E ve X çalışır, N geçici olarak ipucunu geri getirir', async () => {
      await atWell();
      await p.waitForFunction(() => UI.hintTarget?.actions[0].n === Tr('Su İç'), null, {timeout:4000});
      await p.keyboard.press('KeyE');
      await p.waitForFunction(() => UI.curInteract?.actions[0].n === Tr('Su İç') && !UI.hintTarget, null, {timeout:4000});
      const r = await p.evaluate(() => {
        const a = G.findInteraction().actions[0];
        const quiet = !UI.el.prompts.textContent.includes(a.n) && !InteractMarks.focus();
        const touch = UI.touchHint?.e === a.n;
        const en = InteractionGuide.known({n:'Drink Water'});
        const hints = G.hints;
        try {
          G.hints = {};
          return {quiet, touch, en, fresh: !InteractionGuide.known(a)};
        } finally { G.hints = hints; }
      });
      t.ok(Object.values(r).every(Boolean), 'istem, dokunmatik, dil ve yeni kayıt', r);
      t.ok(!(await wellMark(well)), 'kullanılan eylemin dünya simgesi gizli');
      await p.keyboard.press('KeyN');
      await waitWell(well);
      t.ok((await focusTxt())?.includes('Su İç'), 'geniş radarda eylem görünür');
      await p.evaluate(() => { UI.hudX = .08; });   // geniş radarın kendiliğinden kapanmasını hızlandır
      await p.waitForFunction(() => UI.hudX <= 0 && !UI.hintTarget, null, {timeout:4000});
      await p.evaluate(() => { G.player.thirst = 10; });
      await p.keyboard.press('KeyE');
      await p.waitForFunction(() => G.player.thirst > 40, null, {timeout:4000});
      await p.keyboard.press('KeyX');
      // Menüden seçim yapmadan önce X'in bırakıldığı karenin işlenmesini bekle.
      await p.waitForFunction(() => !Input.down('context') && UI.top()?.items?.some(a => a.label === Tr('Matarayı Doldur')), null, {timeout:4000});
      const refused = await p.evaluate(() => {
        G.player.removeItem('canteen');
        UI.top().items.find(a => a.label === Tr('Matarayı Doldur')).fn();
        return !InteractionGuide.known({n:Tr('Matarayı Doldur')});
      });
      t.ok(refused, 'matarasız deneme kullanılmış sayılmadı');
    });
    await t.step('Bilinen eylem görev olduğunda ve aynı hedefte yeni bir iş varken ipucu görünür', async () => {
      const r = await p.evaluate(() => {
        const goal = G.qPromptGoal, it = G.findInteraction(), drink = it.actions[0];
        try {
          G.qPromptGoal = target => target.actions.findIndex(a => a.n === drink.n);
          UI._scanT = 0; UI.interactUpdate(.01);
          const quest = UI.el.prompts.querySelector('.q-goal')?.textContent.includes(drink.n) && InteractMarks.focus()?.q;
          G.qPromptGoal = () => -1;
          UI._scanT = 1;
          UI.curInteract = {label: it.label, x:it.x, y:it.y, actions:[drink, {n:'test-work', hold:1}]};
          UI.interactUpdate(.01);
          const text = UI.el.prompts.textContent;
          return {quest, independent: text.includes('test-work') && !text.includes(drink.n)};
        } finally { G.qPromptGoal = goal; UI._scanT = 0; }
      });
      t.ok(r.quest && r.independent, 'görev ve öğrenilmemiş Q işi', r);
    });
  },
};
