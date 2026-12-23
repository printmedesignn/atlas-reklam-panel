// Usta sayfası: iş listesi, çizim ve durum. Fiyat, kasa ve müşteri listesi buraya hiç gelmez (kural: kaynak/firestore.rules).
const STORAGE_KEY = 'atlas_usta', ORDER_STATUSES = ['Tasarım', 'Sakarya Üretim', 'Hazır/Montaj', 'Teslim Edildi'];
let appData = {}; try { appData = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) {} // yalnız lazer makineleri
const saveData = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const askConfirm = (title, text, ok, action) => { if (confirm(text)) action(); };
function showToast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.remove('hidden'); clearTimeout(showToast.t); showToast.t = setTimeout(() => el.classList.add('hidden'), 2800); }

(async () => {
    const $ = id => document.getElementById(id), say = t => { $('us-msg').textContent = t; }, jobs = new Map();
    const NEXT = { 'Tasarım': ['Sakarya Üretim', 'Üretime Aldım'], 'Sakarya Üretim': ['Hazır/Montaj', 'Hazır'], 'Hazır/Montaj': ['Teslim Edildi', 'Taktım, Teslim'] };
    const day = v => new Date(`${v}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
    let m, auth, db, stop = null;
    say('Yükleniyor…');
    try { m = await import('./motor/veri.js?v=17'); } catch (e) { say('İnternet bağlantısı yok. Bağlanıp sayfayı yenileyin.'); return; }
    const app = m.initializeApp(Teklif.FIREBASE);
    auth = m.initializeAuth(app, { persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence] }); db = m.getFirestore(app);
    if (Teklif.DENEME) { m.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); m.connectFirestoreEmulator(db, '127.0.0.1', 8080); }

    m.onAuthStateChanged(auth, user => {
        if (stop) { stop(); stop = null; }
        jobs.clear(); $('us-login').classList.toggle('hidden', Boolean(user)); $('us-out').classList.toggle('hidden', !user); $('us-list').classList.toggle('hidden', !user); $('us-work').classList.add('hidden');
        say(user ? 'İşler yükleniyor…' : ''); if (!user) return;
        stop = m.onSnapshot(m.collection(db, 'isler'), snap => {
            for (const c of snap.docChanges()) { if (c.type === 'removed') jobs.delete(c.doc.id); else try { const x = c.doc.data(); jobs.set(c.doc.id, { ...JSON.parse(x.d), durum: x.durum }); } catch (e) {} }
            list();
        }, e => { $('us-list').classList.add('hidden'); say(e.code === 'permission-denied' ? 'Bu hesabın yetkisi yok. Patrona haber verin.' : 'Bağlantı kurulamadı, sayfayı yenileyin.'); });
    });
    function list() {
        const all = [...jobs].filter(([, j]) => j.durum !== 'Teslim Edildi').sort((a, b) => String(a[1].montaj || a[1].teslim).localeCompare(String(b[1].montaj || b[1].teslim)));
        say(all.length ? '' : 'Bekleyen iş yok.');
        const LINK = 'text-xs font-bold px-3 py-2.5 rounded-xl border text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
        $('us-list').innerHTML = all.map(([id, j]) => `<article data-id="${esc(id)}" class="bg-[#161a23] border border-[#262c3a] rounded-2xl p-4 space-y-3">
            <div class="flex items-start justify-between gap-2"><div class="min-w-0"><h2 class="text-base font-bold text-white">${esc(j.ad)}</h2><p class="text-xs text-slate-400 mt-0.5">${esc(j.tur)} • ${esc(j.olcu)}</p></div><span class="shrink-0 text-[11px] font-bold text-amber-400 bg-amber-500/15 px-2 py-1 rounded-lg">${esc(j.durum)}</span></div>
            <p class="text-sm text-slate-300">${j.montaj ? `Montaj: <strong class="text-white">${day(j.montaj)}</strong>` : `Teslim: <strong class="text-white">${day(j.teslim)}</strong>`}<br>${esc(j.adres || j.yer)}</p>
            ${j.not ? `<p class="text-sm text-slate-300 bg-[#0d0f14] rounded-xl px-3 py-2">${esc(j.not)}</p>` : ''}
            <div class="flex flex-wrap gap-2">${j.tasarim ? `<button data-open class="${LINK}">Çizim ve DXF</button>` : ''}${j.tel ? `<a href="tel:+${esc(j.tel)}" class="${LINK}">Ara</a>` : ''}${j.adres ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(j.adres)}" target="_blank" rel="noopener" class="${LINK}">Harita</a>` : ''}</div>
            ${NEXT[j.durum] ? `<button data-next class="w-full bg-amber-500 text-[#0d0f14] text-sm font-extrabold py-3 rounded-xl">${NEXT[j.durum][1]}</button>` : ''}</article>`).join('');
    }
    $('us-list').onclick = async e => {
        const b = e.target.closest('button'), id = b && b.closest('[data-id]').dataset.id, j = jobs.get(id); if (!j) return;
        if ('open' in b.dataset) {
            $('us-list').classList.add('hidden'); $('us-work').classList.remove('hidden'); $('us-title').textContent = j.ad; scrollTo(0, 0);
            Tasarim.set(j.tasarim.mode, j.tasarim.params, j.ad, {}); openStudio();
            if (j.foto) try { const d = await m.getDoc(m.doc(db, 'fotolar', id)); if (d.exists() && $('us-title').textContent === j.ad) Tasarim.set(j.tasarim.mode, j.tasarim.params, j.ad, d.data()); } catch (x) { showToast('Fotoğraf yüklenemedi'); }
            return;
        }
        const [to, label] = NEXT[j.durum]; if (!confirm(`${j.ad}: "${label}" olarak işaretlensin mi?`)) return;
        b.disabled = true;
        try { await m.updateDoc(m.doc(db, 'isler', id), { durum: to, usta: true }); showToast('Kaydedildi'); } catch (x) { b.disabled = false; showToast('Kaydedilemedi, interneti kontrol edin'); }
    };
    $('us-back').onclick = () => { $('us-work').classList.add('hidden'); $('us-list').classList.remove('hidden'); };
    $('us-login').onsubmit = async e => {
        e.preventDefault(); const b = $('us-go'); b.disabled = true; say('Giriş yapılıyor…');
        try { await m.signInWithEmailAndPassword(auth, $('us-mail').value.trim().toLowerCase(), $('us-pass').value); $('us-pass').value = ''; }
        catch (x) { say(x.code === 'auth/network-request-failed' ? 'İnternet bağlantısı yok.' : x.code === 'auth/too-many-requests' ? 'Çok fazla deneme yapıldı, biraz sonra tekrar deneyin.' : 'E-posta veya şifre yanlış.'); }
        b.disabled = false;
    };
    $('us-out').onclick = () => m.signOut(auth);
})();
