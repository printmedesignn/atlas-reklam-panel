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
    ]
};
