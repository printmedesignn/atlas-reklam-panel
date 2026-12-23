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
    // { resim: 'aura-kafe.jpg', ad: 'Aura Kafe, neon' },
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
        if (owner) { location.replace('./index.html#teklif=' + code); return; }
    }
    const number = Teklif.phone(linkNumber) || Teklif.FIRMA; // panelde başka numara yazılıysa linkte gelir

    $('mu-gallery').innerHTML = ORNEKLER.map(o => `<button data-sample="${o.id}" class="snap-start shrink-0 w-44 text-left bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./galeri/${o.id}.jpg" alt="" width="480" height="360" loading="lazy" class="w-full aspect-[4/3] object-cover"><span class="block px-3 py-2.5 text-xs font-bold text-slate-100">${o.ad}</span></button>`).join('');
    $('mu-works').classList.toggle('hidden', !ISLER.length);
    $('mu-works-list').innerHTML = ISLER.map(i => `<figure class="snap-start shrink-0 w-64 bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./isler/${esc(i.resim)}" alt="${esc(i.ad)}" loading="lazy" class="w-full aspect-[4/3] object-cover"><figcaption class="px-3 py-2.5 text-xs font-bold text-slate-100">${esc(i.ad)}</figcaption></figure>`).join('');
    $('mu-gallery').onclick = e => {
        const b = e.target.closest('[data-sample]'); if (!b) return;
        const o = ORNEKLER.find(x => x.id === b.dataset.sample);
        Tasarim.set(o.mode, o.params);
        $('mu-studio').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        showToast('Şimdi kendi yazınızı yazın');
    };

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
    $('mu-form').onsubmit = e => {
        e.preventDefault();
        const d = Tasarim.get(), name = $('mu-name').value.trim(), raw = $('mu-phone').value.trim(), city = $('mu-city').value.trim(), note = $('mu-note').value.trim();
        if (!name) return fail('Adınızı yazın.');
        if (raw.replace(/\D/g, '').length < 7) return fail('Telefon numaranız eksik görünüyor, kontrol edin.'); // farklı yazımlar engellenmez, mesajda aynen gider
        fail(''); keep({ name, phone: raw, city });
        const q = { id: Date.now(), mode: d.mode, params: d.params, name, phone: Teklif.phone(raw), city, note, size: d.size, text: d.text, photo: d.photo };
        const link = `${location.origin}${location.pathname}${number === Teklif.FIRMA ? '' : `?w=${number}`}#t=${Teklif.pack(q)}`;
        const text = ['Merhaba, fiyat teklifi almak istiyorum.', '', `*Ad:* ${name}`, `*Telefon:* ${raw}`, city ? `*Yer:* ${city}` : null, `*Tabela:* ${d.label}${d.text ? ` "${d.text}"` : ''}`, `*Ölçü:* ${d.size}`, `*Detay:* ${d.detail}`, note ? `*Not:* ${note}` : null, d.photo && 'Kendi resmimi de gönderiyorum.', '', `Tasarım: ${link}`].filter(l => typeof l === 'string').join('\n');
        Teklif.drop(q);
        dialog.close(); showToast('WhatsApp açılıyor, mesajı gönderin'); Teklif.go(Teklif.whatsapp(number, text));
    };
}
