# Atlas Reklam

Düzce ve Sakarya'da çalışan tabela firmasının sitesi ve iş takip paneli. Derlemesiz, düz HTML ve JavaScript; dosyalar olduğu gibi yayınlanır.

## Patronla konuşma

- Türkçe, samimi ve kısa yaz. Teknik terim kullanma, ne değiştiğini ve kendisinin ne yapacağını söyle.
- İşi telefondan yönetir. Bilgisayar gerektiren adımı açıkça belirt.
- Denenmemiş şeye "çalışıyor" deme.
- Müşteriye mesaj göndermek, para harcamak ve ana dala almak (yayın) için onayını al.

## Yayın

- `main` dalı yayındır. Asıl adres Cloudflare'de: https://atlasreklam.pages.dev
- GitHub Pages'teki eski adres de açık kalmalı; müşterilere gönderilmiş eski linkler oradan açılıyor. Yayından sonra ikisini de kontrol et. GitHub yayını bazen başlamaz.
- Repo herkese açık: müşteri bilgisi, e-posta, şifre ya da yedek dosyası ekleme.

| Adres | Dosya | Kim için |
|---|---|---|
| `/` | `index.html`, `musteri.js` | Müşteri: tabela tasarlar, teklif ister |
| `/panel` | `panel.html` | Patron: sipariş, müşteri, kasa, teklif (şifreli) |
| `/usta` | `usta.html`, `usta.js` | Usta: iş listesi ve çizim |
| `/musteri.html` | `musteri.html` | Eski linkleri ana adrese yönlendirir, silme |

## Her değişiklikte

1. Yayınlanan bir dosya değiştiyse sürümü artır: `sw.js` içindeki `CACHE_NAME` ile bütün HTML dosyalarındaki `?v=` numaraları aynı olmalı. Yoksa telefonlarda eski sürüm kalır.
2. Yeni dosya panelde kullanılıyorsa `sw.js` içindeki `ASSETS` listesine ekle; panel internetsiz de açılmalı.
3. Yeni Tailwind sınıfı kullandıysan: `npx tailwindcss@3 -i tailwind.input.css -o tailwind.css --minify && node kaynak/tema.mjs`. İkinci komut gündüz renklerini üretir, atlama.
4. Tarayıcıda telefon boyutunda, gece ve gündüz görünümünde dene.

## Dosyalar

- `ortak.js`: müşteri ve panelin ortak kısmı; WhatsApp numarası (`FIRMA`) ve Firebase adresi yalnız burada.
- `tasarim.js`: tasarım ekranı ve fiyat hesabı; üç sayfa da kullanır.
- `kayit.js`: giriş ve telefonlar arası eşitleme. `teklif.js`, `takip.js`, `pdf.js`: teklif, alacak/montaj, A4 teklif.
- `sahne3d.js`, `kesim/kesim.js`, `motor/veri.js` derlenmiştir, elle değiştirme. Kaynakları `kaynak/` içinde: `cd kaynak && npm install && npm run build`.
- `kaynak/firestore.rules`: veritabanı güvenlik kuralı. Dosyayı değiştirmek yetmez, patronun Firebase konsoluna yapıştırması gerekir. E-postalar burada yer tutucu olarak kalır.

## Bozulmaması gerekenler

- Müşteri ve usta sayfasında maliyet ve birim fiyat görünmez.
- Eski teklif ve takip linkleri (`?` ve `#` kısımları) çalışmaya devam eder.
- Kayıt alanlarının adlarını değiştirme; telefonlardaki ve Firebase'deki eski kayıtlar açılmalı.
- Sayfaya basılan her kullanıcı verisi `esc()` işlevinden geçer.
- Lazer çizimleri milimetredir; ölçü değişikliğini DXF çıktısında doğrula.

## Ajan ofisi

`ajan-ofisi/` ayrı bir iştir: 11 kişilik web tasarım ekibi. `/ofis` ile çalışır. Ekip `ajan-ofisi/ekip.js` içinde tanımlıdır; değiştirince `node ajan-ofisi/uret.cjs` çalıştır. `ajan-ofisi/isler/` müşteri bilgisi içerir, git'e girmez.
