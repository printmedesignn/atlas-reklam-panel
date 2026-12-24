// Gerçekçi 3B sahne motoru (three.js). Ölçüler metredir. Derlenmiş hali: ../sahne3d.js
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';

const DIR = './doku/';
// Taranmış gerçek dokular: [dosya, gerçek genişliği (m), renk çarpanı]
const WALLS = {
    'Kırmızı Tuğla': ['red_brick', 1.3, '#ffffff'], 'Beyaz Tuğla': ['whitewashed_brick', 1.85, '#ffffff', 1.35], 'Koyu Tuğla': ['brick_wall_10', 1.7, '#ffffff'],
    'Siyah Duvar': ['painted_plaster_wall', 2, '#2a2b2f'], 'Beton': ['concrete_wall_006', 2.4, '#ffffff', 1.5], 'Ahşap': ['brown_planks_09', 1.1, '#c79a70'],
    'Beyaz Duvar': ['painted_plaster_wall', 2, '#eef8f4', 1.5], 'Taş': ['white_sandstone_bricks_03', 1.7, '#ffffff'], 'Fayans': ['rectangular_facade_tiles', 2.4, '#c9cbd1'], 'Kaldırım': ['concrete_pavement', 1.8, '#ffffff']
};
const SHOPS = {
    'Cam Cepheli Mağaza': { wall: 'Beyaz Duvar', inside: 'ic_butik', frame: '#17181a', band: '#24272c' },
    'Tenteli Kafe': { wall: 'Kırmızı Tuğla', inside: 'ic_kafe', frame: '#1d2a22', awning: true },
    'Taş Cephe': { wall: 'Taş', inside: 'ic_magaza', frame: '#2a1d14' },
    'Modern Siyah Cephe': { wall: 'Fayans', inside: 'ic_kafe', frame: '#0d0e10', band: '#101114' }
};

let renderer, composer, bloom, output, grade, scene, camera, pmrem, world, failed = false;
const textures = new Map(), envs = new Map();
let waiting = 0, onReady = () => {};
const lin = hex => new THREE.Color(hex);

