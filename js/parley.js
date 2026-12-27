'use strict';
/* ==========================================================
   FRONTIER'S END — toplantılar (G nesnesine eklenir)
   Baş başa: patron bir otelin ya da saloonun masasında bekler, karşısına
   oturursun. Konuyu sen açarsın (ateşkes, fiyat, satın alma, ortak iş,
   ucuz mal, gözdağı); dilediğini almak için övgü, hesap, içtenlik ya da
   baskıdan birini seçersin. Hangisinin işlediği huyuna bağlıdır
   (MAG_MOD). Sabrı biterse kalkar gider.
   Baronlar Masası: üç dört patron, iki önerge. Herkes oyunu söyler, sen
   birine kulis yapabilir, sonra oy verirsin; geçen önerge uygulanır.
   Kayıt: G.meet { k 'one'|'table', who, b yapı anahtarı, at saat }
   ========================================================== */
const PAR = { EARLY: 50, LATE: 130, WARN: 180, SEE: 700 };
/* huya göre patronun sözleri */
const PAR_SAY = {
  open: () => ({ proud: [Tr('Oturun. Kahveyi söyledim, fiyatını sormayın.'), Tr('Dakikmişsiniz. İlk şaşkınlığım bu olsun.')], cold: [Tr('Yirmi dakikam var. On dokuz.'), Tr('Defterim açık. Başlayalım.')], warm: [Tr('Gel gel, otur! Aç mısın? Aç duruyorsun.'), Tr('Yüzünü görmek güzel. Mektupların seni kısa göstermiş.')], sly: [Tr('Sırtım duvarda, kusura bakmayın. Alışkanlık.'), Tr('Sizi takip eden oldu mu? Şaka. Oldu mu?')], hot: [Tr('Geç otur! Lafı uzatanı sevmem.'), Tr('Demek sensin. Daha iri beklemiştim.')], old: [Tr('Yavaş otur, sandalye de benim yaşımda.'), Tr('Acelen varsa kalkabilirsin. Yoksa anlatayım.')] }),
  yes: () => ({ proud: [Tr('Bunu bir lütuf olarak kabul ediyorum. Yazın.'), Tr('Peki. Ama fikir benimdi, öyle anlatın.')], cold: [Tr('Rakamlar tutuyor. Kabul.'), Tr('İtirazım kalmadı. İmza?')], warm: [Tr('Tamam be, oldu bu iş! Ver elini.'), Tr('İçime sindi. Olsun.')], sly: [Tr('Güzel. Çok güzel. Fazla güzel. Neyse, tamam.'), Tr('Anlaştık. Kimse duymasın, ben de unutayım.')], hot: [Tr('Oldu! Tükürüp el sıkışıyor muyuz?'), Tr('Hah! İşte böyle konuş!')], old: [Tr('Peki evlat. Sözüm söz.'), Tr('Bunu yirmi yıl önce yapmalıydım. Yaz.')] }),
  half: () => ({ proud: [Tr('Belki. Ama bunun bir bedeli var.')], cold: [Tr('Yarısına kadar haklısınız. Öteki yarısı için ödersiniz.')], warm: [Tr('Seni kırmak istemem ama bizim de çorbamız kaynasın.')], sly: [Tr('Neredeyse ikna oldum. Neredeyse.')], hot: [Tr('Hmm. Ucundan tutarım. Ucu paralı.')], old: [Tr('Olur olmasına. Ama bedava olan şey çabuk bozulur.')] }),
  no: () => ({ proud: [Tr('Benimle böyle konuşan son kişi şimdi elma satıyor.'), Tr('Hayır. Bunu bir kere söylerim.')], cold: [Tr('Bu cümlede hiç sayı yoktu.'), Tr('Olmaz. Devam edin.')], warm: [Tr('Yapma şimdi. Olmaz öyle.'), Tr('Gönlüm razı değil.')], sly: [Tr('Güzel denemeydi.'), Tr('Bunu ben de başkasına söylüyorum. O da inanmıyor.')], hot: [Tr('Hayır! Hem de iki kere!'), Tr('Masayı devirmeme az kaldı.')], old: [Tr('Bu numarayı babana da yapmışlardır.'), Tr('Yok. Kahveni iç.')] }),
  gone: () => ({ proud: [Tr('Bu masada işim bitti. Hesabı siz ödeyin.')], cold: [Tr('Zaman doldu.')], warm: [Tr('Bugün olmayacak bu. Kalkayım ben, kalbimiz kırılmasın.')], sly: [Tr('Arka kapı neredeydi? Tamam, biliyorum.')], hot: [Tr('Yeter! Gidiyorum!')], old: [Tr('Yoruldum. Torunlar bekler.')] }),
  bye: () => ({ proud: [Tr('Fena değildi. Bunu herkese söylemem.'), Tr('Bir dahakine yeri yine ben seçerim.')], cold: [Tr('Verimliydi.'), Tr('On dokuz dakika. Teşekkürler.')], warm: [Tr('Yine gel. Bu sefer yemek de ye.'), Tr('İçim rahatladı valla. Güle güle.')], sly: [Tr('Hiç görüşmedik.'), Tr('Önce siz çıkın. Ben beş dakika sonra.')], hot: [Tr('İyi laf ettin. Az laf ettin. Güzel.'), Tr('Hadi eyvallah!')], old: [Tr('Kalkarken elini ver. Dizim, biliyorsun.'), Tr('Gençken böyle otururduk. İyi geldi.')] }),
  buy: () => ({ proud: [Tr('Değerini biliyorum. Siz de öğreneceksiniz.')], cold: [Tr('Satılmayan şey yoktur. Rakam söyleyin.')], warm: [Tr('Orada çok emeğim var. Gönlümü et, konuşalım.')], sly: [Tr('Satmam. Belki satarım. Sizden çıkan ilk rakam nedir?')], hot: [Tr('Satacak göz var mı bende! Yani, var. Söyle.')], old: [Tr('Bir gün birine kalacak. Sana mı kalsın?')] }),
  truce: () => ({ proud: [Tr('Ateşkesi kazanan ister. Siz mi istiyorsunuz?')], cold: [Tr('Son yangın bana dört yüz dolara patladı. Dinliyorum.')], warm: [Tr('Oh. Bunu ben de istiyordum, söyleyemedim.')], sly: [Tr('Ateş mi? Ne ateşi? Peki, konuşalım.')], hot: [Tr('Önce sen başlattın! Ya da ben. Hatırlamıyorum.')], old: [Tr('Kavga gençlerin kumarı. Kasa hep kazanır.')] }),
  pact: () => ({ proud: [Tr('Fiyatı ben koyarım, siz uyarsınız. Güzel anlaşma.')], cold: [Tr('Yüzde sekiz. İkimize de. Kanun kitabını okudunuz mu?')], warm: [Tr('Müşteriye ayıp olmasın da. Çok kaçırmayız, değil mi?')], sly: [Tr('Bu konuşma hiç olmadı. Kaç yapalım?')], hot: [Tr('Fiyat savaşı eğlenceliydi. Ama pahalı eğlenceydi.')], old: [Tr('Biz buna eskiden centilmenlik derdik. Şimdi suç diyorlar.')] }),
  supply: () => ({ proud: [Tr('Depom sizinkinin üç katı. Evet, fazlası var.')], cold: [Tr('Raf maliyetim yüksek. Sizinki düşük. İlginç.')], warm: [Tr('Mal çürüyeceğine sende satılsın, değil mi?')], sly: [Tr('Araba devrildi diye düşünün. Devrilmedi.')], hot: [Tr('Al götür, yer açılsın!')], old: [Tr('Stok, tembel paradır. Yürüsün biraz.')] }),
  jv: () => ({ proud: [Tr('Yanımda adınız geçecekse yatırımınız da geçsin.')], cold: [Tr('Bir tablom var. Çoğu satırı artı.')], warm: [Tr('Batarsak beraber güleriz. Yani ağlarız. Sonra güleriz.')], sly: [Tr('Bir iş var. Adını söyleyince değeri düşüyor.')], hot: [Tr('Ya köşe döneriz ya duvara! Var mısın?')], old: [Tr('Otuz yıl önce kaçırdığım bir iş vardı. Geri geldi.')] }),
};
/* oyuncunun yaklaşımları: kind → söz çeşitleri */
const PAR_ME = {
  ov: () => [Tr('"Bu işi sizden iyi bilen yok. Herkes öyle diyor."'), Tr('"Ben daha çıraktım, sizin adınız tabeladaydı."'), Tr('"Dürüst olayım: size özeniyorum."'), Tr('"Bu kasabada tek büyük isim var, o da masanın karşısında."')],
  hes: () => [Tr('"Hesabı getirdim. Üç satır. Okur musunuz?"'), Tr('"Geçen ayki zararınızla benimkini toplayalım."'), Tr('"Şöyle bölersek ikimiz de öne geçiyoruz."'), Tr('"Rakam konuşsun, biz susalım."')],
  dost: () => [Tr('"Yoruldum. Siz de yoruldunuz. Uzatmayalım."'), Tr('"Açık konuşacağım, siz de kızmayın."'), Tr('"Babam olsa bu masada ne derdi, onu düşünüyorum."'), Tr('"Size güvenmek istiyorum. Yardım edin."')],
  sert: () => [Tr('"Bu son teklifim. Sonra konuşma biter."'), Tr('"Olmazsa başka türlü de olur. Biliyorsunuz."'), Tr('"Bekleyecek vaktim yok. Sizin de olmayacak."'), Tr('(Elini masaya vur.)')],
};
/* havadan sudan: patronun anlattıkları */
const PAR_TALE = {
  thorne: () => [Tr('İlk paramı bir ata yatırdım. At kaçtı. Param da peşinden. O gün petrole başladım, petrol kaçmaz.'), Tr('Silindir şapkamı kurşun deldi, bir kere. Şapkacıya on dolar verdim, deliği büyüttü.')],
  voss: () => [Tr('Babam sayıları sevmezdi, bana bıraktı. Çocukken oyuncağım abaküstü. Üzülmeyin, güzeldi.'), Tr('Kahveyi şekersiz içerim. Şekerin faydasını hesapladım, sıfır çıktı.')],
  tull: () => [Tr('Üç kule var ya, üç kızımın adını taşır. En küçüğü en çok gürültü yapıyor. Kule de öyle.'), Tr('Bir keresinde şeriften kaçarken şerifin evine saklandım. Karısı turta verdi. O gün bugündür turta severim.')],
  vane: () => [Tr('Size anlatacağım hikâyenin yarısı yalan. Hangi yarısı, onu da söylemem.'), Tr('Gençken aynı atı üç kişiye sattım. Dördüncüsü at çıktı. Neyse, uzun hikâye.')],
  renshaw: () => [Tr('Bir kuyuya yumruk attım, petrol çıktı. Elim de kırıldı ama değdi.'), Tr('Annem "bağırma" derdi. Bağırarak söylerdi.')],
  finch: () => [Tr('Yetmiş dörtte bir kış oldu, ineği salona aldık. İnek yaza kadar çıkmadı.'), Tr('Karımla bir sondajda tanıştık. İkimiz de su arıyorduk. Kırk yıl oldu, hâlâ bulamadık.')],
  quill: () => [Tr('Un çuvalına düşmüştüm çocukken. Herkes hayalet sandı, üç gün konuşuldu.'), Tr('Dükkânda en çok satan şey laf. Bedava ama yanında fasulye alıyorlar.')],
  devereux: () => [Tr('Şarabın iyisi yalan söyletir, kötüsü doğruyu. O yüzden ikisini de satarım.'), Tr('Bir gece kumarda saloonu kaybettim. Sabah geri kazandım. Aradaki altı saat hayatımın en hafif gecesiydi.')],
  latch: () => [Tr('Kızlarıma üç şey öğrettim: dikiş, defter, bir de susmak. Üçüncüsü tutmadı.'), Tr('Bir gömlekten adamı okurum. Sizinki dün geceden kalma.')],
  hammond: () => [Tr('Örs düştü ayağıma. Örse kızdım. Hâlâ konuşmuyoruz.'), Tr('Nal çakarken at bana bir kere tekme attı. Haklıydı.')],
  holt: () => [Tr('Bir meşe vardı, kesemedim. Dedemin salıncağı asılıydı. Yolu etrafından dolaştırdık, on dolara patladı.'), Tr('Ormanda kaybolunca yapılacak şey: otur. Orman seni bulur.')],
  ames: () => [Tr('Otelimde bir kont kaldı. Sahte çıktı. En iyi müşterimdi, bahşişi gerçekti.'), Tr('Her odanın yastığını ben denerim. Uykusuzluğum dillere destan, kimse sebebini bilmez.')],
  sloane: () => [Tr('Çocukken kumbaram vardı. Kardeşime faizle verdim. Hâlâ borçlu.'), Tr('Kasa dairesinde uyuduğum söylenir. Doğru değil. Yanında uyurum.')],
};
/* Baronlar Masası: önergeler. lean: huya göre eğilim; w: ek ilgi (id → puan); m: kişi başı ödenecek; ap: geçince */
const MOTIONS = {
  varil: { x: () => Tr('Varilin fiyatı ayıp denecek kadar düşük. Kuyuları bir hafta kısalım, dünya bizi özlesin.'), if: () => G.year >= OIL.year, lean: { proud: 20, cold: 15, warm: -15, sly: 25, hot: 0, old: -10 }, oil: 25, ap: () => { const O_ = G.tycoon.oil; O_.mk = Math.min(SAB.TOP, O_.mk + 0.25); return Tr('Petrolün fiyatı yükseldi.'); } },
  ates: { x: () => Tr('Yangınlardan bıktık. Bu masadaki kimse, bu masadaki kimsenin malına dokunmasın.'), lean: { proud: 5, cold: 20, warm: 30, sly: -20, hot: -15, old: 25 }, oil: 10, ap: (M) => { for (const id of M.who) G.dealTruce(id, 1); return Tr('Masadaki herkesle ateşkes.'); } },
  bolge: { x: () => Tr('Kasabaları kâğıt üstünde paylaşalım. Kimse kimsenin kapısında indirim yapmasın.'), lean: { proud: 15, cold: 20, warm: -5, sly: 15, hot: -20, old: 5 }, ap: () => { G.dealD().calm = Math.max(G.day, G.dealD().calm) + DEAL.CALM; return Tr('Bir süre fiyat savaşı yok.'); } },
  okul: { m: 60, x: () => Tr`Adımızı kötüye çıkaran gazete okulsuz çocukları yazmış. Adam başı ${fmtMoney(60)}, bir okul kanadı. Kapısına da isimlerimiz.`, lean: { proud: 25, cold: -20, warm: 35, sly: 0, hot: 5, old: 20 }, ap: () => { G.addHonor(7); G.fameUp(8); return Tr('Okulun yeni kanadında adın yazıyor.'); } },
  vali: { m: 100, x: () => Tr`Vali yemeği sever, bizim yemeğimizi daha çok sever. Adam başı ${fmtMoney(100)}. Tatlı niyetine yasalar.`, lean: { proud: 20, cold: 5, warm: -20, sly: 30, hot: -10, old: 0 }, ap: () => { G.dealD().gov = G.day + DEAL.GOV; return Tr('Valinin kapısı bir süre sana açık.'); } },
  toptan: { x: () => Tr('Toptancılar bizi tek tek soyuyor. Beraber alalım, bir de biz soyalım.'), lean: { proud: -5, cold: 30, warm: 15, sly: 10, hot: 5, old: 10 }, ap: () => { G.dealD().supply = Math.max(G.day, G.dealD().supply) + DEAL.SUPPLY; return Tr('Toptan mal bir süre ucuz.'); } },
  esnaf: { x: () => Tr('Küçük esnaf ayağımıza dolanıyor. Bir ay zararına satalım, dükkânları ucuza düşer.'), lean: { proud: 15, cold: 15, warm: -40, sly: 25, hot: 10, old: -25 }, ap: () => { const L = G.world.buildings.filter(b => b.town && G.bizOfferable(b)); for (let k = 0; k < 3 && L.length; k++) G.tycoon.dist[G.bKey(L.splice(Math.floor(Math.random() * L.length), 1)[0])] = { y: G.year }; G.secDirty(); G.addHonor(-6); return Tr('Üç dükkân ucuza satılığa çıktı.'); } },
  gazete: { m: 40, x: () => Tr`Ova Gazetesi fazla meraklı. Adam başı ${fmtMoney(40)} ilan verelim. İlan veren, haber olmaz.`, lean: { proud: 10, cold: 5, warm: -15, sly: 30, hot: 0, old: -10 }, ap: () => { G.sabD().heat = Math.max(0, G.sabD().heat - 45); G.addHonor(-1); return Tr('Gazete sorularını bıraktı.'); } },
  senlik: { m: 30, x: () => Tr`Halk bizi sevmiyor. Bir şenlik verelim: bira, keman, bir de sırık. Adam başı ${fmtMoney(30)}.`, lean: { proud: 5, cold: -25, warm: 35, sly: 0, hot: 30, old: 15 }, ap: (M) => { G.addHonor(3); G.fameUp(5); for (const id of M.who) G.magRel(id, 4); return Tr('Şenlik günlerce konuşuldu.'); } },
  dogu: { m: 80, x: () => Tr`Doğudan büyük bir şirket geliyor. Bizi tek lokmada yutar. Adam başı ${fmtMoney(80)}, arsaları önce biz kapatalım.`, lean: { proud: 20, cold: 15, warm: 5, sly: -10, hot: 25, old: 10 }, ap: () => { G.dealD().calm = Math.max(G.day, G.dealD().calm) + DEAL.CALM; for (const id of G.magList()) G.magRel(id, 3); return Tr('Doğulular geri döndü.'); }, no: () => { for (const z of G.biz) if (!z.site && chance(0.5)) z.ev.push({ k: 'rival', until: G.bday + 4, d: G.bday }); return Tr('Doğulu şirket geldi, fiyatları kırdı.'); } },
};
const MOT_AYE = () => ({ proud: Tr('Evet. Zaten aklımdaydı.'), cold: Tr('Artısı eksisinden çok. Evet.'), warm: Tr('Benden evet.'), sly: Tr('Evet diyelim. Şimdilik.'), hot: Tr('Evet! Geç bile kaldık!'), old: Tr('Olur. Evet.') });
const MOT_NAY = () => ({ proud: Tr('Hayır. Bana yakışmaz.'), cold: Tr('Hesabı tutmuyor. Hayır.'), warm: Tr('İçim almıyor. Hayır.'), sly: Tr('Hayır. Sebebini sormayın.'), hot: Tr('Hayır! Kim yazdı bunu?'), old: Tr('Hayır. Denedik, olmadı.') });
const TABLE_IN = () => [Tr('Kapıyı kapatın. İki konu var, sonra yemek.'), Tr('Herkes burada mı? Güzel. Kimse kimseye ateş etmesin, halı yeni.'), Tr('Hoş geldiniz. Tabancalar masanın altında kalsın, ayaklar da.')];
const TABLE_OUT = () => [Tr('Konular bitti. Kim kazandı bilmiyorum ama yemek soğudu.'), Tr('Dağılalım. Teker teker, kapıda yığılmayın.'), Tr('Tutanağı yakıyorum. Afiyet olsun.')];

