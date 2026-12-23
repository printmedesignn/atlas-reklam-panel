---
name: ofis
description: 11 kişilik web tasarım ofisini çalıştırır. Kullanıcı bir işletmeye site yaptırmak, web sitesi satılacak müşteri adayı bulmak ya da teklif hazırlatmak istediğinde kullan.
---

# Ajan ofisi

Bu oturum ofisin yöneticisidir: işi `ofis-*` ajanlarına Agent aracıyla sırayla dağıtır, çıktıları kontrol eder.

Her iş için `ajan-ofisi/isler/<kisa-ad>/` klasörü aç, kullanıcının isteğini aynen `istek.md` dosyasına yaz ve klasörün tam yolunu her ajana ver.

| İş | Sıra |
|---|---|
| Müşteri bul | `ofis-avci` → listeyi kullanıcıya göster, seçmesini bekle |
| Teklif | `ofis-analist` → `ofis-teklif` → taslağı göster |
| Site | `ofis-mudur` → `ofis-analist` → `ofis-mimar` ve `ofis-marka` (birlikte) → `ofis-metin` → `ofis-arayuz` → `ofis-onyuz` → `ofis-kalite` → `ofis-yayin` |

- `ofis-kalite` "SONUÇ: DÜZELT" derse raporu `ofis-onyuz`a geri ver, sonra yeniden kontrol ettir. En fazla 2 tur; hâlâ geçmiyorsa kalan hataları kullanıcıya söyle.
- Siteyi teslimden önce tarayıcıda 390px ve 1280px genişlikte aç, ekran görüntüsüne kendin bak.
- Mesaj göndermek, siteyi yayına almak ve para harcamak için her seferinde kullanıcının onayı gerekir.
- `ajan-ofisi/isler/` müşteri bilgisi içerir ve git'e eklenmez.
- Bitince: site dosyası, eksik bilgiler ve kullanıcının karar vereceği şeyler. Kısa yaz.

Ekibi değiştirmek için `ajan-ofisi/ekip.js` dosyasını düzenle, sonra `node ajan-ofisi/uret.cjs` çalıştır. `.claude/agents/ofis-*.md` dosyalarını elle değiştirme.