function init(readyCallback) {
    if (renderer || failed) return !failed;
    onReady = readyCallback;
    try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
    catch (e) { failed = true; return false; }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
    renderer.domElement.addEventListener('webglcontextrestored', () => { shadowKey = ''; onReady(); });
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.05, 80);
    pmrem = new THREE.PMREMGenerator(renderer);
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.6, 1); composer.addPass(bloom);
    output = new OutputPass(); composer.addPass(output);
    // Fotoğraf makinesi izi: köşe kararması, hafif kontrast ve çok ince kumlanma
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse;
            void main(){ vec3 c = texture2D(tDiffuse, u).rgb; vec2 p = u - .5; float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
            c = mix(c, c * c * (3. - 2. * c), .22); c *= 1. - .5 * dot(p, p); c += n * .022; gl_FragColor = vec4(c, 1.); }` });
    composer.addPass(grade);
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
const contact = { tex: { value: null }, power: { value: 0 } }; // harflerin yüzeyde bıraktığı temas gölgesi
function lit(material, floor = 0.05) { // floor: koyu ama parlak yüzeylerin geri yansıttığı pay
    material.onBeforeCompile = s => {
        Object.assign(s.uniforms, { glowTex: glow.tex, glowOrigin: glow.origin, glowSize: glow.size, glowPower: glow.power, contactTex: contact.tex, contactPower: contact.power });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
            .replace('#include <project_vertex>', `#include <project_vertex>
                vec4 gp = vec4(transformed, 1.0);
                #ifdef USE_INSTANCING
                gp = instanceMatrix * gp;
                #endif
                vGlow = (modelMatrix * gp).xyz;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vGlow; uniform sampler2D glowTex; uniform vec2 glowOrigin, glowSize; uniform float glowPower, contactPower; uniform sampler2D contactTex;
            vec3 glowAt(vec2 p) { vec2 u = (p - glowOrigin) / glowSize + .5; vec2 e = smoothstep(vec2(0.), vec2(.04), u) * smoothstep(vec2(0.), vec2(.04), 1. - u); return texture2D(glowTex, u).rgb * e.x * e.y; }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
            if (contactPower > 0. && vGlow.z < .3) { vec2 cu = (vGlow.xy + vec2(-.008, .014) - glowOrigin) / glowSize + .5; if (all(greaterThan(cu, vec2(0.))) && all(lessThan(cu, vec2(1.)))) diffuseColor.rgb *= 1. - contactPower * texture2D(contactTex, cu).r; }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            if (glowPower > 0.) {
                vec3 g = glowAt(vGlow.xy); float d = .025, m = max(max(g.r, g.g), g.b) + 1e-4;
                vec3 a = glowAt(vGlow.xy + vec2(d, 0.)) - glowAt(vGlow.xy - vec2(d, 0.)), b = glowAt(vGlow.xy + vec2(0., d)) - glowAt(vGlow.xy - vec2(0., d));
                vec2 slope = vec2(a.r + a.g + a.b, b.r + b.g + b.b) / m;
                vec3 L = normalize(vec3(slope * 2.2, .75)), N = inverseTransformDirection(normal, viewMatrix);
                totalEmissiveRadiance += (diffuseColor.rgb * .92 + ${floor.toFixed(3)}) * g * glowPower * clamp(max(dot(N, L), 0.) / L.z, 0., 2.2);
            }`);
    };
    material.customProgramCacheKey = () => 'glow' + floor;
    return material;
}
// Maskenin bulanık halleri toplanır: [yarıçap m, ağırlık]
function blurSum(mask, wMeters, kernels) {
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
    return sum;
}
function floatTexture(W, H, pixel) { // pixel(kaynak sırası) -> [r, g, b]; satırlar aşağıdan yukarı
    const data = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = pixel((H - 1 - y) * W + x), i = (y * W + x) * 4; for (let n = 0; n < 3; n++) data[i + n] = h(c[n]); data[i + 3] = h(1); }
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function setContact(mask, wMeters, power) {
    const s = blurSum(mask, wMeters, [[0.02, 0.5], [0.07, 0.5]]); if (contact.tex.value) contact.tex.value.dispose();
    contact.tex.value = floatTexture(mask.width, mask.height, i => [s[i], 0, 0]); contact.power.value = power;
}
// Önden ışıklı harfin yüzü: ortası sıcak, kenarı daha sönük, LED sıraları belli belirsiz
function faceLight(mask, metersPerPx, color, height) {
    const k = Math.min(1, 1100 / mask.width, 700 / mask.height), c = document.createElement('canvas'); c.width = Math.ceil(mask.width * k); c.height = Math.ceil(mask.height * k); c.getContext('2d', { willReadFrequently: true }).drawImage(mask, 0, 0, c.width, c.height);
    const W = mask.width * metersPerPx, s = blurSum(c, W, [[Math.min(0.05, height * 0.05), 1]]), base = lin(color).toArray(), hot = base.map(v => v + (1 - v) * 0.09), m = k / metersPerPx;
    const t = floatTexture(c.width, c.height, i => {
        const x = i % c.width / m, y = (i / c.width | 0) / m, e = THREE.MathUtils.smoothstep(s[i], 0.42, 1), led = 1 + 0.05 * Math.sin(x * 78) * Math.sin(y * 78), v = (0.5 + 0.62 * e) * led;
        return [0, 1, 2].map(n => (base[n] + (hot[n] - base[n]) * e * e) * v);
    });
    t.repeat.set(1 / W, 1 / (mask.height * metersPerPx)); t.offset.set(0.5, 0.5); return t;
}
// emission: canvas (beyaz = ışık veren), kernels: [yarıçap m, ağırlık]
function setGlow(mask, wMeters, hMeters, color, kernels, power) {
    const sum = blurSum(mask, wMeters, kernels), c = lin(color); if (glow.tex.value) glow.tex.value.dispose();
    const t = floatTexture(mask.width, mask.height, i => [sum[i] * c.r, sum[i] * c.g, sum[i] * c.b]);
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
// Kromun gördüğü sokak: gökyüzü, karşı binalar, yol. Ufuk çizgisi keskin olduğu için harf gerçekten metal gibi durur.
const streets = new Map();
function streetEnv(night) {
    if (streets.has(night)) return streets.get(night);
    const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    let seed = 41; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, grad = (y0, y1, stops) => { const l = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, q]) => l.addColorStop(o, q)); g.fillStyle = l; g.fillRect(0, y0, W, y1 - y0); };
    grad(0, H * 0.5, night ? [[0, '#23262d'], [0.6, '#3b3f49'], [0.9, '#6a6260'], [1, '#97826c']] : [[0, '#7d99b8'], [0.5, '#a9bccd'], [1, '#f2f5f8']]);
    if (!night) for (let i = 0; i < 46; i++) { const x = r() * W, y = H * (0.12 + r() * 0.24), w = 30 + r() * 110, q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(x, y); g.scale(w, 8 + r() * 16); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
    grad(H * 0.5, H, night ? [[0, '#574736'], [0.12, '#1d1c1f'], [0.45, '#3a332d'], [1, '#15151a']] : [[0, '#3b3b3d'], [0.1, '#55565a'], [0.3, '#8d8c89'], [0.55, '#c3beb5'], [1, '#77736d']]);
    for (let x = 0; x < W;) {
        const w = 26 + r() * 46, h = H * (0.05 + r() * 0.11), top = H * 0.505 - h, v = 26 + r() * 46;
        g.fillStyle = night ? `rgb(${v * 0.4},${v * 0.38},${v * 0.45})` : `rgb(${v * 1.5},${v * 1.3},${v * 1.15})`; g.fillRect(x, top, w - (r() < 0.25 ? 9 : 0), h);
        for (let y = top + 5; y < H * 0.48; y += 9) for (let u = x + 4; u < x + w - 8; u += 9) if (r() < (night ? 0.42 : 0.75)) { g.fillStyle = night ? (r() < 0.75 ? '#ffd596' : '#cfe2ff') : '#c4dcef'; g.fillRect(u, y, 4, 5); }
        if (night) { g.fillStyle = r() < 0.6 ? '#fff0cf' : ['#ff9d72', '#9fd0ff', '#ffffff'][r() * 3 | 0]; g.fillRect(x + 3, H * 0.484, w - 12, 7); }
        x += w;
    }
    const d = g.getImageData(0, 0, W, H).data, gain = night ? 3.2 : 1.9, t = floatTexture(W, H, i => [0, 1, 2].map(n => { const v = Math.pow(d[i * 4 + n] / 255, 2.2); return v * (v > 0.6 ? gain * 1.6 : gain); }));
    t.mapping = THREE.EquirectangularReflectionMapping; const e = pmrem.fromEquirectangular(t).texture; t.dispose(); streets.set(night, e); return e;
}
// Camda karşı sokağın yansıması: fotoğraf birkaç metre öndeymiş gibi, bakış açısıyla birlikte kayar.
function streetReflection(w, h, night, strength) {
    const tex = photoTexture(night ? 'sokak_gece' : 'sokak_gunduz', true);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tex: { value: tex }, power: { value: strength } },
        vertexShader: 'varying vec3 p; void main(){ vec4 q = modelMatrix * vec4(position,1.); p = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
        fragmentShader: `varying vec3 p; uniform sampler2D tex; uniform float power;
            void main(){ vec3 V = normalize(p - cameraPosition), N = normalize(vec3(sin(p.x * 2.1 + p.y * .7) * .006, sin(p.y * 2.6 + p.x) * .006, 1.)), R = reflect(V, N);
            vec3 q = p + R * (7. / max(R.z, .15)); vec2 u = vec2(.5 - q.x / 17., .3 + (q.y - .4) / 9.5); u.x = abs(fract(u.x * .5) * 2. - 1.); u.y = clamp(u.y, .02, .98);
            float f = .55 + 3. * pow(1. - max(dot(-V, N), 0.), 3.); gl_FragColor = vec4(texture2D(tex, u, 1.2).rgb * power * f, 1.); }` }));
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
// Kısacık kenarlar pah kırılırken ters döner ve harfin boşluğu dolar: iki ucu tek noktada birleştirilir.
function tidy(p, least = 2) {
    const q = p.map(v => [...v]);
    for (let i = 0; i < q.length && q.length > 4;) {
        const j = (i + 1) % q.length; if (Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) >= least) { i++; continue; }
        const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[j], d = q[(j + 1) % q.length], ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - c[0], vy = d[1] - c[1], cr = ux * vy - uy * vx;
        const t = Math.abs(cr) > 0.3 * Math.hypot(ux, uy) * Math.hypot(vx, vy) ? ((c[0] - b[0]) * vy - (c[1] - b[1]) * vx) / cr : 0, corner = [b[0] + ux * t, b[1] + uy * t];
        q[i] = t && Math.hypot(corner[0] - b[0], corner[1] - b[1]) < 4 ? corner : [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; q.splice(j, 1); if (j < i) i--; else i = Math.max(0, i - 1);
    }
    return q;
}
// Pahlı harf gövdesi. Yüzün alanı harfinkinden büyük çıkarsa boşluk dolmuş demektir: o harf pahsız çizilir.
function letterBody(s, options) {
    const g = new THREE.ExtrudeGeometry(s, options), p = g.attributes.position, cap = g.groups[0], ring = l => Math.abs(THREE.ShapeUtils.area(l)); let sum = 0;
    for (let i = cap.start; i < cap.start + cap.count; i += 3) sum += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getY(i + 1) - p.getY(i))) / 4; // ön ve arka yüz
    if (sum <= (ring(s.getPoints()) - s.holes.reduce((t, h) => t + ring(h.getPoints()), 0)) * 1.002) return g;
    g.dispose(); return new THREE.ExtrudeGeometry(s, { depth: options.depth + options.bevelThickness, bevelEnabled: false });
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const within = (pt, p) => p.reduce((c, a, i) => { const b = p[(i + p.length - 1) % p.length]; return (a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
function shapes(mask, metersPerPx, eps = 0.16) {
    const cx = mask.width / 2, cy = mask.height / 2, all = contours(mask).map(l => tidy(sharpen(simplify(l, eps)))).filter(l => l.length > 2).map(l => ({ l, a: area(l) }));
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
function edgeDistance(mask) { // her pikselin harf kenarına uzaklığı
    const W = mask.width, H = mask.height, a = mask.getContext('2d').getImageData(0, 0, W, H).data, D = new Float32Array(W * H), R2 = Math.SQRT2, R5 = Math.sqrt(5);
    const near = [[-1, 0, 1], [0, -1, 1], [-1, -1, R2], [1, -1, R2], [-2, -1, R5], [-1, -2, R5], [1, -2, R5], [2, -1, R5]];
    for (let i = 0; i < W * H; i++) D[i] = a[i * 4 + 3] > 127 ? 1e6 : 0;
    for (const f of [1, -1]) for (let n = 0; n < W * H; n++) { const i = f > 0 ? n : W * H - 1 - n; if (!D[i]) continue; const x = i % W, y = i / W | 0; for (const [dx, dy, c] of near) { const u = x + dx * f, v = y + dy * f; if (u >= 0 && v >= 0 && u < W && v < H) D[i] = Math.min(D[i], D[v * W + u] + c); } } return D;
}
// Ampul yerleri: harfin orta hattı, köşeye kaçan uçları kırpılmış. Harfin dışına taşacak ampul konmaz, kaç tane olduğu spots.lost ile döner.
const measured = new WeakMap(); // aynı harfin orta hattı bir kez hesaplanır
function bulbSpots(mask, step, radius) {
    const W = mask.width, H = mask.height; if (!measured.has(mask)) measured.set(mask, { D: edgeDistance(mask), paths: centerline(mask) }); const { D, paths } = measured.get(mask);
    const depth = ([x, y]) => D[Math.min(H - 1, Math.max(0, Math.floor(H / 2 - y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x + W / 2)))] - 0.5, key = p => p.map(v => v.toFixed(1)).join();
    const ends = new Map(); for (const p of paths) for (const e of [p[0], p[p.length - 1]]) ends.set(key(e), (ends.get(key(e)) || 0) + 1);
    const spots = []; let lost = 0; const put = p => { if (depth(p) >= radius * 1.05) spots.push([p[0], p[1]]); else lost++; };
    const trim = p => { let i = 0; while (i + 6 < p.length && depth(p[i + 6]) - depth(p[i]) > 0.38 * pathLength(p.slice(i, i + 7))) i++; if (i) i += 3; let j = i; while (j < p.length && depth(p[j]) < radius * 1.35 && j - i < radius * 3) j++; if (j < p.length && depth(p[j]) >= radius * 1.35) i = j; return i ? p.slice(Math.min(i, p.length - 1)) : p; }; // köşeye giden kuyrukta kenara uzaklık hızla azalır
    for (let p of paths.map(p => [p, pathLength(p)]).sort((x, y) => y[1] - x[1]).map(x => x[0])) {
        if (p.length < 2) { put(p[0]); continue; }
        const loop = p.length > 6 && key(p[0]) === key(p[p.length - 1]), free = [p[0], p[p.length - 1]].map(e => !loop && ends.get(key(e)) === 1);
        if (free[0]) p = trim(p); if (free[1]) p = trim([...p].reverse()).reverse();
        const len = pathLength(p); if (len < step * 0.7) { if (free[0] && free[1]) put(p.reduce((m, v) => depth(v) > depth(m) ? v : m)); else if (!free[0] && !free[1]) continue; else put(free[0] ? p[p.length - 1] : p[0]); continue; }
        const n = Math.max(1, Math.round(len / step)); let at = 0, k = 0; put(p[0]);
        for (let i = 1; i < p.length; i++) { const d = pathLength([p[i - 1], p[i]]); while (k + 1 < n && at + d >= len * (k + 1) / n) { const t = (len * ++k / n - at) / d; put([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]); } at += d; }
        if (!loop) put(p[p.length - 1]);
    }
    const out = spots.filter((v, i) => !spots.slice(0, i).some(o => Math.hypot(v[0] - o[0], v[1] - o[1]) < step * 0.66)); out.lost = lost; return out;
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
function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); for (const m of [c.material].flat()) if (m) for (const k of ['emissiveMap', 'alphaMap']) if (m[k]) m[k].dispose(); }); o.removeFromParent(); }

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
// Budanmış şimşir saksısı
function planter(x, z) {
    const G = new THREE.Group(), n = 1100, s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.014, 0.02, 0, 0.042); s.quadraticCurveTo(-0.014, 0.02, 0, 0);
    G.add(box(0.36, 0.42, 0.36, paint('#33363a', 0.75), 0, 0.21, 0, 0.012));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 14), paint('#0f1d0c', 1)); core.position.y = 0.62; core.castShadow = true; G.add(core);
    const mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 3), lit(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide })), n), o = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
    let seed = 9 + Math.round(Math.abs(x) * 100); const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { v.set(r() - 0.5, r() - 0.5, r() * 0.9 - 0.25).normalize(); o.position.copy(v).multiplyScalar(0.225 + r() * 0.035); o.position.y += 0.62; o.lookAt(v.x * 3 + (r() - 0.5) * 3, 0.62 + v.y * 3 + r() * 2, v.z * 3 + (r() - 0.5)); o.rotateZ(r() * 6.3); o.scale.setScalar(0.5 + r() * 0.4); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); c.setHSL(0.24 + r() * 0.05, 0.42, 0.04 + r() * 0.06); mesh.setColorAt(i, c); }
    mesh.castShadow = mesh.receiveShadow = true; G.add(mesh);
    G.position.set(x, 0, z); return G;
}
// Karedeki görünmeyen ağaç: yalnız güneşli havada cepheye düşen yaprak gölgesi
function treeShade(view, viewH, spread = 0.55) {
    const s = new THREE.Shape(); s.moveTo(0, -0.06); s.quadraticCurveTo(0.045, 0, 0, 0.07); s.quadraticCurveTo(-0.045, 0, 0, -0.06);
    const n = 700, m = new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 3), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), n), o = new THREE.Object3D();
    let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, k = view * 0.3, twigs = Array.from({ length: 26 }, () => [-(0.5 - r() * r() * spread) * view, viewH * (0.2 + r() * 0.85), 0.1 + r() * 0.22]);
    for (let i = 0; i < n; i++) { const [x, y, q] = twigs[i % twigs.length], a = r() * 6.3, d = Math.sqrt(r()) * q; o.position.set(x + Math.cos(a) * d - 0.45 * k, y + Math.sin(a) * d * 0.6 + 0.75 * k, 0.8 * k + r() * 0.4); o.rotation.set(r() * 2, r() * 2, r() * 6.3); o.scale.setScalar(0.7 + r() * 0.8); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.castShadow = true; m.frustumCulled = false; return m;
}
// Gece vitrinden kaldırıma taşan ışık
function spill(w, x = 0) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 64); a.addColorStop(0, '#fff'); a.addColorStop(0.4, '#777'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, 128, 64);
    const b = g.createLinearGradient(0, 0, 128, 0); b.addColorStop(0, '#000'); b.addColorStop(0.14, '#fff'); b.addColorStop(0.86, '#fff'); b.addColorStop(1, '#000'); g.globalCompositeOperation = 'multiply'; g.fillStyle = b; g.fillRect(0, 0, 128, 64);
    const geo = new THREE.PlaneGeometry(w, 2.6), p = geo.attributes.position, uv1 = geo.attributes.uv.clone(), uv = geo.attributes.uv; geo.setAttribute('uv1', uv1); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + x, p.getY(i));
    const mask = new THREE.CanvasTexture(c); mask.channel = 1;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: surface('Kaldırım').map, alphaMap: mask, color: new THREE.Color('#ffdcb4').multiplyScalar(0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.008, 1.3); return m;
}
function pictureBehind(name, w, h, x, y, z, bright) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: photoTexture(name, true), color: new THREE.Color(bright, bright, bright) })); m.userData.picture = true; m.position.set(x, y, z); return m;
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
    const G = new THREE.Group(), look = SHOPS[kind], half = view * 0.43, n = Math.max(2, Math.round(half * 2 / 1.7)), cell = half * 2 / n, door = n >> 1, top = 2.55, holes = [], frame = paint(look.frame, 0.38, 0.55), t = 0.055;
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
        const mirror = streetReflection(w, h, night, night ? 0.05 : 0.3); mirror.position.copy(pane.position); mirror.position.z += 0.002; mirror.renderOrder = 4; G.add(mirror); if (night) G.add(spill(w * 1.25, x + w / 2));
        G.add(softShade(w, 0.5, x + w / 2, top - 0.25, -0.2, 0.6));
    }
    G.add(wallWithHoles(look.wall, -view * 0.9, view * 0.9, 0, Math.max(viewH + 1, 5.5), holes, 0.24));
    const pw = half * 3.3, ph = pw * 0.5625;
    G.add(pictureBehind(look.inside, pw, ph, 0, ph * 0.37, -1.7, night ? 0.8 : 0.34));
    const bandH = Math.min(1.35, Math.max(1.02, viewH - 0.85 - top - 0.12));
    if (look.band) {
        const b = new THREE.Group(), pm = lit(new THREE.MeshPhysicalMaterial({ color: lin(look.band), roughness: 0.42, metalness: 0.15 }), 0.17), cnt = Math.max(1, Math.round(half * 2 / 2.4)), pwid = half * 2 / cnt;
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
    G.add(pavement(view * 1.8, night)); if (!night) G.add(treeShade(view, viewH));
    const dx = -half + door * cell; for (const x of n > 2 ? [dx - 0.02, dx + cell + 0.02] : [dx - 0.02]) G.add(planter(x, 0.3));
    G.userData = { half, bandY: top + (look.awning ? 0.16 : 0.12) + bandH / 2, bandZ: look.band ? 0.055 : 0 };
    return G;
}
function windowScene(w, h, inside, night, view, viewH) {
    const G = new THREE.Group(), y0 = h > 1.9 ? 0.12 : inside ? 0.75 : 0.45, f = 0.06, frame = paint(inside ? '#e9e7e2' : '#1a1b1e', 0.4, inside ? 0 : 0.5), z = inside ? -0.12 : -0.1;
    G.add(wallWithHoles(inside ? 'Beyaz Duvar' : 'Taş', -view, view, 0, y0 + h + 3, [[-w / 2 - f, y0 - f, w + f * 2, h + f * 2]], inside ? 0.28 : 0.22));
    for (const [bw, bh, x, y] of [[w + f * 2, f, 0, y0 - f / 2], [w + f * 2, f, 0, y0 + h + f / 2], [f, h, -w / 2 - f / 2, y0 + h / 2], [f, h, w / 2 + f / 2, y0 + h / 2]]) G.add(box(bw, bh, 0.1, frame, x, y, z));
    if (inside) G.add(box(w + 0.3, 0.04, 0.3, paint('#d9d4ca', 0.5), 0, y0 - f - 0.02, 0.06));
    const pw = Math.max(w * 1.7, h * 2.4) + 1.2, ph = pw * 0.5625;
    G.add(pictureBehind(inside ? (night ? 'sokak_gece' : 'sokak_gunduz') : 'ic_kafe', pw, ph, 0, y0 + h / 2 + (inside ? 0 : ph * 0.02), -2.2, inside ? 1 : night ? 0.85 : 0.42));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass(inside ? 0.25 : night ? 0.7 : 1.1)); pane.position.set(0, y0 + h / 2, z + 0.012); pane.renderOrder = 4; G.add(pane, softShade(w, 0.35, 0, y0 + h - 0.175, z - 0.01, 0.4));
    if (inside) { const fl = wallPlane('Ahşap', view * 2, 6); fl.rotation.x = -Math.PI / 2; fl.position.z = 3; G.add(fl); } else {
        G.add(pavement(view * 2, night), box(w + f * 2 + 0.12, 0.05, 0.2, paint('#a39f98', 0.8), 0, y0 - f - 0.02, 0.03)); if (night) G.add(spill(w * 1.3)); else G.add(treeShade(Math.max(view * 1.2, w * 1.75), y0 + h + 0.6, 0.16));
        const mirror = streetReflection(w, h, night, night ? 0.035 : 0.2); mirror.position.set(0, y0 + h / 2, z + 0.014); mirror.renderOrder = 5; G.add(mirror);
    }
    // Yazının camın arka yüzüne düşen ince gölgesi, folyonun camda durduğunu belli eder
    const ghost = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: inside ? 0.12 : 0.34, depthWrite: false })); ghost.position.set(0.012, y0 + h / 2 - 0.016, z - 0.012); ghost.renderOrder = 1; G.add(ghost);
    const film = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.32, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0, normalMap: waves(), normalScale: new THREE.Vector2(0.05, 0.05), clearcoat: inside ? 0 : 0.35, clearcoatRoughness: 0.12 }));
    // Buzlu folyo: arkadaki mekân gerçekten bulanıklaşır
    const back = G.children.find(c => c.userData.picture), frost = { value: 0 }; film.userData.frost = frost;
    film.material.onBeforeCompile = s => {
        Object.assign(s.uniforms, { backTex: { value: back.material.map }, backPos: { value: back.position }, backSize: { value: new THREE.Vector2(pw, ph) }, backGain: { value: back.material.color.r }, frost });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D backTex; uniform vec3 backPos; uniform vec2 backSize; uniform float backGain, frost;')
            .replace('#include <opaque_fragment>', `if (frost > 0. && diffuseColor.a > .02) {
                vec3 ray = vAt - cameraPosition; vec3 at = vAt + ray * ((backPos.z - vAt.z) / ray.z); vec2 u = (at.xy - backPos.xy) / backSize + .5; vec3 sum = vec3(0.);
                float turn = fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 4375.5) * 6.28;
                for (int i = 0; i < 20; i++) { float k = float(i) + .5, a = k * 2.4 + turn, d = sqrt(k / 20.) * .055; sum += textureLod(backTex, u + vec2(cos(a), sin(a) * 1.78) * d, 4.).rgb; }
                float soft = 1. - smoothstep(.84, .97, diffuseColor.a); outgoingLight = mix(outgoingLight, outgoingLight * .42 + sum / 20. * backGain * .72, soft); diffuseColor.a = mix(diffuseColor.a, min(1., diffuseColor.a * 1.24), soft);
            }
            #include <opaque_fragment>`);
    };
    film.position.set(0, y0 + h / 2, z + 0.006); film.renderOrder = 2; film.receiveShadow = true; G.add(film);
    const led = ledPane(w, h); led.position.set(0, y0 + h / 2, z + 0.02); G.add(led); G.userData = { film, ghost, y0, led }; return G;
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

