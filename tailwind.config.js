// tailwind.css bu dosyadan üretilir. panel.html veya tasarim.js içine yeni sınıf eklenince:
// npx tailwindcss@3 -i tailwind.input.css -o tailwind.css --minify && node kaynak/tema.mjs
module.exports = {
  content: ['./panel.html', './tasarim.js', './hareket.js', './sosyal.js', './stok.js', './rapor.js', './teklif.js', './kayit.js', './takip.js', './hesap.js', './usta.html', './usta.js', './index.html', './musteri.js'],
  safelist: ['grid-cols-5'], // önbellekte kalmış eski sayfanın alt menüsü bozulmasın
  theme: { extend: { fontFamily: { sans: ['Inter', 'sans-serif'] } } },
};
