'use strict';
/* ==========================================================
   FRONTIER'S END — senaryo sistemi: hikâye görevlerinin akışı ve sunumu
   Hikâye motorunun (js/quests.js) bölüm ve adımlarının üstüne kurulur. Bir görev bir film sahnesi gibi akar:
   bölüm başlık kartıyla açılır, her yeni hedef ekranın altında belirir, yolculukta akıl hocası at üstünde konuşur
   (oyuncu uzaklaşınca susar, seslenir, yanına dönünce kaldığı yerden sürdürür), takipte kontrolleri bırakan
   oyuncunun atı onun yanında gider; zor anlarda kontrol noktası tutulur, görev başarısız olursa ağır çekimden sonra
   oradan yeniden denenir; bölüm süre, isabet, ek hedefler ve kazançla biten bir kartla kapanır. Yeni bölümler
   hemen başlamaz: haritada işaretli yere (gerekirse belli saatte) gelince başlar, arada oyun serbesttir.

   Bölüm tanımında (hepsi isteğe bağlı):
     sub()                 başlık kartının alt satırı
     startAt(S)            { x, y, r, from, to, n() }: oyuncu oraya (from–to saatleri arasında) gelince başlar
     fail: [ScnF....]      bölüm boyunca başarısızlık koşulları ({ when(S), why(S) })
     goals: [{ t(), ok(S, M) }]  ek hedefler (bitiş kartında ✓ / ✗; M: bölümün sayaçları)
     reset(S)              kontrol noktasına dönerken bölümün sahnesini temizler
   Adım tanımında:
     ride()                at üstünde konuşma (satırlar); adım başlayınca, yolculuk sürerken oynar
     follow                takip adımı: akıl hocasının yanında kontrolleri bırakınca at onu izler (sinema bantları)
     cp                    kontrol noktası: adım başlarken hikâye, oyuncunun yeri, canı ve mermisi saklanır
     fail: [...]           adım sürerken başarısızlık koşulları
     beat: function*(M, S) sahne komut dosyası; verdiği değer: sayı (o kadar saniye bekle), işlev (doğru dönene dek
                           bekle) ya da M.say(satırlar) (konuşma bitene dek bekle). Adım bitince ya da başarısızlıkta durur
     reset(S)              kontrol noktasına dönerken adımın sahnesini temizler
   Sahnede doğan varlıklar scnSpawn ile eklenir: kontrol noktasına dönüşte kalkar.
   ========================================================== */
const SCN = {
  OBJ: 4.8,        // hedef yazısı ekranda (sn)
  TITLE: 3.8,      // başlık kartı (sn)
  END: 2.6,        // bitiş kartı (sn; kendiliğinden kaybolur)
  NEAR: 230,       // at üstünde konuşma: akıl hocasına yakınlık (px; uzaklaşan atlı akıl hocası ~260 px önde belirir)
  CALL: 8,         // uzaklaşınca seslenme aralığı (sn)
  HEAR: 1100,      // daha uzaktaysa seslenmez
  FOLLOW: 150,     // takip: akıl hocasına en çok uzaklık (px)
  IDLE: 0.7,       // takip: kontroller bu kadar bırakılınca at akıl hocasını izler (sn)
  SLOW: 1.5,       // başarısızlıkta ağır çekim (gerçek sn)
  LEASH: 10,       // görev alanından ayrılınca dönmek için süre (sn)
};

/* Hazır başarısızlık koşulları (bölüm ya da adım fail dizisine) */
const ScnF = {
  /* get(S) varlığı ölürse */
  dead(get, why) { return { when(S) { const e = get.call(this, S); return !!(e && e.dead); }, why }; },
  /* get(S) varlığı oyuncudan far pikselden uzaklaşırsa (kaçan hedef) */
  lost(get, far, why) { return { when(S) { const e = get.call(this, S), P = this.player; return !!(e && !e.dead && dist(e.x, e.y, P.x, P.y) > far); }, why }; },
  /* oyuncu at(S) çevresinden r pikselden uzaklaşırsa uyarı; SCN.LEASH saniyede dönmezse başarısız (warn: uyarı metni) */
  leash(at, r, why, warn) {
    return {
      when(S) {
        const A = at.call(this, S), P = this.player;
        if (!A) return false;
        if (dist(P.x, P.y, A.x, A.y) < r) { if (S.leashT) { S.leashT = 0; this.scnWarn(''); } return false; }
        S.leashT = (S.leashT || 0) + 0.25;
        const n = Math.max(0, Math.ceil(SCN.LEASH - S.leashT));
        this.scnWarn(warn ? warn.call(this, n) : Tr`Görev alanına dön! ${n}`);
        return S.leashT >= SCN.LEASH;
      },
      why,
    };
  },
  /* koşul: bir işlev doğru dönerse */
  when(fn, why) { return { when: fn, why }; },
};