// ---------- Fotoğraf dükkanlar ----------
// Gerçek cephe fotoğrafı, tabelası boş. kose: tabela yüzünün köşeleri (sol üst, sağ üst, sağ alt, sol alt; genişlik ve yüksekliğe oran), orta: merceğin baktığı x.
// Saatler Aydınlık, Loş, Karanlık sırasıyla: dis = dışarının, ic = vitrin ve lambaların çarpanı, yer = kaldırıma düşen vitrin ışığı. koyu: tabelanın fotoğraftaki parlaklığı.
const PHOTO_SHOPS = {
    'Cadde Mağazası': { file: 'dukkan_cadde', kose: [[0.01484, -0.00222], [0.95905, 0.11627], [0.95988, 0.36498], [0.01513, 0.30898]], orta: 0.4711, koyu: 0.03,
        dis: [[2.7, 2.6, 2.45], [1, 1, 1], [0.3, 0.35, 0.47]], ic: [[1.05, 1.05, 1.05], [1, 1, 1], [0.95, 0.88, 0.78]], yer: [0, 0.1, 0.9], renk: [0.8, 0.3, 0.1] },
    'Köşe Dükkan': { file: 'dukkan_kose', kose: [[0.03477, 0.07333], [0.89482, 0.18089], [0.89808, 0.36356], [0.0318, 0.31067]], orta: 0.5037, koyu: 0.045,
        dis: [[1, 1, 1], [0.27, 0.32, 0.44], [0.07, 0.09, 0.15]], ic: [[1, 1, 1], [1.45, 1.22, 0.95], [1.3, 1.05, 0.78]], yer: [0, 0.45, 0.32], renk: [0.75, 0.24, 0.08] }
};
// Çıkıştaki ton eşlemenin tersi
const TONE = 'c = max(c, 0.); float t = max(max(c.r, c.g), c.b), d = min(min(c.r, c.g), c.b); c += d < .04 ? sqrt(d / 6.25) - d : .04; t = max(max(c.r, c.g), c.b); if (t > .8) { float k = min(t - .04, .92); c *= (.0576 / (1. - k) + .56) / t; }';
const at = (list, level) => { const i = Math.min(1, Math.floor(level)), k = level - i, a = [list[i]].flat(), b = [list[i + 1]].flat(); return a.map((v, n) => v + (b[n] - v) * k); };
// Dört köşeden fotoğraf makinesinin yeri bulunur; harfler böylece cepheyle aynı açıda, gerçek derinlikle durur. Tabela genişliği 1 birimdir.
function solveCamera(shop, aspect) {
    if (shop.cam) return shop.cam;
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = shop.kose.map(([x, y]) => [x * aspect, y]), f = 1.25, cx = shop.orta * aspect;
    const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
    const U = [x1 - x0 + g * x1, y1 - y0 + g * y1, g], V = [x3 - x0 + h * x3, y3 - y0 + h * y3, h], O = [x0, y0, 1], M = [0, 1, 2].map(i => O[i] + U[i] / 2 + V[i] / 2);
    const ray = (c, cy) => new THREE.Vector3((c[0] - cx * c[2]) / f, -(c[1] - cy * c[2]) / f, -c[2]), dot = cy => ray(U, cy).dot(ray(V, cy));
    let a = 0.3, b = 0.7; for (let i = 0; i < 30 && Math.abs(dot(b)) > 1e-9; i++) { const n = b - dot(b) * (b - a) / (dot(b) - dot(a) || 1e-12); a = b; b = n; }
    const r1 = ray(U, b), r2 = ray(V, b).negate(), t = ray(M, b), k = 1 / r1.length(), oran = r2.length() * k; r1.multiplyScalar(k); r2.addScaledVector(r1, -r2.dot(r1)).normalize();
    return shop.cam = { f, cx, cy: b, oran, view: new THREE.Matrix4().makeBasis(r1, r2, new THREE.Vector3().crossVectors(r1, r2)).setPosition(t.multiplyScalar(k)) };
}
const shopZoom = { value: new THREE.Vector3(1, 0.5, 0.75) }; // açılışta hafif yaklaşmadan geri çekilme: büyütme, merkez x, merkez y
function setShopCamera(shop, aspect, width, zoom) {
    const c = solveCamera(shop, aspect), px = shop.kose.reduce((t, p) => t + p[0] / 4, 0), py = shop.kose.reduce((t, p) => t + p[1] / 4, 0), pose = c.view.clone(), n = width * 0.05, far = width * 40;
    pose.setPosition(new THREE.Vector3().setFromMatrixPosition(c.view).multiplyScalar(width)).invert().decompose(camera.position, camera.quaternion, camera.scale);
    camera.near = n; camera.far = far; camera.updateMatrixWorld(true); shopZoom.value.set(zoom, px, 1 - py);
    const f = c.f * zoom, cx = px * aspect + (c.cx - px * aspect) * zoom, cy = py + (c.cy - py) * zoom;
    camera.projectionMatrix.set(2 * f / aspect, 0, 1 - 2 * cx / aspect, 0, 0, 2 * f, 2 * cy - 1, 0, 0, 0, -(far + n) / (far - n), -2 * far * n / (far - n), 0, 0, -1, 0);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
function photoShop(shop, aspect) {
    const G = new THREE.Group(), { oran } = solveCamera(shop, aspect), v = () => ({ value: new THREE.Vector3(1, 1, 1) });
    const u = { foto: { value: photoTexture(shop.file, true) }, isik: { value: photoTexture(shop.file + '_isik') }, dis: v(), ic: v(), yer: { value: 0 }, ekran: { value: new THREE.Vector2(1, 1) }, zoom: shopZoom, panel: v(), boya: { value: 0 }, dokuTex: { value: null }, dokuBoy: { value: 0 }, koyu: { value: shop.koyu },
        glowTex: glow.tex, glowOrigin: glow.origin, glowSize: glow.size, glowPower: glow.power, contactTex: contact.tex, contactPower: contact.power };
    const material = board => new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false, defines: board ? { TABELA: 1 } : {},
        vertexShader: board ? 'varying vec2 p; void main(){ vec4 q = modelMatrix * vec4(position,1.); p = q.xy; gl_Position = projectionMatrix * viewMatrix * q; }' : 'void main(){ gl_Position = vec4(position.xy * 2., 0., 1.); }',
        fragmentShader: `uniform sampler2D foto, isik, glowTex, contactTex; uniform vec3 dis, ic, zoom, panel; uniform sampler2D dokuTex; uniform float dokuBoy, yer, boya, koyu, glowPower, contactPower; uniform vec2 ekran, glowOrigin, glowSize; varying vec2 p;
            void main(){ vec2 s = (gl_FragCoord.xy / ekran - zoom.yz) / zoom.x + zoom.yz; vec3 c = texture2D(foto, s).rgb;
            #ifdef TABELA
                float y = dot(c, vec3(.2126, .7152, .0722)) / koyu; vec3 kap = dokuBoy > 0. ? panel * texture2D(dokuTex, p / dokuBoy).rgb * clamp(y, .75, 1.25) : panel * clamp(y, .25, 1.7); c = mix(c * dis, kap, boya); vec2 g = (p - glowOrigin) / glowSize + .5;
                if (all(greaterThan(g, vec2(0.))) && all(lessThan(g, vec2(1.)))) {
                    c *= 1. - contactPower * texture2D(contactTex, clamp(g + vec2(-.008, .014) / glowSize, 0., 1.)).r;
                    vec2 e = smoothstep(vec2(0.), vec2(.04), g) * smoothstep(vec2(0.), vec2(.04), 1. - g); c += (mix(vec3(.2), (dokuBoy > 0. ? kap / max(max(panel.r, max(panel.g, panel.b)), .001) * .8 : panel * .9) + .06, boya)) * texture2D(glowTex, g).rgb * e.x * e.y * glowPower;
                }
            #else
                vec3 m = texture2D(isik, s).rgb; c *= mix(dis, ic, m.r) + vec3(1., .72, .42) * m.g * yer;
            #endif
                // Çıkıştaki ton eşleme fotoğrafın rengini bozmasın diye tersi uygulanır
                ${TONE}
                gl_FragColor = vec4(c, 1.); }` });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(false)), board = new THREE.Mesh(new THREE.PlaneGeometry(1, oran), material(true)), shade = new THREE.Mesh(new THREE.PlaneGeometry(1, oran), new THREE.ShadowMaterial({ opacity: 0.35, depthWrite: false }));
    back.frustumCulled = false; back.renderOrder = -4; board.renderOrder = -3; shade.renderOrder = -2; shade.position.z = 0.0005; shade.receiveShadow = true; G.add(back, board, shade); G.userData = { u, oran, shop }; return G;
}

