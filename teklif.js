// Panel tarafı: müşteri sayfasından gelen teklif istekleri. appData.quotes ve appData.whatsapp kullanılır.
(() => {
    const $ = id => document.getElementById(id), MODE = { neon: 'Neon', kutu: 'Kutu Harf', folyo: 'Folyo', isikli: 'Işıklı Kutu', totem: 'Totem', arac: 'Araç Giydirme' }, TYPE = { isikli: 'Işıklı Kutu', totem: 'Totem', arac: 'Araç Giydirme', neon: 'Neon LED', kutu: 'Kutu Harf', folyo: 'Giydirme' };
    const BADGE = { 'Yeni': 'bg-amber-500/15 text-amber-400 border-amber-500/40', 'Teklif Verildi': 'bg-cyan-500/15 text-cyan-400 border-cyan-500/40', 'Siparişe Döndü': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' };
    BADGE['Olmadı'] = 'bg-rose-500/15 text-rose-400 border-rose-500/40';
    const list = () => (Array.isArray(appData.quotes) ? appData.quotes : (appData.quotes = []));
    const find = id => list().find(q => q.id === Number(id));
    const page = Teklif.site;
    const suffix = () => (appData.whatsapp && appData.whatsapp !== Teklif.FIRMA ? `?w=${appData.whatsapp}` : ''); // sabit numaradan farklıysa linke eklenir
    const customerLink = () => page() + suffix();
    let active = 0; // Tasarım sekmesinde fiyatlanan istek

    function render() {
        const quotes = list(), fresh = quotes.filter(q => q.status === 'Yeni').length;
        $('quote-count').textContent = fresh ? `${fresh} yeni` : '';
        $('quote-list').innerHTML = quotes.length ? quotes.map(q => `
            <div data-id="${Number(q.id)}" class="bg-[#161a23] border ${q.status === 'Yeni' ? 'border-amber-500/50' : 'border-[#262c3a]'} rounded-2xl p-3.5 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-white truncate">${esc(q.name)}</p>
                        <p class="text-[11px] text-slate-400 mt-0.5">${MODE[q.mode]} • ${esc(q.text)} • ${esc(q.size)}</p>
                        <p class="text-[11px] text-slate-500 mt-0.5">${[q.city, q.phone && '+' + q.phone, q.date].filter(Boolean).map(esc).join(' • ')}</p>
                    </div>
                    <span class="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg border ${BADGE[q.status] || BADGE.Yeni}">${esc(q.status)}</span>
                </div>
                ${q.note ? `<p class="text-[11px] text-slate-300 bg-[#0d0f14] rounded-xl px-3 py-2">${esc(q.note)}</p>` : ''}
                ${q.foto ? '<p class="text-[11px] text-cyan-400">Müşterinin fotoğrafı geldi, istekle birlikte açılır.</p>' : q.photo ? '<p class="text-[11px] text-amber-400">Müşteri kendi fotoğrafını veya görselini kullandı. O resim linkle gelmez, WhatsApp\'tan isteyin.</p>' : ''}
                ${q.price ? `<p class="text-xs text-slate-300">Verilen teklif: <strong class="text-emerald-400">${q.options ? q.options.map(o => `${esc(o.ad)} ${formatTL(o.fiyat)}`).join(' • ') : formatTL(q.price)}</strong></p>` : ''}
                <div class="flex flex-wrap justify-end gap-2">
                    <button data-q="delete" class="text-[11px] font-semibold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-lg">Sil</button>
                    ${q.status === 'Teklif Verildi' ? (q.options || [null]).map((o, i) => `<button data-q="order" data-o="${i}" class="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">${o ? `${esc(o.ad)}: Siparişe` : 'Siparişe'} Çevir</button>`).join('') : ''}
                    <button data-q="open" class="text-[11px] font-bold text-[#0d0f14] bg-amber-500 px-3 py-1.5 rounded-lg">${q.status === 'Siparişe Döndü' ? 'Tasarımı Aç' : 'Aç ve Fiyat Ver'}</button>
                </div>
            </div>`).join('') : '<div class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-4 text-center text-xs text-slate-400">Henüz teklif isteği yok. Müşteri sayfanızın linkini paylaşın.</div>';
        const ready = Boolean(appData.whatsapp);
        if (document.activeElement !== $('quote-phone')) $('quote-phone').value = '0' + (appData.whatsapp || Teklif.FIRMA).slice(2);
        $('quote-link-box').classList.toggle('hidden', !ready);
        if (!ready) $('quote-setup').open = true;
        bar();
    }
    function bar() {
        const q = find(active); if (!q) active = 0;
        $('ds-quote').classList.toggle('hidden', !q);
        if (q) $('ds-quote-name').textContent = `${q.name} için teklif`;
    }
    function receive(code) {
        const q = Teklif.unpack(code);
        if (!q) { showToast('Teklif linki okunamadı'); return; }
        const old = find(q.id);
        if (!old) { list().unshift({ ...q, date: localDate(), status: 'Yeni', price: 0 }); persistData(); }
        switchTab('dashboard'); showToast(old ? 'Bu istek zaten panelde' : `Yeni teklif isteği: ${q.name}`);
        $('quote-box').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    window.TeklifKutusu = { approve(token, price) { // müşteri linkten onayladı: siparişe döner. Dönen anahtar ortak kayda geçince onay silinir.
        const q = list().find(x => x.token === token || (x.options || []).some(o => o.token === token)); if (!q) return '';
        const pick = q.options && q.options.find(o => o.token === token);
        if (q.status !== 'Teklif Verildi' || (pick ? pick.fiyat : q.price) !== price) return q.status === 'Siparişe Döndü' ? `orders-${q.id}` : '';
        toOrder(q, pick, true); showToast(`${q.name} teklifi ONAYLADI${pick ? `: ${pick.ad}` : ''}`); if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]);
        return `orders-${q.id}`;
    }, fiyat: q => (q.options ? `${formatTL(Math.min(...q.options.map(o => o.fiyat)))} - ${formatTL(Math.max(...q.options.map(o => o.fiyat)))} arası` : formatTL(q.price)), add(q, foto) { // ortak kutudan gelen istek
        const old = find(q.id); if (old) { if (foto && !old.foto) { old.foto = true; persistData(); } return; }
        if (foto) q.foto = true;
        list().unshift({ ...q, date: localDate(new Date(q.id > 1.6e12 && q.id < Date.now() ? q.id : Date.now())), status: 'Yeni', price: 0 }); persistData();
        showToast(`Yeni teklif isteği: ${q.name}`); if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    } };
    function codeOf(text) { const m = String(text).match(/#(?:t|teklif)=([\w-]+)/); return m && m[1]; }
    function fromHash() {
        const code = codeOf(location.hash); if (!code) return;
        history.replaceState(null, '', location.pathname + location.search);
        receive(code);
    }

    function toOrder(q, pick, link) { // pick: müşterinin seçtiği paket, link: müşteri linkten onayladı. Numarası istekle aynıdır: iki telefon aynı anda çevirse de tek sipariş olur
        const total = pick ? pick.fiyat : q.price, paket = pick ? { ad: pick.ad, icerik: pick.icerik } : null;
        if (!appData.orders.some(o => o.id === q.id)) appData.orders.unshift({ id: q.id, customer: q.name, type: TYPE[q.mode], location: /sakarya|adapazar/i.test(q.city) ? 'Sakarya' : 'Düzce', size: `${q.size} • ${q.text}`, due: localDate(new Date(Date.now() + 3 * 86400000)), total, deposit: 0, status: 'Tasarım', alindi: localDate(),
            kapora: Hesap.kapora(total), maliyet: q.maliyet || 0, kdv: q.vat || '', ...(paket ? { paket } : {}), ...(link ? { onay: { tarih: localDate(), yazi: q.text || '', fiyat: total } } : {}),
            phone: q.phone || '', note: [paket && `Paket: ${paket.ad}${paket.icerik ? ` (${paket.icerik})` : ''}`, q.note].filter(Boolean).join('\n'), token: q.token || '', foto: Boolean(q.foto), design: { mode: q.mode, params: { ...q.params, ...q.cut } }, materials: q.materials || [] });
        q.status = 'Siparişe Döndü'; persistData();
    }
    $('quote-list').onclick = e => {
        const b = e.target.closest('[data-q]'); if (!b) return;
        const q = find(b.closest('[data-id]').dataset.id); if (!q) return;
        if (b.dataset.q === 'delete') return askConfirm('İsteği Sil', `"${q.name}" teklif isteği silinsin mi?`, 'Evet, Sil', () => { appData.quotes = list().filter(x => x.id !== q.id); persistData(); showToast('İstek silindi'); });
        if (b.dataset.q === 'open') { const done = q.status === 'Siparişe Döndü'; active = done ? 0 : q.id; switchTab('design'); openStudio(); Tasarim.set(q.mode, { ...q.params, ...q.cut }, q.name, {}); bar(); if (!done) showToast('Fiyatı kontrol edip teklifi gönderin'); loadPhoto(q); }
        if (b.dataset.q === 'order') {
            toOrder(q, q.options && q.options[Number(b.dataset.o)]); switchTab('orders'); showToast('Siparişlere eklendi');
        }
    };
    $('ds-quote-close').onclick = () => { active = 0; bar(); };
    function openQuote() { // gelen istek için veya doğrudan tasarımdan
        const q = find(active), now = Tasarim.get();
        $('quote-info').textContent = `${MODE[now.mode]} • ${now.text ? `"${now.text}" • ` : ''}${now.size}`;
        $('quote-name').value = q ? q.name : Tasarim.title(); $('quote-price').value = now.price; $('quote-vat').value = now.vat ? 'KDV dahil' : 'KDV hariç'; $('quote-note').value = q && q.options && q.offerNote || '';
        optionForm(q, now.mode);
        openModal('modal-quote');
    }
    $('ds-quote-send').onclick = $('ds-pdf').onclick = openQuote;
    // --- Üç seçenek: ortadaki asıl fiyattır, içerikler hatırlanır
    const PAKET = ['Ekonomik', 'Standart', 'Premium'], KAT = [0.85, 1, 1.3];
    const ICERIK = { isikli: ['Işıksız kasa, montaj dahil.', 'Tasarımdaki gibi, montaj dahil.', 'Yalnız yazısı ışıklı oyma yüz, montaj dahil.'], totem: ['Işıksız totem, temel ve montaj dahil.', 'Tasarımdaki gibi, temel ve montaj dahil.', 'Kumandalı ışıklı, temel ve montaj dahil.'], arac: ['Yalnız yazı ve logo.', 'Tasarımdaki gibi, uygulama dahil.', 'Tasarımdaki gibi, laminasyonlu, uygulama dahil.'], neon: ['Neon yazı ve adaptör. Montaj hariç.', 'Neon yazı, adaptör ve montaj dahil.', 'Neon yazı, kumandalı ışık ayarı ve montaj dahil.'], kutu: ['Işıksız harf, montaj dahil.', 'Tasarımdaki gibi, montaj dahil.', 'Işıklı paslanmaz krom harf, montaj dahil.'], folyo: ['Tek renk kesim folyo, montaj dahil.', 'Tasarımdaki gibi, montaj dahil.', 'Tasarımdaki gibi, laminasyonlu, montaj dahil.'] };
    const near = v => { const step = v >= 2000 ? 100 : 10; return Math.max(step, Math.round(v / step) * step); };
    function optionForm(q, mode) {
        const saved = q && q.options, texts = (appData.paketler || {})[mode] || ICERIK[mode], F = 'w-full mt-1 bg-[#0d0f14] border border-[#262c3a] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500', L = 'text-[11px] font-semibold text-slate-400';
        const old = i => saved && saved.find(o => o.ad === PAKET[i]);
        $('quote-options').innerHTML = PAKET.map((ad, i) => `<div class="bg-[#0d0f14] border border-[#262c3a] rounded-xl p-3 space-y-2"><p class="text-xs font-bold text-white">${ad}${i === 1 ? ' <span class="font-medium text-slate-400">(fiyatı yukarıda)</span>' : ''}</p>${i === 1 ? '' : `<div><label for="quote-p${i}" class="${L}">Fiyat (₺), boş bırakırsanız sunulmaz</label><input id="quote-p${i}" type="number" inputmode="numeric" min="1" step="1" class="${F}"></div>`}<div><label for="quote-t${i}" class="${L}">Neler dahil?</label><input id="quote-t${i}" maxlength="120" class="${F}"></div></div>`).join('');
        PAKET.forEach((ad, i) => { const o = old(i); $(`quote-t${i}`).value = o ? o.icerik : texts[i] || ''; if (i !== 1) { const p = $(`quote-p${i}`); p.value = o ? o.fiyat : ''; if (!saved) p.dataset.auto = '1'; p.oninput = () => delete p.dataset.auto; } });
        $('quote-multi').checked = saved ? true : q && q.status === 'Teklif Verildi' ? false : Boolean((appData.paketler || {}).acik); optionView();
    }
    function optionView() {
        const on = $('quote-multi').checked, base = Number($('quote-price').value);
        $('quote-options').classList.toggle('hidden', !on); $('quote-price-label').textContent = on ? 'Standart fiyatı (₺)' : 'Teklif fiyatı (₺)';
        for (const i of [0, 2]) { const p = $(`quote-p${i}`); p.disabled = !on; if (p.dataset.auto) p.value = base > 0 ? near(base * KAT[i]) : ''; } // elle yazılmadıysa öneri
    }
    $('quote-multi').onchange = $('quote-price').oninput = optionView;
    function options() { // [ad, icerik, fiyat]; hatalıysa null
        if (!$('quote-multi').checked) return [];
        const mid = Math.round(Number($('quote-price').value)), out = PAKET.map((ad, i) => ({ ad, icerik: $(`quote-t${i}`).value.trim(), fiyat: i === 1 ? mid : Math.round(Number($(`quote-p${i}`).value)) })).filter(o => o.fiyat > 0);
        const bad = out.find((o, i) => i && o.fiyat <= out[i - 1].fiyat); if (bad) { showToast(`${bad.ad} fiyatı bir alttakinden yüksek olmalı`); return null; }
        return out.length > 1 ? out : [];
    }
    function given(picks) { // formdaki teklif kaydedilir; istek yoksa (doğrudan tasarımdan) yeni kayıt açılır ki takip edilsin
        const now = Tasarim.get(), price = Math.round(Number($('quote-price').value)), name = $('quote-name').value.trim(), note = $('quote-note').value.trim(), vat = $('quote-vat').value;
        let q = find(active);
        if (!q) { q = { ...Teklif.clean({ id: Date.now(), mode: now.mode, params: {}, name, photo: now.photo }), date: localDate(), status: 'Yeni' }; list().unshift(q); active = q.id; }
        const token = q.token || Teklif.token(), old = q.options || [];
        if (picks.length) q.options = picks.map(o => ({ ...o, token: o.ad === 'Standart' ? token : (old.find(x => x.ad === o.ad) || {}).token || Teklif.token() })); else delete q.options;
        const multi = $('quote-multi').checked; appData.paketler = { ...appData.paketler, acik: multi, ...(multi ? { [now.mode]: PAKET.map((_, i) => $(`quote-t${i}`).value.trim()) } : {}) };
        Object.assign(q, { price, vat, maliyet: now.maliyet, offerNote: note, status: 'Teklif Verildi', offeredAt: localDate(), remindedAt: '', reminds: 0, token, mode: now.mode, params: now.params, cut: now.cut, materials: now.materials, size: now.size, text: now.text });
        persistData(); return { q, now, price, name, note, vat };
    }
    $('quote-form').onsubmit = e => {
        e.preventDefault();
        const picks = options(); if (!picks) return;
        const { q, now, price, name, note, vat } = given(picks);
        const live = Ortak.links(); // ortak kayıt yoksa link yalnız tasarımı gösterir, onay düğmesi olmaz
        const link = live ? `${page()}#s=${q.token}` : `${customerLink()}#t=${Teklif.pack({ id: q.id, mode: now.mode, params: now.params, name, size: now.size, text: now.text })}`;
        const text = [`Merhaba ${name}, ATLAS REKLAM'dan yazıyoruz.`, '', `${MODE[now.mode]}${now.mode === 'arac' ? '' : ' tabela'}${now.text ? ` "${now.text}"` : ''}, ${now.size}`, ...(picks.length ? [`*Seçenekleriniz* (${vat}):`, ...picks.map(o => `• *${o.ad}: ${formatTL(o.fiyat)}*${o.icerik ? ` ${o.icerik}` : ''}`)] : [`*Teklifimiz: ${formatTL(price)}* (${vat})`]), note, '', `${live ? picks.length ? 'Tasarımınızı görmek, seçmek ve onaylamak için' : 'Tasarımınızı görmek ve teklifi onaylamak için' : 'Tasarımınız'}: ${link}`].filter((l, i, a) => l || a[i - 1]).join('\n');
        active = 0; bar(); closeAllModals(); Teklif.go(Teklif.whatsapp(q.phone || '', text));
    };
    $('quote-pdf').onclick = async () => {
        if (!$('quote-form').reportValidity()) return;
        const image = Tasarim.snapshot(); if (!image) { showToast('Önizleme hazırlanıyor, birazdan tekrar deneyin'); return; }
        const picks = options(); if (!picks) return;
        const { q, now, price, name, note, vat } = given(picks), day = n => new Date(Date.now() + n * 86400000).toLocaleDateString('tr-TR'), firm = '0' + (appData.whatsapp || Teklif.FIRMA).slice(2);
        const blob = await teklifPdf({ no: `${localDate().replace(/-/g, '')}-${String(q ? q.id : Date.now()).slice(-4)}`, date: day(0), until: day(15), name, phone: q && q.phone ? '+' + q.phone : '', city: q ? q.city : '', image, label: MODE[now.mode], text: now.text, size: now.size, detail: now.detail, options: picks, price, vat: vat === 'KDV dahil', note, firm: firm.replace(/(\d{4})(\d{3})(\d{2})(\d{2})/, '$1 $2 $3 $4') });
        const file = new File([blob], `atlas-teklif-${localDate()}.pdf`, { type: 'application/pdf' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000); showToast('PDF indirildi');
    };
    $('quote-setup-form').onsubmit = e => {
        e.preventDefault();
        const p = Teklif.phone($('quote-phone').value);
        if (!p) { showToast('Numarayı 05xx xxx xx xx gibi yazın'); return; }
        appData.whatsapp = p; $('quote-phone').blur(); persistData(); showToast('Müşteri linkiniz hazır');
    };
    $('quote-copy').onclick = async () => { try { await navigator.clipboard.writeText(customerLink()); showToast('Link kopyalandı'); } catch (e) { prompt('Linki kopyalayın:', customerLink()); } };
    $('quote-share').onclick = async () => {
        if (!navigator.share) return $('quote-copy').click();
        try { await navigator.share({ title: 'ATLAS REKLAM', text: 'Tabelanızı kendiniz tasarlayın, fiyat teklifi alın:', url: customerLink() }); } catch (e) {}
    };
    $('quote-view').onclick = () => window.open(customerLink(), '_blank');
    $('quote-paste-form').onsubmit = e => { e.preventDefault(); const code = codeOf($('quote-paste').value); $('quote-paste').value = ''; if (code) receive(code); else showToast('Mesajdaki tasarım linkini yapıştırın'); };

    const old = window.renderAll; window.renderAll = () => { old(); render(); };
    addEventListener('load', fromHash); addEventListener('hashchange', fromHash);
})();
