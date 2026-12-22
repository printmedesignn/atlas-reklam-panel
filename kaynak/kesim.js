// Lazer kesim çizimi: yazıyı gerçek harf eğrilerinden çıkarır, birleştirir, kontur ekler, DXF yazar. Ölçüler mm.
// Derlenmiş hali: ../kesim/kesim.js
import * as hb from 'harfbuzzjs';
import { union, inflatePaths, FillRule, JoinType, EndType, area } from 'clipper2-ts';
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

// spec: { plate: '' | 'wrap' | 'rect' | 'round', margin (mm), text, font, align, vertical, cap veya width (mm), gap (mm), letters, outline, outerOnly }
export async function draw(spec) {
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

    const solid = union(toInt(place(scale, TOL)), FillRule.NonZero);
    const outline = spec.outline ? union(inflatePaths(solid, spec.gap * U, JoinType.Round, EndType.Polygon, 2, TOL * U), FillRule.NonZero) : [];
    const letters = spec.letters ? cutOrder(toMm(solid)) : [];
    let contour = cutOrder(toMm(outline));
    if (spec.outerOnly) contour = contour.filter(r => !r.hole);
    const plate = spec.plate ? cutOrder(toMm(backing(solid, spec.plate, spec.margin))) : [];
    const parts = [...letters, ...contour], all = [...parts, ...plate], b = bounds(all.map(r => r.pts)); // sol alt köşe 0,0 olur
    for (const r of all) r.pts = r.pts.map(([x, y]) => [x - b.x0, y - b.y0]);
    const big = parts.filter(r => !r.hole).map(r => bounds([r.pts])).reduce((m, o) => (o.w * o.h > m.w * m.h ? o : m), { w: 0, h: 0 });
    return { letters, contour, plate, w: b.w, h: b.h, cap: capUnits * scale, length: lengthOf(all), big, count: all.length };
}

const num = v => String(+v.toFixed(4));
function modelHandle(t) { // model alanının blok kaydı
    const rec = t.split(/\n\s*0\nBLOCK_RECORD\n/).find(s => /\n\s*2\n\*Model_Space\n/i.test(s));
    return rec.match(/(?:^|\n)\s*5\n([0-9A-F]+)\n/)[1];
}
export function dxf({ letters, contour, plate, w, h }) {
    let t = TEMPLATE.replace(/\r/g, ''), next = parseInt(t.match(/\$HANDSEED\n\s*5\n([0-9A-F]+)/)[1], 16), body = '';
    const owner = modelHandle(t);
    for (const [layer, list] of [['YAZI', letters], ['KONTUR', contour], ['DIS_KESIM', plate]]) for (const { pts } of list) {
        body += `  0\nLWPOLYLINE\n  5\n${(next++).toString(16).toUpperCase()}\n330\n${owner}\n100\nAcDbEntity\n  8\n${layer}\n100\nAcDbPolyline\n 90\n${pts.length}\n 70\n1\n`;
        for (const [x, y] of pts) body += ` 10\n${num(x)}\n 20\n${num(y)}\n`;
    }
    const corner = (name, x, y) => { t = t.replace(new RegExp(`(\\$${name}\\n\\s*10\\n)[^\\n]*(\\n\\s*20\\n)[^\\n]*`), (_, a, b) => a + num(x) + b + num(y)); };
    corner('EXTMIN', 0, 0); corner('EXTMAX', w, h);
    t = t.replace(/(\$HANDSEED\n\s*5\n)[0-9A-F]+/, (_, a) => a + next.toString(16).toUpperCase());
    return t.replace(/(\n\s*2\nENTITIES\n)/, (_, a) => a + body).replace(/\n/g, '\r\n');
}
