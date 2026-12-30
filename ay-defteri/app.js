/* Ay Defteri – arayüz */
(() => {
  'use strict';
  const { n, iso, tarih, aralik, AY, bos, hesapla, sinif, evre, EVRE, sapma, yorum, gecikme, uyarilar, oneriler, mesaj, KAYNAK } = Core;
  const $ = s => document.querySelector(s), ic = $('#ic'), pen = $('#pencere');
  const kac = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const YEDEK = 'aydefteri.v1';
  let st = bos(), sekme = 'bugun', ay = null, kim = null, r, bg = Core.bugun(), secGun = null, push = null, sonPush = 0, gec1 = null;
  const FLOW = ['Yok', 'Lekelenme', 'Az', 'Orta', 'Yoğun', 'Çok yoğun'], PAIN = ['Yok', 'Hafif', 'Orta', 'Şiddetli'];
  const SYM = ['Baş ağrısı', 'Bel ağrısı', 'Şişkinlik', 'Göğüs hassasiyeti', 'Yorgunluk', 'Sivilce', 'Bulantı', 'Uykusuzluk', 'Sinirlilik', 'Üzgün', 'Kaygılı', 'İyi hissediyor', 'Uzayan akıntı'];
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const kurulu = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  // ---------- saklama ----------
  function gecerli(d) {
    const t = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(n(x)) && iso(n(x)) === x;
    if (!d || typeof d !== 'object' || !Array.isArray(d.cycles)) return null;
    const b = bos(), o = { v: 1, t: +d.t || 0, cycles: [], days: {}, set: b.set }, sayi = (v, a, z, y) => +v >= a && +v <= z ? +v : y;
    const gor = new Set();
    d.cycles.forEach(c => { if (c && t(c.s) && !gor.has(c.s)) { gor.add(c.s); o.cycles.push({ s: c.s, e: t(c.e) && c.e >= c.s ? c.e : null }); } });
    o.cycles.sort((a, c) => a.s < c.s ? -1 : 1);
    Object.entries(d.days || {}).forEach(([k, v]) => {
      if (!t(k) || !v) return; const q = {};
      if (+v.flow >= 0 && +v.flow <= 5 && v.flow != null) q.flow = +v.flow;
      if (+v.pain >= 0 && +v.pain <= 3 && v.pain != null) q.pain = +v.pain;
      if (+v.temp >= 34 && +v.temp <= 42) q.temp = +v.temp;
      if (v.lh === 0 || v.lh === 1) q.lh = v.lh;
      if (Array.isArray(v.sym)) q.sym = v.sym.filter(x => SYM.includes(x));
      if (v.not) q.not = String(v.not).slice(0, 1000);
      o.days[k] = q;
    });
    const s = d.set || {};
    o.set = { kim: s.kim === 'kendisi' ? 'kendisi' : 'esi', len: sayi(s.len, 15, 60, 28), per: sayi(s.per, 1, 12, 5), luteal: sayi(s.luteal, 9, 18, 14),
      hedef: ['takip', 'gebelik', 'korunma'].includes(s.hedef) ? s.hedef : 'takip', durum: ['normal', 'hormonal', 'gebe', 'emziren'].includes(s.durum) ? s.durum : 'normal', gizli: !!s.gizli, kuruldu: !!s.kuruldu, yedek: +s.yedek || 0 };
    return o;
  }
  async function yukle() {
    let a = null, b = null;
    try { a = gecerli(await Depo.al('state')); push = await Depo.al('push') || null; sonPush = await Depo.al('sonPush') || 0; } catch (_) {}
    try { b = gecerli(JSON.parse(localStorage.getItem(YEDEK))); } catch (_) {}
    st = a && b ? (b.t > a.t ? b : a) : a || b || bos();
  }
  let kuyruk = Promise.resolve();
  function kaydet() {
    st.t = Date.now(); st.cycles.sort((a, b) => a.s < b.s ? -1 : 1);
    const kopya = JSON.parse(JSON.stringify(st)); let yerel = false;
    try { localStorage.setItem(YEDEK, JSON.stringify(kopya)); yerel = true; } catch (_) {}
    kuyruk = kuyruk.then(() => Depo.koy('state', kopya)).catch(() => { if (!yerel) tost('Kaydedilemedi. Özel sekmedeysen normal sekmede aç.'); });
    return kuyruk;
  }
  let tz; const tost = m => { const t = $('#tost'); t.textContent = m; t.className = 'ac'; clearTimeout(tz); tz = setTimeout(() => t.className = '', 3200); };

  // ---------- parçalar ----------
  const notu = (x, sinifi) => `<div class="not ${sinifi || x.tip || ''}"><h3>${kac(x.bas)}</h3><p>${kac(x.met)}</p>${x.yap && x.yap.length ? '<ul>' + x.yap.map(y => `<li>${kac(y)}</li>`).join('') + '</ul>' : ''}</div>`;
  const oneriL = l => '<ul class="oneri">' + l.map(([m, k]) => `<li>${kac(m)}${k ? `<a href="${KAYNAK[k][1]}" target="_blank" rel="noopener">${kac(KAYNAK[k][0])}</a>` : ''}</li>`).join('') + '</ul>';
  const cip = (ad, l, sec, coklu) => `<div class="cipler" data-grup="${ad}"${coklu ? ' data-coklu' : ''}>` + l.map(([v, t]) => `<button type="button" data-a="cip" data-v="${kac(v)}" aria-pressed="${coklu ? sec.includes(v) : String(sec) === String(v)}">${kac(t)}</button>`).join('') + '</div>';
  const secim = (ad, l, sec) => `<div class="secim">` + l.map(([v, t]) => `<button data-a="${ad}" data-v="${v}" aria-pressed="${sec === v}">${t}</button>`).join('') + '</div>';
  const SEV = { en: 'Gebelik olasılığı en yüksek günlerden', yuksek: 'Gebelik olasılığı yüksek', orta: 'Olasılık düşük ama belirsizlik payı içinde', dusuk: 'Gebelik olasılığı düşük (sıfır değil)', belirsiz: 'Yumurtlama geç olmuş olabilir, olasılık bilinmiyor', yok: '' };
  const cls = s => s.adet === 'gercek' ? 'adet' : s.adet === 'tahmin' ? 'adet-t' : s.seviye;

  function kurulumNotu() {
    if (kurulu() || !iOS) return '';
    return `<div class="not uyari"><h3>Önce ana ekrana ekle</h3><p>Bildirimler ve kalıcı kayıt yalnız ana ekrandaki simgeden açınca çalışır. Safari'de girdiğin veriler oraya geçmez.</p><ol><li>Safari'de Paylaş düğmesine dokun.</li><li>“Ana Ekrana Ekle”yi seç. “Web Uygulaması Olarak Aç” seçeneği görünüyorsa açık kalsın.</li><li>Ana ekrandaki Ay Defteri simgesinden aç ve verileri orada gir.</li></ol></div>`;
  }

  // ---------- ekranlar ----------
  function ilk() {
    $('#menu').hidden = true;
    ic.innerHTML = `<h1>Ay Defteri</h1><p class="soluk">Adet günlerini kaydet, sonraki adeti ve doğurgan günleri gör. Kayıtlar yalnız bu telefonda durur.</p>${kurulumNotu()}
    <span class="etiket">Bu telefonda kim kullanacak?</span>${cip('kim', [['kendisi', 'Kendisi'], ['esi', 'Eşi']], st.set.kim)}
    <label for="i1">Son adetin ilk günü</label><input type="date" id="i1" max="${bg}" min="${iso(n(bg) - 120)}">
    <div class="iki" style="margin-top:18px"><div><label for="i2">Döngü kaç gün?</label><input type="number" inputmode="numeric" id="i2" min="15" max="60" value="28"></div><div><label for="i3">Kanama kaç gün?</label><input type="number" inputmode="numeric" id="i3" min="1" max="12" value="5"></div></div>
    <p class="kucuk soluk" style="margin-top:8px">Bilmiyorsanız 28 ve 5 kalsın; kayıt girildikçe kendiliğinden düzelir.</p>
    <span class="etiket">Amaç</span>${cip('hedef', [['takip', 'Yalnız takip'], ['gebelik', 'Gebelik planı'], ['korunma', 'Gebelik istemiyoruz']], st.set.hedef)}
    <button class="dugme adet" data-a="basla" style="margin-top:26px">Takibe başla</button>
    <button class="dugme ikinci" data-a="ice">Yedekten geri yükle</button>
    <p class="kucuk soluk" style="margin-top:18px">Bu uygulama bilgilendirir, tanı koymaz ve korunma yöntemi değildir.</p>`;
  }

  function serit() {
    if (!r.tahminVar) return '';
    const b = n(r.son.s), boy = Math.min(70, Math.max(r.next - b, r.gun)), enP = Math.max(...Array.from({ length: boy }, (_, i) => sinif(r, b + i).p), .01);
    let c = '', o = ''; const etk = new Set([1, r.ov - b + 1, boy]); etk.add(r.gun);
    for (let i = 0; i < boy; i++) {
      const s = sinif(r, b + i), h = s.adet ? 40 : s.seviye === 'belirsiz' ? 22 : 9 + 91 * s.p / enP, bu = b + i === r.t, k = i + 1;
      c += `<button data-a="serit" data-g="${b + i}" class="${cls(s)}${bu ? ' bugun' : ''}" aria-label="${k}. gün, ${tarih(b + i)}"><i style="height:${h.toFixed(0)}%"></i></button>`;
      const yakin = !bu && Math.abs(k - r.gun) < 3;
      o += `<span>${etk.has(k) && !yakin ? (bu ? `<b>${k}</b>` : k) : ''}</span>`;
    }
    return `<div class="serit" role="group" aria-label="Döngü günleri"><div class="cubuk">${c}</div><div class="olcek">${o}</div></div><p class="secili" id="sec">${seritMetin(secGun || r.t)}</p>`;
  }
  const seritMetin = g => { const s = sinif(r, g), k = g - n(r.son.s) + 1; return `<b>${g === r.t ? 'Bugün, ' : ''}${tarih(g, 1)}</b>, döngünün ${k}. günü. ${s.adet === 'gercek' ? 'Adet günü. ' : s.adet ? 'Tahmini adet günü. ' : ''}${s.ov ? 'Tahmini yumurtlama günü. ' : ''}${SEV[s.seviye]}${SEV[s.seviye] ? '.' : ''}`; };

  // bu döngüde "düşük" günlerin ardışık aralıkları
  function dusukler() {
    const b = n(r.son.s), l = []; let a = null;
    for (let g = b; g <= r.next; g++) { const d = g < r.next && sinif(r, g).seviye === 'dusuk'; if (d && a === null) a = g; if (!d && a !== null) { l.push([a, g - 1]); a = null; } }
    return l;
  }

  function bugunEkran() {
    const e = evre(r), kalan = r.tahminVar ? r.next - r.t : 0;
    let bas, alt;
    if (!r.var) { bas = 'Henüz kayıt yok'; alt = 'Son adetin ilk gününü ekle.'; }
    else if (r.adette) { bas = `Adetin ${r.gun}. günü`; alt = r.son.e ? `Bitiş: ${tarih(n(r.son.e))}` : 'Bitince bitiş gününü kaydet.'; }
    else if (!r.tahminVar) { bas = EVRE[e]; alt = 'Bu durumda adet ve yumurtlama tahmini yapılmaz. Ayarlardan değiştirebilirsin.'; }
    else if (r.gec) { bas = `Adet ${r.gec} gün gecikti`; alt = `Beklenen gün: ${tarih(r.next, 1)}`; }
    else if (kalan === 0) { bas = 'Adet bugün bekleniyor'; alt = 'Başladıysa kaydet.'; }
    else { bas = `Adete yaklaşık ${kalan} gün`; alt = `${EVRE[e]}, döngünün ${r.gun}. günü`; }
    const u = uyarilar(st, r), o = oneriler(st, r, st.set.kim), f = r.gelecek[0];
    let h = `${kurulumNotu()}${u.filter(x => x.acil).map(x => notu(x, 'acil')).join('')}<h1>${bas}</h1><p class="soluk">${alt}</p>`;
    if (r.var) h += serit();
    const acikAdet = r.var && r.acik;
    h += `<div class="yan" style="margin:14px 0">${acikAdet ? '<button class="dugme adet" data-a="bitir">Adet bitti</button>' : '<button class="dugme adet" data-a="baslat">Adet başladı</button>'}<button class="dugme ikinci" data-a="gun" data-g="${r.t}">Bugünü kaydet</button></div>`;
    if (r.tahminVar && r.gec) { const g = gecikme(r); h += notu({ bas: 'Gecikme hakkında', ...g }); }
    if (gec1) h += notu(gec1);
    if (r.tahminVar && !r.kayitEski) {
      const ds = dusukler(), ileri = r.gec > 0 || r.t > r.ov + 1, dog = ileri ? f.ov : r.ov;
      h += `<ul class="tablo">
      <li><span><i class="renk" style="background:var(--adet)"></i>Sonraki adet</span><b>${r.gec ? 'her an başlayabilir' : tarih(f.s) + `<br><small class="soluk">±${f.pay} gün</small>`}</b></li>
      <li><span><i class="renk" style="background:var(--ov)"></i>Yumurtlama${ileri ? ' (sonraki)' : ''}</span><b>${tarih(dog)}<br><small class="soluk">${!ileri && r.kanit ? r.kanit.tur + ' kaydına göre' : 'tahmini'}</small></b></li>
      <li><span><i class="renk" style="background:var(--tur)"></i>En doğurgan günler</span><b>${aralik(dog - 5, dog)}<br><small class="soluk">en yüksek: ${aralik(dog - 2, dog)}</small></b></li>
      ${r.gec ? '' : `<li><span><i class="renk" style="background:var(--gri)"></i>En az doğurgan günler</span><b>${ds.length ? ds.map(x => aralik(...x)).join('<br>') : 'ayırt edilemiyor'}<br><small class="soluk">korunmasız güvenli gün değildir</small></b></li>`}</ul>`;
    }
    h += u.filter(x => !x.acil).map(x => notu(x, 'uyari')).join('');
    h += `<h2>${st.set.kim === 'esi' ? 'Bugün eşin için' : 'Bugün senin için'}</h2>${oneriL(o.liste.slice(0, 3))}`;
    if (push && sonPush && Date.now() - sonPush > 3 * 864e5) h += `<div class="not uyari"><h3>Bildirimler durmuş görünüyor</h3><p>Son bildirim ${Math.floor((Date.now() - sonPush) / 864e5)} gün önce geldi. GitHub'da Actions sekmesinden “Günlük bildirim” işini yeniden etkinleştir.</p></div>`;
    if (r.cs.length > 1 && Date.now() - (st.set.yedek || 0) > 45 * 864e5) h += `<div class="not"><h3>Yedek al</h3><p>Kayıtlar yalnız bu telefonda. Uygulamayı ana ekrandan silersen gider.</p><button class="dugme ikinci" data-a="disa">Yedeği dışa aktar</button></div>`;
    ic.innerHTML = h;
  }

  function takvim() {
    if (!ay) ay = bg.slice(0, 7);
    const [Y, M] = ay.split('-').map(Number), b = n(ay + '-01'), bosluk = (new Date(b * 864e5).getUTCDay() + 6) % 7, gs = new Date(Date.UTC(Y, M, 0)).getUTCDate();
    let c = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(x => `<span>${x}</span>`).join('') + '<span></span>'.repeat(bosluk);
    for (let i = 0; i < gs; i++) {
      const g = b + i, s = sinif(r, g), k = st.days[iso(g)], ek = s.ov && !s.adet ? ' ov' : '';
      const ad = s.adet === 'gercek' ? 'adet' : s.adet ? 'tahmini adet' : s.ov ? 'tahmini yumurtlama' : SEV[s.seviye];
      c += `<button class="g ${cls(s)}${ek}${g === r.t ? ' bugun' : ''}${k && Object.keys(k).length ? ' kayit' : ''}" data-a="gun" data-g="${g}" aria-label="${tarih(g)}${ad ? ', ' + ad : ''}">${i + 1}</button>`;
    }
    ic.innerHTML = `<div class="ayust"><button data-a="ay" data-v="-1" aria-label="Önceki ay">‹</button><h1>${AY[M - 1]} ${Y}</h1><button data-a="ay" data-v="1" aria-label="Sonraki ay">›</button></div><div class="izgara">${c}</div>
    <ul class="acik"><li><i class="renk" style="background:var(--adet)"></i>Adet</li><li><i class="renk" style="background:var(--adet2);box-shadow:inset 0 0 0 1.5px var(--adet)"></i>Tahmini adet</li><li><i class="renk" style="background:var(--ov)"></i>Yumurtlama</li><li><i class="renk" style="background:var(--tur)"></i>En doğurgan</li><li><i class="renk" style="background:var(--tur2)"></i>Doğurgan</li><li><i class="renk" style="background:var(--tur3);box-shadow:inset 0 0 0 1px var(--tur2)"></i>Belirsizlik payı</li></ul>
    <p class="kucuk soluk" style="margin-top:12px">Renksiz günler düşük olasılıklıdır, korunmasız güvenli gün değildir. Kayıt için güne dokun.</p>
    ${r.tahminVar && !r.kayitEski ? `<h2>Gelecek 6 adet</h2><ul class="tablo">${r.gelecek.map(f => `<li><span>${tarih(f.s, 1)}</span><b class="soluk">±${f.pay} gün</b></li>`).join('')}</ul>` : ''}`;
  }

  function oneriEkran() {
    if (!kim) kim = st.set.kim;
    const o = oneriler(st, r, kim);
    ic.innerHTML = `<h1>Öneriler</h1><p class="soluk">${EVRE[o.evre]}</p>${secim('kimsec', [['kendisi', 'Kendisi için'], ['esi', 'Eşi için']], kim)}
    ${oneriL(o.liste)}${o.hedef.length ? `<h2>${st.set.hedef === 'gebelik' ? 'Gebelik planı' : 'Gebelik istemiyorsanız'}</h2>${oneriL(o.hedef)}` : ''}
    <h2>Ne zaman hekime?</h2>
    <div class="not acil"><h3>Beklemeden 112 veya acil</h3><ul><li>Saatte bir ped/tampon dolduran ve 2 saati aşan kanama</li><li>Bayılma, şiddetli baş dönmesi</li><li>Gebelik ihtimali varken şiddetli veya tek taraflı karın ağrısı, omuz ağrısı</li><li>Kasık ağrısıyla birlikte yüksek ateş</li></ul></div>
    <div class="not uyari"><h3>Randevu alın</h3><ul><li>Döngü sık sık 24 günden kısa veya 38 günden uzunsa</li><li>En kısa ve en uzun döngü farkı 9 günü aşıyorsa</li><li>Kanama 7 günden uzun sürüyorsa</li><li>Art arda 3 adet gelmediyse (gebelik yoksa)</li><li>Adet arasında veya ilişki sonrası kanama varsa</li><li>Ağrı günlük yaşamı engelliyorsa</li></ul></div>
    <h2>Düzenli kontrol</h2><p>30–65 yaş arasında 5 yılda bir HPV testi ulusal tarama programındadır; KETEM ve aile sağlığı merkezinde ücretsiz yapılır.</p>
    <h2>Kaynaklar</h2><ul class="oneri kucuk">${Object.values(KAYNAK).map(k => `<li><a href="${k[1]}" target="_blank" rel="noopener">${kac(k[0])}</a></li>`).join('')}</ul><p class="kucuk soluk">Kaynağı yazmayan öneriler genel destek önerileridir. Uygulama hekim muayenesinin yerini tutmaz.</p>`;
  }

  function gecmis() {
    const i = r.ist, enU = Math.max(38, ...i.uz.filter(x => x.ok).map(x => x.L));
    const l = r.cs.map((c, k) => {
      const u = i.uz.find(x => x.i === k + 1), sp = sapma(st, k), sure = c.e ? n(c.e) - n(c.s) + 1 : null;
      const f = sp && sp.L <= 60 ? (Math.abs(sp.fark) <= 2 ? 'zamanında' : Math.abs(sp.fark) + (sp.fark < 0 ? ' gün erken' : ' gün geç')) : '';
      return `<li style="display:block"><button data-a="gun" data-g="${n(c.s)}"><span style="display:flex;justify-content:space-between;gap:10px"><b>${tarih(n(c.s))} ${c.s.slice(0, 4)}</b><span class="soluk">${f}</span></span><span class="kucuk soluk">${u ? u.L + ' günlük döngü' + (u.ok ? '' : ' (ortalamaya katılmadı)') : 'Süren döngü'}${sure ? ', ' + sure + ' gün kanama' : ''}</span>${u && u.ok ? `<span class="sure" style="display:block;width:${u.L / enU * 100}%"><i style="width:${(sure || i.per) / u.L * 100}%"></i></span>` : ''}</button></li>`;
    }).reverse().join('');
    ic.innerHTML = `<h1>Geçmiş</h1>${r.var ? `<ul class="tablo"><li><span>Beklenen döngü</span><b>${i.L} gün</b></li><li><span>Tahmin belirsizliği</span><b>±${Math.max(1, Math.round(1.3 * i.sd))} gün</b></li><li><span>Beklenen kanama</span><b>${i.per} gün</b></li></ul><p class="kucuk soluk" style="margin-top:8px">${i.adet ? i.adet + ' döngüden hesaplandı; yeni döngülerin ağırlığı daha fazla.' : 'Henüz tamamlanmış döngü yok; ayarlardaki süre kullanılıyor.'}</p><h2>Adet kayıtları</h2><ul class="tablo gecmis">${l}</ul>` : '<p>Henüz kayıt yok.</p>'}
    <button class="dugme ikinci" data-a="baslat" style="margin-top:18px">Eski bir adet ekle</button>`;
  }

  function ayarlar() {
    const s = st.set;
    ic.innerHTML = `<h1>Ayarlar</h1>
    <h2>Bildirimler</h2>${bildirimBolum()}
    <h2>Takip</h2>
    <span class="etiket">Bu telefonu kullanan</span>${cip('s.kim', [['kendisi', 'Kendisi'], ['esi', 'Eşi']], s.kim)}
    <span class="etiket">Amaç</span>${cip('s.hedef', [['takip', 'Yalnız takip'], ['gebelik', 'Gebelik planı'], ['korunma', 'Gebelik istemiyoruz']], s.hedef)}
    <span class="etiket">Durum</span>${cip('s.durum', [['normal', 'Doğal döngü'], ['hormonal', 'Hormonal korunma'], ['gebe', 'Gebelik'], ['emziren', 'Emzirme']], s.durum)}
    <div class="iki" style="margin-top:18px"><div><label for="slen">Döngü (gün)</label><input type="number" inputmode="numeric" id="slen" data-set="len" min="15" max="60" value="${s.len}"></div><div><label for="sper">Kanama (gün)</label><input type="number" inputmode="numeric" id="sper" data-set="per" min="1" max="12" value="${s.per}"></div></div>
    <label for="slut">Yumurtlamadan adete kaç gün?</label><input type="number" inputmode="numeric" id="slut" data-set="luteal" min="9" max="18" value="${s.luteal}"><p class="kucuk soluk" style="margin-top:6px">Tipik değer 14. LH testi veya hekim ölçümüyle biliniyorsa değiştir.</p>
    <h2>Veriler</h2><p class="kucuk soluk">Kayıtlar bu telefonda tutulur, hiçbir yere gönderilmez. İki telefon kendiliğinden eşitlenmez; yedek dosyasıyla aktarılır.</p>
    <button class="dugme ikinci" data-a="disa">Yedeği dışa aktar</button><button class="dugme ikinci" data-a="ice">Yedekten geri yükle</button><button class="dugme sil" data-a="sifirla">Bütün verileri sil</button>`;
  }
  function bildirimBolum() {
    const s = st.set, gizli = `<div class="satir"><span>Kilit ekranında ayrıntı</span>${cip('s.gizli', [['0', 'Göster'], ['1', 'Gizle']], s.gizli ? '1' : '0')}</div><p class="kucuk soluk" style="margin-top:8px">Bugünkü bildirim: “${kac(mesaj(st, bg).bas)}. ${kac(mesaj(st, bg).met)}”</p>`;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return kurulumNotu() || '<p>Bu tarayıcı bildirimi desteklemiyor. iPhone\'da iOS 16.4 veya sonrası gerekir.</p>';
    if (!push) return gizli + '<button class="dugme" data-a="bildirim" style="margin-top:12px">Bildirimleri aç</button>';
    return gizli + `<p style="margin-top:12px">${sonPush ? 'Son bildirim: ' + new Date(sonPush).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Telefon hazır. Son adım: aşağıdaki kodu GitHub\'a ekle.'}</p>
    <div class="kod" id="kod">${kac(kod())}</div><button class="dugme" data-a="kopya" style="margin-top:10px">Kodu kopyala</button>
    <ol class="kucuk"><li>GitHub'da deponu aç: Settings, Secrets and variables, Actions.</li><li>New repository secret: ad <b>BILDIRIM_KODU</b>, değer kopyaladığın kod. İkinci telefon için ad <b>BILDIRIM_KODU_2</b>.</li><li>Actions sekmesi, Günlük bildirim, Run workflow ile dene.</li></ol>
    <p class="kucuk soluk">Bu kod yalnız bu telefona bildirim yollamaya yarar. Kimseyle paylaşma, depo dosyalarına yazma.</p><button class="dugme ikinci" data-a="bildirim">Kodu yenile</button>`;
  }

  // ---------- bildirim kurulumu ----------
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const kod = () => btoa(JSON.stringify(push));
  async function bildirimAc() {
    // iOS: izin isteği doğrudan dokunuşa bağlı olmalı, önce o çağrılır
    const izin = await Notification.requestPermission();
    if (izin !== 'granted') return tost('İzin verilmedi. iPhone Ayarlar, Bildirimler, Ay Defteri’nden açabilirsin.');
    try {
      const reg = await navigator.serviceWorker.ready;
      const eski = await reg.pushManager.getSubscription(); if (eski) await eski.unsubscribe();
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = await crypto.subtle.exportKey('raw', k.publicKey), priv = (await crypto.subtle.exportKey('jwk', k.privateKey)).d;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(pub) });
      push = { sub: sub.toJSON(), pub: b64u(pub), priv, site: location.origin };
      sonPush = 0; await Depo.koy('push', push); await Depo.koy('sonPush', 0);
      const m = mesaj(st, bg); await reg.showNotification(m.bas, { body: m.met, icon: 'icon-180.png', tag: 'gunluk' });
      ciz();
    } catch (e) { tost('Bildirim açılamadı: ' + (e.message || e.name)); }
  }

  // ---------- pencereler ----------
  function ac(h) { pen.innerHTML = `<div><button class="kapat" data-a="kapat">Kapat</button>${h}</div>`; if (!pen.open) pen.showModal(); pen.scrollTop = 0; }
  function gunPen(g) {
    const d = iso(g), k = st.days[d] || {}, s = sinif(r, g), c = st.cycles.find(x => x.s === d), icinde = st.cycles.filter(x => x.s <= d).pop(), ileri = g > r.t;
    let h = `<h1 style="font-size:24px">${tarih(g, 1)}</h1><p class="soluk">${s.adet === 'gercek' ? 'Adet günü. ' : s.adet ? 'Tahmini adet günü. ' : ''}${s.ov ? 'Tahmini yumurtlama. ' : ''}${SEV[s.seviye] ? SEV[s.seviye] + '.' : ''}</p>`;
    if (ileri) return ac(h + '<p>İleri tarihe kayıt girilmez. Bu gün gelince kaydedebilirsin.</p>');
    h += c ? `<button class="dugme sil" data-a="cyclesil" data-d="${d}">Bu adet başlangıcını sil</button>` : `<button class="dugme adet" data-a="s1" data-d="${d}">Adet bu gün başladı</button>`;
    if (icinde && g - n(icinde.s) <= 20 && icinde.e !== d) h += `<button class="dugme ikinci" data-a="e1" data-d="${d}">Adet bu gün bitti (son kanama günü)</button>`;
    h += `<div id="form" data-d="${d}"><span class="etiket">Kanama</span>${cip('flow', FLOW.map((x, i) => [i, x]), k.flow == null ? '' : k.flow)}
    <span class="etiket">Ağrı</span>${cip('pain', PAIN.map((x, i) => [i, x]), k.pain == null ? '' : k.pain)}
    <span class="etiket">Belirtiler ve ruh hâli</span>${cip('sym', SYM.map(x => [x, x]), k.sym || [], true)}
    <span class="etiket">Yumurtlama (LH) testi</span>${cip('lh', [[0, 'Negatif'], [1, 'Pozitif']], k.lh == null ? '' : k.lh)}
    <label for="ftemp">Sabah ısısı (°C, isteğe bağlı)</label><input type="text" inputmode="decimal" id="ftemp" placeholder="36,55" value="${k.temp ? String(k.temp).replace('.', ',') : ''}">
    <label for="fnot">Not</label><textarea id="fnot" maxlength="1000">${kac(k.not)}</textarea></div>
    <button class="dugme" data-a="gunkaydet" style="margin-top:18px">Kaydet</button>`;
    ac(h);
  }
  const tarihPen = (tur) => ac(`<h1 style="font-size:24px">${tur === 's' ? 'Adetin ilk günü' : 'Kanamanın son günü'}</h1><label for="tp">Tarih</label><input type="date" id="tp" max="${bg}" value="${bg}"><button class="dugme adet" data-a="tp" data-t="${tur}" style="margin-top:16px">Kaydet</button>`);

  function baslangic(d, zorla) {
    if (!d || d > bg) return tost('Geçerli bir tarih seç.');
    if (st.cycles.some(c => c.s === d)) return tost('Bu gün zaten kayıtlı.');
    const yakin = st.cycles.find(c => Math.abs(n(c.s) - n(d)) < 15);
    if (yakin && !zorla) return ac(`<h1 style="font-size:24px">Yakın bir kayıt var</h1><p>${tarih(n(yakin.s))} gününde başlayan bir adet zaten kayıtlı. İki adet arası genellikle 15 günden uzundur.</p><button class="dugme adet" data-a="tasi" data-d="${d}" data-e="${yakin.s}">Başlangıcı ${tarih(n(d))} yap</button><button class="dugme ikinci" data-a="ayri" data-d="${d}">Ayrı bir adet olarak ekle</button><p class="kucuk soluk" style="margin-top:14px">Adet arası kanama ise başlangıç olarak ekleme; güne dokunup “Kanama” alanına kaydet.</p>`);
    if (zorla && zorla !== 'ayri') { const c = st.cycles.find(x => x.s === zorla); c.s = d; if (c.e && c.e < d) c.e = null; }
    else st.cycles.push({ s: d, e: null });
    st.cycles.sort((a, b) => a.s < b.s ? -1 : 1);
    const i = st.cycles.findIndex(c => c.s === d), o = st.cycles[i - 1], sonra = st.cycles[i + 1];
    if (o && o.e && o.e >= d) o.e = iso(n(d) - 1);
    if (sonra && st.cycles[i].e >= sonra.s) st.cycles[i].e = null;
    kaydet(); r = hesapla(st, bg); secGun = null;
    const sp = sapma(st, i), y = yorum(sp), sonMu = i === st.cycles.length - 1; gec1 = sonMu && i > 0 ? y : null;
    ciz();
    ac(notu(sonMu ? y : { tip: 'iyi', bas: 'Eski adet eklendi', met: 'Ortalama ve ileri tarihler yeniden hesaplandı.' }) + (r.tahminVar && !r.kayitEski ? `<h2>Güncellenen tarihler</h2><ul class="tablo"><li><span>Sonraki adet</span><b>${r.gec ? 'gecikmiş görünüyor' : `${tarih(r.next, 1)}, ±${r.gelecek[0].pay} gün`}</b></li><li><span>Yumurtlama</span><b>${tarih(r.gec ? r.gelecek[0].ov : r.ov, 1)}</b></li><li><span>Doğurgan günler</span><b>${aralik((r.gec ? r.gelecek[0].ov : r.ov) - 5, r.gec ? r.gelecek[0].ov : r.ov)}</b></li></ul>` : ''));
  }
  function bitis(d) {
    if (!d || d > bg) return tost('Geçerli bir tarih seç.');
    const c = st.cycles.filter(x => x.s <= d).pop();
    if (!c || n(d) - n(c.s) > 20) return tost('Bu tarihe yakın bir başlangıç yok. Önce başlangıcı gir.');
    c.e = d; kaydet(); pen.close(); ciz(); const g = n(d) - n(c.s) + 1; tost(`Kanama ${g} gün olarak kaydedildi`);
  }

  // ---------- yedek ----------
  async function disa() {
    const f = new File([JSON.stringify({ tur: 'aydefteri', ...st })], `ay-defteri-yedek-${bg}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      st.set.yedek = Date.now(); kaydet(); ciz(); tost('Yedek hazırlandı');
    } catch (e) { if (e.name !== 'AbortError') tost('Yedek paylaşılamadı.'); }
  }
  function ice() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      let d = null; try { d = JSON.parse(await i.files[0].text()); } catch (_) {}
      const g = d && d.tur === 'aydefteri' ? gecerli(d) : null;
      if (!g) return tost('Bu dosya Ay Defteri yedeği değil.');
      if (st.cycles.length && !confirm('Bu telefondaki kayıtların yerine yedektekiler gelecek. Devam?')) return;
      st = g; st.set.kuruldu = true; gec1 = null; kim = null; kaydet(); ciz(); tost(`${g.cycles.length} adet kaydı yüklendi`);
    };
    i.click();
  }

  // ---------- olaylar ----------
  const SEKME = { bugun: ['Bugün', '<path d="M4 20V13M9 20V9M14 20V4M19 20v-9"/>', bugunEkran], takvim: ['Takvim', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', takvim], oneri: ['Öneriler', '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.500a4.300 4.300 0 0 1 7.500 2.500c0 5.400-7.500 10-7.500 10z"/>', oneriEkran], gecmis: ['Geçmiş', '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', gecmis], ayar: ['Ayarlar', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', ayarlar] };
  function ciz() {
    bg = Core.bugun(); r = hesapla(st, bg);
    if (!st.set.kuruldu) return ilk();
    const m = $('#menu'); m.hidden = false;
    m.innerHTML = Object.entries(SEKME).map(([k, v]) => `<button data-a="sekme" data-v="${k}"${k === sekme ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${v[1]}</svg>${v[0]}</button>`).join('');
    SEKME[sekme][2]();
  }
  const secili = g => { const e = document.querySelector(`[data-grup="${g}"] [aria-pressed=true]`); return e ? e.dataset.v : null; };
  const A = {
    sekme(b) { sekme = b.dataset.v; if (sekme === 'takvim') ay = null; if (sekme !== 'bugun') secGun = null; ciz(); scrollTo(0, 0); },
    kapat() { pen.close(); },
    cip(b) {
      const g = b.parentNode, ck = 'coklu' in g.dataset, vardi = b.getAttribute('aria-pressed') === 'true', ad = g.dataset.grup, zorunlu = /^(kim|hedef|s\.)/.test(ad);
      if (!ck) g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', String(zorunlu ? true : !vardi));
      if (ad.startsWith('s.')) { const k = ad.slice(2); st.set[k] = k === 'gizli' ? b.dataset.v === '1' : b.dataset.v; if (k === 'kim') kim = null; kaydet(); const y = scrollY; ciz(); scrollTo(0, y); }
    },
    basla() {
      const d = $('#i1').value, L = +$('#i2').value, P = +$('#i3').value;
      if (!d || d > bg) return tost('Son adetin ilk gününü seç.');
      if (!(L >= 15 && L <= 60)) return tost('Döngü 15 ile 60 gün arasında olmalı.');
      if (!(P >= 1 && P <= 12)) return tost('Kanama 1 ile 12 gün arasında olmalı.');
      Object.assign(st.set, { len: L, per: P, kim: secili('kim'), hedef: secili('hedef'), kuruldu: true, yedek: Date.now() });
      const bit = n(d) + P - 1; st.cycles = [{ s: d, e: bit < n(bg) ? iso(bit) : null }];
      kaydet(); ciz(); scrollTo(0, 0);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    },
    serit(b) { secGun = +b.dataset.g; $('#sec').innerHTML = seritMetin(secGun); },
    ay(b) { const [y, m] = ay.split('-').map(Number); ay = new Date(Date.UTC(y, m - 1 + +b.dataset.v, 1)).toISOString().slice(0, 7); takvim(); },
    gun(b) { gunPen(+b.dataset.g); }, baslat() { tarihPen('s'); }, bitir() { tarihPen('e'); },
    tp(b) { b.dataset.t === 's' ? baslangic($('#tp').value) : bitis($('#tp').value); },
    s1(b) { baslangic(b.dataset.d); }, e1(b) { bitis(b.dataset.d); },
    tasi(b) { baslangic(b.dataset.d, b.dataset.e); }, ayri(b) { baslangic(b.dataset.d, 'ayri'); },
    cyclesil(b) { if (!confirm('Bu adet kaydı silinsin mi?')) return; st.cycles = st.cycles.filter(c => c.s !== b.dataset.d); gec1 = null; kaydet(); pen.close(); ciz(); },
    gunkaydet() {
      const d = $('#form').dataset.d, k = {}, tm = $('#ftemp').value.trim().replace(',', '.');
      for (const a of ['flow', 'pain', 'lh']) { const v = secili(a); if (v !== null) k[a] = +v; }
      const s = [...document.querySelectorAll('[data-grup=sym] [aria-pressed=true]')].map(x => x.dataset.v); if (s.length) k.sym = s;
      if (tm) { if (!(+tm >= 34 && +tm <= 42)) return tost('Isı 34 ile 42 arasında olmalı.'); k.temp = +tm; }
      const nt = $('#fnot').value.trim(); if (nt) k.not = nt;
      if (Object.keys(k).length) st.days[d] = k; else delete st.days[d];
      kaydet(); pen.close(); const y = scrollY; ciz(); scrollTo(0, y); tost(k.lh === 1 ? 'Kaydedildi, tahminler LH testine göre güncellendi' : 'Kaydedildi');
    },
    kimsec(b) { kim = b.dataset.v; oneriEkran(); }, disa, ice, bildirim: bildirimAc,
    async kopya() { try { await navigator.clipboard.writeText(kod()); tost('Kod kopyalandı'); } catch (_) { tost('Kopyalanamadı. Koda basılı tutup kopyala.'); } },
    async sifirla() { if (!confirm('Bütün adet kayıtları bu telefondan silinecek. Geri alınamaz. Devam?')) return; st = bos(); gec1 = null; kim = null; sekme = 'bugun'; await kaydet(); ciz(); scrollTo(0, 0); }
  };
  document.addEventListener('click', e => { if (e.target === pen) return pen.close(); const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b); });
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.set; if (!k) return;
    const v = +e.target.value; if (v < +e.target.min || v > +e.target.max || !Number.isInteger(v)) { e.target.value = st.set[k]; return tost(`${e.target.min} ile ${e.target.max} arasında olmalı.`); }
    st.set[k] = v; kaydet(); r = hesapla(st, bg); tost('Kaydedildi');
  });
  // uygulama arka plandan dönünce: gün değiştiyse veya yeni bildirim geldiyse ekranı tazele
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || pen.open || !st.set.kuruldu) return;
    try { sonPush = await Depo.al('sonPush') || sonPush; } catch (_) {}
    if (Core.bugun() !== bg) { gec1 = null; secGun = null; ciz(); }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  yukle().then(ciz);
})();