const ParleySystems = {
  saveMeet() { const M = this.meet; return M ? { k: M.k, who: M.who, b: M.b, at: M.at, told: M.told } : null; },
  loadMeet(d) { this.meet = d && Array.isArray(d.who) && d.who.every(id => MAGNATES[id]) && isFinite(d.at) ? Object.assign({}, d) : null; },

  /* ---------------- anlaşmalar ---------------- */
  /* bu sektörde işin var mı */
  magHas(id) { const m = MAGNATES[id]; return m.oil !== undefined ? this.tycoon.oil.f.some(f => f.own === 'p') : this.biz.some(z => !z.site && this.secOf(z.type) === m.sec); },
  dealTruce(id, quiet) { this.dealD().truce[id] = this.day + DEAL.TRUCE; const D = this.sabD(), m = MAGNATES[id]; if (m.oil !== undefined) D.rev = D.rev.filter(v => v.c !== m.oil); if (!quiet) UI.toast(Tr('Ateşkes'), Tr`${MAGNATES[id].n}: ${DEAL.TRUCE} gün kimse kimsenin malına dokunmaz.`, 'ok'); },
  dealPact(k, n = DEAL.PACT) { this.dealD().pact[k] = this.day + n; UI.toast(Tr('Fiyat Anlaşması'), Tr`${SECTORS[k].n}: ${n} gün, gelirin artar.`, 'ok'); },
  dealSupply(n = DEAL.SUPPLY) { const D = this.dealD(); D.supply = Math.max(this.day, D.supply) + n; UI.toast(Tr('Ucuz Mal'), Tr`${n} gün toptan mal ${this.pct(1 - DEAL.SUPPLYX)} ucuz.`, 'ok'); },
  jvSum() { return clamp(Math.round(this.netWorth() * 0.05 / 10) * 10, 40, 1500); },
  /* ortak iş: tutarsa kazandırır; kurnaz patronda risk, dost patronda güven çoktur */
  dealJv(id, a) { const r = this.magR(id), sly = MAGNATES[id].tr === 'sly', ok = chance(clamp(0.62 + r / 250 - (sly ? 0.12 : 0), 0.3, 0.88)); this.dealD().jv.push({ id, m: a, x: ok ? rnd(1.25, sly ? 2.1 : 1.75) : rnd(0.1, 0.6), t: this.day + rndi(5, 9) }); UI.feed(Tr`🤝 Ortak işe ${fmtMoney(a)} koydun. Haberi mektupla gelir.`); },
  /* pazarlık konusu olan mal: petrolcünün sahası, ötekinin bir dükkânı */
  parGood(id) {
    const m = MAGNATES[id]; if (m.oil !== undefined) { const i = this.tycoon.oil.f.findIndex(f => f.own === m.oil); return i < 0 || this.year < OIL.year ? null : { oil: i, n: Tr`${this.oilTown(i).n} yakınındaki saha`, p: this.oilOfferPrice(i) }; }
    const L = this.world.buildings.filter(b => b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable(b)); if (!L.length) return null; const P = this.player, b = L.sort((a, c) => dist2(a.door.x, a.door.y, P.x, P.y) - dist2(c.door.x, c.door.y, P.x, P.y))[0]; return { b, n: `${b.name}, ${this.bizTown(b.town).n}`, p: this.bizOfferPrice(b) };
  },
  parBuy(q, pr) {
    if (q.oil !== undefined) { const f = this.tycoon.oil.f[q.oil], c = f.own; if (!this.spend(pr)) return false; Object.assign(f, { own: 'p', known: true, since: this.day, hurt: 0 }); delete this.tycoon.dist['o' + q.oil]; this.ecoLog('sahaal', this.oilTown(q.oil), { c }); this.secDirty(); this.oilApply(q.oil); this.ecoCheck(); Audio_.ui('cash'); UI.toast(Tr('Petrol Sahası'), Tr('Arazinin tapusu artık senin.'), 'ok'); return true; }
    if (this.player.money < pr) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return false; } return this.buyBiz(q.b, pr);
  },

  /* ---------------- randevu ---------------- */
  /* yapının içindeki masa: { cx, cy, s: [oyuncunun yeri, patronun yeri] } */
  meetTable(b) {
    if (!b || b.shut || b.burnt || !b.enter) return null; if (b._mt && b._mt.n === (b.plan ? 1 : 0)) return b._mt.q; const W = this.world; let q = null;
    for (let y = b.y + 1; y < b.y + b.h - 1 && !q; y++) for (let x = b.x + 2; x < b.x + b.w - 2; x++) {
      const o = W.obj[y * WW + x]; if (o !== O.TABLE && o !== O.CARDTABLE || W.obj[y * WW + x - 1] || W.obj[y * WW + x + 1]) continue; const lx = x - b.x; if ([lx - 1, lx + 1].includes(b.w >> 1) && y - b.y >= b.h - 3) continue; const cx = x * TS + 8, cy = y * TS + 8; if (W.blocked(cx - 26, cy, 3) && W.blocked(cx + 26, cy, 3)) continue; q = { cx, cy, s: [[cx - 11, cy, 0], [cx + 11, cy, Math.PI]] }; break;
    }
    b._mt = { n: b.plan ? 1 : 0, q }; return q;
  },
  /* toplantının yeri: masa için kulüp (üyeysen) ya da büyük otel; baş başa patronun kasabası */
  meetPlace(who, table) {
    const W = this.world, ok = (b) => b.town && !b.def.lock && this.meetTable(b), T = (id) => W.towns.find(t => t.id === id);
    if (table && this.club) { const c = W.buildings.find(b => b.type === 'club' && this.meetTable(b)); if (c) return c; }
    const L = [T(table ? 'stclement' : MAGNATES[who[0]].town), ...W.towns].filter(t => t && !t.ghost); for (const t of L) for (const ty of ['hotel', 'saloon', 'cantina', 'bakery']) { const b = t.buildings.find(q => q.type === ty && ok(q)); if (b) return b; } return null;
  },
  meetB() { return this.meet ? this.bByKey(this.meet.b) : null; },
  meetHour(at) { const h = this.hour + (at - this.clock) / 60, x = ((h % 24) + 24) % 24; return String(Math.floor(x + 0.01)).padStart(2, '0') + ':00'; },
  meetDay(at) { const n = Math.floor((this.hour * 60 + at - this.clock) / 1440); return n <= 0 ? Tr('bugün') : n === 1 ? Tr('yarın') : Tr`${n} gün sonra`; },
  meetWhen() { const b = this.meetB(), M = this.meet; return { b: b ? `${b.name}, ${this.bizTown(b.town).n}` : '', h: Tr`${this.meetDay(M.at)} saat ${this.meetHour(M.at)}` }; },
  meetSet(o) {
    if (this.meet) { UI.feed(Tr('Zaten bir randevun var.'), 'warn'); return false; } const table = o.k === 'table', b = this.meetPlace(o.who, table); if (!b) { UI.feed(Tr('Uygun bir masa bulunamadı.'), 'warn'); return false; }
    const h = table ? 20 : pick([13, 16, 18]), wait = ((h - this.hour + 24) % 24) * 60, far = dist(this.player.x, this.player.y, b.door.x, b.door.y) > 4000; this.meet = { k: o.k, who: o.who, b: this.bKey(b), at: Math.round(this.clock + wait + (wait < 300 || far ? 1440 : 0)), told: 0 };
    const w = this.meetWhen(); UI.toast(table ? Tr('Baronlar Masası') : Tr`Randevu: ${MAGNATES[o.who[0]].n}`, `${w.b} · ${w.h}`, 'ok'); if (!this.waypoint) this.setWaypoint(b.door.x, b.door.y, Tr('Toplantı')); return true;
  },
  meetDrop() { const M = this.meet; if (!M) return; for (const id of M.who) this.magRel(id, -6); this.meetClear(); UI.feed(Tr('Toplantıyı iptal ettin.')); },
  meetClear() { const M = this.meet; if (M && M.L) for (const e of M.L) { if (e.dead || e.bound || e.hostile) { e.keep = false; continue; } e.leaveT = this.t; } if (M && M.L) this._meetGone = (this._meetGone || []).concat(M.L); this.meet = null; if (this.waypoint && this.waypoint.n === Tr('Toplantı')) this.setWaypoint(null); },
  /* masaya davet edilecekler: tanıdığın, düşman olmayanlar */
  tableGuests() { const L = this.magList().filter(id => this.magS(id).met && this.magR(id) > -60 && !this.magS(id).dead), out = []; while (L.length && out.length < 4) { const i = Math.floor(Math.random() * L.length); out.push(L.splice(i, 1)[0]); } return out.sort((a, b) => (MAGNATES[b].tr === 'old') - (MAGNATES[a].tr === 'old')); },
  /* saniyede bir (mailTick) */
  meetTick() {
    if (this._meetGone) { this._meetGone = this._meetGone.filter(e => { if (e.remove || e.dead || e.bound) return false; const out = this.t - e.leaveT; if (out > 5 && (!this.onScreen(e.x, e.y, 20) || this.world.indoorPx(e.x, e.y) && !this.insideB) || out > 25) { e.remove = true; return false; } return true; }); if (!this._meetGone.length) this._meetGone = null; }
    const M = this.meet; if (!M || M.on) return; const b = this.meetB(), left = M.at - this.clock, P = this.player; if (!b || !this.meetTable(b)) { this.meetClear(); return; }
    if (left < PAR.WARN && left > 0 && !M.told) { M.told = 1; const w = this.meetWhen(); UI.feed(Tr`⏰ Toplantı yaklaşıyor: ${w.b}, ${w.h}.`); }
    if (left < -PAR.LATE) { const id = M.who[0]; for (const q of M.who) this.magRel(q, -10); this.meetClear(); this.mailPut('m_wait', { m: id }, { delay: 200 }); UI.feed(Tr('Toplantıyı kaçırdın.'), 'warn'); return; }
    if (left < PAR.EARLY && !M.L && (this.insideB === b || dist2(P.x, P.y, b.door.x, b.door.y) < PAR.SEE ** 2)) this.meetSpawn(M, b);
    if (M.L) { const bad = M.L.find(e => e.dead || e.hostile || e.bound); if (bad) { for (const id of M.who) this.magRel(id, -40); this.meetClear(); } }
  },
  meetSpawn(M, b) {
    const T = this.meetTable(b), W = this.world, Q = T.s.slice(), side = [[-13, -20], [13, -20], [0, 21], [-16, 21], [16, 21], [-34, -10], [34, -10]]; if (W.blocked(T.cx - 26, T.cy, 3)) Q.reverse(); M.me = Q[0]; M.t = T; M.L = [];
    M.who.forEach((id, i) => { let p = Q[1], sit = i === 0; if (!sit) { const s = side.find(q => !q.u && !W.blocked(T.cx + q[0], T.cy + q[1], 3.4) && W.buildingAtPx(T.cx + q[0], T.cy + q[1]) === b); if (s) { s.u = 1; p = [T.cx + s[0], T.cy + s[1], Math.atan2(-s[1], -s[0])]; } else p = [T.cx + 24 * (i % 2 ? 1 : -1), T.cy - 24, Math.PI / 2]; } const e = new NPC(p[0], p[1], 'stranger', { state: sit ? 'sit' : 'static', look: this.magLook(id), name: MAGNATES[id].n, sex: MAGNATES[id].sex, money: rnd(20, 60) }); e.weapon = null; e.keep = true; e.mag = id; e.ang = p[2]; e.home = { x: p[0], y: p[1], r: 4 }; this.addEnt(e); M.L.push(e); });
  },
  /* patrona ya da masaya yaklaşınca */
  meetScan(add) { const M = this.meet; if (!M || !M.L || M.on || this.tk) return; const e = M.L[0]; add(M.t.cx, M.t.cy, M.k === 'table' ? Tr('Baronlar Masası') : MAGNATES[M.who[0]].n, [{ n: Tr('Masaya Otur'), fn: () => this.meetSit() }], 44); },
  meetSit() {
    const M = this.meet, P = this.player; if (!M || !M.L || M.on) return false; if (P.masked) { UI.feed(Tr('Maskeyle toplantıya oturulmaz.'), 'warn'); return false; } if (this.law.level > 0) return false; if (P.weapon !== 'fists') P.weapon = 'fists';
    M.on = 1; M.told = 1; M.sit = this.restSit({ x: M.me[0], y: M.me[1], ang: M.me[2], chair: true }); return M.k === 'table' ? this.tabStart(M) : this.parStart(M);
  },
  meetEnd(ok) { const M = this.meet; if (!M) return; if (M.sit) this.restStand(M.sit); if (ok) { for (const id of M.who) { const s = this.magS(id); s.no = (s.no || 0) + 1; s.met = 1; } this.stat('meetings', 1); this.fameUp(M.k === 'table' ? 3 : 1); } this.meetClear(); },
  /* patron öldü (js/systems.js onNpcKill): işi dağılır, ötekiler seni unutmaz */
  magDied(e) { const id = e.mag, m = MAGNATES[id]; if (!m) return; this.magS(id).dead = this.day; for (const o of this.magList()) if (o !== id) this.magRel(o, -22); if (m.oil !== undefined) { for (const f of this.tycoon.oil.f) if (f.own === m.oil) f.hurt = SAB.QUIT + 20; } else this.magYield(id); UI.toast(Tr`${m.n} Öldü`, Tr`${this.magCo(id)} başsız kaldı. Öteki patronlar bunu konuşuyor.`, 'warn'); },

  /* ---------------- baş başa ---------------- */
  parLine(k, id) { const L = PAR_SAY[k]()[MAGNATES[id].tr]; return pick(L); },
  parStart(M) {
    const id = M.who[0], S = M.S = { id, mood: clamp(46 + this.magR(id) * 0.45, 6, 94), pat: 3, used: {}, chat: 0, won: 0 };
    return this.taleTalk('toplanti', { e: M.L[0], far: true, names: { M: MAGNATES[id].n }, nodes: [['M', this.parLine('open', id)], () => this.parMenu(S)], done() { this.meetEnd(true); }, fail() { this.meetEnd(false); } });
  },
  parQ(...L) { if (this.tk) this.tk.q.unshift(...L); },
  parMenu(S) {
    const id = S.id, m = MAGNATES[id], A = [], add = (k, t, f) => { if (!S.used[k]) A.push({ t, k, go: [() => { S.used[k] = 1; f(); }] }); };
    if (S.pat <= 0) { this.magRel(id, -4); return this.parQ(['M', this.parLine('gone', id)]); }
    if (m.oil !== undefined && !this.truceOn(id)) add('truce', Tr('"Birbirimizi yakmayı bırakalım."'), () => this.parTopic(S, 'truce'));
    if (this.magHas(id) && !this.pactOn(this.secKey(id))) add('pact', Tr('"Fiyatları konuşalım."'), () => this.parTopic(S, 'pact'));
    const q = this.parGood(id); if (q) add('buy', Tr`"${q.n}. Bana satın."`, () => this.parTopic(S, 'buy', q));
    if (this.biz.some(z => !z.site)) add('supply', Tr('"Deponda fazla mal var diyorlar."'), () => this.parTopic(S, 'supply'));
    if (this.player.money + this.bank >= 40) add('jv', Tr('"Beraber bir işe girelim."'), () => this.parTopic(S, 'jv'));
    const L = A.slice(0, 3); if (A.length > 3) { const r = A.slice(3); L.push(pick(r)); }
    if (S.chat < 2) L.push({ t: S.chat ? Tr('"Anlatın, dinliyorum."') : Tr('"İşten önce, nasılsınız?"'), k: 'chat', go: [() => { const T = PAR_TALE[id](), x = T[((this.magS(id).tl || 0) + S.chat) % T.length]; S.chat++; this.magS(id).tl = (this.magS(id).tl || 0) + 1; S.mood = clamp(S.mood + (m.tr === 'cold' ? 3 : S.chat === 1 ? 10 : 5), 0, 100); this.magRel(id, m.tr === 'cold' ? 0.5 : 2); this.parQ(['M', x], () => this.parMenu(S)); }] });
    if (!S.used.threat) L.push({ t: Tr('"Bir de şunu bilin: sabrım az."'), k: 'threat', go: [() => { S.used.threat = 1; this.parThreat(S); }] });
    L.push({ t: Tr('(Kalk.)'), k: 'bye', go: [() => { this.magRel(id, 2 + S.won * 2); this.parQ(['M', this.parLine('bye', id)]); }] }); this.parQ({ ask: L.slice(-6) });
  },
  /* bir konu: patron söze girer, oyuncu yaklaşımını seçer */
  parTopic(S, k, q) {
    const id = S.id, K = ['ov', 'hes', 'dost', 'sert'].sort(() => Math.random() - 0.5).slice(0, 3); this.parQ(['M', this.parLine(k, id)], { ask: [...K.map(w => ({ t: pick(PAR_ME[w]()), k: w, go: [() => this.parTry(S, k, w, q)] })), { t: Tr('(Vazgeç.)'), k: 'x', go: [() => this.parMenu(S)] }] });
  },
  parScore(S, w, hard) { return S.mood + MAG_MOD[MAGNATES[S.id].tr][w] * 1.15 + this.skill('charisma') * 2 + this.influence() / 9 + rnd(-13, 13) - hard; },
  parTry(S, k, w, q) {
    const id = S.id, v = this.parScore(S, w, { truce: 4, pact: 10, buy: 16, supply: 4, jv: 0 }[k]), full = v >= 60, half = !full && v >= 42; S.mood = clamp(S.mood + (full ? 6 : half ? 1 : -7), 0, 100);
    if (!full && !half) { S.pat--; delete S.used[k]; this.magRel(id, -1.5); return this.parQ(['M', this.parLine('no', id)], () => this.parMenu(S)); }
    const back = () => this.parMenu(S), win = () => { S.won++; this.magRel(id, 4); }, pay = (m, f) => ({ t: Tr`Öde (${fmtMoney(m)})`, k: 'pay', go: [() => { if (this.sabTake(m)) { Audio_.ui('cash'); f(); win(); } else UI.feed(Tr('Yeterli paran yok.'), 'warn'); back(); }] }), no = { t: Tr('(Vazgeç.)'), k: 'x', go: [back] };
    const line = ['M', this.parLine(full ? 'yes' : 'half', id)], cost = clamp(Math.round(this.netWorth() * 0.015 / 5) * 5, 15, 400);
    if (k === 'buy') { const pr = Math.round(q.p * (full ? 0.62 : 0.84) / 5) * 5; return this.parQ(line, ['M', Tr`${fmtMoney(pr)}. Son rakam bu.`], { ask: [{ t: Tr`Satın Al (${fmtMoney(pr)})`, k: 'ok', go: [() => { if (this.parBuy(q, pr)) win(); back(); }] }, no] }); }
    if (k === 'jv') { const a = this.jvSum(); return this.parQ(line, { ask: [a, Math.round(a / 20) * 10].filter((x, i, L) => x >= 20 && L.indexOf(x) === i).map(x => ({ t: Tr`${fmtMoney(x)} Koy`, k: 'jv' + x, go: [() => { if (this.sabTake(x)) { this.dealJv(id, x); win(); } else UI.feed(Tr('Yeterli paran yok.'), 'warn'); back(); }] })).concat(no) }); }
    const f = { truce: () => this.dealTruce(id), pact: () => this.dealPact(this.secKey(id)), supply: () => this.dealSupply() }[k]; if (full) return this.parQ(line, () => { f(); win(); back(); }); return this.parQ(line, { ask: [pay(cost, f), no] });
  },
  parThreat(S) {
    const id = S.id, v = this.parScore(S, 'sert', 22) + this.influence() / 6; this.addHonor(-1);
    if (v >= 60) { this.magYield(id); this.magRel(id, -14); S.mood = clamp(S.mood - 15, 0, 100); return this.parQ(['M', { proud: Tr('Sesinizi alçaltın. Tamam. Alçaltın yeter.'), cold: Tr('Anlaşıldı. Bir dükkân eksik, bir dert eksik.'), warm: Tr('Böyle konuşacağını hiç düşünmemiştim. Peki.'), sly: Tr('Ha şöyle. Demek böyle biriydiniz. Not aldım.'), hot: Tr('Hah! Sevdim. Sevmedim. Tamam be, çekiliyorum.'), old: Tr('Kavga edecek yaşta değilim. Al, senin olsun.') }[MAGNATES[id].tr]], () => { UI.feed(Tr`${MAGNATES[id].n} geri adım attı.`); this.parMenu(S); }); }
    this.magRel(id, -20); S.pat = 0; if (MAGNATES[id].oil !== undefined && chance(0.4)) this.sabD().rev.push({ d: this.day + rndi(2, 4), c: MAGNATES[id].oil }); this.parMenu(S);
  },

  /* ---------------- Baronlar Masası ---------------- */
  tabStart(M) {
    const all = Object.keys(MOTIONS).filter(k => (!MOTIONS[k].if || MOTIONS[k].if()) && this.mags.lastM !== k), S = M.S = { L: [], i: 0 }; while (S.L.length < 2 && all.length) S.L.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]); this.mags.lastM = S.L[1]; const names = {}, ents = {}; M.who.forEach((id, i) => { names['M' + i] = MAGNATES[id].n; ents['M' + i] = M.L[i]; });
    return this.taleTalk('masa', { e: M.L[0], ents, far: true, names, nodes: [['M0', pick(TABLE_IN())], () => this.tabNext(M)], done() { this.meetEnd(true); }, fail() { this.meetEnd(false); } });
  },
  tabNext(M) {
    const S = M.S, k = S.L[S.i++]; if (!k) return this.parQ(['M0', pick(TABLE_OUT())]); const D = MOTIONS[k], V = S.V = M.who.map(id => { const m = MAGNATES[id]; return D.lean[m.tr] + (m.oil !== undefined ? D.oil || 0 : 0) + rnd(-22, 22) > 4; }), A = MOT_AYE(), N = MOT_NAY();
    this.parQ(['M0', D.x()], ...M.who.map((id, i) => ['M' + i, V[i] ? A[MAGNATES[id].tr] : N[MAGNATES[id].tr]]).slice(1), ['M0', V[0] ? A[MAGNATES[M.who[0]].tr] : N[MAGNATES[M.who[0]].tr]], () => this.tabAsk(M, k, true));
  },
  tabAsk(M, k, lobby) {
    const D = MOTIONS[k], S = M.S, V = S.V, ay = V.filter(Boolean).length, L = [{ t: D.m ? Tr`"Evet." (${fmtMoney(D.m)})` : Tr('"Evet."'), k: 'aye', go: [() => this.tabVote(M, k, 1)] }, { t: Tr('"Hayır."'), k: 'nay', go: [() => this.tabVote(M, k, -1)] }, { t: Tr('"Çekimserim."'), k: 'abs', go: [() => this.tabVote(M, k, 0)] }];
    if (lobby) M.who.map((id, i) => i).sort(() => Math.random() - 0.5).slice(0, 2).forEach((i) => { const id = M.who[i]; L.push({ t: V[i] ? Tr`(${MAGNATES[id].n.split(' ')[0]} hayır desin diye kulağına eğil.)` : Tr`(${MAGNATES[id].n.split(' ')[0]} evet desin diye kulağına eğil.)`, k: 'l' + i, go: [() => this.tabLobby(M, k, i)] }); }); UI.feed(Tr`Oylar: ${ay} evet, ${V.length - ay} hayır.`); this.parQ({ ask: L });
  },
  tabLobby(M, k, i) {
    const id = M.who[i], K = ['ov', 'hes', 'dost', 'sert'].sort(() => Math.random() - 0.5).slice(0, 2), go = (w) => () => { const ok = clamp(46 + this.magR(id) * 0.45, 6, 94) + MAG_MOD[MAGNATES[id].tr][w] * 1.15 + this.skill('charisma') * 2 + this.influence() / 9 + rnd(-13, 13) >= 58; if (ok) M.S.V[i] = !M.S.V[i]; this.magRel(id, ok ? 2 : -3); this.parQ(['M' + i, this.parLine(ok ? 'yes' : 'no', id)], () => this.tabAsk(M, k, false)); };
    this.parQ({ ask: K.map(w => ({ t: pick(PAR_ME[w]()), k: w, go: [go(w)] })) });
  },
  tabVote(M, k, v) {
    const D = MOTIONS[k], S = M.S; if (v > 0 && D.m && !this.sabTake(D.m)) { UI.feed(Tr('Yeterli paran yok, çekimser sayıldın.'), 'warn'); v = 0; } const ay = S.V.filter(Boolean).length + (v > 0 ? 1 : 0), no = S.V.length - S.V.filter(Boolean).length + (v < 0 ? 1 : 0), pass = ay > no;
    if (v) M.who.forEach((id, i) => this.magRel(id, (S.V[i] ? 1 : -1) === v ? 3.5 : -2.5)); if (v > 0 && D.m && !pass) this.bank += D.m; const x = pass ? D.ap(M) : D.no ? D.no(M) : Tr('Önerge düştü.');
    UI.toast(pass ? Tr`Kabul: ${ay} – ${no}` : Tr`Ret: ${ay} – ${no}`, x, pass ? 'ok' : 'biz'); this.parQ(['-', 1.6], () => this.tabNext(M));
  },
};