const Scenario = {
  /* ---------------- sunum ---------------- */
  scnEl(id) {
    let e = document.getElementById(id);
    if (!e) { e = document.createElement('div'); e.id = id; e.className = 'scn hidden'; (document.getElementById('app') || document.body).appendChild(e); }
    return e;
  },
  /* sinema bantları: sebeplerden biri (başlık kartı, takip) sürdükçe açık */
  scnBars(on, why) {
    const B = this._scnBars || (this._scnBars = new Set());
    if (on) B.add(why); else B.delete(why);
    document.body.classList.toggle('scn-bars', B.size > 0);
  },
  /* bölüm başlık kartı: bantlar iner, bölümün adı ekranın üçte birinde belirir */
  scnTitle(k, n, sub) {
    const e = this.scnEl('scn-title');
    e.innerHTML = `<div class="sct-k">${k}</div><div class="sct-n">${n}</div>${sub ? `<div class="sct-s">${sub}</div>` : ''}`;
    e.classList.remove('hidden', 'show'); void e.offsetWidth; e.classList.add('show');
    this.scnBars(true, 'title');
    clearTimeout(this._scnTitleT);
    this._scnTitleT = setTimeout(() => { e.classList.remove('show'); this.scnBars(false, 'title'); }, (window.__storyFast ? 0.5 : SCN.TITLE) * 1000);
    Audio_.chime();
  },
  /* yeni hedef: ekranın altında, altyazının altında kısa süre (kalın yazılar altın) */
  scnObjective(html, warn) {
    const e = this.scnEl('scn-obj');
    if (!html) { e.classList.remove('show'); return; }
    e.innerHTML = `<span>${html}</span>`;
    e.classList.toggle('warn', !!warn);
    e.classList.remove('hidden', 'show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(this._scnObjT);
    if (!warn) this._scnObjT = setTimeout(() => e.classList.remove('show'), (window.__storyFast ? 1 : SCN.OBJ) * 1000);
  },
  /* uyarı (görev alanından ayrılma): boş metin uyarıyı kaldırır */
  scnWarn(t) {
    if (!t) { if (this._scnWarnOn) { this._scnWarnOn = false; this.scnObjective(''); } return; }
    this._scnWarnOn = true;
    this.scnObjective(t, true);
  },

  /* ---------------- bölüm sayaçları ----------------
     S.m: { t: süre (oynanan sn), shots, hits, kills, earn }. Bölüm başlarken sıfırlanır. */
  scnStats() { const S = this.story; return S && S.on && !S.done && S.m ? S.m : null; },
  scnShot(hit) { const M = this.scnStats(); if (!M) return; M.shots = (M.shots || 0) + 1; if (hit && hit !== this.player && (hit.kind === 'npc' || hit.kind === 'animal')) M.hits = (M.hits || 0) + 1; },
  scnKill(n) { const M = this.scnStats(); if (M) M.kills = (M.kills || 0) + n; },
  scnEarn(v) { const M = this.scnStats(); if (M && v > 0) M.earn = (M.earn || 0) + v; },

  /* ---------------- bitiş kartı ---------------- */
  /* Bölüm bitince ekranın üst kısmında küçük bir kart: süre, isabet, kazanç ve ek hedefler (✓/✗). Tok, sade bir sesle
     belirir, ~2,6 sn sonra kendiliğinden kaybolur (oyun durmaz). Sayaçlar bölümün kaydına da yazılır (S.log: günlükteki
     geçmiş görevler ve tamamlanma yüzdesi) */
  scnEnd(c, S, next) {
    const M = S.m || {};
    const t = Math.max(0, Math.round(M.t || 0));
    const bits = [`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`];
    if (M.shots) bits.push(Tr`%${Math.round(100 * (M.hits || 0) / M.shots)} isabet`);
    if (M.earn > 0.004) bits.push(fmtMoney(M.earn));
    const goals = (c.goals || []).map(g => { let ok = false; try { ok = !!g.ok.call(this, S, M); } catch (e) {} return { t: g.t.call(this, S), ok }; });
    const all = goals.length > 0 && goals.every(g => g.ok);
    if (goals.length) { const G_ = S.gold || (S.gold = {}); G_[S.ch] = all ? 1 : 0; }
    const L = S.log || (S.log = {});
    L[S.ch] = { t, shots: M.shots || 0, hits: M.hits || 0, kills: M.kills || 0, earn: Math.round((M.earn || 0) * 100) / 100, g: goals.map(g => g.ok ? 1 : 0), day: this.day };
    const e = this.scnEl('scn-end');
    e.innerHTML = `<div class="sce-k">${Tr('Bölüm Tamamlandı')}</div><div class="sce-n">${c.t()}</div><div class="sce-s">${bits.join(' · ')}</div>`
      + (goals.length ? `<div class="sce-g ${all ? 'all' : ''}">${goals.map(g => `<span class="${g.ok ? 'ok' : ''}"><i>${g.ok ? '✓' : '✗'}</i>${g.t}</span>`).join('')}</div>` : '');
    e.classList.remove('hidden', 'show'); void e.offsetWidth; e.classList.add('show');
    Audio_.tok();
    let done = false;
    const close = () => {
      if (done) return; done = true;
      e.classList.remove('show'); e.onclick = null;
      this._scnEndClose = null;
      clearTimeout(this._scnEndT);
      try { if (c.afterCard) c.afterCard.call(this, S); } catch (x) { console.warn(x); }
      setTimeout(() => { try { next(); } catch (x) { console.warn(x); } }, 350);
    };
    e.onclick = close;
    this._scnEndClose = close;
    this._scnEndT = setTimeout(close, (window.__storyFast ? 0.15 : SCN.END) * 1000);
  },

  /* ---------------- kontrol noktası ve başarısızlık ---------------- */
  /* adım başlarken: hikâyenin durumu, oyuncunun yeri, canı ve mermisi, atın yeri */
  scnCheckpoint() {
    const S = this.story, P = this.player, h = this.horse;
    if (!S || !S.on || S.done) return;
    const s = this.saveStory();
    delete s.cp; delete s.failing; delete s.leashT;
    let snap;
    try { snap = JSON.parse(JSON.stringify(s)); } catch (e) { return; }
    S.cp = { ch: S.ch, st: S.st, s: snap, p: { x: P.x, y: P.y, hp: P.hp, ammo: Object.assign({}, P.ammo) }, h: h && !h.dead ? { x: h.x, y: h.y, ride: P.riding === h } : null };
  },
  /* görevde ölünce: ölüm ekranında "Kontrol noktasından tekrar dene" (zor zorlukta kayıt silinir, seçenek yok) */
  scnCanRetry() { const S = this.story; return !!(S && S.on && !S.done && S.cp && S.cp.ch === S.ch && this.difficulty !== 'hard'); },
  scnDeathRetry() {
    const P = this.player;
    this.dropCarry(true);
    if (P.rope) P.releaseRope();
    P.hp = P.maxHp; P.poison = 0; P.sick = 0; P.retchT = 0; P.faintCd = 0; P.deadeye = false;
    this.heatLoad = this.coldLoad = 0; this.dmgLog = [];
    this.law.level = 0;
    document.body.classList.remove('dying');
    this.state = 'play';
    Audio_.playMusic('explore');
    this.story.failing = false;
    this.scnRetry();
  },
  scnFail(why) {
    const S = this.story;
    if (!S || !S.on || S.done || S.failing || this.cine || this.state !== 'play') return;   // ölüm ekranı önceliklidir (orada da kontrol noktası var)
    S.failing = true;
    this._scnBeat = null;
    this.scnAutoOff(); this.scnWarn('');
    this.scnSlow = true;
    document.body.classList.add('scn-failfx');
    Audio_.tone(196, 0.8, 'sawtooth', 0.045); Audio_.tone(147, 1.2, 'sawtooth', 0.045, null, 0.3);
    const show = () => {
      if (this.story !== S) return;
      this.scnSlow = false;
      if (this.state !== 'play') { document.body.classList.remove('scn-failfx'); return; }   // bu arada öldü: ölüm ekranı açık
      if (UI.isModal()) UI.closeAll();
      UI.menu({
        title: Tr('Görev Başarısız'), cls: 'small scn-failm', sub: why || '', onBack: () => {}, noClose: true,
        footer: () => Tr`${Input.glyph('confirm')} Seç`,
        items: [{ label: Tr('Kontrol noktasından tekrar dene'), fn: () => { UI.closeAll(); this.scnRetry(); } }],
      });
    };
    setTimeout(show, (window.__storyFast ? 0.1 : SCN.SLOW) * 1000);
  },
  /* kontrol noktasına dön: sahne temizlenir, hikâyenin durumu ve oyuncu geri gelir, sahne (bölümün scene'i) o adıma
     göre yeniden kurulur, adım yeniden başlar. quick: kararmadan (kayıttan yükleme) */
  scnRetry(quick) {
    const S = this.story;
    document.body.classList.remove('scn-failfx');
    this.scnSlow = false;
    if (!S) return;
    const cp = S.cp;
    const run = () => {
      const c = this.qCh(), at = cp ? cp.st : 0, st = c && c.steps[at];
      this.scnClear();
      try { if (st && st.reset) st.reset.call(this, S); if (c && c.reset) c.reset.call(this, S); } catch (e) { console.warn(e); }
      let N = S;
      if (cp && cp.s) { N = JSON.parse(JSON.stringify(cp.s)); N.cp = cp; this.story = N; }
      N.failing = false; N.leashT = 0; N.talkQ = null; N.talkCb = null; N.wait = false; N.fin = -1;
      const P = this.player;
      if (cp && cp.p) {
        this.sTeleport(cp.p.x, cp.p.y);
        P.hp = Math.max(P.hp, cp.p.hp);
        if (cp.p.ammo) for (const k in cp.p.ammo) P.ammo[k] = Math.max(P.ammo[k] || 0, cp.p.ammo[k]);
        const h = this.horse;
        if (cp.h && h && !h.dead && P.riding !== h) { h.x = cp.h.x; h.y = cp.h.y; h.state = 'idle'; }
      }
      this._qPend = null;
      N.st = at;
      if (c && c.scene) { try { c.scene.call(this, N); } catch (e) { console.warn('sahne', e); } }
      N.st = at - 1;
      this.qNext();
      if (!quick) this.saveGame(true);
    };
    if (window.__storyFast || quick) run(); else UI.fade(run, Tr('Kontrol noktası'));
  },
  /* 0,25 sn'de bir: bölümün ve adımın başarısızlık koşulları */
  scnFailCheck() {
    const S = this.story;
    if (!S || S.wait || S.failing || S.done || this.cine) return;
    const c = this.qCh(), st = this.qStep();
    const F = (c && c.fail || []).concat(st && st.fail || []);
    for (const f of F) {
      let hit = false;
      try { hit = f.when.call(this, S); } catch (e) { hit = false; }
      if (hit) { let w = ''; try { w = f.why.call(this, S); } catch (e) {} this.scnFail(w); return; }
    }
  },

  /* ---------------- sahne komut dosyası (beat) ---------------- */
  scnApi: { say: (lines, delay, hold) => ({ say: lines, delay, hold }) },
  scnBeatStart(st) {
    this._scnBeat = null;
    if (!st || !st.beat) return;
    try { this._scnBeat = { it: st.beat.call(this, this.scnApi, this.story), st, wait: 0, cond: null }; } catch (e) { console.warn('sahne', e); }
  },
  scnBeatTick(dt) {
    const B = this._scnBeat, S = this.story;
    if (!B) return;
    if (!S || !S.on || S.failing || this.qStep() !== B.st || (S.wait && S.fin === S.st)) { this._scnBeat = null; return; }
    if (this.cine || UI.isModal() || this.state !== 'play') return;
    if (B.wait > 0) { B.wait -= dt; if (B.wait > 0) return; }
    if (B.cond) { let ok = true; try { ok = B.cond(); } catch (e) { ok = true; } if (!ok) return; B.cond = null; }
    let r;
    try { r = B.it.next(); } catch (e) { console.warn('sahne', e); this._scnBeat = null; return; }
    if (r.done) { if (this._scnBeat === B) this._scnBeat = null; return; }
    const v = r.value;
    if (typeof v === 'number') B.wait = v;
    else if (typeof v === 'function') B.cond = v;
    else if (v && v.say) { let fin = false; this.qSay(v.say, () => { fin = true; }, v.delay || 0, B.st, v.hold); B.cond = () => fin; }
  },
  /* sahnede doğan varlık: kontrol noktasına dönüşte kalkar */
  scnSpawn(e) { e.scn = true; this.addEnt(e); (this._scnEnts || (this._scnEnts = [])).push(e); return e; },
  scnClear() {
    for (const e of this._scnEnts || []) e.remove = true;
    this._scnEnts = [];
    this._scnBeat = null;
    this.scnAutoOff();
    this.scnWarn('');
  },

  /* ---------------- bekleyen satırlar ----------------
     storyTalkTick'ten: sıradaki satırın beklemesi varsa (hold) ve koşul tutmuyorsa satır bekler (true döner).
     'ride': at üstünde konuşma, oyuncu akıl hocasının yanında olmalı. İşlev: kulak misafiri olunan konuşma gibi,
     işlev doğru dönünce satır söylenir. */
  scnHold(ln, dt) {
    if (!ln || !ln.hold) return false;
    if (ln.hold === 'ride') return this.scnRideHold(dt);
    let ok = true;
    try { ok = !!ln.hold.call(this); } catch (e) { ok = true; }
    return !ok;
  },
  /* at üstünde konuşma: oyuncu akıl hocasından uzaksa satır bekler; akıl hocası duyulacak yerdeyse ara ara seslenir */
  scnRideHold(dt) {
    const P = this.player, e = this.mentorEnt();
    const d = e ? dist(e.x, e.y, P.x, P.y) : 1e9;
    if (d < SCN.NEAR) { this._scnCallT = Math.min(this._scnCallT || 0, 2.5); return false; }
    if ((this._scnCallT = (this._scnCallT === undefined ? 2.5 : this._scnCallT) - dt) <= 0 && e && d < SCN.HEAR) {
      this._scnCallT = SCN.CALL;
      const L = [Tr('Nereye gidiyorsun? Yanımda kal, {ad}.'), Tr('Hey! Geride kaldın. Bekliyorum.'), Tr('Buraya gel! Konuşacaklarımız bitmedi.')];
      UI.subtitle(this.sName('S'), this.sFmt(pick(L)), 2.6);
      Bubbles.add(e, '', 2.4, true);
    }
    return true;
  },

  /* ---------------- takip (yan yana sürüş) ----------------
     Takip adımında akıl hocasının yanındaysan ve kontrolleri bırakırsan atın onun sağ arkasında, onun hızında gider;
     sinema bantları iner. Bir yön tuşu, nişan ya da ateş kontrolü geri verir. */
  scnFollowTick(dt) {
    const S = this.story, P = this.player, st = this.qStep(), e = this.mentorEnt(), g = S && S.sully, h = P.riding;
    let ok = !!(S && st && !S.wait && !S.failing && st.follow && e && g && g.ride && e.mounted && h && h === this.horse && !h.motor && !this.cine && !UI.isModal() && this.state === 'play');
    if (ok) ok = dist(e.x, e.y, P.x, P.y) < (this.scnAuto ? SCN.FOLLOW * 1.7 : SCN.FOLLOW) && dist(e.x, e.y, g.x, g.y) > 40 && !this.scnDanger();
    const I = Input, mv = I.moveVec();
    const busy = mv.m > 0.1 || P.aiming || P.rsAim || I.down('aim') || I.down('fire');
    if (e) {
      const L = this._scnLead && this._scnLead.e === e ? this._scnLead : (this._scnLead = { e, x: e.x, y: e.y, v: 0 });
      const v = dist(L.x, L.y, e.x, e.y) / Math.max(dt, 1e-3);
      L.v = L.v * 0.85 + Math.min(v, 260) * 0.15; L.x = e.x; L.y = e.y;
    }
    if (!ok || busy) { this._scnIdle = 0; if (this.scnAuto) this.scnAutoOff(); return; }
    if (!this.scnAuto) {
      this._scnIdle = (this._scnIdle || 0) + dt;
      if (this._scnIdle >= SCN.IDLE) this.scnAutoOn();
    }
  },
  /* yakında saldıran biri var mı (yarım saniyede bir bakılır) */
  scnDanger() {
    if (this._scnDangerT > this.t) return this._scnDanger;
    this._scnDangerT = this.t + 0.5;
    const P = this.player;
    return (this._scnDanger = this.ents.some(o => o.kind === 'npc' && o.hostile && o.aggro && !o.dead && !o.remove && !o.bound && dist2(o.x, o.y, P.x, P.y) < 600 * 600));
  },
  scnAutoOn() {
    this.scnAuto = true;
    this.scnBars(true, 'follow');
    if (!this._scnFollowTold) { this._scnFollowTold = true; UI.feed(Tr('Atın yanında gidiyor. Kontrolü almak için bir yön tuşuna bas.')); }
  },
  scnAutoOff() { if (!this.scnAuto) return; this.scnAuto = false; this.scnBars(false, 'follow'); },
  /* Player.update'ten: takipteyken yön girdisi (atın akıl hocasının sağ arkasındaki noktaya yönelir, hızı ona uyar) */
  scnAutoMove(P) {
    if (!this.scnAuto) return null;
    const e = this.mentorEnt();
    if (!e || !P.riding) return null;
    const a = e.hAng !== undefined ? e.hAng : e.ang, c = Math.cos(a), s = Math.sin(a);
    const fx = e.x - c * 22 - s * 20, fy = e.y - s * 22 + c * 20;
    const dx = fx - P.x, dy = fy - P.y, d = Math.hypot(dx, dy) || 1;
    const lead = (this._scnLead && this._scnLead.v) || 0;
    const spd = clamp(lead + (d - 4) * 1.4, 0, 175);
    return { x: dx / d, y: dy / d, m: spd > 5 ? 1 : 0, kb: false, spd, gal: spd > 125 };
  },

  /* ---------------- sahne kişileri ----------------
     scnSpawn'la doğan NPC'nin e.scnAI'si varsa NPC.update onu çağırır (questNpc → scnNpc); true dönerse olağan davranış
     atlanır. Bağlanınca, kementlenince, düşünce ya da ölünce olağan davranışa bırakılır.
       { k: 'ride', x, y, sp }        atla bir yere gider (yollardan); varınca durur (S'deki bayrak: e.scnAt)
       { k: 'flee', x, y, sp, lose }  atla kaçar; oyuncu çok geride kalıp onu göremezse kaybolur (e.scnLost)
       { k: 'tail', x, y, sp, see, lost }  takip edilen: ara ara omzunun üstünden bakar; o sırada gördüğü yerdeysen
                                      şüphesi dolar (e.aw 0–1); varınca durur (e.scnAt)
       { k: 'stand', ang }            durduğu yerde bekler (konuşan, nöbet tutan) */
  scnNpc(e, dt) {
    const A = e.scnAI, P = this.player;
    if (!A || e.dead || e.bound || e.state === 'tied' || e.state === 'downed' || e.state === 'lassoed' || e.state === 'surrender') return false;
    if (e.aggro && A.k !== 'flee' && !A.force) return false;   // çatışmaya girdi: olağan dövüş davranışı (force: senaryo bırakmaz)
    if (A.k === 'stand') {
      e.mv = 0; e.spd = 0;
      if (A.sit) e.state = 'sit';
      if (A.ang !== undefined) e.ang = turnTo(e.ang, A.ang, dt * 2);
      if (A.talk && !e.anim && Math.random() < dt * 0.5) this.setAnim(e, pick(['gesture', 'point', 'shrug']));
      return true;
    }
    const d = dist(e.x, e.y, A.x, A.y);
    if (d < 26) {
      e.mv = 0; e.spd = 0; e.scnAt = true; e.awMark = false; e.lookAt = null;
      if (A.k === 'flee') e.scnLost = true;
      return true;
    }
    let sp = A.sp || 90;
    if (A.k === 'flee') {
      e.rideT = (e.rideT || 0) + dt;
      if (dist2(e.x, e.y, P.x, P.y) > 420 * 420) sp *= 0.82;   // oyuncu gerideyse ağırdan alır (kovalamaca sürsün)
      if (dist2(e.x, e.y, P.x, P.y) > (A.lose || 1300) ** 2 && !this.onScreen(e.x, e.y, 60)) { e.scnLost = true; e.mv = 0; return true; }
    }
    if (A.k === 'tail') {
      const pd = dist(e.x, e.y, P.x, P.y);
      e.lookT = (e.lookT === undefined ? rnd(5, 8) : e.lookT) - dt;
      const look = e.lookT <= 0;
      if (e.lookT < -1.8) e.lookT = rnd(6, 10);
      let gain = 0;
      if (look) {
        e.lookAt = e.ang + Math.PI;
        const R = (A.see || 240) * this.litK() * this.stanceK() * this.weatherK();
        if (pd < R && Math.abs(angDiff(e.lookAt, Math.atan2(P.y - e.y, P.x - e.x))) < 1.05 && this.los(e.x, e.y, P.x, P.y)) gain = Math.pow(1 - pd / R, 0.6) * 2.4;
      } else e.lookAt = null;
      if (pd < 50) gain = Math.max(gain, 1.6);
      e.aw = gain ? Math.min(1, (e.aw || 0) + gain * dt) : Math.max(0, (e.aw || 0) - dt * 0.08);
      e.awMark = true;
      if (look && e.aw > 0.35 && !e.awSaid) { e.awSaid = true; e.say(pick([Tr('Kim var orada?'), Tr('Biri mi takip ediyor?')]), 2); }
      // fark etti: bir daha unutmaz (görev başarısız), atını dörtnala sürer
      if (e.aw >= 0.999 && !e.scnSpotted) { e.scnSpotted = true; e.say(Tr('Biri beni izliyor!'), 2); A.sp = (A.sp || 90) * 1.6; }
      if (pd > (A.lost || 1000)) sp *= 0.7; else if (pd < 140) sp *= 1.1;
    }
    this.mentorFollow(e, { x: A.x, y: A.y, ride: !!e.mounted }, dt, e.mounted ? sp : Math.min(sp, 40));
    return true;
  },
  /* sahne kişisi: NPC'yi kurup sahneye ekler (rol, görünüş, atlı mı, yapay zekâ) */
  scnNpcAt(x, y, role, o = {}) {
    const s = o.exact ? [x, y] : this.sSpot(x, y, 0, o.r || 40);
    const op = { money: o.money !== undefined ? o.money : rnd(1, 4), mounted: !!o.mounted };
    if (o.look) op.look = Object.assign(randomLook(o.look.sex), o.look);
    if (o.name) op.name = o.name;
    const e = new NPC(s[0], s[1], role, Object.assign(op, o.opts || {}));
    if (o.mounted && o.mounted !== true) e.mounted = Object.assign({}, e.mounted || {}, o.mounted);
    if (o.ai) e.scnAI = o.ai;
    if (o.id) e.scnId = o.id;
    e.keep = true;
    if (o.ang !== undefined) e.ang = o.ang;
    return this.scnSpawn(e);
  },
  /* sahne nesnesi (çadır, ateş, zincir...): label ve act verilirse etkileşilir (hikâyenin propActions'ı) */
  scnProp(x, y, type, o = {}) {
    const e = new Prop(x, y, type, { col: o.col, ang: o.ang });
    if (o.id) e.scnId = o.id;
    if (o.label) e.label = o.label;
    if (o.act) { e.storyAct = true; e.scnAct = o.act; }
    e.keep = true;
    return this.scnSpawn(e);
  },
  scnFind(id) { return this.ents.find(e => e.scnId === id && !e.remove) || null; },

  /* ---------------- bölümün başlama yeri ----------------
     startAt'li bölüm hemen başlamaz: S.await = bölüm; oyuncu işarete (from–to saatleri arasında) gelince başlar. */
  scnStart() {
    const S = this.story, D = this.storyDef();
    const c = D.chapters[S.await];
    if (!c) { delete S.await; this.storyFinish(); return null; }
    // yer yarım saniyede bir hesaplanır (HUD, radar ve işaret her kare sorar)
    const K = this._scnA;
    if (K && K.i === S.await && K.S === S && this.t - K.t < 0.5) return K.A;
    let A = null;
    try { A = c.startAt ? c.startAt.call(this, S) : null; } catch (e) { A = null; }
    this._scnA = { i: S.await, S, t: this.t, A };
    return A;
  },
  /* sıradaki görev bildirimi: haritada işaret, nerede (ve hangi saatlerde) başladığı */
  scnAwaitTell(c, i) {
    const A = this.scnStart();
    if (!A) return;
    const n = A.n ? A.n.call(this, this.story) : '';
    const hrs = A.from !== undefined ? Tr` (${String(A.from).padStart(2, '0')}:00–${String(A.to).padStart(2, '0')}:00)` : '';
    setTimeout(() => { if (this.story && this.story.await === i) UI.help(Tr`<b>Sıradaki görev:</b> Bölüm ${i + 1} · ${c.t()}<br>${n}${hrs}. Hazır olduğunda haritadaki işarete git; o zamana dek dünya senin.`, 10); }, window.__storyFast ? 0 : 2600);
  },
  scnHourIn(a, b) { const h = this.hour; return a <= b ? h >= a && h < b : h >= a || h < b; },
  scnStartTick() {
    const S = this.story;
    if (!S || S.await === undefined || this.cine || UI.isModal()) return;
    const A = this.scnStart(), P = this.player;
    if (!A) { const i = S.await; delete S.await; this.qChapter(i, true); return; }
    if (dist(P.x, P.y, A.x, A.y) > (A.r || 90)) { this._scnHourSaid = false; this._scnOkSaid = false; return; }
    if (A.ok && !A.ok.call(this, S)) {
      if (!this._scnOkSaid) { this._scnOkSaid = true; UI.help(A.wait ? A.wait.call(this) : Tr('Henüz erken.'), 7); }
      return;
    }
    if (A.from !== undefined && !this.scnHourIn(A.from, A.to)) {
      if (!this._scnHourSaid) { this._scnHourSaid = true; UI.help(Tr`Bu görev <b>${String(A.from).padStart(2, '0')}:00–${String(A.to).padStart(2, '0')}:00</b> arasında başlar. Beklemek için kamp kurup uyuyabilir ya da otelde dinlenebilirsin.`, 8); }
      return;
    }
    const i = S.await; delete S.await;
    this.qChapter(i, true);
  },
  /* HUD: sıradaki görevin yeri */
  scnAwaitHud(el, S) {
    const c = this.storyDef().chapters[S.await], A = this.scnStart();
    if (!c || !A) return false;
    const n = A.n ? A.n.call(this, S) : '';
    const sub = [];
    if (A.from !== undefined) sub.push(`${String(A.from).padStart(2, '0')}:00–${String(A.to).padStart(2, '0')}:00`);
    if (A.ok && !A.ok.call(this, S) && A.wait) sub.push(A.wait.call(this));
    const key = 'await|' + S.await + '|' + n + sub.join('|');
    if (el._k === key) return true;
    el._k = key;
    el.innerHTML = `<div class="hq-t"><span class="hq-new">${Tr`Sıradaki Görev`}</span>${Tr`Bölüm ${S.await + 1}`} · ${c.t()}</div><div class="hq-o"><i></i>${n}</div>${sub.length ? `<div class="hq-h">${sub.map(s => `<span class="hq-hs">${s}</span>`).join(' · ')}</div>` : ''}`;
    return true;
  },

  /* ---------------- ilerleme: oyunun tamamlanma yüzdesi ----------------
     Hikâye bölümleri (45), ek hedefler (10), başarımlar (20), keşfedilen yerler (25) ve Ashcombe yadigârları (5). Hikâyesiz hayatta ağırlıklar
     kalan kalemlere dağılır. Günlük → Rehber (İlerleme ve Geçmiş Görevler) ve Görevler sekmesinde gösterilir */
  scnProgress() {
    const S = this.story, parts = [];
    const add = (k, n, have, total, w) => { if (total > 0) parts.push({ k, n, have: Math.max(0, Math.min(have, total)), total, w }); };
    if (S) {
      const C = this.storyDef().chapters;
      add('story', Tr('Hikâye'), S.done ? C.length : Math.min(Math.max(0, S.ch), C.length), C.length, 45);
      const gi = C.map((c, i) => c.goals ? i : -1).filter(i => i >= 0);
      add('gold', Tr('Ek hedefler'), gi.filter(i => S.gold && S.gold[i]).length, gi.length, 10);
    }
    const A = this.achieved || {};
    add('ach', Tr('Başarımlar'), ACHIEVEMENTS.filter(a => A[a.id]).length, ACHIEVEMENTS.length, 20);
    const P = this.world ? this.world.pois.filter(p => !p.dyn) : [];
    add('map', Tr('Keşif'), P.filter(p => this.discovered.has(p.id)).length, P.length, 25);
    if (typeof HEIRLOOMS !== 'undefined' && this.heirN) add('heir', Tr('Ashcombe yadigârları'), this.heirN('given'), HEIRLOOMS.length, 5);   // js/heirlooms.js
    const W = parts.reduce((a, p) => a + p.w, 0);
    return { pct: W ? parts.reduce((a, p) => a + p.w * p.have / p.total, 0) / W * 100 : 0, parts };
  },
  /* full: geçmiş görevlerin özetleriyle (Rehber) */
  scnProgressHtml(full) {
    const R = this.scnProgress(), S = this.story;
    const num = (v) => { const s = (Math.floor(v * 10) / 10).toFixed(1); return I18N.lang === 'tr' ? s.replace('.', ',') : s; };
    const bar = (f) => `<div class="pg-bar"><i style="width:${Math.max(0, Math.min(100, f * 100)).toFixed(1)}%"></i></div>`;
    let h = `<div class="pg"><div class="pg-h">${Tr`Tamamlanma: %${num(R.pct)}`}</div>${bar(R.pct / 100)}<div class="pg-parts">`
      + R.parts.map(p => `<div class="pg-r"><span>${p.n}</span><em>${p.have}/${p.total}</em>${bar(p.have / p.total)}</div>`).join('') + '</div>';
    if (full) {
      const C = S ? this.storyDef().chapters : [], n = S ? (S.done ? C.length : Math.min(Math.max(0, S.ch), C.length)) : 0;
      h += `<div class="pg-ml"><h4>${Tr('Geçmiş Görevler')}</h4>`;
      if (!n) h += `<p class="dim">${Tr('Henüz tamamlanmış görev yok.')}</p>`;
      for (let i = 0; i < n; i++) {
        const c = C[i], L = S.log && S.log[i], st = [];
        if (L) {
          st.push(`${Math.floor(L.t / 60)}:${String(L.t % 60).padStart(2, '0')}`);
          if (L.shots) st.push(Tr`%${Math.round(100 * L.hits / L.shots)} isabet`);
          if (L.earn > 0.004) st.push(fmtMoney(L.earn));
        }
        const gl = (c.goals || []).map((g, k) => { const ok = L && L.g ? !!L.g[k] : !!(S.gold && S.gold[i]); let t = ''; try { t = g.t.call(this, S); } catch (e) {} return `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${t}</span>`; });
        h += `<div class="pg-m"><div class="pg-mt"><b>${Tr`Bölüm ${i + 1}`}</b> · ${c.t()}</div>${c.sum ? `<p>${c.sum()}</p>` : ''}${st.length || gl.length ? `<div class="pg-ms">${st.join(' · ')}${gl.length ? ` <span class="pg-g">${gl.join(' ')}</span>` : ''}</div>` : ''}</div>`;
      }
      h += '</div>';
    }
    return h + '</div>';
  },

  /* ---------------- her kare (storyTick'ten) ---------------- */
  scnTick(dt) {
    const S = this.story;
    if (!S || !S.on) return;
    if (S.m && !S.done && S.await === undefined && this.state === 'play' && !UI.isModal() && !this.cine) S.m.t = (S.m.t || 0) + dt;
    this.scnStartTick();
    this.scnFollowTick(dt);
    this.scnBeatTick(dt);
  },
};
