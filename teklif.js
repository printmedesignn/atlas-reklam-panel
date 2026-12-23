// Panel tarafı: müşteri sayfasından gelen teklif istekleri. appData.quotes ve appData.whatsapp kullanılır.
(() => {
    const $ = id => document.getElementById(id), MODE = { neon: 'Neon', kutu: 'Kutu Harf', folyo: 'Folyo' }, TYPE = { neon: 'Neon LED', kutu: 'Kutu Harf', folyo: 'Giydirme' };
    const BADGE = { 'Yeni': 'bg-amber-500/15 text-amber-400 border-amber-500/40', 'Teklif Verildi': 'bg-cyan-500/15 text-cyan-400 border-cyan-500/40', 'Siparişe Döndü': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' };
    const list = () => (Array.isArray(appData.quotes) ? appData.quotes : (appData.quotes = []));
    const find = id => list().find(q => q.id === Number(id));
    const page = () => new URL('./musteri.html', location.href.split('#')[0]).href;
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
                ${q.photo ? '<p class="text-[11px] text-amber-400">Müşteri kendi fotoğrafını veya görselini kullandı. O resim linkle gelmez, WhatsApp\'tan isteyin.</p>' : ''}
                ${q.price ? `<p class="text-xs text-slate-300">Verilen teklif: <strong class="text-emerald-400">${formatTL(q.price)}</strong></p>` : ''}
                <div class="flex flex-wrap justify-end gap-2">
                    <button data-q="delete" class="text-[11px] font-semibold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-lg">Sil</button>
                    ${q.status === 'Teklif Verildi' ? '<button data-q="order" class="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">Siparişe Çevir</button>' : ''}
                    <button data-q="open" class="text-[11px] font-bold text-[#0d0f14] bg-amber-500 px-3 py-1.5 rounded-lg">Aç ve Fiyat Ver</button>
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
    function codeOf(text) { const m = String(text).match(/#(?:t|teklif)=([\w-]+)/); return m && m[1]; }
    function fromHash() {
        const code = codeOf(location.hash); if (!code) return;
        history.replaceState(null, '', location.pathname + location.search);
        receive(code);
    }

    $('quote-list').onclick = e => {
        const b = e.target.closest('[data-q]'); if (!b) return;
        const q = find(b.closest('[data-id]').dataset.id); if (!q) return;
        if (b.dataset.q === 'delete') return askConfirm('İsteği Sil', `"${q.name}" teklif isteği silinsin mi?`, 'Evet, Sil', () => { appData.quotes = list().filter(x => x.id !== q.id); persistData(); showToast('İstek silindi'); });
        if (b.dataset.q === 'open') { active = q.id; switchTab('design'); openStudio(); Tasarim.set(q.mode, q.params, q.name); bar(); showToast('Fiyatı kontrol edip teklifi gönderin'); }
        if (b.dataset.q === 'order') {
            appData.orders.unshift({ id: Date.now(), customer: q.name, type: TYPE[q.mode], location: /sakarya|adapazar/i.test(q.city) ? 'Sakarya' : 'Düzce', size: `${q.size} • ${q.text}`, due: localDate(new Date(Date.now() + 3 * 86400000)), total: q.price, deposit: 0, status: 'Tasarım' });
            q.status = 'Siparişe Döndü'; persistData(); switchTab('orders'); showToast('Siparişlere eklendi');
        }
    };
    $('ds-quote-close').onclick = () => { active = 0; bar(); };
    $('ds-quote-send').onclick = () => {
        const q = find(active), now = Tasarim.get(); if (!q) return;
        $('quote-info').textContent = `${q.name} • ${MODE[now.mode]} • ${now.size}`;
        $('quote-price').value = now.price; $('quote-vat').value = now.vat ? 'KDV dahil' : 'KDV hariç'; $('quote-note').value = '';
        openModal('modal-quote');
    };
    $('quote-form').onsubmit = e => {
        e.preventDefault();
        const q = find(active), price = Math.round(Number($('quote-price').value)), now = Tasarim.get(), note = $('quote-note').value.trim();
        if (!q || !(price > 0)) return;
        const link = `${customerLink()}#t=${Teklif.pack({ id: q.id, mode: now.mode, params: now.params, name: q.name, size: now.size, text: now.text })}`;
        const text = [`Merhaba ${q.name}, ATLAS REKLAM'dan yazıyoruz.`, '', `${MODE[now.mode]} tabela${now.text ? ` "${now.text}"` : ''}, ${now.size}`, `*Teklifimiz: ${formatTL(price)}* (${$('quote-vat').value})`, note, '', `Tasarımınız: ${link}`].filter((l, i, a) => l || a[i - 1]).join('\n');
        Object.assign(q, { price, status: 'Teklif Verildi', mode: now.mode, params: now.params, size: now.size, text: now.text });
        active = 0; closeAllModals(); persistData(); Teklif.go(Teklif.whatsapp(q.phone, text));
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
