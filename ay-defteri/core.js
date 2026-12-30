/* Ay Defteri – hesap çekirdeği. Hem sayfa (app.js) hem bildirim işçisi (sw.js) kullanır.
   Bütün tarihler 'YYYY-AA-GG' metni; hesap için "gün numarası"na (UTC) çevrilir, böylece yaz saati hatası olmaz. */
(function (g) {
  'use strict';
  const GUN = 864e5;
  const n = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / GUN;
  const iso = k => new Date(k * GUN).toISOString().slice(0, 10);
  const bugun = () => { const d = new Date(); return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / GUN); };
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const HAFTA = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const tarih = (k, hafta) => { const d = new Date(k * GUN); return d.getUTCDate() + ' ' + AY[d.getUTCMonth()] + (hafta ? ' ' + HAFTA[d.getUTCDay()] : ''); };
  const aralik = (a, b) => a === b ? tarih(a) : (iso(a).slice(0, 7) === iso(b).slice(0, 7) ? new Date(a * GUN).getUTCDate() + '–' + tarih(b) : tarih(a) + ' – ' + tarih(b));

  // Sabitler ve kaynakları
  const S = {
    KISA: 24, UZUN: 38,        // FIGO: normal döngü 24–38 gün
    OYNAMA: 9,                 // FIGO: en kısa–en uzun farkı 7–9 günü aşarsa düzensiz
    KANAMA: 7,                 // CDC: 7 günden uzun kanama değerlendirilmeli
    LUTEAL: 14,                // yumurtlama → sonraki adet, tipik değer (ayarlanabilir)
    ON_SD: 3,                  // kayıt azken varsayılan belirsizlik (gün) – mühendislik varsayımı
    UNUT: 0.85                 // yeni döngüye daha çok ağırlık veren unutma katsayısı – varsayım
  };
  // Wilcox ve ark., NEJM 1995: yumurtlamadan 5 gün önce … yumurtlama günü, ilişki başına gebelik olasılığı
  const WILCOX = [0.10, 0.16, 0.14, 0.27, 0.31, 0.33];

  const bos = () => ({ v: 1, t: 0, cycles: [], days: {}, set: { kim: 'esi', len: 28, per: 5, luteal: 14, hedef: 'takip', durum: 'normal', gizli: false, kuruldu: false } });

  // Ağırlıklı ortalama + küçültmeli (shrinkage) standart sapma. Kullanıcının söylediği süre 1 döngülük ön bilgi sayılır.
  function istatistik(cycles, set) {
    const uz = [];
    for (let i = 1; i < cycles.length; i++) {
      const L = n(cycles[i].s) - n(cycles[i - 1].s);
      uz.push({ i, L, ok: L >= 15 && L <= 60 }); // dışındakiler büyük olasılıkla eksik kayıt
    }
    const son = uz.filter(x => x.ok).slice(-8).reverse();
    let W = 1, T = +set.len;
    son.forEach((x, k) => { const w = Math.pow(S.UNUT, k); W += w; T += w * x.L; });
    const ort = T / W;
    let V = 2 * S.ON_SD * S.ON_SD, D = 2;
    son.forEach((x, k) => { const w = Math.pow(S.UNUT, k); V += w * (x.L - ort) * (x.L - ort); D += w; });
    let PW = 1, PT = +set.per;
    cycles.filter(c => c.e).slice(-6).forEach(c => { PW++; PT += n(c.e) - n(c.s) + 1; });
    return { uz, ort, L: Math.round(ort), sd: Math.sqrt(V / D), per: Math.max(1, Math.round(PT / PW)), adet: son.length };
  }

  // Bu döngüde ölçümle yakalanan yumurtlama: LH testi pozitif (≈ ertesi gün) ya da bazal ısı "3 yüksek / 6 düşük" kuralı
  function kanit(st, bas, son) {
    let lh = null; const isi = [];
    for (let d = bas; d <= son; d++) {
      const k = st.days[iso(d)]; if (!k) continue;
      if (k.lh === 1 && d - bas >= 5) lh = d;
      if (k.temp) isi.push([d, +k.temp]);
    }
    for (let i = 6; i + 2 < isi.length; i++) {
      const tavan = Math.max(...isi.slice(i - 6, i).map(x => x[1]));
      if (isi[i][1] > tavan && isi[i + 1][1] > tavan && isi[i + 2][1] >= tavan + 0.199 && isi[i + 2][0] - isi[i][0] <= 4)
        return { ov: isi[i][0] - 1, tur: 'ısı' };
    }
    return lh === null ? null : { ov: lh + 1, tur: 'LH' };
  }

  // Gün için olasılık: Wilcox eğrisi, yumurtlama gününün belirsizliği (normal dağılım) ile harmanlanır
  function olasilik(gunNo, ov, sd) {
    let t = 0, z = 0;
    for (let k = -20; k <= 20; k++) {
      const w = Math.exp(-k * k / (2 * sd * sd)); z += w;
      const j = gunNo - (ov + k) + 5;
      if (j >= 0 && j <= 5) t += w * WILCOX[j];
    }
    return t / z;
  }

  function hesapla(st, bugunIso) {
    const set = st.set, cs = st.cycles.slice().sort((a, b) => a.s < b.s ? -1 : 1), t = n(bugunIso);
    const ist = istatistik(cs, set);
    const r = { ist, cs, t, durum: set.durum, var: cs.length > 0, ovlar: [], gelecek: [] };
    if (!r.var) return r;
    const son = cs[cs.length - 1], b = n(son.s), lut = +set.luteal || S.LUTEAL;
    r.son = son; r.gun = t - b + 1;
    r.acik = !son.e && r.gun <= 15;                    // bitişi girilmemiş, hâlâ süren kanama
    r.adetSon = son.e ? n(son.e) : b + ist.per - 1;
    r.adette = son.e ? t <= n(son.e) : r.acik && r.gun <= Math.max(ist.per, 1) + 3;
    r.tahminVar = set.durum === 'normal';
    if (!r.tahminVar) return r;
    r.kanit = kanit(st, b, t);
    r.ov = r.kanit ? r.kanit.ov : b + ist.L - lut;
    r.next = r.kanit ? r.ov + lut : b + ist.L;
    r.sd = r.kanit ? 1.5 : ist.sd;
    r.gec = Math.max(0, t - r.next);
    r.kayitEski = r.gun > 90;
    // geçmiş döngüler: yumurtlama geriye doğru, sonraki gerçek adetten bulunur
    for (let i = 1; i < cs.length; i++) { const L = n(cs[i].s) - n(cs[i - 1].s); if (L >= 15 && L <= 60) r.ovlar.push({ ov: n(cs[i].s) - lut, sd: 2, gecmis: true }); }
    r.ovlar.push({ ov: r.ov, sd: r.kanit ? 1 : Math.sqrt(ist.sd * ist.sd + 1) });
    // gecikme varsa ileri tahminler bugünden başlayarak kayar
    const taban = Math.max(r.next, t);
    for (let k = 0; k < 6; k++) {
      const s = taban + k * ist.L, sd = r.sd * Math.sqrt(k + 1);
      // ±pay ≈ %80 aralık (1,3 × standart sapma)
      r.gelecek.push({ s, e: s + ist.per - 1, pay: Math.min(7, Math.max(1, Math.round(1.3 * sd))), ov: s + ist.L - lut });
      r.ovlar.push({ ov: s + ist.L - lut, sd: Math.sqrt(sd * sd + 1) });
    }
    return r;
  }

  // Bir günün sınıfı. seviye: en | yuksek | orta | dusuk | belirsiz | yok
  function sinif(r, g0) {
    const o = { adet: null, seviye: 'yok', p: 0, ov: false };
    if (!r.var) return o;
    for (const c of r.cs) {
      const a = n(c.s); let e = c.e ? n(c.e) : (c === r.son ? Math.max(a, Math.min(r.t, r.adetSon + (r.acik ? 3 : 0))) : a + r.ist.per - 1);
      if (g0 >= a && g0 <= e) o.adet = 'gercek';
    }
    if (r.son && !r.son.e && !o.adet && g0 > r.t && g0 <= r.adetSon) o.adet = 'tahmin';
    if (!r.tahminVar) return o;
    for (const f of r.gelecek) if (g0 >= f.s && g0 <= f.e && !o.adet) o.adet = 'tahmin';
    if (g0 < n(r.cs[0].s)) return o;
    if (r.gec > 0 && g0 >= r.next && g0 <= r.t) { o.seviye = 'belirsiz'; return o; }
    let en = null;
    for (const v of r.ovlar) if (en === null || Math.abs(g0 - v.ov + 2) < Math.abs(g0 - en.ov + 2)) en = v;
    o.p = olasilik(g0, en.ov, en.sd);
    const d = g0 - en.ov;
    o.ov = d === 0; o.ovKayit = en;
    o.seviye = d >= -2 && d <= 0 ? 'en' : d >= -5 && d <= 1 ? 'yuksek' : o.p >= 0.03 ? 'orta' : 'dusuk';
    return o;
  }

  function evre(r) {
    if (!r.var) return 'yok';
    if (!r.tahminVar) return r.adette ? 'adet' : r.durum;
    if (r.adette) return 'adet';
    if (r.gec > 0) return 'gec';
    const s = sinif(r, r.t).seviye;
    if (s === 'en' || s === 'yuksek') return 'dogurgan';
    if (r.t < r.ov) return 'folikuler';
    return r.next - r.t <= 7 ? 'pms' : 'luteal';
  }
  const EVRE = { yok: 'Kayıt yok', adet: 'Adet dönemi', folikuler: 'Adet sonrası', dogurgan: 'Doğurgan dönem', luteal: 'Yumurtlama sonrası', pms: 'Adet öncesi', gec: 'Adet gecikti', hormonal: 'Hormonal korunma', gebe: 'Gebelik', emziren: 'Emzirme / doğum sonrası' };

  // Gerçekleşen başlangıcı, o günkü bilgiyle yapılmış tahminle karşılaştır
  function sapma(st, i) {
    const cs = st.cycles.slice().sort((a, b) => a.s < b.s ? -1 : 1);
    if (i < 1 || !cs[i]) return null;
    const L = n(cs[i].s) - n(cs[i - 1].s), ist = istatistik(cs.slice(0, i), st.set);
    return { L, fark: L - ist.L, beklenen: n(cs[i - 1].s) + ist.L };
  }
  function yorum(sp) {
    if (!sp) return { tip: 'bilgi', bas: 'İlk kayıt alındı', met: 'Tahminler şimdilik söylediğin döngü süresine dayanıyor. Birkaç döngü girildikçe kişisel hâle gelir.', yap: [] };
    const { L, fark } = sp, a = Math.abs(fark);
    if (L > 60) return { tip: 'uyari', bas: `Önceki kayıttan ${L} gün geçmiş`, met: 'Arada girilmemiş bir adet olabilir; bu aralık ortalamaya katılmadı.', yap: ['Atlanan bir adet varsa takvimden o günü seçip ekle.', 'Gerçekten bu kadar uzun sürdüyse kadın doğum uzmanına danışın.'] };
    let bas, met, yap = [], tip = 'iyi';
    if (a <= 2) { bas = 'Adet zamanında geldi'; met = `Döngü ${L} gün sürdü, tahminle fark ${a === 0 ? 'yok' : a + ' gün'}.`; }
    else if (fark < 0) {
      tip = a > 7 ? 'uyari' : 'bilgi'; bas = `Adet ${a} gün erken geldi`;
      met = `Döngü ${L} gün sürdü. ` + (a <= 7 ? 'Döngüden döngüye bir haftaya kadar oynama genellikle olağandır; stres, uyku düzeni, hastalık ve yolculuk etkileyebilir.' : 'Bu fark olağan oynamanın üzerinde.');
      yap = ['Kanama her zamankinden belirgin az veya lekelenme şeklindeyse ve gebelik ihtimali varsa test yapın.'];
    } else {
      tip = a > 7 ? 'uyari' : 'bilgi'; bas = `Adet ${a} gün geç geldi`;
      met = `Döngü ${L} gün sürdü. ` + (a <= 7 ? 'Gecikmenin en sık nedeni yumurtlamanın o ay geç olmasıdır; stres, kilo değişimi, yoğun egzersiz ve hastalık bunu yapabilir.' : 'Bu fark olağan oynamanın üzerinde.');
      yap = ['Kanama alışılmadık derecede yoğun veya ağrılıysa ve gebelik ihtimali vardıysa hekime danışın.'];
    }
    if (L < S.KISA) { tip = 'uyari'; yap.push(`${S.KISA} günden kısa döngü sık kabul edilir; tekrarlarsa hekime danışın.`); }
    if (L > S.UZUN) { tip = 'uyari'; yap.push(`${S.UZUN} günden uzun döngü seyrek kabul edilir; tekrarlarsa hekime danışın.`); }
    return { tip, bas, met, yap };
  }
  function gecikme(r) {
    const g0 = r.gec, y = [];
    let met;
    if (r.kayitEski) { met = `Son kayıtlı adetten bu yana ${r.gun - 1} gün geçti.`; y.push('Arada adet olduysa takvimden ekle; tahminler yeniden hesaplanır.', 'Olmadıysa: gebelik testi yapın ve kadın doğum uzmanından randevu alın.'); return { met, yap: y, tip: 'uyari' }; }
    if (g0 <= 3) { met = `Tahminden ${g0} gün geçti. Bu kadar sapma çok sık görülür.`; y.push('Birkaç gün daha beklemek makul.', 'Gebelik ihtimali varsa beklenen adet gününden itibaren test yapılabilir.'); }
    else if (g0 <= 7) { met = `${g0} gün gecikme var. Yumurtlama bu ay geç olmuş olabilir.`; y.push('Gebelik ihtimali varsa evde test yapın.', 'Stres, uykusuzluk, hastalık, kilo değişimi ve yoğun egzersizi gözden geçirin.'); }
    else { met = `${g0} gün gecikme var.`; y.push('Gebelik ihtimali varsa test yapın; negatifse ve adet gelmediyse birkaç gün sonra tekrarlayın.', 'Adet gelmezse veya düzensizlik tekrarlıyorsa kadın doğum uzmanına danışın.'); }
    y.push('Şiddetli veya tek taraflı karın ağrısı, bayılma hissi ya da omuz ağrısı varsa beklemeyin, 112 veya acil servis.');
    return { met, yap: y, tip: g0 > 7 ? 'uyari' : 'bilgi' };
  }

  function uyarilar(st, r) {
    const u = [], son6 = r.ist.uz.filter(x => x.ok).slice(-6).map(x => x.L);
    if (r.var && r.durum !== 'normal') { /* düzen eşikleri bu durumlarda geçerli değil */ }
    else {
      if (son6.length >= 3) { const f = Math.max(...son6) - Math.min(...son6); if (f > S.OYNAMA) u.push({ bas: 'Döngüler düzensiz görünüyor', met: `Son döngülerde en kısa ile en uzun arasında ${f} gün fark var. Tahminlerin payı büyük; nedenini hekimle konuşmak iyi olur.` }); }
      if (son6.filter(x => x < S.KISA).length >= 2) u.push({ bas: 'Döngüler sık', met: `Birden fazla döngü ${S.KISA} günden kısa. Kadın doğum uzmanına danışın.` });
      if (son6.filter(x => x > S.UZUN).length >= 2) u.push({ bas: 'Döngüler seyrek', met: `Birden fazla döngü ${S.UZUN} günden uzun. Tiroid, polikistik over gibi nedenler için değerlendirme gerekebilir.` });
    }
    const sureler = r.cs.filter(c => c.e).slice(-3).map(c => n(c.e) - n(c.s) + 1);
    if (r.acik && r.gun > S.KANAMA) u.push({ bas: `Kanama ${r.gun}. gününde`, met: 'Bittiyse bitiş gününü gir. Sürüyorsa: 7 günü aşan kanama için hekime danışın.' });
    else if (sureler.some(x => x > S.KANAMA)) u.push({ bas: 'Kanama 7 günü aşmış', met: 'Son üç adetten en az biri 7 günden uzun sürdü. Kadın doğum uzmanına danışmak iyi olur.' });
    let agri = new Set(), yogun = false, ara = 0;
    for (const [d, k] of Object.entries(st.days)) {
      const g0 = n(d); if (r.t - g0 > 120 || g0 > r.t) continue;
      const c = r.cs.filter(x => n(x.s) <= g0).pop();
      const ic = c && g0 <= (c.e ? n(c.e) : n(c.s) + r.ist.per + 3);
      if (k.pain === 3 && c) agri.add(c.s);
      if (k.flow === 5 && r.t - g0 <= 7) yogun = true;
      if (k.flow >= 1 && c && !ic && !r.cs.some(x => n(x.s) - g0 >= 0 && n(x.s) - g0 <= 2) && r.t - g0 <= 60) ara++;
    }
    if (yogun) u.unshift({ acil: true, bas: 'Çok yoğun kanama kaydı var', met: 'Saatte bir ped veya tampon dolduruyor ve bu 2 saatten uzun sürüyorsa, baş dönmesi veya bayılma hissi varsa beklemeden sağlık kuruluşuna başvurun.' });
    if (ara) u.push({ bas: 'Adet dışında kanama kaydı var', met: 'İki adet arasındaki kanama veya lekelenme, özellikle tekrarlıyorsa ya da ilişki sonrası oluyorsa hekime söylenmeli.' });
    if (agri.size >= 2) u.push({ bas: 'Şiddetli ağrı tekrarlıyor', met: 'Birden fazla döngüde şiddetli ağrı kaydı var. Günlük yaşamı engelleyen ağrı olağan sayılmamalı; endometriozis gibi nedenler için değerlendirme isteyin.' });
    return u;
  }

  // k: kendisi için, e: eşi için. kay: kaynak anahtarı (null = genel destek önerisi)
  const ONERI = {
    adet: {
      k: [['Karnın altına ılık su torbası koymak krampları azaltabilir.', 'aafp'], ['Hafif yürüyüş veya esneme ağrıyı artırmaz; çoğu kişide azaltır.', 'aafp'], ['Ağrı kesici gerekiyorsa prospektüse uy. Mide, böbrek, astım sorunu, kan sulandırıcı kullanımı veya gebelik ihtimali varsa önce hekime ya da eczacıya sor.', 'iqwig'], ['Demirden zengin yiyecekler (et, mercimek, yeşil yapraklılar) ve yanında C vitamini iyi bir seçim.', null]],
      e: [['Sıcak su torbası ve sıcak bir içecek hazırla.', 'aafp'], ['Bugün ev işlerinden birini sorulmadan üstlen.', null], ['“Nasılsın, neye ihtiyacın var?” diye sor; ağrısını küçümseme.', null], ['Ped ve ağrı kesici evde var mı, kontrol et.', null], ['İsterse kısa bir yürüyüşe birlikte çıkın.', 'aafp']]
    },
    folikuler: {
      k: [['Enerjinin arttığı hissedilebilir; düzenli egzersize dönmek için uygun günler.', null], ['Kanama tamamen bittiyse bitiş gününü kaydet; tahmin buna göre düzelir.', null], ['Kontrol, tarama veya muayene randevusu için rahat bir zaman.', null]],
      e: [['Birlikte dışarı çıkmak, spor veya plan yapmak için iyi günler.', null], ['Ertelenen doktor randevusu varsa alması için hatırlat ve istersen eşlik et.', null], ['Ped ve ağrı kesici stoğunu şimdi tamamla.', null]]
    },
    dogurgan: {
      k: [['Şeffaf, kaygan ve uzayan akıntı yumurtlamaya yaklaşıldığını gösterir; bu olağandır.', 'afp'], ['LH testi kullanıyorsan sonucu gün kaydına gir; yumurtlama ve sonraki adet tahmini hemen güncellenir.', null]],
      e: [['Bugünler gebelik olasılığının en yüksek olduğu dönem; kararınızı birlikte konuşun.', 'nejm'], ['Baskı kurmadan, onun isteğine ve ruh hâline göre davran.', null]]
    },
    luteal: {
      k: [['Düzenli uyku ve hareket, gelecek günlerdeki adet öncesi belirtileri hafifletebilir.', null], ['Sabah ısısı ölçüyorsan yükselmenin sürmesi yumurtlamanın olduğunu destekler.', 'afp']],
      e: [['Sakin ve düzenli günler; uyku düzenini bozmayacak planlar yap.', null], ['Yaklaşan adet için takvime göz at, yoğun planları o günlere yığma.', null]]
    },
    pms: {
      k: [['Şişkinlik, göğüs hassasiyeti ve duygusal dalgalanma bu günlerde sık görülür.', null], ['Tuz, kafein ve alkolü azaltmayı, uykuyu düzenli tutmayı dene.', null], ['Belirtileri kaydet. Her ay işini veya ilişkilerini zorluyorsa hekime göster; tedavisi var.', null]],
      e: [['Daha sabırlı ol; “adet öncesi olduğun için” diye başlayan cümleler kurma.', null], ['Akşam yemeği ve ev düzenini bugünlerde sen üstlen.', null], ['Ped, ağrı kesici ve sevdiği bir şeyi şimdiden al.', null], ['Yoğun üzüntü veya umutsuzluk fark edersen yalnız bırakma, bir uzmana gitmesine destek ol.', null]]
    },
    gec: {
      k: [['Gebelik ihtimali varsa test yap; olasılık varken alkol almamak ve ilaçları hekime sormak doğru olur.', 'nhs'], ['Stres, hastalık, kilo değişimi ve yoğun egzersiz de geciktirebilir.', 'nhs']],
      e: [['Sakin kal; gecikme çoğunlukla zararsızdır. Suçlayıcı veya aceleci sorular sorma.', 'nhs'], ['Test almak isterse sen al, sonucu birlikte değerlendirin.', null], ['Şiddetli ağrı veya bayılma hissi olursa beklemeden acile götür.', null]]
    },
    hormonal: { k: [['Hormonal yöntemde yumurtlama tahmini anlamlı değildir; uygulama doğurgan gün göstermez.', null], ['İlacı her gün aynı saatte al; unutulan doz için prospektüse veya eczacıya bak.', null]], e: [['İlaç saatini unutmaması için nazikçe destek ol.', null]] },
    gebe: { k: [['Adet tahmini durduruldu. Kontrolleri aile hekimin ve kadın doğum uzmanınla sürdür.', null], ['Kanama, şiddetli karın ağrısı veya bayılma hissinde beklemeden sağlık kuruluşuna başvur.', null]], e: [['Kontrollere birlikte gidin, soruları önceden yazın.', null], ['Kanama, şiddetli ağrı veya bayılma hissinde beklemeden sağlık kuruluşuna götür.', null]] },
    emziren: { k: [['Emzirirken adet aylarca gecikebilir, ama ilk adetten önce de yumurtlama olabilir. Korunmayı hekiminle konuş.', null]], e: [['Geceleri uykusunu bölüş, dinlenmesine alan aç.', null], ['Uzun süren mutsuzluk veya isteksizlik fark edersen hekime birlikte gidin.', null]] },
    yok: { k: [['Son adetin ilk gününü girerek başla.', null]], e: [['Son adetin ilk gününü birlikte girin.', null]] }
  };
  const HEDEF = {
    gebelik: { k: [['Gebelikten en az 1 ay önce günde 400 mcg folik asit önerilir. Önceki gebelikte nöral tüp defekti varsa doz farklıdır, hekime sor.', 'cdcf'], ['Yumurtlamadan önceki 5 gün ve yumurtlama günü en verimli zamandır; tek güne odaklanma.', 'nejm'], ['35 yaş altında 1 yıl, 35 ve üzerinde 6 ay denemeye rağmen gebelik olmadıysa değerlendirme isteyin.', 'nichd']], e: [['Sigarayı bırakmak ve alkolü azaltmak senin için de geçerli; sperm kalitesini etkiler.', null], ['Süreç uzarsa değerlendirme iki eşi birlikte kapsar.', 'jh']] },
    korunma: { k: [['Takvimdeki “düşük olasılık” güvenli gün demek değildir. Bu uygulama korunma yöntemi olarak kullanılamaz.', 'afpw'], ['Etkili bir yöntem için kadın doğum uzmanı veya aile hekimine danış.', null], ['Korunmasız ilişki olduysa acil korunma için saatler önemli; hemen eczacıya veya hekime danış.', null]], e: [['Korunma ortak sorumluluk. Kondomu her günde kullanın, yalnız “riskli” günlerde değil.', 'afpw']] },
    takip: { k: [], e: [] }
  };
  const KAYNAK = {
    figo: ['FIGO normal adet değerleri (MSD Manual)', 'https://www.msdmanuals.com/professional/multimedia/table/normal-menstrual-parameters'],
    cdc: ['CDC – Yoğun adet kanaması', 'https://www.cdc.gov/female-blood-disorders/about/heavy-menstrual-bleeding.html'],
    mayo: ['Mayo Clinic – Yoğun kanama, ne zaman hekime', 'https://www.mayoclinic.org/diseases-conditions/menorrhagia/symptoms-causes/syc-20352829'],
    nejm: ['Wilcox ve ark., NEJM 1995 – Doğurgan 6 gün', 'https://pubmed.ncbi.nlm.nih.gov/7477165/'],
    afpw: ['AAFP – Doğurgan pencere tahmini neden güvenilmez', 'https://www.aafp.org/afp/2001/0501/p1829a.html'],
    afp: ['AAFP – Doğal aile planlaması', 'https://www.aafp.org/pubs/afp/issues/2012/1115/p924.html'],
    nhs: ['NHS – Geciken veya gelmeyen adet', 'https://www.nhs.uk/symptoms/missed-or-late-periods/'],
    aafp: ['AAFP 2021 – Ağrılı adet', 'https://www.aafp.org/pubs/afp/issues/2021/0800/p164.html'],
    iqwig: ['IQWiG / NCBI – Adet ağrısı', 'https://www.ncbi.nlm.nih.gov/books/NBK279324/'],
    cdcf: ['CDC – Folik asit', 'https://www.cdc.gov/folic-acid/about/index.html'],
    nichd: ['NICHD – Ne zaman hekime başvurmalı', 'https://www.nichd.nih.gov/health/topics/infertility/conditioninfo/consult'],
    jh: ['Johns Hopkins – Neden gebe kalamıyorum', 'https://www.hopkinsmedicine.org/health/expert-qa/why-cant-i-get-pregnant'],
    tarama: ['Rahim ağzı kanseri ulusal taraması (2013 standardı, WHO arşivi)', 'https://platform.who.int/docs/default-source/mca-documents/policy-documents/guideline/TUR-RH-47-02-GUIDELINE-2013-tur-National-Standards-Cervical-Cancer-Screening-Program.pdf']
  };
  function oneriler(st, r, kim) {
    const e = evre(r), a = kim === 'esi' ? 'e' : 'k';
    const l = (ONERI[e] || ONERI.yok)[a].slice();
    return { evre: e, liste: l, hedef: r.tahminVar ? HEDEF[st.set.hedef][a] : [] };
  }

  // Günlük bildirim metni. Telefonun içinde üretilir; sunucuya veri gitmez.
  function mesaj(st, bugunIso) {
    const r = hesapla(st, bugunIso), es = st.set.kim === 'esi', E = es ? 'Eşin' : '';
    if (st.set.gizli) return { bas: 'Ay Defteri', met: 'Bugünkü notun hazır.' };
    if (!r.var) return { bas: 'Ay Defteri', met: 'Tahmin için son adetin ilk gününü gir.' };
    const e = evre(r), o = oneriler(st, r, st.set.kim).liste, ip = o[((r.t % o.length) + o.length) % o.length][0];
    const kalan = r.tahminVar ? r.next - r.t : null;
    if (e === 'adet') return { bas: `${es ? 'Eşinin adeti' : 'Adet'}, ${r.gun}. gün`, met: (!r.son.e && r.gun >= r.ist.per ? 'Bittiyse bitiş gününü kaydet. ' : '') + ip };
    if (!r.tahminVar) return { bas: EVRE[e], met: ip };
    if (e === 'gec') return { bas: r.kayitEski ? 'Uzun süredir kayıt yok' : `Adet ${r.gec} gün gecikti`, met: gecikme(r).yap[0] + ' Başladıysa gününü kaydet.' };
    if (kalan === 0) return { bas: 'Adet bugün bekleniyor', met: 'Başladıysa kaydet, takvim güncellensin.' };
    if (kalan <= 3) return { bas: `Adete yaklaşık ${kalan} gün`, met: ip };
    const s = sinif(r, r.t);
    if (s.ov) return { bas: 'Tahmini yumurtlama günü', met: st.set.hedef === 'korunma' ? 'Gebelik olasılığı en yüksek günlerden. Korunmayı aksatmayın.' : ip };
    if (e === 'dogurgan') return { bas: 'Doğurgan dönem', met: (st.set.hedef === 'korunma' ? 'Korunmayı aksatmayın. ' : '') + `Tahmini yumurtlama: ${tarih(r.ov)}.` };
    return { bas: `${E ? E + 'in d' : 'D'}öngüsü, ${r.gun}. gün`, met: `Adete yaklaşık ${kalan} gün. ${ip}` };
  }

  g.Core = { n, iso, bugun, tarih, aralik, AY, S, bos, hesapla, sinif, evre, EVRE, sapma, yorum, gecikme, uyarilar, oneriler, mesaj, KAYNAK, istatistik };

  // ---- Depo (IndexedDB) – sayfa ve servis işçisi ortak ----
  const ac = () => new Promise((ok, no) => { const q = indexedDB.open('aydefteri', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  g.Depo = {
    async al(k) { const db = await ac(); try { return await new Promise((ok, no) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { db.close(); } },
    async koy(k, v) { const db = await ac(); try { return await new Promise((ok, no) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); } }
  };
})(typeof self !== 'undefined' ? self : globalThis);
