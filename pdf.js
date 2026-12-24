// Teklif sayfasını (A4) çizer ve PDF yapar. Sayfa resim olarak gömülür, Türkçe harfler her telefonda doğru görünür.
(() => {
    const W = 1240, H = 1754, M = 90; // 150 nokta/inç A4, iki kat çözünürlükte çizilir
    const LOGO = { orange: 'M503.5 815L379 1052 322.5 1082H402L503.5 888.5zM503.5 740L680 1082 625.5 1052 503.5 815zM503 989.5H592L570 1022H455zM526.5 740H666A116 116 0 0 1 719 959.5L801 1082 741 1052 661.5 937H666A80.5 80.5 0 0 0 666 776H578zM610 901.5L661.5 937 647 973z', white: 'M503.5 740L322.5 1082 379 1052 503.5 815zM503.5 815L625.5 1052 680 1082H600L570 1022 592 989.5H503L455 1022 488.5 957H539L503.5 888.5zM526.5 740L578 776H666A80.5 80.5 0 0 1 666 937H661.5L610 901.5H666A45 45 0 0 0 666 811.5H563zM661.5 937L741 1052 801 1082H720L647 973z' }; // AR işareti, 322,739 - 802,1083 arasında
    const money = v => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(v) + ' ₺';
    function wrap(c, text, width) {
        const out = [];
        for (const para of String(text).split('\n')) {
            let line = '';
            for (let word of para.split(' ')) {
                while (c.measureText(word).width > width) { let n = word.length; while (n > 1 && c.measureText(word.slice(0, n)).width > width) n--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n); }
                const t = line ? line + ' ' + word : word;
                if (c.measureText(t).width > width) { out.push(line); line = word; } else line = t;
            }
            out.push(line);
        }
        return out;
    }
    // d: { no, date, until, name, phone, city, image, label, text, size, detail, price, vat, note, firm }
    function page(d) {
        const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
        const c = cv.getContext('2d'); c.scale(2, 2);
        const write = (t, x, y, size, weight = 400, color = '#111827', align = 'left') => { c.font = `${weight} ${size}px Inter, sans-serif`; c.fillStyle = color; c.textAlign = align; c.fillText(t, x, y); };
        const fit = (t, max, size, weight) => { c.font = `${weight} ${size}px Inter, sans-serif`; if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
        c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#0d0f14'; c.fillRect(0, 0, W, 190); c.fillStyle = '#f59e0b'; c.fillRect(0, 190, W, 8);
        c.save(); c.translate(M, 50); c.scale(.27, .27); c.translate(-322, -739); c.fillStyle = c.strokeStyle = '#f59e0b'; c.lineWidth = 1.5; const mark = new Path2D(LOGO.orange); c.fill(mark); c.stroke(mark); c.fillStyle = '#fff'; c.fill(new Path2D(LOGO.white)); c.restore();
        write('ATLAS REKLAM', M + 156, 98, 46, 800, '#fff'); write(`Düzce • Sakarya   |   ${d.firm}`, M + 156, 140, 22, 500, '#cbd5e1');
        write('FİYAT TEKLİFİ', W - M, 98, 32, 800, '#f59e0b', 'right'); write(`No: ${d.no}`, W - M, 140, 22, 500, '#cbd5e1', 'right');
        write('Sayın', M, 262, 20, 500, '#6b7280'); let big = 32; while (big > 19 && (c.font = `700 ${big}px Inter, sans-serif`, c.measureText(d.name).width > 720)) big--; write(fit(d.name, 720, big, 700), M, 302, big, 700);
        write([d.phone, d.city].filter(Boolean).join(' • '), M, 336, 20, 500, '#6b7280');
        write(`Tarih: ${d.date}`, W - M, 270, 21, 500, '#374151', 'right'); write(`Geçerlilik: ${d.until}`, W - M, 304, 21, 500, '#374151', 'right');
        let y = 376;
        if (d.image) {
            const k = Math.min((W - M * 2) / d.image.width, 620 / d.image.height), w = d.image.width * k, h = d.image.height * k;
            c.drawImage(d.image, (W - w) / 2, y, w, h); y += h + 62;
        }
        const row = (a, b) => { c.font = '600 23px Inter, sans-serif'; const lines = wrap(c, b, 760); write(a, M, y, 23, 500, '#6b7280'); lines.slice(0, 4).forEach((l, i) => write(l, M + 300, y + i * 32, 23, 600)); y += Math.min(4, lines.length) * 32 + 12; c.fillStyle = '#e5e7eb'; c.fillRect(M, y - 26, W - M * 2, 1); y += 14; };
        row('Ürün', d.label + (d.text ? ` "${d.text}"` : '')); row('Ölçü', d.size.replace('x', ' × ')); row('Özellikler', d.detail); if (d.note) row('Not', d.note);
        const picks = d.options || [], many = picks.length > 1;
        y += 8; const box = many ? 30 + picks.length * 74 : d.vat ? 120 : 200;
        c.fillStyle = '#fff7e6'; c.fillRect(M, y, W - M * 2, box); c.fillStyle = '#f59e0b'; c.fillRect(M, y, 8, box);
        if (many) { // seçenekli teklif
            picks.forEach((o, i) => { const at = y + 52 + i * 74; write(o.ad, M + 40, at, 28, 700); write(fit(o.icerik || '', 700, 19, 400), M + 40, at + 28, 19, 400, '#374151'); write(money(o.fiyat), W - M - 36, at + 10, 36, 800, '#111827', 'right'); });
            write(d.vat ? 'Fiyatlara KDV dahildir.' : 'Fiyatlara KDV (%20) dahil değildir.', M, y + box + 34, 19, 500, '#374151');
        } else if (d.vat) { write('Toplam (KDV dahil)', M + 40, y + 73, 28, 700); write(money(d.price), W - M - 36, y + 78, 46, 800, '#111827', 'right'); }
        else {
            const tax = Math.round(d.price * 20) / 100;
            write('Tutar (KDV hariç)', M + 40, y + 46, 23, 500, '#374151'); write(money(d.price), W - M - 36, y + 46, 25, 700, '#111827', 'right');
            write('KDV %20', M + 40, y + 86, 23, 500, '#374151'); write(money(tax), W - M - 36, y + 86, 25, 700, '#111827', 'right');
            write('Genel toplam', M + 40, y + 154, 28, 700); write(money(d.price + tax), W - M - 36, y + 160, 46, 800, '#111827', 'right');
        }
        write('Görsel, tasarımın bilgisayar önizlemesidir. Renkler ve ayrıntılar üründe az farklı olabilir.', W / 2, H - 78, 18, 400, '#6b7280', 'center');
        write(`ATLAS REKLAM • ${d.firm}`, W / 2, H - 46, 18, 600, '#374151', 'center');
        return cv;
    }
    window.teklifPdf = async d => {
        await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 20px Inter`, 'Aşğ₺')));
        const cv = page(d), jpg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
        const parts = [], at = [], enc = new TextEncoder(); let size = 0;
        const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
        const obj = (n, ...body) => { at[n] = size; add(`${n} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
        const draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
        add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
        obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I 5 0 R >> >> /Contents 4 0 R >>');
        obj(4, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
        obj(5, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream');
        const start = size;
        add(`xref\n0 6\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
        return new Blob(parts, { type: 'application/pdf' });
    };
})();