// Folyonun vitrini: fotoğrafın cam alanında yalnız sokağın yansıması durur; folyo, dükkanın içi ve kenar LED'i üstüne hesaplanır.
// _isik dosyası: yeşil = denizlik ve kaldırım, mavi = pencere kasası. yansi = camdaki yansıma, icgain = dükkanın içi, arka = folyodan sızan iç ışık.
const VITRIN = { file: 'vitrin', kose: [[0.17498, 0.08978], [0.82639, 0.176], [0.81987, 0.75778], [0.18832, 0.87467]], orta: 0.5404,
    dis: [[1, 1, 1], [0.27, 0.32, 0.44], [0.065, 0.085, 0.14]], yansi: [0.45, 0.13, 0.03], icgain: [0.14, 0.36, 0.34], arka: [0, 0.22, 0.24] };
// Camın içinden kenarı dolanan LED. at: sol üstten cm değil metre; dön: 0-1, şeridin ne kadarı yandı. Dönen: x şerit, y yakın ışık, z yayılan ışık
const LED = `vec3 kenarLed(vec2 at, vec2 boy, float don){ float cevre = 2. * (boy.x + boy.y), s = don * cevre * 1.04, r = min(min(boy.x, boy.y) * .3, .3); vec3 sum = vec3(0.);
    vec4 uzak = vec4(at.y, boy.x - at.x, boy.y - at.y, at.x), yol = vec4(at.x, boy.x + at.y, boy.x + boy.y + boy.x - at.x, 2. * boy.x + boy.y + boy.y - at.y);
    for (int i = 0; i < 4; i++) { float d = uzak[i], on = clamp((s - yol[i]) / (cevre * .04), 0., 1.), k = abs(d - .014) / .009; sum += on * vec3(exp(-k * k), exp(-d / (r * .22)), exp(-d / r)); } return sum; }`;
