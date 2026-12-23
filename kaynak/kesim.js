// Lazer kesim çizimi: yazıyı gerçek harf eğrilerinden çıkarır, birleştirir, kontur ekler, DXF yazar. Ölçüler mm.
// Derlenmiş hali: ../kesim/kesim.js
import * as hb from 'harfbuzzjs';
import { union, intersect, inflatePaths, FillRule, JoinType, EndType, area } from 'clipper2-ts';
import TEMPLATE from './kesim-sablon.dxf';

const U = 10000;      // tamsayı hassasiyeti: 1 mm = 10000 birim
const TOL = 0.004;    // eğriler en çok 0,004 mm sapmayla çizgiye çevrilir
const fonts = new Map();

function loadFont(name) {
    if (!fonts.has(name)) {
        const job = (async () => {
            const r = await fetch(new URL('../fonts/cizim/' + name.replace(/ /g, '') + '.ttf', import.meta.url));
            if (!r.ok) throw new Error('Yazı tipi indirilemedi');
            const face = new hb.Face(new hb.Blob(await r.arrayBuffer()));
            return { font: new hb.Font(face), upem: face.upem };
        })();
        job.catch(() => fonts.delete(name));
        fonts.set(name, job);
    }
    return fonts.get(name);
}

// Harfleri tarayıcıdaki gibi dizer (bitişik el yazısı bağlantıları ve harf araları dahil).
function shape(f, str) {
    const buf = new hb.Buffer(); buf.addText(str); buf.guessSegmentProperties(); hb.shape(f.font, buf);
    const out = [], missing = []; let x = 0;
    for (const g of buf.getGlyphInfosAndPositions()) {
        if (!g.codepoint) missing.push(String.fromCodePoint(str.codePointAt(g.cluster)));
        out.push({ path: f.font.glyphToJson(g.codepoint), x: x + g.xOffset, y: g.yOffset });
        x += g.xAdvance;
    }
    return { glyphs: out, missing };
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function away(p, a, b) { // noktanın a-b doğrusuna uzaklığı
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    return l < 1e-9 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l;
}
function curve(out, a, b, c, d, tol, depth = 0) {
    // en az iki kez bölünür: S biçimli eğrilerde yanlış "düz" kararı verilmesin
    if (depth > 1 && (depth > 14 || Math.max(away(b, a, d), away(c, a, d)) * 0.75 <= tol)) { out.push(d); return; }
    const ab = mix(a, b, 0.5), bc = mix(b, c, 0.5), cd = mix(c, d, 0.5), abc = mix(ab, bc, 0.5), bcd = mix(bc, cd, 0.5), m = mix(abc, bcd, 0.5);
    curve(out, a, ab, abc, m, tol, depth + 1); curve(out, m, bcd, cd, d, tol, depth + 1);
}
function flatten(commands, tol) {
    const rings = []; let ring = null, at = [0, 0];
    for (const { type, values: v } of commands) {
        if (type === 'M') { at = [v[0], v[1]]; ring = [at]; rings.push(ring); }
        else if (type === 'L') { at = [v[0], v[1]]; ring.push(at); }
        else if (type === 'Q') { const q = [v[0], v[1]], e = [v[2], v[3]]; curve(ring, at, mix(at, q, 2 / 3), mix(e, q, 2 / 3), e, tol); at = e; }
        else if (type === 'C') { const e = [v[4], v[5]]; curve(ring, at, [v[0], v[1]], [v[2], v[3]], e, tol); at = e; }
    }
    return rings.filter(r => r.length > 2);
}
function bounds(rings) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
// Üst üste gelen ve düz çizgi üstünde kalan gereksiz noktaları atar.
function tidy(ring) {
    const p = ring.filter((v, i) => { const n = ring[(i + 1) % ring.length]; return Math.hypot(v[0] - n[0], v[1] - n[1]) > 0.001; }), out = [];
    let skipped = [];
    p.forEach((v, i) => {
        const a = out[out.length - 1], n = p[(i + 1) % p.length];
        skipped.push(v); // atlanan bütün noktalar yeni çizgiye 0,001 mm'den yakın kalmalı
        if (!a || skipped.length > 200 || skipped.some(q => away(q, a, n) > 0.001)) { out.push(v); skipped = []; }
    });
    return out;
}
const toInt = rings => rings.map(r => r.map(([x, y]) => ({ x: Math.round(x * U), y: Math.round(y * U) })));
const toMm = paths => paths.map(p => ({ hole: area(p) < 0, pts: tidy(p.map(q => [q.x / U, q.y / U])) })).filter(r => r.pts.length > 2);
// Önce iç boşluklar, sonra dış hatlar: parça yerinden oynamadan içi kesilir.
const leftOf = r => r.pts.reduce((m, p) => Math.min(m, p[0]), Infinity);
const cutOrder = list => list.sort((a, b) => (b.hole - a.hole) || (leftOf(a) - leftOf(b)));
const lengthOf = list => list.reduce((t, r) => t + r.pts.reduce((s, p, i) => { const n = r.pts[(i + 1) % r.pts.length]; return s + Math.hypot(n[0] - p[0], n[1] - p[1]); }, 0), 0);

// Tabelanın dış kesimi: her yerde harften en az `margin` mm uzakta, tek parça.
function backing(solid, shape, margin) {
    const grow = (p, d) => union(inflatePaths(p, d * U, JoinType.Round, EndType.Polygon, 2, 0.01 * U), FillRule.NonZero), outer = p => p.filter(r => area(r) > 0);
    if (shape !== 'wrap') {
        const b = bounds(solid.map(r => r.map(p => [p.x / U, p.y / U]))), x0 = b.x0 - margin, y0 = b.y0 - margin, x1 = b.x1 + margin, y1 = b.y1 + margin;
        if (shape === 'rect') return toInt([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]);
        const r = Math.min(margin, 50), core = toInt([[[x0 + r, y0 + r], [x1 - r, y0 + r], [x1 - r, y1 - r], [x0 + r, y1 - r]]]);
        return grow(core, r);
    }
    // Kelime araları ve noktalar ayrı parça kalmasın: önce geniş sar, sonra geri daralt. Köprüler ince kalırsa daha geniş sarılır.
    const size = bounds(solid.map(r => r.map(p => [p.x / U, p.y / U]))), limit = Math.max(size.w, size.h) + margin;
    for (let reach = margin * 1.6; ; reach *= 1.35) {
        const wide = outer(grow(solid, reach)), fit = outer(grow(wide, margin - reach));
        if (reach > limit || (fit.length === 1 && outer(grow(fit, -margin * 0.6)).length === 1)) return fit;
    }
}

const boxOf = paths => bounds(paths.map(r => r.map(p => [p.x / U, p.y / U])));

// Tablaya sığmayan zemin için ek yerleri: mümkünse harflerin arasından geçer.
function seams(from, to, max, busy) {
    const cuts = []; let at = from, crossed = false;
    while (to - at > max + 1e-6 && cuts.length < 60) {
        const free = x => !busy.some(([a, b]) => x > a && x < b), tries = [at + max, ...busy.map(b => b[0] - 0.5)].filter(x => x <= at + max && x >= at + max * 0.35 && free(x));
        const cut = tries.length ? Math.max(...tries) : at + max;
        if (!tries.length) crossed = true;
        cuts.push(cut); at = cut;
    }
    return { cuts, crossed };
}
function cellsFor(plate, letters, bed) {
    const b = boxOf(plate), L = letters.map(r => boxOf([r])), busy = (lo, hi) => L.map(o => [o[lo] - 1, o[hi] + 1]);
    const plan = (w, h) => { const x = seams(b.x0, b.x1, w, busy('x0', 'x1')), y = seams(b.y0, b.y1, h, busy('y0', 'y1')); return { x, y, n: (x.cuts.length + 1) * (y.cuts.length + 1), crossed: x.crossed || y.crossed }; };
    const best = [plan(bed[0], bed[1]), plan(bed[1], bed[0])].sort((p, q) => (p.crossed - q.crossed) || (p.n - q.n))[0], xs = [b.x0 - 1, ...best.x.cuts, b.x1 + 1], ys = [b.y0 - 1, ...best.y.cuts, b.y1 + 1], cells = [];
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) cells.push({ rect: toInt([[[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]]), dx: i * 20, dy: j * 20 });
    return { cells, crossed: best.crossed };
}

// Delikler zeminin kenarından `inset` mm içeride, istenen noktaya en yakın ve harften uzak yere konur.
function drill(plate, solid, targets, d, inset, taken) {
    const lane = inflatePaths(plate, -inset * U, JoinType.Miter, EndType.Polygon, 4), spots = [], out = [];
    for (const ring of lane) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / U / 4)); for (let k = 0; k < n; k++) spots.push([(p.x + (q.x - p.x) * k / n) / U, (p.y + (q.y - p.y) * k / n) / U]); });
    const edges = solid.map(r => r.map(p => [p.x / U, p.y / U])), clear = d / 2 + 2;
    const segment = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const inside = p => edges.reduce((c, r) => r.reduce((k, a, i) => { const b = r[(i + 1) % r.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !k : k; }, c), false);
    const ok = p => [...taken, ...out].every(o => Math.hypot(o.x - p[0], o.y - p[1]) > (o.d + d) / 2 + 5) && !inside(p) && edges.every(r => r.every((a, i) => segment(p, a, r[(i + 1) % r.length]) > clear));
    for (const t of targets) {
        const spot = spots.map(p => [Math.hypot(p[0] - t[0], p[1] - t[1]), p]).sort((a, b) => a[0] - b[0]).find(([, p]) => ok(p));
        if (!spot) return null;
        out.push({ x: spot[1][0], y: spot[1][1], d });
    }
    return out;
}

