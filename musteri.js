// Müşteri sayfası: örnekler, tasarım ve WhatsApp ile teklif isteği. Fiyat hesabı burada görünmez.

// tasarim.js'in beklediği ortak işlevler (panelin kayıtlarına dokunmaz)
const appData = {};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatTL = v => new Intl.NumberFormat('tr-TR').format(v) + ' ₺';
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(showToast.t); showToast.t = setTimeout(() => el.classList.add('hidden'), 2800);
}

const ORNEKLER = [
    { id: 'kahve', ad: 'Kahve neonu', mode: 'neon', params: { text: 'Kahve Molası', font: 'Pacifico', light: 'Sıcak Beyaz', width: 160, view: 260 } },
    { id: 'moda', ad: 'Işıklı krom harf', mode: 'kutu', params: { text: 'MODA', material: 'Krom', lit: 'Arkadan Işıklı' } },
    { id: 'guzellik', ad: 'Güzellik salonu', mode: 'neon', params: { text: 'Güzelsin', font: 'Great Vibes', light: 'Pembe', bg: 'Yeşil Bitki', plate: 'Pleksisiz', width: 150 } },
    { id: 'kafe', ad: 'Altın kutu harf', mode: 'kutu', params: { text: 'KAFE', font: 'Playfair Display', material: 'Altın Krom', lit: 'Işıksız', mount: 'Doğrudan Duvara', bg: 'Tenteli Kafe', ambient: 'Aydınlık' } },
    { id: 'indirim', ad: 'Delikli folyo', mode: 'folyo', params: { text: 'İNDİRİM', font: 'Anton', angle: -14 } },
    { id: 'burger', ad: 'Burger neonu', mode: 'neon', params: { text: 'Burger', font: 'Righteous', style: 'Kontur (çift hat)', light: 'Kırmızı', bg: 'Beton', width: 140 } },
    { id: 'market', ad: 'Önden ışıklı harf', mode: 'kutu', params: { text: 'MARKET', material: 'Normal (boyalı)', paint: 'Kırmızı', lit: 'Önden Işıklı', mount: 'Taşıyıcı Kasa', bg: 'Taş Cephe' } },
    { id: 'klinik', ad: 'Buzlu cam folyo', mode: 'folyo', params: { text: 'DİŞ KLİNİĞİ', film: 'Buzlu (Kumlama)', cover: 'Orta Şerit', ink: 'Lacivert', ambient: 'Loş', angle: 12 } }
];

// Gerçek iş fotoğrafları: resmi isler/ klasörüne koyup buraya ekleyin. Liste boşken bölüm görünmez.
const ISLER = [
    { resim: 'be-your-best.jpg', ad: 'Be Your Best', yer: 'Neon tabela • Kadın spor salonu' },
    { resim: 'strong-body.jpg', ad: 'Strong Body Strong Mind', yer: 'Neon tabela • Kadın spor salonu' },
    { resim: 'keep-going.jpg', ad: 'Keep Going', yer: 'Neon tabela • Kadın spor salonu' },
    { resim: 'breath-move-glow.jpg', ad: 'Breath Move Glow', yer: 'Neon tabela • Kadın spor salonu' },
    { resim: 'break-through-tam.jpg', ad: 'Break Through Your Limits', yer: 'Neon tabela • Kadın spor salonu' },
    { resim: 'strong-women.jpg', ad: 'Strong Women', yer: 'Neon tabela • Kadın spor salonu' },
];

