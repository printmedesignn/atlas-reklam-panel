// Ortak kayıt: giriş yapan telefonlar aynı siparişleri görür. Kayıtlar telefonda da durur, internet yokken panel çalışır.
// Her sipariş/müşteri/kasa kaydı ayrı belgedir (kayit/<liste>-<id>), böylece iki telefon birbirinin işini ezmez.
(() => {
    const ZORUNLU = true; // true: giriş yapmayan kimse paneli açamaz
    const LISTS = ['orders', 'leads', 'transactions', 'savedCosts', 'savedDesigns', 'quotes'], SETTINGS = ['whatsapp', 'cutBeds', 'designPrices', 'odeme', 'paketler', 'neonPlan', 'stok'];
    const KEY = 'atlas_ortak', $ = id => document.getElementById(id);
    // base: sunucudaki son hâlin özeti; telefondaki kayıt bundan farklıysa gönderilecek demektir.
    let state = { email: '', uid: '', joined: false, last: 0, base: {}, pub: {}, rules: null };
    try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) {}
    const saveState = () => localStorage.setItem(KEY, JSON.stringify(state));
    const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };

    function local() {
        const out = {};
        for (const l of LISTS) for (const x of appData[l] || []) out[`${l}-${x.id}`] = JSON.stringify(x);
        for (const k of SETTINGS) { const v = appData[k]; if (v && (typeof v !== 'object' || Object.keys(v).length)) out[`ayar-${k}`] = JSON.stringify(v); }
        return out;
    }
    function put(key, json) { // json null ise kayıt silinir
        const cut = key.indexOf('-'), l = key.slice(0, cut), id = key.slice(cut + 1);
        if (l === 'ayar') { if (SETTINGS.includes(id)) { if (json === null) delete appData[id]; else appData[id] = JSON.parse(json); } return; }
        if (!LISTS.includes(l)) return;
        const list = (appData[l] || (appData[l] = [])).slice(), at = list.findIndex(x => String(x.id) === id);
        if (json === null) { if (at >= 0) list.splice(at, 1); }
        else if (at >= 0) list[at] = JSON.parse(json);
        else { const x = JSON.parse(json), n = list.findIndex(o => Number(o.id) < Number(x.id)); list.splice(n < 0 ? list.length : n, 0, x); } // yeni kayıt üstte
        appData[l] = list;
    }
    const pending = () => { const now = local(), out = []; for (const k in now) if (state.base[k] !== hash(now[k])) out.push([k, now[k]]); for (const k in state.base) if (!(k in now) && !(k.startsWith('ayar-') && !SETTINGS.includes(k.slice(5)))) out.push([k, null]); return out; };

    let F = null, auth = null, db = null, stops = [], live = false, sending = false, started = false, problem = '', timer = 0;
    async function engine() {
        if (F) return F;
        const m = await import('./motor/veri.js?v=38'), app = m.initializeApp(Teklif.FIREBASE);
        auth = m.initializeAuth(app, { persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence] }); db = m.getFirestore(app);
        if (Teklif.DENEME) { m.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); m.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
        F = m;
        m.onAuthStateChanged(auth, user => (user ? listen(user) : stop()));
        return m;
    }
    function stop() { stops.forEach(f => f()); stops = []; live = false; if (state.uid) problem = 'Oturum kapanmış, yeniden giriş yapın.'; render(); if (ZORUNLU) open(true); }
    function listen(user) {
        stops.forEach(f => f()); stops = []; problem = ''; started = false; heard = 0;
        if (state.uid !== user.uid) state = { email: user.email, uid: user.uid, joined: false, last: 0, base: {}, pub: {}, rules: null };
        saveState(); render(); gate();
        const failed = e => { live = false; problem = e.code === 'permission-denied' ? 'Bu hesap panele giremez. Ustaysanız usta sayfasını açın.' : 'Bağlantı kurulamadı.'; console.warn(e.code); render(); };
        // Yalnız son görülenden sonra değişenler okunur; saat farklarına karşı 10 dakika geriden başlanır.
        const from = F.Timestamp.fromMillis(Math.max(0, state.last - 600000));
        stops.push(F.onSnapshot(F.query(F.collection(db, 'kayit'), F.where('t', '>', from), F.orderBy('t')), { includeMetadataChanges: true }, snap => {
            if (snap.metadata.fromCache) { live = false; render(); return; }
            const first = !live; live = true; problem = '';
            take(first ? snap.docs : snap.docChanges().filter(c => c.type !== 'removed').map(c => c.doc));
            if (!started) { started = true; inbox(); answers(); }
            send(); render();
        }, failed));
    }
    function take(docs) {
        const now = local(), join = !state.joined; let changed = false;
        for (const d of docs) {
            if (d.metadata.hasPendingWrites) continue;
            const { d: json, t } = d.data(), key = d.id, mine = key in now ? hash(now[key]) : undefined, theirs = json === null ? undefined : hash(json);
            if (t) state.last = Math.max(state.last, t.toMillis());
            if (mine !== theirs) {
                if (!join && mine !== state.base[key]) { if (theirs) state.base[key] = theirs; else delete state.base[key]; continue; } // bu telefonda da değişmiş: buradaki gönderilir
                try { put(key, json); changed = true; } catch (e) { continue; }
            }
            if (theirs) state.base[key] = theirs; else delete state.base[key];
        }
        if (join) {
            // Yeni telefondaki dokunulmamış örnek kayıtlar gerçek listeye karışmasın.
            if (docs.length) {
                const bare = x => JSON.stringify({ ...x, due: 0, date: 0 }), demo = getDefaultData();
                for (const l of LISTS) { const samples = (demo[l] || []).map(bare); appData[l] = (appData[l] || []).filter(x => state.base[`${l}-${x.id}`] || !samples.includes(bare(x))); }
                changed = true;
            }
            state.joined = true;
        }
        if (changed) { localStorage.setItem(STORAGE_KEY, JSON.stringify(appData)); renderAll(); }
        saveState();
    }
    async function send() {
        if (!live || sending) return;
        const work = pending().slice(0, 300); if (!work.length) { render(); share(); return; }
        sending = true; render();
        try {
            const batch = F.writeBatch(db);
            for (const [k, json] of work) batch.set(F.doc(db, 'kayit', k), { d: json, t: F.serverTimestamp() });
            await batch.commit();
            for (const [k, json] of work) if (json === null) delete state.base[k]; else state.base[k] = hash(json);
            const now = local(); // silinen isteğin/siparişin fotoğrafı da silinir
            for (const [k, json] of work) { const m = json === null && /^(?:quotes|orders)-(\d+)$/.exec(k); if (m && state.rules && !now[`quotes-${m[1]}`] && !now[`orders-${m[1]}`]) F.deleteDoc(F.doc(db, 'fotolar', m[1])).catch(() => {}); }
            saveState(); sending = false; clearInbox(); clearApprovals(); send();
        } catch (e) { sending = false; problem = e.code === 'permission-denied' ? 'Bu hesabın yetkisi yok.' : 'Kayıtlar gönderilemedi, tekrar denenecek.'; console.warn(e.code); clearTimeout(timer); timer = setTimeout(send, 30000); render(); }
    }
    // Müşteri sayfasından gelen istekler: panele alınır, ortak kayda geçince kutudan silinir.
    const received = new Map();
    function inbox() {
        stops.push(F.onSnapshot(F.query(F.collection(db, 'istekler'), F.orderBy('zaman'), F.limit(50)), snap => {
            for (const c of snap.docChanges()) {
                if (c.type !== 'added') continue;
                const { kod, foto, gorsel } = c.doc.data(), q = Teklif.unpack(kod), id = c.doc.id;
                if (q && (foto || gorsel)) { // önce resim saklanır, sonra istek kutudan silinir
                    const b = F.writeBatch(db); b.set(F.doc(db, 'fotolar', String(q.id)), { foto: foto || '', gorsel: gorsel || '' });
                    b.commit().then(() => { TeklifKutusu.add(q, true); received.set(id, `quotes-${q.id}`); clearInbox(); }).catch(e => console.warn(e.code));
                    continue;
                }
                if (q) TeklifKutusu.add(q);
                received.set(c.doc.id, q ? `quotes-${q.id}` : '');
            }
            clearInbox();
        }, e => console.warn(e.code)));
    }
    function clearInbox() { const now = local(); for (const [id, key] of received) if (!key || state.base[key] || !(key in now)) { received.delete(id); F.deleteDoc(F.doc(db, 'istekler', id)).catch(() => received.set(id, key)); } }

    // Panelden türetilen belgeler: müşterinin linki (takip/) ve ustanın iş listesi (isler/). Fiyat yalnız müşterinin kendi teklifinde vardır.
    const DAY = 86400000;
    function shared() {
        const out = {}, code = x => Teklif.pack({ id: 1, mode: x.mode, params: x.params });
        const open = p => { const { margin, waste, vat, ledManual, ...rest } = p || {}; return rest; };
        const { iban, ad: alici, oran } = Hesap.ayar();
        for (const q of appData.quotes || []) if (q.token && q.status === 'Teklif Verildi') {
            const son = new Date(`${q.offeredAt}T00:00:00`).getTime() + 16 * DAY, base = { ad: q.name, tur2: q.mode, yazi: q.text, olcu: q.size, kdv: q.vat || 'KDV hariç', not: q.offerNote || '', kod: code({ mode: q.mode, params: q.params }), ...(oran ? { odeme: { oran, iban, alici } } : {}) };
            const options = q.options || [];
            out[`takip/${q.token}`] = { tur: 'teklif', fiyat: q.price, son, d: JSON.stringify(options.length ? { ...base, secenekler: options } : base) };
            // Her seçeneğin kendi onay belgesi vardır; güvenlik kuralı onaylanan fiyatı bu belgeyle karşılaştırır.
            for (const o of options) if (o.token !== q.token) out[`takip/${o.token}`] = { tur: 'teklif', fiyat: o.fiyat, son, d: JSON.stringify({ ...base, paket: o.ad, not: [o.icerik, base.not].filter(Boolean).join(' ') }) };
        }
        for (const o of appData.orders || []) {
            const design = o.design && { mode: o.design.mode, params: open(o.design.params) };
            if (o.token) out[`takip/${o.token}`] = { tur: 'siparis', fiyat: 0, son: 0, d: JSON.stringify({ ad: o.customer, urun: o.type, olcu: o.size, durum: o.status, teslim: o.due, montaj: o.mount || '', ...(o.kapora > 0 && o.status !== 'Teslim Edildi' ? { odeme: { kapora: Math.max(0, o.kapora - o.deposit), iban, alici } } : {}), kod: design ? code({ ...design, params: Object.fromEntries(Object.entries(design.params).filter(([k]) => !k.startsWith('cut'))) }) : '' }) };
            if (o.status !== 'Teslim Edildi') out[`isler/${o.id}`] = { durum: o.status, usta: false, d: JSON.stringify({ ad: o.customer, tur: o.type, olcu: o.size, yer: o.location, teslim: o.due, montaj: o.mount || '', adres: o.address || '', tel: o.phone || '', not: o.note || '', foto: Boolean(o.foto), tasarim: design || null }) };
        }
        return out;
    }
    let heard = 0, sharing = false;
    async function share() {
        if (!live || heard < 2 || sharing) return;
        const now = shared(), work = [];
        for (const k in now) { const h = hash(JSON.stringify(now[k])); if (state.pub[k] !== h) work.push([k, now[k], h]); }
        for (const k in state.pub) if (!(k in now)) work.push([k, null]);
        if (!work.length) return;
        sharing = true;
        const part = work.slice(0, 300), batch = F.writeBatch(db), at = k => F.doc(db, ...k.split('/'));
        for (const [k, v] of part) if (v) batch.set(at(k), v); else batch.delete(at(k));
        try { await batch.commit(); for (const [k, v, h] of part) if (v) state.pub[k] = h; else delete state.pub[k]; saveState(); sharing = false; share(); }
        catch (e) { sharing = false; console.warn(e.code); setTimeout(share, 30000); }
    }
    // Müşteri onayları ve ustanın durum değişiklikleri
    const approvals = new Map();
    function answers() {
        heard = 0;
        const ready = () => { if (++heard === 2) { state.rules = true; saveState(); render(); share(); } }, denied = e => { state.rules = false; console.warn(e.code); render(); };
        const once = fn => { let first = true; return snap => { if (snap.metadata.fromCache) return; fn(snap); if (first) { first = false; ready(); } }; };
        stops.push(F.onSnapshot(F.collection(db, 'onaylar'), { includeMetadataChanges: true }, once(snap => {
            for (const c of snap.docChanges().filter(c => c.type === 'added').sort((a, b) => (a.doc.data().zaman?.toMillis() || 0) - (b.doc.data().zaman?.toMillis() || 0))) approvals.set(c.doc.id, TeklifKutusu.approve(c.doc.id, c.doc.data().fiyat));
            clearApprovals();
        }), denied));
        stops.push(F.onSnapshot(F.query(F.collection(db, 'isler'), F.where('usta', '==', true)), { includeMetadataChanges: true }, once(snap => {
            let changed = '';
            for (const c of snap.docChanges()) {
                if (c.type === 'removed' || c.doc.metadata.hasPendingWrites) continue;
                const o = (appData.orders || []).find(x => String(x.id) === c.doc.id), s = c.doc.data().durum;
                state.pub[`isler/${c.doc.id}`] = ''; // yeniden yazılacak
                if (o && ORDER_STATUSES.includes(s) && o.status !== s) { o.status = s; changed = `Usta: ${o.customer} → ${s}`; }
            }
            if (changed) { persistData(); showToast(changed); } else share();
        }), denied));
    }
    function clearApprovals() { for (const [id, key] of approvals) if (!key || state.base[key]) { approvals.delete(id); F.deleteDoc(F.doc(db, 'onaylar', id)).catch(() => {}); } }

    function render() {
        const box = $('sync-box'); if (!box) return;
        const n = state.uid ? pending().length : 0;
        const [dot, text] = !state.uid ? ['bg-slate-500', 'Kapalı. Kayıtlar yalnız bu telefonda.'] : problem ? ['bg-rose-500', problem] : !live ? ['bg-amber-500', n ? `İnternet bekleniyor, ${n} değişiklik gönderilecek.` : 'Bağlanıyor…'] : n ? ['bg-amber-500', 'Kaydediliyor…'] : state.rules === false ? ['bg-amber-500', 'Kayıtlar güvende. Yeni özellikler için Firebase güvenlik kuralını güncelleyin.'] : ['bg-emerald-500', 'Açık. Tüm kayıtlar güvende.'];
        $('sync-dot').className = `w-2.5 h-2.5 rounded-full shrink-0 ${dot}`; $('sync-text').textContent = text; $('sync-mail').textContent = state.email;
        $('sync-login').classList.toggle('hidden', Boolean(state.uid) && !problem); $('sync-out').classList.toggle('hidden', !state.uid);
    }
    const open = on => { $('login').classList.toggle('hidden', !on); if (on) { $('login-skip').classList.toggle('hidden', ZORUNLU && !(auth && auth.currentUser)); $('login-mail').value = state.email; $('login-error').classList.add('hidden'); } };
    function gate() { if (state.uid && auth && auth.currentUser) open(false); else if (ZORUNLU && !state.uid) open(true); }
    const say = (t, good) => { const e = $('login-error'); e.textContent = t; e.className = `text-xs font-semibold ${good ? 'text-emerald-400' : 'text-rose-400'}`; };
    const WHY = { 'auth/invalid-credential': 'E-posta veya şifre yanlış.', 'auth/wrong-password': 'E-posta veya şifre yanlış.', 'auth/user-not-found': 'E-posta veya şifre yanlış.', 'auth/invalid-email': 'E-posta adresi yanlış yazılmış.', 'auth/too-many-requests': 'Çok fazla deneme yapıldı, biraz sonra tekrar deneyin.', 'auth/network-request-failed': 'İnternet bağlantısı yok.', 'auth/user-disabled': 'Bu hesap kapatılmış.' };
    $('login-form').onsubmit = async e => {
        e.preventDefault(); const b = $('login-go'); b.disabled = true; b.textContent = 'Giriş yapılıyor…';
        try { const m = await engine(); await m.signInWithEmailAndPassword(auth, $('login-mail').value.trim().toLowerCase(), $('login-pass').value); $('login-pass').value = ''; open(false); showToast('Giriş yapıldı'); }
        catch (x) { say(WHY[x.code] || 'Giriş yapılamadı, interneti kontrol edin.'); console.warn(x.code || x.message); }
        b.disabled = false; b.textContent = 'Giriş Yap';
    };
    $('login-forgot').onclick = async () => {
        const mail = $('login-mail').value.trim().toLowerCase(); if (!mail) return say('Önce e-postanızı yazın.');
        try { const m = await engine(); await m.sendPasswordResetEmail(auth, mail); say('Bu e-posta kayıtlıysa şifre yenileme mesajı gönderildi. Gereksiz kutusuna da bakın.', true); } catch (x) { say(WHY[x.code] || 'Gönderilemedi, tekrar deneyin.'); }
    };
    $('login-skip').onclick = () => open(false);
    $('sync-login').onclick = () => open(true);
    $('sync-out').onclick = () => {
        const n = pending().length;
        askConfirm('Çıkış Yap', n ? `DİKKAT: ${n} değişiklik henüz ortak kayda gönderilmedi. Çıkarsanız bunlar silinir. Yine de çıkılsın mı?` : 'Kayıtlar bu telefondan kaldırılır, ortak kayıtta durur. Yeniden giriş yapınca geri gelir.', 'Evet, Çık', async () => {
            const m = await engine(); stops.forEach(f => f()); stops = [];
            state = { email: '', uid: '', joined: false, last: 0, base: {}, pub: {}, rules: null };
            await m.signOut(auth);
            localStorage.removeItem(KEY); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(OLD_STORAGE_KEY); location.reload();
        });
    };
    let soon = 0;
    window.Ortak = { on: () => Boolean(state.uid), links: () => Boolean(state.uid && state.rules),
        async photoSave(id, x) { if (!state.uid || !F || !(x.foto || x.gorsel)) return false; try { const b = F.writeBatch(db); b.set(F.doc(db, 'fotolar', String(id)), { foto: x.foto || '', gorsel: x.gorsel || '' }); await b.commit(); return true; } catch (e) { return false; } },
        async photo(id) { try { const d = await F.getDoc(F.doc(db, 'fotolar', String(id))); return d.exists() ? d.data() : null; } catch (e) { return undefined; } }, changed() { if (state.uid) { clearTimeout(soon); soon = setTimeout(send, 400); render(); } } };
    render(); gate();
    if (state.uid) engine().catch(() => { problem = ''; render(); addEventListener('online', () => engine().catch(() => {}), { once: true }); });
})();
