// Gerçekçi 3B sahne motoru (three.js). Ölçüler metredir. Derlenmiş hali: ../sahne3d.js
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DIR = './doku/';
// Taranmış gerçek dokular: [dosya, gerçek genişliği (m), renk çarpanı]
const WALLS = {
    'Kırmızı Tuğla': ['red_brick', 1.3, '#ffffff'], 'Beyaz Tuğla': ['whitewashed_brick', 1.85, '#ffffff', 1.35], 'Koyu Tuğla': ['brick_wall_10', 1.7, '#ffffff'],
    'Siyah Duvar': ['painted_plaster_wall', 2, '#2a2b2f'], 'Beton': ['concrete_wall_006', 2.4, '#ffffff', 1.5], 'Ahşap': ['brown_planks_09', 1.1, '#c79a70'],
    'Beyaz Duvar': ['painted_plaster_wall', 2, '#eef8f4', 1.5], 'Taş': ['white_sandstone_bricks_03', 1.7, '#ffffff'], 'Fayans': ['rectangular_facade_tiles', 2.4, '#c9cbd1'], 'Kaldırım': ['concrete_pavement', 1.8, '#ffffff']
};
const SHOPS = {
    'Cam Cepheli Mağaza': { wall: 'Beyaz Duvar', inside: 'ic_magaza', frame: '#17181a', band: '#24272c' },
    'Tenteli Kafe': { wall: 'Kırmızı Tuğla', inside: 'ic_kafe', frame: '#1d2a22', awning: true },
    'Taş Cephe': { wall: 'Taş', inside: 'ic_butik', frame: '#2a1d14' },
    'Modern Siyah Cephe': { wall: 'Fayans', inside: 'ic_magaza', frame: '#0d0e10', band: '#101114' }
};

let renderer, composer, bloom, output, scene, camera, pmrem, world, failed = false;
const textures = new Map(), envs = new Map();
let waiting = 0, onReady = () => {};
const lin = hex => new THREE.Color(hex);

function init(readyCallback) {
    if (renderer || failed) return !failed;
    onReady = readyCallback;
    try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
    catch (e) { failed = true; return false; }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
    renderer.domElement.addEventListener('webglcontextrestored', () => onReady());
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.05, 80);
    pmrem = new THREE.PMREMGenerator(renderer);
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.6, 1); composer.addPass(bloom);
    output = new OutputPass(); composer.addPass(output);
    world = new THREE.Group(); scene.add(world);
    return true;
}
const loaded = () => { waiting--; if (!waiting) onReady(); };
function photoTexture(name, srgb, repeat) {
    if (!textures.has(name)) {
        waiting++;
        const t = new THREE.TextureLoader().load(DIR + name + '.webp', loaded, undefined, loaded);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
        textures.set(name, t);
    }
    return textures.get(name);
}
function environment(name) {
    if (!envs.has(name)) {
        envs.set(name, null); waiting++;
        new HDRLoader().load(DIR + name + '.hdr', t => {
            t.mapping = THREE.EquirectangularReflectionMapping; envs.set(name, pmrem.fromEquirectangular(t).texture); t.dispose(); loaded();
        }, undefined, loaded);
    }
    return envs.get(name);
}

// ---------- Tabelanın yüzeylere düşürdüğü ışık ----------
const glow = { tex: { value: null }, origin: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2(1, 1) }, power: { value: 0 } };
function lit(material) {
    material.onBeforeCompile = s => {
        Object.assign(s.uniforms, { glowTex: glow.tex, glowOrigin: glow.origin, glowSize: glow.size, glowPower: glow.power });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
            .replace('#include <project_vertex>', `#include <project_vertex>
                vec4 gp = vec4(transformed, 1.0);
                #ifdef USE_INSTANCING
                gp = instanceMatrix * gp;
                #endif
                vGlow = (modelMatrix * gp).xyz;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vGlow; uniform sampler2D glowTex; uniform vec2 glowOrigin, glowSize; uniform float glowPower;
            vec3 glowAt(vec2 p) { vec2 u = (p - glowOrigin) / glowSize + .5; vec2 e = smoothstep(vec2(0.), vec2(.04), u) * smoothstep(vec2(0.), vec2(.04), 1. - u); return texture2D(glowTex, u).rgb * e.x * e.y; }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            if (glowPower > 0.) {
                vec3 g = glowAt(vGlow.xy); float d = .025, m = max(max(g.r, g.g), g.b) + 1e-4;
                vec3 a = glowAt(vGlow.xy + vec2(d, 0.)) - glowAt(vGlow.xy - vec2(d, 0.)), b = glowAt(vGlow.xy + vec2(0., d)) - glowAt(vGlow.xy - vec2(0., d));
                vec2 slope = vec2(a.r + a.g + a.b, b.r + b.g + b.b) / m;
                vec3 L = normalize(vec3(slope * 2.2, .75)), N = inverseTransformDirection(normal, viewMatrix);
                totalEmissiveRadiance += (diffuseColor.rgb * .92 + .05) * g * glowPower * clamp(max(dot(N, L), 0.) / L.z, 0., 2.2);
            }`);
    };
    material.customProgramCacheKey = () => 'glow';
    return material;
}
// emission: canvas (beyaz = ışık veren), kernels: [yarıçap m, ağırlık]
function setGlow(mask, wMeters, hMeters, color, kernels, power) {
    const W = mask.width, H = mask.height, src = mask.getContext('2d').getImageData(0, 0, W, H).data, sum = new Float32Array(W * H), base = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) base[i] = src[i * 4 + 3] / 255;
    for (const [r, k] of kernels) {
        let a = Float32Array.from(base); const rad = Math.max(1, Math.round(r / wMeters * W));
        for (let pass = 0; pass < 3; pass++) for (const [n, m, st, ln] of [[H, W, 1, W], [W, H, W, 1]]) { // kutu bulanıklığı x3 ≈ gauss
            const o = new Float32Array(W * H);
            for (let y = 0; y < n; y++) {
                let acc = 0; const at = x => x < 0 || x >= m ? 0 : a[y * ln + x * st];
                for (let x = -rad; x <= rad; x++) acc += at(x);
                for (let x = 0; x < m; x++) { o[y * ln + x * st] = acc / (rad * 2 + 1); acc += at(x + rad + 1) - at(x - rad); }
            }
            a = o;
        }
        for (let i = 0; i < a.length; i++) sum[i] += a[i] * k;
    }
    const c = lin(color), data = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = sum[(H - 1 - y) * W + x], i = (y * W + x) * 4;
        data[i] = h(v * c.r); data[i + 1] = h(v * c.g); data[i + 2] = h(v * c.b); data[i + 3] = h(1);
    }
    if (glow.tex.value) glow.tex.value.dispose();
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    glow.tex.value = t; glow.size.value.set(wMeters, hMeters); glow.power.value = power;
}

