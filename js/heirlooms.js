'use strict';
/* ==========================================================
   FRONTIER'S END — Ashcombe yadigârları (G nesnesine eklenir)
   Yıllar önce batıya giden bir posta arabası soyuldu (bugünkü Devrilmiş Posta Arabası); Ashcombe ailesinin on
   yadigârı haydutların elinde dağıldı, yıllar içinde elden ele geçip batının dört bir yanına savruldu. Ailenin son
   varisi Cornelius Ashcombe, Saint Clement'teki özel kulübün okuma odasında koltuğunda oturur: on parçanın hepsini
   getirene 20.000 $ öder. Parçaları tek tek teslim alır (vitrinine koyar), onuncu gelince ödemeyi yapar. Kulüp üyesi
   değilsen, yanında teslim edilmemiş bir yadigâr taşıdığın sürece kapı görevlisi seni içeri alır.
   Her yadigâr haritada başka bir yerde, başka bir yolla bulunur (HEIRLOOMS, src):
     wreck   cep saati: Devrilmiş Posta Arabası'nın sandığı (soygunun yeri)
     ship    dürbün: Karaya Oturmuş Gemi'nin sandığı
     ruin    mühür yüzüğü: Hollow Rock'ta bir evin çekmecesi (harabe, js/ruins.js RUIN_PLANS.house)
     light   pusula: Gull Point Feneri, fenere tırmanınca fenercinin dolabında
     cellar  derringer: Yıkık Sterling Kalesi'nin kışlasının altındaki mahzende kilitli maaş sandığı
     office  tapu: bir ilçe binasının (yoksa bankanın, yoksa başka bir işletmenin) arka ofisindeki kilitli kasa
     road    madalyon: yolda devrilmiş yük arabasının sürücüsüne yardım edince verdiği hediye (yalnızca bir kez)
     hermit  müzik kutusu: Münzevinin Kulübesi; münzevi üç kök ginsenge takas eder
     mine    yakut broş: Terk Edilmiş Maden'in galerileri (fenerle)
     gallows kol düğmeleri: Darağacı Tepesi'nde darağacının direğindeki oyuk
   Bulunan parça bir daha çıkmaz (heir.found). İlk parçada Ashcombe'un ilanı öğrenilir; Ashcombe'la konuşunca
   günlüğün Görevler sekmesine her parçanın ipucuyla liste düşer. Ashcombe öldürülürse üç gün sonra yeğeni yerine
   oturur ve amcasının sözünü tutar.
   ========================================================== */
const HEIR_REWARD = 20000;
const HEIRLOOMS = [
  { id: 'hl_watch', src: 'wreck' }, { id: 'hl_spyglass', src: 'ship' }, { id: 'hl_ring', src: 'ruin' }, { id: 'hl_compass', src: 'light' },
  { id: 'hl_derringer', src: 'cellar' }, { id: 'hl_deed', src: 'office' }, { id: 'hl_locket', src: 'road' }, { id: 'hl_musicbox', src: 'hermit' },
  { id: 'hl_brooch', src: 'mine' }, { id: 'hl_cufflinks', src: 'gallows' },
];
/* Koleksiyoncunun koltuğu (kulübün yerel karosu: okuma odası) ve görünüşü */
const HEIR_SEAT = [4, 3];
const HEIR_LOOK = { sex: 'm', skin: '#f2d3b3', hair: '#cfcac2', hairStyle: 6, beard: 5, beardLen: 0.8, hat: 'top', hatCol: '#1c1a1c', coat: '#2a2630', shirt: '#ece6d8', pants: '#2a2630', eyes: '#4a5a6a', coatLen: 0.7 };

