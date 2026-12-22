// tailwind.css bu dosyadan üretilir. index.html veya tasarim.js içine yeni sınıf eklenince:
// npx tailwindcss@3 -i tailwind.input.css -o tailwind.css --minify
module.exports = {
  content: ['./index.html', './tasarim.js'],
  theme: { extend: { fontFamily: { sans: ['Inter', 'sans-serif'] } } },
};
