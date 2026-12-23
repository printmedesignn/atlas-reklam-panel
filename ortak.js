// Müşteri sayfası ile panelin ortak parçası: teklif isteğini linke çevirir ve linkten okur.
(() => {
    const FIRMA = '905444045936'; // tekliflerin geldiği WhatsApp numarası; değişirse yalnız burayı değiştirin
    const MODES = ['neon', 'kutu', 'folyo'];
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
    window.Teklif = { FIRMA, phone, clean, pack, unpack, whatsapp, go };
})();