const HeirloomSystems = {
  heirSt() { return this.heir || (this.heir = { found: {}, given: {} }); },
  heirFound(id) { return !!this.heirSt().found[id]; },
  heirN(k) { return Object.keys(this.heirSt()[k]).length; },
  /* Çantadaki, henüz teslim edilmemiş yadigârlar */
  heirCarry() { const S = this.heirSt(), P = this.player; return P ? HEIRLOOMS.filter(h => P.has(h.id) && !S.given[h.id]).map(h => h.id) : []; },
  /* Kaynağın yadigârı (henüz bulunmadıysa id, yoksa null) */
  heirFrom(src) { const h = HEIRLOOMS.find(q => q.src === src); return h && !this.heirFound(h.id) ? h.id : null; },
  /* Yadigârı ver: çantaya, bulundu işareti, bildirim. İlk parçada Ashcombe'un ilanı anlatılır, onuncuda kulübe çağrı */
  heirGive(id, line) {
    const S = this.heirSt(), it = ITEMS[id];
    if (!it || S.found[id]) return false;
    S.found[id] = this.day + 1;
    this.player.addItem(id, 1, true);
    const n = this.heirN('found');
    if (!Audio_.play('discover')) Audio_.chime();
    if (line) UI.feed(line);
    UI.feed(`${Icons.item(id, 'ic inl')} ${it.n}`);
    UI.toast(it.n, Tr`Ashcombe yadigârı · ${n}/10`, 'heir');
    this.stat('heirlooms', 1);
    this.skillXp('survival', 3);
    // ilk parça: Ashcombe'un ilanı (oyunu durdurmayan ipucu kutusunda; tam metin günlükte)
    if (n === 1 && !S.met) UI.help(Tr`Üzerindeki arma tanıdık: bu, gazetelerin yıllardır yazdığı <b>Ashcombe yadigârlarından</b> biri. Ailenin son varisi <b>Cornelius Ashcombe</b>, Saint Clement'teki <b>özel kulüpte</b> on parçanın hepsini getirene <b>${fmtMoney(HEIR_REWARD)}</b> ödüyor. Üye değilsen bile yanında bir yadigârla gidersen kapı görevlisi seni içeri alır.`, 14);
    else if (n === HEIRLOOMS.length) UI.help(Tr('On yadigârın hepsini buldun! Saint Clement\'teki kulübe, Bay Ashcombe\'a götür.'), 8);
    return true;
  },
  heirSource(src, line) { const id = this.heirFrom(src); return id ? this.heirGive(id, line) : false; },
  /* Tapunun saklandığı arka ofis: ilk ilçe binası (yoksa banka, yoksa herhangi bir işletme). Seçilen bina kayıtta kalır */
  heirOfficeB() {
    const S = this.heirSt(), W = this.world;
    const b = S.office !== undefined ? W.buildings[S.office] : null;
    if (b && b.off) return b;
    const L = W.buildings.filter(x => x.off);
    const o = L.find(x => x.type === 'county') || L.find(x => x.type === 'bank') || L[0] || null;
    S.office = o ? o.id : undefined;
    return o;
  },
  /* Harabede aranan eşyanın yadigârı: planda işaretli (RUIN_PLANS loot heir); dünyada hiç arka ofis yoksa tapu
     Hollow Rock saloonunun mahzenindeki kasadadır */
  heirRuinLoot(b, o, L) {
    if (L && L.heir) return L.heir;
    if (b.rk === 'saloon' && b.floor === -1 && o === O.SAFE && !this.heirOfficeB()) return 'hl_deed';
    return null;
  },

  /* ---------------- yerler ---------------- */
  /* Münzevi müzik kutusunu üç kök ginsenge verir */
  heirHermitB() {
    const W = this.world, p = W.pois.find(q => q.id === 'hermit');
    if (!p) return null;
    let best = null, bd = 1e9;
    for (const b of W.buildings) if (b.type === 'hermit') { const d = dist2(b.door.x, b.door.y, p.x, p.y); if (d < bd) { bd = d; best = b; } }
    return best;
  },
  heirHermit() {
    if (this.heirFound('hl_musicbox')) return;
    const P = this.player, n = P.count('ginseng');
    if (n >= 3) {
      P.removeItem('ginseng', 3);
      this.addHonor(1);
      this.heirGive('hl_musicbox', Tr('Münzevi kutuyu son bir kez açıp ninniyi dinledi, sonra avucuna bıraktı: "Kökler için sağ ol. Bu ninni artık senin."'));
      return;
    }
    UI.info(Tr('Münzevi'), Tr`"Şu ceviz kutu mu? Yıllar önce bir yolcudan aldım; her gece ninnisini dinlerim. Sana veririm, ama karşılığında bana <b>üç kök ginseng</b> getir. Nemli ormanlarda, ağaçların gölgesinde biter." (${n}/3)`);
  },
  /* Darağacının direği: çetenin reisi asılmadan önce kol düğmelerini direğin dibindeki oyuğa saklamış */
  heirGallows() {
    if (!this.heirSource('gallows', Tr('Direğin dibinde, çürüyen tahtanın arkasında bir oyuk var. İçinde bezle sarılmış bir şey...'))) UI.feed(Tr('Direğin oyuğu boş.'));
  },

  /* ---------------- koleksiyoncu ---------------- */
  heirClub() {
    const c = this._heirClub;
    if (c && this.world.buildings[c.id] === c) return c;
    return (this._heirClub = this.world.buildings.find(b => b.type === 'club') || null);
  },
  /* Kulübün kapısı yadigâr getirene de açık (Bay Ashcombe'un misafiri) */
  heirGuest() { return !this.heirSt().paid && this.heirCarry().length > 0; },
  heirName() { return this.heirSt().nephew ? 'Edmund Ashcombe' : 'Cornelius Ashcombe'; },
  /* Oyuncu kulübün yakınındayken koleksiyoncu okuma odasındaki koltuğunda oturur; uzaklaşınca dünyadan kalkar.
     Öldürülürse üç gün sonra yeğeni yerine oturur. Misafir olarak girince kapı görevlisi okuma odasını gösterir */
  heirSync() {
    if ((this._heirT = (this._heirT || 0) - 1) > 0) return;
    this._heirT = 20;
    const b = this.heirClub(), P = this.player, S = this.heirSt();
    if (!b || !P) return;
    let e = this._heirNpc;
    if (e && (e.dead || e.remove)) {
      if (e.dead && !S.down) { S.down = this.day; S.nephew = 1; }
      e = this._heirNpc = null;
    }
    const near = dist2(P.x, P.y, b.door.x, b.door.y) < 700 * 700, back = S.down === undefined || this.day - S.down >= 3;
    if (near && !e && back) {
      if (S.down !== undefined) delete S.down;
      const x = (b.x + HEIR_SEAT[0]) * TS + 8, y = (b.y + HEIR_SEAT[1]) * TS + 9;
      const n = new NPC(x, y, 'clerk', { state: 'sit', home: { x, y, r: 4 }, look: Object.assign({}, HEIR_LOOK), name: this.heirName(), money: rnd(3, 8) });
      n.ang = Math.PI / 2; n.heirNpc = true; n.keep = true; n.town = b.town; n.keepTown = true;
      this.addEnt(n); this._heirNpc = e = n;
    } else if (e && !near) { e.remove = true; this._heirNpc = null; }
    // misafir: kapı görevlisinin sözü (günde bir)
    if (this.insideB === b && !this.club && this.heirGuest() && S.guestDay !== this.day) {
      S.guestDay = this.day;
      UI.feed(Tr`Kapı görevlisi: "${this.heirName()} sizi bekliyor, efendim. Okuma odasında, şöminenin karşısında."`);
    }
  },
  heirActions(e) {
    const S = this.heirSt(), acts = [], carry = this.heirCarry();
    if (S.paid) return [{ n: Tr('Konuş'), fn: () => this.heirChat(e) }];
    if (!S.met) acts.push({ n: Tr`${this.heirName()} ile Konuş`, fn: () => this.heirMeet(e) });
    if (carry.length) acts.push({ n: Tr`Yadigârları Teslim Et (${carry.length})`, fn: () => this.heirDeliver(e) });
    if (S.met) acts.push({ n: Tr('Konuş'), fn: () => this.heirChat(e) });
    return acts;
  },
  /* Tanışma: hikâye, ödül ve liste (günlükte ipuçlarıyla) */
  heirMeet(e) {
    const S = this.heirSt();
    S.met = this.day + 1;
    if (e) { e.lookAt = Math.atan2(this.player.y - e.y, this.player.x - e.x); e.say(Tr('Oturun, lütfen.'), 2.5); }
    const nephew = S.nephew ? Tr('Amcam Cornelius bu işi yarım bıraktı; sözünü ben tutacağım.<br><br>') : '';
    UI.info(this.heirName(), Tr`${nephew}"Yıllar önce ailemin yadigârlarını doğudan batıya taşıyan posta arabası yolda soyuldu. Haydutlar ganimeti bölüştü ve dağıldı; parçalar o günden beri elden ele geçti. Saatim, babamın mühür yüzüğü, annemin madalyonu, tapumuz... <b>on parça</b>.<br><br>Hepsini getirene <b>${fmtMoney(HEIR_REWARD)}</b> öderim. Bulduğunuz her parçayı bana bırakabilirsiniz; vitrinimde bekler. Onuncusu geldiğinde ödemeyi yaparım.<br><br>Yıllardır topladığım söylentileri yazdım; listeyi alın."<br><br><i>Liste günlüğüne, Görevler sekmesine eklendi.</i>`);
    this.hintOnce('heirlist', Tr('Ashcombe\'un listesi <b>Günlük → Görevler</b> sekmesinde: her yadigârın nerede olabileceği yazıyor.'), 8);
  },
  /* Teslim: çantadaki yadigârlar vitrine; onuncu gelince 20.000 $ */
  heirDeliver(e) {
    const S = this.heirSt(), P = this.player, ids = this.heirCarry();
    if (!S.met) this.heirMeet(null);
    if (!ids.length) return;
    for (const id of ids) { P.removeItem(id, 1); S.given[id] = this.day + 1; }
    const n = this.heirN('given'), names = ids.map(id => ITEMS[id].n).join(', ');
    UI.feed(Tr`Teslim ettin: ${names} (${n}/10)`);
    this.addHonor(ids.length);
    Audio_.ui('pick');
    if (n >= HEIRLOOMS.length && !S.paid) {
      S.paid = this.day + 1;
      if (e) e.say(Tr('Hepsi... Hepsi burada. Size nasıl teşekkür edeceğimi bilmiyorum.'), 4);
      this.earn(HEIR_REWARD, Tr('Ashcombe yadigârları'));
      this.addHonor(10);
      this.stat('heirPaid', 1);
      Audio_.ui('cash');
      UI.toast(Tr('Ashcombe Yadigârları'), Tr`On parçanın hepsi ailesine döndü. ${this.heirName()} sana ${fmtMoney(HEIR_REWARD)} ödedi.`, 'ok');
      return;
    }
    if (e) e.say(n === 1 ? Tr('Demek bir tanesi daha varmış... Vitrinimin ilk parçası.') : pick([Tr('Bunu bir daha göreceğimi sanmazdım.'), Tr('Ellerinize sağlık. Vitrinim doluyor.'), Tr('Babam bu sesi severdi... Teşekkür ederim.')]), 3.4);
  },
  /* Sohbet: kalan parçalardan birinin ipucu; tamamlanınca teşekkür */
  heirChat(e) {
    const S = this.heirSt();
    if (S.paid) { if (e) e.say(sayPick([Tr('Vitrinim tamamlandı. Kapım size hep açık.'), Tr('Ailemin hikâyesi sizin sayenizde yarım kalmadı.')]), 3.2); return; }
    const left = HEIRLOOMS.filter(h => !S.found[h.id]);
    if (!left.length) { if (e) e.say(Tr('Hepsini bulmuşsunuz! Getirin, ödemeyi hemen yapayım.'), 3.2); return; }
    const h = left[(this.day + this.heirN('given')) % left.length], tally = Tr`Bulunan: ${this.heirN('found')}/10 · Teslim edilen: ${this.heirN('given')}/10`;
    UI.info(this.heirName(), `"${ITEMS[h.id].n}... ${this.heirHint(h)}"<br><br>${tally}`);
  },
  /* Ashcombe'un listesindeki ipucu (hangi yer, hangi yol) */
  heirHint(h) {
    switch (h.src) {
      case 'wreck': return Tr('Soygunun yapıldığı yerde, Devrilmiş Posta Arabası\'nın enkazında hâlâ bir şeyler kalmış olabilir.');
      case 'ship': return Tr('Doğu kıyısına vuran ticaret gemisinin kaptanı bir kaçakçıdan pirinç bir dürbün almıştı. Gemi hâlâ kumsalda yatıyor.');
      case 'ruin': return Tr('Çetenin bir üyesi yüzüğü Hollow Rock\'ta sevdiği kadına vermiş. Kasaba boşaldı ama evleri duruyor; çekmecelere bakın.');
      case 'light': return Tr('Gull Point fenercisi denizcilerden eski bir pusula almış. Fenerin tepesine çıkın.');
      case 'cellar': return Tr('Sterling Kalesi\'nin çavuşu bir haydudun tabancasına el koyup maaş sandığına kilitlemiş. Kışla çöktü ama altında bir şeyler kalmış olabilir.');
      case 'office': {
        const b = this.heirOfficeB(), t = b && this.world.towns.find(q => q.id === b.town);
        if (!b) return Tr('Tapu, Hollow Rock saloonunun altındaki kasada kalmış.');
        return Tr`${t ? t.n : b.name}: ${this.officeName(b)} kasası. Tapuyu yıllarca delil diye orada tutmuşlar; kapısı ve kasası kilitli.`;
      }
      case 'road': return Tr('Annemin madalyonu yıllar önce bir yük arabacısının boynunda görülmüş. Yolda yardım bekleyen arabacılara iyi davranın.');
      case 'hermit': return Tr('Kuzey ormanlarındaki münzevi eski bir müzik kutusunu dinlermiş. Ne isterse verin.');
      case 'mine': return Tr('Bir madenci broşu Terk Edilmiş Maden\'in galerilerine saklamış. Fenersiz inmeyin.');
      case 'gallows': return Tr('Çetenin reisi Darağacı Tepesi\'nde asıldı. Son ganimetini orada bir yere saklamış olmalı.');
    }
    return '';
  },
  /* Günlük → Görevler: liste (Ashcombe'la tanışınca ipuçlarıyla) */
  heirJournal() {
    const S = this.heirSt(), nF = this.heirN('found'), nG = this.heirN('given');
    if (!S.met && !nF) return '';
    let h = `<h3 class="jr-sub">${Tr('Ashcombe Yadigârları')} · ${nF}/10${nG ? ' · ' + Tr`teslim edilen ${nG}/10` : ''}</h3>`;
    if (S.paid) h += `<p class="jr-note">${Tr`Koleksiyon tamamlandı: ${this.heirName()} ${fmtMoney(HEIR_REWARD)} ödedi.`}</p>`;
    else if (!S.met) h += `<p class="jr-note">${Tr`Saint Clement'teki özel kulüpte Cornelius Ashcombe, ailesinin on yadigârını getirene ${fmtMoney(HEIR_REWARD)} ödüyor. Onunla konuşursan parçaların izini anlatır.`}</p>`;
    for (const H of HEIRLOOMS) {
      const it = ITEMS[H.id], st = S.given[H.id] ? Tr('teslim edildi') : S.found[H.id] ? Tr('bulundu, çantanda') : null;
      if (!S.met && !st) continue;
      h += `<p class="jr-note">${Icons.item(H.id, 'ic inl')} <b>${it.n}</b> · ${st || this.heirHint(H)}</p>`;
    }
    return h;
  },

  /* ---------------- kayıt ---------------- */
  saveHeir() { return this.heir || null; },
  /* Eski kayıt (yadigârlardan önce): harabede yadigâr saklayan eşya önceden arandıysa yeniden aranabilir olur */
  loadHeir(d) {
    this.heir = d || { found: {}, given: {} };
    this.heir.found = this.heir.found || {}; this.heir.given = this.heir.given || {};
    this._heirNpc = null; this._heirClub = null;
    if (d) return;
    const W = this.world;
    for (const b of W.buildings) {
      if (b.type !== 'ruin') continue;
      const P = RUIN_PLANS[b.rk];
      for (const [loot, cel] of [[P && P.loot, false], [P && P.cellar && P.cellar.loot, true]]) {
        for (const k in loot || {}) {
          if (!loot[k].heir) continue;
          const [lx, ly] = k.split(',').map(Number), i = (b.y + ly) * WW + b.x + lx;
          W.searched.delete(cel ? -(i + 1) : i);
        }
      }
    }
  },
};
