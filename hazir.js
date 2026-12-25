// Hazır tasarımlar: tek dokunuşla yüzey, ışık, renk ve yazı tipi birlikte değişir; müşterinin yazısı ve ölçüsü kalır.
// Sıra önemlidir: resimler galeri/hazir/kutu-1.webp, kutu-2.webp … adıyla durur. Burada yazmayan ayarlar ilk haline döner.
window.HAZIR = {
    kutu: [
        ['Krom Işıklı', {}],
        ['Altın Işıklı', { material: 'Altın Krom', font: 'Cinzel' }],
        ['Kırmızı Işıklı', { material: 'Normal (boyalı)', paint: 'Kırmızı', lit: 'Önden Işıklı', panel: 'Beyaz', font: 'Archivo Black' }],
        ['Retro Ampullü', { material: 'Normal (boyalı)', paint: 'Kırmızı', lit: 'Ampullü (Retro)', font: 'Bungee' }],
        ['Ahşap Panel', { material: 'Normal (boyalı)', paint: 'Beyaz', lit: 'Önden Işıklı', panelLook: 'Ahşap', font: 'Kaushan Script' }],
        ['Altın Kenarlı', { material: 'Normal (boyalı)', paint: 'Beyaz', lit: 'Önden Işıklı', edge: 'Altın Krom', font: 'Poppins' }],
        ['Çift Işıklı', { material: 'Normal (boyalı)', paint: 'Mavi', lit: 'Önden + Arkadan', light: 'Buz Mavisi', panel: 'Lacivert' }],
        ['Rose Gold', { material: 'Rose Gold', panel: 'Bordo', font: 'Abril Fatface' }]
    ],
    folyo: [
        ['Buzlu ve LED', { film: 'Buzlu (Kumlama)', ink: 'Lacivert', led: 'Günışığı', ambient: 'Loş' }],
        ['İndirim Vitrini', { film: 'Delikli Folyo', base: 'Kırmızı', font: 'Anton', textSize: 90 }],
        ['Buzlu Jaluzi', { film: 'Buzlu (Kumlama)', pattern: 'Jaluzi', ink: 'Siyah', font: 'Poppins' }],
        ['Geçişli Buzlu', { film: 'Buzlu (Kumlama)', pattern: 'Geçişli', ink: 'Bordo', textPos: 'Altta', font: 'Cinzel' }],
        ['Petek Desen', { film: 'Normal Folyo', base: 'Sarı', pattern: 'Petek', ink: 'Siyah', font: 'Archivo Black' }],
        ['Aynalı Ofis', { film: 'Aynalı Film', ink: 'Beyaz', font: 'Poppins', frame: 'İnce' }],
        ['Alt Bant', { film: 'Normal Folyo', base: 'Lacivert', cover: 'Alt Üçte Bir', font: 'Montserrat' }],
        ['Çerçeveli Yazı', { film: 'Kesim Yazı', ink: 'Beyaz', frame: 'Çift', font: 'Playfair Display' }]
    ],
    isikli: [
        ['Kırmızı Beyaz', {}],
        ['Siyah Oyma', { base: 'Siyah', ink: 'Beyaz', lit: 'Yalnız Yazı Işıklı', edge: 'Siyah', font: 'Poppins' }],
        ['Mavi Dalga', { base: 'Beyaz', ink: 'Lacivert', sus: 'Dalga', renk2: 'Mavi', font: 'Montserrat' }],
        ['Sarı Siyah', { base: 'Sarı', ink: 'Siyah', sus: 'Çapraz', renk2: 'Siyah', font: 'Archivo Black', edge: 'Siyah' }],
        ['Oval Bordo', { base: 'Bordo', ink: 'Beyaz', shape: 'Oval', font: 'Lobster', edge: 'Altın' }],
        ['Eczane Yeşili', { base: 'Beyaz', ink: 'Yeşil', sus: 'Alt Şerit', renk2: 'Yeşil', shape: 'Yuvarlak Köşe', edge: 'Beyaz' }]
    ],
    totem: [
        ['Lacivert Kurumsal', {}],
        ['Siyah Direkli', { govde: 'Direkli', yon: 'Yatay', base: 'Siyah', ink: 'Sarı', lit: 'Tüm Yüz Işıklı', edge: 'Siyah', font: 'Archivo Black' }],
        ['Beyaz Kırmızı', { yon: 'Yatay', yer: 'Üstte', base: 'Beyaz', ink: 'Kırmızı', sus: 'Alt Şerit', renk2: 'Kırmızı', lit: 'Tüm Yüz Işıklı' }],
        ['Antrasit Turuncu', { base: 'Siyah', ink: 'Turuncu', sus: 'Geçişli', renk2: 'Gri', edge: 'Antrasit', font: 'Bebas Neue' }]
    ],
    arac: [
        ['Kırmızı Arka', {}],
        ['Sade Yazı', { cover: 'Yalnız Yazı', ink: 'Lacivert' }],
        ['Mavi Dalga', { cover: 'Tam Giydirme', base: 'Beyaz', ink: 'Lacivert', sus: 'Dalga', renk2: 'Mavi' }],
        ['Sarı Siyah', { cover: 'Tam Giydirme', base: 'Sarı', ink: 'Siyah', sus: 'Çapraz', renk2: 'Siyah', font: 'Archivo Black' }],
        ['Siyah Turuncu', { cover: 'Tam Giydirme', boya: 'Siyah', base: 'Siyah', ink: 'Beyaz', sus: 'Dalga', renk2: 'Turuncu', font: 'Bebas Neue' }],
        ['Yeşil Yay', { cover: 'Tam Giydirme', base: 'Beyaz', ink: 'Yeşil', sus: 'Yay', renk2: 'Yeşil' }],
        ['Kırmızı Geometrik', { cover: 'Tam Giydirme', base: 'Beyaz', ink: 'Siyah', sus: 'Geometrik', renk2: 'Kırmızı', font: 'Archivo Black' }],
        ['Turuncu Noktalı', { cover: 'Tam Giydirme', base: 'Turuncu', ink: 'Beyaz', sus: 'Noktalı', renk2: 'Siyah', font: 'Poppins' }],
        ['Lacivert Şerit', { cover: 'Tam Giydirme', base: 'Lacivert', ink: 'Beyaz', sus: 'Çift Şerit', renk2: 'Sarı' }],
        ['Mor Pembe', { cover: 'Tam Giydirme', base: 'Mor', ink: 'Beyaz', sus: 'Geçişli', renk2: 'Pembe', font: 'Poppins' }],
        ['Bordo Arka', { base: 'Bordo', font: 'Lobster' }],
        ['Siyah Sade', { cover: 'Yalnız Yazı', boya: 'Siyah', ink: 'Sarı', font: 'Bebas Neue' }]
    ]
};