// Harf içi kablo delikleri: harfler toplam kablo en kısa olacak şekilde birbirine bağlanır, her atlamada delikler karşılıklı en yakın yere konur.
// Beslemesi olan harfe ana kablo için de delik düşer. Delik harf kenarından en az `edge` mm içeridedir; ince harfte pay azaltılır.
function wiring(solid, { d, edge, feed, cells }) {
    const mm = p => [p.x / U, p.y / U], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), outer = solid.filter(p => area(p) > 0), inner = solid.filter(p => area(p) < 0);
    const step = Math.max(0.4, Math.max(boxOf(solid).w, boxOf(solid).h) / 2500), islands = [], thin = [];
    for (const o of outer) {
        const body = intersect([o, ...inner], [o], FillRule.NonZero), box = boxOf([o]); let room = [];
        for (const e of [...new Set([edge, Math.min(edge, 1), Math.min(edge, 0.5)])]) {
            room = inflatePaths(body, -(d / 2 + e) * U, JoinType.Round, EndType.Polygon, 2, 0.01 * U);
            if (cells) room = cells.flatMap(c => intersect(room, inflatePaths(c.rect, -(d / 2 + 1) * U, JoinType.Miter, EndType.Polygon, 2), FillRule.NonZero)); // ek yerine delik gelmez
            if (room.length) break;
        }
        const pts = []; for (const r of room) r.forEach((p, i) => { const a = mm(p), b = mm(r[(i + 1) % r.length]), n = Math.max(1, Math.ceil(far(a, b) / step)); for (let k = 0; k < n; k++) { const q = mix(a, b, k / n); if (!pts.length || far(q, pts[pts.length - 1]) >= step * 0.9) pts.push(q); } });
        if (pts.length) islands.push({ box, pts, few: pts.filter((_, i) => i % Math.ceil(pts.length / 140) === 0), holes: [] }); else thin.push(box);
    }
    // Eşit uzaklıkta alttaki seçilir: kablolar aynı hizada durur
    const nearest = (A, B) => { let best = Infinity, pair = null; for (const p of A) for (const q of B) { const c = far(p, q) + (p[1] + q[1]) * 0.001; if (c < best) { best = c; pair = [p, q]; } } return pair; };
    // Bütün noktalar yerine önce yakın olabilecekler ayıklanır, sonuç aynıdır
    const closest = (a, b) => {
        const gap = o => o.few.reduce((m, p, i) => Math.max(m, i ? Math.min(far(p, o.few[i - 1]), step * 200) : 0), 0) + step * 2, [p, q] = nearest(a.few, b.few), D = far(p, q) + 1;
        const keep = (A, o) => { const lim = D + gap(o); return A.filter(x => o.few.some(y => far(x, y) <= lim)); }, A = keep(a.pts, b); return nearest(A, keep(b.pts, a));
    };
    const links = [];
    islands.forEach((a, i) => islands.slice(0, i).forEach((b, j) => { const [p, q] = nearest(a.few, b.few); links.push([far(p, q), i, j]); }));
    const group = islands.map((_, i) => i), root = i => (group[i] === i ? i : root(group[i])), routes = [], spacing = d + 2;
    const settle = (own, p, to, limit) => { // yakında delik varsa o kullanılır, harf boşuna delinmez
        const near = own.holes.filter(h => far(h, to) <= limit || far(h, p) < spacing).sort((x, y) => far(x, to) - far(y, to))[0]; if (near) return near;
        own.holes.push(p); return p;
    };
    for (const [, i, j] of links.sort((x, y) => x[0] - y[0])) {
        if (root(i) === root(j)) continue; group[root(i)] = root(j);
        const a = islands[i], b = islands[j], [p, q] = closest(a, b), limit = far(p, q) + d, from = settle(a, p, q, limit); routes.push([from, settle(b, q, from, far(from, q) + d)]);
    }
    if (islands.length) {
        const at = p => far(p, feed), own = islands.map(o => [o, o.few.reduce((m, p) => Math.min(m, at(p)), Infinity)]).sort((x, y) => x[1] - y[1])[0][0], p = own.pts.reduce((m, q) => (at(q) < at(m) ? q : m));
        routes.feed = settle(own, p, feed, at(p) * 1.3 + d);
    }
    const edges = solid.map(r => r.map(mm)), inside = p => edges.reduce((c, r) => r.reduce((k, a, i) => { const b = r[(i + 1) % r.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !k : k; }, c), false);
    const seen = routes.map(([p, q]) => { const n = Math.max(20, Math.min(120, Math.ceil(far(p, q)))); let out = 0; for (let k = 0; k < n; k++) if (!inside(mix(p, q, (k + 0.5) / n))) out++; return far(p, q) * out / n; });
    return { holes: islands.flatMap(o => o.holes), routes, feed: routes.feed, seen, thin: thin.length };
}

