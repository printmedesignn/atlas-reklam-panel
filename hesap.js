// Panel: kapora ve IBAN ayarı, iş başı kâr, Google yorumu isteme. appData.odeme kullanılır; bilgiler yalnız panelden girilir, bu dosyada durmaz.
(() => {
    const $ = id => document.getElementById(id), ORAN = 50;
    const ayar = () => ({ iban: '', ad: '', yorum: '', ...appData.odeme, oran: Number.isFinite(appData.odeme?.oran) ? appData.odeme.oran : ORAN });
    const kapora = total => Math.round((Number(total) || 0) * ayar().oran / 100);
    const spaced = s => s.replace(/(.{4})(?=.)/g, '$1 ');
    // Türk IBAN'ı: TR + 24 rakam ve kontrol hanesi. Bir rakam bile yanlışsa boş döner.
    function iban(raw) {
        const s = String(raw).replace(/\s/g, '').toUpperCase(); if (!/^TR\d{24}$/.test(s)) return '';
        let r = 0; for (const c of `${s.slice(4)}2927${s.slice(2, 4)}`) r = (r * 10 + Number(c)) % 97;
        return r === 1 ? s : '';
    }
    function yorumLinki(raw) {
        try { const u = new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`); return u.protocol === 'https:' && /(^|\.)(google\.com(\.tr)?|g\.page|goo\.gl|share\.google|g\.co)$/.test(u.hostname) ? u.href : ''; } catch (e) { return ''; }
    }
    $('pay-setup-form').onsubmit = e => {
        e.preventDefault();
        const no = $('set-iban').value.trim(), ad = $('set-holder').value.trim(), link = $('set-review').value.trim(), oran = Math.round(Number($('set-rate').value));
        const temiz = no && iban(no), yorum = link && yorumLinki(link);
        if (no && !temiz) { showToast('IBAN hatalı, rakamları kontrol edin'); $('set-iban').focus(); return; }
        if (temiz && !ad) { showToast('Hesap sahibinin adını yazın'); $('set-holder').focus(); return; }
        if (link && !yorum) { showToast('Google yorum linkini kontrol edin'); $('set-review').focus(); return; }
        document.activeElement?.blur(); appData.odeme = { iban: temiz, ad, oran, yorum }; persistData(); showToast('Ayarlar kaydedildi');
    };

    // --- İş başı kâr. Masraflar kasadaki giderlerdir (is: sipariş numarası), böylece tek yerde durur.
    const costs = o => (appData.transactions || []).filter(t => t.type === 'Gider' && Number(t.is) === Number(o.id));
    function kar(o) {
        const spent = costs(o).reduce((t, x) => t + (Number(x.amount) || 0), 0), guess = Number(o.maliyet) || 0; if (!spent && !guess) return null;
        const real = spent > 0 && (o.status === 'Teslim Edildi' || !guess), cost = real ? spent : Math.max(spent, guess); // iş bitmeden girilen masraf eksik olabilir
        const net = o.kdv === 'KDV dahil' ? Math.round(o.total / 1.2) : o.total;
        return { spent, guess, real, cost, net, profit: net - cost, rate: net ? Math.round((net - cost) / net * 100) : 0 };
    }
    const row = (a, b, cls = 'text-white') => `<div class="flex justify-between gap-3"><span class="text-slate-400">${a}</span><strong class="${cls} shrink-0">${b}</strong></div>`;
    let job = 0;
    function karKutusu(o) {
        job = o.id; const k = kar(o);
        $('job-costs').innerHTML = costs(o).map(t => `<div class="flex items-center justify-between gap-3"><span class="text-slate-300 min-w-0 truncate">${esc(t.ad || t.desc)}</span><span class="flex items-center gap-2 shrink-0"><strong class="text-rose-400">${formatTL(t.amount)}</strong><button type="button" data-uncost="${Number(t.id)}" aria-label="Masrafı sil" class="text-rose-400 bg-rose-500/10 px-2 py-1 rounded-lg">✕</button></span></div>`).join('')
            + (k ? (k.guess ? row(`Tahmini masraf${o.paket && o.paket.ad !== 'Standart' ? ' (tasarıma göre)' : ''}`, formatTL(k.guess), 'text-slate-300') : '') + (k.net !== o.total ? row('KDV\'siz tutar', formatTL(k.net)) : '') + row(k.real ? 'Kâr' : 'Tahmini kâr', `${formatTL(k.profit)} (%${k.rate})`, k.profit < 0 ? 'text-rose-400' : 'text-emerald-400') : '<p class="text-slate-400">Masraf girince bu işten kalan kâr burada çıkar.</p>');
    }
    function masrafEkle() { // dönen: eklenecek geçerli bir masraf vardı
        const o = (appData.orders || []).find(x => x.id === job), sum = Math.round(Number($('job-cost-sum').value) * 100) / 100, ad = $('job-cost-name').value.trim() || 'Masraf'; if (!o || !(sum > 0)) return false;
        appData.transactions.unshift({ id: Date.now(), type: 'Gider', category: 'İş masrafı', amount: sum, desc: `${o.customer}: ${ad}`, date: localDate(), is: o.id, ad });
        $('job-cost-name').value = $('job-cost-sum').value = ''; persistData(); karKutusu(o); return true;
    }
    $('job-cost-add').onclick = () => { if (masrafEkle()) showToast('Masraf kasaya da işlendi'); else { showToast('Tutarı yazın'); $('job-cost-sum').focus(); } };
    $('job-costs').onclick = e => {
        const b = e.target.closest('[data-uncost]'); if (!b) return;
        appData.transactions = appData.transactions.filter(t => String(t.id) !== b.dataset.uncost); persistData(); const o = appData.orders.find(x => x.id === job); if (o) karKutusu(o); showToast('Masraf silindi');
    };
    function karListesi() {
        const list = (appData.orders || []).map(o => ({ o, k: kar(o) })).filter(x => x.k), box = $('profit-box'), open = box.querySelector('details')?.open;
        box.classList.toggle('hidden', !list.length);
        box.innerHTML = list.length ? `<details ${open ? 'open' : ''} class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-3.5"><summary class="text-xs font-bold text-slate-200 cursor-pointer">İş başı kâr: <span class="text-emerald-400">${formatTL(list.reduce((t, x) => t + x.k.profit, 0))}</span> (${list.length} iş)</summary><div class="space-y-2.5 mt-3">${list.map(({ o, k }) => `<button data-job="${Number(o.id)}" class="w-full flex items-center justify-between gap-3 text-left"><span class="min-w-0"><span class="block text-xs font-bold text-white truncate">${esc(o.customer)}</span><span class="block text-[11px] text-slate-400">${formatTL(k.net)} iş, ${formatTL(k.cost)} masraf${k.real ? '' : ' (tahmini)'}</span></span><strong class="shrink-0 text-xs ${k.profit < 0 ? 'text-rose-400' : 'text-emerald-400'}">${formatTL(k.profit)}</strong></button>`).join('')}</div></details>` : '';
    }

    // --- Teslim edilen işten Google yorumu istenir
    function yorumIste(id) {
        const o = (appData.orders || []).find(x => x.id === Number(id)); if (!o) return;
        if (!ayar().yorum) { switchTab('dashboard'); $('quote-setup').open = false; $('pay-setup').open = true; $('pay-setup').scrollIntoView({ block: 'center' }); showToast('Önce Google yorum linkinizi yazın'); return; }
        o.yorumAt = localDate(); persistData();
        Teklif.go(Teklif.whatsapp(o.phone || '', `Merhaba ${o.customer}, tabelanız hayırlı olsun! Bizi tercih ettiğiniz için teşekkür ederiz. Bir dakikanızı ayırıp Google'da yorum yazarsanız çok seviniriz:\n${ayar().yorum}\n\nATLAS REKLAM`));
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-review]'); if (b) yorumIste(b.dataset.review); });

    function kaporaIste(o) {
        const a = ayar(), left = Math.max(0, o.kapora - o.deposit);
        Teklif.go(Teklif.whatsapp(o.phone || '', [`Merhaba ${o.customer}, siparişinize başlamak için ${formatTL(left)} kapora rica ediyoruz.`, a.iban && `\nIBAN: ${spaced(a.iban)}\nAlıcı: ${a.ad}`, '\nATLAS REKLAM'].filter(Boolean).join('\n')));
    }
    function render() {
        const a = ayar(), missing = [!a.iban && 'IBAN', !a.yorum && 'yorum linki'].filter(Boolean);
        for (const [id, v] of [['set-iban', spaced(a.iban)], ['set-holder', a.ad], ['set-rate', a.oran], ['set-review', a.yorum]]) if (!$('pay-setup').contains(document.activeElement)) $(id).value = v;
        $('pay-setup-missing').textContent = missing.length ? `${missing.join(' ve ')} yazılmadı` : '';
        karListesi();
    }
    window.Hesap = { kar, ayar, kapora, karKutusu, masrafEkle, kaporaIste, iban };
    const old = window.renderAll; window.renderAll = () => { old(); render(); }; render();
})();