// ---------- Malzemeler ----------
const materials = new Map();
function surface(name) {
    if (materials.has(name)) return materials.get(name);
    const [file, size, tint, gain = 1] = WALLS[name], set = (n, s) => { const t = photoTexture(`${file}_${n}`, s, true); t.repeat.set(1 / size, 1 / size); return t; };
    const m = lit(new THREE.MeshStandardMaterial({ map: set('renk', true), normalMap: set('normal'), roughnessMap: set('puruz'), roughness: 1, color: lin(tint).multiplyScalar(gain), normalScale: new THREE.Vector2(1.2, 1.2) }));
    materials.set(name, m);
    return m;
}
const paint = (color, roughness = 0.45, metalness = 0, extra = {}) => lit(new THREE.MeshPhysicalMaterial({ color: lin(color), roughness, metalness, ...extra }));
function glass(strength = 1) { // yalnızca yansıma ekler, arkası net kalır
    return new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, ior: 1.6, envMapIntensity: strength, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
}
// Metal levhalar hiç kusursuz düz değildir; çok hafif dalga yansımayı gerçekçi kılar.
let waveMap;
function waves() {
    if (waveMap) return waveMap;
    const n = 256, data = new Uint8Array(n * n * 4), f = (x, y) => Math.sin(x * 2 * Math.PI * 2 + Math.sin(y * 2 * Math.PI) * 1.7) + Math.sin(y * 3 * Math.PI * 2 + Math.cos(x * 2 * Math.PI * 2) * 1.3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n, v = y / n, e = 1 / n, i = (y * n + x) * 4;
        data[i] = 128 + (f(u + e, v) - f(u - e, v)) * 90; data[i + 1] = 128 + (f(u, v + e) - f(u, v - e)) * 90; data[i + 2] = 255; data[i + 3] = 255;
    }
    waveMap = new THREE.DataTexture(data, n, n); waveMap.wrapS = waveMap.wrapT = THREE.RepeatWrapping; waveMap.magFilter = waveMap.minFilter = THREE.LinearFilter; waveMap.repeat.set(1.6, 1.6); waveMap.needsUpdate = true;
    return waveMap;
}
function neonMaterial(color, on) {
    if (!on) return new THREE.MeshPhysicalMaterial({ color: lin(color).lerp(new THREE.Color(1, 1, 1), 0.62), roughness: 0.38, clearcoat: 0.3 });
    const c = lin(color), core = c.clone().lerp(new THREE.Color(1, 1, 1), 0.42).multiplyScalar(1.9), edge = c.clone().multiplyScalar(1.1);
    return new THREE.ShaderMaterial({
        uniforms: { core: { value: core }, edge: { value: edge } },
        vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying vec3 n, v; uniform vec3 core, edge; void main(){ float f = max(dot(normalize(n), normalize(v)), 0.); gl_FragColor = vec4(mix(edge, core, smoothstep(.25, .95, f)), 1.); }'
    });
}

