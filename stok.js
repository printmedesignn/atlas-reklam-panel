// Panel: stok takibi. Kalan miktar siparişlerin malzemesinden hesaplanır: iş alınınca düşer, iş silinince geri gelir.
// Her malzemede yalnız son sayım (sayim, at) durur. Biten iş (bitti) sayımdan önceyse bir daha düşülmez.
(() => {
    const $ = id => document.getElementById(id), BITEN = ['Hazır/Montaj', 'Teslim Edildi'];
    const list = () => Array.isArray(appData.stok) ? appData.stok : [], orders = () => appData.orders || [];
    const nf = v => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(Math.round(v * 10) / 10);
    const F = 'w-full mt-1 bg-[#0d0f14] border border-[#262c3a] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500', L = 'text-[11px] font-semibold text-slate-400', B = 'text-[11px] font-semibold px-3 py-1.5 rounded-lg border';
    const kucuk = s => String(s).toLocaleLowerCase('tr-TR').trim();
    // "Neon LED" bütün renkleri, "Neon LED, Pembe" yalnız pembeyi sayar. İkisi de varsa ayrıntılı olan düşer.
    function sahibi(m) { const ad = kucuk(m.label); return list().filter(x => x.birim === m.unit && (ad === kucuk(x.ad) || ad.startsWith(kucuk(x.ad) + ','))).sort((a, b) => b.ad.length - a.ad.length)[0]; }
    function isaretle(an = Date.now()) { // işin bittiği an bir kez yazılır
        let d = false; if (list().length) for (const o of orders()) { const son = BITEN.includes(o.status); if (son && !o.bitti) { o.bitti = an; d = true; } else if (!son && o.bitti) { delete o.bitti; d = true; } } return d;
    }
    function hesap() {
        const out = new Map(list().map(x => [x, { x, raf: Number(x.sayim) || 0, ayrilan: 0 }]));
        for (const o of orders()) for (const m of Array.isArray(o.materials) ? o.materials : []) {
            const x = sahibi(m), h = x && out.get(x), q = Number(m.qty) || 0; if (!h) continue;
            if (!BITEN.includes(o.status)) h.ayrilan += q; else if (!o.bitti || o.bitti > x.at) h.raf -= q;
        }
        return [...out.values()].map(h => ({ ...h, kalan: h.raf - h.ayrilan })).map(h => ({ ...h, eksik: h.kalan < -0.05, az: h.kalan <= (Number(h.x.alt) || 0) }));
    }
    const azalan = () => hesap().filter(h => h.eksik || h.az);
    const durum = h => h.eksik ? `${nf(-h.kalan)} ${h.x.birim} eksik` : h.kalan < 0.05 ? 'Bitti' : `${nf(h.kalan)} ${h.x.birim} kaldı`;
    let acik = 0, ekle = false;
    function oneri() { // tasarım sayfasının kullandığı malzemeler ve siparişlerde geçenler
        const all = new Map(Tasarim.malzemeler().map(([ad, birim]) => [ad, birim])); for (const o of orders()) for (const m of o.materials || []) if (m.label.length < 60) all.set(m.label, m.unit);
        return [...all].filter(([ad]) => !list().some(x => kucuk(x.ad) === kucuk(ad)));
    }
    function cizim() {
        const rows = hesap().sort((a, b) => (b.eksik - a.eksik) || (b.az - a.az) || a.x.ad.localeCompare(b.x.ad, 'tr')), az = rows.filter(h => h.eksik || h.az), box = $('stock-box'), eski = box.querySelector('details');
        $('stock-alert').classList.toggle('hidden', !az.length);
        $('stock-alert').innerHTML = az.length ? `<div class="flex items-center justify-between"><h2 class="text-xs font-bold uppercase tracking-wider text-slate-400">Stok azaldı</h2><span class="text-[11px] font-bold text-amber-400">${az.length}</span></div><button data-stok-git class="w-full text-left bg-[#161a23] border border-rose-500/40 rounded-2xl p-3.5 space-y-2">${az.slice(0, 5).map(h => `<span class="flex justify-between gap-3 text-xs"><span class="text-slate-300 min-w-0 truncate">${esc(h.x.ad)}</span><strong class="${h.eksik ? 'text-rose-400' : 'text-amber-400'} shrink-0">${durum(h)}</strong></span>`).join('')}${az.length > 5 ? `<span class="block text-[11px] text-slate-400">ve ${az.length - 5} malzeme daha</span>` : ''}</button>` : '';
        if (box.contains(document.activeElement) && document.activeElement.matches('input,select')) return; // yazarken silinmesin
        box.innerHTML = `<details ${eski?.open || ekle ? 'open' : ''} class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-3.5"><summary class="text-xs font-bold text-slate-200 cursor-pointer">Stok${rows.length ? ` (${rows.length} malzeme)` : ''}${az.length ? ` <span class="text-amber-400">• ${az.length} azaldı</span>` : ''}</summary><div class="space-y-3 mt-3">
            ${rows.length ? '' : '<p class="text-[11px] text-slate-400">Elinizdeki malzemeyi bir kere yazın. Tasarımdan gelen her iş alındığında kendiliğinden düşer, azalınca ana sayfada uyarı çıkar.</p>'}
            ${rows.map(h => `<div data-stok="${Number(h.x.id)}" class="bg-[#0d0f14] rounded-xl p-3 space-y-2"><button type="button" data-ac class="w-full flex items-start justify-between gap-3 text-left"><span class="min-w-0"><span class="block text-xs font-bold text-white">${esc(h.x.ad)}</span><span class="block text-[11px] text-slate-400 mt-0.5">Rafta ${nf(h.raf)} ${esc(h.x.birim)}${h.ayrilan ? `, ${nf(h.ayrilan)} ${esc(h.x.birim)} alınan işlere ayrıldı` : ''}</span></span><strong class="shrink-0 text-xs ${h.eksik ? 'text-rose-400' : h.az ? 'text-amber-400' : 'text-emerald-400'}">${durum(h)}</strong></button>
                ${acik === h.x.id ? `<form data-stok-form class="space-y-2"><div class="grid grid-cols-2 gap-2"><div><label class="${L}" for="stok-gel">Yeni alınan (${esc(h.x.birim)})</label><input id="stok-gel" type="number" inputmode="decimal" step="any" min="0" class="${F}"></div><div><label class="${L}" for="stok-say">Raftaki, saydıysanız</label><input id="stok-say" type="number" inputmode="decimal" step="any" min="0" placeholder="${nf(h.raf)}" class="${F}"></div></div><div><label class="${L}" for="stok-alt">Kaç ${esc(h.x.birim)} kalınca uyarsın</label><input id="stok-alt" type="number" inputmode="decimal" step="any" min="0" value="${Number(h.x.alt) || 0}" class="${F}"></div><div class="flex justify-between gap-2"><button type="button" data-stok-sil class="${B} text-rose-400 bg-rose-500/10 border-rose-500/30">Listeden Sil</button><button class="${B} text-emerald-400 bg-emerald-500/10 border-emerald-500/30">Kaydet</button></div></form>` : ''}</div>`).join('')}
            ${ekle ? `<form id="stok-yeni" class="bg-[#0d0f14] rounded-xl p-3 space-y-2"><div><label class="${L}" for="stok-ad">Malzeme</label><input id="stok-ad" list="stok-oneri" maxlength="60" required placeholder="Listeden seçin veya yazın" class="${F}"><datalist id="stok-oneri">${oneri().map(([ad]) => `<option value="${esc(ad)}">`).join('')}</datalist></div><div class="grid grid-cols-3 gap-2"><div><label class="${L}" for="stok-elde">Elde kaç</label><input id="stok-elde" type="number" inputmode="decimal" step="any" min="0" required class="${F}"></div><div><label class="${L}" for="stok-birim">Birim</label><select id="stok-birim" class="${F}"><option>m</option><option>m²</option><option>adet</option></select></div><div><label class="${L}" for="stok-uyari">Uyarı sınırı</label><input id="stok-uyari" type="number" inputmode="decimal" step="any" min="0" class="${F}"></div></div><p class="text-[11px] text-slate-500">"Neon LED" yazarsanız bütün renkler birlikte sayılır, "Neon LED, Pembe" yazarsanız yalnız pembe.</p><div class="flex justify-between gap-2"><button type="button" data-stok-vazgec class="${B} text-slate-300 bg-[#161a23] border-[#262c3a]">Vazgeç</button><button class="${B} text-emerald-400 bg-emerald-500/10 border-emerald-500/30">Ekle</button></div></form>` : '<button type="button" data-stok-ekle class="w-full bg-[#0d0f14] border border-amber-500/40 text-amber-400 text-xs font-bold py-2.5 rounded-xl">+ Malzeme Ekle</button>'}
            ${az.length ? '<button type="button" data-stok-gonder class="w-full bg-emerald-500 text-[#0d0f14] text-xs font-bold py-2.5 rounded-xl">Alınacakları WhatsApp\'tan Gönder</button>' : ''}</div></details>`;
    }
    const sayi = id => { const v = $(id).value.trim(); return v === '' ? null : Math.max(0, Math.round(Number(v) * 100) / 100 || 0); };
    const bitir = msg => { document.activeElement?.blur(); persistData(); showToast(msg); };
    $('stock-box').addEventListener('submit', e => {
        e.preventDefault();
        if (e.target.id === 'stok-yeni') {
            const yazilan = $('stok-ad').value.trim(), ad = (oneri().find(([a]) => kucuk(a) === kucuk(yazilan)) || [yazilan])[0]; if (!ad) return; if (list().some(x => kucuk(x.ad) === kucuk(ad))) { showToast('Bu malzeme zaten listede'); return; }
            const now = Date.now(), x = { id: now, ad, birim: $('stok-birim').value, sayim: sayi('stok-elde') || 0, alt: sayi('stok-uyari') || 0, at: now };
            appData.stok = [...list(), x]; isaretle(now - 1); ekle = false; bitir('Stoğa eklendi'); return;
        }
        const x = list().find(i => i.id === acik); if (!x) return; const say = sayi('stok-say'), gel = sayi('stok-gel') || 0, alt = sayi('stok-alt');
        isaretle(); if (say !== null) { x.sayim = say; x.at = Date.now(); } x.sayim = Math.round((x.sayim + gel) * 100) / 100; if (alt !== null) x.alt = alt; acik = 0; bitir('Stok güncellendi');
    });
    $('stock-box').addEventListener('input', e => { if (e.target.id !== 'stok-ad') return; const m = oneri().find(([ad]) => kucuk(ad) === kucuk(e.target.value)); if (m) $('stok-birim').value = m[1]; });
    $('stock-box').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, id = Number(b.closest('[data-stok]')?.dataset.stok);
        if ('ac' in d) { acik = acik === id ? 0 : id; ekle = false; cizim(); }
        if ('stokEkle' in d) { ekle = true; acik = 0; cizim(); $('stok-ad').focus(); }
        if ('stokVazgec' in d) { ekle = false; document.activeElement?.blur(); cizim(); }
        if ('stokSil' in d) { const x = list().find(i => i.id === id); if (x) askConfirm('Stoktan Sil', `"${x.ad}" stok listesinden silinsin mi?`, 'Evet, Sil', () => { appData.stok = list().filter(i => i.id !== id); acik = 0; bitir('Silindi'); }); }
        if ('stokGonder' in d) Teklif.go(Teklif.whatsapp('', ['Alınacak malzemeler:', ...azalan().map(h => `- ${h.x.ad}: ${durum(h)}`)].join('\n')));
    });
    $('stock-alert').addEventListener('click', () => { switchTab('orders'); const d = $('stock-box').querySelector('details'); d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    // Biten iş silinirse malzemesi geri gelmez, gerçekten harcanmıştır.
    window.Stok = { hesap, silinen(o) { if (BITEN.includes(o.status)) for (const m of o.materials || []) { const x = sahibi(m); if (x && (!o.bitti || o.bitti > x.at)) x.sayim = Math.round((x.sayim - (Number(m.qty) || 0)) * 100) / 100; } },
        temiz: raw => (Array.isArray(raw) ? raw : []).slice(0, 200).map((x, i) => ({ id: Number(x?.id) || Date.now() + i, ad: String(x?.ad ?? '').slice(0, 60), birim: ['m', 'm²', 'adet'].includes(x?.birim) ? x.birim : 'adet', sayim: Number.isFinite(Number(x?.sayim)) ? Number(x.sayim) : 0, alt: Math.max(0, Number(x?.alt) || 0), at: Number(x?.at) || 0 })).filter((x, i, a) => x.ad && a.findIndex(y => y.id === x.id) === i) };
    const tum = () => { if (isaretle()) saveData(); cizim(); };
    const old = window.renderAll; window.renderAll = () => { old(); tum(); }; tum();
})();