const lerpQuad = (q, kx, ky) => { // pencere düzleminde kx, ky kadar büyütülmüş köşeler ve bunu fotoğrafa geri çeviren matris (sol alt köşe 0,0)
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
    const H = new THREE.Matrix3().set(x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1), S = new THREE.Matrix3().set(kx, 0, 0.5 - kx / 2, 0, ky, 0.5 - ky / 2, 0, 0, 1), flip = new THREE.Matrix3().set(1, 0, 0, 0, -1, 1, 0, 0, 1);
    const kose = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => { const p = new THREE.Vector3(u, v, 1).applyMatrix3(S).applyMatrix3(H); return [p.x / p.z, p.y / p.z]; });
    return { kose, geri: flip.clone().multiply(H).multiply(S.invert()).multiply(H.clone().invert()).multiply(flip) };
};
let vitrinOran = 0;
// Camın en/boy oranı fotoğraftakine yakınsa duvarla birlikte hafifçe gerilir; çok farklıysa (kapı camı, uzun şerit) null döner ve çizim vitrin kullanılır
function fitWindow(w, h) {
    vitrinOran = vitrinOran || solveCamera({ ...VITRIN }, 1.5).oran; const k = w / h * vitrinOran; return k > 1.42 || k < 0.84 ? null : [Math.max(1, k), Math.max(1, 1 / k)];
}
function photoWindow() {
    const v = () => ({ value: new THREE.Vector3(1, 1, 1) }), n = x => ({ value: x }), G = new THREE.Group();
    const u = { foto: n(photoTexture(VITRIN.file, true)), isik: n(photoTexture(VITRIN.file + '_isik')), ic: n(photoTexture('ic_butik', true)), film: n(null), ekran: n(new THREE.Vector2(1, 1)), zoom: shopZoom, geri: n(new THREE.Matrix3()), boy: n(new THREE.Vector2(1, 1)),
        dis: v(), yansi: n(0), icgain: n(0), arka: n(0), yer: v(), led: v(), don: n(0), sar: n(1), buzlu: n(0), gecir: n(0), ayna: n(0), yazi: n(null) };
    const head = `uniform sampler2D foto, isik, ic, film, yazi; uniform vec3 dis, zoom, yer, led; uniform mat3 geri; uniform vec2 ekran, boy; uniform float yansi, icgain, arka, don, sar, buzlu, gecir, ayna; varying vec3 yerde;
        vec2 yeri(){ vec2 s = (gl_FragCoord.xy / ekran - zoom.yz) / zoom.x + zoom.yz; vec3 q = geri * vec3(s, 1.); return q.xy / q.z; }`;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 yerde; void main(){ yerde = vec3(0.); gl_Position = vec4(position.xy * 2., 0., 1.); }',
        fragmentShader: `${head} void main(){ vec2 s = yeri(); vec3 c = texture2D(foto, s).rgb, m = texture2D(isik, s).rgb; c = c * dis + c * m.g * yer + (c + .02) * m.b * yer * .8; ${TONE} gl_FragColor = vec4(c, 1.); }` }));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 yerde; void main(){ vec4 q = modelMatrix * vec4(position, 1.); yerde = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
        fragmentShader: `${head} ${LED}
            vec3 dukkan(vec2 u, float lod){ return textureLod(ic, clamp(u, .01, .99), lod).rgb; }
            void main(){ vec2 at = vec2(yerde.x + boy.x / 2., boy.y / 2. - yerde.y), uv = vec2(at.x / boy.x, 1. - at.y / boy.y); vec3 ray = normalize(yerde - cameraPosition);
                float en = max(boy.x * 1.5, boy.y * 2.4) , derin = en * .42; vec2 k = (yerde + ray * (derin / -ray.z)).xy / vec2(en * 1.25, en * .7) + vec2(.5, .53);
                vec3 oda = dukkan(k, 0.) * vec3(1.05, .95, .8) * icgain; vec4 f = texture2D(film, uv);
                float kenar = uv.x + .012 * sin(uv.y * 5.), acik = smoothstep(sar * 1.08, sar * 1.08 - .004, kenar), kivrim = sar < 1. ? smoothstep(.06, 0., abs(kenar - sar * 1.08)) : 0.; f.a *= acik;
                if (buzlu > 0.) { vec3 sum = vec3(0.); float turn = fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 4375.5) * 6.28; for (int i = 0; i < 16; i++) { float r = float(i) + .5, a = r * 2.4 + turn, d = sqrt(r / 16.) * .06; sum += dukkan(k + vec2(cos(a), sin(a) * 1.7) * d, 4.); }
                    oda = mix(oda, sum / 16. * vec3(1.05, .95, .8) * icgain, smoothstep(0., .5, f.a)); }
                vec3 l = kenarLed(at, boy, don), isigi = led * (l.y * 1.1 + l.z * .55);
                // Işık içeriden vurur: açık camda şerit ve hafif hâlesi, folyolu yerde folyonun geçirdiği kadarı görünür
                float sut = buzlu * smoothstep(.97, .84, f.a); // buzlu folyonun yazısız yeri
                vec3 c = mix(oda + isigi * .22 * (1. - sut), f.rgb * (dis * mix(1., .62, sut) + arka * mix(gecir, .25, sut)), f.a) + isigi * f.rgb * gecir * f.a * mix(1., .85, sut) * (1. - .75 * buzlu * (1. - sut)) + (led + .25 * max(led.r, max(led.g, led.b))) * l.x * mix(2.2, .5 + gecir, f.a);
                // Arkadan vuran ışık yazının kenarından taşar, yazının kendi rengi de hafifçe parlar
                vec3 y = texture2D(yazi, uv).rgb * acik * don; float sizma = mix(.3, 1., gecir), dolu = mix(.65, 1., f.a);
                c += led * (y.b * .62 + y.g * .3) * (1. - y.r) * sizma * dolu + (f.rgb * .36 + led * .1 * (1. - y.g)) * max(led.r, max(led.g, led.b)) * y.r * mix(.75, 1., gecir);
                c += texture2D(foto, yeri()).rgb * yansi * (1. + 2.6 * ayna * f.a) + kivrim * .16 * dis; ${TONE} gl_FragColor = vec4(c, 1.); }` }));
    back.frustumCulled = false; back.renderOrder = -4; pane.renderOrder = -3; G.add(back, pane); G.userData = { u, pane }; return G;
}
// Çizim vitrinde ve içeriden bakışta aynı LED, camın önüne eklenen ışık olarak çizilir
function ledPane(w, h) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { led: { value: new THREE.Vector3() }, don: { value: 1 }, boy: { value: new THREE.Vector2(w, h) }, gecir: { value: 1 }, yazi: { value: null }, murekkep: { value: new THREE.Vector3() } },
        vertexShader: 'varying vec2 at; uniform vec2 boy; void main(){ at = vec2(uv.x, 1. - uv.y) * boy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 at; uniform vec3 led, murekkep; uniform sampler2D yazi; uniform vec2 boy; uniform float don, gecir; ${LED} void main(){ vec3 y = texture2D(yazi, vec2(at.x / boy.x, 1. - at.y / boy.y)).rgb; vec3 l = kenarLed(at, boy, don); gl_FragColor = vec4(led * ((l.y * .9 + l.z * .4) * gecir * (1. - .55 * y.r) + l.x * 1.8) + l.x * .3 * max(led.r, max(led.g, led.b)) + led * (y.b * .5 + y.g * .22) * (1. - y.r) * mix(.3, 1., gecir) + murekkep * y.r * .22 * max(led.r, max(led.g, led.b)), 1.); }` }));
    m.renderOrder = 6; m.visible = false; return m;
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
const SATIN = { 'Mat Paslanmaz': '#aaa49d', 'Rose Gold': '#f0a28c', 'Krom': '#e4d6cd', 'Altın Krom': '#f2a040', 'Bakır': '#d97e58', 'Siyah Krom': '#3d3f44' }; // fotoğraf dükkanda fırçalı metal
const WOOD = 'Ahşap';
const METAL = { 'Mat Paslanmaz': ['#b9bcbf', 0.42], 'Rose Gold': ['#eeb09c', 0.12], 'Krom': ['#eef1f4', 0.07], 'Altın Krom': ['#f3b64a', 0.1], 'Bakır': ['#e08a62', 0.13], 'Siyah Krom': ['#4a4d53', 0.08] };
function boxLetters(o) {
    const G = new THREE.Group(), front = o.lit === 'front' || o.lit === 'both', lights = [], metals = [], gap = o.lit === 'back' || o.lit === 'both' ? 0.03 : 0.004, H = o.mask.height * o.metersPerPx / 2, W = o.mask.width * o.metersPerPx / 2, metal = METAL[o.material];
    const rim = Math.min(front ? 0.008 : 0.005, H * 0.02), options = { depth: Math.max(0.005, o.depth - rim), bevelEnabled: true, bevelThickness: rim, bevelSize: rim, bevelOffset: -rim, bevelSegments: 3 }; // kenardaki ince pah ışığı yakalar
    let face, side;
    const shiny = name => { const m = new THREE.MeshPhysicalMaterial({ color: o.satin ? SATIN[name] : METAL[name][0], metalness: 1, roughness: name === 'Mat Paslanmaz' ? 0.45 : o.satin ? 0.26 : METAL[name][1], envMap: streetEnv(o.night), envMapIntensity: o.night ? 0.85 : 1, normalMap: waves(), normalScale: new THREE.Vector2(0.035, 0.035) }); metals.push(m); return m; };
    if (metal) face = side = shiny(o.material);
    else if (o.material === WOOD) {
        const [file, size, tint] = WALLS[WOOD], set = (n, s) => { const t = photoTexture(`${file}_${n}`, s, true); t.repeat.set(1 / size, 1 / size); return t; };
        face = side = new THREE.MeshPhysicalMaterial({ map: set('renk', true), normalMap: set('normal'), roughness: 0.55, color: lin(tint).multiplyScalar(1.25), clearcoat: 0.25, clearcoatRoughness: 0.4 });
    } else {
        const plain = (c, ro, x) => new THREE.MeshPhysicalMaterial({ color: c, roughness: ro, ...x });
        side = plain(lin(o.color).multiplyScalar(front ? 0.55 : 0.85), 0.34, { clearcoat: 0.6, clearcoatRoughness: 0.2 });
        if (o.edge) side = METAL[o.edge] ? shiny(o.edge) : plain(o.edge, 0.34, { clearcoat: 0.6, clearcoatRoughness: 0.2 });
        face = front ? plain(o.color, 0.22, { clearcoat: 0.5, clearcoatRoughness: 0.08, emissive: '#ffffff', emissiveMap: faceLight(o.mask, o.metersPerPx, o.color, H * 2), emissiveIntensity: o.night ? 1.12 : 0.3 }) : plain(o.color, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.07, normalMap: waves(), normalScale: new THREE.Vector2(0.012, 0.012) });
    }
    if (front) lights.push([face, 1]);
    if (o.lit === 'side') { side = new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.4, emissive: lin(o.light), emissiveIntensity: o.night ? 1.5 : 0.5 }); lights.push([side, 1.5]); }
    if (o.lit === 'bulb') { // yuvarlak ampuller yüzün üstünde
        const glass = new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.15, emissive: lin(o.light).lerp(new THREE.Color(1, 1, 1), 0.25), emissiveIntensity: o.night ? 2.6 : 0.9 }), all = new THREE.InstancedMesh(new THREE.SphereGeometry(o.bulbSize, 14, 10), glass, o.bulbs.length), at = new THREE.Matrix4();
        o.bulbs.forEach(([x, y], i) => all.setMatrixAt(i, at.makeTranslation(x, y, gap + o.depth + o.bulbSize * 0.45))); all.frustumCulled = false; G.add(all); lights.push([glass, 2.6]);
    }
    let seed = 13; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
    for (const s of shapes(o.mask, o.metersPerPx)) {
        const raw = letterBody(s, options), g = toCreasedNormals(raw, 0.62), pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), tx = r() * 0.05, ty = r() * 0.07, cap = g.groups[0]; if (raw !== g) raw.dispose();
        for (let i = cap.start; i < cap.start + cap.count; i++) { // ön yüz çok hafif bombeli; her harf elle takıldığı için yansıması biraz farklı
            const fore = pos.getZ(i) > o.depth / 2; if (metal && fore) v.set(pos.getX(i) / W * 0.1 + tx, pos.getY(i) / H * (o.satin ? 0.09 : 0.26) + ty, 1).normalize(); else v.set(0, 0, fore ? 1 : -1); nor.setXYZ(i, v.x, v.y, v.z);
        }
        const mesh = new THREE.Mesh(g, [face, side]); mesh.position.z = gap; mesh.castShadow = mesh.receiveShadow = true; G.add(mesh);
    }
    Object.assign(G.userData, { lights, metals }); return { group: G };
}

// ---------- Işıklı kutu, totem ve araç ----------
// Baskı (yuz) ve ışık alan yerler (isik) tasarim.js'te çizilir, burada gövdeye giydirilir.
const canvasMap = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function outlineShape(w, h, kind) {
    const s = new THREE.Shape(), x = w / 2, y = h / 2; if (kind === 'oval') { s.absellipse(0, 0, x, y, 0, Math.PI * 2, false, 0); return s; }
    const q = kind === 'round' ? Math.min(w, h) * 0.22 : Math.min(0.012, h * 0.03);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2); s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5); return s;
}
// o: { w, h, depth, shape, edge, yuz, isik }; ikiYuz: arkası da baskılı
function lightBox(o) {
    const G = new THREE.Group(), pah = 0.006, rim = Math.min(0.022, o.h * 0.03), body = new THREE.MeshPhysicalMaterial({ color: lin(o.edge), roughness: 0.38, metalness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.3 });
    const kutu = new THREE.Mesh(new THREE.ExtrudeGeometry(outlineShape(o.w, o.h, o.shape), { depth: o.depth - pah * 2, bevelEnabled: true, bevelThickness: pah, bevelSize: pah, bevelOffset: -pah, bevelSegments: 2, curveSegments: 40 }), body); kutu.position.z = pah; kutu.castShadow = kutu.receiveShadow = true; G.add(kutu);
    const geo = new THREE.ShapeGeometry(outlineShape(o.w - rim * 2, o.h - rim * 2, o.shape), 40), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / o.w + 0.5, p.getY(i) / o.h + 0.5);
    const face = new THREE.MeshPhysicalMaterial({ map: canvasMap(o.yuz), roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.15, emissive: '#ffffff', emissiveMap: canvasMap(o.isik), emissiveIntensity: o.lit ? 1 : 0 });
    const yuz = new THREE.Mesh(geo, face); yuz.position.z = o.depth + 0.0008; yuz.receiveShadow = true; G.add(yuz);
    G.userData = { lights: o.lit ? [[face, 1]] : [], metals: [], face }; return { group: G };
}
function totemBody(o) { // zemini y = 0
    const G = new THREE.Group(), box1 = lightBox({ ...o, h: o.boxH }), metal = paint(o.edge, 0.4, 0.5); box1.group.position.set(0, o.h - o.boxH / 2, -o.depth / 2); G.add(box1.group);
    if (o.direk) { for (const x of o.w > 1.6 ? [-o.w * 0.3, o.w * 0.3] : [0]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, o.h - o.boxH + 0.05, 28), metal); d.position.set(x, (o.h - o.boxH) / 2, 0); d.castShadow = d.receiveShadow = true; G.add(d); G.add(box(0.36, 0.02, 0.36, metal, x, 0.01, 0, 0.004)); } }
    else G.add(box(o.w * 0.94, o.h - o.boxH + 0.01, o.depth * 0.8, paint('#2a2c30', 0.55, 0.3), 0, (o.h - o.boxH) / 2, 0, 0.006));
    if (o.ortada) for (const c of G.children) c.position.y -= o.h / 2; // fotoğrafta ortasından tutulup taşınır
    G.userData = box1.group.userData; return { group: G };
}