// ---------- Geometri ----------
// Maskeden alt piksel hassasiyetinde kapalı konturlar
function contours(mask) {
    const W = mask.width, H = mask.height, d = mask.getContext('2d').getImageData(0, 0, W, H).data, a = (x, y) => d[(y * W + x) * 4 + 3], T = 127.5;
    const next = new Map(), pts = new Map(), key = (x, y, v) => (y * W + x) * 2 + v;
    const edge = (x, y, v) => { const k = key(x, y, v); if (!pts.has(k)) { const p = a(x, y), q = v ? a(x, y + 1) : a(x + 1, y), t = (T - p) / (q - p); pts.set(k, v ? [x, y + t] : [x + t, y]); } return k; };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const c = (a(x, y) > T ? 1 : 0) | (a(x + 1, y) > T ? 2 : 0) | (a(x + 1, y + 1) > T ? 4 : 0) | (a(x, y + 1) > T ? 8 : 0);
        if (!c || c === 15) continue;
        const t = () => edge(x, y, 0), r = () => edge(x + 1, y, 1), b = () => edge(x, y + 1, 0), l = () => edge(x, y, 1), go = (p, q) => next.set(p, q);
        switch (c) { // iç taraf hep aynı yanda
            case 1: go(t(), l()); break; case 2: go(r(), t()); break; case 3: go(r(), l()); break; case 4: go(b(), r()); break;
            case 5: go(t(), l()); go(b(), r()); break; case 6: go(b(), t()); break; case 7: go(b(), l()); break; case 8: go(l(), b()); break;
            case 9: go(t(), b()); break; case 10: go(r(), t()); go(l(), b()); break; case 11: go(r(), b()); break; case 12: go(l(), r()); break;
            case 13: go(t(), r()); break; case 14: go(l(), t()); break;
        }
    }
    const loops = [];
    while (next.size) {
        const s = next.keys().next().value, loop = []; let k = s;
        while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
        if (loop.length > 8) loops.push(loop);
    }
    return loops;
}
function simplify(p, eps) { // Douglas-Peucker, kapalı eğri iki yarıya bölünür
    const run = (i, j, out) => {
        const [x0, y0] = p[i], [x1, y1] = p[j % p.length], dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9; let m = 0, at = -1;
        for (let k = i + 1; k < j; k++) { const u = Math.min(1, Math.max(0, ((p[k][0] - x0) * dx + (p[k][1] - y0) * dy) / L2)), e = Math.hypot(p[k][0] - x0 - u * dx, p[k][1] - y0 - u * dy); if (e > m) { m = e; at = k; } }
        if (m > eps) { run(i, at, out); run(at, j, out); } else out.push(p[i]);
    };
    const out = [], h = p.length >> 1; run(0, h, out); run(h, p.length, out); return out;
}
// Piksel yumuşatmasının köşede bıraktığı minik kenarları gerçek köşeye çevirir (pah kırma bozulmasın diye).
function sharpen(p) {
    let q = p.filter((v, i) => { const n = p[(i + 1) % p.length]; return Math.hypot(v[0] - n[0], v[1] - n[1]) > 0.05; });
    for (let round = 0; round < 3; round++) {
        const n = q.length, out = [], len = i => { const a = q[(i + n) % n], b = q[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); }; if (n < 5) return q;
        for (let i = 0; i < n; i++) {
            const a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n], d = q[(i + 2) % n], L1 = len(i - 1), L2 = len(i), L3 = len(i + 1);
            if (L2 < 3 && L1 > 5 && L3 > 5 && i + 1 < n) {
                const ux = (b[0] - a[0]) / L1, uy = (b[1] - a[1]) / L1, vx = (d[0] - c[0]) / L3, vy = (d[1] - c[1]) / L3, cr = ux * vy - uy * vx;
                if (Math.abs(cr) > 0.3) { const t = ((c[0] - b[0]) * vy - (c[1] - b[1]) * vx) / cr; if (Math.abs(t) < 6) { out.push([b[0] + ux * t, b[1] + uy * t]); i++; continue; } }
            }
            out.push(b);
        }
        const same = out.length === q.length; q = out; if (same) break;
    }
    return q;
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const within = (pt, p) => p.reduce((c, a, i) => { const b = p[(i + p.length - 1) % p.length]; return (a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
function shapes(mask, metersPerPx, eps = 0.16) {
    const cx = mask.width / 2, cy = mask.height / 2, all = contours(mask).map(l => sharpen(simplify(l, eps))).filter(l => l.length > 2).map(l => ({ l, a: area(l) }));
    const biggest = all.reduce((m, x) => Math.abs(x.a) > Math.abs(m) ? x.a : m, 0), vec = l => l.map(([x, y]) => new THREE.Vector2((x + 0.5 - cx) * metersPerPx, (cy - y - 0.5) * metersPerPx));
    const outer = all.filter(x => x.a * biggest > 0).map(x => ({ ...x, shape: new THREE.Shape(vec(x.l)) }));
    all.filter(x => x.a * biggest < 0).forEach(h => {
        const o = outer.filter(x => within(h.l[0], x.l)).sort((p, q) => Math.abs(p.a) - Math.abs(q.a))[0];
        if (o) o.shape.holes.push(new THREE.Path(vec(h.l)));
    });
    return outer.map(o => o.shape);
}
// Zhang-Suen inceltme: harfin orta hattı. Yollar temel piksel cinsinden döner.
function centerline(mask) {
    const W = mask.width, H = mask.height, d = mask.getContext('2d').getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
    let ink = 0, active = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (d[(y * W + x) * 4 + 3] > 127) { g[y * W + x] = 1; ink++; active.push(y * W + x); }
    const N = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
    for (let changed = true; changed;) {
        changed = false;
        for (let step = 0; step < 2; step++) {
            const kill = [];
            for (const i of active) {
                if (!g[i]) continue;
                let b = 0, t = 0; for (let k = 0; k < 8; k++) { b += g[i + N[k]]; if (!g[i + N[k]] && g[i + N[(k + 1) % 8]]) t++; }
                if (b < 2 || b > 6 || t !== 1) continue;
                const n = g[i + N[0]], e = g[i + N[2]], s = g[i + N[4]], w = g[i + N[6]];
                if (step ? n * e * w || n * s * w : n * e * s || e * s * w) continue;
                kill.push(i);
            }
            if (kill.length) { changed = true; for (const i of kill) g[i] = 0; }
        }
        active = active.filter(i => g[i]);
    }
    for (const i of active) { // merdiven köşelerini temizle
        const n = g[i - W], e = g[i + 1], s = g[i + W], w = g[i - 1];
        if ((n && e && !g[i + W - 1]) || (e && s && !g[i - W - 1]) || (s && w && !g[i - W + 1]) || (w && n && !g[i + W + 1])) { let c = 0; for (const k of N) c += g[i + k]; if (c > 1 && c < 4) g[i] = 0; }
    }
    const width = ink / Math.max(1, active.length), near = i => N.map(k => i + k).filter(j => g[j]);
    const trace = () => {
        const node = i => near(i).length !== 2, used = new Set(), out = [], id = (a, b) => a < b ? a * W * H + b : b * W * H + a;
        const walk = (a, b) => { const p = [a]; let prev = a, cur = b; used.add(id(a, b)); while (true) { p.push(cur); if (node(cur) || cur === a) break; const n = near(cur).find(j => j !== prev && !used.has(id(cur, j))); if (n === undefined) break; used.add(id(cur, n)); prev = cur; cur = n; } return p; };
        const cells = active.filter(i => g[i]);
        for (const i of cells) if (node(i)) { const nb = near(i); if (!nb.length) out.push([i]); for (const j of nb) if (!used.has(id(i, j))) out.push(walk(i, j)); }
        const seen = new Set(out.flat()); for (const i of cells) if (!seen.has(i)) { const p = walk(i, near(i)[0]); p.forEach(q => seen.add(q)); out.push(p); }
        return out;
    };
    for (let round = 0; round < 3; round++) { // kalın harflerde oluşan kısa çapakları buda
        let cut = false;
        for (const p of trace()) {
            const a = near(p[0]).length, b = near(p[p.length - 1]).length;
            if (p.length < width * 0.85 && ((a === 1 && b > 2) || (b === 1 && a > 2))) { p.forEach(i => { if (near(i).length < 3) g[i] = 0; }); cut = true; }
        }
        if (!cut) break;
    }
    const cx = W / 2, cy = H / 2;
    return trace().map(p => {
        let q = p.map(i => [i % W + 0.5 - cx, cy - (i / W | 0) - 0.5]); const closed = p.length > 6 && p[0] === p[p.length - 1];
        for (let k = 0; k < 14; k++) q = q.map((v, i) => { const a = q[i - 1] || (closed ? q[q.length - 2] : null), b = q[i + 1] || (closed ? q[1] : null); return a && b ? [(a[0] + v[0] * 2 + b[0]) / 4, (a[1] + v[1] * 2 + b[1]) / 4] : v; });
        return q;
    });
}
const pathLength = p => p.reduce((s, v, i) => i ? s + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0, 0);
function neonPaths(mask, outline) { // birim: maske pikseli
    if (!outline) return centerline(mask);
    return contours(mask).map(l => { let q = l; for (let k = 0; k < 4; k++) q = q.map((v, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length]; return [(a[0] + v[0] * 2 + b[0]) / 4, (a[1] + v[1] * 2 + b[1]) / 4]; }); return [...q, q[0]].map(([x, y]) => [x + 0.5 - mask.width / 2, mask.height / 2 - y - 0.5]); });
}
function tubes(paths, m, radius, material) {
    const group = new THREE.Group(), cap = new THREE.SphereGeometry(radius, 14, 10);
    for (const p of paths) {
        const pts = p.filter((_, i) => i === 0 || i === p.length - 1 || p.length < 8 || i % 3 === 0).map(([x, y]) => new THREE.Vector3(x * m, y * m, 0)), len = pathLength(p) * m;
        if (pts.length > 1 && len > radius) {
            const closed = pts[0].distanceTo(pts[pts.length - 1]) < 1e-6; if (closed) pts.pop();
            if (pts.length > 2 || !closed) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), Math.min(900, Math.max(8, Math.ceil(len / 0.006))), radius, 12, closed), material));
        }
        for (const e of [pts[0], pts[pts.length - 1]]) { const s = new THREE.Mesh(cap, material); s.position.copy(e); group.add(s); }
    }
    return group;
}
const box = (w, h, d, material, x, y, z, r = 0.003) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
// Köşelerde biriken yumuşak gölge
let softMap;
function softShade(w, h, x, y, z, a, rot = 0) {
    if (!softMap) {
        const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 64);
        l.addColorStop(0, 'rgba(0,0,0,1)'); l.addColorStop(0.35, 'rgba(0,0,0,.42)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); softMap = new THREE.CanvasTexture(c);
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: softMap, transparent: true, opacity: a, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.z = rot; return m;
}
function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); o.removeFromParent(); }

