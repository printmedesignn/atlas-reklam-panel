// Panel: teklif hatırlatma, alacaklar, montaj takvimi, malzeme listesi, sipariş ayrıntısı ve müşteri takip linki.
(() => {
    const $ = id => document.getElementById(id), DAY = 86400000, WAIT = 3; // kaç gün ses çıkmazsa hatırlatılır
    const CARD = 'bg-[#161a23] border border-[#262c3a] rounded-2xl p-3.5', BTN = 'text-[11px] font-semibold px-3 py-1.5 rounded-lg border';
    const GREEN = `${BTN} text-emerald-400 bg-emerald-500/10 border-emerald-500/30`, CYAN = `${BTN} text-cyan-400 bg-cyan-500/10 border-cyan-500/30`, GREY = `${BTN} text-slate-300 bg-[#0d0f14] border-[#262c3a]`;
    const at = iso => new Date(`${iso}T00:00:00`).getTime(), days = iso => Math.round((at(localDate()) - at(iso)) / DAY) || 0;
    const orders = () => appData.orders || [], byId = id => orders().find(o => String(o.id) === String(id)), page = () => new URL('./', location.href.split('#')[0]).href;
    const map = a => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`;
    const nice = iso => { const d = -days(iso); return d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : new Date(at(iso)).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }); };
    const left = o => Math.max(0, o.total - o.deposit);
    const show = (id, html) => { $(id).classList.toggle('hidden', !html); $(id).innerHTML = html; };
    const head = (t, n) => `<div class="flex items-center justify-between"><h2 class="text-xs font-bold uppercase tracking-wider text-slate-400">${t}</h2><span class="text-[11px] font-bold text-amber-400">${n}</span></div>`;

    // --- Cevap bekleyen teklifler
    const waiting = () => (appData.quotes || []).filter(q => q.status === 'Teklif Verildi').map(q => ({ q, n: days(q.offeredAt || q.date), since: days(q.remindedAt || q.offeredAt || q.date) })).filter(x => x.since >= WAIT).sort((a, b) => b.n - a.n);
    function follow() {
        const list = waiting();
        show('follow-box', list.length ? head('Cevap bekleyen teklifler', list.length) + list.map(({ q, n }) => `
            <div class="${CARD} space-y-2.5"><div><p class="text-sm font-bold text-white truncate">${esc(q.name)}</p><p class="text-[11px] text-slate-400 mt-0.5">${n} gün önce ${TeklifKutusu.fiyat(q)} teklif verdiniz${q.reminds ? ` • ${Number(q.reminds)} kez hatırlatıldı` : ''}</p></div>
            <div class="flex justify-end gap-2"><button data-lost="${Number(q.id)}" class="${GREY}">Olmadı</button><button data-remind="${Number(q.id)}" class="${GREEN}">WhatsApp'tan Hatırlat</button></div></div>`).join('') : '');
    }
    // --- Montaj takvimi
    function calendar() {
        const open = orders().filter(o => o.status !== 'Teslim Edildi'), list = open.filter(o => o.mount).sort((a, b) => a.mount.localeCompare(b.mount)), none = open.filter(o => !o.mount && o.status === 'Hazır/Montaj');
        show('mount-box', list.length || none.length ? head('Montaj takvimi', list.length ? `${list.length} iş` : '') + list.map((o, i) => `
            ${i && list[i - 1].mount === o.mount ? '' : `<p class="text-xs font-bold ${days(o.mount) > 0 ? 'text-rose-400' : 'text-slate-200'} pt-1">${days(o.mount) > 0 ? `Günü geçti: ${nice(o.mount)}` : nice(o.mount)}</p>`}
            <div class="${CARD} flex items-center justify-between gap-3"><button data-job="${Number(o.id)}" class="min-w-0 text-left"><p class="text-sm font-bold text-white truncate">${esc(o.customer)}</p><p class="text-[11px] text-slate-400 mt-0.5">${esc(o.type)} • ${esc(o.address || o.location)}</p></button>
            <div class="flex gap-2 shrink-0">${o.phone ? `<a href="tel:+${esc(o.phone)}" class="${GREEN}">Ara</a>` : ''}${o.address ? `<a href="${esc(map(o.address))}" target="_blank" rel="noopener" class="${CYAN}">Harita</a>` : ''}</div></div>`).join('')
            + (none.length ? `<div class="${CARD} text-[11px] text-slate-400">Montaj günü verilmeyen hazır işler: ${none.map(o => `<button data-job="${Number(o.id)}" class="font-bold text-amber-400 underline">${esc(o.customer)}</button>`).join(', ')}</div>` : '') : '');
    }
    // --- Alacaklar
    function debts() {
        const list = orders().filter(o => left(o) > 0).sort((a, b) => (b.status === 'Teslim Edildi') - (a.status === 'Teslim Edildi') || String(a.due).localeCompare(String(b.due)));
        show('debt-box', list.length ? head('Alacaklar', formatTL(list.reduce((t, o) => t + left(o), 0))) + list.map(o => {
            const n = days(o.due), done = o.status === 'Teslim Edildi';
            return `<div class="${CARD} ${done ? 'border-rose-500/40' : ''} space-y-2.5"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-sm font-bold text-white truncate">${esc(o.customer)}</p><p class="text-[11px] ${done ? 'text-rose-400' : 'text-slate-400'} mt-0.5">${done ? `İş teslim edildi${n > 0 ? `, ${n} gündür bekliyor` : ''}` : `İş sürüyor: ${esc(o.status)}`}</p></div><span class="shrink-0 text-sm font-extrabold text-cyan-400">${formatTL(left(o))}</span></div>
            <div class="flex justify-end gap-2"><button data-debt="${Number(o.id)}" class="${GREEN}">Hatırlat</button><button data-pay="${Number(o.id)}" class="${CYAN}">Ödeme Al</button></div></div>`;
        }).join('') : '');
    }
    // --- Malzeme: üretimi bitmemiş, tasarımı belli siparişlerin toplamı
    function needs() {
        const open = orders().filter(o => ['Tasarım', 'Sakarya Üretim'].includes(o.status)), sum = new Map(); let without = 0;
        for (const o of open) { if (!Array.isArray(o.materials) || !o.materials.length) { without++; continue; } for (const m of o.materials) { const k = `${m.label}|${m.unit}`; sum.set(k, (sum.get(k) || 0) + (Number(m.qty) || 0)); } }
        const nf = v => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(Math.ceil(v * 10 - 1e-6) / 10);
        return { rows: [...sum].map(([k, v]) => [k.split('|')[0], `${nf(v)} ${k.split('|')[1]}`]).sort((a, b) => a[0].localeCompare(b[0], 'tr')), without, count: open.length - without };
    }
    function materials() {
        const { rows, without, count } = needs();
        show('material-box', rows.length || without ? `<details class="${CARD}"><summary class="text-xs font-bold text-slate-200 cursor-pointer">Malzeme listesi${count ? ` (${count} iş)` : ''}</summary><div class="space-y-2 mt-3 text-xs">
            ${rows.map(([a, b]) => `<div class="flex justify-between gap-3"><span class="text-slate-400">${esc(a)}</span><strong class="text-white shrink-0">${esc(b)}</strong></div>`).join('')}
            ${rows.length ? '<p class="text-[11px] text-slate-500">Yaklaşık ihtiyaç, fire payı içinde. Almadan önce kontrol edin.</p><button data-materials class="w-full bg-emerald-500 text-[#0d0f14] text-xs font-bold py-2.5 rounded-xl">WhatsApp\'tan Gönder</button>' : ''}
            ${without ? `<p class="text-[11px] text-amber-400">${without} siparişin tasarımı olmadığı için malzemesi listede yok.</p>` : ''}</div></details>` : '');
    }

    // --- Sipariş ayrıntısı
    let job = 0;
    window.openJob = id => {
        const o = byId(id); if (!o) return; job = o.id;
        $('job-title').textContent = o.customer; $('job-info').textContent = `${o.type} • ${o.size}`;
        $('job-phone').value = o.phone ? (o.phone.startsWith('90') ? '0' + o.phone.slice(2) : '+' + o.phone) : ''; $('job-mount').value = o.mount || ''; $('job-due').value = o.due || ''; $('job-address').value = o.address || ''; $('job-note').value = o.note || '';
        $('job-kapora').value = o.kapora || ''; $('job-cost-name').value = $('job-cost-sum').value = ''; Hesap.karKutusu(o);
        $('job-ok').classList.toggle('hidden', !o.onay); $('job-ok').textContent = o.onay ? `Müşteri linkten onayladı: ${o.onay.tarih}${o.onay.yazi ? `, yazı "${o.onay.yazi}"` : ''}${o.paket ? `, ${o.paket.ad}` : ''}, ${formatTL(o.onay.fiyat)}` : '';
        $('job-design').classList.toggle('hidden', !o.design); $('job-map').classList.toggle('hidden', !o.address);
        openModal('modal-job');
    };
    function saveJob() {
        const o = byId(job); if (!o) return null;
        const raw = $('job-phone').value.trim(), phone = Teklif.phone(raw); if (raw && !phone) { showToast('Telefonu 05xx xxx xx xx gibi yazın'); return null; }
        Object.assign(o, { phone, mount: $('job-mount').value, due: $('job-due').value || o.due, address: $('job-address').value.trim(), note: $('job-note').value.trim(), kapora: Math.max(0, Math.round(Number($('job-kapora').value)) || 0) });
        persistData(); return o;
    }
    $('job-form').onsubmit = e => { e.preventDefault(); if (saveJob()) { Hesap.masrafEkle(); closeAllModals(); showToast('Sipariş kaydedildi'); } };
    $('job-ask').onclick = () => { const o = saveJob(); if (!o) return; if (!(o.kapora > o.deposit)) { showToast(o.kapora ? 'Kapora zaten alınmış' : 'Önce kapora tutarını yazın'); return; } closeAllModals(); Hesap.kaporaIste(o); };
    $('job-map').onclick = () => window.open(map($('job-address').value.trim()), '_blank');
    $('job-design').onclick = () => { const o = byId(job); if (!o || !o.design) return; closeAllModals(); switchTab('design'); openStudio(); Tasarim.set(o.design.mode, o.design.params, o.customer, {}); loadPhoto(o); };
    $('job-track').onclick = () => {
        if (!Ortak.links()) { showToast('Önce ortak kayda giriş yapın ve güvenlik kuralını güncelleyin'); return; }
        const o = saveJob(); if (!o) return;
        if (!o.token) { o.token = Teklif.token(); persistData(); }
        closeAllModals(); Teklif.go(Teklif.whatsapp(o.phone || '', `Merhaba ${o.customer}, tabelanızın durumunu bu linkten takip edebilirsiniz:\n${page()}#s=${o.token}\n\nATLAS REKLAM`));
    };
    // İsteğe eklenen fotoğraf ortak kayıttan alınıp tasarıma yerleştirilir.
    window.loadPhoto = async x => {
        if (!x.foto) return; showToast('Müşterinin fotoğrafı yükleniyor…');
        const p = await Ortak.photo(x.id); if (!p) { showToast(p === null ? 'Fotoğraf bulunamadı' : 'Fotoğraf yüklenemedi, interneti kontrol edin'); return; }
        const d = x.design || x; await Tasarim.set(d.mode, d.params, x.customer || x.name, p);
    };

    document.addEventListener('click', e => {
        const b = e.target.closest('[data-remind],[data-lost],[data-debt],[data-pay],[data-job],[data-materials]'); if (!b) return;
        const d = b.dataset, q = (appData.quotes || []).find(x => String(x.id) === (d.remind || d.lost));
        if (d.job) return openJob(d.job);
        if (d.pay) return openPaymentModal(Number(d.pay));
        if (d.debt) { const o = byId(d.debt); return Teklif.go(Teklif.whatsapp(o.phone || '', `Merhaba ${o.customer}, ATLAS REKLAM'dan yazıyoruz. ${o.type} işinizin kalan ödemesi ${formatTL(left(o))}. Müsait olduğunuzda iletebilir misiniz? Teşekkür ederiz.`)); }
        if ('materials' in d) return Teklif.go(Teklif.whatsapp('', ['Malzeme listesi:', ...needs().rows.map(([a, v]) => `- ${a}: ${v}`)].join('\n')));
        if (d.lost && q) return askConfirm('Teklif Olmadı', `"${q.name}" için verdiğiniz teklif kapatılsın mı? Müşteri artık linkten onaylayamaz.`, 'Evet, Kapat', () => { q.status = 'Olmadı'; persistData(); showToast('Teklif kapatıldı'); });
        if (d.remind && q) {
            const link = q.token && Ortak.links() ? `\n\nTeklifiniz: ${page()}#s=${q.token}` : '';
            q.remindedAt = localDate(); q.reminds = (q.reminds || 0) + 1; persistData();
            Teklif.go(Teklif.whatsapp(q.phone || '', `Merhaba ${q.name}, ATLAS REKLAM'dan yazıyoruz. Tabelanız için ${TeklifKutusu.fiyat(q)} teklif vermiştik. Karar verebildiniz mi, sormak istediğiniz bir şey var mı?${link}`));
        }
    });
    const all = () => { follow(); calendar(); debts(); materials(); };
    const old = window.renderAll; window.renderAll = () => { old(); all(); }; all();
})();
