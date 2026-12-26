'use strict';

// Her mezarlıkta iki yanda beşer sütun, sekiz sıra. Sıralar arasındaki geçitler açık kalır.
const MemorialSystems = {
  restoreMemorials(records) {
    this.memorials = records;
    const W = this.world;
    W.memorialPlots = new Map();
    this.cemeteries = W.pois.filter(p => p.kind === 'cemetery');
    for (const site of this.cemeteries) {
      W.memorialPlots.set((site.ty+9)*WW+site.tx-2, { site, register:true, records:[] });
    }
    for (const r of records) this.indexMemorial(r);
    this.memorialDay(this.day,true);
  },
  indexMemorial(r) {
    const site = this.cemeteries.find(p => p.id === r.site);
    if (!site) return;
    const plots = this.world.memorialPlots;
    const book = (site.ty+9)*WW+site.tx-2;
    plots.get(book).records.push(r);
    const col = r.slot%10, row = Math.floor(r.slot/10);
    r.tile = (site.ty-8+row*2)*WW + site.tx + (col<5 ? col-5 : col-4)*2;
    // Tüm bölgeler dolduğunda yeni adlar ortak anıtın kütüğünde korunur.
    if (r.slot >= 80) r.tile = book;
    else plots.set(r.tile,{ site, records:[r] });
  },
  syncStone(r) {
    if (r.slot >= 80 || this.day <= r.day) return;
    const W = this.world, i = r.tile, plot = W.memorialPlots.get(i);
    if (!plot) return;
    const flowers = !!(r.flowerDay != null && this.day-r.flowerDay < 2);
    if (W.obj[i] === O.HEADSTONE && plot.flowers === flowers) return;
    W.obj[i] = O.HEADSTONE;
    plot.flowers = flowers;
    const x = i%WW, y = Math.floor(i/WW);
    W.refreshArea(x,y,x,y);
  },
  nextVisit(r,day) {
    return day + this.dpy * (hash2(day,11,this.personalSeed(r.id)) < .5 ? 1 : 2);
  },
  chooseKin(r,res) {
    const family = r.name.split(' ').pop();
    const near = this.kinOf(res).find(q => !OCCS[q.r.occ].kid && q.r.occ !== 'keeper' && !q.r.work)?.r;   // gerçek akrabası varsa mezarına o gider
    if (near) return { id:near.id, name:near.name, look:near.look, local:true };
    // Önce aynı evden veya aynı soyadından bir yetişkin. Esnafın tezgâhı boş kalmasın.
    const kin = res?.t && this.residents(res.t).find(a => a.id !== res.id && !a.dead &&
      !OCCS[a.occ]?.kid && a.occ !== 'keeper' && !a.work &&
      (a.home && a.home === res.home && a.home.type === 'house' || a.name.endsWith(' '+family)) &&
      this.resMem[a.id]?.dead === undefined);
    if (kin) return { id:kin.id, name:kin.name, look:kin.look, local:true };
    const id = 'kin:' + r.id + ':' + this.memorials.length;
    const k = this.identity(id);
    const first = k.name.split(' ')[0];
    return { id, name:(first === r.name.split(' ')[0] ? (k.sex === 'f' ? 'Mae' : 'Eli') : first)+' '+family, look:k.look };
  },
  recordDeath(n,byPlayer) {
    if (n.tale && n.dead) this.taleDeath(n, byPlayer);   // hikâyenin insanı (js/tale.js)
    if (n.dead && n.res && !n.natural) this.kinSlain(n.res, byPlayer);   // ailesi (js/families.js)
    if (!n.dead || n.memorialId || !this.cemeteries?.length) return;
    const id = n.res?.id || n.mourning?.kinId || 'traveler:' + this.memorials.length;
    if (this.memorials.some(r => r.id === id)) return;
    const town = n.res?.t || this.world.towns.find(t => t.id === n.town) || this.nearestTown(n.x,n.y);
    const origin = n.res?.t ? { x:town.cx,y:town.cy } : n;
    const distance = p => dist2(p.x,p.y,origin.x,origin.y);
    const count = p => this.world.memorialPlots.get((p.ty+9)*WW+p.tx-2).records.length;
    const sites = [...this.cemeteries].sort((a,b) => distance(a)-distance(b));
    const site = sites.find(p => count(p)<80) || sites[0];
    const r = { id, name:n.name, day:this.day, year:this.year, town:town?.n || '', byPlayer, site:site.id, slot:count(site) };
    n.memorialId = id;
    if (n.res || n.mourning?.local) this.mem({id}).dead = this.day;
    if (n.mourning?.local) for (const t of this.world.towns) {
      const resident = t._res?.find(a => a.id === id);
      if (resident) resident.dead = true;
    }
    for (const old of this.memorials) if (old.kin.id === id) {
      old.kin = this.chooseKin(old);
      if (old.next <= this.day) old.next = this.nextVisit(old,this.day);
    }
    r.kin = this.chooseKin(r,n.res);
    r.next = this.nextVisit(r,this.day);
    this.memorials.push(r);
    this.indexMemorial(r);
    if (!n.natural) this.discovered.add(site.id);
    this.funPlan(r, n.res);
  },
  finishVisit(r,d) {
    r.last = r.flowerDay = d;
    r.next = this.nextVisit(r,d);
    this.syncStone(r);
  },
  memorialDay(d,loading=false) {
    this.visitDue.clear();
    this.dueRecords = [];
    for (const r of this.memorials) {
      // Uzakta geçen günler ve uzun yolculuklar için aynı takvimi işlet.
      while (r.next < d) this.finishVisit(r,r.next);
      if (loading || r.day+1 === d || r.flowerDay+2 === d) this.syncStone(r);
      if (r.next === d || r.last === d) {
        if (r.kin.local) this.visitDue.add(r.kin.id);
        if (r.next === d) this.dueRecords.push(r);
      }
    }
  },
  memorialTick() {
    if (!this.dueRecords.length || this.hour < 9) return;
    const present = new Set(), visiting = new Set(), visitors = [];
    for (const e of this.ents) {
      if (e.remove || e.dead) continue;
      if (e.res) present.add(e.res.id);
      if (e.mourning) {
        present.add(e.mourning.kinId);
        visiting.add(e.mourning.id);
        visitors.push(e);
      }
    }
    for (const r of this.dueRecords) {
      if (r.next !== this.day || visiting.has(r.id)) continue;
      const site = this.world.memorialPlots.get(r.tile)?.site;
      if (!site) continue;
      if (this.hour >= 17) { this.finishVisit(r,this.day); continue; }
      if (dist2(this.player.x,this.player.y,site.x,site.y) > 620**2 || present.has(r.kin.id)) continue;
      // Ziyaretleri güne yay. Kapı önünde veya aynı mezarda üst üste belirme.
      if (this.hour < 9+(r.slot%12)*.5 || visitors.some(e => dist2(e.x,e.y,site.x,site.y+13*TS)<55**2)) continue;
      const e = new NPC(site.x,site.y+13*TS,'town',{ name:r.kin.name, look:{...r.kin.look} });
      e.mourning = { id:r.id, kinId:r.kin.id, local:r.kin.local, day:this.day, phase:'in', time:0 };
      this.addEnt(e);
      break;
    }
    this.dueRecords = this.dueRecords.filter(r => r.next === this.day);
  },
  mourningStep(e,dt) {
    const v = e.mourning, r = this.memorials.find(a => a.id === v.id);
    const site = r && this.world.memorialPlots.get(r.tile)?.site;
    if (!site || v.day !== this.day) { e.remove = true; return; }
    const x = r.tile%WW*TS+8, y = (Math.floor(r.tile/WW)+1)*TS+8;
    if (v.phase === 'pray') {
      e.mv = 0; if (v.time < 10.4) LowPose.hold(e,LowPose.grief(e));
      e.ang = turnTo(e.ang,Math.atan2(y-TS-e.y,x-e.x),dt*3);
      v.time += dt;
      if (v.time >= 2 && r.last !== this.day) this.finishVisit(r,this.day);
      if (v.time >= 11) v.phase = 'back';
      return;
    }
    // Oyuncu mezarın önünde bekliyorsa aynı noktaya girmeye çalışmadan yanında dur.
    const occupied = v.phase === 'across' && dist2(this.player.x,this.player.y,x,y) < 10**2;
    const status = this.navStep(e,v.phase === 'across' ? x : site.x,v.phase === 'out' ? site.y+13*TS : y,dt,27,{near:occupied ? 14 : 3});
    if (status === 'fail') { e.remove = true; return; }
    if (status !== 'arrived') return;
    if (v.phase === 'out') { e.remove = true; return; }
    v.phase = { in:'across', across:'pray', back:'out' }[v.phase];
    if (v.phase === 'pray') e.state = 'idle';
  },
  memorialList(records) {
    return '<ul class="jr-news">' + [...records].reverse().map(r => {
      const site = this.world.memorialPlots.get(r.tile)?.site;
      const date = this.yearAt(r.next) + ' · ' + Tr('Gün') + ' ' + (this.yearDay(r.next)+1);
      return '<li><b>'+r.year+'</b><div>'+escapeHtml(r.name)+' · '+escapeHtml(r.town)+'<br>'+
        escapeHtml(site?.n || '')+(r.day === this.day ? ' · '+Tr('Yarın defnedilecek') : '')+
        (r.byPlayer ? ' · '+Tr('Ölümüne sen sebep oldun.') : '')+(this.remLost(r.id) ? ' · '+Tr('Cesedi bulunamadı.') : '')+
        '<br>'+escapeHtml(r.kin.name)+' · '+Tr('Sonraki ziyaret')+' '+date+' · '+
        pad2(9+Math.floor((r.slot%12)/2))+(r.slot%2 ? '.30' : '.00')+'–17.00'+
        (r.last != null ? '<br>'+Tr('Son ziyaret')+' '+this.yearAt(r.last) : '')+'</div></li>';
    }).join('')+'</ul>';
  },
  memorialActions(plot,i) {
    const list = [{ n:plot.register ? Tr('Defin Defterini Oku') : Tr('Mezar Taşını Oku'),
      fn:() => UI.info(plot.site.n,plot.records.length ? this.memorialList(plot.records) : Tr('Henüz kayıt yok.')) }];
    if (!plot.register && !this.graves[i]) list.push({ n:Tr('Çiçek Bırak'), hold:1.4, kneel:'place', fn:() => {
      const r = plot.records[0];
      this.graves[i] = 1;
      r.flowerDay = this.day;
      this.syncStone(r);
      UI.feed(Tr('Mezarın başına kır çiçekleri bıraktın.'));
    } });
    return list;
  },
};