// ---------- Mekânlar ----------
function wallPlane(name, w, h) {
    const g = new THREE.PlaneGeometry(w, h), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    const m = new THREE.Mesh(g, surface(name)); m.receiveShadow = true; return m;
}
function plantWall(w, h) {
    const G = new THREE.Group(), T = new THREE.Group(), back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint('#0c1a0c', 0.95)); back.position.z = -0.05; back.receiveShadow = true; G.add(back); T.add(G); G.position.z = -0.075 * Math.max(1, Math.sqrt(w * h / 9));
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.022, 0.012, 0.026, 0.05, 0, 0.09); s.bezierCurveTo(-0.026, 0.05, -0.022, 0.012, 0, 0);
    const leaf = new THREE.ShapeGeometry(s, 6), p = leaf.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.5 + Math.sin(p.getY(i) * 25) * 0.008); leaf.computeVertexNormals();
    const scale = Math.max(1, Math.sqrt(w * h / 9)), n = Math.min(9000, Math.round(w * h * 900 / (scale * scale)));
    const mesh = new THREE.InstancedMesh(leaf, lit(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, side: THREE.DoubleSide, clearcoat: 0.25, clearcoatRoughness: 0.4 })), n);
    let seed = 77; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
        const depth = i / n; o.position.set((r() - 0.5) * w * 1.05, (r() - 0.5) * h * 1.05, -0.045 + depth * 0.05); o.rotation.set(-0.35 - r() * 0.7, (r() - 0.5) * 1.1, Math.PI + (r() - 0.5) * 3.4); o.scale.setScalar(scale * (0.75 + r() * 0.8)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
        c.setHSL(0.27 + r() * 0.07, 0.45 + r() * 0.25, (0.06 + r() * 0.12) * (0.45 + depth * 0.75)); mesh.setColorAt(i, c);
    }
    mesh.castShadow = mesh.receiveShadow = true; G.add(mesh); return T;
}
function pictureBehind(name, w, h, x, y, z, bright) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: photoTexture(name, true), color: new THREE.Color(bright, bright, bright) })); m.position.set(x, y, z); return m;
}
function wallWithHoles(name, x0, x1, y0, y1, holes, depth) {
    const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p)));
    holes.forEach(([x, y, w, h]) => s.holes.push(new THREE.Path([[x, y], [x, y + h], [x + w, y + h], [x + w, y]].map(p => new THREE.Vector2(...p)))));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), m = new THREE.Mesh(g, surface(name)); m.position.z = -depth; m.castShadow = m.receiveShadow = true; return m;
}
function pavement(w, dark) {
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(w, 9), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    const m = new THREE.Mesh(geo, surface('Kaldırım')); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, 4.4); m.receiveShadow = true; g.add(m);
    const s = softShade(w, 0.7, 0, 0.004, 0.35, dark ? 0.5 : 0.42); s.rotation.x = -Math.PI / 2; g.add(s); return g;
}
function shopFront(kind, view, viewH, night) {
    const G = new THREE.Group(), look = SHOPS[kind], half = view * 0.43, n = Math.max(2, Math.round(half * 2 / 1.95)), cell = half * 2 / n, door = n >> 1, top = 2.55, holes = [], frame = paint(look.frame, 0.38, 0.55), t = 0.055;
    for (let i = 0; i < n; i++) {
        const isDoor = i === door, x = -half + i * cell + 0.09, w = cell - 0.18, y = isDoor ? 0.03 : 0.42; holes.push([x, y, w, top - y]);
        const add = (bw, bh, bx, by, d = 0.09) => G.add(box(bw, bh, d, frame, bx, by, -0.17)), h = top - y;
        add(w, t, x + w / 2, top - t / 2); add(w, t * (isDoor ? 1.6 : 1), x + w / 2, y + t / 2); add(t, h, x + t / 2, y + h / 2); add(t, h, x + w - t / 2, y + h / 2);
        if (isDoor) {
            add(t * 1.7, h, x + w / 2, y + h / 2); add(w, t, x + w / 2, 2.12);
            const steel = new THREE.MeshStandardMaterial({ color: '#d8dade', metalness: 1, roughness: 0.22 });
            for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.75, 16), steel); b.position.set(x + w / 2 + s * 0.12, 1.12, -0.07); b.castShadow = true; G.add(b); }
        } else { const sill = box(w + 0.1, 0.05, 0.16, paint('#8d8a85', 0.7), x + w / 2, y - 0.02, 0.02); G.add(sill); }
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass(night ? 0.8 : 1.15)); pane.position.set(x + w / 2, y + h / 2, -0.17); pane.renderOrder = 3; G.add(pane);
        G.add(softShade(w, 0.5, x + w / 2, top - 0.25, -0.2, 0.6));
    }
    G.add(wallWithHoles(look.wall, -view * 0.9, view * 0.9, 0, Math.max(viewH + 1, 5.5), holes, 0.24));
    const pw = half * 3.3, ph = pw * 0.5625;
    G.add(pictureBehind(look.inside, pw, ph, 0, ph * 0.37, -1.7, night ? 0.85 : 0.62));
    const bandH = Math.min(1.35, Math.max(0.65, viewH - 0.85 - top - 0.12));
    if (look.band) {
        const b = new THREE.Group(), pm = paint(look.band, 0.42, 0.25), cnt = Math.max(1, Math.round(half * 2 / 2.4)), pwid = half * 2 / cnt;
        for (let i = 0; i < cnt; i++) b.add(box(pwid - 0.006, bandH, 0.05, pm, -half + pwid * (i + 0.5), top + 0.12 + bandH / 2, 0.03, 0.004));
        G.add(b, softShade(half * 2, 0.22, 0, top + 0.02, 0.012, 0.5), box(half * 2 + 0.06, 0.035, 0.14, frame, 0, top + 0.14 + bandH, 0.05));
    }
    if (look.awning) {
        const w = half * 2 + 0.2, seg = 14, geo = new THREE.PlaneGeometry(w, 1, Math.round(w / 0.05), seg), p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) {
            const v = 0.5 - p.getY(i), x = p.getX(i), k = v < 0.8 ? v / 0.8 : 1, drop = v > 0.8 ? (v - 0.8) / 0.2 : 0, sc = Math.abs(Math.sin(x / 0.28 * Math.PI));
            p.setXYZ(i, x, top + 0.1 - k * 0.42 - Math.sin(k * Math.PI) * 0.025 - drop * (0.13 + sc * 0.06), 0.03 + k * 0.95 + Math.sin(x * 22.4) * 0.006 * drop); uv.setXY(i, x / 0.56, v);
        }
        geo.computeVertexNormals();
        const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1f4a35'; g.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * 128, Math.random() * 64, 1, 3); }
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 8;
        const a = new THREE.Mesh(geo, lit(new THREE.MeshStandardMaterial({ map: tx, roughness: 0.92, side: THREE.DoubleSide }))); a.castShadow = a.receiveShadow = true; G.add(a);
        G.add(softShade(half * 2, 1, 0, top - 0.5, 0.012, 0.35));
    }
    G.add(pavement(view * 1.8, night));
    G.userData = { half, bandY: top + (look.awning ? 0.16 : 0.12) + bandH / 2, bandZ: look.band ? 0.055 : 0 };
    return G;
}
function windowScene(w, h, inside, night, view, viewH) {
    const G = new THREE.Group(), y0 = h > 1.9 ? 0.12 : 0.75, f = 0.06, frame = paint(inside ? '#e9e7e2' : '#1a1b1e', 0.4, inside ? 0 : 0.5), z = inside ? -0.12 : -0.1;
    G.add(wallWithHoles(inside ? 'Beyaz Duvar' : 'Taş', -view, view, 0, y0 + h + 3, [[-w / 2 - f, y0 - f, w + f * 2, h + f * 2]], inside ? 0.28 : 0.22));
    for (const [bw, bh, x, y] of [[w + f * 2, f, 0, y0 - f / 2], [w + f * 2, f, 0, y0 + h + f / 2], [f, h, -w / 2 - f / 2, y0 + h / 2], [f, h, w / 2 + f / 2, y0 + h / 2]]) G.add(box(bw, bh, 0.1, frame, x, y, z));
    if (inside) G.add(box(w + 0.3, 0.04, 0.3, paint('#d9d4ca', 0.5), 0, y0 - f - 0.02, 0.06));
    const pw = Math.max(w * 1.7, h * 2.4) + 1.2, ph = pw * 0.5625;
    G.add(pictureBehind(inside ? (night ? 'sokak_gece' : 'sokak_gunduz') : 'ic_kafe', pw, ph, 0, y0 + h / 2 + (inside ? 0 : ph * 0.02), -2.2, inside ? 1 : night ? 0.85 : 0.7));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass(inside ? 0.25 : night ? 0.7 : 1.1)); pane.position.set(0, y0 + h / 2, z + 0.012); pane.renderOrder = 4; G.add(pane, softShade(w, 0.35, 0, y0 + h - 0.175, z - 0.01, 0.4));
    if (inside) { const fl = wallPlane('Ahşap', view * 2, 6); fl.rotation.x = -Math.PI / 2; fl.position.z = 3; G.add(fl); } else G.add(pavement(view * 2, night));
    const film = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.32, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 }));
    film.position.set(0, y0 + h / 2, z + 0.006); film.renderOrder = 2; film.receiveShadow = true; G.add(film);
    G.userData = { film, y0 }; return G;
}
function photoWall(canvas, w, h, dim) {
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
    const G = new THREE.Group(), wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(new THREE.MeshStandardMaterial({ color: '#000000', roughness: 1, envMapIntensity: 0 })));
    // Fotoğraf olduğu gibi yayılır, tabelanın ışığı fotoğrafın rengiyle çarpılır.
    const m = wall.material; m.map = t; m.color.set('#ffffff'); const base = m.onBeforeCompile;
    m.onBeforeCompile = s => { base(s); s.uniforms.photoDim = { value: dim }; s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float photoDim;\n#include <common>').replace('#include <opaque_fragment>', 'outgoingLight = totalEmissiveRadiance + diffuseColor.rgb * photoDim;\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'photo' + dim;
    m.depthWrite = false; wall.renderOrder = -2; // açılı tabela fotoğraf düzleminin arkasında kaybolmasın
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false })); sh.position.z = 0.002; sh.receiveShadow = true; G.add(wall, sh); return G;
}