// Logo resmini (gri değerler, 0-255) düzgün kenarlı kapalı çizgilere çevirir. Birim: piksel, y yukarı.
export function trace({ data, w, h }, level, dark) {
    const W = w + 2, H = h + 2, v = (x, y) => { const g = x < 1 || y < 1 || x > w || y > h ? (dark ? 255 : 0) : data[(y - 1) * w + x - 1]; return dark ? level - g : g - level; };
    const next = new Map(), key = (x, y, side) => (y * W + x) * 2 + side, spot = new Map();
    const cross = (x, y, side) => { const k = key(x, y, side); if (!spot.has(k)) { const a = v(x, y), b = side ? v(x, y + 1) : v(x + 1, y), t = Math.min(0.98, Math.max(0.02, a / (a - b))); spot.set(k, side ? [x, y + t] : [x + t, y]); } return k; };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const a = v(x, y) > 0, b = v(x + 1, y) > 0, c = v(x + 1, y + 1) > 0, d = v(x, y + 1) > 0, code = a | b << 1 | c << 2 | d << 3; if (!code || code === 15) continue;
        const T = () => cross(x, y, 0), R = () => cross(x + 1, y, 1), B = () => cross(x, y + 1, 0), L = () => cross(x, y, 1), go = (p, q) => next.set(p, q);
        switch (code) { // dolu taraf hep solda
            case 1: go(T(), L()); break; case 2: go(R(), T()); break; case 3: go(R(), L()); break; case 4: go(B(), R()); break;
            case 5: go(T(), L()); go(B(), R()); break; case 6: go(B(), T()); break; case 7: go(B(), L()); break; case 8: go(L(), B()); break;
            case 9: go(T(), B()); break; case 10: go(R(), T()); go(L(), B()); break; case 11: go(R(), B()); break; case 12: go(L(), R()); break;
            case 13: go(T(), R()); break; case 14: go(L(), T()); break;
        }
    }
    const rings = [];
    for (const start of [...next.keys()]) {
        if (!next.has(start)) continue;
        const ring = []; let k = start;
        while (next.has(k)) { ring.push(spot.get(k)); const n = next.get(k); next.delete(k); k = n; }
        const size = Math.abs(ring.reduce((t, p, i) => { const q = ring[(i + 1) % ring.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
        if (size > Math.max(12, w * h * 0.00002)) rings.push(ring); // toz ve lekeler atılır
    }
    return rings.map(r => smooth(r).map(([x, y]) => [x, -y]));
}
// Köşeler korunur, aradaki piksel dalgası yumuşatılır.
function smooth(r) {
    const n = r.length; if (n < 12) return r;
    const corner = r.map((p, i) => { const a = r[(i + n - 4) % n], b = r[(i + 4) % n], ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]; return (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) < 0.75; });
    let q = r;
    for (let k = 0; k < 6; k++) q = q.map((p, i) => { if (corner[i]) return p; const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    return q;
}

// spec.logo: { rings, width } verilirse yazı yerine logo çizilir. spec: { plate: '' | 'wrap' | 'rect' | 'round', margin (mm), text, font, align, vertical, cap veya width (mm), gap (mm), letters, outline, outerOnly }
export async function draw(spec) {
    const made = spec.logo ? logoShape(spec.logo) : await textShape(spec);
    if (made.error) return made;
    return finish(spec, made.solid, made.cap);
}
function logoShape({ rings, width }) {
    if (!rings.length) return { error: 'Logoda kesilecek şekil bulunamadı. Ayarı değiştirin.' };
    const k = width / bounds(rings).w, solid = union(toInt(rings.map(r => r.map(([x, y]) => [x * k, y * k]))), FillRule.EvenOdd);
    return solid.length ? { solid, cap: 0 } : { error: 'Logoda kesilecek şekil bulunamadı.' };
}
async function textShape(spec) {
    let rows = spec.text.split('\n').map(r => r.trim()).filter(Boolean);
    if (spec.vertical) rows = [...rows.join('')].filter(ch => ch !== ' ');
    if (!rows.length) return { error: 'Önce yazı yazın.' };
    const f = await loadFont(spec.font), shaped = rows.map(r => shape(f, r)), missing = [...new Set(shaped.flatMap(s => s.missing))];
    if (missing.length) return { error: `Bu yazı tipinde şu karakter yok: ${missing.join(' ')} Başka yazı tipi seçin veya karakteri silin.` };

    const capUnits = bounds(shape(f, 'H').glyphs.flatMap(g => flatten(g.path, 1))).y1; // taban çizgisinden yukarısı (ekrandaki ölçüyle aynı)
    const place = (scale, tol) => { // yazı tipi biriminden mm'ye
        const lines = shaped.map(s => s.glyphs.flatMap(g => flatten(g.path, tol / scale).map(r => r.map(([x, y]) => [(x + g.x) * scale, (y + g.y) * scale]))));
        const box = lines.map(bounds), full = Math.max(...box.map(b => b.w)), em = f.upem * scale, ys = [0];
        for (let i = 1; i < box.length; i++) ys[i] = ys[i - 1] + (spec.vertical ? capUnits * 1.6 * scale : Math.max(em * 1.12, box[i].y1 - box[i - 1].y0 + em * 0.04)); // satırlar birbirine değmez
        return lines.flatMap((rings, i) => {
            const free = full - box[i].w, dx = (spec.align === 'left' ? 0 : spec.align === 'right' ? free : free / 2) - box[i].x0;
            return rings.map(r => r.map(([x, y]) => [x + dx, y - ys[i]]));
        });
    };
    const scale = spec.cap ? spec.cap / capUnits : spec.width / bounds(place(1, 1)).w;
    if (!Number.isFinite(scale) || scale <= 0) return { error: 'Bu yazıdan çizim çıkmadı.' };

    return { solid: union(toInt(place(scale, TOL)), FillRule.NonZero), cap: capUnits * scale };
}
function finish(spec, solid, cap) {
    let outline = spec.outline ? union(inflatePaths(solid, spec.gap * U, JoinType.Round, EndType.Polygon, 2, TOL * U), FillRule.NonZero) : [];
    if (spec.outerOnly) outline = union(outline.filter(p => area(p) > 0), FillRule.NonZero);
    const plate = spec.plate ? backing(solid, spec.plate, spec.margin) : [], whole = boxOf(plate.length ? plate : [...solid, ...outline]);
    let cells = [null], crossed = false;
    if (spec.bed && plate.length) ({ cells, crossed } = cellsFor(plate, (outline.length ? outline : solid).filter(p => area(p) > 0), spec.bed));
    const wires = spec.led ? wiring(solid, { d: spec.led, edge: spec.ledEdge || 2, feed: [(whole.x0 + whole.x1) / 2, whole.y0], cells: cells[0] && cells }) : { holes: [], routes: [], seen: [], thin: 0 }, moved = new Map();
    const letters = [], contour = [], plates = [], holes = []; let pieces = 0, main = null;
    for (const cell of cells) {
        const cut = region => (cell ? intersect(region, cell.rect, FillRule.NonZero) : region), base = cut(plate); if (cell && !base.length) continue;
        pieces++;
        const own = [];
        if (base.length && spec.screw) {
            const b = boxOf(base), got = drill(base, solid, [[b.x0, b.y1], [b.x1, b.y1], [b.x0, b.y0], [b.x1, b.y0]], spec.screw, spec.inset, own);
            if (!got) return { error: 'Vida deliklerine yer yok. Dış kesim payını artırın veya deliği küçültün.' };
            own.push(...got);
        }
        if (base.length && spec.cable && !contour.cable) {
            const mid = (whole.x0 + whole.x1) / 2, b = boxOf(base);
            if (b.y0 < whole.y0 + 1 && mid >= b.x0 - 1 && mid <= b.x1 + 1) {
                const got = drill(base, solid, [[mid, whole.y0]], spec.cable, Math.max(spec.inset, spec.cable / 2 + 3), own);
                if (!got) return { error: 'Kablo deliğine yer yok. Dış kesim payını artırın veya deliği küçültün.' };
                own.push(...got); contour.cable = true; main = [got[0].x + (cell ? cell.dx : 0), got[0].y + (cell ? cell.dy : 0)];
            }
        }
        const push = (list, region) => toMm(region).forEach(x => { if (cell) x.pts = x.pts.map(([px, py]) => [px + cell.dx, py + cell.dy]); list.push(x); });
        if (spec.letters) push(letters, cut(solid));
        push(contour, cut(outline)); push(plates, base);
        const c = cell && boxOf(cell.rect); for (const p of wires.holes) if (!c || (p[0] > c.x0 && p[0] < c.x1 && p[1] > c.y0 && p[1] < c.y1)) moved.set(p, [p[0] + (cell ? cell.dx : 0), p[1] + (cell ? cell.dy : 0)]);
        own.forEach(o => holes.push({ x: o.x + (cell ? cell.dx : 0), y: o.y + (cell ? cell.dy : 0), d: o.d }));
    }
    [letters, contour, plates].forEach(cutOrder);
    const parts = [...letters, ...contour], all = [...parts, ...plates], b = bounds(all.map(x => x.pts)); // sol alt köşe 0,0 olur
    for (const x of all) x.pts = x.pts.map(([px, py]) => [px - b.x0, py - b.y0]);
    holes.forEach(o => { o.x -= b.x0; o.y -= b.y0; });
    const at = p => { const q = moved.get(p) || p; return [q[0] - b.x0, q[1] - b.y0]; }, leds = wires.holes.map(p => { const [x, y] = at(p); return { x, y, d: spec.led }; }).sort((p, q) => p.x - q.x), routes = wires.routes.map(r => r.map(at));
    if (main && wires.feed) routes.push([[main[0] - b.x0, main[1] - b.y0], at(wires.feed)]);
    const largest = list => list.filter(x => !x.hole).map(x => bounds([x.pts])).reduce((m, o) => (o.w * o.h > m.w * m.h ? o : m), { w: 0, h: 0 });
    return { letters, contour, plate: plates, holes, leds, routes, seen: { total: wires.seen.reduce((t, v) => t + v, 0), longest: Math.max(0, ...wires.seen) }, thin: wires.thin, pieces, crossed, sheet: largest(plates), size: { w: whole.w, h: whole.h }, w: b.w, h: b.h, cap, length: lengthOf(all) + [...holes, ...leds].reduce((t, o) => t + Math.PI * o.d, 0), big: largest(parts), count: all.length };
}

const num = v => String(+v.toFixed(4));
function modelHandle(t) { // model alanının blok kaydı
    const rec = t.split(/\n\s*0\nBLOCK_RECORD\n/).find(s => /\n\s*2\n\*Model_Space\n/i.test(s));
    return rec.match(/(?:^|\n)\s*5\n([0-9A-F]+)\n/)[1];
}
export function dxf({ letters, contour, plate, holes, leds = [], w, h }) {
    let t = TEMPLATE.replace(/\r/g, ''), next = parseInt(t.match(/\$HANDSEED\n\s*5\n([0-9A-F]+)/)[1], 16), body = '';
    const owner = modelHandle(t);
    for (const [layer, list] of [['KABLO', leds], ['DELIK', holes]]) for (const o of list) body += `  0\nCIRCLE\n  5\n${(next++).toString(16).toUpperCase()}\n330\n${owner}\n100\nAcDbEntity\n  8\n${layer}\n100\nAcDbCircle\n 10\n${num(o.x)}\n 20\n${num(o.y)}\n 30\n0\n 40\n${num(o.d / 2)}\n`;
    for (const [layer, list] of [['YAZI', letters], ['KONTUR', contour], ['DIS_KESIM', plate]]) for (const { pts } of list) {
        body += `  0\nLWPOLYLINE\n  5\n${(next++).toString(16).toUpperCase()}\n330\n${owner}\n100\nAcDbEntity\n  8\n${layer}\n100\nAcDbPolyline\n 90\n${pts.length}\n 70\n1\n`;
        for (const [x, y] of pts) body += ` 10\n${num(x)}\n 20\n${num(y)}\n`;
    }
    const corner = (name, x, y) => { t = t.replace(new RegExp(`(\\$${name}\\n\\s*10\\n)[^\\n]*(\\n\\s*20\\n)[^\\n]*`), (_, a, b) => a + num(x) + b + num(y)); };
    corner('EXTMIN', 0, 0); corner('EXTMAX', w, h);
    t = t.replace(/(\$HANDSEED\n\s*5\n)[0-9A-F]+/, (_, a) => a + next.toString(16).toUpperCase());
    return t.replace(/(\n\s*2\nENTITIES\n)/, (_, a) => a + body).replace(/\n/g, '\r\n');
}
