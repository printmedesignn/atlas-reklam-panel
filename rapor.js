// Panel: aylık rapor. Hangi ürün ne kazandırdı, kaç teklif işe döndü, kasaya ne girdi. Kayıtlardan hesaplanır, ayrıca saklanmaz.
(() => {
    const $ = id => document.getElementById(id), ayOf = d => String(d).slice(0, 7), gun = o => o.alindi || localDate(new Date(Number(o.id) > 1.6e12 ? Number(o.id) : Date.now()));
    const adi = ay => new Date(`${ay}-01T00:00:00`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }), kay = (ay, n) => { const [y, m] = ay.split('-').map(Number); return localDate(new Date(y, m - 1 + n, 1)).slice(0, 7); };
    const top = (a, f) => Math.round(a.reduce((t, x) => t + (Number(f(x)) || 0), 0)), net = o => o.kdv === 'KDV dahil' ? Math.round(o.total / 1.2) : Number(o.total) || 0;
    function hesap(ay) {
        const isler = (appData.orders || []).filter(o => ayOf(gun(o)) === ay), gruplar = new Map();
        for (const o of isler) { const g = gruplar.get(o.type) || { ad: o.type, adet: 0, ciro: 0, kar: 0, belli: 0 }, k = Hesap.kar(o); g.adet++; g.ciro += net(o); if (k) { g.kar += k.profit; g.belli++; } gruplar.set(o.type, g); }
        const teklif = (appData.quotes || []).filter(q => q.offeredAt && ayOf(q.offeredAt) === ay), say = s => teklif.filter(q => q.status === s).length, kasa = (appData.transactions || []).filter(t => ayOf(t.date) === ay);
        const donen = say('Siparişe Döndü'), gelir = top(kasa.filter(t => t.type === 'Gelir'), t => t.amount), gider = top(kasa.filter(t => t.type === 'Gider'), t => t.amount);
        return { ay, adet: isler.length, ciro: top(isler, net), kar: [...gruplar.values()].reduce((t, g) => t + g.kar, 0), belirsiz: isler.length - [...gruplar.values()].reduce((t, g) => t + g.belli, 0), urunler: [...gruplar.values()].sort((a, b) => b.kar - a.kar || b.ciro - a.ciro), teklif: teklif.length, donen, olmadi: say('Olmadı'), bekleyen: say('Teklif Verildi'), oran: teklif.length ? Math.round(donen / teklif.length * 100) : 0, gelir, gider,
            alacak: top(isler, o => Math.max(0, o.total - o.deposit)) };
    }
    const row = (a, b, cls = 'text-white') => `<div class="flex justify-between gap-3"><span class="text-slate-400">${a}</span><strong class="${cls} shrink-0">${b}</strong></div>`, renk = v => v < 0 ? 'text-rose-400' : 'text-emerald-400';
    const kart = (baslik, ic) => `<div class="bg-[#0d0f14] rounded-xl p-3.5 space-y-2 text-xs"><h4 class="text-[11px] font-bold uppercase tracking-wider text-slate-400">${baslik}</h4>${ic}</div>`;
    let secili = '';
    function goster() {
        const r = hesap(secili), e = hesap(kay(secili, -1)), fark = r.ciro - e.ciro;
        $('report-body').innerHTML = `<div class="grid grid-cols-2 gap-2"><div class="bg-[#0d0f14] rounded-xl p-3.5"><p class="text-[11px] text-slate-400">Alınan iş</p><p class="text-lg font-extrabold text-amber-400">${formatTL(r.ciro)}</p><p class="text-[11px] text-slate-400">${r.adet} iş, KDV'siz</p></div><div class="bg-[#0d0f14] rounded-xl p-3.5"><p class="text-[11px] text-slate-400">Bu işlerin kârı</p><p class="text-lg font-extrabold ${renk(r.kar)}">${formatTL(r.kar)}</p><p class="text-[11px] text-slate-400">${r.belirsiz ? `${r.belirsiz} işin masrafı yok, katılmadı` : 'Masrafı yazılan işlerden'}</p></div></div>
            ${e.adet || r.adet ? `<p class="text-[11px] text-slate-400">${esc(adi(e.ay))}: ${e.adet} iş, ${formatTL(e.ciro)}. ${fark ? `Bu ay <strong class="${renk(fark)}">${formatTL(Math.abs(fark))} ${fark > 0 ? 'fazla' : 'az'}</strong>.` : ''}</p>` : ''}
            ${kart('Ürünler', r.urunler.length ? r.urunler.map(g => `<div class="flex justify-between gap-3"><span class="min-w-0"><span class="block font-bold text-white">${esc(g.ad)}</span><span class="block text-[11px] text-slate-400">${g.adet} iş, ${formatTL(g.ciro)}</span></span><strong class="shrink-0 ${g.belli ? renk(g.kar) : 'text-slate-400'}">${g.belli ? `${formatTL(g.kar)} kâr` : 'masraf yok'}</strong></div>`).join('') : '<p class="text-slate-400">Bu ay alınmış iş yok.</p>')}
            ${kart('Teklifler', r.teklif ? row('Verilen teklif', r.teklif) + row('İşe dönen', `${r.donen} (%${r.oran})`, 'text-emerald-400') + row('Olmadı', r.olmadi) + row('Cevap bekleyen', r.bekleyen, r.bekleyen ? 'text-amber-400' : 'text-white') : '<p class="text-slate-400">Bu ay verilmiş teklif yok.</p>')}
            ${kart('Kasa', row('Giren', formatTL(r.gelir), 'text-emerald-400') + row('Çıkan', formatTL(r.gider), 'text-rose-400') + row('Kalan', formatTL(r.gelir - r.gider), renk(r.gelir - r.gider)) + (r.alacak ? row('Bu ayın işlerinden alacak', formatTL(r.alacak), 'text-cyan-400') : ''))}`;
    }
    function yazi() {
        const r = hesap(secili);
        return [`*ATLAS REKLAM, ${adi(r.ay)}*`, `Alınan iş: ${r.adet} adet, ${formatTL(r.ciro)}`, `Kâr: ${formatTL(r.kar)}${r.belirsiz ? ` (${r.belirsiz} işin masrafı yok)` : ''}`, '', ...r.urunler.map(g => `- ${g.ad}: ${g.adet} iş, ${formatTL(g.ciro)}${g.belli ? `, ${formatTL(g.kar)} kâr` : ''}`), '', `Teklif: ${r.teklif} verildi, ${r.donen} işe döndü (%${r.oran})`, `Kasa: ${formatTL(r.gelir)} girdi, ${formatTL(r.gider)} çıktı`].join('\n');
    }
    $('report-open').onclick = () => {
        const bu = localDate().slice(0, 7), en = [...(appData.orders || []).map(o => ayOf(gun(o))), ...(appData.transactions || []).map(t => ayOf(t.date)), ...(appData.quotes || []).map(q => ayOf(q.offeredAt || bu))].filter(a => /^\d{4}-\d{2}$/.test(a) && a <= bu).sort()[0] || bu, aylar = [];
        for (let a = bu; a >= en && aylar.length < 60; a = kay(a, -1)) aylar.push(a);
        secili = bu; $('report-month').innerHTML = aylar.map(a => `<option value="${a}">${esc(adi(a))}</option>`).join(''); goster(); openModal('modal-report');
    };
    $('report-month').onchange = e => { secili = e.target.value; goster(); };
    $('report-send').onclick = () => Teklif.go(Teklif.whatsapp('', yazi()));
    window.Rapor = { hesap };
})();
