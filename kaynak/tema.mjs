// Gündüz renkleri: tailwind.css içindeki koyu renkli her kuralın açık renkli karşılığını üretip dosyanın sonuna ekler.
// Tailwind derlemesinden hemen sonra çalıştırılır: node kaynak/tema.mjs
import fs from 'node:fs';
const FILE = new URL('../tailwind.css', import.meta.url), MARK = '/*gunduz*/';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' '), comma = h => rgb(h).replaceAll(' ', ',');
const MAP = {
    'background-color': { '#0d0f14': '#eef1f5', '#161a23': '#ffffff', '#1e2431': '#e6eaf0', '#334155': '#b6c0ce' },
    'border-color': { '#262c3a': '#d3dae4' },
    'color': { '#ffffff': '#10141c', '#f1f5f9': '#172033', '#e2e8f0': '#1e293b', '#cbd5e1': '#334155', '#94a3b8': '#4d5a70', '#64748b': '#5f6c82', '#fbbf24': '#9a4f03', '#f59e0b': '#9a4f03', '#22d3ee': '#0b6477', '#34d399': '#04694c', '#fb7185': '#b3123a' }
};
const css = fs.readFileSync(FILE, 'utf8').split(MARK)[0].trimEnd(), out = [];
for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selector.startsWith('.')) continue;
    const made = body.split(';').flatMap(d => {
        const i = d.indexOf(':'), prop = d.slice(0, i), map = MAP[prop]; if (!map) return [];
        const hit = Object.keys(map).find(h => d.includes(`rgb(${rgb(h)}`) || d.includes(`rgba(${comma(h)},`) || d.slice(i + 1) === h || (h === '#ffffff' && d.slice(i + 1) === '#fff')); if (!hit) return [];
        return [d.includes('rgb') ? d.replace(rgb(hit), rgb(map[hit])).replace(comma(hit), comma(map[hit])) : `${prop}:${map[hit]}`];
    });
    if (made.length) out.push(`${selector.split(',').map(s => `.gunduz ${s}`).join(',')}{${made.join(';')}}`);
}
out.push(
    'html{color-scheme:dark}html.gunduz{color-scheme:light}',
    '.gunduz body{background-color:#eef1f5;color:#10141c}@media (min-width:640px){html.gunduz body{background-color:#dfe4eb}.gunduz #app-shell{background-color:#eef1f5;border-color:#d3dae4;box-shadow:0 25px 60px -25px rgba(16,20,28,.35)}}',
    '.gunduz .bg-black\\/50.text-slate-200{color:#e2e8f0}.gunduz .bg-rose-500.text-white{color:#fff}', // koyu zemin üstündeki yazı açık kalır
    '.gunduz #ds-cut-view{box-shadow:inset 0 0 0 1px #d3dae4}',
    '.tema-ay{display:none}.gunduz .tema-ay{display:block}.gunduz .tema-gunes{display:none}'
);
fs.writeFileSync(FILE, css + MARK + out.join(''));
console.log(out.length, 'gündüz kuralı');