// ---------- Tabelalar ----------
function neonSign(o) {
    const G = new THREE.Group(), m = o.metersPerPx, z = 0.05, radius = 0.0058;
    const t = tubes(o.paths, m, radius, neonMaterial(o.color, o.on)); t.position.z = z; t.traverse(c => { c.castShadow = !o.on; }); G.add(t);
    const plateMaterial = o.plate === 'black' ? paint('#08080a', 0.12, 0, { clearcoat: 1, clearcoatRoughness: 0.04 }) : new THREE.MeshPhysicalMaterial({ color: '#eaf4ff', roughness: 0.05, transparent: true, opacity: 0.1, envMapIntensity: 1.6, clearcoat: 1, depthWrite: false });
    if (o.plate) {
        const outline = o.plate === 'contour' ? shapes(o.plateMask, o.plateMeters, 0.3).map(s => { s.holes = []; return s; }) : (() => { const w = o.w / 2 + 0.05, h = o.h / 2 + 0.05, r = 0.02, s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return [s]; })();
        const g = new THREE.ExtrudeGeometry(outline, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1 });
        const edge = o.plate === 'black' ? plateMaterial : new THREE.MeshPhysicalMaterial({ color: o.on ? lin(o.color).lerp(new THREE.Color(1, 1, 1), 0.4) : '#dceaf5', emissive: o.on ? lin(o.color) : '#000000', emissiveIntensity: 0.5, roughness: 0.15, transparent: true, opacity: 0.5 });
        const p = new THREE.Mesh(g, [plateMaterial, edge]); p.position.z = z - radius - 0.0068; p.castShadow = o.plate === 'black'; p.receiveShadow = true; G.add(p);
        const steel = new THREE.MeshStandardMaterial({ color: '#dfe2e6', metalness: 1, roughness: 0.18 }), spots = o.plate === 'contour' ? [] : [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * (o.w / 2 + 0.025), b * (o.h / 2 + 0.025)]);
        for (const [x, y] of spots) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, z + 0.002, 24), steel); c.rotation.x = Math.PI / 2; c.position.set(x, y, z / 2); c.castShadow = true; G.add(c); }
    }
    return G;
}
const METAL = { 'Krom': ['#eef1f4', 0.07], 'Altın Krom': ['#f3b64a', 0.1], 'Bakır': ['#e08a62', 0.13], 'Siyah Krom': ['#4a4d53', 0.08] };
function boxLetters(o) {
    const G = new THREE.Group(), gap = o.lit === 'back' ? 0.03 : 0.004;
    const g = toCreasedNormals(new THREE.ExtrudeGeometry(shapes(o.mask, o.metersPerPx), { depth: o.depth, bevelEnabled: false }), 0.5);
    if (METAL[o.material]) { // ön yüz hafif bombeli davranır: yukarıda gökyüzünü, aşağıda sokağı yansıtır
        const pos = g.attributes.position, nor = g.attributes.normal, H = o.mask.height * o.metersPerPx / 2, W = o.mask.width * o.metersPerPx / 2, v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) if (nor.getZ(i) > 0.99) { v.set(pos.getX(i) / W * 0.1, pos.getY(i) / H * 0.3, 1).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
    }
    let face, side; const metal = METAL[o.material];
    if (metal) { face = side = new THREE.MeshPhysicalMaterial({ color: metal[0], metalness: 1, roughness: metal[1], envMapIntensity: o.night ? 6 : 1.6, normalMap: waves(), normalScale: new THREE.Vector2(0.03, 0.03) }); }
    else {
        const plain = (c, ro, x) => new THREE.MeshPhysicalMaterial({ color: c, roughness: ro, ...x });
        side = plain(lin(o.color).multiplyScalar(0.85), 0.4, { clearcoat: 0.3 });
        face = o.lit === 'front' ? new THREE.MeshPhysicalMaterial({ color: o.color, roughness: 0.3, emissive: o.color, emissiveIntensity: o.night ? 1.15 : 0.4 }) : plain(o.color, 0.3, { clearcoat: 0.8, clearcoatRoughness: 0.12 });
    }
    const mesh = new THREE.Mesh(g, [face, side]); mesh.position.z = gap; mesh.castShadow = mesh.receiveShadow = true; G.add(mesh);
    return { group: G };
}

