// Ortak kayıt: giriş yapan telefonlar aynı siparişleri görür. Kayıtlar telefonda da durur, internet yokken panel çalışır.
// Her sipariş/müşteri/kasa kaydı ayrı belgedir (kayit/<liste>-<id>), böylece iki telefon birbirinin işini ezmez.
(() => {
    const ZORUNLU = true; // true: giriş yapmayan kimse paneli açamaz
    const LISTS = ['orders', 'leads', 'transactions', 'savedCosts', 'savedDesigns', 'quotes'], SETTINGS = ['whatsapp', 'cutBeds', 'designPrices'];
    const KEY = 'atlas_ortak', $ = id => document.getElementById(id);
    // base: sunucudaki son hâlin özeti; telefondaki kayıt bundan farklıysa gönderilecek demektir.
    let state = { email: '', uid: '', joined: false, last: 0, base: {} };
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
    const pending = () => { const now = local(), out = []; for (const k in now) if (state.base[k] !== hash(now[k])) out.push([k, now[k]]); for (const k in state.base) if (!(k in now)) out.push([k, null]); return out; };

    let F = null, auth = null, db = null, stops = [], live = false, sending = false, problem = '', timer = 0;
    async function engine() {
        if (F) return F;
        const m = await import('./motor/veri.js?v=15'), app = m.initializeApp(Teklif.FIREBASE);
        auth = m.initializeAuth(app, { persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence] }); db = m.getFirestore(app);
        if (Teklif.DENEME) { m.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); m.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
        F = m;
        m.onAuthStateChanged(auth, user => (user ? listen(user) : stop()));
        return m;
    }
    function stop() { stops.forEach(f => f()); stops = []; live = false; if (state.uid) problem = 'Oturum kapanmış, yeniden giriş yapın.'; render(); if (ZORUNLU) open(true); }
    function listen(user) {
        stops.forEach(f => f()); stops = []; problem = '';
        if (state.uid !== user.uid) state = { email: user.email, uid: user.uid, joined: false, last: 0, base: {} };
        saveState(); render(); gate();
        const failed = e => { live = false; problem = e.code === 'permission-denied' ? 'Bu hesabın yetkisi yok. Güvenlik kuralındaki e-postayı kontrol edin.' : 'Bağlantı kurulamadı.'; console.warn(e.code); render(); };
        // Yalnız son görülenden sonra değişenler okunur; saat farklarına karşı 10 dakika geriden başlanır.
        const from = F.Timestamp.fromMillis(Math.max(0, state.last - 600000));
        stops.push(F.onSnapshot(F.query(F.collection(db, 'kayit'), F.where('t', '>', from), F.orderBy('t')), { includeMetadataChanges: true }, snap => {
            if (snap.metadata.fromCache) { live = false; render(); return; }
            const first = !live; live = true; problem = '';
            take(first ? snap.docs : snap.docChanges().filter(c => c.type !== 'removed').map(c => c.doc));
            if (first) inbox();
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
        const work = pending().slice(0, 300); if (!work.length) { render(); return; }
        sending = true; render();
        try {
            const batch = F.writeBatch(db);
            for (const [k, json] of work) batch.set(F.doc(db, 'kayit', k), { d: json, t: F.serverTimestamp() });
            await batch.commit();
            for (const [k, json] of work) if (json === null) delete state.base[k]; else state.base[k] = hash(json);
            saveState(); sending = false; clearInbox(); send();
        } catch (e) { sending = false; problem = e.code === 'permission-denied' ? 'Bu hesabın yetkisi yok.' : 'Kayıtlar gönderilemedi, tekrar denenecek.'; console.warn(e.code); clearTimeout(timer); timer = setTimeout(send, 30000); render(); }
    }
    // Müşteri sayfasından gelen istekler: panele alınır, ortak kayda geçince kutudan silinir.
    const received = new Map();
    function inbox() {
        stops.push(F.onSnapshot(F.query(F.collection(db, 'istekler'), F.orderBy('zaman'), F.limit(50)), snap => {
            for (const c of snap.docChanges()) {
                if (c.type !== 'added') continue;
                const q = Teklif.unpack(c.doc.data().kod);
                if (q) TeklifKutusu.add(q);
                received.set(c.doc.id, q ? `quotes-${q.id}` : '');
            }
            clearInbox();
        }, e => console.warn(e.code)));
    }
    function clearInbox() { const now = local(); for (const [id, key] of received) if (!key || state.base[key] || !(key in now)) { received.delete(id); F.deleteDoc(F.doc(db, 'istekler', id)).catch(() => received.set(id, key)); } }

    function render() {
        const box = $('sync-box'); if (!box) return;
        const n = state.uid ? pending().length : 0;
        const [dot, text] = !state.uid ? ['bg-slate-500', 'Kapalı. Kayıtlar yalnız bu telefonda.'] : problem ? ['bg-rose-500', problem] : !live ? ['bg-amber-500', n ? `İnternet bekleniyor, ${n} değişiklik gönderilecek.` : 'Bağlanıyor…'] : n ? ['bg-amber-500', 'Kaydediliyor…'] : ['bg-emerald-500', 'Açık. Tüm kayıtlar güvende.'];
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
            state = { email: '', uid: '', joined: false, last: 0, base: {} };
            await m.signOut(auth);
            localStorage.removeItem(KEY); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(OLD_STORAGE_KEY); location.reload();
        });
    };
    let soon = 0;
    window.Ortak = { on: () => Boolean(state.uid), changed() { if (state.uid) { clearTimeout(soon); soon = setTimeout(send, 400); render(); } } };
    render(); gate();
    if (state.uid) engine().catch(() => { problem = ''; render(); addEventListener('online', () => engine().catch(() => {}), { once: true }); });
})();