// Araçlar: burun solda, tekerlek yere y = 0'da basar. Ölçüler metredir; alan: yazının geleceği yan yüzey [x0, y0, x1, y1].
const ARACLAR = {
    'Panelvan': { boy: 5.4, en: 1.98, yuk: 2.46, teker: [-1.78, 1.52], tr: 0.345, alan: [-0.42, 1.02, 2.42, 2.2],
        profil: [[2.62, 0.44], [2.66, 0.9], [2.6, 2.3], [2.5, 2.4], [0.8, 2.46], [-0.95, 2.43], [-1.2, 2.34], [-2.02, 1.4], [-2.44, 1.2], [-2.62, 1.0], [-2.68, 0.62], [-2.6, 0.36]],
        ruzgar: [[-1.27, 2.27], [-1.97, 1.47]], cam: [[-1.72, 1.44], [-0.74, 1.44], [-0.74, 2.12], [-1.16, 2.12]], kapi: [-1.92, -0.66], surgu: [-0.5, 0.86], ayna: [-1.52, 1.6] },
    'Hafif Ticari': { boy: 4.4, en: 1.82, yuk: 1.86, teker: [-1.38, 1.36], tr: 0.315, alan: [-0.02, 0.78, 1.98, 1.62],
        profil: [[2.14, 0.4], [2.18, 0.8], [2.1, 1.7], [2.0, 1.8], [0.6, 1.86], [-0.4, 1.83], [-0.62, 1.76], [-1.3, 1.14], [-2.0, 0.98], [-2.14, 0.8], [-2.18, 0.5], [-2.1, 0.34]],
        ruzgar: [[-0.68, 1.71], [-1.24, 1.2]], cam: [[-1.02, 1.14], [-0.14, 1.14], [-0.14, 1.62], [-0.56, 1.62]], kapi: [-1.16, -0.06], surgu: [0.02, 0.98], ayna: [-0.86, 1.24] },
    'Kamyonet': { boy: 6.0, en: 1.94, yuk: 2.2, teker: [-2.1, 1.75], tr: 0.36, alan: [-0.86, 0.98, 2.96, 3.02], kasa: [-0.94, 0.86, 3.04, 3.12],
        profil: [[-1.06, 0.5], [-1.04, 1.2], [-1.08, 2.1], [-1.2, 2.2], [-1.5, 2.22], [-1.74, 2.14], [-2.4, 1.36], [-2.78, 1.18], [-2.94, 1.0], [-3.0, 0.66], [-2.92, 0.42]],
        ruzgar: [[-1.8, 2.07], [-2.35, 1.42]], cam: [[-2.16, 1.4], [-1.24, 1.4], [-1.24, 1.98], [-1.68, 1.98]], kapi: [-2.3, -1.14], surgu: null, ayna: [-2.02, 1.5] }
};
const roundPath = (pts, r) => { const s = new THREE.Shape(), n = pts.length, at = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(0.48, d / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; pts.forEach((p, i) => { const a = at(p, pts[(i + n - 1) % n], r), b = at(p, pts[(i + 1) % n], r); if (i) s.lineTo(...a); else s.moveTo(...a); s.quadraticCurveTo(p[0], p[1], ...b); }); s.closePath(); return s; };
function vehicle(o) {
    const A = ARACLAR[o.arac], G = new THREE.Group(), half = A.en / 2, pah = 0.085, uvW = A.boy, X0 = -A.boy / 2, belt = A.yuk * 0.52, front = X0 + A.boy * 0.17;
    const yan = (x, y) => half * (1 - Math.max(0, y - belt) * 0.075) * (1 - Math.max(0, (front - x) / (front - X0)) ** 2 * 0.1); // üste ve buruna doğru daralır
    const boya = canvasMap(o.yuz), govde = new THREE.MeshPhysicalMaterial({ map: boya, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 }), siyah = new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: 0.62 }), cam = new THREE.MeshPhysicalMaterial({ color: '#0a0d10', roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }), krom = new THREE.MeshStandardMaterial({ color: '#b9bdc2', metalness: 0.95, roughness: 0.3 });
    const s = roundPath(A.profil, 0.16), alt = A.profil[0][1]; // tekerlek yuvaları profilden oyulur
    const poly = s.getPoints(10).slice(0, -1), arka = A.profil[0], on = A.profil[A.profil.length - 1], kenar = [];
    for (const tx of A.teker) { if (tx > arka[0]) continue; const R = A.tr + 0.07, y0 = alt - 0.1; for (let i = 0; i <= 20; i++) { const a = Math.PI - Math.PI * i / 20; kenar.push([tx + Math.cos(a) * R, Math.max(y0, A.tr + Math.sin(a) * R)]); } }
    const ust = poly.filter(p => !(p.y < Math.max(arka[1], on[1]) + 0.02 && p.x < arka[0] - 0.2 && p.x > on[0] + 0.2)), taban = new THREE.Shape(); ust.forEach((p, i) => (i ? taban.lineTo(p.x, p.y) : taban.moveTo(p.x, p.y))); for (const [x, y] of kenar) taban.lineTo(x, Math.max(y, 0.34)); taban.closePath();
    let g = new THREE.ExtrudeGeometry(taban, { depth: A.en - pah * 2, bevelEnabled: true, bevelThickness: pah, bevelSize: pah, bevelOffset: -pah, bevelSegments: 5 }); g.translate(0, 0, -half + pah);
    g = new TessellateModifier(0.24, 24).modify(g); const doku = (q, dz = 0) => { const p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, (x - X0) / uvW, y / (A.ust || 3.2)); if (dz !== null) p.setZ(i, p.getZ(i) * yan(x, y) / half); } p.needsUpdate = true; return q; };
    const duz = [], q0 = g.attributes.position; for (let i = 0; i < q0.count; i++) duz.push(Math.abs(q0.getZ(i)) > half - 1e-4 ? Math.sign(q0.getZ(i)) : 0);
    doku(g); g.deleteAttribute('normal'); g = toCreasedNormals(g, 0.5); { const P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), e = 0.02; for (let i = 0; i < P.count; i++) if (duz[i]) { const x = P.getX(i), y = P.getY(i); v.set((yan(x - e, y) - yan(x + e, y)) / e / 2, (yan(x, y - e) - yan(x, y + e)) / e / 2 + (y - belt) * 0.05, 1).normalize(); N.setXYZ(i, v.x, v.y, v.z * duz[i]); } } // yan yüz pürüzsüz ve hafif bombeli
    const kabuk = new THREE.Mesh(g, govde); kabuk.castShadow = kabuk.receiveShadow = true; G.add(kabuk);
    const yapis = (sekil, material, off) => { const q = new TessellateModifier(0.24, 24).modify(new THREE.ShapeGeometry(sekil, 6).toNonIndexed()), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, yan(p.getX(i), p.getY(i)) + off); q.computeVertexNormals(); const m = new THREE.Mesh(q, material); G.add(m); return m; };
    yapis(roundPath(A.cam, 0.07), cam, 0.004);
    // Burun ve arka: gövdenin eğimine yatık parçalar
    const levha = (pts, a, b, material, off) => { // pts: (z, 0-1) düzleminde; a alt, b üst nokta (x, y)
        const q = new THREE.ShapeGeometry(roundPath(pts, 0.05), 6), p = q.attributes.position, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; for (let i = 0; i < p.count; i++) { const z = p.getX(i), t = p.getY(i); p.setXYZ(i, a[0] + dx * t + nx * off, a[1] + dy * t + ny * off, z); } q.computeVertexNormals(); const m = new THREE.Mesh(q, material.clone()); m.material.side = THREE.DoubleSide; G.add(m); return m; };
    const [r1, r0] = A.ruzgar; levha([[-half * 0.86, 0], [half * 0.86, 0], [half * 0.78, 1], [-half * 0.78, 1]], r0, r1, cam, 0.022);
    const n = A.profil.length, burun = A.profil[n - 2], kas = A.profil[n - 3], yq = (y, d = 0) => { const k = (y - burun[1]) / (kas[1] - burun[1]); return burun[0] + (kas[0] - burun[0]) * k + d; };
    const far = new THREE.MeshPhysicalMaterial({ color: '#dfe5ea', roughness: 0.08, metalness: 0.4, clearcoat: 1, emissive: '#fff4e0', emissiveIntensity: o.gece ? 1.6 : 0.05 }), h0 = burun[1] + 0.06, h1 = kas[1] - 0.02;
    levha([[-half * 0.52, 0], [half * 0.52, 0], [half * 0.52, 1], [-half * 0.52, 1]], [yq(h0), h0], [yq(h1), h1], siyah, 0.012);
    for (const k of [-1, 1]) levha([[k * half * 0.56, 0.05], [k * half * 0.88, 0.25], [k * half * 0.88, 1.12], [k * half * 0.56, 0.95]], [yq(h0), h0], [yq(h1), h1], far, 0.014);
    const yf = yan(kas[0] + 0.12, kas[1]); yapis(roundPath([[kas[0] + 0.03, h0 + 0.05], [kas[0] + 0.3, h0 + 0.16], [kas[0] + 0.36, h1 + 0.07], [kas[0] + 0.1, h1 + 0.02]], 0.04), far, 0.004);
    G.add(box(0.16, 0.2, half * 1.72, siyah, burun[0] + 0.1, on[1] + 0.05, 0, 0.07)); G.add(box(0.006, 0.11, 0.52, paint('#f2f3f1', 0.5), burun[0] + 0.012, on[1] + 0.09, 0, 0.002));
    if (!A.kasa) { G.add(box(0.14, 0.2, half * 1.8, siyah, arka[0] - 0.02, arka[1] + 0.06, 0, 0.06)); const stop = new THREE.MeshPhysicalMaterial({ color: '#8d0b10', roughness: 0.12, clearcoat: 1, emissive: '#ff1a12', emissiveIntensity: o.gece ? 0.8 : 0.04 }); yapis(roundPath([[arka[0] - 0.1, belt - 0.25], [arka[0] + 0.0, belt - 0.25], [arka[0] - 0.035, belt + 0.3], [arka[0] - 0.12, belt + 0.3]], 0.03), stop, 0.004);
        for (const k of [-1, 1]) G.add(box(0.05, 0.52, 0.12, stop, arka[0] - 0.012, belt + 0.02, k * (half - 0.13), 0.02)); }
    // Ayna, marşpiyel, iç karanlık ve tekerlekler
    for (const k of [-1, 1]) { const z = yan(...A.ayna); G.add(box(0.13, 0.27, 0.17, siyah, A.ayna[0] - 0.02, A.ayna[1] + 0.05, k * (z + 0.13), 0.05), box(0.05, 0.05, 0.12, siyah, A.ayna[0], A.ayna[1] - 0.06, k * (z + 0.03), 0.02)); }
    const ic = new THREE.MeshBasicMaterial({ color: '#020203' }); G.add(new THREE.Mesh(new THREE.BoxGeometry(arka[0] - on[0] - 0.5, 0.62, A.en - 0.5), ic)); G.children.at(-1).position.set((arka[0] + on[0]) / 2, 0.62, 0);
    if (A.kasa) { const [x0, y0, x1, y1] = A.kasa, w = x1 - x0, h = y1 - y0, q = new RoundedBoxGeometry(w, h, A.en + 0.14, 3, 0.03); q.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); const m = new THREE.Mesh(doku(q, null), govde); m.castShadow = m.receiveShadow = true; G.add(m);
        const alu = paint('#a7abb0', 0.4, 0.6); for (const y of [y0 + 0.02, y1 - 0.02]) G.add(box(w + 0.02, 0.06, A.en + 0.17, alu, (x0 + x1) / 2, y, 0, 0.01)); for (const x of [x0 + 0.02, x1 - 0.02]) G.add(box(0.05, h, A.en + 0.17, alu, x, (y0 + y1) / 2, 0, 0.01));
        G.add(box(w, 0.16, 0.7, siyah, (x0 + x1) / 2, y0 - 0.12, 0, 0.02)); }
    const lastik = new THREE.MeshStandardMaterial({ color: '#131416', roughness: 0.86 }), profilT = [[0.6, -0.1], [0.9, -0.108], [0.985, -0.085], [1, -0.05], [1, 0.05], [0.985, 0.085], [0.9, 0.108], [0.6, 0.1]].map(([a, b]) => new THREE.Vector2(a * A.tr, b)), jant = [[0.02, 0.075], [0.16, 0.078], [0.2, 0.06], [0.42, 0.03], [0.54, 0.055], [0.62, 0.095], [0.66, 0.09]].map(([a, b]) => new THREE.Vector2(a * A.tr, b));
    for (const tx of A.teker) for (const k of [-1, 1]) {
        const t = new THREE.Group(), dis = new THREE.Mesh(new THREE.LatheGeometry(profilT, 48), lastik), ic2 = new THREE.Mesh(new THREE.LatheGeometry(jant, 48), krom); krom.side = THREE.DoubleSide; dis.castShadow = true; t.add(dis, ic2);
        const delik = new THREE.CylinderGeometry(A.tr * 0.075, A.tr * 0.075, 0.012, 14); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, d = new THREE.Mesh(delik, siyah); d.position.set(Math.cos(a) * A.tr * 0.43, 0.036, Math.sin(a) * A.tr * 0.43); t.add(d); }
        t.rotation.x = k * Math.PI / 2; t.position.set(tx, A.tr, k * (half - 0.14)); G.add(t);
    }
    G.userData = { lights: [], metals: [] }; return { group: G };
}
// Açık alan: önde kaldırım, arkada bulanık sokak
function openPlace(night, dark) {
    const G = new THREE.Group(), R = 15, geo = new THREE.CircleGeometry(R, 64), p = geo.attributes.position, uv = geo.attributes.uv; geo.setAttribute('uv1', uv.clone()); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), a = g.createRadialGradient(128, 128, 60, 128, 128, 127); a.addColorStop(0, '#fff'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    const soluk = new THREE.CanvasTexture(c); soluk.channel = 1; const m = surface('Kaldırım').clone(); m.onBeforeCompile = surface('Kaldırım').onBeforeCompile; m.customProgramCacheKey = surface('Kaldırım').customProgramCacheKey; m.alphaMap = soluk; m.transparent = true; const yer = new THREE.Mesh(geo, m); yer.rotation.x = -Math.PI / 2; yer.receiveShadow = true; G.add(yer);
    const arka = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { t: { value: photoTexture(dark ? 'sokak_gece' : 'sokak_gunduz', true) }, kat: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform sampler2D t; uniform vec3 kat; varying vec2 u; void main(){ vec3 c = vec3(0.); float n = 0.; for (int i = -4; i <= 4; i++) for (int j = -4; j <= 4; j++) { vec2 d = vec2(float(i), float(j)); float w = exp(-dot(d, d) * .12); c += w * texture2D(t, clamp(u + d * vec2(.0016, .0028), .001, .999)).rgb; n += w; } c = c / n * kat; ${TONE} gl_FragColor = vec4(c, 1.); }` }));
    arka.renderOrder = -5; arka.frustumCulled = false; const don = new THREE.Group(); don.add(arka); G.add(don); const k = dark ? [0.62, 0.62, 0.7] : night ? [0.24, 0.29, 0.44] : [0.92, 0.94, 0.98]; arka.material.uniforms.kat.value.set(...k); G.userData = { arka, don }; return G;
}
function shadowBlob(w, d, a) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 8, 64, 64, 64); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.55, 'rgba(0,0,0,.75)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: a, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.006; return m;
}
let openKind = '';
function renderOpen(p, width, height) {
    const night = p.ambient !== 'Aydınlık', dark = p.ambient === 'Karanlık', aspect = width / height, view = p.view, viewH = view / aspect, pk = `acik ${night} ${dark}`;
    if (placeKey !== pk) { if (place) disposeTree(place); place = openPlace(night, dark); placeKey = pk; world.add(place); }
    scene.environment = environment(dark ? 'isik_gece' : 'isik_gunduz'); scene.environmentIntensity = dark ? 0.4 : night ? 0.5 : 1.1; scene.environmentRotation.y = 0.6; light(dark ? 0.03 : night ? 0.12 : 0.95, false); grade.enabled = true;
    if (p.signKey !== signKey) { if (sign) disposeTree(sign); signKey = p.signKey; sign = (p.mode === 'totem' ? totemBody(p.sign) : vehicle({ ...p.sign, gece: night })).group; world.add(sign); const e = p.sign; sign.add(p.mode === 'totem' ? shadowBlob(e.w * 1.5, e.depth * 3.4, 0.55) : shadowBlob(ARACLAR[e.arac].boy * 1.08, ARACLAR[e.arac].en * 1.5, 0.8)); }
    sign.position.set(0, 0, 0); sign.rotation.y = 0; const level = viewH / 2 - viewH * (p.mode === 'totem' ? 0.11 : 0.16); setCamera(view, aspect, p.angle, level); aimSun(view, viewH * 0.35, false); lastLevel = 0;
    const { arka, don } = place.userData, D = Math.hypot(camera.position.x, camera.position.z) + 14, bh = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(15))); don.rotation.y = THREE.MathUtils.degToRad(p.angle);
    const H = viewH * D / bh, W = H * aspect, k = Math.max(W / 1.777, (viewH * 0.95 - 1.6) * D / bh * 2.06, 1); arka.scale.set(k * 1.777, k, 1); arka.position.set(0, 1.6 + k * (0.5 - (dark ? 0.5 : 0.52)), -14); // ufuk göz hizasında
    for (const [m, base] of sign.userData.lights) m.emissiveIntensity = base * (p.sign.tam ? (night ? 0.95 : 0.35) : dark ? 1.12 : night ? 1 : 0.42);
    if (sign.userData.face) sign.userData.face.color.setScalar(night && p.sign.tam && p.sign.lit ? 0.12 : 1); // ışıklı yüz dışarıdan gelen ışıkla iki kez parlamasın, yazı solmasın
    glow.power.value = contact.power.value = 0; bloom.enabled = night; bloom.strength = 0.18; bloom.radius = 0.75; bloom.threshold = 1.05; fitCanvas(width, height);
    const sk = [pk, signKey, view].join(); if (sk !== shadowKey) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; } composer.render();
}

// ---------- Ana çizim ----------
let shadowKey = '', lastLevel = 0, placeKey = '', place = null, signKey = '', sign = null, sun = null;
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
function renderWindow(p, width, height) {
    if (placeKey !== 'vitrin') { if (place) disposeTree(place); place = photoWindow(); placeKey = 'vitrin'; world.add(place); }
    if (sign) { disposeTree(sign); sign = null; signKey = ''; }
    grade.enabled = false; lastLevel = 0; glow.power.value = contact.power.value = 0;
    const { u, pane } = place.userData, L = p.level, shop = { ...VITRIN }, bent = lerpQuad(VITRIN.kose, ...p.shop), led = p.led ? lin(p.led) : new THREE.Color(0); shop.kose = bent.kose;
    setShopCamera(shop, width / height, p.w, p.zoom); pane.scale.set(p.w, p.h, 1); u.geri.value.copy(bent.geri); u.boy.value.set(p.w, p.h); u.ekran.value.set(width, height);
    if (u.film.value?.image !== p.film) { u.film.value?.dispose(); const t = u.film.value = new THREE.CanvasTexture(p.film); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    if (p.yazi && u.yazi.value?.image !== p.yazi) { u.yazi.value?.dispose(); u.yazi.value = new THREE.CanvasTexture(p.yazi); }
    u.dis.value.fromArray(at(VITRIN.dis, L)); for (const k of ['yansi', 'icgain', 'arka']) u[k].value = at(VITRIN[k], L)[0];
    const guc = p.on * at([0.5, 1, 1], L)[0], ac = Math.min(1, L); u.led.value.set(led.r, led.g, led.b).multiplyScalar(guc); u.don.value = p.run; u.sar.value = p.wipe; u.buzlu.value = p.matte ? 1 : 0; u.gecir.value = p.gecir; u.ayna.value = p.ayna ? 1 : 0;
    u.yer.value.set(1, 0.72, 0.42).multiplyScalar(0.3 * ac * p.acik).add(new THREE.Vector3(led.r, led.g, led.b).multiplyScalar(0.45 * ac * p.on * p.run * (0.25 + 0.75 * p.gecir)));
    bloom.enabled = Boolean(p.led); bloom.strength = 0.22 * p.on * p.run * Math.min(1, 0.3 + L); bloom.radius = 0.75; bloom.threshold = 1.05;
}
function fitCanvas(width, height) { if (renderer.domElement.width !== width || renderer.domElement.height !== height) { renderer.setPixelRatio(1); renderer.setSize(width, height, false); composer.setPixelRatio(1); composer.setSize(width, height); } }
function render(p, width, height) {
    if (p.mode === 'totem' || p.mode === 'arac') { renderOpen(p, width, height); return renderer.domElement; }
    if (p.mode === 'folyo' && p.shop) { renderWindow(p, width, height); fitCanvas(width, height); composer.render(); return renderer.domElement; }
    const night = p.ambient !== 'Aydınlık', dark = p.ambient === 'Karanlık', aspect = width / height, view = p.view, viewH = view / aspect, room = p.mode === 'neon' || (p.mode === 'folyo' && p.inside);
    const shop = PHOTO_SHOPS[p.shop], level2 = shop ? p.level : 0, on = shop ? p.on : 1; // fotoğraf dükkanda saat 0 (gündüz) ile 2 (gece) arasında kayar
    const day = shop ? at([0.8, 0.1, 0.02], level2)[0] : dark ? 0.02 : night ? 0.13 : 1;
    const env = environment(room ? 'isik_mekan' : dark && !shop ? 'isik_gece' : 'isik_gunduz');
    grade.enabled = p.mode !== 'neon' && !p.photo && !shop;
    scene.environment = env; scene.environmentIntensity = room ? (dark ? 0.07 : night ? 0.28 : 1.1) : dark ? 0.2 : night ? 0.26 : 1.15;
    scene.environmentRotation.y = room ? 0 : dark ? 2.1 : 0.6;
    if (shop) { scene.environment = environment('isik_gunduz'); scene.environmentIntensity = at([1.1, 0.3, 0.12], level2)[0]; scene.environmentRotation.y = 0.6; }
    light(day, room);

    const pk = shop ? p.shop : JSON.stringify([p.mode, p.place, view, aspect, night, dark, p.inside, p.w, p.h, p.photoId]);
    if (pk !== placeKey) {
        if (place) disposeTree(place);
        placeKey = pk;
        if (shop) place = photoShop(shop, aspect);
        else if (p.photo) place = photoWall(p.photo, view, viewH, dark ? 0.16 : night ? 0.42 : 1);
        else if (p.mode === 'neon') place = p.place === 'Yeşil Bitki' ? plantWall(view * 1.5, viewH * 1.4) : wallPlane(p.place, view * 2.2, viewH * 2);
        else if (p.mode === 'kutu') place = shopFront(p.place, view, viewH, night);
        else place = windowScene(p.w, p.h, p.inside, night, view, viewH);
        world.add(place);
    }
    let level = null, y = 0;
    if (p.mode === 'kutu' && !p.photo && !shop) { level = viewH / 2 - Math.min(0.45, viewH * 0.1); if (!p.vertical) level = Math.max(level, place.userData.bandY + p.signH / 2 + 0.38 - viewH / 2); } // yakın bakışta tabela kadrajda kalır
    if (p.mode === 'folyo') level = place.userData.y0 + p.h / 2 - viewH * (p.inside ? 0.02 : 0.05);
    lastLevel = level || 0; if (shop) {
        const u = place.userData.u; setShopCamera(shop, aspect, view, p.zoom); place.scale.set(view, view, 1);
        u.dis.value.fromArray(at(shop.dis, level2)); u.ic.value.fromArray(at(shop.ic, level2)); u.yer.value = at(shop.yer, level2)[0]; u.ekran.value.set(width, height);
        const look = WALLS[p.panelLook]; u.dokuBoy.value = look ? look[1] : 0; if (look) u.dokuTex.value = photoTexture(look[0] + '_renk', true, true);
        u.boya.value = p.panel || look ? 1 : 0; if (look) { const c = lin(look[2]).multiplyScalar((look[3] || 1) * at(shop.renk, level2)[0] * 1.1); u.panel.value.set(c.r, c.g, c.b); } if (p.panel) { const c = lin(p.panel); u.panel.value.set(c.r, c.g, c.b).multiplyScalar(at(shop.renk, level2)[0]); }
    } else setCamera(view, aspect, p.photo ? 0 : p.angle, level); aimSun(view, level || 0, room);

    if (p.mode === 'folyo') {
        if (sign) { disposeTree(sign); sign = null; signKey = ''; }
        const f = place.userData.film, m = f.material; if (m.map) m.map.dispose();
        const t = new THREE.CanvasTexture(p.film); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.emissiveMap = t; const gh = place.userData.ghost; gh.material.map = t; gh.visible = !p.matte; gh.material.needsUpdate = true; place.userData.film.userData.frost.value = p.matte && !p.inside ? 1 : 0; contact.power.value = 0; m.clearcoat = p.matte || p.inside ? 0 : 0.35; m.roughness = p.matte ? 0.8 : 0.3;
        m.emissiveIntensity = p.inside ? (night ? 0.05 : p.backlight) : night ? (p.matte ? 0.55 : p.clear ? 0.4 : 0.1) : 0; m.needsUpdate = true; glow.power.value = 0;
        const e = place.userData.led; e.visible = Boolean(p.led); if (p.led) { const c = lin(p.led), g = dark ? 1 : night ? 0.8 : 0.35; e.material.uniforms.led.value.set(c.r, c.g, c.b).multiplyScalar(g); const y = e.material.uniforms.yazi; if (y.value?.image !== p.yazi) { y.value?.dispose(); y.value = new THREE.CanvasTexture(p.yazi); } const i = lin(p.murekkep); e.material.uniforms.murekkep.value.set(i.r, i.g, i.b); e.material.uniforms.gecir.value = p.inside ? 0.5 : p.gecir; }
    } else {
        if (p.signKey !== signKey) {
            if (sign) disposeTree(sign);
            signKey = p.signKey; sign = null; contact.power.value = 0;
            if (p.sign) {
                if (p.mode === 'neon') { sign = neonSign(p.sign); if (p.sign.on) setGlow(p.sign.glowMask, p.sign.glowW, p.sign.glowH, p.sign.color, [[0.022, 2], [0.07, 3.4], [0.2, 5], [0.5, 6]], 1); else glow.power.value = 0; }
                else {
                    const o = p.sign, r = o.kutu ? lightBox(o) : o.totem ? totemBody({ ...o, ortada: true }) : boxLetters(o); sign = r.group;
                    if (o.panel && !shop) { const b = box(o.panel.w, o.panel.h, 0.04, o.panel.look ? surface(o.panel.look) : lit(new THREE.MeshPhysicalMaterial({ color: lin(o.panel.color), roughness: 0.38, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.25 }), 0.17), 0, 0, -0.02, 0.003); sign.add(b); if (o.panel.look) { const q = b.geometry.attributes, n = q.position; for (let i = 0; i < n.count; i++) q.uv.setXY(i, n.getX(i), n.getY(i)); }
                        const cnt = Math.ceil(o.panel.w / 1.5), gapMat = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 1 }); for (let i = 1; i < cnt; i++) { const j = new THREE.Mesh(new THREE.PlaneGeometry(0.005, o.panel.h - 0.004), gapMat); j.position.set(-o.panel.w / 2 + o.panel.w * i / cnt, 0, 0.0008); sign.add(j); } /* levha derzleri */ sign.userData.lift = 0.05; }
                    if (o.rails) o.rails.forEach(([x, ry, w, h]) => sign.add(box(w, h, 0.07, paint('#75797f', 0.45, 0.6), x, ry, -0.037))), sign.userData.lift = 0.075;
                    if (o.lit === 'side') setGlow(o.glowMask, o.glowW, o.glowH, o.light, [[0.03, 3], [0.09, 3], [0.26, 1.4]], 1);
                    else if (o.lit === 'bulb') setGlow(o.glowMask, o.glowW, o.glowH, o.light, [[0.08, 0.6], [0.3, 0.9]], 1);
                    else if (o.lit === 'back' || o.lit === 'both') setGlow(o.glowMask, o.glowW, o.glowH, o.light, o.satin ? [[0.014, 9], [0.045, 5.5], [0.12, 2.6], [0.34, 1]] : [[0.02, 6], [0.06, 5], [0.16, 3.4], [0.42, 1.8]], 1);
                    else if (o.lit === 'yazi' && o.glowMask) setGlow(o.glowMask, o.glowW, o.glowH, o.color, [[0.05, 0.12], [0.3, 0.18]], 1);
                    else if (o.lit === 'front') setGlow(o.glowMask, o.glowW, o.glowH, o.color, [[0.05, 0.7], [0.16, 0.8], [0.45, 0.7]], 1);
                    else glow.power.value = 0;
                    if (o.glowMask) setContact(o.glowMask, o.glowW, o.lit && o.night ? 0.25 : 0.6);
                }
                world.add(sign);
            } else glow.power.value = 0;
        }
        if (sign) {
            const u = place.userData, lift = sign.userData.lift || 0;
            let x = p.auto && u.half ? (p.align === 'left' ? -u.half + p.signW / 2 + 0.08 : p.align === 'right' ? u.half - p.signW / 2 - 0.08 : 0) : p.x;
            y = p.auto && u.half ? (p.vertical ? Math.max(0.3 + p.signH / 2, lastLevel + viewH * 0.42 - p.signH / 2 - 0.25) : u.bandY) : p.y + (level || 0);
            if (shop) { // tabela yüzünden taşmaz
                const fx = Math.max(0, (view - p.signW) / 2 - 0.2), fy = Math.max(0, (view * u.oran - p.signH) / 2 - 0.04);
                x = p.auto ? (p.align === 'left' ? -fx : p.align === 'right' ? fx : 0) : THREE.MathUtils.clamp(p.x, -fx, fx); y = p.auto ? 0 : THREE.MathUtils.clamp(p.y, -fy, fy);
                for (const [m, base] of sign.userData.lights || []) m.emissiveIntensity = base * on * at([0.35, 1, 1.12], level2)[0];
                for (const m of sign.userData.metals || []) { m.envMapIntensity = at([0.95, 0.42, 0.24], level2)[0]; m.envMap = streetEnv(false); }
            }
            sign.position.set(x, y, (u.bandZ || 0) + lift); sign.rotation.y = p.photo ? THREE.MathUtils.degToRad(p.angle) : 0; glow.origin.value.set(x, y);
        }
        if (shop) glow.power.value = p.sign && p.sign.lit ? on * at([0.14, 0.95, 1], level2)[0] : 0;
        else if (glow.power.value > 0) glow.power.value = (p.mode === 'neon' ? 0.85 : 1.0) * (dark ? 1 : night ? 0.9 : 0.4) * (p.photo && p.mode === 'kutu' ? 0.5 : 1);
    }
    const hasLight = p.led || p.sign && (p.sign.on || p.sign.lit);
    bloom.enabled = Boolean(hasLight); bloom.strength = p.mode === 'neon' ? (night ? 0.38 : 0.16) : night ? 0.2 : 0.06; bloom.radius = 0.75; bloom.threshold = p.mode === 'neon' ? 1 : 1.05; if (shop) bloom.strength = 0.16 * on * Math.min(1, level2);
    fitCanvas(width, height);
    // Gölge yalnız sahne değişince yeniden çizilir; bakış açısı değişirken telefon yorulmaz
    const sk = [placeKey, signKey, day, sign && [...sign.position, sign.rotation.y]].join(); if (sk !== shadowKey) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; }
    composer.render();
    return renderer.domElement;
}
const v3 = new THREE.Vector3();
function project(x, y, z, W, H) { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }
function unproject(px, py, W, H) { // z=0 düzleminde nokta
    v3.set(px / W * 2 - 1, 1 - py / H * 2, 0.5).unproject(camera).sub(camera.position); const t = -camera.position.z / v3.z; return [camera.position.x + v3.x * t, camera.position.y + v3.y * t];
}
const signCenter = () => sign ? [sign.position.x, sign.position.y, sign.position.z] : [0, 0, 0];
const windowRect = () => place.userData.pane ? [0, 0] : [place.userData.film.position.y, place.userData.film.position.z];
const files = [...new Set(Object.values(WALLS).map(w => w[0]))].flatMap(f => ['renk', 'normal', 'puruz'].map(k => `${DIR}${f}_${k}.webp`))
    .concat(['ic_kafe', 'ic_magaza', 'ic_butik', 'sokak_gunduz', 'sokak_gece', ...[...Object.values(PHOTO_SHOPS), VITRIN].flatMap(s => [s.file, s.file + '_isik'])].map(f => `${DIR}${f}.webp`), ['isik_gunduz', 'isik_gece', 'isik_mekan'].map(f => `${DIR}${f}.hdr`));
window.Sahne3D = { files, fitWindow, shopRatio: name => solveCamera(PHOTO_SHOPS[name], 1.5).oran, level: () => lastLevel, init, render, project, unproject, signCenter, windowRect, araclar: ARACLAR, neonPaths, bulbSpots, pathLength, busy: () => waiting > 0, failed: () => failed };
