// Müşteri sayfası ile panelin ortak parçası: teklif isteğini linke çevirir ve linkten okur.
(() => {
    const FIRMA = '905444045936'; // tekliflerin geldiği WhatsApp numarası; değişirse yalnız burayı değiştirin
    // Ortak kaydın adresi. Bunlar gizli değildir; kayıtları Firebase'deki güvenlik kuralı korur (kaynak/firestore.rules).
    const FIREBASE = { apiKey: 'AIzaSyAr2wdBgFRvFFAXx9fd3MtXSdA5plASv1M', authDomain: 'atlas-reklam-dd423.firebaseapp.com', projectId: 'atlas-reklam-dd423', appId: '1:424534060281:web:28c0f40717080376690628' };
    const DENEME = false; // yalnız testte: yerel sunucu
    const ROOT = `projects/${FIREBASE.projectId}/databases/(default)/documents`, API = `${DENEME ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/${ROOT}`;
    // Girişsiz yazma: belge yeni olmalı, zamanı sunucu koyar.
    const create = (path, fields, big) => fetch(`${API}:commit?key=${FIREBASE.apiKey}`, { method: 'POST', keepalive: !big, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{ update: { name: `${ROOT}/${path}`, fields }, updateTransforms: [{ fieldPath: 'zaman', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) }).then(r => r.ok, () => false);
    // Müşterinin isteğini ortak kutuya bırakır. Olmazsa sorun değil, aynı istek WhatsApp mesajında da var.
    // Sonuç: 'foto' (resimlerle gitti), 'istek' (yalnız istek gitti), '' (gitmedi)
    async function drop(q, images = {}) {
        const id = `istekler/${q.id}-${token().slice(0, 8)}`, fields = { kod: { stringValue: pack(q) } }, extra = {};
        for (const k of ['foto', 'gorsel']) if (images[k]) extra[k] = { stringValue: images[k] };
        if (Object.keys(extra).length && await create(id, { ...fields, ...extra }, true)) return 'foto';
        return await create(id, fields) ? 'istek' : '';
    }
    const token = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, 'A').replace(/\//g, 'B');
    // Müşterinin gizli linkindeki belge: undefined = bağlantı yok, null = böyle bir belge yok
    async function follow(id) {
        if (!/^\w{20,30}$/.test(id)) return null;
        try {
            const r = await fetch(`${API}/takip/${id}?key=${FIREBASE.apiKey}`, { cache: 'no-store' }); if (r.status === 404) return null; if (!r.ok) return undefined;
            const f = (await r.json()).fields; return { tur: f.tur.stringValue, fiyat: Number(f.fiyat.integerValue ?? f.fiyat.doubleValue), son: Number(f.son.integerValue ?? f.son.doubleValue), ...JSON.parse(f.d.stringValue) };
        } catch (e) { return undefined; }
    }
    const approve = (id, price) => create(`onaylar/${id}`, { fiyat: { integerValue: String(price) } });
    const MODES = ['neon', 'kutu', 'folyo', 'isikli', 'totem', 'arac'];
    const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);
    // 0532..., +90 532..., 532... yazımlarını WhatsApp biçimine çevirir; olmuyorsa boş döner.
    function phone(raw) {
        const s = String(raw ?? '').trim(), abroad = /^(\+|00)/.test(s);
        let d = s.replace(/\D/g, '').replace(/^00/, '').replace(/^900/, '90');
        if (abroad && !d.startsWith('90')) return /^[1-9]\d{7,14}$/.test(d) ? d : ''; // yurt dışı numarası
        if (d.length === 11 && d[0] === '0') d = '9' + d;
        if (d.length === 10) d = '90' + d;
        return /^90[2-9]\d{9}$/.test(d) ? d : '';
    }
    function clean(q) {
        if (!q || typeof q !== 'object' || !MODES.includes(q.mode)) return null;
        const id = Number(q.id);
        return {
            id: Number.isSafeInteger(id) && id > 0 ? id : Date.now(), mode: q.mode,
            params: q.params && typeof q.params === 'object' && !Array.isArray(q.params) ? q.params : {},
            name: str(q.name, 60) || 'İsimsiz müşteri', phone: phone(q.phone) || phone('+' + q.phone), city: str(q.city, 40), note: str(q.note, 300),
            size: str(q.size, 40), text: str(q.text, 60), photo: q.photo === true
        };
    }
    function pack(q) {
        const bytes = new TextEncoder().encode(JSON.stringify(q)); let s = '';
        bytes.forEach(b => { s += String.fromCharCode(b); });
        return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function unpack(code) {
        try {
            if (!code || code.length > 8000) return null;
            const s = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
            return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))));
        } catch (e) { return null; }
    }
    const whatsapp = (to, text) => `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
    function go(url) { if (!window.open(url, '_blank')) location.href = url; }
    // Müşteriye giden linkler hep asıl adresle gider; panel eski adresten veya uygulamadan açılmış olsa da.
    const site = () => (/(^|\.)atlasreklam\.pages\.dev$|\.github\.io$|^www\.atlasreklamtabela\.com\.tr$/.test(location.hostname) ? 'https://atlasreklamtabela.com.tr/' : new URL('./', location.href.split('#')[0]).href);
    window.Teklif = { site, FIRMA, FIREBASE, DENEME, drop, token, follow, approve, phone, clean, pack, unpack, whatsapp, go };
})();
