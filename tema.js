// Gece / gündüz görünümü. Sayfa çizilmeden önce çalışır ki ekran yanıp sönmesin. Renkler: kaynak/tema.mjs
(() => {
    const KEY = 'atlas_tema', root = document.documentElement;
    const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    // Seçim yapılmadıysa panel karanlıktır, müşteri ve usta sayfası telefonun ayarına uyar.
    const day = () => { const v = read(); return v ? v === 'gunduz' : root.dataset.tema === 'telefon' && matchMedia('(prefers-color-scheme: light)').matches; };
    function apply() {
        const on = day(), meta = document.querySelector('meta[name=theme-color]'); root.classList.toggle('gunduz', on);
        if (meta && root.dataset.tema === 'telefon') meta.content = on ? '#eef1f5' : '#0d0f14';
        document.querySelectorAll('[data-tema-sec]').forEach(b => b.setAttribute('aria-label', on ? 'Gece görünümüne geç' : 'Gündüz görünümüne geç'));
    }
    apply();
    document.addEventListener('DOMContentLoaded', apply);
    matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', apply);
    addEventListener('storage', e => { if (e.key === KEY) apply(); });
    document.addEventListener('click', e => { if (!e.target.closest('[data-tema-sec]')) return; try { localStorage.setItem(KEY, day() ? 'gece' : 'gunduz'); } catch (x) { root.classList.toggle('gunduz'); return; } apply(); });
})();
