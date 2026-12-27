'use strict';
/* ==========================================================
   FRONTIER'S END — şirket (G nesnesine eklenir)
   G.firm bütün işletmelerin üstündeki şirkettir: adı ve rengi, basamağı (FIRM_LV), vergisi, kredisi, toptan mal
   piyasası (mk: çarpanlar, news: haberler), sözleşmeleri (con) ve panayır.
   - Çalışanlar: kasabadaki iş arayanlardan tutulur; becerisi günle artar, morali ücrete, çalışma saatine ve dükkâna bağlıdır;
     morali düşen gider, ustalaşan zam ister, bazen hastalanır.
   - Olaylar (BIZ_EVENTS): dükkâna düşer, İşletme Defteri'nde ve HUD'da görünür; süresinde karar verilmezse yönetici halleder.
   - Sözleşmeler (FIRM_ORDERS): kurumlar toptan mal ister; malı kapısına götürürsün ya da nakliyecine verirsin.
   - Soygun: oyuncu yakındaysa haydutlar gerçekten kapıya gelir; değilse kasanın bir kısmı gider (sigorta karşılar).
   ========================================================== */
const FirmSystems = {
  firmInit() { return { n: '', col: 0, xp: 0, tax: 0, due: 0, dueT: 0, loan: null, mk: {}, mt: {}, news: [], con: [], conD: -1, fair: null, hist: [], seq: 0, told: {} }; },
  firmName() { const F = this.firm; return (F && F.n) || (this.player ? Tr`${this.player.name.split(' ').slice(-1)[0]} Ticaret` : ''); },
  firmLv() { const x = this.firm ? this.firm.xp : 0; let l = 0; FIRM_LV.forEach((L, i) => { if (x >= L.need) l = i; }); return l; },
  firmXp(v) {
    if (!this.firm || !(v > 0)) return;
    const a = this.firmLv(); this.firm.xp += v; const b = this.firmLv();
    if (b > a) { const L = FIRM_LV[b]; UI.toast(Tr`Şirketin Büyüdü: ${L.n}`, Tr`Her işletmeye ${L.slots} ek çalışan, ${HAUL_MAX + L.haul} nakliyeci, aynı anda ${L.con} sözleşme, toptan malda %${Math.round(L.disc * 100)} indirim.`, 'ok'); this.townNoteAll && this.townNoteAll('rich'); }
  },
  firmValue() { let v = 0; for (const z of this.biz) v += z.fin ? BIZ.bank.p + Math.max(0, z.fin.e) : this.bizValue(z); return v; },
  haulMax() { return HAUL_MAX + FIRM_LV[this.firmLv()].haul; },
  bizSlots(z) { return BIZ_SLOTS[BIZ[z.type].tier] + FIRM_LV[this.firmLv()].slots; },

  /* ---------------- çalışanlar ---------------- */
  roleName(z, r) { return r === 'maker' && BIZ_T[z.type] ? BIZ_T[z.type].maker : BIZ_ROLES[r].n; },
  /* tier: küçük dükkânda ücret düşük, büyük işletmede yüksektir */
  fairWage(role, sk, tr, tier = 2) { const R = BIZ_ROLES[role]; return bizR2((R.w + R.wk * (sk - 1)) * [0, 0.7, 1, 1.25][tier] * (tr === 'lazy' ? 0.7 : tr === 'master' || tr === 'charm' ? 1.12 : 1)); },
  /* Kasabada bugün iş arayanlar: her gün değişir, aynı günde aynıdır */
  staffPool(z) {
    const t = this.bizTown(z.town);
    if (!t) return [];
    const R = new RNG((this.seed ^ (hash2(t.cx | 0, t.cy | 0, 73) * 1e9) ^ (this.bday * 6151) ^ (z.type.length * 97)) >>> 0), out = [], tr = Object.keys(STAFF_TRAITS), roles = ['clerk', 'maker', 'maker', 'porter', 'guard', 'clerk'];
    for (let k = 0; k < 6; k++) {
      const role = roles[k], sex = R.chance(role === 'guard' ? 0.95 : 0.6) ? 'm' : 'f', sk = clamp(1 + Math.floor(R.next() * R.next() * 4.6), 1, 4), t0 = R.chance(0.72) ? R.pick(tr) : '';
      const name = R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last), c = { id: 'c' + this.bday + '_' + k, role, sex, sk, tr: t0, name, seed: R.int(1, 1e9), w: this.fairWage(role, sk, t0, BIZ[z.type].tier) };
      if (!z.staff.some(s => s.name === name)) out.push(c);
    }
    return out;
  },
  staffHire(z, c) {
    if (z.staff.length >= this.bizSlots(z)) { UI.feed(Tr('Bu işletmede başka çalışana yer yok.'), 'warn'); return false; }
    const s = { id: 's' + (++this.firm.seq), role: c.role, name: c.name, sex: c.sex, look: randomLook(c.sex, new RNG(c.seed)), sk: c.sk, tr: c.tr, w: c.w, mood: 72, xp: 0, sick: 0, since: this.bday };
    z.staff.push(s); this.bizTouch(z); this.stat('hired', 1);
    UI.feed(Tr`👤 ${s.name} işe başladı: ${this.roleName(z, s.role)}.`);
    Audio_.ui('ok');
    return s;
  },
  staffFire(z, s, why) {
    const k = z.staff.indexOf(s);
    if (k < 0) return;
    z.staff.splice(k, 1); this.bizTouch(z);
    for (const o of z.staff) o.mood = Math.max(0, o.mood - 4);
    if (s.ent && !s.ent.remove) s.ent.remove = true;
    s.ent = null;
    if (!why) UI.feed(Tr`${s.name} ile yollarını ayırdın.`);
  },
  staffWage(z, s, w) { const f = this.fairWage(s.role, s.sk, s.tr, BIZ[z.type].tier); s.w = clamp(Math.round(w * 20) / 20, 0.1, f * 2.5); },
  staffBonus(z, s) { const v = bizR2(s.w * 2); if (!this.spend(v)) return false; s.mood = Math.min(100, s.mood + 22); z.cur.oth += v; UI.feed(Tr`${s.name} ikramiyeyi görünce yüzü güldü.`); return true; },
  staffDaily(z) {
    const len = (h) => h[1] > h[0] ? h[1] - h[0] : 24 - h[0] + h[1], over = Math.max(0, len(z.hrs) - Math.max(12, len(BIZ_T[z.type].hrs))), F = this.bizFx(z);   // alışılmış saatin üstü yorar
    // yöneticinin morali de aynı havadan etkilenir
    for (const s of z.staff.slice()) {
      const fair = this.fairWage(s.role, s.sk, s.tr, BIZ[z.type].tier), t = clamp(54 + (s.w / fair - 1) * 90 + (z.cln - 60) * 0.12 + F.joy * 2.2 - over * 2.6 + (z.broke ? -30 : 0) + (s.tr === 'loyal' ? 14 : 0) + (this.hasPerk('patron') ? 8 : 0), 0, 100);
      s.mood = clamp(s.mood + (t - s.mood) * 0.16, 0, 100);
      if (s.sick > this.bday) continue;
      s.xp += 1 + (z.cur.n > 15 ? 0.5 : 0);
      if (s.sk < 5 && s.xp >= 9 * s.sk) { s.xp = 0; s.sk++; UI.feed(Tr`⭐ ${s.name} (${this.bizName(z)}) işinde ustalaştı: ${s.sk} yıldız.`); }
      if (chance(0.012)) { s.sick = this.bday + rndi(2, 3); UI.feed(Tr`🤒 ${s.name} hastalandı; ${this.bizName(z)} birkaç gün eksik çalışacak.`, 'warn'); }
      if (s.mood < 22 && s.tr !== 'loyal' && chance(0.35)) { this.staffFire(z, s, 'quit'); UI.feed(Tr`🚪 ${s.name} mutsuzdu; ${this.bizName(z)} işinden ayrıldı.`, 'warn'); }
    }
  },

  /* ---------------- tanıtım ---------------- */
  adStart(z, k) {
    const A = BIZ_ADS[k], cost = this.adCost(z, k);
    if (z.ads.some(a => a.k === k)) { UI.feed(Tr('Bu tanıtım zaten sürüyor.'), 'warn'); return false; }
    if (cost && !this.spend(cost)) return false;
    z.ads.push({ k, until: this.bday + A.days }); z.aw = Math.min(1, z.aw + A.aw); z.cur.ad += cost; z._pk = 0;
    this.stat('ads', 1);
    if (k === 'paper') this.ecoLog('ilan', this.bizTown(z.town), { q: this.bizName(z), b: z.type });
    if (k === 'band' && this.townNote) { const b = this.bizBuilding(z); if (b) this.townNote(b.door.x, b.door.y, 'rich'); }
    UI.feed(Tr`📣 ${this.bizName(z)}: ${A.n} başladı.`); Audio_.ui('ok');
    return true;
  },
  /* Bandolu tanıtım: oyuncu yakındayken üç çalgıcı kapının önünde gerçekten çalar */
  bandTick(dt) {
    this._bandT = (this._bandT || 0) - dt;
    if (this._bandT > 0) return;
    this._bandT = 1;
    const P = this.player;
    let near = null;
    for (const z of this.biz) {
      if (!z.ads || !z.ads.some(a => a.k === 'band')) continue;
      const b = this.bizBuilding(z);
      if (b && this.hour >= 9 && this.hour < 20 && dist2(b.door.x, b.door.y, P.x, P.y) < 420 * 420) { near = z; break; }
    }
    const party = this.partyBand(); if (party) near = this._band && this._band.z && this._band.z.id === party.id ? this._band.z : party;   // düğün ve panayır (js/ceremony.js)
    const B = this._band || (this._band = { z: null, L: [], next: 0 });
    if (B.z !== near) { for (const e of B.L) if (!e.dead && !e.remove) { if (this.onScreen(e.x, e.y, 20)) { e.state = 'idle'; e.home = { x: e.x, y: e.y, r: 200 }; e.keepTown = false; e.band = undefined; } else e.remove = true; } B.L = []; B.z = near; if (near) this.bandCome(near, B); }
    if (!near) return;
    const L = B.L.filter(e => !e.dead && !e.remove && e.state === 'static' && !e.hostile);
    for (const e of L) if (!e.anim) this.setAnim(e, e.band);
    if (!L.length || this.t < B.next) return;
    // marş: oyuncuya uzaklığa göre kısık, içerideyken boğuk
    const d = dist(L[0].x, L[0].y, P.x, P.y), v = clamp(1 - d / 420, 0, 1) * (this.insideB ? 0.45 : 1);
    B.next = this.t + 8.1;
    if (v < 0.04) return;
    const sc = [262, 294, 330, 349, 392, 440, 494, 523], M = pick([[4, 4, 5, 4, 7, 6, 4, 4, 5, 4, 3, 2], [0, 2, 4, 7, 4, 7, 5, 3, 1, 4, 2, 0], [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2]]);
    const has = (k) => L.some(e => e.band === k);
    M.forEach((n, i) => {
      const w = i * 0.62;
      if (has('horn')) Audio_.tone(sc[n], 0.42, 'square', 0.05 * v, null, w);
      if (has('fiddle')) Audio_.tone(sc[n] * 2, 0.5, 'triangle', 0.022 * v, null, w + 0.02);
      if (has('drum')) { Audio_.tone(98, 0.09, 'sine', 0.16 * v, null, w, 52); if (i % 2) Audio_.tone(196, 0.05, 'triangle', 0.05 * v, null, w + 0.31, 140); }
    });
  },
  bandCome(z, B) {
    const b = z.party ? z.b : this.bizBuilding(z), W = this.world, D = b.door;
    for (const [k, dx, dy] of [['horn', -34, 16], ['drum', -52, 20], ['fiddle', 36, 16]]) {
      const q = z.at ? [z.at[0] + dx * 0.6, z.at[1]] : z.party ? this.frontAt(b, dx < 0 ? dx - 12 : dx + 14, (z.z || 40) - 18) : [D.x + dx, D.y + dy]; let x = q[0], y = q[1], ok = false;
      for (let i = 0; i < 6 && !ok; i++) { ok = !W.blocked(x, y, 5) && !W.buildingAtPx(x, y); if (!ok) { y += 5; } }
      if (!ok) continue;
      const n = new NPC(x, y, 'town', { look: wearSet(randomLook('m'), { outfit: 'cavalry', hat: 'flat', hatCol: '#7a221c', coat: '#8a2a22', sp: 0 }), money: rnd(0.1, 0.6), state: 'static', home: { x, y, r: 4 } });
      n.ang = Math.PI / 2; n.town = z.town; n.keepTown = true; n.work = b.id; n.band = k; n.smk = false;
      this.addEnt(n); B.L.push(n); this.setAnim(n, k);
    }
  },
  /* Kendi çalışanınla konuşma: hâlini anlatır, ikramiye alır (js/systems.js npcActions) */
  crewActs(e) {
    const z = this.biz.find(q => q.bid === e.bizZ), s = z && z.staff.find(q => q.id === e.bizS), P = this.player;
    if (!s) return null;
    const face = () => { e.ang = Math.atan2(P.y - e.y, P.x - e.x); };
    return [
      { hintId: 'crew.ask', n: Tr('İşler Nasıl?'), fn: () => {
        face();
        const A = this.bizAdvice(z), mood = s.mood < 35 ? Tr('Açık konuşayım patron: bu ücrete bu iş çekilmiyor.') : s.mood > 75 ? pick([Tr('Keyfim yerinde patron, burada çalışmak güzel.'), Tr('Senin gibi patrona can kurban.')]) : pick([Tr('İdare ediyoruz patron.'), Tr('Bugün fena değil.')]);
        if (s.asked !== this.bday) { s.asked = this.bday; s.mood = Math.min(100, s.mood + 2); }
        e.say(s.mood >= 35 && A.length && chance(0.7) ? pick(A).t : mood, 4);
      } },
      { n: Tr`İkramiye Ver (${fmtMoney(bizR2(s.w * 2))})`, fn: () => { if (s.bon === this.bday) { e.say(Tr('Bugün verdin ya patron, sağ ol.'), 2.5); return false; } if (!this.staffBonus(z, s)) return false; s.bon = this.bday; face(); e.say(sayPick([Tr('Eline, kesene bereket patron!'), Tr('Bunu hiç beklemiyordum. Sağ ol!')]), 3); } },
      { n: Tr('Çalışanlar Sayfası'), fn: () => UI.openFirm(z, 3) },
    ];
  },
  adCost(z, k) { return bizR2(BIZ_ADS[k].p * this.bizTownPull(z) * (1 + 0.5 * (BIZ[z.type].tier - 1))); },
  /* Gazeteci çocuğun bağırdığı işletme ilanı (js/townlife.js) */
  adShout(t) {
    const L = this.biz.filter(z => !z.site && !z.fin && z.town === t.id && z.ads.some(a => a.k !== 'gift'));
    if (!L.length) return null;
    const z = pick(L), n = this.bizName(z);
    return z.ads.some(a => a.k === 'sale') ? Tr`${n}: iki gün boyunca büyük indirim!` : pick([Tr`${n}! Kasabanın en iyisi!`, Tr`Aradığın her şey ${n} dükkânında!`]);
  },

  /* ---------------- olaylar ---------------- */
  bizEventRoll(z) {
    // süresi dolan karar: yönetici güvenli seçeneği uygular
    for (const e of z.ev.slice()) if (e.until <= this.bday) { if (e.ask) this.bizEvent(z, e, e.k === 'press' || e.k === 'bulkbuy' || e.k === 'charity' ? 2 : 0, true); else z.ev.splice(z.ev.indexOf(e), 1); }
    if (z.ev.some(e => e.ask) || this.bday - z.since < 2 || z.site) return;
    const F = this.bizFx(z), C = this.bizEqCount(z), rv = this.bizRivals(z).filter(b => !this.bizOf(b));
    for (const k in BIZ_EVENTS) {
      let o = BIZ_EVENTS[k].odds;
      if (k === 'broken') { const W = Object.keys(z.wear).filter(q => C[q] && z.wear[q] < 45 && z.wear[q] > 0); if (!W.length) continue; if (!chance(o * 2.4)) continue; const q = pick(W); z.wear[q] = 0; this.bizTouch(z); return this.bizEventAdd(z, k, { q }, 3); }
      if (k === 'rats') o *= z.cln < 40 ? 3 : z.cln > 75 ? 0.2 : 1;
      if (k === 'raise' && !z.staff.some(s => s.sk >= 2 && this.bday - s.since > 8)) continue;
      if (k === 'rival' && (!rv.length || z.aw < 0.35 || this.dealCalm(z.type))) continue;
      if (k === 'thief') o *= (1 - F.sec) * (z.staff.some(s => s.role === 'guard') ? 0.15 : 1);
      if (k === 'press' && z.rat < 3.4) continue;
      if (k === 'recipe' && !z.staff.some(s => s.role === 'maker' && s.sk >= 2)) continue;
      if (k === 'bulkbuy' && !Object.keys(z.sh).some(q => z.sh[q] >= 8)) continue;
      if (!chance(o)) continue;
      const D = {};
      if (k === 'raise') { const s = pick(z.staff.filter(s => s.sk >= 2 && this.bday - s.since > 8)); D.s = s.id; }
      if (k === 'recipe') D.s = pick(z.staff.filter(s => s.role === 'maker' && s.sk >= 2)).id;
      if (k === 'rival') { const b = pick(rv), kr = this.keeperOf(b); D.r = kr ? kr.name : b.name; }
      if (k === 'bulkbuy') D.m = bizR2(this.shelfValue(z) * 1.15);
      return this.bizEventAdd(z, k, D, 3);
    }
    // soygun: kasadaki paraya, güvenliğe ve kasabanın huzuruna bağlı
    if (z.cash > 12 && this.bday - (z.robT || -9) > 8 && chance(0.012 * clamp(z.cash / 40, 0.5, 2.5) * (1 - F.sec) * (1 - 0.6 * Math.min(1, this.roleSum(z, 'guard'))))) this.bizRobbery(z);
  },
  shelfValue(z) { let v = 0; for (const p of this.bizProds(z)) if (p.k === 'shelf') v += Math.floor(z.sh[p.id] || 0) * this.prodBase(z, p); return v; },
  bizEventAdd(z, k, D, days) {
    const e = Object.assign({ k, ask: 1, until: this.bday + days, d: this.bday }, D);
    z.ev.push(e);
    UI.toast(`${BIZ_EVENTS[k].n} · ${this.bizName(z)}`, this.bizEventText(z, e), 'biz');
    Audio_.ui('pick');
    this.hintOnce('bizev', Tr`İşletmende karar bekleyen bir iş var (${Input.glyph('firm')}).`, 9);
    return e;
  },
  bizEventText(z, e) {
    const s = z.staff.find(q => q.id === e.s);
    return BIZ_EVENTS[e.k].d.replace('{e}', e.q && BIZ_EQ[e.q] ? BIZ_EQ[e.q].n : '').replace('{s}', s ? s.name : z.mgr.name).replace('{r}', e.r || '').replace('{m}', e.m ? fmtMoney(e.m) : '');
  },
  /* Seçeneğin bedeli (varsa) */
  bizEventCost(z, e, i) {
    const s = z.staff.find(q => q.id === e.s), P = BIZ[z.type].p;
    switch (e.k + i) {
      case 'broken0': return bizR2((BIZ_EQ[e.q] ? BIZ_EQ[e.q].p : 10) * 0.18 * (z.ins ? 1 - FIRM_FIN.insPay : 1));
      case 'rats0': return bizR2(P * 0.004);
      case 'inspect0': return bizR2(P * 0.003);
      case 'inspect1': return bizR2(P * 0.007);
      case 'raise1': return s ? bizR2(s.w * 4) : 0;
      case 'rival2': return bizR2(P * 0.02);
      case 'press1': return bizR2(P * 0.004);
      default: return 0;
    }
  },
  bizEvent(z, e, i, auto) {
    const cost = this.bizEventCost(z, e, i), s = z.staff.find(q => q.id === e.s), name = this.bizName(z);
    if (cost) { if (auto ? !this.bizPay(z, cost) : !this.spend(cost)) { if (!auto) return false; i = e.k === 'broken' ? 2 : 1; } else z.cur.oth += cost; }
    const k = z.ev.indexOf(e); if (k >= 0) z.ev.splice(k, 1);
    const say = (t, w) => UI.feed((auto ? '📒 ' : '') + t, w);
    switch (e.k + i) {
      case 'broken0': z.wear[e.q] = 100; say(Tr`${name}: ${BIZ_EQ[e.q].n} onarıldı.`); break;
      case 'broken1': if (!auto) { this.advanceClock(45); this.skillXp('strength', 4); this.player.energy = Math.max(0, this.player.energy - 5); } z.wear[e.q] = 70; say(Tr`Kolları sıvayıp ${BIZ_EQ[e.q].n} için bir saat uğraştın; yine çalışıyor.`); break;
      case 'rats0': z.cln = Math.min(100, z.cln + 12); say(Tr`${name}: fareler gitti, kedi kaldı.`); break;
      case 'rats1': z.cln = Math.max(0, z.cln - 18); z.rat = Math.max(1, z.rat - 0.25); for (const g in z.g) z.g[g] *= 0.93; say(Tr`${name}: fareler çuvalları deldi, bir müşteri görüp çığlık attı.`, 'warn'); break;
      case 'inspect0': z.cln = 100; z.rat = Math.min(5, z.rat + 0.08); say(Tr`${name}: memur kusur bulamadı.`); break;
      case 'inspect1': if (chance(0.75)) say(Tr`${name}: memur güzel bir yemek yedi, deftere "uygundur" yazdı.`); else { const f = BIZ[z.type].p * 0.02; this.bizPay(z, f); z.cur.oth += f; this.addHonor(-1); say(Tr`${name}: memur rüşvet saydı; ${fmtMoney(f)} ceza yazdı.`, 'warn'); } break;
      case 'inspect2': if (z.cln >= 60) { z.rat = Math.min(5, z.rat + 0.15); say(Tr`${name}: dükkân zaten tertemizdi; memur örnek gösterdi.`); } else { const f = bizR2(BIZ[z.type].p * 0.018); this.bizPay(z, f); z.cur.oth += f; z.rat = Math.max(1, z.rat - 0.2); say(Tr`${name}: denetimde ${fmtMoney(f)} ceza yazıldı.`, 'warn'); } break;
      case 'raise0': if (s) { s.w = bizR2(s.w * 1.2); s.mood = Math.min(100, s.mood + 25); say(Tr`${s.name} zammını aldı.`); } break;
      case 'raise1': if (s) { s.mood = Math.min(100, s.mood + 15); say(Tr`${s.name} ikramiyeye razı oldu.`); } break;
      case 'raise2': if (s) { s.mood = Math.max(0, s.mood - 28); say(Tr`${s.name} omuz silkip işine döndü.`, 'warn'); } break;
      case 'rival0': z.ev.push({ k: 'rival', until: this.bday + 3, d: this.bday }); say(Tr`${name}: birkaç gün müşteri azalabilir.`); break;
      case 'rival1': z.ads.push({ k: 'sale', until: this.bday + 3 }); say(Tr`${name}: üç gün indirim! Rakibin müşterisi sana döndü.`); break;
      case 'rival2': if (chance(0.6 + this.skill('charisma') * 0.03)) say(Tr`${e.r} ile el sıkıştınız: fiyatlar eskisi gibi.`); else { z.ev.push({ k: 'rival', until: this.bday + 3, d: this.bday }); say(Tr`${e.r} parayı aldı ama indirimi sürdürüyor.`, 'warn'); } break;
      case 'thief0': if (chance(0.55)) say(Tr`${name}: hırsız iş üstünde yakalandı, malları geri verdi.`); else { for (const q in z.sh) z.sh[q] = Math.floor(z.sh[q] * 0.75); say(Tr`${name}: yine mal eksildi.`, 'warn'); } break;
      case 'thief1': { const c = this.staffPool(z).find(q => q.role === 'guard'); if (c && z.staff.length < this.bizSlots(z)) this.staffHire(z, c); else say(Tr('Bekçiye yer yok ya da iş arayan bekçi yok.'), 'warn'); break; }
      case 'thief2': for (const q in z.sh) z.sh[q] = Math.floor(z.sh[q] * 0.7); say(Tr`${name}: raflar biraz daha boşaldı.`, 'warn'); break;
      case 'press0': case 'press1': { const good = this.bizQual(z) * 0.4 + z.cln * 0.3 + this.bizFx(z).decor + (i === 1 ? 22 : 0) > 62; z.aw = Math.min(1, z.aw + 0.14); z.rat = clamp(z.rat + (good ? 0.25 : -0.25), 1, 5); this.ecoLog(good ? 'ovgu' : 'yergi', this.bizTown(z.town), { q: name, b: z.type }); say(good ? Tr`${name} gazetede göklere çıkarıldı!` : Tr`Gazeteci ${name} için acı bir yazı yazdı.`, good ? '' : 'warn'); break; }
      case 'press2': break;
      case 'bulkbuy0': case 'bulkbuy1': { let v = this.shelfValue(z) * 1.15; if (i === 1) { if (chance(0.45 + this.skill('trade') * 0.04)) v *= 1.25; else { say(Tr('Tüccar pazarlığı sevmedi, yoluna gitti.'), 'warn'); break; } } v = bizR2(v); for (const p of this.bizProds(z)) if (p.k === 'shelf') { z.cur.cogs += Math.floor(z.sh[p.id] || 0) * this.prodCost(z, p); z.sh[p.id] = 0; } z.cash += v; z.cur.bulk += v; say(Tr`${name}: raflar ${fmtMoney(v)} karşılığında boşaldı.`); break; }
      case 'charity0': { for (const p of this.bizProds(z)) if (p.k === 'shelf') z.sh[p.id] = Math.floor((z.sh[p.id] || 0) * 0.6); z.rat = Math.min(5, z.rat + 0.2); z.aw = Math.min(1, z.aw + 0.06); this.addHonor(3); say(Tr`${name}: aile raflarını senin sayende doldurdu. Kasaba bunu unutmaz.`); break; }
      case 'charity1': z.aw = Math.min(1, z.aw + 0.04); this.addHonor(1); say(Tr`${name}: kapıdaki bağış kutusu doldu.`); break;
      case 'charity2': this.addHonor(-1); break;
      case 'recipe0': { for (const g in z.g) z.g[g] *= 0.92; if (chance(0.6)) { z.recipe = Math.min(16, (z.recipe || 0) + 4); if (s) s.mood = Math.min(100, s.mood + 12); say(Tr`${name}: yeni usul tuttu! Ürünler artık daha kaliteli.`); } else { if (s) s.mood = Math.min(100, s.mood + 4); say(Tr`${name}: deneme tutmadı, biraz mal boşa gitti.`); } break; }
      case 'recipe1': if (s) s.mood = Math.max(0, s.mood - 8); break;
    }
    this.bizTouch(z);
    return true;
  },

  /* ---------------- soygun ---------------- */
  bizRobbery(z) {
    const b = this.bizBuilding(z), P = this.player;
    z.robT = this.bday;
    if (!b) return;
    if (dist2(b.door.x, b.door.y, P.x, P.y) < 1500 * 1500 && !P.dead && this.state === 'play') { this.heist = { bid: z.bid, t: 70, spawned: false, b: [] }; UI.toast(Tr('Dükkânın Soyuluyor!'), Tr`${this.bizName(z)} önünde silahlı adamlar var.`, 'bounty'); Audio_.ui('error'); return; }
    this.robLoss(z);
  },
  robLoss(z) {
    const F = this.bizFx(z), v = bizR2(Math.min(z.cash * 0.8, 12 + BIZ[z.type].p * 0.06) * (1 - F.sec)), back = z.ins ? bizR2(v * FIRM_FIN.insPay) : 0;
    z.cash -= v; z.cash += back; z.cur.oth += v - back;
    for (const s of z.staff) s.mood = Math.max(0, s.mood - 10);
    UI.feed(back ? Tr`🔫 ${this.bizName(z)} soyuldu: ${fmtMoney(v)} gitti, sigorta ${fmtMoney(back)} ödedi.` : Tr`🔫 ${this.bizName(z)} soyuldu: ${fmtMoney(v)} gitti.`, 'warn');
    this.ecoLog('soyuldu', this.bizTown(z.town), { q: this.bizName(z) });
  },
  /* Saniyede bir: kapıdaki soygun */
  heistTick(dt) {
    const H = this.heist; if (!H) return;
    const z = this.biz.find(q => q.bid === H.bid), b = z && this.bizBuilding(z), P = this.player;
    if (!b) { this.heist = null; return; }
    const d = dist(P.x, P.y, b.door.x, b.door.y);
    if (!H.spawned && d < 800) {
      H.spawned = true;
      for (let k = 0; k < rndi(2, 3); k++) { let p = null; for (let i = 0; i < 6; i++) { p = d < 420 ? this.findSpawnPos(P.x, P.y, 240 + i * 30, 330 + i * 40) : this.findSpawnPos(b.door.x, b.door.y + 30, 14, 60); if (p && !this.onScreenResident({ x: p[0], y: p[1] }, 12)) break; p = null; } if (!p) continue;   // gözünün önünde belirmezler, sokaktan gelirler
        const n = new NPC(p[0], p[1], 'bandit', { hostile: true, home: { x: b.door.x, y: b.door.y + 26, r: 60 }, money: rnd(1, 5) }); n.keep = true; n.alertUntil = this.t + 600; this.addEnt(n); H.b.push(n); }
    }
    if (H.spawned && !H.b.length) H.spawned = false;   // yer bulunamadı: yeniden dene
    if (H.spawned && !H.b.some(n => !n.dead && !n.remove)) {
      this.heist = null; this.addHonor(3); this.firmXp(10);
      for (const s of z.staff) s.mood = Math.min(100, s.mood + 14); z.rat = Math.min(5, z.rat + 0.1);
      UI.toast(Tr('Soygun Önlendi'), Tr`${this.bizName(z)} kasası yerinde. Çalışanların sana minnettar.`, 'ok'); return;
    }
    if ((H.t -= H.spawned && d < 900 ? dt * (H.b.some(n => n.hostile && !n.dead && dist2(n.x, n.y, P.x, P.y) < 260 * 260) ? 0 : 0.5) : dt) <= 0) {   // çatışma sürerken beklenir; uzakta oyalanırsan kasayı alıp giderler
      for (const n of H.b) if (!n.dead) n.remove = true; this.heist = null; this.robLoss(z); }
  },

  /* ---------------- piyasa ve panayır ---------------- */
  marketDaily() {
    const F = this.firm;
    F.news = F.news.filter(n => { if (n.until > this.bday) return true; delete F.mt[n.g]; return false; });
    for (const g in GOODS) { const base = F.mt[g] || 1; let m = F.mk[g] || 1; m = m * rnd(0.97, 1.03) + (base - m) * 0.35; F.mk[g] = Math.round(clamp(m, 0.55, 1.7) * 1000) / 1000; }
    if (this.biz.length && chance(0.14) && F.news.length < 2) {
      const N = MARKET_NEWS.filter(n => !F.mt[n.g]), n = pick(N), t = this.nearestTown(this.player.x, this.player.y);
      F.mt[n.g] = n.k; F.news.push({ g: n.g, k: n.k, i: MARKET_NEWS.indexOf(n), until: this.bday + rndi(3, 5) });
      this.ecoLog('piyasa', t, { q: MARKET_NEWS.indexOf(n) });
      if (this.biz.some(z => !z.site && !z.fin && this.bizTakes(z, n.g))) UI.feed(Tr`📈 Piyasa: ${n.t}`);
    }
    if (F.fair && F.fair.until <= this.bday) F.fair = null;
    if (!F.fair && chance(0.08)) { const T_ = this.world.towns.filter(t => this.visited.has(t.id)); if (T_.length) { const t = pick(T_); F.fair = { t: t.id, until: this.bday + 2 }; this.ecoLog('panayir', t); this.rumAdd('fair', { t, n: { u: F.fair.until } }); if (this.biz.some(z => z.town === t.id)) UI.toast(Tr('Panayır'), Tr`${t.n} kasabasında iki gün panayır var.`, 'biz'); } }
  },

  /* ---------------- sözleşmeler ---------------- */
  conActive() { return this.firm.con.filter(c => c.on); },
  conBuilding(c) { const t = this.bizTown(c.town); return t && t.buildings.find(b => b.type === c.bt && !b.shut && b.enter !== undefined) || null; },
  conDaily() {
    const F = this.firm;
    for (const c of F.con.slice()) {
      if (c.on ? this.bday <= c.until : this.bday < c.exp) continue;
      F.con.splice(F.con.indexOf(c), 1);
      if (c.on) { const v = bizR2(c.pay * 0.1); this.bank = Math.max(0, this.bank - v); F.xp = Math.max(FIRM_LV[this.firmLv()].need, F.xp - 10); this.addHonor(-1); UI.toast(Tr('Sözleşme Bozuldu'), Tr`${c.who} beklediği malı alamadı; ${fmtMoney(v)} cayma bedeli ödendi.`, 'biz'); }
    }
    if (!this.biz.some(z => !z.site)) return;
    const n = F.con.filter(c => !c.on).length;
    for (let k = n; k < 3; k++) if (chance(0.45)) this.conMake();
  },
  conMake() {
    const F = this.firm, lv = this.firmLv(), BT = { army: 'sheriff', rail: 'station', hotel: 'hotel', saloon: 'saloon', mine: 'mine', church: 'church', ship: 'docks', doctor: 'doctor' };
    const L = FIRM_ORDERS.filter(o => o.lv <= lv), o = pick(L), bt = BT[o.id];
    const T_ = this.world.towns.filter(t => (o.id === 'army' ? t.id === 'fortmercy' : o.id === 'ship' ? t.id === 'stclement' : this.visited.has(t.id)) && t.buildings.some(b => b.type === bt && !b.shut && !this.bizOf(b)));
    if (!T_.length) return null;
    const t = pick(T_), g = pick(o.g), n = Math.max(1, Math.round(rndi(o.n[0], o.n[1]) * (1 + lv * 0.2)));
    if (F.con.some(c => c.o === o.id && c.g === g && c.town === t.id)) return null;
    const pay = bizR2(Math.round(this.goodTown(g, t) * n * o.mul * 4) / 4);
    const c = { id: 'k' + (++F.seq), o: o.id, who: o.who, town: t.id, bt, g, n, done: 0, pay, days: o.days + (this.hasPerk('supplier') ? 1 : 0), exp: this.bday + rndi(2, 4), on: false, honor: o.honor || 0 };
    F.con.push(c);
    return c;
  },
  conTake(c) {
    if (this.conActive().length >= FIRM_LV[this.firmLv()].con) { UI.feed(Tr`Aynı anda en fazla ${FIRM_LV[this.firmLv()].con} sözleşme yürütebilirsin.`, 'warn'); return false; }
    c.on = true; c.until = this.bday + c.days;
    UI.feed(Tr`📜 Sözleşme: ${c.who} — ${c.n} ${GOODS[c.g].n}, ${c.days} gün.`); Audio_.ui('ok');
    this.hintOnce('contract', Tr`Malı ${this.bizTown(c.town).n} kasabasındaki binanın önünde teslim et ya da defterden nakliyeciye ver.`, 12);
    return true;
  },
  conDrop(c) { const F = this.firm, v = bizR2(c.pay * 0.1); if (!this.spend(v)) return false; F.con.splice(F.con.indexOf(c), 1); UI.feed(Tr`Sözleşmeden caydın; ${fmtMoney(v)} ödedin.`, 'warn'); return true; },
  /* b binasında teslim edilebilecek sözleşme ve yanındaki uygun sandıklar */
  conAt(b) { return b && this.firm ? this.conActive().find(c => c.town === b.town && c.bt === b.type && this.conBuilding(c) === b) : null; },
  conDeliver(c, b) {
    let n = 0;
    for (const it of this.cratesNear(b)) { if (c.done >= c.n) break; if (it.g !== c.g) continue; this.crateTake(it); c.done++; n++; }
    if (!n) { UI.feed(Tr`Yanında ${GOODS[c.g].n} yok.`, 'warn'); return false; }
    Audio_.play('crate') || Audio_.thud(0.3); this.conProgress(c, n);
    return true;
  },
  conProgress(c, n, who) {
    if (c.done < c.n) { UI.feed(who ? Tr`🚚 ${who}: ${c.who} için ${n} ${GOODS[c.g].n} (${c.done}/${c.n}).` : Tr`📜 ${c.who}: ${n} ${GOODS[c.g].n} teslim edildi (${c.done}/${c.n}).`); return; }
    const F = this.firm, k = F.con.indexOf(c); if (k >= 0) F.con.splice(k, 1);
    this.bank += c.pay; this.stats.earned += c.pay; this.stat('contracts', 1); this.firmXp(14 + c.pay * 0.35); this.addHonor(1 + c.honor);
    UI.toast(Tr('Sözleşme Tamamlandı'), Tr`${c.who} ${fmtMoney(c.pay)} ödedi; para hesabında.`, 'ok'); Audio_.ui('cash');
    this.qEvent('contract', c);
  },

  /* ---------------- kredi, vergi, sigorta ---------------- */
  loanMax() { return Math.max(0, Math.round(this.firmValue() * FIRM_LV[this.firmLv()].loan * (this.tale && this.tale.noCap ? 3 : 1) / 10) * 10); },
  loanTotal(v) { return bizR2(v * (1 + FIRM_FIN.rate * (this.hasPerk('magnate') ? 0.5 : 1) * (this.tale && this.tale.half ? 0.5 : 1) * FIRM_FIN.days / this.dpy / 2)); },
  loanTake(v) {
    const F = this.firm;
    if (F.loan) { UI.feed(Tr('Önce eski krediyi kapat.'), 'warn'); return false; }
    v = Math.min(v, this.loanMax()); if (v < 10) return false;
    const tot = this.loanTotal(v);
    F.loan = { v, left: tot, pay: bizR2(tot / FIRM_FIN.days), miss: 0 };
    this.bank += v; this.qEvent('loan', v); Audio_.ui('cash'); UI.feed(Tr`🏦 ${fmtMoney(v)} kredi hesabına yattı. ${FIRM_FIN.days} gün boyunca günde ${fmtMoney(F.loan.pay)} ödenecek.`);
    return true;
  },
  loanClose() { const F = this.firm; if (!F.loan) return false; const v = bizR2(F.loan.left * 0.98); if (this.bank >= v) this.bank -= v; else if (!this.spend(v)) return false; F.loan = null; UI.feed(Tr`🏦 Kredi kapandı: ${fmtMoney(v)} ödendi.`); return true; },
  haulWages() { return this.haulers.reduce((a, h) => a + HAUL_TRAITS[h.trait].wage, 0); },
  firmDaily() {
    const F = this.firm, d = this.bday;
    this.marketDaily(); this.conDaily();
    if (F.loan) {
      const v = Math.min(F.loan.pay, F.loan.left);
      if (this.bank >= v) { this.bank -= v; F.loan.left = bizR2(F.loan.left - v); F.loan.miss = 0; if (F.loan.left < 0.01) { F.loan = null; UI.feed(Tr('🏦 Şirket kredisi bitti. Banka teşekkür ediyor.')); } }
      else { F.loan.left = bizR2(F.loan.left * 1.02); if (++F.loan.miss >= 5) this.loanSeize(); else UI.feed(Tr`🏦 Kredi taksiti ödenemedi (${F.loan.miss}/5).`, 'warn'); }
    }
    // yıl dönümü: vergi defteri kesilir; üç gün içinde ödenmezse cezası biner
    if (this.yearDay(d) === 0 && F.tax > 0.5) { F.due = bizR2(F.due + F.tax); F.tax = 0; F.dueT = d + 3; if (this.bank >= F.due) { this.bank -= F.due; UI.feed(Tr`🧾 Yıllık işletme vergisi hesabından ödendi: ${fmtMoney(F.due)}.`); F.due = 0; } else UI.toast(Tr('Vergi Zamanı'), Tr`${fmtMoney(F.due)} işletme vergin var. Üç gün içinde öde.`, 'biz'); }
    else if (F.due && d >= F.dueT) { F.due = bizR2(F.due * 1.15); F.dueT = d + 3; this.addHonor(-1); UI.feed(Tr`🧾 Ödenmeyen vergiye ceza bindi: ${fmtMoney(F.due)}.`, 'warn'); }
    let net = -this.haulWages(); for (const z of this.biz) if (!z.site && !z.fin) net += z.last || 0;   // bankanın kârını bankDaily ekler (js/tycoon.js)
    if (this.biz.some(z => !z.site)) { F.hist.push({ d: d - 1, n: bizR2(net) }); if (F.hist.length > 60) F.hist.shift(); }
  },
  taxPay() { const F = this.firm; if (!F.due) return false; if (this.bank >= F.due) this.bank -= F.due; else if (!this.spend(F.due)) return false; UI.feed(Tr`🧾 Vergi ödendi: ${fmtMoney(F.due)}.`); F.due = 0; Audio_.ui('cash'); return true; },
  loanSeize() {
    const F = this.firm, L = this.biz.filter(z => !z.site && !z.fin).sort((a, c) => this.bizValue(a) - this.bizValue(c)), z = L[0];
    if (!z) { F.loan.miss = 0; return; }
    const v = this.bizValue(z) * 0.7, left = F.loan.left - v;
    UI.toast(Tr('Haciz'), Tr`Banka ${this.bizName(z)} işletmene el koydu.`, 'biz'); Audio_.ui('error');
    this.bizRemove(z);
    if (left > 1) { F.loan.left = bizR2(left); F.loan.miss = 0; } else F.loan = null;
    this.addHonor(-3);
  },

  /* ---------------- satış, ad, taşınma ---------------- */
  bizSellPrice(z) { return z.fin ? Math.max(0, Math.round((BIZ.bank.p * 0.65 + z.fin.e * 0.9) / 5) * 5) : Math.round(this.bizValue(z) * (0.62 + 0.05 * z.rat) / 5) * 5; },
  bizSell(z) {
    const v = this.bizSellPrice(z) + z.cash, n = this.bizName(z);
    this.bizRemove(z); this.bank += v;
    UI.toast(Tr('İşletme Satıldı'), Tr`${n} yeni sahibini buldu: ${fmtMoney(v)} hesabına yattı.`, 'ok'); Audio_.ui('cash');
  },
  bizRemove(z) {
    const k = this.biz.indexOf(z), b = this.bizBuilding(z); if (k < 0) return;
    for (const s of z.staff || []) if (s.ent) s.ent.remove = true;
    if (this._bizIn === z) { this._bizIn = null; if (this.counter) this.counterEnd(true); }
    this.biz.splice(k, 1); this.secDirty();
    if (b) { b.sgn = null; if (z.plan) { b.plan = null; this.world.refurnish(b); } if (b.staffNpc && !b.staffNpc.res && this.insideB !== b) { b.staffNpc.remove = true; b.staffNpc = null; } if (b.sgnTouch) b.sgnTouch = 0; this.world.buildingDirty(b); }
    if (z.lot !== undefined && b) (this.sold = this.sold || []).push({ lot: z.lot, type: z.type, tier: z.tier, bid: z.bid });
  },
  /* İşletmeye ad: tabelasında da yazar */
  bizRename(z, n) { z.nm = String(n || '').trim().slice(0, 22) || undefined; this.bizSign(z); },
  bizSign(z) { const b = this.bizBuilding(z); if (!b) return; if (b.sgn === (z.nm || null)) return; b.sgn = z.nm || null; if (this.world.buildingDirty) this.world.buildingDirty(b); if (typeof D3 !== 'undefined' && D3.signDirty) D3.signDirty(b); },

  /* ---------------- içerideki çalışanlar ---------------- */
  /* Oyuncu içerideyken çalışanlar yerinde görünür: tezgâhtar tezgâhta, usta donanımının başında, hamal koli taşır, bekçi kapıda */
  bizCrew(z, b, dt) {
    this._crewT = (this._crewT || 0) - dt;
    if (this._crewT > 0) return;
    this._crewT = 0.8;
    const open = this.bizOpenAt(z) && !this.bizAfterHours(z), t = this.bizTown(z.town), W = this.world;
    for (const s of z.staff) {
      const e = s.ent && !s.ent.remove && !s.ent.dead && this.ents.includes(s.ent) ? s.ent : (s.ent = null);
      if (e && e.bizS !== s.id) { s.ent = null; continue; }
      if (!open || s.sick > this.bday) { if (e) { e.remove = true; s.ent = null; } continue; }
      if (e) { this.crewWork(z, b, s, e); continue; }
      const p = this.crewSpot(z, b, s);
      if (!p) continue;
      const porter = s.role === 'porter';
      const n = new NPC(p.x, p.y, porter ? 'town' : 'clerk', { look: this.crewLook(z, s), name: s.name, money: rnd(0.2, 1), ...(porter ? {} : { state: 'static', home: { x: p.x, y: p.y, r: 4 } }) });
      n.ang = p.a; n.town = z.town; n.keepTown = true; n.bizS = s.id; n.bizZ = z.bid; n.crewA = p.a; n.work = b.id;
      if (porter) { n.res = { id: 'biz' + s.id, t, occ: 'employee', home: b, work: b, jit: 0, soc: 0.5, look: n.look, name: s.name, temp: true }; n.res.ent = n; n.plan = { act: 'in', b }; n.planKey = 'in:' + b.id; n.browseB = b; n.pauseT = rnd(1, 3); }
      this.addEnt(n); s.ent = n;
    }
  },
  crewLook(z, s) { const L = Object.assign({}, s.look, { hat: 'none' }); if (s.role === 'maker') { L.coat = '#d8d0c0'; } else if (s.role === 'guard') { L.coat = '#2a3244'; L.hat = 'flat'; L.gun = true; } return L; },
  crewWork(z, b, s, e) {
    if (s.role === 'porter') return;
    e.ang = turnTo(e.ang, e.crewA, 0.6);
    if (s.role === 'maker' && !e.anim && this.setAnim && chance(0.4)) this.setAnim(e, 'rub', rnd(2, 4));
  },
  crewSpot(z, b, s) {
    const W = this.world, P = planOfB(b), S = b.staff, free = (x, y) => !W.blocked(x, y, 3) && W.buildingAtPx(x, y) === b && !this.ents.some(o => o.kind === 'npc' && !o.remove && !o.dead && dist2(o.x, o.y, x, y) < 11 * 11);
    const near = (cx, cy, r = 40) => { let best = null, bd = 1e9; for (let ly = 1; ly < b.h; ly++) for (let lx = 1; lx < b.w - 1; lx++) { const x = (b.x + lx) * TS + 8, y = (b.y + ly) * TS + 8, d = dist2(x, y, cx, cy); if (d < bd && d < r * r && Math.abs(x - b.door.x) + Math.abs(y - b.door.y) > 22 && free(x, y)) { bd = d; best = { x, y }; } } return best; };
    if (s.role === 'guard') { const p = near(b.door.x + 26, b.door.y - 14, 60) || near(b.door.x - 26, b.door.y - 14, 60); return p && Object.assign(p, { a: Math.PI / 2 }); }
    if (s.role === 'clerk' && S) { const p = near(S.x + 16, S.y, 34); return p && Object.assign(p, { a: Math.PI / 2 }); }
    if (s.role === 'maker' && P) {
      // kendi donanımının önü
      for (let ly = 0; ly < P.m.length; ly++) for (let lx = 0; lx < P.m[ly].length; lx++) { const c = P.m[ly][lx], E = BIZ_EQ[c]; if (!E || E.c !== 'make') continue; const x = (b.x + lx + 1) * TS + 8, y = (b.y + ly + 1) * TS + 8, p = near(x, y + 14, 26); if (p) return Object.assign(p, { a: Math.atan2(y - p.y, x - p.x) }); }
    }
    const p = S ? near(S.x - 18, S.y, 70) : near((b.x + b.w / 2) * TS, (b.y + b.h / 2) * TS, 90);
    return p && Object.assign(p, { a: Math.PI / 2 });
  },
  bizCrewOut(z) { for (const s of z.staff) { if (s.ent && !s.ent.remove) s.ent.remove = true; s.ent = null; } },
  /* Kayıt: dünyadaki kişi bağlantıları yazılmaz */
  bizPack(z) { const o = {}; for (const k in z) if (k[0] !== '_' && k !== 'staff') o[k] = z[k]; o.staff = z.staff ? z.staff.map(s => { const c = Object.assign({}, s); delete c.ent; return c; }) : []; return o; },
};
