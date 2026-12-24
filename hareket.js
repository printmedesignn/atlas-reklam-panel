// Panelin hareketleri: sekme geçişi, pencere açılıp kapanması, liste kayması, sayaçlar, kutlama.
// Yalnızca görünümü oynatır; kayıtlara dokunmaz. Bu dosya yüklenmese de panel aynen çalışır.
(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)'); // telefonda "animasyonları kaldır" açıksa hareket yok
    if (!Element.prototype.animate) return;
    const $ = id => document.getElementById(id), SPRING = 'cubic-bezier(.2,1.25,.35,1)', OUT = 'cubic-bezier(.16,1,.3,1)';
    const move = (el, frames, ms, easing = OUT, more) => calm.matches || !el ? null : el.animate(frames, { duration: ms, easing, fill: 'backwards', ...more });
    const pop = (el, size = 1.12) => move(el, [{ transform: 'scale(1)' }, { transform: `scale(${size})`, offset: 0.4 }, { transform: 'scale(1)' }], 320, 'ease-out');
    const wrap = (name, make) => { const old = window[name]; if (typeof old === 'function') window[name] = make(old); };

    // --- Alt menü: seçili sekmenin altında kayan ışık
    const nav = [...document.querySelectorAll('.nav-btn')], order = nav.map(b => b.dataset.tab), pill = document.createElement('div');
    let tab = 'dashboard';
    pill.className = 'nav-pill'; pill.style.width = `${100 / nav.length}%`;
    nav[0].parentElement.classList.add('relative'); nav[0].parentElement.prepend(pill);

    // --- Sekme geçişi: gidilen yöne göre kayar, kartlar sırayla gelir
    const LISTS = '#dashboard-production-list, #orders-list, #leads-list, #tx-list';
    function enter(name, dir) {
        const items = [...$(`tab-${name}`).children].flatMap(c => {
            const list = c.matches(LISTS) ? c : null;
            return list ? [...list.children] : [c];
        }).filter(el => el.getClientRects().length).slice(0, 9);
        items.forEach((el, i) => move(el, [{ opacity: 0, transform: dir ? `translateX(${dir * 36}px)` : 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 340, OUT, { delay: i * 35 }));
    }
    wrap('switchTab', old => name => {
        const from = order.indexOf(tab), to = order.indexOf(name);
        old(name);
        if (name === tab) return;
        tab = name;
        window.scrollTo({ top: 0, behavior: 'instant' });
        pill.style.transform = `translateX(${to * 100}%)`;
        pop(nav[to].querySelector('svg'), 1.28);
        if (window.Neon) Neon.cizgi(Math.sign(to - from));
        enter(name, Math.sign(to - from));
        glowNew(name);
    });

    // --- Pencereler: alttan yaylanarak gelir, aşağı kayarak gider
    const overlay = $('modal-overlay');
    let closing = null;
    function stopClosing() { if (closing) closing.forEach(a => a.cancel()); closing = null; overlay.inert = false; }
    wrap('openModal', old => id => {
        const fresh = overlay.classList.contains('hidden') || closing;
        stopClosing(); old(id);
        if (fresh) move(overlay, [{ opacity: 0 }, { opacity: 1 }], 180, 'ease-out');
        const small = id === 'modal-confirm';
        move($(id), [{ opacity: small ? 0 : 1, transform: small ? 'scale(.85)' : 'translateY(100%)' }, { opacity: 1, transform: 'none' }], small ? 260 : 380, small ? SPRING : OUT);
    });
    wrap('closeAllModals', old => e => {
        if (e && e.target !== e.currentTarget) return;
        const box = overlay.querySelector('.modal-box:not(.hidden)');
        if (calm.matches || !box || document.hidden || overlay.classList.contains('hidden')) { stopClosing(); return old(); }
        if (closing) return;
        overlay.inert = true; // kapanırken ikinci dokunuş aynı kaydı iki kez eklemesin
        const small = box.id === 'modal-confirm';
        closing = [
            box.animate([{ transform: 'none', opacity: 1 }, { transform: small ? 'scale(.9)' : 'translateY(100%)', opacity: small ? 0 : 1 }], { duration: 200, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }),
            overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }),
        ];
        closing[1].onfinish = () => { old(); stopClosing(); };
    });

    // --- Bildirim
    wrap('showToast', old => msg => {
        old(msg);
        move($('toast'), [{ opacity: 0, transform: 'translate(-50%,-24px) scale(.9)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)' }], 340, SPRING);
    });

    // --- Listeler: silinen kaybolur, kalanlar yerine kayar, yeni gelen parlar
    const justAdded = id => Date.now() - Number(id) < 2500; // kayıt numarası eklenme anıdır
    const cards = box => new Map([...box.querySelectorAll(':scope > [data-id]')].map(el => [el.dataset.id, el]));
    const shine = el => move(el, [{ boxShadow: '0 0 0 2px #f59e0b, 0 0 26px rgba(245,158,11,.55)' }, { boxShadow: '0 0 0 2px rgba(245,158,11,0), 0 0 26px rgba(245,158,11,0)' }], 1300, 'ease-out');
    const glowNew = name => document.querySelectorAll(`#tab-${name} [data-id]`).forEach(el => { if (justAdded(el.dataset.id)) shine(el); });
    function watchList(fn, id) {
        let first = true;
        wrap(fn, old => () => {
            const box = $(id), shown = box.getClientRects().length > 0 && !calm.matches;
            const before = new Map([...cards(box)].map(([k, el]) => [k, { el, r: shown ? el.getBoundingClientRect() : null, s: el.dataset.status }]));
            old();
            const now = cards(box), start = first; first = false;
            if (start || !shown) return;
            const seen = r => r.bottom > 0 && r.top < innerHeight;
            let n = 0;
            now.forEach((el, k) => {
                const was = before.get(k), r = el.getBoundingClientRect();
                if (!was) { if (seen(r)) move(el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 300, OUT, { delay: Math.min(n++, 6) * 30 }); if (justAdded(k)) shine(el); return; }
                const dy = was.r.top - r.top;
                if (Math.abs(dy) > 1 && (seen(r) || seen(was.r))) move(el, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 360);
                if (was.s !== el.dataset.status) pop(el.querySelector('[data-badge]'), 1.18);
            });
            before.forEach((was, k) => {
                if (now.has(k) || !seen(was.r)) return;
                const g = was.el; // eski kart, yerinde sönerek gider
                g.removeAttribute('data-id'); g.inert = true;
                Object.assign(g.style, { position: 'fixed', left: was.r.left + 'px', top: was.r.top + 'px', width: was.r.width + 'px', margin: 0, zIndex: 10, pointerEvents: 'none' });
                document.body.append(g);
                const a = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
                a.onfinish = a.oncancel = () => g.remove();
            });
        });
    }
    watchList('renderDashboard', 'dashboard-production-list');
    watchList('renderOrders', 'orders-list');
    watchList('renderLeads', 'leads-list');
    watchList('renderFinance', 'tx-list');

    // --- Sayaçlar: rakam eski değerden yenisine akar, sonunda panelin yazdığı değer aynen kalır
    const runs = new Map(), last = new Map(), read = t => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));
    function count(id) {
        const el = $(id), text = el.textContent, to = read(text), from = last.has(id) ? last.get(id) : 0;
        cancelAnimationFrame(runs.get(id)); last.set(id, to);
        if (calm.matches || document.hidden || from === to || !Number.isFinite(to)) return;
        const money = text.includes('₺'), t0 = performance.now();
        const step = t => {
            const k = Math.min(1, Math.max(0, (t - t0) / 650));
            if (k === 1) { el.textContent = text; return; }
            const v = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
            el.textContent = money ? formatTL(v) : v;
            runs.set(id, requestAnimationFrame(step));
        };
        runs.set(id, requestAnimationFrame(step));
    }
    wrap('renderDashboard', old => () => { old(); ['kpi-active-orders', 'kpi-pending-balance', 'kpi-net-cash', 'kpi-warm-leads'].forEach(count); });
    wrap('renderFinance', old => () => { old(); ['fin-income', 'fin-expense', 'fin-net'].forEach(count); });

    // --- Kutlama: iş teslim edilince veya ödeme alınınca konfeti
    function confetti(x, y) {
        if (calm.matches || document.hidden) return;
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:60';
        document.body.append(box);
        const colors = ['#f59e0b', '#22d3ee', '#34d399', '#fb7185', '#fde68a'];
        for (let i = 0; i < 26; i++) {
            const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110, dx = Math.cos(a) * d, dy = Math.sin(a) * d - 60;
            p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:7px;height:${i % 2 ? 7 : 11}px;border-radius:${i % 3 ? 2 : 9}px;background:${colors[i % 5]}`;
            box.append(p);
            p.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${a * 200}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${dx * 1.2}px,${dy + 190}px) rotate(${a * 400}deg)`, opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
        }
        setTimeout(() => box.remove(), 1200);
    }
    wrap('advanceOrderStatus', old => id => {
        const r = document.activeElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
        old(id);
        const o = appData.orders.find(x => x.id === id);
        if (o && o.status === 'Teslim Edildi') confetti(r && r.width ? r.left + r.width / 2 : innerWidth / 2, r && r.width ? r.top : innerHeight / 3);
    });
    wrap('submitOrderPayment', old => e => {
        const n = appData.transactions.length;
        old(e);
        if (appData.transactions.length > n) confetti(innerWidth / 2, innerHeight / 2.5);
    });

    // --- Tasarım: seçim değişince eski görüntü yenisine erir, fiyat zıplar, neon yanarken titrer
    const view = $('ds-canvas');
    function melt() {
        if (calm.matches || !view.width || !view.offsetWidth || !$('ds-loading').classList.contains('hidden')) return;
        view.parentElement.querySelectorAll('.ds-melt').forEach(x => x.remove());
        const c = document.createElement('canvas'); c.width = view.offsetWidth * 2; c.height = view.offsetHeight * 2;
        c.getContext('2d').drawImage(view, 0, 0, c.width, c.height);
        c.className = 'ds-melt';
        c.style.cssText = `position:absolute;left:${view.offsetLeft}px;top:${view.offsetTop}px;width:${view.offsetWidth}px;height:${view.offsetHeight}px;border-radius:16px;pointer-events:none`;
        view.after(c);
        const a = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 90, easing: 'ease-in-out', fill: 'both' });
        a.onfinish = () => c.remove();
    }
    const flicker = () => move(view, [1, .35, .9, .3, 1, .6, 1].map(b => ({ filter: `brightness(${b})` })), 620, 'steps(1, end)', { delay: 420, fill: 'none' });
    document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('#ds-controls [data-pick], #ds-modes [data-mode]');
        if (!b || b.getAttribute('aria-pressed') === 'true') return;
        melt();
        if (b.dataset.mode === 'neon' || b.dataset.pick === 'light') flicker();
    }, true);
    ['ds-badge', 'c-sum-final'].forEach(id => {
        let text = $(id).textContent, at = 0;
        new MutationObserver(() => {
            const t = $(id).textContent, now = Date.now();
            if (t !== text && now - at > 250) { at = now; pop($(id), id === 'ds-badge' ? 1.15 : 1.06); }
            text = t;
        }).observe($(id), { childList: true, characterData: true, subtree: true });
    });

    addEventListener('load', () => enter('dashboard', 0));
})();
