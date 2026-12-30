# Ay Defteri

iPhone ana ekranına eklenen, internetsiz de çalışan adet döngüsü takip uygulaması. Kayıtlar yalnız telefonda durur; bu depoda sağlık verisi yoktur.

## 1. Yayınla

1. GitHub'da yeni ve **Public** bir depo aç (ör. `ay-defteri`).
2. Klasördeki dosyaları deponun köküne yükle: `index.html`, `app.js`, `core.js`, `sw.js`, `manifest.webmanifest`, `icon-180.png`, `icon-512.png`.
3. **Add file > Create new file**: ada `.github/workflows/bildirim.yml` yaz, `bildirim-kopya.txt` içeriğini yapıştır, kaydet.
4. **Settings > Pages**: Deploy from a branch, `main`, `/ (root)`, Save. Adres: `https://KULLANICI.github.io/ay-defteri/`

## 2. iPhone'a ekle

1. Adresi Safari'de aç, **Paylaş > Ana Ekrana Ekle**.
2. Bundan sonra yalnız ana ekrandaki simgeden aç ve verileri orada gir. Safari'deki kayıtlar oraya geçmez.

## 3. Bildirimler (iOS 16.4 ve sonrası)

1. Uygulamada **Ayarlar > Bildirimleri aç**, izin ver, **Kodu kopyala**.
2. GitHub'da **Settings > Secrets and variables > Actions > New repository secret**: ad `BILDIRIM_KODU`, değer kopyalanan kod. İkinci telefon: `BILDIRIM_KODU_2`.
3. **Actions > Günlük bildirim > Run workflow** ile dene.

Her gün TR 09:17 civarında gelir; GitHub yoğunken gecikebilir. Saat `bildirim.yml` içindeki `cron` satırındadır (UTC = TR − 3).
GitHub, 60 gün hareketsiz kalan public depolarda zamanlanmış işleri durdurur. Durursa Actions sekmesinden **Enable workflow** de; uygulama 3 gün bildirim gelmezse uyarır.

## Hesap

- Döngü uzunluğu: son 8 döngünün ağırlıklı ortalaması (her eski döngü × 0,85) + söylenen süre 1 döngülük ön bilgi. 15–60 gün dışı aralıklar eksik kayıt sayılır.
- Yumurtlama = sonraki adet − 14 gün (ayarlanabilir). LH testi veya bazal ısı yükselmesi girilirse o esas alınır.
- Gün olasılığı: Wilcox (NEJM 1995) 6 günlük eğrisi, yumurtlama gününün belirsizliğiyle harmanlanır.

Tanı aracı veya korunma yöntemi değildir.
