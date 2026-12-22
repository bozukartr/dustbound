'use strict';
// Yaş ve boy tohumu sahnedeki ağaçla aynı. Kayıtta yalnız değişen karolar tutulur.
const Woodcutting = {
  species: new Set([O.OAK, O.PINE, O.SNOWPINE, O.BIRCH, O.DEAD, O.CYPRESS]),
  period: .68,
  price: .16,
  cuttable(W, i) {
    return W.solid[i] === 5 && !(W.flags[i] & 15) && this.species.has(W.obj[i]);
  },
  handsFree(P) {
    return !P.riding && !P.passenger && !P.carry && !P.rope && !P.mountAnim && !P.sitAt &&
      !P.dead && P.hp > 0 && !P.rise && !P.act && !P.lift && !P.lower && !P.yank && !P.bash &&
      !P.aiming && !P.deadeye && !(P.reloadT > 0 || P.swing > 0) && !G.skiff?.aboard && !G.fishing &&
      G.world.waterDepth(P.x,P.y) <= 10;
  },
  amount(W, i, o) {
    if (o === O.DEAD) return 2;
    const seed = o === O.OAK || o === O.BIRCH ? 82 : 83;
    const age = hash2(i % WW, Math.floor(i / WW), W.seed ^ seed);
    return 3 + (age > .55 ? 1 : 0) + (o === O.OAK ? 1 : 0);
  },
  action(i, x, y) {
    const P = G.player, W = G.world, o = W.obj[i], n = this.amount(W, i, o);
    const chop = { x, y, n, hits: 0 };
    const check = () => G.world === W && G.player === P && W.obj[i] === o && this.cuttable(W,i) &&
      this.handsFree(P) && P.has('axe') && P.sta >= n * 4 && dist2(P.x,P.y,x,y) <= 22*22 &&
      (!chop.start || dist2(P.x,P.y,chop.start.x,chop.start.y) < 3*3);
    return {
      n: Tr('Ağacı Kes'), hintId: 'wood.cut', toolId: 'axe', hold: n * this.period, live: true, nofade: true, chop, check,
      fail() { if (P.sta < n * 4) UI.feed(Tr('Biraz soluklanıp tekrar dene.'), 'warn'); },
      fn: () => {
        if (!check()) return false;
        if (chop.hits < n) { UI.feed(Tr('Kesmek için {0} tuşunu basılı tut.', Input.glyph('work'))); return false; }
        P.sta -= n * 4;
        const fall = { i, x, y, o, angle: Math.atan2(y-P.y,x-P.x), start: G.t, duration: .92 };
        if (typeof D3 !== 'undefined' && D3.on3D?.()) D3.fellTree(fall);
        G.treeFall = fall;
        this.setTree(W, i, 0);
        G.woodlots.set(i, { o, logs: n, day: G.day });
        G.skillXp('strength', 1);
        return true;
      },
    };
  },
  stroke(c, t) {
    const P = G.player;
    P.ang = Math.atan2(c.y - P.y,c.x - P.x);
    // Darbe ve kıymıklar, savuruşun hedefe değdiği karede bir kez çıkar.
    const hits = Math.min(c.n, Math.floor(t / this.period + .24));
    if (hits <= c.hits) return;
    c.hits = hits;
    Audio_.thud(.52, c.x, c.y);
    // Kısa tahta tınısı, son vuruşta gövdenin çatırdaması.
    Audio_.tone(335 + (hits % 3) * 18, .077, 'triangle', .12, null, 0, 135);
    if (hits === c.n) {
      Audio_.thud(.3, c.x, c.y);
      Audio_.tone(175, .36, 'sawtooth', .07, null, .16, 59);
    }
    if (Phys.on) Phys.chips(c.x, c.y, P.ang, hits === c.n ? 16 : 10);   // 3B: yontulan kıymıklar savurandan yana saçılır
    else G.parts.burst('debris', c.x, c.y - 4, 5, 28, .38, 1.2, '#cf9456');
  },
  swing() {
    const c = UI.workTarget && UI.wActs(UI.workTarget)[0]?.chop;
    if (!c || !c.start) return null;
    const phase = (UI.workT / this.period) % 1;
    const up = phase < .46 ? phase / .46 : 1 - clamp((phase - .46) / .3, 0, 1);
    return { up: up * up * (3 - 2 * up), reach: clamp(dist(G.player.x,G.player.y,c.x,c.y)-6, 5, 12) };
  },
  update() {
    const f = G.treeFall;
    if (!f || G.t - f.start < f.duration) return;
    G.treeFall = null;
    Audio_.thud(.95, f.x, f.y);
    if (Phys.on) Phys.timberHit(f);   // 3B: taç yere vurunca toz ve yaprak kalkar
    else G.parts.burst('debris', f.x, f.y, 9, 35, .5, 1.5, '#97683d');
    UI.curInteract = null; UI._scanT = 0;
  },
  pickup(i, x, y) {
    const s = G.woodlots.get(i), P = G.player;
    const check = () => s?.logs > 0 && G.woodlots.get(i) === s && this.clear(G.world,i) && G.treeFall?.i !== i &&
      P === G.player && this.handsFree(P) && dist2(P.x,P.y,x,y) <= 24*24;
    if (!s?.logs || !this.clear(G.world,i) || G.treeFall?.i === i || !this.handsFree(P)) return null;
    return { n: Tr('Odun Topla') + ' ×' + s.logs, hintId: 'wood.pick', hold: .5, e: 1, kneel: 'pick', check,
      fn: () => {
        if (!check()) return false;
        const taken = P.addItem('firewood', s.logs);
        s.logs -= taken;
        return taken > 0;
      } };
  },
  setTree(W, i, o) {
    W.obj[i] = o;
    W.solid[i] = W.baseSolid(i);
    W.pathVer++;
    const x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8;
    W.invalidateRect(x - 35, y - 62, x + 35, y + 20);
  },
  restore(entries) {
    const W = G.world;
    for (const [i, s] of entries || []) {
      if (!Number.isInteger(i) || !s || W.obj[i] !== s.o || !this.cuttable(W,i)) continue;
      this.setTree(W, i, 0);
      G.woodlots.set(i, { o: s.o, logs: clamp(s.logs|0, 0, this.amount(W,i,s.o)), day: s.day|0 });
    }
  },
  // Oyuncunun yeni arazisinde, yolda veya genişleyen kasabada kütük kalmasın.
  clear(W, i) { return !W.obj[i] && !(W.flags[i] & 15); },
  regrow(day) {
    const W = G.world, P = G.player;
    for (const [i, s] of G.woodlots) {
      if (!this.clear(W,i)) { G.woodlots.delete(i); continue; }
      if (day - s.day < 20 || (W.solid[i] && W.solid[i] !== 4)) continue;
      const x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8;
      if (dist2(P.x,P.y,x,y) < 700*700 || G.ents.some(e => !e.remove && dist2(e.x,e.y,x,y) < 32*32)) continue;
      this.setTree(W, i, s.o);
      G.woodlots.delete(i);
    }
  },
  stoke() {
    if (!G.camp || G.camp.stokedUntil > G.clock || !G.player.removeItem('firewood')) return false;
    G.camp.stokedUntil = G.clock + 180;
    UI.feed(Tr('Ateş üç saat boyunca daha geniş bir alanı aydınlatacak.'));
    return true;
  },
  sell() {
    const n = G.player.removeItem('firewood', G.player.count('firewood'));
    if (n) G.earn(n * this.price, Tr('Odun satışı'));
  },
  draw(ctx, x0, y0, x1, y1) {
    for (const [i, s] of G.woodlots) {
      const x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8;
      if (x < x0-20 || x > x1+20 || y < y0-20 || y > y1+20 || !this.clear(G.world,i)) continue;
      ctx.fillStyle = '#58351f'; ctx.fillRect(x-3, y-2, 7, 5);
      ctx.fillStyle = '#e0b47a'; ctx.fillRect(x-3, y-3, 7, 2);
      const f = G.treeFall;
      if (f?.i === i) {
        const q = clamp((G.t-f.start)/f.duration,0,1);
        ctx.save(); ctx.translate(x,y); ctx.rotate((Math.cos(f.angle)<0?-1:1)*1.55*q*q);
        ctx.translate(-x,-y);
        Spr.object(ctx,ctx,s.o,x,y,hash2(i%WW,Math.floor(i/WW),77),G.world);
        ctx.restore();
        continue;
      }
      for (let k=0; k<Math.min(3,s.logs); k++) {
        const u=x-3+(k%2)*3, v=y+3-k*2;
        ctx.fillStyle='#6a3f24'; ctx.fillRect(u,v,10,3);
        ctx.fillStyle='#dba669'; ctx.fillRect(u+8,v,2,3);
      }
      if (s.logs) Spr.sparkle(ctx,x+5,y-1,G.t);
    }
  },
  drawAxe(ctx, P) {
    const s = this.swing();
    if (!s) return;
    ctx.save();
    ctx.translate(P.x, P.y-8); ctx.rotate(P.ang);
    ctx.translate(5, 1); ctx.rotate(-1.65*s.up);
    ctx.fillStyle = '#935830'; ctx.fillRect(-1,-1,s.reach+1,2);
    ctx.fillStyle = '#a4b3b8'; ctx.fillRect(s.reach-2,-2,3,5);
    ctx.fillStyle = '#ebded1'; ctx.fillRect(s.reach-2,3,4,1);
    ctx.restore();
  },
};
