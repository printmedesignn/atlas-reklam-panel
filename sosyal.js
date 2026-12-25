// Instagram görselleri: kare gönderi, hikaye ve gündüzden akşama hikaye videosu. Ölçü ve fiyat yazmaz.
(() => {
    const $ = id => document.getElementById(id), SITE = 'atlasreklamtabela.com.tr', FPS = 24, SURE = 5.5; // saniye
    const LAFLAR = { neon: 'Neon tabela', kutu: 'Kutu harf tabela', folyo: 'Cam ve vitrin folyosu', isikli: 'Işıklı kutu tabela', totem: 'Totem tabela', arac: 'Araç giydirme' };
    const ETIKET = { neon: '#neontabela #neon #neonyazı', kutu: '#kutuharf #tabela #ışıklıtabela', folyo: '#vitrin #camfolyo #cephegiydirme', isikli: '#ışıklıtabela #tabela', totem: '#totem #tabela', arac: '#araçgiydirme #aracgiydirme' };
    const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let logo = null;
    const logoYukle = async () => { if (logo) return; const im = new Image(); im.src = './simge/simge-192.png'; try { await im.decode(); logo = im; } catch (e) {} };
    const kose = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    // Resmi verilen kutuya doldurur; ox, oy: ortada kalacak nokta (0-1)
    function doldur(c, im, x, y, w, h, r, ox = 0.5, oy = 0.5, yakin = 1) {
        const k = Math.max(w / im.width, h / im.height) * yakin, sw = w / k, sh = h / k, sx = Math.min(im.width - sw, Math.max(0, im.width * ox - sw / 2)), sy = Math.min(im.height - sh, Math.max(0, im.height * oy - sh / 2));
        c.save(); kose(c, x, y, w, h, r); c.clip(); c.drawImage(im, sx, sy, sw, sh, x, y, w, h); c.restore();
    }
    function zemin(c, W, H, im) { // sahnenin bulanık ve koyu hali
        const s = tuval(24, Math.round(24 * H / W)), g = s.getContext('2d'); g.filter = 'none'; doldur(g, im, 0, 0, s.width, s.height, 0); c.imageSmoothingQuality = 'high';
        let a = s; for (const b of [60, 150, 380]) { const n = tuval(b, Math.round(b * H / W)), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, n.width, n.height); a = n; } c.drawImage(a, 0, 0, W, H); // adım adım büyüyünce kareler görünmez
        c.fillStyle = 'rgba(9,11,16,.72)'; c.fillRect(0, 0, W, H);
    }
    const yazi = (c, t, x, y, boy, kalin, renk, en) => { c.fillStyle = renk; do c.font = `${kalin} ${boy}px Inter, sans-serif`; while (c.measureText(t).width > en && --boy > 14); c.fillText(t, x, y); };
    function marka(c, x, y, k) { if (logo) { c.save(); kose(c, x, y, 84 * k, 84 * k, 20 * k); c.clip(); c.drawImage(logo, x, y, 84 * k, 84 * k); c.restore(); } c.textAlign = 'left'; yazi(c, 'ATLAS REKLAM', x + 104 * k, y + 40 * k, 38 * k, 800, '#fff', 600 * k); yazi(c, 'Düzce • Sakarya', x + 104 * k, y + 76 * k, 26 * k, 500, '#cbd5e1', 600 * k); }
    function kare(im, urun, odak) {
        const W = 1080, H = 1080, cv = tuval(W, H), c = cv.getContext('2d'); zemin(c, W, H, im);
        marka(c, 48, 44, 1); doldur(c, im, 48, 172, 984, 700, 28, ...orta(odak));
        c.textAlign = 'left'; yazi(c, urun, 48, 956, 50, 800, '#f59e0b', 984); yazi(c, `Kendi tabelanı tasarla: ${SITE}`, 48, 1016, 32, 600, '#e2e8f0', 984); return cv;
    }
    // Hikaye: Instagram'ın üst ve alt düğmeleri için 250 pikselden fazla boşluk kalır
    const orta = o => [o && o[3] ? (0.5 + o[0]) / 2 : 0.5, 0.5, 1]; // araçta kırpma yazıya doğru kayar, yazı kesilmez
    function hikaye(im, urun, odak, cv = tuval(1080, 1920)) {
        const W = 1080, H = 1920, c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); zemin(c, W, H, im);
        marka(c, 60, 270, 1.15); doldur(c, im, 48, 420, 984, odak ? 656 : 1018, 32, ...orta(odak)); // totem dik durduğu için tek büyük resim olur
        if (odak) { const [ox, oy, en] = odak; doldur(c, im, 48, 1108, 984, 330, 32, ox, oy, Math.max(1.15, Math.min(2.4, 1 / Math.max(0.42, en)))); } // yakından
        c.textAlign = 'left'; yazi(c, urun, 60, 1530, 62, 800, '#f59e0b', 960); yazi(c, 'Kendi tabelanı tasarla', 60, 1590, 38, 600, '#fff', 960); yazi(c, SITE, 60, 1642, 38, 600, '#e2e8f0', 960); return cv;
    }
    async function ver(blob, ad, tur) {
        const file = new File([blob], ad, { type: tur });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); showToast(tur.startsWith('video') ? 'Video indirildi' : 'Görsel indirildi');
    }
    async function kodek(w, h) { // Instagram H.264 ister; olmayan tarayıcıda VP9 denenir
        if (!window.VideoEncoder || !window.VideoFrame) return null;
        for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'vp09.00.40.08']) { const ayar = { codec, width: w, height: h, bitrate: 7e6, framerate: FPS, ...(codec.startsWith('avc') ? { avc: { format: 'avc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(ayar)).supported) return ayar; } catch (e) {} }
        return null;
    }
    async function video(p, urun, odak, say) {
        const cv = tuval(1080, 1920); let ayar = await kodek(cv.width, cv.height); if (!ayar) { cv.width = 720; cv.height = 1280; ayar = await kodek(720, 1280); } if (!ayar) return null;
        const { Muxer, ArrayBufferTarget } = await import('./motor/mp4.js?v=38'), hedef = new ArrayBufferTarget(), kap = new Muxer({ target: hedef, fastStart: 'in-memory', video: { codec: ayar.codec.startsWith('avc') ? 'avc' : 'vp9', width: cv.width, height: cv.height, frameRate: FPS } });
        let hata = null; const enc = new VideoEncoder({ output: (parca, ek) => kap.addVideoChunk(parca, ek), error: e => { hata = e; } }); enc.configure(ayar);
        const n = Math.round(FPS * SURE), hareket = Math.round(FPS * 3.6);
        for (let i = 0; i < n; i++) {
            if (hata) throw hata; if (i <= hareket) hikaye(p.draw(i / hareket), urun, odak, cv);
            const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % FPS === 0 }); f.close();
            if (i % 4 === 0) { say(Math.round(i / n * 100)); await new Promise(r => setTimeout(r)); } while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 10));
        }
        await enc.flush(); if (hata) throw hata; kap.finalize(); return new Blob([hedef.buffer], { type: 'video/mp4' });
    }
    let mesgul = false;
    async function yap(tur, b) {
        if (mesgul) return; const d = Tasarim.get(), iptal = Tasarim.promo(); if (!iptal) { showToast('Önizleme henüz hazırlanıyor'); return; }
        mesgul = true; const eski = b.textContent; b.textContent = 'Hazırlanıyor…'; let p = null;
        try {
            p = await iptal; await logoYukle(); const urun = LAFLAR[d.mode], W = p.lit.width, H = p.lit.height, odak = d.mode === 'totem' ? null : d.mode === 'arac' && !p.box ? [0.57, 0.47, 0.6] : p.box ? [(p.box[0] + p.box[2] / 2) / W, (p.box[1] + p.box[3] / 2) / H, p.box[2] / W, d.mode === 'arac'] : [0.5, 0.45, 0.9], ad = `atlas-${d.mode}-${tur}-${localDate()}`;
            if (tur === 'video') {
                const v = await video(p, urun, odak, y => { b.textContent = `Video %${y}`; }); p.wake(); p = null;
                if (!v) { showToast('Bu tarayıcı video yapamıyor. Chrome ile deneyin ya da "Hikaye"yi seçin.'); return; } hazir(v, `${ad}.mp4`, 'video/mp4'); return;
            }
            const cv = tur === 'kare' ? kare(p.lit, urun, odak) : hikaye(p.lit, urun, odak); p.wake(); p = null;
            await ver(await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)), `${ad}.jpg`, 'image/jpeg');
        } catch (e) { console.error(e); showToast('Hazırlanamadı, tekrar deneyin'); } finally { if (p) p.wake(); mesgul = false; b.textContent = eski; }
    }
    // Paylaşım penceresi yeni bir dokunuş ister: video bitince düğme çıkar
    let adres = '';
    function hazir(blob, ad, tur) {
        if (adres) URL.revokeObjectURL(adres); adres = URL.createObjectURL(blob); const k = $('so-video'); k.classList.remove('hidden');
        k.innerHTML = `<video src="${adres}" controls loop muted autoplay playsinline class="block mx-auto max-h-[50vh] rounded-xl"></video><button type="button" class="w-full mt-2 bg-emerald-500 text-[#0d0f14] text-xs font-bold py-3 rounded-xl">Videoyu Paylaş / İndir</button>`; k.querySelector('button').onclick = () => ver(blob, ad, tur); k.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const yer = $('ds-share'); if (!yer) return;
    const kutu = document.createElement('div'); kutu.className = 'space-y-2'; const D = 'bg-[#0d0f14] border border-[#262c3a] text-slate-200 text-xs font-bold py-2.5 rounded-xl', panel = Boolean($('ds-order'));
    kutu.innerHTML = `<p class="text-[11px] font-semibold text-slate-400">Instagram için hazırla</p><div class="grid grid-cols-3 gap-2"><button type="button" data-so="kare" class="${D}">Gönderi</button><button type="button" data-so="hikaye" class="${D}">Hikaye</button><button type="button" data-so="video" class="${D}">Video</button></div><div id="so-video" class="hidden"></div>${panel ? '<button type="button" data-so-yazi class="text-[11px] font-semibold text-cyan-400">Gönderi yazısını kopyala</button>' : ''}`;
    yer.after(kutu);
    kutu.onclick = async e => {
        const b = e.target.closest('[data-so],[data-so-yazi]'); if (!b) return; if (b.dataset.so) return yap(b.dataset.so, b);
        const m = Tasarim.get().mode; try { await navigator.clipboard.writeText(`${LAFLAR[m]}\n\nKendi tabelanı telefondan tasarla, teklifini iste: ${SITE}\n\n${ETIKET[m]} #düzce #sakarya #atlasreklam`); showToast('Yazı kopyalandı'); } catch (x) { showToast('Kopyalanamadı'); }
    };
})();
