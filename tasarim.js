// Tasarım stüdyosu: neon, kutu harf ve folyo önizlemesi + fiyat hesabı.
// Görüntüyü sahne3d.js (gerçek dokular, 3B harfler) üretir; bu dosya arayüz, ölçü ve fiyattır.
// panel.html içindeki appData, persistData, esc, formatTL, askConfirm, showToast, switchTab, localDate kullanılır.
(() => {
    const CW = 1200;
    const PAGE = document.body.dataset.page, CUSTOMER = PAGE === 'musteri', PLAIN = CUSTOMER || PAGE === 'usta'; // PLAIN: fiyat ve kayıt bölümü olmayan sayfa
    // // müşteri sayfasında fiyat ve lazer çizimi yoktur
    const $ = id => document.getElementById(id);

    // ---------- Seçenekler ----------
    const FONTS = {
        'Pacifico': 400, 'Sacramento': 400, 'Dancing Script': 700, 'Lobster': 400, 'Great Vibes': 400,
        'Comfortaa': 700, 'Tilt Neon': 400, 'Righteous': 400, 'Montserrat': 800, 'Bebas Neue': 400,
        'Anton': 400, 'Oswald': 700, 'Playfair Display': 700, 'Archivo Black': 400, 'Poppins': 800,
        'Cinzel': 800, 'Abril Fatface': 400, 'Bungee': 400, 'Audiowide': 400, 'Kaushan Script': 400
    };
    const JOINED = ['Pacifico', 'Sacramento', 'Dancing Script', 'Lobster', 'Great Vibes', 'Kaushan Script'];
    const LIGHTS = {
        'Sıcak Beyaz': '#ffe0b0', 'Beyaz': '#f4f8ff', 'Kırmızı': '#ff2a2a', 'Pembe': '#ff3fa4', 'Mor': '#a24bff',
        'Mavi': '#2f6bff', 'Buz Mavisi': '#6fdcff', 'Turkuaz': '#12e6d0', 'Yeşil': '#2dff5b', 'Sarı': '#ffe32e',
        'Turuncu': '#ff8a1f'
    };
    const EDGE_LED = { 'Yok': '', 'Günışığı': '#ffd9a0', 'Beyaz': '#eef4ff', 'Mavi': '#2f6bff', 'Kırmızı': '#ff2a2a', 'Yeşil': '#2dff5b', 'Mor': '#a24bff', 'Pembe': '#ff3fa4', 'Turuncu': '#ff8a1f' };
    const PAINTS = {
        'Beyaz': '#f5f5f2', 'Siyah': '#1b1c1f', 'Kırmızı': '#d3202a', 'Bordo': '#6e1423', 'Turuncu': '#f07c12',
        'Sarı': '#f7c81e', 'Yeşil': '#1f8a48', 'Mavi': '#1c56c4', 'Lacivert': '#16264f', 'Mor': '#6b2fa0', 'Pembe': '#e8508f', 'Gri': '#8b9097'
    };
    const PHOTO = 'Kendi fotoğrafım';
    const AMBIENT = ['Aydınlık', 'Loş', 'Karanlık'];
    const METALS = ['Krom', 'Altın Krom', 'Mat Paslanmaz', 'Rose Gold', 'Bakır', 'Siyah Krom'];
    const FRONT_LIT = ['Önden Işıklı', 'Önden + Arkadan'], HALO = ['Arkadan Işıklı', 'Önden + Arkadan', 'Kenardan Işıklı', 'Ampullü (Retro)']; // yüzü ışık geçirmesi gerekenler, ışık rengi seçilenler
    const EDGES = { 'Yüzle Aynı': '', 'Beyaz': '#f5f5f2', 'Siyah': '#1b1c1f', 'Krom': 'Krom', 'Altın Krom': 'Altın Krom' };
    const PATTERNS = ['Düz', 'Jaluzi', 'Dikey Çizgi', 'Geçişli', 'Petek', 'Noktalı', 'Baklava'];
    const FILMS = ['Normal Folyo', 'Delikli Folyo', 'Buzlu (Kumlama)', 'Şeffaf Baskı', 'Kesim Yazı', 'Aynalı Film', 'Koyu Cam Filmi'], PLAIN_FILM = ['Kesim Yazı', 'Buzlu (Kumlama)', 'Aynalı Film', 'Koyu Cam Filmi']; // ikinci liste: zemin rengi seçilmeyenler
    const COVERAGE = { 'Tam Cam': [0, 1], 'Alt Yarı': [0.5, 0.5], 'Üst Yarı': [0, 0.5], 'Orta Şerit': [0.325, 0.35], 'Alt Üçte Bir': [0.667, 0.333], 'Üst Üçte Bir': [0, 0.333] };

    // Kontroller: her mod için şema. Kaydedilen tasarımlar da buna göre doğrulanır.
    const chips = (key, label, options, def) => ({ kind: 'chips', key, label, options, def });
    const color = (key, label, map, def) => ({ kind: 'color', key, label, map, options: Object.keys(map), def });
    const range = (key, label, unit, min, max, def, step = 1) => ({ kind: 'range', key, label, unit, min, max, def, step });
    const text = (key, label, def, max = 60) => ({ kind: 'text', key, label, def, max });
    const fontCtl = def => ({ kind: 'font', key: 'font', label: 'Yazı tipi', options: Object.keys(FONTS), def });
    const when = (ctl, test) => ({ ...ctl, when: test });
    const metalEdge = s => !isMetal(s) && s.lit !== 'Kenardan Işıklı' && METALS.includes(s.edge);
    // Yazının yerine müşterinin logosu geçebilir (neon ve kutu harf)
    const SOURCE = ['Yazı', 'Logom'], byLogo = s => s.kaynak === 'Logom', byText = s => !byLogo(s);
    const logoCtl = [chips('kaynak', 'Ne yapılsın', SOURCE, 'Yazı'), when({ kind: 'logo', key: 'logo', label: 'Logo resmi' }, byLogo), when(chips('logoYon', 'Logoda alınan yer', ['Otomatik', 'Tersi'], 'Otomatik'), s => byLogo(s) && logos[mode]), when(range('logoEsik', 'Eksik çıkan yer varsa kaydırın', '%', 5, 95, 50), s => byLogo(s) && logos[mode])];
    const isMetal = s => s.material !== 'Normal (boyalı)';

    // Kutu harfin dükkanları gerçek fotoğraftır. Eskiden kaydedilmiş tasarımlar çizim dükkanlarıyla açılmaya devam eder; dikey tabela da cepheye onlarla konur.
    const REAL_SHOPS = ['Cadde Mağazası', 'Köşe Dükkan'], OLD_SHOPS = ['Cam Cepheli Mağaza', 'Tenteli Kafe', 'Taş Cephe', 'Modern Siyah Cephe'];
    const onRealShop = s => REAL_SHOPS.includes(s.bg) && (s.layout !== 'Dikey' || s.kaynak === 'Logom');

    // Işıklı kutu, totem ve araçta yüzey baskısı: yazı, görsel, zemin ve süs aynı ayarlarla yapılır
    const SHAPES = { 'Dikdörtgen': 'rect', 'Yuvarlak Köşe': 'round', 'Oval': 'oval' }, CASES = { 'Gri': '#85898f', 'Siyah': '#17181b', 'Beyaz': '#eceded', 'Antrasit': '#35383d', 'Altın': '#b98b3a' }, SUS = ['Düz', 'Alt Şerit', 'Çift Şerit', 'Dalga', 'Çapraz', 'Yay', 'Geometrik', 'Noktalı', 'Geçişli'], ALTTA = ['Alt Şerit', 'Çift Şerit', 'Dalga'], YANDA = ['Çapraz', 'Yay', 'Geometrik', 'Noktalı']; // ALTTA, YANDA: yazı süse binmesin diye yer ayrılanlar
    // Araçların yan yüzü (sahne3d.js ile aynı ölçüler): alan yazının yeri, tam = tam giydirmede kaplanan toplam m²
    const ARAC = { 'Panelvan': { boy: 5.4, alan: [-0.42, 1.02, 2.42, 2.2], tam: 23 }, 'Hafif Ticari': { boy: 4.4, alan: [-0.02, 0.78, 1.98, 1.62], tam: 15 }, 'Kamyonet': { boy: 6, alan: [-0.86, 0.98, 2.96, 3.02], tam: 26 } };
    // Gerçek araç fotoğrafı. maske: kırmızı gölge, yeşil parlama, mavi boyalı sac. kacis: çizgilerin birleştiği nokta, on: ön tekerleğin yeri ve modeldeki yeri,
    // en: ölçülerin alındığı genişlik, ters: ön taraf sağda, yuz: süsün yayıldığı yer, dort: kasanın dört köşesi (düz yüz, öbür ölçüler gerekmez),
    // olcek: x noktasında bir metrenin boyu ve zemin, yatik: sacın yukarı doğru içe yatışı [y, kayma] (hepsi fotoğraf pikseli)
    const GERCEK = {
        'Panelvan': { file: 'arac_panelvan', en: 588, oran: 618 / 1176, ters: true, kacis: [-950, 105], on: [76, -1.52, 15760], olcek: [216, 112, 263], yatik: [[45, 8.5], [85, 2.4], [130, 0], [208, -1], [309, -1]], alan: [-1.92, 1.17, 0.22, 1.84], kasa: [-2.7, 0.1, 0.33, 2.5], yuz: [-2.35, 0.48, 2.7, 2], far: [[446, 153]], stop: [[33, 100]], odak: [0.06, 0.12, 0.34, 0.4] },
        'Kamyonet': { file: 'arac_kamyonet', en: 1200, oran: 2 / 3, dort: [[285.5, 291], [776.5, 63.5], [797, 515], [267, 557]], stop: [[803, 661], [965, 650]], odak: [0.22, 0.15, 0.45, 0.55] },
        'Hafif Ticari': { file: 'arac_hafif', en: 970, oran: 548 / 970, kacis: [2700, 180], on: [470, -1.38, 28563], olcek: [700, 240, 498], yatik: [[60, -41], [100, -28], [150, -14], [233, -6], [262, 0], [548, 0]], alan: [0.13, 1.04, 1.86, 1.72], kasa: [0.15, 0.3, 2.3, 2.2], yuz: [-2.2, 0.24, 2.5, 1.86], far: [[345, 318]], stop: [[924, 268]], odak: [0.62, 0.1, 0.36, 0.46] } };
    const baski = (label, def, base, ink, zemin = () => true) => [
        { kind: 'image', key: 'design', label: 'Logo veya görsel (isteğe bağlı)' }, when(chips('fit', 'Görsel yerleşimi', ['Logo', 'Tüm Yüzey'], 'Logo'), () => Boolean(prints[mode])),
        text('text', `${label} (alt satır için Enter)`, def), fontCtl('Montserrat'), color('ink', 'Yazı rengi', PAINTS, ink), when(color('base', 'Zemin rengi', PAINTS, base), zemin),
        when(chips('sus', 'Zemin süsü', SUS, 'Düz'), zemin), when(color('renk2', 'Süs rengi', PAINTS, 'Siyah'), s => zemin(s) && s.sus !== 'Düz'),
        range('textSize', 'Yazı büyüklüğü', '%', 30, 100, 85), { ...text('altText', 'Küçük alt yazı (telefon, adres…)', '', 50), one: true }];
    const MODES = {
        neon: {
            label: 'Neon', orderType: 'Neon LED',
            controls: [
                ...logoCtl,
                when(text('text', 'Yazı (alt satır için Enter)', 'Atlas'), byText),
                when(fontCtl('Pacifico'), byText),
                color('light', 'Neon rengi', LIGHTS, 'Pembe'),
                chips('power', 'Işık', ['Açık', 'Kapalı'], 'Açık'),
                chips('style', 'Çizgi', ['Tek Hat', 'Kontur (çift hat)'], 'Tek Hat'),
                range('width', 'Neon eni', 'cm', 20, 400, 120),
                chips('plate', 'Pleksi zemin', ['Şeffaf Kontur', 'Şeffaf Dikdörtgen', 'Siyah Dikdörtgen', 'Pleksisiz'], 'Şeffaf Kontur'),
                chips('bg', 'Duvar', ['Kırmızı Tuğla', 'Beyaz Tuğla', 'Koyu Tuğla', 'Siyah Duvar', 'Beton', 'Ahşap', 'Yeşil Bitki', 'Beyaz Duvar', PHOTO], 'Kırmızı Tuğla'),
                chips('ambient', 'Ortam', AMBIENT, 'Loş'),
                range('angle', 'Bakış açısı', '°', -45, 45, 0),
                range('view', 'Görünen duvar genişliği', 'cm', 100, 800, 220, 10)
            ]
        },
        kutu: {
            label: 'Kutu Harf', orderType: 'Kutu Harf',
            controls: [
                { kind: 'ready', key: 'hazir', label: 'Hazır tasarımlar' },
                ...logoCtl,
                when(text('text', 'Yazı (alt satır için Enter)', 'ATLAS'), byText),
                when(fontCtl('Montserrat'), byText),
                chips('material', 'Harf yüzeyi', ['Normal (boyalı)', ...METALS, 'Ahşap'], 'Krom'),
                when(color('paint', 'Harf rengi', PAINTS, 'Kırmızı'), s => !isMetal(s)),
                chips('lit', 'Işık', ['Işıksız', 'Arkadan Işıklı', 'Önden Işıklı', 'Önden + Arkadan', 'Kenardan Işıklı', 'Ampullü (Retro)'], 'Arkadan Işıklı'),
                when(color('light', 'Işık rengi', LIGHTS, 'Sıcak Beyaz'), s => HALO.includes(s.lit)),
                when(chips('edge', 'Harfin yan kenarı', Object.keys(EDGES), 'Yüzle Aynı'), s => !isMetal(s) && s.lit !== 'Kenardan Işıklı'),
                when(range('height', 'Harf yüksekliği', 'cm', 10, 200, 60), byText),
                when(range('height', 'Logo yüksekliği', 'cm', 10, 200, 60), byLogo),
                range('depth', 'Harf derinliği', 'cm', 2, 25, 8),
                when(chips('layout', 'Duruş', ['Ortada', 'Sola Yaslı', 'Sağa Yaslı', 'Dikey'], 'Ortada'), byText),
                chips('mount', 'Montaj', ['Doğrudan Duvara', 'Kompozit Panel Üstü', 'Taşıyıcı Kasa'], 'Kompozit Panel Üstü'),
                when(chips('panelLook', 'Panel görünümü', ['Düz Renk', 'Ahşap', 'Beton', 'Taş', 'Koyu Tuğla'], 'Düz Renk'), s => s.mount === 'Kompozit Panel Üstü'),
                when(color('panel', 'Panel rengi', PAINTS, 'Siyah'), s => s.mount === 'Kompozit Panel Üstü' && s.panelLook === 'Düz Renk'),
                { ...chips('bg', 'Dükkan önü', [...REAL_SHOPS, PHOTO], REAL_SHOPS[0]), old: OLD_SHOPS },
                chips('ambient', 'Zaman', ['Aydınlık', 'Loş', 'Karanlık'], 'Loş'),
                when(range('angle', 'Bakış açısı', '°', -45, 45, -16), s => !onRealShop(s)), // fotoğrafın açısı sabittir
                when(range('view', 'Görünen cephe genişliği', 'cm', 300, 2000, 660, 10), s => !onRealShop(s)),
                when({ ...range('view', 'Tabela yerinin genişliği', 'cm', 300, 2000, 660, 10) }, s => onRealShop(s))
            ]
        },
        folyo: {
            label: 'Folyo', orderType: 'Giydirme',
            controls: [
                { kind: 'ready', key: 'hazir', label: 'Hazır tasarımlar' },
                { kind: 'image', key: 'design', label: 'Folyoya basılacak görsel' },
                when(chips('fit', 'Görsel yerleşimi', ['Kapla', 'Sığdır'], 'Kapla'), () => Boolean(images.design)),
                chips('film', 'Folyo türü', FILMS, 'Delikli Folyo'),
                chips('led', 'Cam kenarı LED ışığı', Object.keys(EDGE_LED), 'Yok'),
                chips('side', 'Bakış', ['Dışarıdan', 'İçeriden'], 'Dışarıdan'),
                text('text', 'Cam yazısı (boş bırakılabilir)', 'ATLAS REKLAM'),
                fontCtl('Montserrat'),
                color('ink', 'Yazı rengi', PAINTS, 'Beyaz'),
                when(color('base', 'Folyo zemin rengi', PAINTS, 'Kırmızı'), s => !PLAIN_FILM.includes(s.film)),
                when(chips('pattern', 'Folyo deseni', PATTERNS, 'Düz'), s => s.film !== 'Kesim Yazı'),
                range('textSize', 'Yazı büyüklüğü', '%', 10, 100, 70),
                chips('textPos', 'Yazının yeri', ['Ortada', 'Üstte', 'Altta'], 'Ortada'),
                { ...text('altText', 'Küçük alt yazı (saat, telefon…)', '', 50), one: true },
                chips('frame', 'Çerçeve', ['Yok', 'İnce', 'Çift'], 'Yok'),
                chips('cover', 'Kaplanan alan', Object.keys(COVERAGE), 'Tam Cam'),
                when(range('angle', 'Bakış açısı', '°', -40, 40, 0), s => !realWindow(s)),
                range('width', 'Cam eni', 'cm', 30, 1000, 250, 5),
                range('height', 'Cam boyu', 'cm', 30, 500, 180, 5),
                chips('bg', 'Dükkan', ['Hazır Vitrin', PHOTO], 'Hazır Vitrin'),
                chips('ambient', 'Zaman', ['Aydınlık', 'Loş', 'Karanlık'], 'Aydınlık')
            ]
        },
        isikli: {
            label: 'Işıklı Kutu', orderType: 'Işıklı Kutu',
            controls: [
                { kind: 'ready', key: 'hazir', label: 'Hazır tasarımlar' },
                ...baski('Tabeladaki yazı', 'ATLAS REKLAM', 'Kırmızı', 'Beyaz'),
                chips('lit', 'Işık', ['Tüm Yüz Işıklı', 'Yalnız Yazı Işıklı', 'Işıksız'], 'Tüm Yüz Işıklı'),
                chips('shape', 'Kutunun şekli', Object.keys(SHAPES), 'Dikdörtgen'),
                color('edge', 'Kasa rengi', CASES, 'Gri'),
                range('width', 'Tabela eni', 'cm', 40, 1000, 400, 5),
                range('height', 'Tabela boyu', 'cm', 30, 300, 100, 5),
                range('depth', 'Kasa derinliği', 'cm', 6, 40, 15),
                chips('bg', 'Dükkan önü', [...REAL_SHOPS, PHOTO], REAL_SHOPS[0]),
                chips('ambient', 'Zaman', ['Aydınlık', 'Loş', 'Karanlık'], 'Loş'),
                when(range('angle', 'Bakış açısı', '°', -45, 45, -16), s => !onRealShop(s)),
                range('view', 'Tabela yerinin genişliği', 'cm', 300, 2000, 660, 10)
            ]
        },
        totem: {
            label: 'Totem', orderType: 'Totem',
            controls: [
                { kind: 'ready', key: 'hazir', label: 'Hazır tasarımlar' },
                ...baski('Totemdeki yazı', 'ATLAS', 'Lacivert', 'Beyaz'),
                chips('yon', 'Yazının yönü', ['Dikey', 'Yatay'], 'Dikey'), chips('yer', 'Yazının yeri', ['Ortada', 'Üstte'], 'Ortada'),
                chips('govde', 'Totem türü', ['Yere Oturan', 'Direkli'], 'Yere Oturan'),
                chips('lit', 'Işık', ['Tüm Yüz Işıklı', 'Yalnız Yazı Işıklı', 'Işıksız'], 'Yalnız Yazı Işıklı'),
                color('edge', 'Gövde rengi', CASES, 'Gri'),
                range('height', 'Toplam yükseklik', 'cm', 150, 1000, 400, 10),
                range('width', 'Totem eni', 'cm', 40, 400, 120, 5),
                when(range('kutuBoy', 'Tabela kısmının boyu', 'cm', 40, 500, 180, 5), s => s.govde === 'Direkli'),
                range('depth', 'Kasa derinliği', 'cm', 10, 60, 25),
                { kind: 'chips', key: 'bg', label: 'Yer', options: ['Cadde Kenarı', PHOTO], def: 'Cadde Kenarı' },
                chips('ambient', 'Zaman', ['Aydınlık', 'Loş', 'Karanlık'], 'Loş'),
                range('angle', 'Bakış açısı', '°', -45, 45, -18),
                when(range('view', 'Fotoğraftaki genişlik', 'cm', 200, 3000, 800, 10), s => s.bg === PHOTO)
            ]
        },
        arac: {
            label: 'Araç', orderType: 'Araç Giydirme',
            controls: [
                { kind: 'ready', key: 'hazir', label: 'Hazır tasarımlar' },
                chips('arac', 'Araç', ['Hafif Ticari', 'Panelvan', 'Kamyonet'], 'Panelvan'),
                color('boya', 'Aracın rengi', PAINTS, 'Beyaz'),
                chips('cover', 'Giydirme', ['Yalnız Yazı', 'Arka Kısım', 'Tam Giydirme'], 'Arka Kısım'),
                ...baski('Araçtaki yazı', 'ATLAS REKLAM', 'Kırmızı', 'Beyaz', s => s.cover !== 'Yalnız Yazı'),
                chips('bg', 'Görünüm', ['Örnek Araç', PHOTO], 'Örnek Araç'),
                when(range('width', 'Kaplanan yerin eni', 'cm', 50, 1300, 280, 5), s => s.bg === PHOTO),
                when(range('height', 'Kaplanan yerin boyu', 'cm', 30, 400, 120, 5), s => s.bg === PHOTO),
                chips('ambient', 'Zaman', ['Aydınlık', 'Loş', 'Karanlık'], 'Aydınlık'),
                when(range('angle', 'Bakış açısı', '°', -45, 45, -26), s => s.bg !== PHOTO && !GERCEK[s.arac])
            ]
        }
    };
    const YENI = ['isikli', 'totem', 'arac'], fotoArac = () => mode === 'arac' && usesPhoto(); // araç fotoğrafında kaplanan yer dört köşeyle seçilir

    // Başlangıç birim fiyatları ÖRNEKTİR; kullanıcı değiştirince appData.designPrices içinde saklanır.
    const PRICES = {
        neon_led: ['Neon LED (₺ / m)', 180], neon_pleksi: ['Pleksi (₺ / m²)', 1200], neon_adaptor: ['Adaptör (₺ / adet)', 450],
        neon_iscilik: ['İşçilik (₺)', 600], neon_montaj: ['Yol & montaj (₺)', 500],
        kutu_normal: ['Normal harf (₺ / cm / harf)', 45], kutu_krom: ['Krom harf (₺ / cm / harf)', 90], kutu_isik: ['Işık farkı (₺ / cm / harf)', 15],
        kutu_ahsap: ['Ahşap harf (₺ / cm / harf)', 70], kutu_kenar: ['Metal kenar farkı (₺ / cm / harf)', 20], kutu_ampul: ['Ampullü ışık (₺ / cm / harf)', 35], kutu_desen: ['Desenli panel (₺ / m²)', 1400],
        kutu_panel: ['Kompozit panel (₺ / m²)', 900], kutu_kasa: ['Taşıyıcı kasa (₺ / m)', 400], kutu_montaj: ['Yol & montaj (₺)', 1500],
        folyo_normal: ['Normal folyo (₺ / m²)', 350], folyo_delikli: ['Delikli folyo (₺ / m²)', 550], folyo_buzlu: ['Buzlu folyo (₺ / m²)', 450],
        folyo_seffaf: ['Şeffaf baskı (₺ / m²)', 500], folyo_kesim: ['Kesim yazı (₺ / m²)', 400], folyo_led: ['Kenar LED (₺ / m)', 150],
        folyo_ayna: ['Aynalı film (₺ / m²)', 500], folyo_koyu: ['Koyu cam filmi (₺ / m²)', 400],
        isikli_yuz: ['Işıklı yüz, baskılı (₺ / m²)', 1800], isikli_oyma: ['Oyma kompozit yüz (₺ / m²)', 2400], isikli_kasa: ['Kasa profili (₺ / m)', 450], isikli_led: ['İç aydınlatma (₺ / m²)', 900], isikli_montaj: ['Yol & montaj (₺)', 1500],
        totem_yuz: ['Totem yüzü (₺ / m²)', 2200], totem_govde: ['Konstrüksiyon (₺ / m)', 3500], totem_led: ['İç aydınlatma (₺ / m²)', 900], totem_temel: ['Beton temel (₺)', 5000], totem_montaj: ['Vinç & montaj (₺)', 6000],
        arac_folyo: ['Araç folyosu, baskılı (₺ / m²)', 550], arac_iscilik: ['Uygulama işçiliği (₺ / m²)', 300], arac_hazirlik: ['Tasarım ve hazırlık (₺)', 750],
        folyo_uygulama: ['Uygulama işçiliği (₺ / m²)', 150], folyo_montaj: ['Yol & montaj (₺)', 500]
    };
    const LIGHT_PASS = { 'Normal Folyo': 0.3, 'Delikli Folyo': 0.45, 'Buzlu (Kumlama)': 1, 'Şeffaf Baskı': 0.85, 'Kesim Yazı': 0.15, 'Aynalı Film': 0.25, 'Koyu Cam Filmi': 0.4 }; // folyonun arkadan gelen ışığı geçirmesi
    const FILM_PRICE = { 'Normal Folyo': 'folyo_normal', 'Delikli Folyo': 'folyo_delikli', 'Buzlu (Kumlama)': 'folyo_buzlu', 'Şeffaf Baskı': 'folyo_seffaf', 'Kesim Yazı': 'folyo_kesim', 'Aynalı Film': 'folyo_ayna', 'Koyu Cam Filmi': 'folyo_koyu' };

    // ---------- Durum ----------
    const images = { design: null }, gorseli = m => m === 'folyo' ? images.design : prints[m] || null;              // folyo görseli (yalnızca bellekte)
    const photos = { neon: null, kutu: null, folyo: null, isikli: null, totem: null, arac: null }, prints = { isikli: null, totem: null, arac: null }, logos = { neon: null, kutu: null };
    const defaultsFor = m => {
        const s = { ledManual: 0, cutGap: 0.4, cutCap: 0, cutWhat: 'Yazı + Kontur', cutSide: 'İç + Dış', cutPlate: '', cutMargin: 0, cutScrew: 5, cutCable: 3, cutInset: 12, cutLed: m === 'neon' ? 3 : 0, cutLedEdge: 2, waste: 10, margin: 40, vat: false, pos: [0.5, 0.42], quad: [[0.2, 0.2], [0.8, 0.2], [0.8, 0.75], [0.2, 0.75]] };
        MODES[m].controls.forEach(c => { if (!['image', 'ready', 'logo'].includes(c.kind)) s[c.key] = c.def; });
        if (m === 'kutu' || m === 'isikli') s.pos = [0.5, null]; if (m === 'totem') s.pos = [0.5, 0.5];    // null: dükkanın tabela alanına otomatik yerleş
        return s;
    };
    const state = { neon: defaultsFor('neon'), kutu: defaultsFor('kutu'), folyo: defaultsFor('folyo'), isikli: defaultsFor('isikli'), totem: defaultsFor('totem'), arac: defaultsFor('arac') };
    if (CUSTOMER) { state.neon.text = 'Dükkanım'; state.kutu.text = 'DÜKKAN'; state.folyo.text = 'DÜKKANIM'; state.isikli.text = state.arac.text = 'DÜKKANIM'; state.totem.text = 'DÜKKANIM'; }
    state.arac.arac = 'Hafif Ticari'; // sayfa gerçek araç fotoğrafıyla açılır; kayıtlı tasarımlar bozulmasın diye varsayılan değişmez
    let mode = 'neon', projectName = '', opened = false, ready = false, frame = 0;
    let canvas, ctx, hit = null, cost = null;

    const price = key => {
        const v = appData.designPrices && appData.designPrices[key];
        return Number.isFinite(v) && v >= 0 ? v : PRICES[key][1];
    };
    const usesPhoto = () => state[mode].bg === PHOTO && photos[mode];
    // Gerçek vitrin fotoğrafı: dışarıdan bakışta ve ölçüsü fotoğraftaki cama yakın camlarda. Diğerleri çizim vitrinde görünür.
    const realWindow = s => !(s.bg === PHOTO && photos.folyo) && s.side === 'Dışarıdan' && window.Sahne3D ? engine().fitWindow(s.width, s.height) : null;
    const realScene = () => mode === 'folyo' ? (realWindow(state.folyo) ? 'Vitrin' : '') : shopName();

    // ---------- Çizim yardımcıları ----------
    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
        return c;
    }
    function roundRect(c, x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        c.beginPath(); c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    // Yazıyı 200 px'lik temel boyutta yerleştirir; çizerken ölçeklenir.
    const BASE = 200;
    const scratch = makeCanvas(8, 8).getContext('2d');
    function makeBlock(str, font, align, vertical) {
        const css = `${FONTS[font]} ${BASE}px "${font}"`;
        scratch.font = css;
        scratch.textAlign = 'left';
        const cap = scratch.measureText('H').actualBoundingBoxAscent || BASE * 0.7;
        let rows = str.split('\n').map(r => r.trim()).filter(Boolean);
        if (vertical) rows = rows.join('').split('').filter(ch => ch !== ' ');
        const step = vertical ? cap * 1.6 : BASE * 1.12;
        const m = rows.map(t => scratch.measureText(t));
        const widths = m.map(v => v.actualBoundingBoxLeft + v.actualBoundingBoxRight);
        const full = Math.max(0, ...widths);
        let y0 = Infinity, y1 = -Infinity, y = 0;
        const lines = rows.map((t, i) => {
            // Ş kuyruğu gibi sarkan parçalar alt satırın harfine değmesin
            if (i) y += vertical ? step : Math.max(step, m[i - 1].actualBoundingBoxDescent + m[i].actualBoundingBoxAscent + BASE * 0.04);
            y0 = Math.min(y0, y - m[i].actualBoundingBoxAscent); y1 = Math.max(y1, y + m[i].actualBoundingBoxDescent);
            const free = full - widths[i];
            const x = (align === 'left' ? 0 : align === 'right' ? free : free / 2) + m[i].actualBoundingBoxLeft;
            return { t, x, y };
        });
        if (!lines.length) { y0 = 0; y1 = 0; }
        lines.forEach(l => { l.x -= full / 2; l.y -= (y0 + y1) / 2; }); // merkez = (0,0)
        return { css, lines, w: full, h: y1 - y0, cap, letters: rows.join('').replace(/\s/g, '').length };
    }
    function drawBlock(c, b, cx, cy, s, how) {
        if (b.logo) { c.drawImage(b.logo, cx - b.w * s / 2, cy - b.h * s / 2, b.w * s, b.h * s); return; }
        c.save();
        c.translate(cx, cy); c.scale(s, s);
        c.font = b.css; c.textAlign = 'left'; c.lineJoin = 'round'; c.lineCap = 'round';
        b.lines.forEach(l => how(l.t, l.x, l.y));
        c.restore();
    }
    function hintText(msg) {
        ctx.save(); ctx.font = '600 24px Inter, sans-serif'; ctx.textAlign = 'center';
        const w = ctx.measureText(msg).width + 40, x = canvas.width / 2;
        ctx.fillStyle = 'rgba(0,0,0,.72)'; roundRect(ctx, x - w / 2, 16, w, 46, 14); ctx.fill();
        ctx.fillStyle = '#fbbf24'; ctx.fillText(msg, x, 47); ctx.restore();
    }
    let bare = false, forced = null; // tanıtım görseli: ölçü yazısı yok, gösterinin istenen anı çizilir
    function dimension(x0, x1, y, label) {
        if (bare) return;
        y = Math.min(y, canvas.height - 14);
        ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.moveTo(x0, y - 9); ctx.lineTo(x0, y + 9); ctx.moveTo(x1, y - 9); ctx.lineTo(x1, y + 9); ctx.stroke();
        ctx.font = '700 23px Inter, sans-serif'; ctx.textAlign = 'center';
        const w = ctx.measureText(label).width + 18, cx = Math.max(w / 2, Math.min(canvas.width - w / 2, (x0 + x1) / 2));
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,.65)'; roundRect(ctx, cx - w / 2, y - 16, w, 32, 8); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(label, cx, y + 8); ctx.restore();
    }

    // ---------- Sahneye verilecek ölçü ve maskeler (motor metre kullanır) ----------
    const engine = () => window.Sahne3D;
    const blockCanvas = (b, k, pad, how) => {
        const cv = makeCanvas(b.w * k + pad * 2, b.h * k + pad * 2), g = cv.getContext('2d', { willReadFrequently: true });
        drawBlock(g, b, cv.width / 2, cv.height / 2, k, how || ((t, x, y) => g.fillText(t, x, y)));
        return cv;
    };
    const glyphs = new Map(), glyph = (b, q) => { const key = JSON.stringify([b.css, q, b.lines, Boolean(b.logo) || document.fonts.check(b.css)]); if (!glyphs.has(key)) { if (glyphs.size > 120) glyphs.clear(); glyphs.set(key, blockCanvas(b, q, 6)); } return glyphs.get(key); };
    // Logodan maske: zeminden ayrılan yerler alınır, kırıntılar atılır, kenar boşluğu kırpılır
    function logoBlock(m) {
        const s = state[m], im = logos[m], none = { w: 0, h: 0, cap: 1, lines: [], letters: 0, css: 'logo' }; if (!im) return none;
        const key = `logo ${im.id} ${s.logoYon} ${s.logoEsik}`; if (im.block && im.block.css === key) return im.block;
        const k = Math.min(1, 1000 / Math.max(im.width, im.height)), src = makeCanvas(im.width * k, im.height * k), g = src.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, src.width, src.height);
        const { data, w, h, level, dark } = inkOf(src, true), cut = Math.min(250, Math.max(5, level + (s.logoEsik - 50) * 2.4)), flip = dark === (s.logoYon === 'Tersi'), on = new Float32Array(w * h);
        for (let i = 0; i < on.length; i++) { const v = Math.min(1, Math.max(0, (cut - data[i]) / 36 + 0.5)); on[i] = flip ? 1 - v : v; }
        const seen = new Uint8Array(w * h), keep = [], stack = new Int32Array(w * h); let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
        for (let i = 0; i < on.length; i++) { // birbirine değen noktalar bir parçadır
            if (seen[i] || on[i] < 0.5) continue;
            let n = 0, top = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; stack[top++] = i; seen[i] = 1; const cells = [];
            while (top) { const j = stack[--top], x = j % w, y = j / w | 0; n++; cells.push(j); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const [q, ok] of [[j - 1, x > 0], [j + 1, x < w - 1], [j - w, y > 0], [j + w, y < h - 1]]) if (ok && !seen[q] && on[q] >= 0.5) { seen[q] = 1; stack[top++] = q; } }
            if (n < Math.max(14, w * h * 0.00012)) { for (const j of cells) on[j] = 0; continue; }
            keep.push(y1 - y0 + 1); bx0 = Math.min(bx0, x0); by0 = Math.min(by0, y0); bx1 = Math.max(bx1, x1); by1 = Math.max(by1, y1);
        }
        if (!keep.length) return im.block = { ...none, css: key };
        const W = bx1 - bx0 + 1, H = by1 - by0 + 1, cv = makeCanvas(W, H), c = cv.getContext('2d', { willReadFrequently: true }), out = c.createImageData(W, H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.data[(y * W + x) * 4 + 3] = Math.round(on[(y + by0) * w + x + bx0] * 255);
        c.putImageData(out, 0, 0);
        return im.block = { css: key, logo: cv, w: W, h: H, cap: H, letters: keep.length, tall: keep.reduce((t, v) => t + v, 0), lines: [{ t: '', x: -W / 2, y: H / 2 }] };
    }
    const signBlock = (m, align, vertical) => byLogo(state[m]) ? logoBlock(m) : makeBlock(state[m].text, state[m].font, align, vertical);
    // Neon hattı harfin orta çizgisinden çıkarılır; uzunluk da buradan ölçülür.
    const pathCache = new Map();
    function neonGeometry() {
        const s = state.neon, b = signBlock('neon', 'center', false);
        if (!b.w || !engine()) return { w: 0, h: 0, length: 0, paths: [], key: '' };
        const key = s.style + b.css + JSON.stringify(b.lines);
        if (!pathCache.has(key)) {
            const k = Math.min(150 / b.cap, 3000 / b.w, 1800 / b.h), raw = engine().neonPaths(blockCanvas(b, k, 6), s.style !== 'Tek Hat');
            const xs = raw.flat().map(p => p[0]), ys = raw.flat().map(p => p[1]), min = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), max = a => a.reduce((m, v) => Math.max(m, v), -Infinity);
            const x0 = min(xs), x1 = max(xs), y0 = min(ys), y1 = max(ys);
            if (pathCache.size > 30) pathCache.clear();
            pathCache.set(key, { pw: Math.max(1, x1 - x0), ph: y1 - y0, paths: raw.map(p => p.map(([x, y]) => [x - (x0 + x1) / 2, y - (y0 + y1) / 2])) });
        }
        const g = pathCache.get(key), cm = s.width / g.pw;
        return { w: s.width, h: g.ph * cm, cm, paths: g.paths, key, length: g.paths.reduce((t, p) => t + engine().pathLength(p), 0) * cm };
    }
    function strokePaths(paths, cv, scale, width, flip = -1) {
        const g = cv.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round'; g.lineWidth = width; g.translate(cv.width / 2, cv.height / 2);
        paths.forEach(p => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * scale, y * scale * flip)); if (p.length === 1) g.lineTo(p[0][0] * scale + 0.01, p[0][1] * scale * flip); g.stroke(); });
        return cv;
    }
    function neonSign() {
        const s = state.neon, n = neonGeometry(); if (!n.paths.length) return null;
        const w = n.w / 100, h = n.h / 100, m = n.cm / 100, glowW = w + 1.6, glowH = h + 1.6, px = 360 / glowW, plate = { 'Şeffaf Kontur': 'contour', 'Şeffaf Dikdörtgen': 'clear', 'Siyah Dikdörtgen': 'black' }[s.plate];
        const pp = 420 / (w + 0.2), sign = { paths: n.paths, metersPerPx: m, w, h, color: LIGHTS[s.light], on: s.power === 'Açık', plate, glowW, glowH, glowMask: strokePaths(n.paths, makeCanvas(glowW * px, glowH * px), m * px, 0.0105 * px) };
        if (plate === 'contour') { sign.plateMask = strokePaths(n.paths, makeCanvas((w + 0.2) * pp, (h + 0.2) * pp), m * pp, 0.09 * pp); sign.plateMeters = 1 / pp; }
        return { sign, w, h };
    }
    function kutuGeometry() {
        const s = state.kutu, align = s.layout === 'Sola Yaslı' ? 'left' : s.layout === 'Sağa Yaslı' ? 'right' : 'center';
        const b = signBlock('kutu', align, s.layout === 'Dikey'), cmPer = s.height / b.cap;
        return { b, cmPer, w: b.w * cmPer, h: b.h * cmPer, pad: s.height * 0.3 };
    }
    function kutuSign() {
        const s = state.kutu, { b, cmPer, w: wc, h: hc, pad } = kutuGeometry(); if (!b.w) return null;
        const k = Math.min(300 / b.cap, 3600 / b.w, 3000 / b.h), w = wc / 100, h = hc / 100, glowW = w + 1.4, glowH = h + 1.4, px = 360 / Math.max(glowW, glowH), gm = makeCanvas(glowW * px, glowH * px), g = gm.getContext('2d', { willReadFrequently: true });
        drawBlock(g, b, gm.width / 2, gm.height / 2, cmPer / 100 * px, (t, x, y) => g.fillText(t, x, y));
        const sign = { mask: blockCanvas(b, k, 6), metersPerPx: cmPer / 100 / k, depth: s.depth / 100, material: s.material, color: PAINTS[s.paint], light: LIGHTS[s.light], lit: { 'Önden Işıklı': 'front', 'Arkadan Işıklı': 'back', 'Önden + Arkadan': 'both', 'Kenardan Işıklı': 'side', 'Ampullü (Retro)': 'bulb' }[s.lit] || '', edge: isMetal(s) ? '' : EDGES[s.edge], night: s.ambient !== 'Aydınlık', glowMask: gm, glowW, glowH };
        if (sign.lit === 'bulb') { // ampuller harfin orta hattına eşit aralıkla dizilir
            const H = s.height / 100, q = Math.min(150 / b.cap, 3000 / b.w, 1800 / b.h), m = cmPer / 100 / q, step = Math.max(0.035, H * 0.13) / m; let r, all, lost;
            const put = (c, x, y) => { const spots = engine().bulbSpots(glyph(c, q), step, r); lost += spots.lost; for (const [px, py] of spots) { const v = [x * q + px, py - y * q]; if (!all.some(o => Math.hypot(v[0] - o[0], v[1] - o[1]) < step * 0.6)) all.push(v); } };
            for (const size of b.logo ? [1, 0.8, 0.62, 0.48, 0.36, 0.27] : [1, 0.8, 0.62, 0.48]) { // ince çizgili yazı tipinde bütün ampuller küçülür
                r = Math.min(0.03, H * 0.036) * size / m; all = []; lost = 0;
                if (b.logo || JOINED.includes(s.font)) put(b, 0, 0); // el yazısında harfler bağlıdır, ötekilerde her harf tek başına dizilir
                else for (const l of b.lines) { let at = ''; for (const ch of l.t) {
                    at += ch; if (!ch.trim()) continue; scratch.font = b.css; scratch.textAlign = 'left'; const v = scratch.measureText(ch), x0 = l.x + scratch.measureText(at).width - v.width, L = v.actualBoundingBoxLeft, W = v.actualBoundingBoxRight, U = v.actualBoundingBoxAscent, D = v.actualBoundingBoxDescent;
                    put({ css: b.css, w: L + W, h: U + D, lines: [{ t: ch, x: (L - W) / 2, y: (U - D) / 2 }] }, x0 + (W - L) / 2, l.y + (D - U) / 2);
                } }
                if (lost <= all.length * 0.06) break;
            }
            sign.bulbs = all.map(([x, y]) => [x * m, y * m]); sign.bulbSize = r * m;
        }
        if (onRealShop(s)) Object.assign(sign, { satin: true, night: true });
        if (s.mount === 'Kompozit Panel Üstü') sign.panel = { w: w + pad / 50, h: h + pad / 50, color: PAINTS[s.panel], look: s.panelLook === 'Düz Renk' ? '' : s.panelLook };
        if (s.mount === 'Taşıyıcı Kasa') sign.rails = s.layout === 'Dikey' ? [[0, 0, 0.1, h]] : b.lines.map(l => [0, -(l.y - b.cap / 2) * cmPer / 100, w, 0.1]);
        return { sign, w, h };
    }
    const egik = (W, H) => Math.min(W * 0.26, H * 0.8); // çapraz süsün eni
    // Yüzey baskısı. R: yazının sığacağı yer (piksel), zemin: boyanacak mı, isik: yalnız ışık alan yerler (gerisi siyah)
    function yuzey(c, s, R, { zemin = true, isik = false, oval = false } = {}) {
        const [X, Y, W, H] = R, im = gorseli(mode), tam = im && s.fit === 'Tüm Yüzey';
        if (zemin && !isik) {
            c.fillStyle = PAINTS[s.base]; c.fillRect(X, Y, W, H); c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); c.fillStyle = PAINTS[s.renk2];
            if (s.sus === 'Alt Şerit') c.fillRect(X, Y + H * 0.84, W, H * 0.16);
            if (s.sus === 'Çift Şerit') { c.fillRect(X, Y + H * 0.8, W, H * 0.035); c.fillRect(X, Y + H * 0.865, W, H * 0.135); }
            if (YANDA.includes(s.sus) && s.sus !== 'Çapraz') { const e = egik(W, H), S = X + W; // sağ uçta
                if (s.sus === 'Yay') for (const [d, a] of [[e * 0.16, 0.4], [0, 1]]) { c.globalAlpha = a; c.beginPath(); c.ellipse(S + e * 0.35, Y + H * 0.62, e * 1.2 + d, H * 0.95 + d, 0, 0, 7); c.fill(); }
                if (s.sus === 'Geometrik') { const h = H / 4, w = e * 0.235; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let t = 0; t < 2; t++) { const n = (i * 7 + j * 5 + t * 3) % 6, a = [1, 0.75, 0.5, 0.85, 0.3, 0.6][n] * (j < 3 ? 1 : n % 2); if (!a) continue; const x1 = S - j * w, x0 = x1 - w, y0 = Y + i * h; c.globalAlpha = a; c.beginPath(); if (t) { c.moveTo(x1, y0); c.lineTo(x1, y0 + h); c.lineTo(x0, y0 + h / 2); } else { c.moveTo(x0, y0 - h / 2); c.lineTo(x0, y0 + h / 2); c.lineTo(x1, y0); } c.fill(); } }
                if (s.sus === 'Noktalı') { const q = Math.min(e / 7, H / 9), n = Math.ceil(e / q); for (let j = 0; j <= n; j++) for (let y = Y - q; y < Y + H + q; y += q) { c.beginPath(); c.arc(S - j * q, y + (j % 2 ? q / 2 : 0), q * 0.66 * (1 - j / (n + 1)), 0, 7); c.fill(); } }
            }
            if (s.sus === 'Dalga') for (const [k, a] of [[0.7, 0.45], [0.78, 1]]) { c.globalAlpha = a; c.beginPath(); c.moveTo(X, Y + H * (k + 0.1)); c.bezierCurveTo(X + W * 0.3, Y + H * (k - 0.14), X + W * 0.6, Y + H * (k + 0.24), X + W, Y + H * (k - 0.06)); c.lineTo(X + W, Y + H); c.lineTo(X, Y + H); c.fill(); }
            if (s.sus === 'Çapraz') { const e = egik(W, H); for (const [d, a] of [[0, 1], [e * 0.22, 0.45]]) { c.globalAlpha = a; c.beginPath(); c.moveTo(X + W - e - d, Y + H); c.lineTo(X + W - e * 0.35 - d, Y); c.lineTo(d ? X + W - e * 0.35 - d * 0.35 : X + W, Y); c.lineTo(d ? X + W - e - d * 0.35 : X + W, Y + H); c.fill(); } }
            if (s.sus === 'Geçişli') { const g = c.createLinearGradient(X, Y, X + W * 0.4, Y + H); g.addColorStop(0, PAINTS[s.renk2] + '00'); g.addColorStop(1, PAINTS[s.renk2]); c.fillStyle = g; c.fillRect(X, Y, W, H); }
            c.restore();
        }
        if (tam && !isik) { const k = Math.max(W / im.width, H / im.height); c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); c.drawImage(im, X + (W - im.width * k) / 2, Y + (H - im.height * k) / 2, im.width * k, im.height * k); c.restore(); }
        const pay = Math.min(W, H) * (oval ? 0.17 : 0.09), alt = zemin && ALTTA.includes(s.sus) ? H * 0.17 : 0; let x = X + pay, y = Y + pay, w = W - pay * 2, h = H - pay * 2 - alt; if (alt) h += pay * 0.5; if (zemin && YANDA.includes(s.sus)) w -= egik(W, H) * 1.1 - pay * 0.4;
        const b = makeBlock(s.text, s.font, 'center', false), sub = s.altText.trim();
        if (im && !tam) { // logo: geniş yüzde solda, dik yüzde üstte
            const yalniz = !b.w && !sub, yan = w > h * 1.5, bw = yalniz ? w : yan ? w * 0.3 : w, bh = yalniz || yan ? h : h * 0.4, k = Math.min(bw / im.width, bh / im.height); c.drawImage(im, x + (bw - im.width * k) / 2, y + (bh - im.height * k) / 2, im.width * k, im.height * k);
            if (yan) { x += bw + pay * 0.6; w -= bw + pay * 0.6; } else { y += bh + pay * 0.6; h -= bh + pay * 0.6; }
        }
        let cap = 0; c.fillStyle = PAINTS[s.ink]; const dik = s.yon === 'Dikey', a = sub && makeBlock(sub, 'Poppins', 'center', false), yaz = (q, cy, k) => drawBlock(c, q, x + w / 2, cy, k, (t, u, v) => c.fillText(t, u, v));
        const k = b.w ? (dik ? Math.min(h * (a ? 0.84 : 1) / b.w, w * 0.8 / b.h) : Math.min(w / b.w, h * (a ? 0.68 : 1) / b.h)) * s.textSize / 100 : 0, bh = dik ? b.w : b.h, ka = a ? Math.min(w * 0.94 / a.w, h * 0.17 / a.cap, b.w ? k * b.cap * 0.55 / a.cap : 1e9) : 0, ara = a && b.w ? Math.max(k * b.cap * 0.34, ka * a.cap * 0.7) : 0, tum = bh * k + ara + (a ? a.h * ka : 0), ust = y + (h - tum) * (s.yer === 'Üstte' ? 0.1 : 0.5);
        if (b.w) { if (dik) { c.save(); c.translate(x + w / 2, ust + bh * k / 2); c.rotate(-Math.PI / 2); drawBlock(c, b, 0, 0, k, (t, u, v) => c.fillText(t, u, v)); c.restore(); } else yaz(b, ust + b.h * k / 2, k); cap = b.cap * k; } if (a) yaz(a, ust + tum - a.h * ka / 2, ka); return cap;
    }
    const yazilar = s => [s.text, s.font, document.fonts.check(`40px "${s.font}"`), document.fonts.check('40px "Poppins"')];
    // Kasanın baskılı yüzü ve ışık haritası: ışık ortada biraz güçlü, kenarda biraz zayıftır
    function yuzler(s, w, h) {
        const k = Math.min(2048 / Math.max(w, h), 900), W = w * k, H = h * k, oval = s.shape === 'Oval', yuz = makeCanvas(W, H), isik = makeCanvas(W, H), c = yuz.getContext('2d'), g = isik.getContext('2d'), full = s.lit === 'Tüm Yüz Işıklı'; yuzey(c, s, [0, 0, W, H], { oval });
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H); if (full) g.drawImage(yuz, 0, 0); else yuzey(g, s, [0, 0, W, H], { isik: true, oval });
        const e = Math.min(W, H) * 0.32; g.globalCompositeOperation = 'multiply'; for (const [x0, y0, x1, y1] of [[0, 0, e, 0], [W, 0, W - e, 0], [0, 0, 0, e], [0, H, 0, H - e]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, full ? '#b4b4b4' : '#e2e2e2'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fillRect(0, 0, W, H); } return { yuz, isik, tam: full };
    }
    function isikliSign() {
        const s = state.isikli, w = s.width / 100, h = s.height / 100, glowW = w + 1.4, glowH = h + 1.4, px = 360 / Math.max(glowW, glowH), gm = makeCanvas(glowW * px, glowH * px), g = gm.getContext('2d', { willReadFrequently: true }), x = (gm.width - w * px) / 2, y = (gm.height - h * px) / 2;
        g.beginPath(); if (s.shape === 'Oval') g.ellipse(gm.width / 2, gm.height / 2, w * px / 2, h * px / 2, 0, 0, 7); else g.rect(x, y, w * px, h * px); g.fill();
        return { sign: { kutu: true, w, h, depth: s.depth / 100, shape: SHAPES[s.shape], edge: CASES[s.edge], ...yuzler(s, w, h), lit: s.lit === 'Işıksız' ? '' : s.lit === 'Tüm Yüz Işıklı' ? 'front' : 'yazi', color: PAINTS[s.base], night: true, glowMask: gm, glowW, glowH }, w, h };
    }
    function totemSign() {
        const s = state.totem, w = s.width / 100, h = s.height / 100, direk = s.govde === 'Direkli', boxH = direk ? Math.min(h - 0.4, s.kutuBoy / 100) : Math.max(h * 0.8, h - 0.3);
        return { sign: { totem: true, w, h, boxH, direk, depth: s.depth / 100, shape: 'rect', edge: CASES[s.edge], ...yuzler(s, w, boxH), lit: s.lit === 'Işıksız' ? '' : 'yazi', color: PAINTS[s.base] }, w, h };
    }
    function aracSign() { // yan yüzün boyası: araç rengi, kaplama, yazı ve sac ek yerleri
        const s = state.arac, G = GERCEK[s.arac], A = engine().araclar[s.arac], W = 2048, k = W / A.boy, H = Math.round(3.2 * k), yuz = makeCanvas(W, H), c = yuz.getContext('2d'), X = x => (x + A.boy / 2) * k, Y = y => H - y * k, [x0, y0, x1, y1] = G && G.alan || A.alan, R = [X(x0), Y(y1), (x1 - x0) * k, (y1 - y0) * k], tam = s.cover === 'Tam Giydirme', [t0, u0, t1, u1] = G && G.yuz || A.kasa || [-A.boy / 2, 0, A.boy / 2, A.yuk], T = [X(t0), Y(u1), (t1 - t0) * k, (u1 - u0) * k]; // T: süsün yayıldığı yüz
        // ters: ön taraf sağdaysa süs arkaya, yani sola gelsin diye aynalanır (yazı ve görsel aynalanmaz)
        const zemin = (o, [a, b, w, h]) => { const ayna = G && G.ters && !(prints.arac && s.fit === 'Tüm Yüzey'); if (ayna) { c.save(); c.translate(a * 2 + w, 0); c.scale(-1, 1); } yuzey(c, o, [a, b, w, h]); if (ayna) c.restore(); };
        const [ka, kb, kd, ke] = G && G.kasa || [x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06], Z = tam ? T : [X(ka), Y(ke), (kd - ka) * k, (ke - kb) * k];
        if (YANDA.includes(s.sus) && s.cover !== 'Yalnız Yazı') { const e = egik(Z[2], Z[3]) * 0.95, sag = R[0] + R[2]; if (G && G.ters) { R[0] = Math.max(R[0], Z[0] + e); R[2] = sag - R[0]; } else R[2] = Math.min(sag, Z[0] + Z[2] - e) - R[0]; }
        c.fillStyle = PAINTS[s.boya]; c.fillRect(0, 0, W, H);
        if (tam) { const yaz = { ...s, text: '', altText: '' }, im = prints.arac; if (im && s.fit !== 'Tüm Yüzey') prints.arac = null; c.fillStyle = PAINTS[s.base]; c.fillRect(0, 0, W, H); zemin(yaz, T); prints.arac = im; }
        else if (s.cover === 'Arka Kısım') { const im = prints.arac; if (s.fit !== 'Tüm Yüzey') prints.arac = null; zemin({ ...s, text: '', altText: '' }, Z); prints.arac = im; } // logo zeminde değil, yazının yanında çizilir
        const ust = prints.arac && s.fit === 'Tüm Yüzey' ? prints.arac : null; if (ust) prints.arac = null; yuzey(c, { ...s, sus: s.cover === 'Yalnız Yazı' ? 'Düz' : s.sus }, R, { zemin: false }); if (ust) prints.arac = ust;
        if (G) return { sign: { arac: s.arac, yuz }, w: A.boy, h: A.yuk }; // fotoğrafta kapı çizgileri zaten var
        const cizgi = (pts, w = 0.009, a = 0.6) => { c.strokeStyle = `rgba(8,9,11,${a})`; c.lineWidth = w * k; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); }, kol = (x, y) => { c.fillStyle = 'rgba(10,11,13,.85)'; roundRect(c, X(x), Y(y), 0.17 * k, 0.045 * k, 0.02 * k); c.fill(); };
        const bel = A.yuk * 0.52, dip = 0.42, tepe = A.cam[2][1] + 0.07, [k0, k1] = A.kapi;
        cizgi([[k1, tepe], [k1, dip], [A.teker[0] + 0.44, dip]]); cizgi([[k1, tepe], [A.cam[3][0] - 0.02, tepe], [k0 + 0.1, A.cam[0][1] - 0.02], [k0 + 0.12, A.teker[0] < k0 ? dip : 0.86]]); kol(k1 - 0.25, bel - 0.02);
        if (A.surgu) { const [a, b] = A.surgu; cizgi([[a, tepe + 0.06], [a, dip], [b, dip], [b, tepe + 0.06], [a, tepe + 0.06]]); cizgi([[b, bel + 0.02], [A.alan[2] + 0.06, bel + 0.02]], 0.016, 0.5); kol(a + 0.05, bel - 0.02); }
        c.fillStyle = 'rgba(14,15,17,.93)'; const son = A.kasa ? k1 - 0.02 : A.boy / 2; c.fillRect(X(-A.boy / 2), Y(0.47), (son + A.boy / 2) * k, 0.2 * k); // alt plastik
        return { sign: { arac: s.arac, yuz }, w: A.boy, h: A.yuk };
    }
    function drawOpen(clean) { // totem ve araç: sokak kenarında
        const W = canvas.width, H = canvas.height, s = state[mode], c = currentSign(), oran = W / H, view = mode === 'totem' ? Math.max(c.h * 1.22 * oran, c.w * 1.5) : c.w * 1.3; hit = null;
        ctx.drawImage(engine().render({ mode, sign: c.sign, signKey: c.key + s.ambient, view, ambient: s.ambient, angle: s.angle }, W, H), 0, 0);
        const uc = [[-c.w / 2, 0], [c.w / 2, 0], [-c.w / 2, c.h], [c.w / 2, c.h]].map(([x, y]) => engine().project(x, y, mode === 'arac' ? 0.9 : 0, W, H)), xs = uc.map(q => q[0]), ys = uc.map(q => q[1]); hit = [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) - Math.min(...xs) + 40, Math.max(...ys) - Math.min(...ys) + 40];
        if (mode === 'totem') dimension(uc[0][0], uc[1][0], Math.max(uc[0][1], uc[1][1]) + 40, `${s.width} × ${s.height} cm`);
    }
    function drawVehiclePhoto(clean) {
        const s = state.arac, W = canvas.width, H = canvas.height, quad = s.quad.map(([x, y]) => [x * W, y * H]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), en = Math.max(60, Math.min(1200, Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2])))), cv = makeCanvas(en, Math.min(1400, en * s.height / s.width)), dark = { 'Loş': 0.45, 'Karanlık': 0.75 }[s.ambient] || 0;
        yuzey(cv.getContext('2d', { willReadFrequently: true }), s, [0, 0, cv.width, cv.height], { zemin: s.cover !== 'Yalnız Yazı' }); ctx.drawImage(photos.arac, 0, 0, W, H); warp(cv, quad);
        if (dark) { ctx.fillStyle = `rgba(5,8,22,${dark})`; ctx.fillRect(0, 0, W, H); }
        dimension(quad[3][0], quad[2][0], Math.max(quad[2][1], quad[3][1]) + 34, `${s.width} × ${s.height} cm`); hit = quad; if (!clean) corners(quad);
    }
    // Gerçek araç fotoğrafına kaplama: yan yüzün düz çizimi sacın eğimine oturtulur, fotoğraftaki gölge ve parlamalar üstünde kalır
    const aracFoto = {}; let sacOnbellek = { key: '' }, surulen = 1; // surulen: videoda kaplamanın arabaya geçişi
    const gercekArac = () => mode === 'arac' && !usesPhoto() && GERCEK[state.arac.arac] || null;
    function aracYukle(G) {
        const o = aracFoto[G.file]; if (o && !o.hata) return o.hazir ? o : null;
        const y = aracFoto[G.file] = {}, al = ad => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = `./doku/${ad}.webp`; });
        Promise.all([al(G.file), al(G.file + '_maske')]).then(([foto, maske]) => { Object.assign(y, { foto, maske, hazir: true }); redraw(); }, () => { y.hata = true; showToast('Araç fotoğrafı yüklenemedi, internetinizi kontrol edin'); });
        return null;
    }
    const mesgul = () => { const G = gercekArac(), o = G && aracFoto[G.file]; return G ? Boolean(!o || (!o.hazir && !o.hata)) : engine().busy(); };
    function sacBoya(G, f, duz) { // duz: aracSign'ın yan yüz çizimi
        const W = canvas.width, H = canvas.height, k = G.en / W, mc = makeCanvas(W, H), m = mc.getContext('2d', { willReadFrequently: true }); m.drawImage(f.maske, 0, 0, W, H);
        const im = m.getImageData(0, 0, W, H), O = im.data, tw = duz.width, th = duz.height, S = duz.getContext('2d').getImageData(0, 0, tw, th).data, A = engine().araclar[state.arac.arac], tk = tw / A.boy, T = G.dort && kareye(G.dort), K = A.kasa, [vx, vy] = G.kacis || [], [ox, om, oz] = G.on || [], t0 = 1 / (vx - ox), [qx, qs, qy] = G.olcek || [], yatik = G.yatik || [[0, 0], [1, 0]];
        for (let y = 0, o = 0; y < H; y++) {
            const py = (y + 0.5) * k; let i = 1; while (i < yatik.length - 1 && yatik[i][0] < py) i++; const [a, b] = [yatik[i - 1], yatik[i]], kay = a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (py - a[0]) / (b[0] - a[0])));
            for (let x = 0; x < W; x++, o += 4) {
                const al = O[o + 2]; if (al < 2) { O[o + 3] = 0; continue; }
                let X, Y; if (T) { const px = (x + 0.5) * k, w = T[6] * px + T[7] * py + T[8]; X = K[0] + (T[0] * px + T[1] * py + T[2]) / w * (K[2] - K[0]); Y = K[3] - (T[3] * px + T[4] * py + T[5]) / w * (K[3] - K[1]); }
                else { const d = vx - ((x + 0.5) * k - kay), ol = d / (vx - qx); X = om + (1 / d - t0) * oz; Y = (vy + (qy - vy) * ol - py) / (qs * ol); }
                const u = Math.max(0, Math.min(tw - 1.01, (X + A.boy / 2) * tk - 0.5)), v = Math.max(0, Math.min(th - 1.01, th - Y * tk - 0.5)), ix = u | 0, iy = v | 0, fx = u - ix, fy = v - iy, p = (iy * tw + ix) * 4, g = O[o] / 255, h = O[o + 1];
                for (let c = 0; c < 3; c++) { const q = p + c, z = (S[q] * (1 - fx) + S[q + 4] * fx) * (1 - fy) + (S[q + tw * 4] * (1 - fx) + S[q + tw * 4 + 4] * fx) * fy; O[o + c] = z * g + (255 - z * g) * h / 255 + 20 * g * g * (1 - z / 255); }
                O[o + 3] = al;
            }
        }
        m.putImageData(im, 0, 0); return mc;
    }
    function drawRealVehicle(G) {
        const s = state.arac, W = canvas.width, H = canvas.height, f = aracYukle(G); hit = null; ctx.fillStyle = '#20242c'; ctx.fillRect(0, 0, W, H); if (!f) return;
        const c = currentSign(); if (sacOnbellek.key !== c.key + W) sacOnbellek = { key: c.key + W, sac: sacBoya(G, f, c.sign.yuz) };
        ctx.drawImage(f.foto, 0, 0, W, H); if (surulen >= 1) ctx.drawImage(sacOnbellek.sac, 0, 0); else if (surulen > 0) { const w = Math.max(1, Math.round(W * surulen)); const x = G.ters ? 0 : W - w; ctx.drawImage(sacOnbellek.sac, x, 0, w, H, x, 0, w, H); }
        const tint = { 'Loş': '#7f8fb4', 'Karanlık': '#363f5e' }[s.ambient]; if (!tint) return;
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
        const k = W / G.en, b = W / 970; for (const [[x, y], r, renk] of [...(G.far || []).map(q => [q, 70, '255,240,205']), ...G.stop.map(q => [q, 34, '255,40,25'])]) { const g = ctx.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * b); g.addColorStop(0, `rgba(${renk},.85)`); g.addColorStop(0.18, `rgba(${renk},.4)`); g.addColorStop(1, `rgba(${renk},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } ctx.restore();
    }
    let signCache = { key: '' };
    function currentSign() { // yalnızca tabelanın kendisi değişince yeniden kurulur
        const { bg, view, angle, pos, waste, margin, vat, ledManual, quad, ambient, cutGap, cutCap, cutWhat, cutSide, cutPlate, cutMargin, cutScrew, cutCable, cutInset, cutLed, cutLedEdge, ...own } = state[mode], key = JSON.stringify([mode, own, byLogo(own) && logos[mode] ? logos[mode].id : 0, ...(YENI.includes(mode) ? [prints[mode] ? prints[mode].id : 0, yazilar(own)] : []), shopName() ? 'foto' : ambient !== 'Aydınlık']);
        if (signCache.key !== key) signCache = { key, ...({ neon: neonSign, kutu: kutuSign, isikli: isikliSign, totem: totemSign, arac: aracSign }[mode]()) };
        return signCache;
    }
    // Uzun yazıda cephe kendiliğinden genişler. Kendi fotoğrafında ölçek kullanıcınındır, değişmez.
    const shopName = () => (mode === 'kutu' || mode === 'isikli') && onRealShop(state[mode]) ? state[mode].bg : '';
    const viewOf = c => shopName() ? Math.max(state[mode].view / 100, (c.w || 0) + 0.7, ((c.h || 0) + 0.16) / engine().shopRatio(shopName())) : Math.max(state[mode].view / 100, mode === 'kutu' && !usesPhoto() && c.w ? Math.max(c.w * 1.25 + 0.2, (c.h + 1.9) * canvas.width / canvas.height) : 0);
    function drawSign(clean) {
        const s = state[mode], W = canvas.width, H = canvas.height, photo = usesPhoto(), c = currentSign(), v = viewOf(c), vh = v * H / W, auto = s.pos[1] === null, shop = shopName();
        const place = mode !== 'neon' && !OLD_SHOPS.includes(s.bg) ? OLD_SHOPS[3] : s.bg === PHOTO ? MODES[mode].controls.find(x => x.key === 'bg').def : s.bg;
        ctx.drawImage(engine().render({ mode: mode === 'neon' ? mode : 'kutu', place, shop, ...(shop ? shopMoment(clean) : {}), panel: s.mount === 'Kompozit Panel Üstü' && s.panelLook === 'Düz Renk' && s.panel !== 'Siyah' ? PAINTS[s.panel] : '', panelLook: s.mount === 'Kompozit Panel Üstü' && s.panelLook !== 'Düz Renk' ? s.panelLook : '', photo, photoId: photo ? photo.id : 0, view: v, ambient: s.ambient, angle: s.angle, sign: c.sign, signKey: c.key + shop.length, signW: c.w, signH: c.h, vertical: s.layout === 'Dikey' && byText(s), align: { 'Sola Yaslı': 'left', 'Dikey': 'left', 'Sağa Yaslı': 'right' }[s.layout], auto, x: (s.pos[0] - 0.5) * v, y: (0.5 - (auto ? 0.35 : s.pos[1])) * vh }, W, H), 0, 0);
        hit = null; if (!c.sign) return;
        const [x, y, z] = engine().signCenter(), hw = c.w / 2, hh = c.h / 2, pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([a, b]) => engine().project(x + a, y + b, z, W, H));
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), t = Math.min(...ys), rr = Math.max(...xs), bt = Math.max(...ys);
        hit = [l - 30, t - 30, rr - l + 60, bt - t + 60];
        const extra = mode === 'neon' ? (c.sign.plate ? 0.055 : 0.02) : c.sign.panel ? (c.sign.panel.h - c.h) / 2 : 0.05, low = engine().project(x, y - hh - extra, z, W, H)[1], under = shop ? Math.max(low, bt) : low;
        const size = `${Math.round(c.w * 100)} × ${Math.round(c.h * 100)} cm`;
        dimension(pts[0][0], pts[1][0], under + 34, mode !== 'kutu' || byLogo(s) ? size : `${size} • harf ${s.height} cm`);
        if (!clean && c.w > v) hintText('Tabela kadraja sığmıyor: görünen genişliği artırın');
    }
    // ---------- Folyo ----------
    // Yazının camdaki yeri ve boyu; alt yazı onun üçte biri kadardır. Lazer ölçüsü de aynı katsayıyı kullanır.
    const textFit = s => (s.textPos === 'Ortada' ? 0.9 : 0.44) - (s.altText.trim() ? 0.14 : 0);
    function textPlace(s, b, W, h) {
        const mid = h * { 'Üstte': 0.27, 'Altta': 0.73 }[s.textPos] || h / 2, k = b.w ? Math.min(W * 0.92 / b.w, h * textFit(s) / b.h) * s.textSize / 100 : 0, sub = s.altText.trim(); if (!sub) return { k, y: mid };
        const a = makeBlock(sub, 'Poppins', 'center', false), ka = Math.min(W * 0.86 / a.w, h * 0.11 / a.cap, b.w ? k * b.cap * 0.34 / a.cap : 1e9), gap = b.w ? Math.max(a.h * ka * 0.9, b.cap * k * 0.3) : 0, all = b.h * k + gap + a.h * ka;
        return { k, y: mid - all / 2 + b.h * k / 2, small: { b: a, k: ka, y: mid + all / 2 - a.h * ka / 2 } };
    }
    // Desen, folyodan kesilip çıkarılan yerlerdir: oradan cam görünür. Ölçüler santimetredir.
    function cutPattern(c, s, W, y0, h) {
        if (s.pattern === 'Düz') return;
        const cm = W / s.width; c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; c.beginPath();
        if (s.pattern === 'Jaluzi') for (let y = y0 + 6 * cm; y < y0 + h; y += 8.5 * cm) c.rect(0, y, W, 2.5 * cm);
        if (s.pattern === 'Dikey Çizgi') for (let x = 6 * cm; x < W; x += 8.5 * cm) c.rect(x, y0, 2.5 * cm, h);
        if (s.pattern === 'Noktalı') for (let y = y0 + 5 * cm, r = 0; y < y0 + h; y += 7.8 * cm, r++) for (let x = (r % 2 ? 9.5 : 5) * cm; x < W; x += 9 * cm) { c.moveTo(x + 2.1 * cm, y); c.arc(x, y, 2.1 * cm, 0, 7); }
        c.fill(); c.beginPath(); c.lineWidth = 1.3 * cm;
        if (s.pattern === 'Baklava') for (let x = -h; x < W + h; x += 16 * cm) { c.moveTo(x, y0); c.lineTo(x + h, y0 + h); c.moveTo(x, y0 + h); c.lineTo(x + h, y0); }
        if (s.pattern === 'Petek') { const r = 9 * cm, dx = r * Math.sqrt(3); for (let y = y0, n = 0; y < y0 + h + r; y += r * 1.5, n++) for (let x = n % 2 ? dx / 2 : 0; x < W + dx; x += dx) for (let i = 0; i < 3; i++) { const p = a => [x + r * Math.cos(a * Math.PI / 3 + Math.PI / 6), y + r * Math.sin(a * Math.PI / 3 + Math.PI / 6)]; c.moveTo(...p(i)); c.lineTo(...p(i + 1)); } }
        c.stroke();
        if (s.pattern === 'Geçişli') { const g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0.05, 'rgba(0,0,0,1)'); g.addColorStop(0.3, 'rgba(0,0,0,.72)'); g.addColorStop(0.62, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y0, W, h); }
        c.restore();
    }
    function filmLayer(target) {
        const s = state.folyo;
        const W = Math.round(target), H = Math.max(20, Math.min(1600, Math.round(target * s.height / s.width)));
        const cv = makeCanvas(W, H), c = cv.getContext('2d', { willReadFrequently: true });
        const [f0, f1] = COVERAGE[s.cover], y0 = H * f0, h = H * f1, inside = s.side === 'İçeriden';
        const rim = Math.max(1, 0.8 / s.width * W); // folyo cam kenarına kadar gitmez, ince boşluk kalır
        c.save(); c.beginPath(); c.rect(rim, y0 + (f0 ? 0 : rim), W - rim * 2, h - (f0 ? 0 : rim) - (f0 + f1 < 0.99 ? 0 : rim)); c.clip();
        if (inside) { c.translate(W, 0); c.scale(-1, 1); }
        const frosted = s.film === 'Buzlu (Kumlama)', cut = s.film === 'Kesim Yazı';
        if (frosted) { c.fillStyle = 'rgba(236,242,246,.8)'; c.fillRect(0, y0, W, h); }
        const solid = frosted ? c.fillStyle : { 'Aynalı Film': 'rgba(120,130,140,.9)', 'Koyu Cam Filmi': 'rgba(13,15,19,.84)' }[s.film] || PAINTS[s.base];
        if (!cut && !frosted) { c.fillStyle = solid; c.fillRect(0, y0, W, h); }
        if (!cut) cutPattern(c, s, W, y0, h);
        const im = images.design;
        if (im) {
            const k = (s.fit === 'Kapla' ? Math.max : Math.min)(W / im.width, h / im.height);
            c.save(); if (frosted) c.globalAlpha = 0.75;
            c.drawImage(im, (W - im.width * k) / 2, y0 + (h - im.height * k) / 2, im.width * k, im.height * k); c.restore();
        }
        const b = makeBlock(s.text, s.font, 'center', false);
        if (b.w) {
            const { k, y, small } = textPlace(s, b, W, h);
            if (!cut && !im && !['Düz', 'Geçişli'].includes(s.pattern)) { // yazının arkası dolu kalır ki desene karışmasın
                const pad = Math.max(b.cap * k * 0.38, W * 0.02), bw = Math.min(W, Math.max(b.w * k, small ? small.b.w * small.k : 0) + pad * 2.4), top = y - b.h * k / 2 - pad, low = (small ? small.y + small.b.h * small.k / 2 : y + b.h * k / 2) + pad;
                roundRect(c, W / 2 - bw / 2, y0 + top, bw, low - top, pad * 0.5); c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(); c.restore(); c.fillStyle = solid; c.fill();
            }
            c.fillStyle = PAINTS[s.ink]; drawBlock(c, b, W / 2, y0 + y, k, (t, x, y) => c.fillText(t, x, y));
            if (small) drawBlock(c, small.b, W / 2, y0 + small.y, small.k, (t, x, y) => c.fillText(t, x, y));
        } else if (s.altText.trim()) { const { small } = textPlace(s, b, W, h); c.fillStyle = PAINTS[s.ink]; drawBlock(c, small.b, W / 2, y0 + small.y, small.k, (t, x, y) => c.fillText(t, x, y)); }
        if (s.frame !== 'Yok') {
            const m = Math.min(W, h) * 0.055, t = Math.max(2, Math.min(W, h) * 0.008); c.strokeStyle = PAINTS[s.ink]; c.lineWidth = t * (s.frame === 'Çift' ? 1.5 : 1); c.strokeRect(m, y0 + m, W - m * 2, h - m * 2);
            if (s.frame === 'Çift') { c.lineWidth = t * 0.6; c.strokeRect(m + t * 3, y0 + m + t * 3, W - m * 2 - t * 6, h - m * 2 - t * 6); }
        }
        c.restore();
        c.save(); c.beginPath(); c.rect(0, y0, W, h); c.clip();
        const shade = (style, a) => { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = a; c.fillStyle = style; c.fillRect(0, y0, W, h); c.restore(); };
        const fade = a => { c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, W, H); c.restore(); };
        // Geniş camda folyo birkaç rulodan yapıştırılır, ek yeri belli olur
        if (!cut) for (let i = 1, n = Math.ceil(s.width / 137); i < n; i++) { const x = W * i / n; c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y0, 1.5, h); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 1.5, y0, 1.5, h); c.restore(); }
        if (s.film === 'Delikli Folyo') {
            if (inside) { shade('#0c0d10', 1); fade(0.45); }
            else fade(0.93);
            c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${inside ? 0.75 : 0.3})`;
            const gap = 6;
            c.beginPath();
            for (let y = y0, r = 0; y < y0 + h; y += gap * 0.87, r++) for (let x = r % 2 ? gap / 2 : 0; x < W; x += gap) { c.moveTo(x + 1.7, y); c.arc(x, y, 1.7, 0, 7); }
            c.fill();
        } else if (s.film === 'Şeffaf Baskı') fade(inside ? 0.5 : 0.62);
        else if (inside && !frosted) shade('#e4e6e8', cut ? 0.6 : 0.88);   // arkadan beyaz görünür
        c.restore();
        return cv;
    }
    // 4 noktaya perspektif yerleştirme (ters eşleme, çift doğrusal örnekleme)
    function kareye([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) { // dört köşeyi birim kareye çeviren dönüşüm
        const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
        const det = dx1 * dy2 - dx2 * dy1; if (Math.abs(det) < 1) return null;
        const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
        const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
        const A = e - f * h, B = c * h - b, C = b * f - c * e, D = f * g - d, E = a - c * g, F = c * d - a * f, G = d * h - e * g, I = b * g - a * h, J = a * e - b * d;
        return [A, B, C, D, E, F, G, I, J];
    }
    function warp(src, q, add) { // add: ışık olarak eklenir
        const donus = kareye(q); if (!donus) return; const [A, B, C, D, E, F, G, I, J] = donus;
        const W = canvas.width, H = canvas.height, xs = q.map(p => p[0]), ys = q.map(p => p[1]);
        const L = Math.max(0, Math.floor(Math.min(...xs))), R = Math.min(W, Math.ceil(Math.max(...xs)) + 1), T = Math.max(0, Math.floor(Math.min(...ys))), Bt = Math.min(H, Math.ceil(Math.max(...ys)) + 1);
        if (R <= L || Bt <= T) return;
        const sw = src.width, sh = src.height, S = src.getContext('2d').getImageData(0, 0, sw, sh).data, out = ctx.getImageData(L, T, R - L, Bt - T), O = out.data;
        for (let y = T, o = 0; y < Bt; y++) for (let x = L; x < R; x++, o += 4) {
            const w = G * (x + 0.5) + I * (y + 0.5) + J, u = (A * (x + 0.5) + B * (y + 0.5) + C) / w, v = (D * (x + 0.5) + E * (y + 0.5) + F) / w;
            if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) continue;
            const px = Math.max(0, u * sw - 0.5), py = Math.max(0, v * sh - 0.5), ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy;
            const i0 = (iy * sw + ix) * 4, i1 = ix + 1 < sw ? i0 + 4 : i0, down = iy + 1 < sh ? sw * 4 : 0;
            const w0 = (1 - fx) * (1 - fy) * S[i0 + 3], w1 = fx * (1 - fy) * S[i1 + 3], w2 = (1 - fx) * fy * S[i0 + down + 3], w3 = fx * fy * S[i1 + down + 3];
            const al = (w0 + w1 + w2 + w3) / 255; if (!al) continue;
            if (add) { for (let n = 0; n < 3; n++) O[o + n] += (w0 * S[i0 + n] + w1 * S[i1 + n] + w2 * S[i0 + down + n] + w3 * S[i1 + down + n]) / 255; continue; }
            const shade = 0.8 + 0.4 * (O[o] * 0.3 + O[o + 1] * 0.59 + O[o + 2] * 0.11) / 255; // fotoğrafın ışığı ve gölgesi folyoya da yansır
            for (let n = 0; n < 3; n++) O[o + n] = O[o + n] * (1 - al) + (w0 * S[i0 + n] + w1 * S[i1 + n] + w2 * S[i0 + down + n] + w3 * S[i1 + down + n]) / 255 * shade;
        }
        ctx.putImageData(out, L, T);
    }
    // Folyo her karede yeniden çizilmesin
    let film = { key: '' };
    // Yazının ışık haritası: kırmızı yazının kendisi, yeşil dibindeki dar hâle, mavi geniş hâle
    function textLight(target) {
        const s = state.folyo, W = Math.round(target), H = Math.max(20, Math.min(1600, Math.round(target * s.height / s.width))), [f0, f1] = COVERAGE[s.cover], h = H * f1, b = makeBlock(s.text, s.font, 'center', false);
        const make = (w, h) => { const cv = makeCanvas(w, h); return [cv, cv.getContext('2d')]; }, [yazi, c] = make(W, H); c.fillStyle = '#fff'; let size = 0;
        if (b.w || s.altText.trim()) {
            const { k, y, small } = textPlace(s, b, W, h), draw = (b, k, y) => { size = Math.max(size, b.cap * k); drawBlock(c, b, W / 2, H * f0 + y, k, (t, x, y) => c.fillText(t, x, y)); };
            c.save(); if (s.side === 'İçeriden') { c.translate(W, 0); c.scale(-1, 1); } if (b.w) draw(b, k, y); if (small) draw(small.b, small.k, small.y); c.restore();
        }
        const blur = r => { // küçültüp büyüterek yumuşatma: her tarayıcıda çalışır
            const n = Math.max(1, Math.round(Math.log2(Math.max(2, r)))); let cur = yazi; const sizes = [[W, H]]; for (let i = 0; i < n; i++) sizes.push(sizes[i].map(v => Math.max(2, Math.ceil(v / 2))));
            for (const [w, h] of [...sizes.slice(1), ...sizes.slice(0, -1).reverse()]) { const [cv, g] = make(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, w, h); cur = cv; } return cur;
        };
        const near = blur(size * 0.1), far = blur(size * 0.32), [out, o] = make(W, H); o.fillStyle = '#000'; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'lighter';
        for (const [im, tint] of [[yazi, '#f00'], [near, '#0f0'], [far, '#00f']]) { const [cv, g] = make(W, H); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, W, H); o.drawImage(cv, 0, 0); }
        return { harita: out, yazi, far };
    }
    let light = {};
    function cachedLight(size) {
        const s = state.folyo, key = JSON.stringify([size, s.text, s.font, s.textSize, s.cover, s.width, s.height, s.side, s.textPos, s.altText, document.fonts.check(`40px "${s.font}"`), document.fonts.check('40px "Poppins"')]);
        if (light.key !== key) light = { key, ...textLight(size) }; return light;
    }
    function cachedFilm(size) {
        const s = state.folyo, key = JSON.stringify([size, s.film, s.text, s.font, s.ink, s.base, s.textSize, s.cover, s.width, s.height, s.fit, s.side, s.pattern, s.textPos, s.altText, s.frame, document.fonts.check(`40px "${s.font}"`)]);
        if (film.key !== key || film.image !== images.design) film = { key, image: images.design, cv: filmLayer(size) }; return film.cv;
    }
    // Müşterinin kendi fotoğrafında camın kenarını dolanan LED
    function ledLayer(target) {
        const s = state.folyo, W = Math.round(target), H = Math.max(20, Math.min(1600, Math.round(target * s.height / s.width))), cv = makeCanvas(W, H), c = cv.getContext('2d', { willReadFrequently: true }), r = Math.min(W, H) * 0.3, open = 0.25 + 0.75 * LIGHT_PASS[s.film], hex = EDGE_LED[s.led];
        const tone = a => hex + Math.round(a * 255).toString(16).padStart(2, '0');
        for (const [x0, y0, x1, y1] of [[0, 0, 0, r], [0, H, 0, H - r], [0, 0, r, 0], [W, 0, W - r, 0]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, tone(0.75 * open)); g.addColorStop(0.25, tone(0.3 * open)); g.addColorStop(1, tone(0)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
        const t = Math.max(1.5, 1.6 / s.width * W); c.strokeStyle = hex; c.lineWidth = t; c.strokeRect(t, t, W - t * 2, H - t * 2);
        const { yazi, far } = cachedLight(1024), halo = makeCanvas(W, H), g = halo.getContext('2d'); // yazının arkasından taşan ışık
        g.drawImage(far, 0, 0, W, H); g.globalCompositeOperation = 'source-in'; g.fillStyle = hex; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; g.drawImage(yazi, 0, 0, W, H);
        c.globalAlpha = 0.6 * (0.35 + 0.65 * LIGHT_PASS[s.film]); c.drawImage(halo, 0, 0);
        g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(yazi, 0, 0, W, H); g.globalCompositeOperation = 'source-in'; g.fillStyle = PAINTS[s.ink]; g.fillRect(0, 0, W, H); c.globalAlpha *= 0.6; c.drawImage(halo, 0, 0); return cv;
    }
    function corners(quad) { // sürüklenen dört köşe
        ctx.save(); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.beginPath(); quad.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
        quad.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 22, 0, 7); ctx.fillStyle = 'rgba(245,158,11,.9)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke(); });
        ctx.restore();
    }
    function drawFolyo(clean) {
        const s = state.folyo, W = canvas.width, H = canvas.height, photo = usesPhoto(), inside = s.side === 'İçeriden';
        const w = s.width / 100, h = s.height / 100, label = `${s.width} × ${s.height} cm`;
        hit = null;
        if (!photo) {
            const view = Math.max(w / 0.72, h / 0.66 * W / H), fit = realWindow(s);
            ctx.drawImage(engine().render({ mode, shop: fit, ...(fit ? shopMoment(clean) : {}), led: EDGE_LED[s.led], yazi: s.led === 'Yok' ? null : cachedLight(1024).harita, murekkep: PAINTS[s.ink], gecir: LIGHT_PASS[s.film], acik: s.pattern !== 'Düz' && s.film !== 'Kesim Yazı' ? 0.6 : { 'Normal Folyo': 0.1, 'Delikli Folyo': 0.3, 'Aynalı Film': 0.1, 'Koyu Cam Filmi': 0.25 }[s.film] || 1, ayna: s.film === 'Aynalı Film', view, w, h, inside, ambient: s.ambient, angle: s.angle, film: cachedFilm(1400), matte: s.film === 'Buzlu (Kumlama)', clear: s.film === 'Şeffaf Baskı', backlight: s.film === 'Delikli Folyo' ? 0.05 : 0.45 }, W, H), 0, 0);
            const [cy, z] = engine().windowRect(), a = engine().project(-w / 2, cy - h / 2, z, W, H), b = engine().project(w / 2, cy - h / 2, z, W, H);
            dimension(a[0], b[0], Math.max(a[1], b[1]) + 44, label);
            return;
        }
        const quad = s.quad.map(([x, y]) => [x * W, y * H]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), dark = { 'Loş': 0.45, 'Karanlık': 0.75 }[s.ambient] || 0;
        ctx.drawImage(photo, 0, 0, W, H);
        warp(filmLayer(Math.max(60, Math.min(1200, Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2]))))), quad);
        if (dark) { ctx.fillStyle = `rgba(5,8,22,${dark})`; ctx.fillRect(0, 0, W, H); }
        if (s.led !== 'Yok') warp(ledLayer(Math.max(60, Math.min(800, dist(quad[3], quad[2])))), quad, true);
        dimension(quad[3][0], quad[2][0], Math.max(quad[2][1], quad[3][1]) + 34, label);
        hit = quad;
        if (!clean) {
            corners(quad);
        }
    }

    // ---------- Fiyat ----------
    function calculate() {
        const s = state[mode], rows = [], add = (label, qty, unit, key) => rows.push({ label, qty, unit, key, sum: qty * price(key) });
        let size = '', detail = '';
        if (mode === 'neon') {
            const { w, h, length } = neonGeometry();
            const meters = s.ledManual > 0 ? s.ledManual : Math.ceil(length / 10) / 10;
            add('Neon LED', meters, 'm', 'neon_led');
            if (s.plate !== 'Pleksisiz' && w) add('Pleksi', (w + 10) * (h + 10) / 10000, 'm²', 'neon_pleksi');
            add('Adaptör', Math.ceil(meters / 5), 'adet', 'neon_adaptor'); add('İşçilik', 1, '', 'neon_iscilik'); add('Yol & montaj', 1, '', 'neon_montaj');
            size = `${Math.round(w)}x${Math.round(h)} cm`; detail = `${s.light}, ${byLogo(s) ? 'logodan' : s.font}`;
        } else if (mode === 'kutu') {
            const { b, w, h, pad, cmPer } = kutuGeometry(), units = b.logo ? Math.round(b.tall * cmPer) : b.letters * s.height; // logoda her parçanın kendi boyu sayılır
            add(b.logo ? `Logo, ${b.letters} parça` : `${b.letters} harf × ${s.height} cm`, units, 'cm', s.material === 'Ahşap' ? 'kutu_ahsap' : isMetal(s) ? 'kutu_krom' : 'kutu_normal');
            if (s.lit === 'Ampullü (Retro)') add('Ampullü ışık', units, 'cm', 'kutu_ampul');
            else if (s.lit !== 'Işıksız') add('Işık farkı', units * (s.lit === 'Önden + Arkadan' ? 2 : 1), 'cm', 'kutu_isik');
            if (metalEdge(s)) add('Metal kenar', units, 'cm', 'kutu_kenar');
            const look = s.panelLook !== 'Düz Renk'; if (s.mount === 'Kompozit Panel Üstü') add(look ? `Panel, ${s.panelLook} görünümlü` : 'Kompozit panel', b.w ? (w + pad * 2) * (h + pad * 2) / 10000 : 0, 'm²', look ? 'kutu_desen' : 'kutu_panel');
            if (s.mount === 'Taşıyıcı Kasa') add('Taşıyıcı kasa', (s.layout === 'Dikey' ? h : w * b.lines.length) / 100, 'm', 'kutu_kasa');
            add('Yol & montaj', 1, '', 'kutu_montaj');
            size = `${Math.round(w)}x${Math.round(h)} cm`; detail = `${byLogo(s) ? 'logo' : 'harf'} ${s.height} cm, ${s.material}, ${s.lit}${s.edge !== 'Yüzle Aynı' && !isMetal(s) && s.lit !== 'Kenardan Işıklı' ? `, kenar ${s.edge}` : ''}${s.mount === 'Kompozit Panel Üstü' && look ? `, ${s.panelLook} görünümlü panel` : ''}`;
        } else if (mode === 'isikli') {
            const w = s.width / 100, h = s.height / 100, area = w * h, oyma = s.lit === 'Yalnız Yazı Işıklı';
            add(oyma ? 'Oyma kompozit yüz' : 'Baskılı yüz', area, 'm²', oyma ? 'isikli_oyma' : 'isikli_yuz'); add('Kasa profili', 2 * (w + h), 'm', 'isikli_kasa'); if (s.lit !== 'Işıksız') { add('İç aydınlatma', area, 'm²', 'isikli_led'); add('Adaptör', Math.ceil(area / 3), 'adet', 'neon_adaptor'); } add('Yol & montaj', 1, '', 'isikli_montaj');
            size = `${s.width}x${s.height} cm`; detail = `${s.lit}, ${s.shape.toLocaleLowerCase('tr')}, ${s.depth} cm kasa, zemin ${s.base}, yazı ${s.ink}`;
        } else if (mode === 'totem') {
            const direk = s.govde === 'Direkli', area = 2 * s.width / 100 * (direk ? Math.min(s.height - 40, s.kutuBoy) : s.height) / 100;
            add('Totem yüzü (iki yüz)', area, 'm²', 'totem_yuz'); add('Konstrüksiyon', s.height / 100, 'm', 'totem_govde'); if (s.lit !== 'Işıksız') { add('İç aydınlatma', area, 'm²', 'totem_led'); add('Adaptör', Math.ceil(area / 3), 'adet', 'neon_adaptor'); } add('Beton temel', 1, '', 'totem_temel'); add('Vinç & montaj', 1, '', 'totem_montaj');
            size = `${s.width}x${s.height} cm`; detail = `${s.govde}, iki yüzlü, ${s.lit}${direk ? `, tabela kısmı ${s.kutuBoy} cm` : ''}, zemin ${s.base}, yazı ${s.ink}`;
        } else if (mode === 'arac') {
            const A = ARAC[s.arac], own = s.bg === PHOTO, [x0, y0, x1, y1] = A.alan, one = own ? s.width * s.height / 10000 : (x1 - x0) * (y1 - y0), area = own ? one : s.cover === 'Tam Giydirme' ? A.tam : s.cover === 'Arka Kısım' ? 2 * (x1 - x0 + 0.2) * (y1 - y0 + 0.2) : one;
            add('Baskılı araç folyosu', area, 'm²', 'arac_folyo'); add('Uygulama', area, 'm²', 'arac_iscilik'); add('Tasarım ve hazırlık', 1, '', 'arac_hazirlik');
            size = own ? `${s.width}x${s.height} cm` : `${s.arac}, ${nf(Math.round(area * 10) / 10)} m²`; detail = `${s.cover}${own ? '' : ', iki yan'}, ${s.cover === 'Yalnız Yazı' ? '' : `zemin ${s.base}, `}yazı ${s.ink}`;
        } else {
            const area = s.width * s.height * COVERAGE[s.cover][1] / 10000;
            add(s.film, area, 'm²', FILM_PRICE[s.film]); add('Uygulama', area, 'm²', 'folyo_uygulama');
            const edge = 2 * (s.width + s.height) / 100; if (s.led !== 'Yok') { add('Kenar LED', edge, 'm', 'folyo_led'); add('Adaptör', Math.ceil(edge / 5), 'adet', 'neon_adaptor'); } add('Yol & montaj', 1, '', 'folyo_montaj');
            size = `${s.width}x${s.height} cm`; detail = `${s.film}, ${s.cover}${s.film !== 'Kesim Yazı' && s.pattern !== 'Düz' ? `, desen: ${s.pattern}` : ''}${s.frame !== 'Yok' ? `, ${s.frame.toLocaleLowerCase('tr')} çerçeve` : ''}${s.altText.trim() ? `, alt yazı: ${s.altText.replace(/[<>&"']/g, ' ').replace(/\s+/g, ' ').trim()}` : ''}${s.led !== 'Yok' ? `, kenar LED: ${s.led}` : ''}`;
        }
        const base = rows.reduce((t, r) => t + r.sum, 0), total = base * (1 + s.waste / 100), ex = total * (1 + s.margin / 100);
        return { rows, base, total, profit: ex - total, ex, final: Math.round(s.vat ? ex * 1.2 : ex), size, detail };
    }
    // Neon şerit planı: parça boyları, güç ve trafo. Trafo, ihtiyacın %25 üstünde seçilir.
    const TRAFO = [30, 60, 100, 150, 200, 250, 350, 400];
    const planSet = () => { const p = appData.neonPlan || {}, ok = (v, a, b, d) => (Number(v) >= a && Number(v) <= b ? Number(v) : d); return { watt: ok(p.watt, 1, 60, 10), kesim: ok(p.kesim, 0.5, 50, 2.5), volt: Number(p.volt) === 24 ? 24 : 12 }; };
    // Çizgiler harf birleşimlerinde bölünmüş gelir: kırıntılar atılır, düz devam eden iki uç tek şerit sayılır. Dönen: boylar (cm)
    function strips(n, step) {
        const NEAR = 5, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), all = n.paths.map(p => ({ p, cm: engine().pathLength(p) * n.cm }));
        const big = all.filter(x => x.cm >= step / 2), dots = all.filter(x => x.cm < step / 2 && !big.some(b => b.p.some(v => far(v, x.p[0]) < NEAR))); // ayrı duran kırıntı: harfin noktası
        const ends = [], root = big.map((_, i) => i), find = i => (root[i] === i ? i : (root[i] = find(root[i])));
        big.forEach(({ p }, i) => { if (far(p[0], p[p.length - 1]) < 1e-6) return; const k = Math.min(p.length - 1, 12); for (const [at, on] of [[p[0], p[k]], [p[p.length - 1], p[p.length - 1 - k]]]) { const d = far(at, on) || 1; ends.push({ i, at, dir: [(at[0] - on[0]) / d, (at[1] - on[1]) / d] }); } });
        const pairs = []; ends.forEach((a, x) => ends.slice(x + 1).forEach(b => { if (a.i === b.i || far(a.at, b.at) > NEAR) return; const turn = a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1]; if (turn < -0.77) pairs.push({ a, b, turn }); })); // 40 dereceden az dönüş
        for (const { a, b } of pairs.sort((x, y) => x.turn - y.turn)) if (!a.used && !b.used && find(a.i) !== find(b.i)) { a.used = b.used = true; root[find(a.i)] = find(b.i); }
        const sum = new Map(); big.forEach((x, i) => sum.set(find(i), (sum.get(find(i)) || 0) + x.cm));
        const seen = []; for (const d of dots) if (!seen.some(v => far(v, d.p[0]) < NEAR * 2)) seen.push(d.p[0]);
        return [...sum.values(), ...seen.map(() => step)];
    }
    function neonPlan() {
        const n = neonGeometry(), { watt, kesim, volt } = planSet(); if (!n.paths.length) return null;
        const steps = strips(n, kesim).map(v => Math.max(1, Math.round(v / kesim))).sort((a, b) => b - a);
        const metre = state.neon.ledManual > 0 ? state.neon.ledManual : steps.reduce((t, v) => t + v, 0) * kesim / 100, guc = metre * watt, need = guc * 1.25;
        const adet = Math.max(1, Math.ceil(need / 400)), trafo = TRAFO.find(w => w * adet >= need) || 400, groups = new Map(); steps.forEach(v => groups.set(v, (groups.get(v) || 0) + 1));
        return { watt, kesim, volt, metre, guc, adet, trafo, amper: guc / volt, parca: steps.length, uclar: Math.ceil(metre / (volt === 24 ? 10 : 5) - 1e-9), hat: volt === 24 ? 10 : 5, boylar: [...groups].map(([v, k]) => `${k} × ${nf(v * kesim)} cm`) };
    }
    const planRows = p => [['Şerit', `${nf(p.metre)} m`], ['Fireyle alınacak', `${nf(Math.ceil(p.metre * (1 + state.neon.waste / 100) * 10) / 10)} m`], ['Çekeceği güç', `${nf(Math.ceil(p.guc))} W, ${nf(Math.ceil(p.amper * 10) / 10)} A`], ['Trafo', `${p.adet} adet ${p.volt} V ${p.trafo} W`], ['Trafodan ayrı besleme', `en az ${p.uclar} hat`]];
    function planView() {
        const box = $('ds-plan'); if (!box) return; const p = mode === 'neon' ? neonPlan() : null; box.classList.toggle('hidden', !p); if (!p) return;
        for (const el of box.querySelectorAll('[data-plan]')) if (el !== document.activeElement) el.value = p[el.dataset.plan];
        $('ds-plan-rows').innerHTML = planRows(p).map(([a, b]) => `<div class="flex justify-between gap-3"><span class="text-slate-400">${a}</span><strong class="text-white shrink-0">${b}</strong></div>`).join('')
            + `<details><summary class="text-slate-300 font-semibold cursor-pointer">Kesim boyları (${p.parca} parça)</summary><p class="text-slate-400 mt-2 leading-relaxed">${p.boylar.join(' • ')}</p></details><p class="text-[11px] text-slate-500">Boylar yaklaşıktır, kesim noktasına yuvarlanır. Tek hatta ${p.hat} metreyi geçmeyin, ucu sönük yanar.</p>`;
    }
    const nf = v => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(v);

    // ---------- Arayüz ----------
    const CHIP = 'shrink-0 text-xs font-semibold px-3 py-2 rounded-xl border transition ';
    const CHIP_ON = 'bg-amber-500 text-[#0d0f14] border-amber-500', CHIP_OFF = 'bg-[#0d0f14] text-slate-300 border-[#262c3a]';
    const FIELD = 'w-full mt-1 bg-[#0d0f14] border border-[#262c3a] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500';
    const LABEL = 'text-[11px] font-semibold text-slate-400';

    const EL = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'farenizle' : 'parmağınızla';
    let drawnScene = '';
    function renderControls() {
        const s = state[mode]; drawnScene = realScene();
        $('ds-modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${k === mode}" class="text-xs font-bold py-2.5 rounded-xl transition ${k === mode ? 'bg-amber-500 text-[#0d0f14]' : 'text-slate-400'}">${m.label}</button>`).join('');
        $('ds-controls').innerHTML = MODES[mode].controls.filter(c => !c.when || c.when(s)).map(c => {
            let body = '';
            if (c.kind === 'text' && !c.one) body = `<textarea id="ds-${c.key}" data-text="${c.key}" rows="2" maxlength="${c.max}" class="${FIELD} resize-none">${esc(s[c.key])}</textarea>`;
            if (c.kind === 'range') body = `<div class="flex items-center gap-3 mt-1"><input type="range" aria-label="${c.label}" data-range="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}" value="${s[c.key]}" class="flex-1 min-w-0 accent-amber-500"><input id="ds-${c.key}" type="number" inputmode="decimal" data-number="${c.key}" min="${c.min}" max="${c.max}" value="${s[c.key]}" class="w-20 bg-[#0d0f14] border border-[#262c3a] rounded-lg px-2 py-1.5 text-sm text-white text-right outline-none focus:border-amber-500"><span class="text-[11px] text-slate-400 w-6">${c.unit}</span></div>`;
            if (c.kind === 'chips') body = `<div class="flex gap-2 overflow-x-auto no-scrollbar mt-1.5 pb-0.5">${c.options.filter(o => !(c.key === 'lit' && FRONT_LIT.includes(o) && isMetal(s))).map(o => `<button data-pick="${c.key}" data-value="${o}" aria-pressed="${s[c.key] === o}" class="${CHIP}${s[c.key] === o ? CHIP_ON : CHIP_OFF}">${o}</button>`).join('')}</div>`;
            if (c.kind === 'ready') { if (!window.HAZIR) return ''; body = `<div class="flex gap-2.5 overflow-x-auto no-scrollbar mt-1.5 pb-0.5">${HAZIR[mode].map(([ad, p], i) => { const on = readyIs(s, p); return `<button data-ready="${i}" aria-pressed="${on}" class="shrink-0 w-28 text-left rounded-xl border overflow-hidden bg-[#0d0f14] ${on ? 'border-amber-500' : 'border-[#262c3a]'}"><img src="./galeri/hazir/${mode}-${i + 1}.webp" alt="" width="240" height="160" loading="lazy" class="block w-full"><span class="block px-2 py-1.5 text-[11px] font-semibold ${on ? 'text-amber-400' : 'text-slate-300'}">${ad}</span></button>`; }).join('')}</div>`; }
            if (c.kind === 'text' && c.one) body = `<input id="ds-${c.key}" data-text="${c.key}" maxlength="${c.max}" value="${esc(s[c.key])}" class="${FIELD}">`;
            if (c.kind === 'font') body = `<div class="flex gap-2 overflow-x-auto no-scrollbar mt-1.5 pb-0.5">${c.options.map(o => `<button data-pick="font" data-value="${o}" aria-pressed="${s.font === o}" style="font-family:'${o}';font-weight:${FONTS[o]}" class="shrink-0 text-lg leading-7 px-3.5 py-1.5 rounded-xl border transition ${s.font === o ? CHIP_ON : CHIP_OFF}">${o}</button>`).join('')}</div>`;
            if (c.kind === 'color') body = `<div class="flex gap-2.5 overflow-x-auto no-scrollbar mt-1.5 p-1">${c.options.map(o => `<button data-pick="${c.key}" data-value="${o}" aria-pressed="${s[c.key] === o}" aria-label="${o}" style="background:${c.map[o]}" class="shrink-0 w-9 h-9 rounded-full border border-white/20 ${s[c.key] === o ? 'ring-2 ring-amber-500 ring-offset-2 ring-offset-[#161a23]' : ''}"></button>`).join('')}</div>`;
            if (c.kind === 'logo') body = `<button data-upload="logo" class="w-full mt-1.5 text-xs font-bold py-2.5 rounded-xl border border-cyan-500/40 text-cyan-400 bg-[#0d0f14]">${logos[mode] ? 'Logoyu Değiştir' : 'Logo Yükle'}</button><p class="text-[11px] text-slate-500 mt-1.5">En iyi sonuç: büyük, net, zemini düz logo.</p>`;
            if (c.kind === 'image') body = `<div class="flex gap-2 mt-1.5"><button data-upload="design" class="flex-1 text-xs font-bold py-2.5 rounded-xl border border-cyan-500/40 text-cyan-400 bg-[#0d0f14]">${gorseli(mode) ? 'Görseli Değiştir' : 'Logo / Görsel Yükle'}</button>${gorseli(mode) ? '<button data-remove-design class="text-xs font-semibold px-3 rounded-xl text-rose-400 bg-rose-500/10">Kaldır</button>' : ''}</div>`;
            if (c.key === 'bg' && s.bg === PHOTO) body += `<button data-upload="photo" class="w-full mt-2 text-xs font-bold py-2.5 rounded-xl border border-cyan-500/40 text-cyan-400 bg-[#0d0f14]">${photos[mode] ? 'Fotoğrafı Değiştir' : 'Fotoğraf Seç veya Çek'}</button>`;
            if (c.key === 'ambient' && realScene()) body += '<button data-play class="w-full mt-2 text-xs font-bold py-2.5 rounded-xl border border-amber-500/40 text-amber-400 bg-[#0d0f14]">▶ Gündüzden akşama izle</button>';
            const now = c.kind === 'color' ? `: <span class="text-slate-200">${s[c.key]}</span>` : '';
            return `<div><label class="${LABEL}" ${c.kind === 'text' || c.kind === 'range' ? `for="ds-${c.key}"` : ''}>${c.label}${now}</label>${body}</div>`;
        }).join('');
        $('ds-help').textContent = usesPhoto()
            ? (mode === 'folyo' ? 'Turuncu 4 noktayı camın köşelerine sürükleyin.' : mode === 'arac' ? 'Turuncu 4 noktayı aracın kaplanacak yerine sürükleyin.' : `Yazıyı ${EL} sürükleyin. Gerçek boyut için görünen genişliği fotoğrafa göre ayarlayın.`)
            : (mode === 'arac' ? 'Kendi aracınızda görmek için "Kendi fotoğrafım"ı seçin.' : mode === 'totem' ? 'Kendi yerinizde görmek için "Kendi fotoğrafım"ı seçin.' : mode === 'folyo' ? 'Kendi dükkanınızda görmek için "Kendi fotoğrafım"ı seçin.' : `Yazıyı ${EL} sürükleyerek taşıyabilirsiniz.`);
        renderPrices(); renderCutOptions();
    }
    function renderPrices() {
        if (PLAIN) return renderSums();
        const s = state[mode];
        cost = calculate();
        const led = mode === 'neon' ? `<div><label class="${LABEL}" for="ds-led">Neon metresi (boş = otomatik)</label><input id="ds-led" type="number" inputmode="decimal" min="0" step="0.1" data-led value="${s.ledManual || ''}" placeholder="Otomatik" class="${FIELD}"></div>` : '';
        $('ds-prices').innerHTML = led + cost.rows.map(r => `<div><label class="${LABEL}" for="ds-p-${r.key}">${PRICES[r.key][0]}</label><input id="ds-p-${r.key}" type="number" inputmode="decimal" min="0" data-price="${r.key}" value="${price(r.key)}" class="${FIELD}"></div>`).join('');
        $('ds-waste').value = s.waste; $('ds-margin').value = s.margin; $('ds-vat').checked = s.vat;
        renderSums();
    }
    function renderSums() {
        const s = state[mode];
        cost = calculate();
        if (PLAIN) { $('ds-size').textContent = cost.size; return; }
        $('ds-waste-val').textContent = s.waste; $('ds-margin-val').textContent = s.margin;
        const line = (a, b, cls = 'text-slate-200') => `<div class="flex justify-between gap-3"><span class="text-slate-400">${a}</span><span class="${cls} font-semibold shrink-0">${b}</span></div>`;
        $('ds-rows').innerHTML = cost.rows.map(r => line(r.label + (r.unit ? ` <span class="text-slate-500">(${nf(r.qty)} ${r.unit})</span>` : ''), formatTL(Math.round(r.sum)))).join('')
            + line('Fire dahil maliyet', formatTL(Math.round(cost.total)), 'text-rose-400') + line('Tahmini kâr', formatTL(Math.round(cost.profit)), 'text-emerald-400');
        $('ds-final-label').textContent = s.vat ? 'Satış (KDV %20 dahil)' : 'Satış (KDV hariç)';
        $('ds-final').textContent = $('ds-badge').textContent = formatTL(cost.final);
        $('ds-size').textContent = cost.size;
        planView(); cutSoon();
    }
    // ---------- Gündüzden akşama gösteri ----------
    // Dükkan ilk görününce ve Zaman değişince ışık yavaşça döner, tabelanın LED'i titreyip yanar. Vitrinde folyo cama çekilir, LED kenarı dolanır. Hareket kapalıysa doğrudan son hali çizilir.
    const HOURS = { 'Aydınlık': 0, 'Loş': 1, 'Karanlık': 2 }, still = matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new Set(); let show = null, hour = null, shown = '', edge = '';
    function play(from, ms, intro, ring) { show = still.matches ? null : { from, ms, intro, ring, ready: false, start: 0, last: 0, run: 0 }; }
    function shopMoment(clean) {
        const s = state[mode], target = HOURS[s.ambient], end = { level: target, on: 1, zoom: 1, wipe: 1, run: 1 }, scene = mode === 'folyo' ? 'Vitrin' : s.bg, ring = mode === 'folyo' ? s.led : '';
        if (forced) return { ...end, ...forced };
        if (clean) return end;
        if (shown !== scene) { shown = scene; show = null; hour = target; edge = ring; if (!seen.has(scene)) { seen.add(scene); play(0, 2600, true); } }
        else if (ring !== edge) { if (edge === 'Yok' && ring !== 'Yok') play(hour, 1500, false, true); edge = ring; }
        else if (!show && hour !== null && hour !== target) play(hour, 1100, false);
        if (!show) { hour = target; return end; }
        if (engine().busy() || !show.ready) { show.ready = !mesgul(); return { level: show.from, on: show.intro ? 0 : 1, zoom: show.intro ? 1.09 : 1, wipe: show.intro ? 0 : 1, run: show.intro || show.ring ? 0 : 1 }; } // saat, ilk kare çizildikten sonra işler
        const now = performance.now(); if (!show.start) show.start = show.last = now;
        show.run += Math.min(90, now - show.last); show.last = now; // yavaş telefonda kareler atlanmaz, en çok üç katı sürer
        const t = Math.max(show.run / show.ms, (now - show.start) / show.ms / 3); if (t >= 1) { show = null; hour = target; return end; }
        const ease = x => x * x * (3 - 2 * x), dusk = ease(Math.min(1, show.intro ? t / 0.7 : t)); hour = show.from + (target - show.from) * dusk;
        const part = (a, b) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
        if (mode === 'folyo') return { level: hour, on: 1, zoom: show.intro ? 1 + 0.09 * (1 - ease(t)) : 1, wipe: show.intro ? part(0.05, 0.6) : 1, run: show.intro ? part(0.5, 1) : show.ring ? ease(t) : 1 };
        const spark = [[0.5, 0], [0.54, 0.7], [0.59, 0.05], [0.66, 0.85], [0.7, 0.3], [0.76, 0.9]].reduce((v, [at, b]) => t >= at ? b : v, 0);
        return { level: hour, on: show.intro ? (t > 0.8 ? 1 : spark) : 1, zoom: show.intro ? 1 + 0.09 * (1 - ease(t)) : 1 };
    }
    function paint(clean) {
        const s = state[mode], photo = usesPhoto(), H = photo ? Math.round(CW * photo.height / photo.width) : gercekArac() ? Math.round(CW * gercekArac().oran) : realScene() ? CW / 1.5 : CW * 0.75;
        if (canvas.width !== CW || canvas.height !== H) { canvas.width = CW; canvas.height = H; }
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, CW, H);
        (mode === 'folyo' ? drawFolyo : fotoArac() ? drawVehiclePhoto : gercekArac() ? () => drawRealVehicle(gercekArac()) : mode === 'arac' || (mode === 'totem' && !photo) ? drawOpen : drawSign)(clean);
        if (!clean && s.bg === PHOTO && !photo) hintText('Aşağıdan fotoğraf seçin');
        else if (!clean && byLogo(s) && !(mode === 'neon' ? neonGeometry() : kutuGeometry()).w) hintText(logos[mode] ? 'Logoda şekil bulunamadı, "Tersi"ni deneyin' : 'Aşağıdan logonuzu yükleyin');
    }
    function redraw() {
        if (frame || !ready) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            try { paint(false); } catch (e) { console.error(e); showToast('Önizleme çizilemedi'); }
            $('ds-loading').classList.toggle('hidden', !mesgul());
            if (show && realScene() && !document.hidden) redraw(); // gösteri sürerken kare kare devam eder
        });
    }
    let later = 0; // yazarken ve kaydırırken harfler her tuşta yeniden kurulmasın
    function redrawSoon() { clearTimeout(later); later = setTimeout(redraw, 70); }
    function refresh() { renderSums(); redrawSoon(); }

    // Hazır tasarım: yazı, ölçü ve dükkan kalır, görünüşün tamamı değişir
    const KEEP = ['arac', 'boya', 'kutuBoy', 'kaynak', 'logoYon', 'logoEsik', 'text', 'altText', 'height', 'depth', 'width', 'view', 'angle', 'bg', 'side', 'fit', 'layout'];
    const readyLook = p => { const d = defaultsFor(mode), o = {}; MODES[mode].controls.forEach(c => { if (c.key in d && !KEEP.includes(c.key)) o[c.key] = d[c.key]; }); return { ...o, ...p }; };
    const readyIs = (s, p) => Object.entries(readyLook(p)).every(([k, v]) => k === 'ambient' || s[k] === v);
    function setReady(i) {
        const left = $('ds-controls').querySelector('[data-ready]').parentElement.scrollLeft;
        state[mode] = { ...state[mode], ...readyLook(HAZIR[mode][i][1]) }; renderControls(); redraw();
        const b = $('ds-controls').querySelector(`[data-ready="${i}"]`); b.parentElement.scrollLeft = left; b.focus({ preventScroll: true });
    }
    function setPick(key, value) {
        const s = state[mode];
        s[key] = value;
        if (key === 'material' && isMetal(s) && FRONT_LIT.includes(s.lit)) { s.lit = 'Arkadan Işıklı'; showToast('Bu yüzey ışık geçirmez: arkadan ışığa alındı'); }
        if ((mode === 'kutu' || mode === 'isikli') && (key === 'layout' || key === 'bg')) s.pos = [0.5, null];
        const scrolls = [...$('ds-controls').querySelectorAll('[data-pick]')].reduce((m, b) => m.set(b.dataset.pick, b.parentElement.scrollLeft), new Map());
        renderControls();
        $('ds-controls').querySelectorAll('[data-pick]').forEach(b => { if (scrolls.get(b.dataset.pick)) b.parentElement.scrollLeft = scrolls.get(b.dataset.pick); });
        const again = [...$('ds-controls').querySelectorAll(`[data-pick="${key}"]`)].find(b => b.dataset.value === value);
        if (again) again.focus({ preventScroll: true });
        redraw();
        if (key === 'bg' && value === PHOTO && !photos[mode]) $('ds-photo-file').click();
        if (key === 'kaynak' && value === 'Logom' && !logos[mode]) $('ds-design-file').click();
    }
    function setNumber(key, raw, commit) {
        const c = MODES[mode].controls.find(x => x.key === key), v = Number(raw);
        if (!Number.isFinite(v) || raw === '' || (!commit && (v < c.min || v > c.max))) { if (commit) $('ds-' + key).value = state[mode][key]; return; }
        state[mode][key] = Math.min(c.max, Math.max(c.min, v));
        const slider = $('ds-controls').querySelector(`[data-range="${key}"]`); slider.value = state[mode][key];
        if (commit) $('ds-' + key).value = state[mode][key];
        refresh();
    }
    async function readImage(file, max) {
        const url = URL.createObjectURL(file);
        try {
            const im = new Image(); im.src = url; await im.decode();
            const w = im.naturalWidth || 800, h = im.naturalHeight || 800, k = Math.min(1, max / Math.max(w, h)), cv = makeCanvas(w * k, h * k);
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            return cv;
        } finally { URL.revokeObjectURL(url); }
    }
    async function onFile(input, target) {
        const file = input.files[0], forMode = mode; if (!file) return;
        try {
            const im = await readImage(file, 1600);
            if (target === 'design' && forMode in prints) { im.id = Date.now(); prints[forMode] = im; }
            else if (target === 'design' && forMode !== 'folyo') { im.id = Date.now(); logos[forMode] = im; Object.assign(state[forMode], { kaynak: 'Logom', logoYon: 'Otomatik', logoEsik: 50 }); if (forMode === 'kutu' && state.kutu.height === 60) state.kutu.height = 100; /* amblem ve yazı birlikte: harf boyu kadar olursa küçük kalır */ }
            else if (target === 'design') images.design = im;
            else { im.id = Date.now(); photos[forMode] = im; state[forMode].bg = PHOTO; if (forMode === 'arac') { const s = state.arac, h = Math.min(0.3, 0.6 * im.width / im.height * s.height / s.width / 2); s.quad = [[0.2, 0.5 - h], [0.8, 0.5 - h], [0.8, 0.5 + h], [0.2, 0.5 + h]]; } /* kaplanan yer ölçüsündeki oranla başlar */ if (forMode === 'kutu' || forMode === 'isikli') state[forMode].pos = [0.5, null]; }
            renderControls(); redraw();
        } catch (e) { showToast('Bu görsel açılamadı, JPG veya PNG deneyin'); }
        input.value = '';
    }

    // Sürükleme
    function pointer(e) { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * canvas.width, (e.clientY - r.top) / r.height * canvas.height]; }
    const inPoly = (p, q) => q.reduce((c, a, i) => { const b = q[(i + 3) % 4]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
    let drag = null;
    function startDrag(e) {
        if (!hit || (YENI.includes(mode) && mode !== 'isikli' && !usesPhoto())) return;
        const p = pointer(e), s = state[mode], W = canvas.width, H = canvas.height;
        if (mode === 'folyo' || mode === 'arac') {
            let best = -1, bd = 70; hit.forEach((c, i) => { const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = i; } });
            if (best < 0 && !inPoly(p, hit)) return;
            drag = { p, corner: best, quad: s.quad.map(c => [...c]) };
        } else {
            const [x, y, w, h] = hit; if (p[0] < x || p[0] > x + w || p[1] < y || p[1] > y + h) return;
            drag = { from: engine().unproject(...p, W, H), at: engine().signCenter() };
        }
        canvas.setPointerCapture(e.pointerId);
    }
    function moveDrag(e) {
        if (!drag) return;
        const p = pointer(e), s = state[mode], lim = v => Math.min(1, Math.max(0, v)), W = canvas.width, H = canvas.height;
        if (!drag.quad) {
            const q = engine().unproject(...p, W, H), v = viewOf(currentSign());
            s.pos = [lim((drag.at[0] + q[0] - drag.from[0]) / v + 0.5), lim(0.5 - (drag.at[1] + q[1] - drag.from[1] - engine().level()) / (v * H / W))];
            redraw(); return;
        }
        const dx = (p[0] - drag.p[0]) / W, dy = (p[1] - drag.p[1]) / H;
        if (drag.quad) s.quad = drag.quad.map((c, i) => drag.corner < 0 || drag.corner === i ? [lim(c[0] + dx), lim(c[1] + dy)] : c);
        redraw();
    }

    // ---------- Lazer kesim çizimi (kesim/kesim.js) ----------
    const CUT_WHAT = ['Yazı + Kontur', 'Yalnız Kontur', 'Yalnız Yazı'], CUT_SIDE = ['İç + Dış', 'Yalnız Dış'], CUT_PLATE = { 'Yazıyı Saran': 'wrap', 'Dikdörtgen': 'rect', 'Yuvarlak Köşe': 'round', 'Yok': '' };
    const HOLES = { cutScrew: [1, 40], cutCable: [2, 80], cutInset: [4, 200], cutLed: [1, 20], cutLedEdge: [0.5, 50] }, HOLE_ID = { 'ds-cut-screw': 'cutScrew', 'ds-cut-cable': 'cutCable', 'ds-cut-inset': 'cutInset', 'ds-cut-led': 'cutLed', 'ds-cut-led-edge': 'cutLedEdge' }, HOLE_MIN = { cutInset: 12, cutLedEdge: 2 };
    // Seçilmediyse dış kesim tasarımdaki zemine uyar.
    function plateShape() {
        const s = state[mode]; if (s.cutPlate) return s.cutPlate;
        if (mode === 'neon') return { 'Şeffaf Kontur': 'Yazıyı Saran', 'Pleksisiz': 'Yok' }[s.plate] || 'Dikdörtgen';
        return mode === 'kutu' ? (s.mount === 'Kompozit Panel Üstü' ? 'Dikdörtgen' : 'Yok') : 'Yok';
    }
    function plateMargin() {
        const s = state[mode]; if (s.cutMargin) return s.cutMargin;
        const room = s.cutScrew || s.cutCable ? Math.ceil(s.cutInset + Math.max(s.cutScrew, s.cutCable) / 2 + 3) : 0; // delikler harfe değmeden sığsın
        return Math.max(room, mode === 'kutu' ? Math.round((s.cutCap || s.height * 10) * 0.3) : mode === 'neon' && plateShape() !== 'Yazıyı Saran' ? 50 : 40);
    }
    let cutter = null, cutDrawing = null, cutRun = 0, cutLater = 0, cutSeen = false;
    const loadCutter = () => cutter || (cutter = import('./kesim/kesim.js?v=38').catch(e => { cutter = null; throw e; }));
    function autoCap() { // tasarımdaki ölçünün mm karşılığı
        const s = state[mode];
        if (mode === 'neon') return { width: s.width * 10 };
        if (mode === 'kutu') return { cap: s.height * 10 };
        if (YENI.includes(mode)) { const [w, h] = mode === 'arac' && s.bg !== PHOTO ? (([a, c, d, e]) => [d - a, e - c])(GERCEK[s.arac].alan || ARAC[s.arac].alan) : [s.width / 100, mode === 'totem' ? (s.govde === 'Direkli' ? Math.min(s.height - 40, s.kutuBoy) : Math.max(s.height * 0.8, s.height - 30)) / 100 : s.height / 100], k = 400 / Math.max(w, h); return { cap: Math.max(3, yuzey(makeCanvas(8, 8).getContext('2d'), s, [0, 0, w * k, h * k], { zemin: mode !== 'arac' || s.bg === PHOTO, oval: s.shape === 'Oval' }) / k * 1000) }; }
        const b = makeBlock(s.text, s.font, 'center', false);
        return { cap: b.w ? b.cap * Math.min(s.width * 9.2 / b.w, s.height * COVERAGE[s.cover][1] * 10 * textFit(s) / b.h) * s.textSize / 100 : 100 };
    }
    const cutField = (id, label, value, hint) => `<div><label class="${LABEL}" for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" min="0" step="1" value="${value || ''}" placeholder="${hint}" class="${FIELD}"></div>`;
    // Logodan kesim: resim yalnız bellekte tutulur
    let cutSource = 'Yazı', logo = null, logoWidth = 500, logoDark = true, logoLevel = 128;
    // Gri değerler ve kendiliğinden bulunan koyu/açık sınırı (Otsu). renk: parlaklık yerine zemin renginden uzaklık, renkli logolar için
    function inkOf(cv, renk) {
        const w = cv.width, h = cv.height, px = cv.getContext('2d').getImageData(0, 0, w, h).data, data = new Uint8Array(w * h), hist = new Array(256).fill(0); let clear = 0, lit = 0, solid = 0;
        for (let i = 0; i < data.length; i++) { const a = px[i * 4 + 3]; if (a < 128) clear++; else { solid++; lit += px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114; } }
        // Zemini saydam logoda şeklin kendisi alınır; rengi önemli değildir.
        const byAlpha = clear > data.length * 0.05; let logoLevel, far = null;
        if (renk && !byAlpha) { // zemin rengi: kenar pikselleri
            const rim = [[], [], []]; for (let x = 0; x < w; x++) for (const y of [0, h - 1]) for (const n of [0, 1, 2]) rim[n].push(px[(y * w + x) * 4 + n]); for (let y = 0; y < h; y++) for (const x of [0, w - 1]) for (const n of [0, 1, 2]) rim[n].push(px[(y * w + x) * 4 + n]);
            const bg = rim.map(a => a.sort((x, y) => x - y)[a.length >> 1]); far = i => 255 - Math.min(255, Math.hypot(px[i * 4] - bg[0], px[i * 4 + 1] - bg[1], px[i * 4 + 2] - bg[2]) * 0.9);
        }
        for (let i = 0; i < data.length; i++) { data[i] = byAlpha ? 255 - px[i * 4 + 3] : far ? Math.round(far(i)) : Math.round(px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114); hist[data[i]]++; }
        let best = -1, sum = hist.reduce((t, n, i) => t + n * i, 0), n0 = 0, s0 = 0; logoLevel = 128;
        for (let t = 0; t < 255; t++) { n0 += hist[t]; s0 += t * hist[t]; const n1 = data.length - n0; if (!n0 || !n1) continue; const v = n0 * n1 * (s0 / n0 - (sum - s0) / n1) ** 2; if (v > best * 1.0001) { best = v; logoLevel = t + 1; } }
        const m0 = hist.slice(0, logoLevel), m1 = hist.slice(logoLevel), mean = (a, o) => a.reduce((t, n, i) => t + n * (i + o), 0) / (a.reduce((t, n) => t + n, 0) || 1); logoLevel = Math.round((mean(m0, 0) + mean(m1, logoLevel)) / 2);
        let edge = 0, count = 0; for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { edge += data[y * w + x]; count++; }
        return { data, w, h, level: logoLevel, dark: byAlpha || Boolean(far) || edge / count >= logoLevel };
    }
    function readLogo(cv) { const r = inkOf(cv); logoLevel = r.level; logoDark = r.dark; logo = { data: r.data, w: r.w, h: r.h }; }
    async function onLogo(input) {
        const file = input.files[0]; input.value = ''; if (!file) return;
        try { readLogo(await readImage(file, 1600)); renderCutOptions(); cutSoon(); } catch (e) { showToast('Bu resim açılamadı'); }
    }
    // Lazer makineleri: her birinin tabla ölçüsü adıyla kaydedilir, dosyayı hazırlarken biri seçilir.
    let bedForm = false;
    const saveBeds = () => saveData(), bedIs = b => Boolean(appData.cutBed) && appData.cutBed[0] === b.w && appData.cutBed[1] === b.h;
    function bedOptions() {
        const beds = appData.cutBeds || [], now = beds.find(bedIs), chip = (key, label, on) => `<button data-bed="${key}" aria-pressed="${on}" class="${CHIP}${on ? CHIP_ON : CHIP_OFF}">${label}</button>`;
        return `<div><p class="${LABEL}">Hangi lazerde kesilecek</p><div class="flex flex-wrap gap-2 mt-1.5">${chip('', 'Bölme', !now)}${beds.map((b, i) => chip(i, `${esc(b.name)} (${b.w}×${b.h})`, b === now)).join('')}<button data-bed-add class="${CHIP}${CHIP_OFF}">+ Makine Ekle</button></div>
            <p class="text-[11px] text-slate-500 mt-1.5">Zemin seçtiğiniz makinenin tablasına sığmazsa parçalara bölünür.${now ? ' <button data-bed-del class="text-rose-400 font-semibold">Bu makineyi sil</button>' : ''}</p></div>`
            + (bedForm ? `<div class="space-y-3 border border-[#262c3a] rounded-xl p-3"><div><label class="${LABEL}" for="ds-bed-name">Makine adı</label><input id="ds-bed-name" maxlength="30" placeholder="Örn: Büyük lazer" class="${FIELD}"></div><div class="grid grid-cols-2 gap-3 items-end">${cutField('ds-bed-w', 'Tabla eni (mm)', '', '1300')}${cutField('ds-bed-h', 'Tabla boyu (mm)', '', '900')}</div><button data-bed-save class="w-full text-xs font-bold py-2.5 rounded-xl bg-amber-500 text-[#0d0f14]">Makineyi Kaydet</button></div>` : '');
    }
    function bedClick(x) {
        const beds = appData.cutBeds || (appData.cutBeds = []);
        if ('bedAdd' in x.dataset) { bedForm = !bedForm; renderCutOptions(); if (bedForm) $('ds-bed-name').focus(); return true; }
        if ('bedSave' in x.dataset) {
            const name = $('ds-bed-name').value.trim(), w = Number($('ds-bed-w').value), h = Number($('ds-bed-h').value);
            if (!name) showToast('Makineye bir ad yazın');
            else if (!(w >= 100 && w <= 10000 && h >= 100 && h <= 10000)) showToast('Ölçüler 100 ile 10.000 mm arasında olmalı');
            else if (beds.some(b => b.w === w && b.h === h)) showToast('Bu ölçüde bir makine zaten var');
            else if (beds.length >= 20) showToast('En çok 20 makine kaydedilir');
            else { beds.push({ name, w, h }); appData.cutBed = [w, h]; bedForm = false; saveBeds(); renderCutOptions(); cutSoon(); showToast('Makine kaydedildi'); }
            return true;
        }
        if ('bedDel' in x.dataset) {
            const b = beds.find(bedIs);
            if (b) askConfirm('Makineyi sil', `${b.name} (${b.w}×${b.h} mm) listeden silinsin mi?`, 'Sil', () => { appData.cutBeds = beds.filter(o => o !== b); appData.cutBed = [0, 0]; saveBeds(); renderCutOptions(); cutSoon(); });
            return true;
        }
        if ('bed' in x.dataset) { const b = x.dataset.bed === '' ? null : beds[x.dataset.bed]; appData.cutBed = b ? [b.w, b.h] : [0, 0]; saveBeds(); renderCutOptions(); cutSoon(); return true; }
    }
    function renderCutOptions() {
        if (CUSTOMER) return;
        const s = state[mode], shape = plateShape(), pick = (key, label, options, on = s[key]) => `<div><p class="${LABEL}">${label}</p><div class="flex gap-2 overflow-x-auto no-scrollbar mt-1.5 pb-0.5">${options.map(o => `<button data-cut="${key}" data-value="${o}" aria-pressed="${on === o}" class="${CHIP}${on === o ? CHIP_ON : CHIP_OFF}">${o}</button>`).join('')}</div></div>`;
        const isLogo = cutSource === 'Logo';
        const source = `<div><p class="${LABEL}">Neyi çizelim</p><div class="flex gap-2 mt-1.5">${['Yazı', 'Logo'].map(o => `<button data-source="${o}" aria-pressed="${cutSource === o}" class="${CHIP}${cutSource === o ? CHIP_ON : CHIP_OFF}">${o}</button>`).join('')}</div></div>`
            + (isLogo ? `<button data-logo class="w-full text-xs font-bold py-2.5 rounded-xl border border-cyan-500/40 text-cyan-400 bg-[#0d0f14]">${logo ? 'Logoyu Değiştir' : 'Logo Resmi Yükle'}</button><p class="text-[11px] text-slate-500">En iyi sonuç: büyük, net, tek renk, düz zeminli logo.</p>`
            + (logo ? `<div class="flex gap-2">${[['1', 'Koyu yerleri kes'], ['', 'Açık yerleri kes']].map(([v, l]) => `<button data-dark="${v}" aria-pressed="${logoDark === Boolean(v)}" class="${CHIP}${logoDark === Boolean(v) ? CHIP_ON : CHIP_OFF}">${l}</button>`).join('')}</div><div><label class="${LABEL}" for="ds-logo-level">Ayar: çizgiler ince veya eksikse kaydırın</label><input id="ds-logo-level" type="range" min="5" max="250" value="${logoLevel}" class="w-full accent-amber-500"></div>` : '') : '');
        $('ds-cut-opts').innerHTML = source + pick('cutPlate', 'Tabelanın dış kesimi (zemin)', Object.keys(CUT_PLATE), shape)
            + (shape === 'Yok' ? '' : `<div><label class="${LABEL}" for="ds-cut-margin">Dış kesim payı: harften kaç mm uzakta</label><input id="ds-cut-margin" type="number" inputmode="decimal" min="1" max="1000" step="1" value="${s.cutMargin || ''}" placeholder="Otomatik: ${plateMargin()}" class="${FIELD}"></div>`)
            + `<div class="grid grid-cols-2 gap-3 items-end">
            <div><label class="${LABEL}" for="ds-cut-gap">Kontur boşluğu (mm)</label><input id="ds-cut-gap" type="number" inputmode="decimal" min="0.05" max="50" step="0.05" value="${s.cutGap}" class="${FIELD}"></div>
            ${isLogo ? cutField('ds-logo-width', 'Logo eni (mm)', logoWidth, '') + '</div>' : `<div><label class="${LABEL}" for="ds-cut-cap">Harf yüksekliği (mm)</label><input id="ds-cut-cap" type="number" inputmode="decimal" min="3" max="3000" step="1" value="${s.cutCap || ''}" placeholder="Tasarımdaki" class="${FIELD}"></div></div>`}`
            + pick('cutWhat', 'Dosyada ne olsun', CUT_WHAT) + (s.cutWhat === 'Yalnız Yazı' ? '' : pick('cutSide', 'Kontur nereye', CUT_SIDE))
            + `<div class="grid grid-cols-2 gap-3 items-end">${cutField('ds-cut-led', 'Harf içi kablo deliği (mm)', s.cutLed, 'Yok')}${cutField('ds-cut-led-edge', 'Harf kenarından (mm)', s.cutLedEdge, '2')}</div>`
            + (shape === 'Yok' ? '' : `<div class="grid grid-cols-3 gap-3 items-end">${cutField('ds-cut-screw', 'Vida deliği (mm)', s.cutScrew, 'Yok')}${cutField('ds-cut-cable', 'Ana kablo (mm)', s.cutCable, 'Yok')}${cutField('ds-cut-inset', 'Kenardan (mm)', s.cutInset, '12')}</div>`) + (shape === 'Yok' ? '' : bedOptions());
    }
    const ringPath = list => list.map(r => 'M' + r.pts.map(p => `${p[0].toFixed(3)} ${(-p[1]).toFixed(3)}`).join('L') + 'Z').join('');
    function showCut(d, gap) {
        const box = $('ds-cut-view'), pad = Math.max(d.w, d.h) * 0.03 + 1, both = d.letters.length && d.contour.length;
        const svg = (view, wide, cls) => `<svg viewBox="${view}" class="${cls}" fill="none" stroke-width="${wide}" stroke-linejoin="round"><path vector-effect="non-scaling-stroke" stroke="#16a34a" d="${ringPath(d.plate)}"/><path vector-effect="non-scaling-stroke" stroke="#2563eb" d="${ringPath(d.contour)}"/><path vector-effect="non-scaling-stroke" stroke="#e11d48" d="${ringPath(d.letters)}"/>${d.holes.map(o => `<circle vector-effect="non-scaling-stroke" stroke="#c026d3" cx="${o.x}" cy="${-o.y}" r="${o.d / 2}"/>`).join('')}<path vector-effect="non-scaling-stroke" stroke="#ea580c" stroke-width="2.5" d="${d.routes.map(r => 'M' + r.map(p => `${p[0].toFixed(2)} ${(-p[1]).toFixed(2)}`).join('L')).join('')}"/>${d.leds.map(o => `<circle fill="#ea580c" cx="${o.x}" cy="${-o.y}" r="${Math.max(o.d / 2, d.w / 170)}"/>`).join('')}</svg>`;
        let zoom = '';
        if (both) { // boşluk gözle seçilsin diye ilk harfin üst köşesine yakından bakış
            const outer = d.contour.find(r => !r.hole), top = outer.pts.reduce((m, p) => (p[1] > m[1] ? p : m)), z = gap * 9;
            zoom = svg(`${top[0] - z / 2} ${-top[1] - z * 0.25} ${z} ${z}`, 1.5, 'absolute right-1.5 bottom-1.5 w-12 h-12 bg-white border-2 border-slate-300 rounded-lg');
        }
        box.innerHTML = svg(`${-pad} ${-d.h - pad} ${d.w + pad * 2} ${d.h + pad * 2}`, 1, 'flex-1 min-w-0 h-full') + zoom;
        $('ds-cut-zoom').textContent = both ? `Köşede yakından: ${nf(gap)} mm` : '';
    }
    function cutProblem(msg) { cutDrawing = null; $('ds-cut-view').textContent = msg; $('ds-cut-info').innerHTML = $('ds-cut-zoom').textContent = ''; $('ds-cut-save').disabled = true; $('ds-cut-save').classList.add('opacity-40'); }
    async function prepareCut() {
        if ($('ds-cut-margin')) $('ds-cut-margin').placeholder = `Otomatik: ${plateMargin()}`;
        const s = state[mode], run = ++cutRun, align = s.layout === 'Sola Yaslı' ? 'left' : s.layout === 'Sağa Yaslı' ? 'right' : 'center';
        const spec = { text: s.text, font: s.font, align, vertical: s.layout === 'Dikey', gap: s.cutGap, letters: s.cutWhat !== 'Yalnız Kontur', outline: s.cutWhat !== 'Yalnız Yazı', outerOnly: s.cutSide === 'Yalnız Dış', plate: CUT_PLATE[plateShape()], margin: plateMargin(), screw: s.cutScrew, cable: s.cutCable, led: s.cutLed, ledEdge: s.cutLedEdge, inset: Math.max(s.cutInset, s.cutScrew / 2 + 3), bed: appData.cutBed && appData.cutBed[0] >= 100 && appData.cutBed[1] >= 100 ? appData.cutBed : null, ...(s.cutCap ? { cap: s.cutCap } : autoCap()) };
        if (spec.plate && spec.outline && spec.margin <= spec.gap) return cutProblem('Dış kesim payı, kontur boşluğundan büyük olmalı.');
        try {
            const engineCut = await loadCutter();
            const own = cutSource !== 'Logo' && mode in logos && byLogo(s) ? logoBlock(mode) : null;
            if (own) { // tasarımdaki logo
                if (!own.w) return cutProblem('Önce yukarıdan logoyu yükleyin.');
                const p = makeCanvas(own.w + 4, own.h + 4), g = p.getContext('2d', { willReadFrequently: true }); g.drawImage(own.logo, 2, 2); const a = g.getImageData(0, 0, p.width, p.height).data, data = new Uint8Array(p.width * p.height); for (let i = 0; i < data.length; i++) data[i] = 255 - a[i * 4 + 3];
                spec.logo = { rings: engineCut.trace({ data, w: p.width, h: p.height }, 128, true), width: s.cutCap ? s.cutCap * own.w / own.h : mode === 'neon' ? s.width * 10 : s.height * 10 * own.w / own.h };
            } else if (cutSource === 'Logo') { if (!logo) return cutProblem('Aşağıdan logo resmini yükleyin.'); spec.logo = { rings: engineCut.trace(logo, logoLevel, logoDark), width: logoWidth }; }
            const d = await engineCut.draw(spec);
            if (run !== cutRun) return;
            if (d.error) return cutProblem(d.error);
            cutDrawing = d; d.name = spec.logo ? 'logo' : s.text; showCut(d, s.cutGap);
            const line = (a, b) => `<div class="flex justify-between gap-3"><span class="text-slate-400">${a}</span><span class="text-slate-200 font-semibold shrink-0">${b}</span></div>`, mm = v => nf(Math.round(v * 10) / 10);
            $('ds-cut-info').innerHTML = line(d.plate.length ? 'Dış kesim ölçüsü' : 'Toplam ölçü', `${mm(d.size.w)} × ${mm(d.size.h)} mm`) + (d.pieces > 1 ? line('Zemin parçası', `${d.pieces} adet, en büyük ${mm(d.sheet.w)} × ${mm(d.sheet.h)} mm`) : '') + (d.cap ? line('Harf yüksekliği', `${mm(d.cap)} mm`) : '') + (d.holes.length ? line('Delik', `${d.holes.length} adet`) : '') + (d.leds.length ? line('Harf içi kablo deliği', `${d.leds.length} adet`) + (d.seen.total ? line('Harf arası görünen kablo', `${mm(d.seen.total / 10)} cm, en uzunu ${mm(d.seen.longest)} mm`) : '') : '') + line('En büyük harf parçası', `${mm(d.big.w)} × ${mm(d.big.h)} mm`) + line('Kesim boyu', `${nf(d.length / 1000)} m`)
                + ((mode === 'folyo' || YENI.includes(mode)) && cutSource !== 'Logo' && s.altText.trim() ? '<p class="text-amber-400">Küçük alt yazı bu dosyada yok, yalnız büyük yazı çizilir.</p>' : '')
                + (d.thin ? `<p class="text-amber-400">Dikkat: ${d.thin} parça ${nf(s.cutLed)} mm delik için ince kaldı, oraya delik konmadı.</p>` : '')
                + (d.crossed ? '<p class="text-amber-400">Dikkat: ek yeri bazı harflerin içinden geçiyor, o harfler bölünür.</p>' : '')
                + (spec.logo && spec.logo.width / (own ? own.w : logo.w) > (own ? 4 : 0.6) ? '<p class="text-amber-400">Logo resmi bu ölçü için küçük, kenarlar dalgalı çıkabilir. Daha büyük resim yükleyin.</p>' : '');
            $('ds-cut-save').disabled = false; $('ds-cut-save').classList.remove('opacity-40');
        } catch (e) { console.error(e); if (run === cutRun) cutProblem('Çizim hazırlanamadı. İnternetinizi kontrol edip tekrar deneyin.'); }
    }
    function cutSoon() { if (!cutSeen) return; cutRun++; cutDrawing = null; $('ds-cut-save').disabled = true; clearTimeout(cutLater); cutLater = setTimeout(prepareCut, 180); }
    async function saveCut() {
        const d = cutDrawing; if (!d) return;
        const tr = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }, slug = d.name.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => tr[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'yazi';
        const blob = new Blob([(await loadCutter()).dxf(d)], { type: 'application/dxf' }), a = document.createElement('a'), url = URL.createObjectURL(blob);
        a.href = url; a.download = `${slug}-${Math.round(d.w)}x${Math.round(d.h)}mm.dxf`; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 20000); showToast('DXF indirildi');
    }
    function bindCut() {
        const box = $('ds-cut-opts');
        $('ds-logo-file').onchange = e => onLogo(e.target);
        box.onclick = e => {
            const x = e.target.closest('button'); if (!x) return;
            if (bedClick(x)) return;
            if (x.dataset.source) { cutSource = x.dataset.source; renderCutOptions(); return cutSoon(); }
            if ('logo' in x.dataset) return $('ds-logo-file').click();
            if ('dark' in x.dataset) { logoDark = Boolean(x.dataset.dark); renderCutOptions(); return cutSoon(); }
            const b = e.target.closest('[data-cut]'); if (!b) return; state[mode][b.dataset.cut] = b.dataset.value; renderCutOptions(); cutSoon(); };
        box.oninput = e => {
            const v = Number(e.target.value), s = state[mode];
            if (e.target.id === 'ds-cut-gap' && v >= 0.05 && v <= 50) s.cutGap = v;
            if (e.target.id === 'ds-cut-cap' && (!e.target.value || (v >= 3 && v <= 3000))) s.cutCap = v || 0;
            if (e.target.id === 'ds-cut-margin' && (!e.target.value || (v >= 1 && v <= 1000))) s.cutMargin = v || 0;
            const hole = HOLE_ID[e.target.id];
            if (hole && (!e.target.value || (v >= HOLES[hole][0] && v <= HOLES[hole][1]))) s[hole] = v || HOLE_MIN[hole] || 0;
            if (e.target.id === 'ds-logo-width' && v >= 5 && v <= 10000) logoWidth = v;
            if (e.target.id === 'ds-logo-level') logoLevel = v;
            cutSoon();
        };
        box.onchange = e => { const s = state[mode], own = { 'ds-cut-gap': s.cutGap, 'ds-cut-cap': s.cutCap || '', 'ds-cut-margin': s.cutMargin || '', 'ds-cut-screw': s.cutScrew || '', 'ds-cut-cable': s.cutCable || '', 'ds-cut-inset': s.cutInset, 'ds-cut-led': s.cutLed || '', 'ds-cut-led-edge': s.cutLedEdge, 'ds-logo-width': logoWidth }; if (e.target.id in own) e.target.value = own[e.target.id]; }; // geçersiz sayı son doğru değere döner
        $('ds-cut-save').onclick = saveCut;
        const start = () => { cutSeen = true; cutSoon(); };
        if (!window.IntersectionObserver) return start();
        const eye = new IntersectionObserver(x => { if (x.some(i => i.isIntersecting)) { eye.disconnect(); start(); } }, { rootMargin: '400px' });
        eye.observe($('ds-cut'));
    }

    // ---------- Kaydet / aktar / paylaş ----------
    const title = () => projectName.trim() || `${MODES[mode].label}: ${byLogo(state[mode]) ? 'Logo' : state[mode].text.replace(/\n/g, ' ').trim() || 'Tasarım'}`;
    function cleanParams(m, raw) {
        const s = defaultsFor(m); if (!raw || typeof raw !== 'object') return s;
        MODES[m].controls.forEach(c => {
            const v = raw[c.key];
            if (c.options && (c.options.includes(v) || (c.old && c.old.includes(v)))) s[c.key] = v;
            if (c.kind === 'range' && Number.isFinite(v)) s[c.key] = Math.min(c.max, Math.max(c.min, v));
            if (c.kind === 'text' && typeof v === 'string') s[c.key] = v.slice(0, c.max);
        });
        const unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
        for (const [k, max] of [['waste', 40], ['margin', 150], ['ledManual', 10000]]) if (Number.isFinite(raw[k])) s[k] = Math.min(max, Math.max(0, raw[k]));
        s.vat = raw.vat === true;
        if (raw.cutGap >= 0.05 && raw.cutGap <= 50) s.cutGap = Number(raw.cutGap);
        if (raw.cutCap >= 3 && raw.cutCap <= 3000) s.cutCap = Number(raw.cutCap);
        if (CUT_WHAT.includes(raw.cutWhat)) s.cutWhat = raw.cutWhat;
        if (CUT_SIDE.includes(raw.cutSide)) s.cutSide = raw.cutSide;
        if (Object.keys(CUT_PLATE).includes(raw.cutPlate)) s.cutPlate = raw.cutPlate;
        if (raw.cutMargin >= 1 && raw.cutMargin <= 1000) s.cutMargin = Number(raw.cutMargin);
        for (const [k, [lo, hi]] of Object.entries(HOLES)) if ((raw[k] === 0 && !HOLE_MIN[k]) || (raw[k] >= lo && raw[k] <= hi)) s[k] = Number(raw[k]);
        if (Array.isArray(raw.pos) && unit(raw.pos[0]) && (unit(raw.pos[1]) || (m === 'kutu' && raw.pos[1] === null))) s.pos = [raw.pos[0], raw.pos[1]];
        if (Array.isArray(raw.quad) && raw.quad.length === 4 && raw.quad.every(p => Array.isArray(p) && unit(p[0]) && unit(p[1]))) s.quad = raw.quad.map(p => [p[0], p[1]]);
        if (byLogo(s)) s.layout = m === 'kutu' ? 'Ortada' : s.layout;
        if (m === 'kutu' && isMetal(s) && FRONT_LIT.includes(s.lit)) s.lit = 'Arkadan Işıklı';
        return s;
    }
    function saveDesign() {
        if (!Array.isArray(appData.savedDesigns)) appData.savedDesigns = [];
        appData.savedDesigns.unshift({ id: Date.now(), date: localDate(), title: title(), mode, size: cost.size, price: cost.final, params: JSON.parse(JSON.stringify(state[mode])) });
        persistData(); showToast('Tasarım kaydedildi');
    }
    const cutParams = () => Object.fromEntries(Object.entries(state[mode]).filter(([k]) => k.startsWith('cut')));
    // Tedarik listesi: işçilik ve yol dışındaki kalemler, fire dahil
    function materials() {
        const s = state[mode], waste = 1 + s.waste / 100, { rows } = calculate(), out = [];
        for (const r of rows) {
            if (/iscilik|montaj|uygulama|temel|hazirlik/.test(r.key) || !r.qty) continue;
            if (['kutu_krom', 'kutu_normal', 'kutu_ahsap'].includes(r.key)) out.push({ label: `Kutu harf${byLogo(s) ? ' (logo parçası)' : ''}, ${s.material}, ${s.height} cm`, qty: kutuGeometry().b.letters, unit: 'adet' });
            else if (r.key === 'kutu_kenar') out.push({ label: `Metal yan kenar, ${s.edge}, ${s.height} cm`, qty: kutuGeometry().b.letters, unit: 'adet' });
            else if (r.key === 'kutu_isik' || r.key === 'kutu_ampul') out.push({ label: `Harf ışığı, ${s.lit}, ${s.height} cm`, qty: kutuGeometry().b.letters, unit: 'adet' });
            else if (r.key === 'neon_adaptor' && mode === 'neon' && neonPlan()) { const p = neonPlan(); out.push({ label: `Trafo, ${p.volt} V ${p.trafo} W`, qty: p.adet, unit: 'adet' }); }
            else out.push({ label: r.key === 'neon_led' ? `Neon LED, ${s.light}` : r.key === 'folyo_led' ? `Şerit LED, ${s.led}` : r.key === 'neon_pleksi' ? `Pleksi, ${s.plate}` : r.label, qty: Math.round(r.qty * (r.unit === 'adet' ? 1 : waste) * 1000) / 1000, unit: r.unit });
        }
        return out;
    }
    // Kayda sığacak boyda resim (yaklaşık 330 KB)
    function small(im, alpha) {
        for (let max = 1280, quality = 0.82; max > 300; max *= 0.8, quality -= 0.05) {
            const k = Math.min(1, max / Math.max(im.width, im.height)), c = makeCanvas(im.width * k, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            const u = c.toDataURL(alpha ? 'image/webp' : 'image/jpeg', quality); if (u.length < 450000) return u;
        }
        return '';
    }
    const picture = async u => { if (!/^data:image\/(jpeg|webp|png);base64,/.test(u || '')) return null; const im = new Image(); im.src = u; await im.decode(); const c = makeCanvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); return c; };
    function toOrder() {
        const m = MODES[mode];
        appData.orders.unshift({ id: Date.now(), customer: title(), type: m.orderType, location: 'Düzce', size: `${cost.size} • ${cost.detail}`, due: localDate(new Date(Date.now() + 3 * 86400000)), total: cost.final, deposit: 0, status: 'Tasarım', alindi: localDate(), maliyet: Math.round(cost.total), kdv: state[mode].vat ? 'KDV dahil' : 'KDV hariç', design: { mode, params: { ...Tasarim.get().params, ...cutParams() } }, materials: materials() });
        const o = appData.orders[0]; if (Tasarim.get().photo && window.Ortak && Ortak.photoSave) Ortak.photoSave(o.id, Tasarim.images()).then(ok => { if (ok) { o.foto = true; persistData(); } }); // usta da logoyu görsün
        persistData(); switchTab('orders'); showToast('Siparişlere aktarıldı');
    }
    async function shareImage() {
        if (!ready || mesgul()) { showToast('Önizleme henüz hazırlanıyor'); return; }
        paint(true);
        const out = makeCanvas(canvas.width, canvas.height + 64), c = out.getContext('2d');
        c.fillStyle = '#0d0f14'; c.fillRect(0, 0, out.width, out.height); c.drawImage(canvas, 0, 0);
        c.textAlign = 'left'; c.font = '800 25px Inter, sans-serif'; c.fillStyle = '#f59e0b'; c.fillText('ATLAS REKLAM', 24, canvas.height + 41);
        c.textAlign = 'right'; c.font = '500 21px Inter, sans-serif'; c.fillStyle = '#cbd5e1'; c.fillText(`${MODES[mode].label} • ${cost.size}`, out.width - 24, canvas.height + 40);
        redraw();
        const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.92));
        const file = new File([blob], `atlas-${mode}-${localDate()}.jpg`, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
        }
        const a = document.createElement('a'), url = URL.createObjectURL(blob);
        a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); showToast('Görsel indirildi');
    }

    window.renderSavedDesigns = () => {
        const list = (appData.savedDesigns || []).filter(d => MODES[d.mode]);
        $('ds-saved').innerHTML = list.length ? list.map(d => `
            <div class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-3.5 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0"><p class="text-xs font-bold text-white truncate">${esc(d.title)}</p><p class="text-[10px] text-slate-400 mt-0.5">${MODES[d.mode].label} • ${esc(d.size)} • ${esc(d.date)}</p></div>
                    <span class="text-xs font-extrabold text-amber-400 shrink-0">${formatTL(d.price)}</span>
                </div>
                <div class="flex justify-end gap-2">
                    <button data-load="${Number(d.id)}" class="text-[11px] font-semibold text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-3 py-1.5 rounded-lg">Aç</button>
                    <button data-delete="${Number(d.id)}" class="text-[11px] font-semibold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-lg">Sil</button>
                </div>
            </div>`).join('') : '<div class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-4 text-center text-xs text-slate-400">Henüz kayıtlı tasarım yok.</div>';
        if (opened) renderPrices(); // geri yükleme/sıfırlama sonrası birim fiyatlar değişmiş olabilir
    };
    function savedClick(e) {
        const b = e.target.closest('button'); if (!b) return;
        const id = Number(b.dataset.load || b.dataset.delete), d = (appData.savedDesigns || []).find(x => x.id === id); if (!d) return;
        if (b.dataset.delete) return askConfirm('Kaydı Sil', `"${d.title}" tasarımı silinsin mi?`, 'Evet, Sil', () => { appData.savedDesigns = appData.savedDesigns.filter(x => x.id !== id); persistData(); showToast('Tasarım silindi'); });
        mode = d.mode; state[mode] = cleanParams(mode, d.params); projectName = $('ds-name').value = d.title;
        renderControls(); redraw(); window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast(state[mode].bg === PHOTO && !photos[mode] ? 'Tasarım açıldı, fotoğrafı yeniden seçin' : 'Tasarım açıldı');
    }

    const picked = () => mode === 'folyo' || mode in prints ? gorseli(mode) : byLogo(state[mode]) ? logos[mode] : null; // müşterinin yüklediği logo ya da görsel
    // Tanıtım görseli ve videosu (sosyal.js): sahnenin istenen anı, ölçü yazısı olmadan. an: 0-1; Neon ve çizim sahnelerde sönük ve yanık iki hal arasında geçilir
    async function promo() {
        const m = mode, s = state[m], old = { ...s }, keep = c => { const o = makeCanvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; };
        const settle = async () => { for (let i = 0; i < 200; i++) { paint(true); if (!mesgul()) break; await new Promise(r => setTimeout(r, 60)); } paint(true); return canvas; };
        const wake = () => { bare = false; forced = null; Object.assign(s, old); redraw(); };
        bare = true;
        try {
            if (gercekArac()) { const lit = keep(await settle()); return { lit, box: gercekArac().odak.map((v, i) => v * (i % 2 ? canvas.height : canvas.width)), wake: () => { surulen = 1; wake(); }, draw(t) { const q = Math.min(1, Math.max(0, (t - 0.12) / 0.6)); surulen = q * q * (3 - 2 * q); paint(true); return canvas; } }; } // önce boş araç, sonra kaplama arkadan öne geçer
            if (m === 'arac') { const lit = keep(await settle()), son = s.angle, doner = !usesPhoto(); let sure = 0, sira = 0; return { lit, box: null, wake, draw(t) { if (doner && (sure < 150 || t >= 1 || sira++ % 3 === 0)) { const bas = performance.now(); /* yavaş telefonda üç karede bir çizilir, video uzamaz */ const q = Math.min(1, t * 1.02); s.angle = son + (son > 0 ? -1 : 1) * 40 * (1 - q * q * (3 - 2 * q)); paint(true); sure = performance.now() - bas; } return doner ? canvas : lit; } }; }
            const real = Boolean(realScene()); if (s.ambient === 'Aydınlık') s.ambient = 'Loş'; if (m === 'neon') s.power = 'Açık';
            const target = HOURS[s.ambient], ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, spark = t => t >= 0.8 ? 1 : [[0.5, 0], [0.54, 0.7], [0.59, 0.05], [0.66, 0.85], [0.7, 0.3], [0.76, 0.9]].reduce((v, [a, b]) => t >= a ? b : v, 0);
            const lit = keep(await settle()), box = hit && m !== 'folyo' ? [...hit] : null; let dim = null;
            if (!real) { if (m === 'neon') s.power = 'Kapalı'; else s.ambient = 'Aydınlık'; dim = keep(await settle()); Object.assign(s, old, { ambient: Object.keys(HOURS).find(k => HOURS[k] === target) || s.ambient }); }
            return { lit, box, wake, draw(t) {
                if (real) { const dusk = ease(t / 0.7); forced = m === 'folyo' ? { level: target * dusk, zoom: 1 + 0.09 * (1 - ease(t)), wipe: ease((t - 0.05) / 0.55), run: ease((t - 0.5) / 0.5) } : { level: target * dusk, on: spark(t), zoom: 1 + 0.09 * (1 - ease(t)) }; paint(true); forced = null; return canvas; }
                const o = keep(dim), c = o.getContext('2d'); c.globalAlpha = m === 'neon' ? spark(t) : ease((t - 0.15) / 0.65); c.drawImage(lit, 0, 0); return o;
            } };
        } catch (e) { wake(); throw e; }
    }
    // Teklif istekleri ve müşteri sayfası için dışarı açılan kısım
    window.Tasarim = {
        snapshot() { // PDF için ölçülü, işaretsiz görüntü
            if (!ready || mesgul()) return null;
            paint(true); const c = makeCanvas(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); redraw(); return c;
        },
        title: () => projectName.trim(),
        malzemeler: () => [['Neon LED', 'm'], ...Object.keys(LIGHTS).map(l => [`Neon LED, ${l}`, 'm']), ['Şerit LED', 'm'], ['Pleksi', 'm²'], ['Pleksi, Şeffaf Kontur', 'm²'], ['Pleksi, Şeffaf Dikdörtgen', 'm²'], ['Pleksi, Siyah Dikdörtgen', 'm²'], ['Trafo', 'adet'], ['Adaptör', 'adet'], ['Kutu harf', 'adet'], ['Kompozit panel', 'm²'], ...FILMS.map(f => [f, 'm²']), ['Baskılı araç folyosu', 'm²'], ['Kasa profili', 'm'], ['İç aydınlatma', 'm²'], ['Baskılı yüz', 'm²']], // stokta önerilen adlar
        promo: () => (!ready || mesgul() ? null : promo()), size: () => cost.size, label: () => MODES[mode].label,
        mode(m) { if (!MODES[m] || m === mode) return; mode = m; if (opened) { renderControls(); redraw(); } }, // öbür ürünlerin ayarları kalır
        get() {
            cost = calculate();
            const s = state[mode], d = defaultsFor(mode), params = {};
            for (const k of [...MODES[mode].controls.map(c => c.key), 'pos', 'quad']) if (s[k] !== undefined && JSON.stringify(s[k]) !== JSON.stringify(d[k])) params[k] = s[k];
            return { mode, label: MODES[mode].label, params, size: cost.size, detail: cost.detail, text: byLogo(s) ? (logos[mode] ? 'Logo' : '') : s.text.replace(/\s+/g, ' ').trim(), photo: Boolean(usesPhoto() || picked()), price: cost.final, maliyet: Math.round(cost.total), vat: s.vat, cut: cutParams(), materials: materials() };
        },
        images: () => ({ foto: usesPhoto() ? small(photos[mode]) : '', gorsel: picked() ? small(picked(), true) : '' }),
        async set(m, raw, name = '', pics) { // pics verilirse eski fotoğraf bırakılır
            if (!MODES[m]) return;
            mode = m; state[m] = cleanParams(m, raw); images.design = null; if (pics && m in prints) prints[m] = null; if (pics && m in logos) logos[m] = null; projectName = name;
            if ($('ds-name')) $('ds-name').value = name;
            if (pics) photos[m] = null;
            if (opened) { renderControls(); redraw(); }
            if (!pics || !(pics.foto || pics.gorsel)) return;
            const [a, b] = await Promise.all([picture(pics.foto).catch(() => null), picture(pics.gorsel).catch(() => null)]);
            if (a) { a.id = Date.now(); photos[m] = a; } if (b && m in prints) { b.id = Date.now(); prints[m] = b; } else if (b && m in logos) { b.id = Date.now(); logos[m] = b; } else if (b && mode === m) images.design = b;
            if (opened) { renderControls(); redraw(); }
        }
    };

    window.openStudio = async () => {
        if (opened) { redraw(); return; }
        opened = true; canvas = $('ds-canvas'); ctx = canvas.getContext('2d', { willReadFrequently: true });
        $('ds-modes').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; renderControls(); redraw(); } };
        const box = $('ds-controls');
        box.onclick = e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.ready) setReady(Number(b.dataset.ready));
            else if (b.dataset.pick) setPick(b.dataset.pick, b.dataset.value);
            else if (b.dataset.upload) $(b.dataset.upload !== 'photo' ? 'ds-design-file' : 'ds-photo-file').click();
            else if ('play' in b.dataset) { if (state[mode].ambient === 'Aydınlık') setPick('ambient', 'Loş'); play(0, 2600, true); redraw(); canvas.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
            else if ('removeDesign' in b.dataset) { if (mode in prints) prints[mode] = null; else images.design = null; renderControls(); redraw(); }
        };
        box.oninput = e => {
            const d = e.target.dataset;
            if (d.text) { state[mode][d.text] = e.target.value; refresh(); }
            if (d.range) { $('ds-' + d.range).value = e.target.value; setNumber(d.range, e.target.value, false); }
            if (d.number) setNumber(d.number, e.target.value, false);
        };
        box.onchange = e => {
            if (e.target.dataset.number) setNumber(e.target.dataset.number, e.target.value, true);
            if (realScene() !== drawnScene) renderControls(); // ölçü değişince vitrin de değişmiş olabilir
        };
        if (!CUSTOMER) bindCut();
        if (!PLAIN) {
        const setPrice = el => { appData.designPrices = { ...appData.designPrices, [el.dataset.price]: Math.max(0, Number(el.value) || 0) }; };
        $('ds-plan').oninput = e => { const k = e.target.dataset.plan, v = Number(e.target.value); if (!k || !e.target.checkValidity() || !(v > 0)) return; appData.neonPlan = { ...planSet(), [k]: v }; saveData(); planView(); };
        $('ds-plan-send').onclick = () => { const p = neonPlan(); if (p) Teklif.go(Teklif.whatsapp('', [`Neon planı: ${title()}, ${cost.size}`, ...planRows(p).map(([a, b]) => `- ${a}: ${b}`), `- Kesim boyları (${p.parca} parça): ${p.boylar.join(', ')}`].join('\n'))); };
        $('ds-prices').oninput = e => { if (e.target.dataset.price) setPrice(e.target); if ('led' in e.target.dataset) state.neon.ledManual = Math.max(0, Number(e.target.value) || 0); renderSums(); };
        $('ds-prices').onchange = e => { if (e.target.dataset.price) saveData(); };
        $('ds-waste').oninput = e => { state[mode].waste = Number(e.target.value); renderSums(); };
        $('ds-margin').oninput = e => { state[mode].margin = Number(e.target.value); renderSums(); };
        $('ds-vat').onchange = e => { state[mode].vat = e.target.checked; renderSums(); };
        $('ds-name').oninput = e => { projectName = e.target.value; };
        $('ds-save').onclick = saveDesign; $('ds-order').onclick = toOrder; $('ds-saved').onclick = savedClick;
        }
        $('ds-photo-file').onchange = e => onFile(e.target, 'photo'); $('ds-design-file').onchange = e => onFile(e.target, 'design');
        $('ds-share').onclick = shareImage;
        canvas.onpointerdown = startDrag; canvas.onpointermove = moveDrag; canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
        renderControls();
        await Promise.allSettled([...Object.entries(FONTS), ['Inter', 700]].map(([f, w]) => document.fonts.load(`${w} 40px "${f}"`, 'Aşğıİ')));
        if (!window.Sahne3D) await new Promise(r => { const j = document.createElement('script'); j.src = './sahne3d.js?v=38'; j.onload = j.onerror = r; document.head.append(j); });
        if (window.Neon) await Neon.acilis; // ağır 3B hazırlık açılış animasyonunu takmasın
        if (!window.Sahne3D || !engine().init(redraw)) { $('ds-loading').textContent = window.Sahne3D ? 'Bu tarayıcı 3B önizlemeyi desteklemiyor.' + (CUSTOMER ? ' Yazı ve ölçüyü seçip yine de teklif alabilirsiniz.' : ' Fiyat hesabını kullanabilirsiniz.') : 'Önizleme yüklenemedi, internetinizi kontrol edip sayfayı yenileyin.'; renderSums(); return; }
        ready = true; if (realScene() !== drawnScene) renderControls(); else renderSums(); redraw();
        if (!PLAIN) setTimeout(() => [...engine().files, './kesim/kesim.js?v=38', './kesim/harfbuzz.wasm', ...Object.keys(FONTS).map(f => `./fonts/cizim/${f.replace(/ /g, '')}.ttf`)].reduce((q, f) => q.then(() => fetch(f)).catch(() => {}), Promise.resolve()), 4000); // çevrimdışı kullanım için dokuları önbelleğe al
    };
})();