function baslat() {
    const $ = id => document.getElementById(id), KEY = 'atlas_musteri';
    let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    const keep = extra => { kept = { ...kept, ...extra }; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) {} };
    const hash = new URLSearchParams(location.hash.slice(1)), code = hash.get('t'), linkNumber = new URLSearchParams(location.search).get('w') || hash.get('w');
    addEventListener('hashchange', () => location.reload()); // sayfa açıkken yeni linke dokunulursa
    let owner = ''; try { owner = JSON.parse(localStorage.getItem('atlas_reklam_v1')).whatsapp || ''; } catch (e) {} // panelin sahibi kendi telefonunda deniyorsa

    // İşletme sahibi kendi telefonunda bir istek linkine dokunursa panel açılır.
    if (code) {
        if (owner) { location.replace('./panel#teklif=' + code); return; }
    }
    const number = Teklif.phone(linkNumber) || Teklif.FIRMA; // panelde başka numara yazılıysa linkte gelir

    $('mu-gallery').innerHTML = ORNEKLER.map(o => `<button data-sample="${o.id}" class="snap-start shrink-0 w-44 text-left bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./galeri/${o.id}.jpg" alt="" width="480" height="360" loading="lazy" class="w-full aspect-[4/3] object-cover"><span class="block px-3 py-2.5 text-xs font-bold text-slate-100">${o.ad}</span></button>`).join('');
    $('mu-works').classList.toggle('hidden', !ISLER.length);
    $('mu-works-list').innerHTML = ISLER.map(i => `<figure class="snap-start shrink-0 w-64 bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./isler/${esc(i.resim)}" alt="${esc(i.ad)}" loading="lazy" width="800" height="800" class="w-full aspect-square object-cover"><figcaption class="px-3 py-2.5 text-xs font-bold text-slate-100">${esc(i.ad)}<span class="block text-[11px] font-medium text-slate-400 mt-0.5">${esc(i.yer)}</span></figcaption></figure>`).join('');
    $('mu-gallery').onclick = e => {
        const b = e.target.closest('[data-sample]'); if (!b) return;
        const o = ORNEKLER.find(x => x.id === b.dataset.sample);
        Tasarim.set(o.mode, o.params);
        $('mu-studio').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        showToast('Şimdi kendi yazınızı yazın');
    };

    if (hash.has('s')) return status(hash.get('s'), number);

    const shared = Teklif.unpack(code);
    if (shared) { Tasarim.set(shared.mode, shared.params); $('mu-intro').innerHTML = `<h1 class="text-2xl font-extrabold text-white leading-tight">Tabela tasarımınız</h1><p class="text-sm text-slate-400 mt-1.5">İsterseniz değiştirip yeniden teklif alabilirsiniz.</p>`; }
    openStudio();
    if (shared) requestAnimationFrame(() => $('mu-studio').scrollIntoView());

    const dialog = $('mu-dialog'), fail = msg => { $('mu-error').textContent = msg; $('mu-error').classList.toggle('hidden', !msg); };
    $('mu-ask').onclick = () => {
        const d = Tasarim.get();
        if (d.mode !== 'folyo' && !d.text) { showToast('Önce tabelanın yazısını yazın'); return; }
        $('mu-summary').textContent = [d.label, d.text && `"${d.text}"`, d.size].filter(Boolean).join(' • ');
        $('mu-photo').classList.toggle('hidden', !d.photo); fail('');
        ['name', 'phone', 'city'].forEach(k => { if (!$('mu-' + k).value) $('mu-' + k).value = kept[k] || ''; });
        dialog.showModal();
    };
    $('mu-close').onclick = () => dialog.close();
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    $('mu-form').onsubmit = async e => {
        e.preventDefault();
        const d = Tasarim.get(), name = $('mu-name').value.trim(), raw = $('mu-phone').value.trim(), city = $('mu-city').value.trim(), note = $('mu-note').value.trim();
        if (!name) return fail('Adınızı yazın.');
        if (raw.replace(/\D/g, '').length < 7) return fail('Telefon numaranız eksik görünüyor, kontrol edin.'); // farklı yazımlar engellenmez, mesajda aynen gider
        fail(''); keep({ name, phone: raw, city });
        const q = { id: Date.now(), mode: d.mode, params: d.params, name, phone: Teklif.phone(raw), city, note, size: d.size, text: d.text, photo: d.photo };
        // Resim büyüktür: gitmesi beklenir. Gitmezse müşteriden sohbete eklemesi istenir.
        const button = $('mu-send'), images = d.photo ? Tasarim.images() : {}; let sent = '';
        button.disabled = true; button.textContent = d.photo ? 'Resminiz gönderiliyor…' : 'Gönderiliyor…';
        const drop = Teklif.drop(q, images); if (d.photo) sent = await Promise.race([drop, new Promise(r => setTimeout(r, 20000, ''))]);
        button.disabled = false; button.textContent = 'WhatsApp ile Gönder';
        const PHOTO_LINE = d.photo && (sent === 'foto' ? 'Kendi resmimi de tasarıma ekledim.' : 'Kendi resmimi bu sohbete ekleyeceğim.');
        const link = `${location.origin}${location.pathname}${number === Teklif.FIRMA ? '' : `?w=${number}`}#t=${Teklif.pack(q)}`;
        const text = ['Merhaba, fiyat teklifi almak istiyorum.', '', `*Ad:* ${name}`, `*Telefon:* ${raw}`, city ? `*Yer:* ${city}` : null, `*Tabela:* ${d.label}${d.text ? ` "${d.text}"` : ''}`, `*Ölçü:* ${d.size}`, `*Detay:* ${d.detail}`, note ? `*Not:* ${note}` : null, PHOTO_LINE, '', `Tasarım: ${link}`].filter(l => typeof l === 'string').join('\n');
        dialog.close(); showToast(d.photo && sent !== 'foto' ? 'Resminizi de WhatsApp sohbetine ekleyin' : 'WhatsApp açılıyor, mesajı gönderin'); Teklif.go(Teklif.whatsapp(number, text));
    };
}