// ---------- Ana çizim ----------
let lastLevel = 0, placeKey = '', place = null, signKey = '', sign = null, sun = null;
function setCamera(view, aspect, angle, level) {
    const viewH = view / aspect; camera.aspect = aspect; camera.fov = 30; const D = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(15));
    camera.clearViewOffset(); camera.near = D / 60; camera.far = D * 8 + 20;
    const a = THREE.MathUtils.degToRad(angle), eye = level === null ? 0 : 1.6, center = level === null ? 0 : level;
    camera.position.set(Math.sin(a) * D, eye, Math.cos(a) * D); camera.lookAt(0, eye, 0); // düşey çizgiler dik kalır, kadraj kaydırılır
    const H = 1000, W = H * aspect; camera.setViewOffset(W, H, 0, -(center - eye) / viewH * H, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function light(day, room) { // day: 1 aydınlık .. 0 karanlık
    if (!sun) {
        sun = new THREE.DirectionalLight('#fff1dd', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; sun.shadow.radius = 5; scene.add(sun, sun.target);
    }
    sun.intensity = day * (room ? 1.7 : 2.6); sun.color.set(room ? '#ffe9cf' : day < 1 ? '#9fb4dc' : '#fff1dd');
}
function aimSun(view, y, room) {
    sun.position.set(-view * 0.45, y + view * (room ? 0.8 : 0.75), view * (room ? 0.75 : 0.8)); sun.target.position.set(0, y, 0); sun.target.updateMatrixWorld();
    const c = sun.shadow.camera, s = view * 0.75; c.left = c.bottom = -s; c.right = c.top = s; c.near = 0.01; c.far = view * 4; c.updateProjectionMatrix();
}
function render(p, width, height) {
    const night = p.ambient !== 'Aydınlık', dark = p.ambient === 'Karanlık', aspect = width / height, view = p.view, viewH = view / aspect, room = p.mode === 'neon' || (p.mode === 'folyo' && p.inside);
    const day = dark ? 0.02 : night ? 0.13 : 1;
    const env = environment(room ? 'isik_mekan' : dark ? 'isik_gece' : 'isik_gunduz');
    scene.environment = env; scene.environmentIntensity = room ? (dark ? 0.07 : night ? 0.28 : 1.1) : dark ? 0.2 : night ? 0.26 : 1.15;
    scene.environmentRotation.y = room ? 0 : dark ? 2.1 : 0.6;
    light(day, room);

    const pk = JSON.stringify([p.mode, p.place, view, aspect, night, dark, p.inside, p.w, p.h, p.photoId]);
    if (pk !== placeKey) {
        if (place) disposeTree(place);
        placeKey = pk;
        if (p.photo) place = photoWall(p.photo, view, viewH, dark ? 0.16 : night ? 0.42 : 1);
        else if (p.mode === 'neon') place = p.place === 'Yeşil Bitki' ? plantWall(view * 1.5, viewH * 1.4) : wallPlane(p.place, view * 2.2, viewH * 2);
        else if (p.mode === 'kutu') place = shopFront(p.place, view, viewH, night);
        else place = windowScene(p.w, p.h, p.inside, night, view, viewH);
        world.add(place);
    }
    let level = null, y = 0;
    if (p.mode === 'kutu' && !p.photo) { level = viewH / 2 - Math.min(0.45, viewH * 0.1); }
    if (p.mode === 'folyo') level = place.userData.y0 + p.h / 2 - viewH * 0.02;
    lastLevel = level || 0; setCamera(view, aspect, p.photo ? 0 : p.angle, level); aimSun(view, level || 0, room);

    if (p.mode === 'folyo') {
        if (sign) { disposeTree(sign); sign = null; signKey = ''; }
        const f = place.userData.film, m = f.material; if (m.map) m.map.dispose();
        const t = new THREE.CanvasTexture(p.film); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.emissiveMap = t; m.roughness = p.matte ? 0.8 : 0.3;
        m.emissiveIntensity = p.inside ? (night ? 0.05 : p.backlight) : night ? (p.matte ? 0.55 : 0.1) : 0; m.needsUpdate = true; glow.power.value = 0;
    } else {
        if (p.signKey !== signKey) {
            if (sign) disposeTree(sign);
            signKey = p.signKey; sign = null;
            if (p.sign) {
                if (p.mode === 'neon') { sign = neonSign(p.sign); if (p.sign.on) setGlow(p.sign.glowMask, p.sign.glowW, p.sign.glowH, p.sign.color, [[0.022, 2], [0.07, 3.4], [0.2, 5], [0.5, 6]], 1); else glow.power.value = 0; }
                else {
                    const o = p.sign, r = boxLetters(o); sign = r.group;
                    if (o.panel) { const b = box(o.panel.w, o.panel.h, 0.04, paint(o.panel.color, 0.4, 0.15), 0, 0, -0.02, 0.003); sign.add(b); sign.userData.lift = 0.05; }
                    if (o.rails) o.rails.forEach(([x, ry, w, h]) => sign.add(box(w, h, 0.07, paint('#75797f', 0.45, 0.6), x, ry, -0.037))), sign.userData.lift = 0.075;
                    if (o.lit === 'back') setGlow(o.glowMask, o.glowW, o.glowH, o.light, [[0.035, 4], [0.09, 3], [0.25, 1.6]], 1);
                    else if (o.lit === 'front') setGlow(o.glowMask, o.glowW, o.glowH, o.color, [[0.06, 0.35], [0.25, 0.5]], 1);
                    else glow.power.value = 0;
                }
                world.add(sign);
            } else glow.power.value = 0;
        }
        if (sign) {
            const u = place.userData, lift = sign.userData.lift || 0;
            const x = p.auto && u.half ? (p.align === 'left' ? -u.half + p.signW / 2 + 0.08 : p.align === 'right' ? u.half - p.signW / 2 - 0.08 : 0) : p.x;
            y = p.auto && u.half ? (p.vertical ? Math.max(0.3 + p.signH / 2, lastLevel + viewH * 0.42 - p.signH / 2 - 0.25) : u.bandY) : p.y + (level || 0);
            sign.position.set(x, y, (u.bandZ || 0) + lift); sign.rotation.y = p.photo ? THREE.MathUtils.degToRad(p.angle) : 0; glow.origin.value.set(x, y);
        }
        if (glow.power.value > 0) glow.power.value = (p.mode === 'neon' ? 0.85 : 1.0) * (dark ? 1 : night ? 0.9 : 0.4);
    }
    const hasLight = p.sign && (p.sign.on || p.sign.lit === 'back' || p.sign.lit === 'front');
    bloom.enabled = Boolean(hasLight); bloom.strength = p.mode === 'neon' ? (night ? 0.38 : 0.16) : night ? 0.2 : 0.06; bloom.radius = 0.75; bloom.threshold = p.mode === 'neon' ? 1 : 1.05;
    if (renderer.domElement.width !== width || renderer.domElement.height !== height) { renderer.setPixelRatio(1); renderer.setSize(width, height, false); composer.setPixelRatio(1); composer.setSize(width, height); }
    composer.render();
    return renderer.domElement;
}
const v3 = new THREE.Vector3();
function project(x, y, z, W, H) { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }
function unproject(px, py, W, H) { // z=0 düzleminde nokta
    v3.set(px / W * 2 - 1, 1 - py / H * 2, 0.5).unproject(camera).sub(camera.position); const t = -camera.position.z / v3.z; return [camera.position.x + v3.x * t, camera.position.y + v3.y * t];
}
const signCenter = () => sign ? [sign.position.x, sign.position.y, sign.position.z] : [0, 0, 0];
const windowRect = () => [place.userData.film.position.y, place.userData.film.position.z];
const files = [...new Set(Object.values(WALLS).map(w => w[0]))].flatMap(f => ['renk', 'normal', 'puruz'].map(k => `${DIR}${f}_${k}.webp`))
    .concat(['ic_kafe', 'ic_magaza', 'ic_butik', 'sokak_gunduz', 'sokak_gece'].map(f => `${DIR}${f}.webp`), ['isik_gunduz', 'isik_gece', 'isik_mekan'].map(f => `${DIR}${f}.hdr`));
window.Sahne3D = { files, level: () => lastLevel, init, render, project, unproject, signCenter, windowRect, neonPaths, pathLength, busy: () => waiting > 0, failed: () => failed };
