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

// Bilgisayarda çizilmiş örnekler şimdilik gizli: göstermek için false yerine true yazın.
const CIZIM_ORNEKLER = false;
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

// Gerçek iş fotoğrafları: resmi isler/ klasörüne koyup buraya ekleyin.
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
    let owner = ''; try { owner = JSON.parse(localStorage.getItem('atlas_reklam_v1')).whatsapp || ''; } catch (e) {} // panelin sahibi kendi telefonunda deniyorsa

    // İşletme sahibi kendi telefonunda bir istek linkine dokunursa panel açılır.
    if (code) {
        if (owner) { location.replace('./panel#teklif=' + code); return; }
    }
    const number = Teklif.phone(linkNumber) || Teklif.FIRMA; // panelde başka numara yazılıysa linkte gelir

    // Geniş ekran: üst menü, ayar yanında önizleme. Teklif düğmesi önizlemenin altına geçer.
    const wide = matchMedia('(min-width: 900px)'), bar = $('mu-bar'), barHome = bar.parentElement;
    const arrange = () => {
        if (wide.matches) $('ds-canvas').parentElement.after(bar); else barHome.prepend(bar);
    };
    arrange(); wide.addEventListener('change', arrange);
    $('mu-hero').innerHTML = ['be-your-best', 'strong-body', 'keep-going'].map(r => `<img src="./isler/${r}.jpg" alt="Yaptığımız neon tabela" width="800" height="800">`).join('');
    document.querySelectorAll('[data-wa]').forEach(a => { a.href = Teklif.whatsapp(number, 'Merhaba, tabela yaptırmak istiyorum.'); });
    document.querySelectorAll('[data-tel]').forEach(a => { a.href = `tel:+${number}`; a.textContent = number.startsWith('90') ? `0${number.slice(2)}`.replace(/(\d{4})(\d{3})(\d{2})(\d{2})/, '$1 $2 $3 $4') : `+${number}`; });

    if (CIZIM_ORNEKLER) $('mu-gallery').classList.remove('hidden');
    $('mu-gallery').innerHTML = !CIZIM_ORNEKLER ? '' : ORNEKLER.map(o => `<button data-sample="${o.id}" class="text-left bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./galeri/${o.id}.jpg" alt="" width="480" height="360" loading="lazy" class="w-full aspect-[4/3] object-cover"><span class="block px-3 py-2.5 text-xs font-bold text-slate-100">${o.ad}</span></button>`).join('');
    $('mu-works-list').innerHTML = ISLER.map(i => `<figure class="bg-[#161a23] border border-[#262c3a] rounded-2xl overflow-hidden"><img src="./isler/${esc(i.resim)}" alt="${esc(i.ad)}" loading="lazy" width="800" height="800" class="w-full aspect-square object-cover"><figcaption class="px-3 py-2.5 text-xs font-bold text-slate-100">${esc(i.ad)}<span class="block text-[11px] font-medium text-slate-400 mt-0.5">${esc(i.yer)}</span></figcaption></figure>`).join('');
    $('mu-gallery').onclick = e => {
        const b = e.target.closest('[data-sample]'); if (!b) return;
        const o = ORNEKLER.find(x => x.id === b.dataset.sample);
        Tasarim.set(o.mode, o.params);
        go(o.mode);
        showToast('Şimdi kendi yazınızı yazın');
    };

    // Aynı siteyken başka bir linke dokunulursa sayfa yenilenir; yalnız sayfa adı değiştiyse (geri tuşu) o sayfa açılır.
    const PAGES = { ana: ['mu-intro', 'mu-kartlar', 'mu-hizmet'], neon: ['mu-studio', 'mu-bar'], kutu: ['mu-studio', 'mu-bar'], folyo: ['mu-studio', 'mu-bar'], isikli: ['mu-studio', 'mu-bar'], totem: ['mu-studio', 'mu-bar'], arac: ['mu-studio', 'mu-bar'], ornekler: ['mu-ornekler'], iletisim: ['mu-iletisim'] };
    const TITLES = { ana: document.title, neon: 'Neonunu tasarla | ATLAS REKLAM', kutu: 'Kutu harf tabelanı tasarla | ATLAS REKLAM', folyo: 'Folyonu tasarla | ATLAS REKLAM', isikli: 'Işıklı kutu tabelanı tasarla | ATLAS REKLAM', totem: 'Totemini tasarla | ATLAS REKLAM', arac: 'Araç giydirmeni tasarla | ATLAS REKLAM', ornekler: 'Örnek tabelalar | ATLAS REKLAM', iletisim: 'İletişim | ATLAS REKLAM' };
    const STUDIO = { neon: ['Kendi neonunu tasarla', 'Yazını yaz, rengini seç, duvarda nasıl durduğunu gör.'], kutu: ['Kendi kutu harf tabelanı tasarla', 'Hazır bir tasarım seç ya da yüzeyini, ışığını, panelini kendin belirle.'], folyo: ['Kendi folyonu tasarla', 'Hazır bir tasarım seç ya da folyonu, desenini, ışığını kendin belirle.'], isikli: ['Işıklı kutu tabelanı tasarla', 'Yazını yaz, renklerini seç, logonu ekle, dükkanda nasıl durduğunu gör.'], totem: ['Kendi totemini tasarla', 'Yüksekliğini, türünü ve renklerini seç, yol kenarında nasıl durduğunu gör.'], arac: ['Araç giydirmeni tasarla', 'Aracını seç ya da kendi aracının fotoğrafını koy, yazını ve renklerini belirle.'] };
    const OLD = 'tasarla'; // eskiden üç ürün tek sayfadaydı, o linkler neon sayfasını açar
    const rest = () => { const h = new URLSearchParams(location.hash.slice(1)); [...Object.keys(PAGES), OLD].forEach(k => h.delete(k)); return h.toString(); };
    const opened = rest();
    addEventListener('hashchange', () => { if (hash.has('s') || rest() !== opened) location.reload(); else show(asked()); });

    if (hash.has('s')) return status(hash.get('s'), number);

    const shared = Teklif.unpack(code), order = Object.keys(PAGES);
    if (shared) Tasarim.set(shared.mode, shared.params);
    const asked = () => { const h = new URLSearchParams(location.hash.slice(1)); return order.find(k => h.has(k)) || (shared ? shared.mode : h.has(OLD) ? 'neon' : 'ana'); };
    let page = '', studio = false;
    function show(name) {
        if (name === page) return;
        const from = order.indexOf(page); page = name;
        order.flatMap(k => PAGES[k]).forEach(id => $(id).classList.toggle('hidden', !PAGES[name].includes(id)));
        const mine = Boolean(shared) && name === shared.mode; $('mu-paylasilan').classList.toggle('hidden', !mine); $('mu-baslik').classList.toggle('hidden', mine);
        if (STUDIO[name]) { [$('mu-baslik-ad').textContent, $('mu-baslik-alt').textContent] = STUDIO[name]; Tasarim.mode(name); }
        document.querySelectorAll('nav [data-git]').forEach(b => { if (b.dataset.git === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
        const alt = document.querySelector('.mu-serit'), su = alt && alt.querySelector('[aria-current]'); if (su) alt.scrollLeft = su.offsetLeft - alt.offsetLeft - (alt.clientWidth - su.offsetWidth) / 2; // seçili sayfa alt menüde hep görünür
        document.title = TITLES[name];
        scrollTo({ top: 0, behavior: 'instant' });
        if (STUDIO[name] && !studio) { studio = true; openStudio(); } // ağır 3B önizleme yalnız gerekince yüklenir
        if (window.Neon) Neon.sayfa(PAGES[name].map($), from < 0 ? 0 : Math.sign(order.indexOf(name) - from));
    }
    function go(name) {
        if (name !== page) { const h = [rest(), name !== 'ana' || shared ? name : ''].filter(Boolean).join('&'); history.pushState(null, '', location.pathname + location.search + (h && '#' + h)); }
        show(name);
    }
    document.querySelectorAll('[data-git]').forEach(b => { b.onclick = () => go(b.dataset.git); });
    show(asked());

    const dialog = $('mu-dialog'), fail = msg => { $('mu-error').textContent = msg; $('mu-error').classList.toggle('hidden', !msg); };
    $('mu-ask').onclick = () => {
        const d = Tasarim.get();
        if (d.mode !== 'folyo' && !d.text && !(d.photo && ['isikli', 'totem', 'arac'].includes(d.mode))) { showToast(d.params.kaynak === 'Logom' ? 'Önce logonuzu yükleyin' : 'Önce tabelanın yazısını yazın'); return; }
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
    ['mu-intro', 'mu-kartlar', 'mu-alt', 'mu-bar', 'mu-baslik', 'ds-modes', 'ds-controls', 'ds-help'].forEach(id => $(id).classList.add('hidden')); $('mu-studio').classList.remove('hidden');
    box.classList.remove('hidden'); document.body.classList.add('durum');
    let shown = '', design = '', pick = null;
    const KEYS = 'atlas_onay', spaced = s => String(s || '').replace(/(.{4})(?=.)/g, '$1 ');
    // Kapora kutusu: tutar, alıcı ve IBAN
    const pay = (tutar, o, yazi) => `<div class="${CARD} border-emerald-500/40 space-y-3"><p class="text-sm text-slate-300">${yazi}</p><p class="text-2xl font-extrabold text-emerald-400">${formatTL(tutar)}</p>${o.iban ? `<div class="text-sm"><p class="text-slate-400">Alıcı</p><p class="font-bold text-white break-words">${esc(o.alici)}</p></div><div class="text-sm"><p class="text-slate-400">IBAN</p><p class="font-bold text-white break-words">${esc(spaced(o.iban))}</p></div><button data-iban="${esc(o.iban)}" class="w-full bg-emerald-500 text-[#0d0f14] text-sm font-extrabold py-3 rounded-xl">IBAN'ı Kopyala</button><p class="text-xs text-slate-400">Ödemeyi yaptıktan sonra dekontu WhatsApp'tan gönderin.</p>` : '<p class="text-xs text-slate-400">Hesap bilgisini size WhatsApp\'tan ileteceğiz.</p>'}</div>`;
    box.onclick = async e => { const b = e.target.closest('[data-iban]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.iban); showToast('IBAN kopyalandı'); } catch (x) { prompt('IBAN\'ı kopyalayın:', b.dataset.iban); } };
    // Onaylanan teklif bu telefonda hatırlanır: anahtar|fiyat|paket. Teklifin fiyatı sonradan değiştiyse yeniden sorulur.
    function remembered(x) {
        let v = ''; try { v = localStorage.getItem(KEYS) || ''; } catch (e) {}
        const [id, fiyat, ad] = v.split('|'); if (id !== token) return null;
        return (x.secenekler || [{ fiyat: x.fiyat, ad: '' }]).find(o => fiyat === undefined || (String(o.fiyat) === fiyat && (o.ad || '') === ad)) || null;
    }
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
        const late = Date.now() > x.son, list = x.secenekler || [], many = list.length > 1;
        pick = many ? list.find(o => pick && o.ad === pick.ad) || list.find(o => o.token === token) || list[0] : { fiyat: x.fiyat, token, ad: '' };
        const say = () => { const k = x.odeme && Math.round(pick.fiyat * x.odeme.oran / 100); return k ? `Onaydan sonra %${Number(x.odeme.oran)} kapora alınır: ${formatTL(k)}` : ''; };
        const check = x.yazi ? 'Tabeladaki yazıyı harf harf kontrol ettim, doğru.' : 'Tasarımı ve ölçüyü kontrol ettim, doğru.';
        box.innerHTML = `<div><p class="text-sm text-slate-400">Merhaba ${esc(x.ad)},</p><h1 class="text-2xl font-extrabold text-white leading-tight">Teklifiniz hazır</h1></div>
            <div class="${CARD} space-y-3"><p class="text-sm text-slate-300">${esc(URUN[x.tur2] || 'Tabela')}${x.yazi ? ` "${esc(x.yazi)}"` : ''}, ${esc(x.olcu)}</p>${many ? `<fieldset class="space-y-2"><legend class="text-xs text-slate-400 mb-2">Birini seçin, fiyatlar ${esc(x.kdv)}</legend><div class="grid sm:grid-cols-3 gap-2">${list.map((o, i) => `<label class="flex items-start gap-3 bg-[#0d0f14] border border-[#262c3a] rounded-xl p-3 cursor-pointer has-[:checked]:border-amber-500"><input type="radio" name="st-pick" value="${i}" ${o === pick ? 'checked' : ''} class="mt-1 w-4 h-4 shrink-0 accent-amber-500"><span class="min-w-0"><span class="block text-sm font-bold text-white">${esc(o.ad)}</span><span class="block text-xl font-extrabold text-amber-400">${formatTL(o.fiyat)}</span><span class="block text-xs text-slate-400 mt-0.5">${esc(o.icerik)}</span></span></label>`).join('')}</div></fieldset>` : `<p><span class="text-3xl font-extrabold text-amber-400">${formatTL(x.fiyat)}</span> <span class="text-xs text-slate-400">${esc(x.kdv)}</span></p>`}
            ${x.not ? `<p class="text-sm text-slate-300">${esc(x.not)}</p>` : ''}<p class="text-xs text-slate-400">${late ? 'Bu teklifin süresi doldu, yenisi için bize yazın.' : `${day(x.son - 1)} gününe kadar geçerli`}</p>
            ${late ? '' : `${x.yazi ? `<div class="bg-[#0d0f14] border border-amber-500/40 rounded-xl p-3 text-center"><p class="text-xs text-slate-400">Tabelada aynen bu yazacak</p><p id="st-text" class="text-xl font-extrabold text-white tracking-widest break-words mt-1">${esc(x.yazi)}</p></div>` : ''}<label class="flex items-start gap-3 text-sm font-semibold text-slate-200 cursor-pointer"><input id="st-check" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-emerald-500"><span>${check}</span></label><p id="st-pay" class="text-xs text-slate-400">${say()}</p><button id="st-ok" class="w-full bg-emerald-500 text-[#0d0f14] text-base font-extrabold py-3.5 rounded-xl">Teklifi Onayla</button>`}<p id="st-msg" role="alert" class="hidden text-xs font-semibold text-rose-400"></p>${talk(`Merhaba, ${x.yazi ? `"${x.yazi}" ` : ''}teklifim hakkında bir sorum var.`)}</div>`;
        const b = $('st-ok'); if (!b) return; let sure = false;
        const reset = () => { sure = false; b.textContent = 'Teklifi Onayla'; $('st-msg').classList.add('hidden'); };
        box.querySelectorAll('[name=st-pick]').forEach(r => { r.onchange = () => { pick = list[Number(r.value)]; $('st-pay').textContent = say(); reset(); }; }); $('st-check').onchange = reset;
        b.onclick = async () => {
            if (!$('st-check').checked) { $('st-msg').textContent = x.yazi ? 'Önce yazıyı kontrol edip kutuyu işaretleyin.' : 'Önce tasarımı kontrol edip kutuyu işaretleyin.'; $('st-msg').classList.remove('hidden'); $('st-check').focus(); return; }
            if (!sure) { sure = true; b.textContent = `${pick.ad ? `${pick.ad}, ` : ''}${formatTL(pick.fiyat)} (${x.kdv}), onaylıyorum`; return; }
            const chosen = pick; box.querySelectorAll('input').forEach(i => { i.disabled = true; }); b.disabled = true; b.textContent = 'Gönderiliyor…';
            if (await Teklif.approve(chosen.token, chosen.fiyat)) return done(x, chosen);
            const y = await Teklif.follow(token); // teklif bu arada değişmiş olabilir
            if (y && JSON.stringify(y) !== shown) { shown = ''; load(); showToast('Teklif güncellendi, yeniden bakın'); return; }
            if (y && remembered(y)) return done(y, remembered(y));
            box.querySelectorAll('input').forEach(i => { i.disabled = false; }); b.disabled = false; reset(); $('st-msg').textContent = 'Onay gönderilemedi. Tekrar deneyin ya da WhatsApp\'tan yazın.'; $('st-msg').classList.remove('hidden');
        };
        if (remembered(x)) done(x, remembered(x));
    }
    function done(x, o) {
        try { localStorage.setItem(KEYS, [token, o.fiyat, o.ad || ''].join('|')); } catch (e) {}
        const kapora = x.odeme ? Math.round(o.fiyat * x.odeme.oran / 100) : 0;
        box.innerHTML = `<div class="${CARD} space-y-3"><h1 class="text-2xl font-extrabold text-emerald-400">Onayınız alındı</h1><p class="text-sm text-slate-300">${esc(x.ad)}, teşekkür ederiz. Siparişiniz işleme alınınca durumunu bu linkten izleyebilirsiniz.</p><p class="text-sm font-bold text-white">${o.ad ? `${esc(o.ad)}, ` : ''}${formatTL(o.fiyat)} <span class="text-xs font-medium text-slate-400">${esc(x.kdv)}</span></p>${kapora ? '' : talk(`Merhaba, ${x.yazi ? `"${x.yazi}" için ` : ''}${o.ad ? `${o.ad} paketi, ` : ''}${formatTL(o.fiyat)} teklifinizi onayladım.`)}</div>${kapora ? pay(kapora, x.odeme, `İşe başlamamız için %${Number(x.odeme.oran)} kapora`) + talk(`Merhaba, ${x.yazi ? `"${x.yazi}" için ` : ''}${o.ad ? `${o.ad} paketi, ` : ''}${formatTL(o.fiyat)} teklifinizi onayladım. Kapora: ${formatTL(kapora)}`) : ''}`;
    }
    function order(x) {
        const at = ADIM.findIndex(a => a[0] === x.durum);
        box.innerHTML = `<div><p class="text-sm text-slate-400">Merhaba ${esc(x.ad)},</p><h1 class="text-2xl font-extrabold text-white leading-tight">${at === 3 ? 'Tabelanız teslim edildi' : 'Siparişiniz sürüyor'}</h1><p class="text-sm text-slate-400 mt-1">${esc(x.urun)} • ${esc(x.olcu)}</p></div>
            <ol class="${CARD} space-y-3.5">${ADIM.map((a, i) => `<li class="flex items-center gap-3" ${i === at ? 'aria-current="step"' : ''}><span class="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold ${i <= at ? 'bg-amber-500 text-[#0d0f14]' : 'bg-[#0d0f14] border border-[#262c3a] text-slate-500'}">${i < at || at === 3 ? '✓' : i + 1}</span><span class="text-sm ${i === at ? 'font-bold text-white' : 'text-slate-400'}">${a[1]}</span></li>`).join('')}</ol>
            ${x.odeme ? x.odeme.kapora > 0 ? pay(x.odeme.kapora, x.odeme, 'Beklenen kapora') : `<p class="${CARD} text-sm font-bold text-emerald-400">Kaporanız alındı, teşekkür ederiz.</p>` : ''}
            <div class="${CARD} space-y-3">${at < 3 ? `<p class="text-sm text-slate-300">${x.montaj ? `Montaj günü: <strong class="text-white">${day(x.montaj)}</strong>` : `Tahmini teslim: <strong class="text-white">${day(x.teslim)}</strong>`}</p>` : ''}${talk(`Merhaba, ${x.urun} siparişim hakkında yazıyorum.`)}</div>`;
    }
    await load();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('st-ok')) load(); });
}