// Gizli linkle açılan sayfa: müşteri teklifini görüp onaylar, sonra aynı linkten siparişini izler.
async function status(token, number) {
    const $ = id => document.getElementById(id), box = $('mu-status'), CARD = 'bg-[#161a23] border border-[#262c3a] rounded-2xl p-4';
    const URUN = { neon: 'Neon tabela', kutu: 'Kutu harf', folyo: 'Cam folyo' }, ADIM = [['Tasarım', 'Tasarım hazırlanıyor'], ['Sakarya Üretim', 'Üretimde'], ['Hazır/Montaj', 'Montaja hazır'], ['Teslim Edildi', 'Teslim edildi']];
    const day = v => new Date(typeof v === 'number' ? v : `${v}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const talk = text => `<a href="${esc(Teklif.whatsapp(number, text))}" target="_blank" rel="noopener" class="block w-full text-center bg-[#0d0f14] border border-emerald-500/40 text-emerald-400 text-sm font-bold py-3 rounded-xl">WhatsApp'tan Yazın</a>`;
    ['mu-intro', 'mu-samples', 'mu-bar', 'ds-modes', 'ds-controls', 'ds-help'].forEach(id => $(id).classList.add('hidden'));
    box.classList.remove('hidden');
    let shown = '', design = '';
    async function load() {
        const x = await Teklif.follow(token || '');
        if (x === undefined) { if (!shown) { box.innerHTML = `<div class="${CARD} space-y-3 text-center"><p class="text-sm text-slate-300">Bağlantı kurulamadı, interneti kontrol edin.</p><button id="st-again" class="w-full bg-amber-500 text-[#0d0f14] text-sm font-bold py-3 rounded-xl">Tekrar Dene</button></div>`; $('st-again').onclick = load; $('mu-studio').classList.add('hidden'); } return; }
        const now = JSON.stringify(x); if (now === shown) return; shown = now;
        const q = x && Teklif.unpack(x.kod); $('mu-studio').classList.toggle('hidden', !q);
        if (!x) box.innerHTML = `<div class="${CARD} space-y-3"><h1 class="text-xl font-extrabold text-white">Bu link artık geçerli değil</h1><p class="text-sm text-slate-400">Güncel bilgi için bize yazabilirsiniz.</p>${talk('Merhaba, linkim açılmıyor. Yardımcı olur musunuz?')}</div>`;
        else if (x.tur === 'teklif') offer(x); else order(x);
        if (q && x.kod !== design) { design = x.kod; if (q.params.bg === 'Kendi fotoğrafım') delete q.params.bg; /* fotoğraf linkte yok, örnek duvar gösterilir */ Tasarim.set(q.mode, q.params); openStudio(); }
    }
    function offer(x) {
        const late = Date.now() > x.son, money = formatTL(x.fiyat);
        box.innerHTML = `<div><p class="text-sm text-slate-400">Merhaba ${esc(x.ad)},</p><h1 class="text-2xl font-extrabold text-white leading-tight">Teklifiniz hazır</h1></div>
            <div class="${CARD} space-y-3"><p class="text-sm text-slate-300">${esc(URUN[x.tur2] || 'Tabela')}${x.yazi ? ` "${esc(x.yazi)}"` : ''}, ${esc(x.olcu)}</p><p><span class="text-3xl font-extrabold text-amber-400">${money}</span> <span class="text-xs text-slate-400">${esc(x.kdv)}</span></p>
            ${x.not ? `<p class="text-sm text-slate-300">${esc(x.not)}</p>` : ''}<p class="text-xs text-slate-400">${late ? 'Bu teklifin süresi doldu, yenisi için bize yazın.' : `${day(x.son - 1)} gününe kadar geçerli`}</p>
            ${late ? '' : '<button id="st-ok" class="w-full bg-emerald-500 text-[#0d0f14] text-base font-extrabold py-3.5 rounded-xl">Teklifi Onayla</button>'}<p id="st-msg" role="alert" class="hidden text-xs font-semibold text-rose-400"></p>${talk(`Merhaba, ${x.yazi ? `"${x.yazi}" ` : ''}teklifim hakkında bir sorum var.`)}</div>`;
        const b = $('st-ok'); if (!b) return; let sure = false;
        b.onclick = async () => {
            if (!sure) { sure = true; b.textContent = `${money} (${x.kdv}), onaylıyorum`; return; }
            b.disabled = true; b.textContent = 'Gönderiliyor…';
            if (await Teklif.approve(token, x.fiyat)) return done(x);
            const y = await Teklif.follow(token); // teklif bu arada değişmiş olabilir
            if (y && JSON.stringify(y) !== shown) { shown = ''; load(); showToast('Teklif güncellendi, yeniden bakın'); return; }
            if (y) { try { if (localStorage.getItem('atlas_onay') === token) return done(x); } catch (e) {} }
            b.disabled = false; sure = false; b.textContent = 'Teklifi Onayla'; $('st-msg').textContent = 'Onay gönderilemedi. Tekrar deneyin ya da WhatsApp\'tan yazın.'; $('st-msg').classList.remove('hidden');
        };
        try { if (localStorage.getItem('atlas_onay') === token && !late) done(x); } catch (e) {}
    }
    function done(x) {
        try { localStorage.setItem('atlas_onay', token); } catch (e) {}
        box.innerHTML = `<div class="${CARD} space-y-3"><h1 class="text-2xl font-extrabold text-emerald-400">Onayınız alındı</h1><p class="text-sm text-slate-300">${esc(x.ad)}, teşekkür ederiz. Siparişiniz işleme alınınca durumunu bu linkten izleyebilirsiniz.</p>${talk(`Merhaba, ${x.yazi ? `"${x.yazi}" için ` : ''}${formatTL(x.fiyat)} teklifinizi onayladım.`)}</div>`;
    }
    function order(x) {
        const at = ADIM.findIndex(a => a[0] === x.durum);
        box.innerHTML = `<div><p class="text-sm text-slate-400">Merhaba ${esc(x.ad)},</p><h1 class="text-2xl font-extrabold text-white leading-tight">${at === 3 ? 'Tabelanız teslim edildi' : 'Siparişiniz sürüyor'}</h1><p class="text-sm text-slate-400 mt-1">${esc(x.urun)} • ${esc(x.olcu)}</p></div>
            <ol class="${CARD} space-y-3.5">${ADIM.map((a, i) => `<li class="flex items-center gap-3" ${i === at ? 'aria-current="step"' : ''}><span class="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold ${i <= at ? 'bg-amber-500 text-[#0d0f14]' : 'bg-[#0d0f14] border border-[#262c3a] text-slate-500'}">${i < at || at === 3 ? '✓' : i + 1}</span><span class="text-sm ${i === at ? 'font-bold text-white' : 'text-slate-400'}">${a[1]}</span></li>`).join('')}</ol>
            <div class="${CARD} space-y-3">${at < 3 ? `<p class="text-sm text-slate-300">${x.montaj ? `Montaj günü: <strong class="text-white">${day(x.montaj)}</strong>` : `Tahmini teslim: <strong class="text-white">${day(x.teslim)}</strong>`}</p>` : ''}${talk(`Merhaba, ${x.urun} siparişim hakkında yazıyorum.`)}</div>`;
    }
    await load();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('st-ok')) load(); });
}
