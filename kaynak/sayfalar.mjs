// Google için hizmet sayfaları, sitemap.xml ve robots.txt buradan üretilir: node kaynak/sayfalar.mjs
// Hizmet başına tek sayfa vardır. İl ilçe değiştirilmiş kopya sayfa eklemeyin, Google bunu cezalandırır.
import { writeFileSync, readFileSync } from 'node:fs';
const SITE = 'https://atlasreklamtabela.com.tr', V = readFileSync('index.html', 'utf8').match(/\?v=(\d+)/)[1];
const TEL = readFileSync('ortak.js', 'utf8').match(/FIRMA = '(\d+)'/)[1], TELYAZ = TEL.replace(/^90(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4');
const logo = readFileSync('index.html', 'utf8').match(/<svg class="h-8[\s\S]*?<\/svg>/)[0].replace(/class="[^"]*"/, 'class="logo"');
const ORNEK = 'Tasarım örneği: sitedeki tasarım aracında hazırlandı.', IS = 'Kendi yaptığımız neon tabela.';
const H = [
    { ad: 'Neon Tabela', dosya: 'neon-tabela', mod: 'neon', ozet: 'Kafe, spor salonu, kuaför, ev ve etkinlikler için yazınıza özel LED neon tabela.',
        resim: [['../isler/strong-body.jpg', 'Spor salonu için yapılmış neon tabela', IS, 800, 800], ['../isler/keep-going.jpg', 'Keep going yazılı neon tabela', IS, 800, 800]],
        bolum: [['Neon tabela nerede kullanılır?', 'Neon, uzaktan görünmesi gereken kısa yazılarda ve fotoğraf çekilen köşelerde çok iyi durur. Kafe duvarı, spor salonu, kuaför aynası, mağaza vitrini, çocuk odası ve nişan masası en çok istenen yerlerdir.'],
            ['LED neon ile cam neon farkı', 'Bugün neon tabelaların çoğu cam tüp yerine esnek LED neon ile yapılır. Kırılmaz, ısınmaz, düşük voltajla çalışır ve daha az elektrik harcar.'],
            ['Tasarlarken nelere dikkat etmeli?', 'Yazı ne kadar kısa olursa o kadar okunur. İnce el yazısı fontları küçük ölçüde birbirine girer, bu yüzden küçük tabelalarda daha sade bir font seçin. Koyu duvarda her renk parlar, açık duvarda ise güçlü renkler daha iyi görünür.']],
        soru: [['Kendi yazımı ve logomu yaptırabilir miyim?', 'Evet. Tasarım sayfasında yazınızı yazın veya logonuzu yükleyin, duvarda nasıl durduğunu görün ve bize gönderin.'], ['Neon tabelanın fiyatı neye göre değişir?', 'Ölçü, yazının uzunluğu, renk sayısı ve arka panel fiyatı belirler. Tasarımınızı gönderdiğinizde size özel fiyat veririz.']] },
    { ad: 'Kutu Harf Tabela', dosya: 'kutu-harf-tabela', mod: 'kutu', ozet: 'Krom, altın, boyalı, önden veya arkadan ışıklı kutu harf tabelalar.',
        resim: [['hizmet/kutu1.webp', 'Arkadan ışıklı krom kutu harf kuaför tabelası', ORNEK], ['hizmet/kutu2.webp', 'Ampullü retro kutu harf burger tabelası', ORNEK]],
        bolum: [['Kutu harf nedir?', 'Her harfin ayrı ayrı, kalınlığı olan bir kutu şeklinde yapıldığı tabeladır. Dükkan cephesine derinlik katar ve gündüz ışığı yanmadan da kendini gösterir.'],
            ['Önden mi, arkadan mı ışıklı?', 'Önden ışıklı harfin yüzü parlar, uzaktan okunması daha kolaydır. Arkadan ışıklı harfte ışık duvara vurur ve harfin çevresinde hale oluşur, daha şık bir görüntü verir. İkisi birlikte de kullanılabilir.'],
            ['Hangi kaplama seçilmeli?', 'Krom ve altın görünüm kuaför, kuyumcu ve ofislerde çok tercih edilir. Boyalı harf kurumsal renginizi birebir taşır. Ampullü retro model ise kafe ve burgercilere yakışır.']],
        soru: [['Harf yüksekliği kaç santim olmalı?', 'Tabelanın ne kadar uzaktan okunacağına bağlıdır. Karşı kaldırımdan okunacak bir dükkan için 30 ile 60 santim arası sık kullanılır. Cephenizin fotoğrafını gönderirseniz birlikte seçeriz.'], ['Tabelayı cephemde görebilir miyim?', 'Evet. Tasarım sayfasında kendi dükkanınızın fotoğrafını yükleyip harfleri üzerinde görebilirsiniz.']] },
    { ad: 'Işıklı Tabela', dosya: 'isikli-tabela', mod: 'isikli', ozet: 'Market, eczane, büfe ve mağazalar için içten aydınlatmalı kutu tabela.',
        resim: [['hizmet/isikli1.webp', 'Kırmızı zeminli ışıklı market tabelası', ORNEK], ['hizmet/isikli2.webp', 'Beyaz mavi ışıklı eczane tabelası', ORNEK]],
        bolum: [['Işıklı kutu tabela nedir?', 'Tek parça bir kutunun içine LED yerleştirilir, ön yüze yazınız ve logonuz uygulanır. Gece ve gündüz okunduğu için en çok kullanılan dükkan tabelasıdır.'],
            ['Kime uygundur?', 'Bilgisi çok olan işletmelere uygundur. İsim, logo, telefon ve hizmetler aynı yüze sığar. Market, eczane, büfe, lokanta ve tamirciler genellikle bunu seçer.'],
            ['Tüm yüz mü, yalnız yazı mı ışıklı?', 'Tüm yüzü ışıklı tabela daha dikkat çeker. Koyu zeminde yalnız yazının ışıması ise daha sade ve şık görünür.']],
        soru: [['Tabela için izin gerekir mi?', 'Dış cephe tabelaları için belediyeden izin ve ilan vergisi istenebilir. Kurallar belediyeye göre değişir, asmadan önce kendi belediyenize sorun.'], ['Tabela ölçüsünü nasıl alırım?', 'Tabelanın geleceği yerin enini ve boyunu metreyle ölçün, cepheyi düz karşıdan çekin. Bu ikisi fiyat vermemiz için yeterlidir.']] },
    { ad: 'Totem Tabela', dosya: 'totem-tabela', mod: 'totem', ozet: 'Yol kenarı, site girişi ve işletme önü için ayaklı ve ışıklı totem tabela.',
        resim: [['hizmet/totem1.webp', 'Lacivert ışıklı oto yıkama totemi', ORNEK], ['hizmet/totem2.webp', 'Beyaz kırmızı ışıklı petrol totemi', ORNEK]],
        bolum: [['Totem tabela ne işe yarar?', 'Binası yoldan içeride kalan işletmeyi araçla geçen kişiye gösterir. Oto yıkama, petrol istasyonu, sanayi dükkanı, düğün salonu, site ve hastane girişlerinde kullanılır.'],
            ['Dikey mi, direkli mi?', 'Yerden yükselen gövde tipi totem kurumsal görünür. Direkli model ise araçların ve ağaçların üstünden görünmesi gereken yerlere uygundur.'],
            ['Yer seçimi neden önemli?', 'Totemin iki yönden gelen trafiği görmesi ve görüşü kapatmaması gerekir. Zemin, elektrik hattı ve rüzgar da yer seçilirken hesaba katılmalıdır.']],
        soru: [['Totem kaç metre olur?', 'İhtiyaca göre değişir. Tasarım sayfasında ölçüyü değiştirip insan ve araç boyuna göre nasıl durduğunu görebilirsiniz.'], ['İzin gerekir mi?', 'Kaldırım, yol kenarı ve ortak alanlarda genellikle belediye veya karayolları izni gerekir. Üretimden önce izin durumunu netleştirin.']] },
    { ad: 'Araç Giydirme', dosya: 'arac-giydirme', mod: 'arac', ozet: 'Hafif ticari, panelvan ve kamyonet için yazı, logo ve tam araç kaplama.',
        resim: [['hizmet/arac1.webp', 'Arkası kırmızı giydirilmiş panelvan', ORNEK], ['hizmet/arac2.webp', 'Mavi dalgalı giydirilmiş kamyonet', ORNEK]],
        bolum: [['Aracınız gün boyu reklam yapar', 'Servise, dağıtıma veya işe giden araç her gün yüzlerce kişinin önünden geçer. İsminiz ve telefonunuz yazılı bir araç, aynı bölgedeki yeni müşteriye ulaşmanın en kolay yollarından biridir.'],
            ['Üç farklı seçenek', 'Yalnız yazı ve logo en uygun fiyatlı olandır. Arka kısım giydirme, kasayı kaplar ve az malzemeyle güçlü görünür. Tam giydirmede aracın bütün gövdesi kaplanır.'],
            ['Okunur bir tasarım için', 'Araç hareket halindeyken yazı birkaç saniye görülür. İşinizi anlatan bir kelime, isim ve büyük bir telefon numarası yeterlidir.']],
        soru: [['Giydirme sökülünce boya zarar görür mü?', 'Sağlam fabrika boyasında uygun folyo dikkatli söküldüğünde genellikle sorun çıkmaz. Sonradan boyanmış veya kabarmış yerlerde boya kalkabilir, bu yüzden araca önceden bakmak gerekir.'], ['Ruhsata işletmek gerekir mi?', 'Aracın rengi tamamen değişiyorsa ruhsata işlenmesi gerekebilir. Tam giydirmeden önce trafik tescile veya notere sorun.']] },
    { ad: 'Cam Folyo', dosya: 'cam-folyo', mod: 'folyo', ozet: 'Buzlu cam, delikli folyo, kesim yazı ve ışıklı vitrin uygulamaları.',
        resim: [['hizmet/folyo1.webp', 'LED çerçeveli buzlu cam folyolu klinik vitrini', ORNEK], ['hizmet/folyo2.webp', 'Kırmızı delikli folyolu indirim vitrini', ORNEK]],
        bolum: [['Buzlu cam folyosu', 'Işığı geçirir, içeriyi göstermez. Klinik, ofis, kuaför ve muayenehanelerde perde yerine kullanılır. Desenli, geçişli veya logolu yapılabilir.'],
            ['Delikli folyo', 'Dışarıdan bakan kişi baskıyı görür, içerideki kişi gündüz dışarıyı görmeye devam eder. Kampanya ve indirim vitrinlerinde çok kullanılır.'],
            ['LED çerçeve ile birlikte', 'Buzlu camın içten kenarlarını dönen LED ışık, akşam vitrini baştan sona aydınlatır. Dışarıya ayrıca tabela asılamayan yerlerde iyi bir çözümdür.']],
        soru: [['Cam ölçüsünü nasıl almalıyım?', 'Her camın enini ve boyunu çerçevenin içinden ayrı ayrı ölçün. Camın düz karşıdan bir fotoğrafını da çekin.'], ['Folyo sonradan çıkar mı?', 'Evet, cam folyosu sökülebilir. Camda kalan yapışkan uygun temizleyiciyle temizlenir.']] }
];
const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), json = o => JSON.stringify(o).replace(/</g, '\\u003c');
for (const h of H) {
    const url = `${SITE}/${h.dosya}`, wa = `https://wa.me/${TEL}?text=${encodeURIComponent(`Merhaba, ${h.ad.toLocaleLowerCase('tr')} için bilgi almak istiyorum.`)}`;
    const resim = h.resim.map(([src, alt, not, w = 1080, y = 720]) => [src.replace('../', ''), alt, not, w, y]), baslik = `${h.ad} Düzce ve Sakarya | ATLAS REKLAM`, aciklama = `Düzce ve Sakarya'da ${h.ad.toLocaleLowerCase('tr')}. ${h.ozet} Kendiniz tasarlayın, fiyat teklifi alın.`;
    const veri = [{ '@context': 'https://schema.org', '@type': 'Service', name: h.ad, serviceType: h.ad, description: h.ozet, url, image: resim.map(r => `${SITE}/${r[0]}`), areaServed: ['Düzce', 'Sakarya'].map(name => ({ '@type': 'AdministrativeArea', name })), provider: { '@type': 'Organization', name: 'ATLAS REKLAM', url: SITE + '/', telephone: '+' + TEL, logo: `${SITE}/simge/simge-512.png` } }];
    writeFileSync(`${h.dosya}.html`, `<!DOCTYPE html>
<html lang="tr" data-tema="telefon">
<head>
    <!-- Bu dosya kaynak/sayfalar.mjs ile üretilir, elle değiştirmeyin -->
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${e(baslik)}</title>
    <meta name="description" content="${e(aciklama)}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${e(baslik)}">
    <meta property="og:description" content="${e(h.ozet)}">
    <meta property="og:image" content="${SITE}/galeri/paylas.jpg">
    <link rel="icon" href="./simge/simge-192.png">
    <meta name="theme-color" content="#0d0f14">
    <script src="./tema.js?v=${V}"></script>
    <link rel="stylesheet" href="./hizmet/hizmet.css?v=${V}">
    <script type="application/ld+json">${json(veri)}</script>
</head>
<body>
    <header><a href="./" class="marka">${logo}<span>ATLAS REKLAM<small>Düzce • Sakarya</small></span></a><a href="tel:+${TEL}" class="tel">${TELYAZ}</a></header>
    <main>
        <h1>${h.ad} <span>Düzce ve Sakarya</span></h1>
        <p class="ozet">${h.ozet} Yazınızı yazın, renginizi seçin, nasıl duracağını görün ve bize gönderin.</p>
        <p class="dugme"><a href="./#${h.mod}" class="ana">Kendin Tasarla</a><a href="${wa.replace(/&/g, '&amp;')}" target="_blank" rel="noopener" class="wa">WhatsApp'tan Sor</a></p>
        <div class="resim">${resim.map(([src, alt, not, w, y], i) => `<figure><img src="./${src}" alt="${e(alt)}" width="${w}" height="${y}"${i ? ' loading="lazy"' : ''}><figcaption>${not}</figcaption></figure>`).join('')}</div>
        ${h.bolum.map(([b, m]) => `<section><h2>${b}</h2><p>${m}</p></section>`).join('\n        ')}
        <section><h2>Nasıl çalışıyoruz?</h2><ol><li>Tasarımınızı sitede hazırlarsınız ya da fikrinizi WhatsApp'tan anlatırsınız.</li><li>Ölçüye ve malzemeye göre fiyat teklifi göndeririz.</li><li>Onayınızdan sonra üretir, Düzce ve Sakarya'da yerine takarız.</li></ol></section>
        <section><h2>Sık sorulanlar</h2>${h.soru.map(([s, c]) => `<h3>${s}</h3><p>${c}</p>`).join('')}</section>
        <p class="dugme"><a href="./#${h.mod}" class="ana">Tasarlamaya Başla</a><a href="tel:+${TEL}" class="wa">Hemen Ara</a></p>
        <nav aria-label="Diğer hizmetler"><h2>Diğer hizmetler</h2>${H.filter(x => x !== h).map(x => `<a href="./${x.dosya}">${x.ad}</a>`).join('')}</nav>
    </main>
    <footer>ATLAS REKLAM • Düzce ve Sakarya • <a href="tel:+${TEL}">${TELYAZ}</a></footer>
</body>
</html>
`);
}
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...H.map(h => h.dosya)].map(d => `  <url><loc>${SITE}/${d}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
// Ana sayfadaki bağlantılar: Google sayfaları buradan bulur
const i = readFileSync('index.html', 'utf8'), a = '<!-- hizmetler -->', b = '<!-- /hizmetler -->';
if (!i.includes(a)) throw new Error('index.html içinde hizmetler işareti yok');
writeFileSync('index.html', i.slice(0, i.indexOf(a) + a.length) + H.map(h => `<a href="./${h.dosya}" class="underline underline-offset-4 py-2">${h.ad}</a>`).join('') + i.slice(i.indexOf(b)));
