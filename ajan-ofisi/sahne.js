// İzometrik ofis çizimi. Dışarıya window.SAHNE verir.
{
const { EKIP, BOLUMLER } = window.OFIS;
const C = 34, S = 17, Z = 34, OX = 456, OY = 124;
const P = (x, y, z = 0) => [OX + (x - y) * C, OY + (x + y) * S - z * Z];
const yol = (...n) => n.map(a => a.map(v => v.toFixed(1)).join()).join(" ");
const ton = (h, f) => "#" + [1, 3, 5].map(i => { const v = parseInt(h.substr(i, 2), 16); return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)).toString(16).padStart(2, "0"); }).join("");
const poli = (n, dolgu, ek = "") => `<polygon points="${n}" fill="${dolgu}" ${ek}/>`;
// Görünen üç yüz: üst, ön (+y), sağ (+x)
const kutu = (x, y, z, w, d, h, r, [u, o, s] = [ton(r, 1.18), r, ton(r, .78)]) =>
  poli(yol(P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)), o) +
  poli(yol(P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)), s) +
  poli(yol(P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)), u);
const on = (x, y, z, w, h, r, ek) => poli(yol(P(x, y, z), P(x + w, y, z), P(x + w, y, z + h), P(x, y, z + h)), r, ek);
const zemin = (x, y, w, d, r, ek) => poli(yol(P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)), r, ek);

const ODA = {
  musteri:  { x: .5, y: .5, w: 5.4 }, strateji: { x: 5.9, y: .5, w: 5.4 }, tasarim: { x: 11.3, y: .5, w: 7.7 },
  yonetim:  { x: .5, y: 8.2, w: 5.6 }, teknik: { x: 6.1, y: 8.2, w: 8 },
};
const DUV = 2.1, DER = 4;
const TEN = ["#f2c29b", "#e0a47a", "#c98a5e", "#f6d0b0"], SAC = ["#2a1a14", "#6b3a1e", "#d99a3a", "#15151f", "#a8452a"];

const bitki = (x, y) => kutu(x, y, 0, .5, .5, .45, "#c8553d") + [[0, 1.2, 20], [-9, .95, 15], [9, .95, 15]].map(([dx, z, r], i) => {
  const p = P(x + .25, y + .25, z); return `<ellipse cx="${p[0] + dx}" cy="${p[1]}" rx="${r * .55}" ry="${r}" fill="${["#2f9e5b", "#23824a", "#46b872"][i]}"/>`; }).join("");

let etiketler = "";
function kisi(a, x, y, i, r) {
  const ten = TEN[i % 4], sac = SAC[(i * 3) % 5], uzun = i % 3 === 1, by = y + .15, z = .55;
  const goz = dx => { const p = P(x + dx, by + .52, z + 1.12); return `<circle cx="${p[0]}" cy="${p[1]}" r="2.3" fill="#10163a"/>`; };
  const ust = P(x + .35, by + .2, z + 1.75), et = P(x + .35, y + 2.75);
  const en = a.ad.length * 8.9 + 22;
  const govde = `<g class="kisi" id="k-${a.id}" data-id="${a.id}" tabindex="0" role="button" aria-label="${a.ad}">` +
    kutu(x - .1, by - .3, .3, .9, .16, 1.2, "#28315f") +
    (uzun ? kutu(x - .02, by - .1, z + .4, .74, .2, .9, sac) : "") +
    kutu(x, by, z - .2, .7, .42, 1, r) +
    `<g class="kafa">` + kutu(x + .05, by - .04, z + .82, .6, .54, .56, ten) + kutu(x + .01, by - .08, z + 1.24, .68, .62, .2, sac) + kutu(x + .01, by - .08, z + .95, .68, .3, .35, sac) + goz(.2) + goz(.48) + `</g>` +
    // masa ve bilgisayar
    kutu(x - .55, y + .95, 0, .12, .85, .72, "#a86f3f") + kutu(x + 1.12, y + .95, 0, .12, .85, .72, "#a86f3f") +
    kutu(x - .65, y + .85, .72, 2, 1.05, .12, "#d99c62") +
    `<g class="el1">` + kutu(x + .02, y + .95, .84, .18, .2, .12, ten) + `</g><g class="el2">` + kutu(x + .5, y + .95, .84, .18, .2, .12, ten) + `</g>` +
    kutu(x - .05, y + 1.15, .84, .85, .4, .05, "#c9d1f0") + on(x - .05, y + 1.55, .86, .85, .55, "#28315f") +
    `<g class="isik">` + on(x - .05, y + 1.55, .86, .85, .55, "#9be7ff", 'stroke="#fff" stroke-width="2"') + `</g>` +
    kutu(x + 1, y + 1.3, .84, .16, .16, .2, "#ffffff");
  etiketler += `<g class="kisi" id="l-${a.id}" data-id="${a.id}" aria-hidden="true">` +
    `<g class="balon"><rect x="${ust[0] - 28}" y="${ust[1] - 32}" width="56" height="28" rx="10" fill="#fff"/><path d="M${ust[0] - 6} ${ust[1] - 5}l6 8 6-8z" fill="#fff"/>${[-14, 0, 14].map(d => `<circle cx="${ust[0] + d}" cy="${ust[1] - 18}" r="4" fill="#1f4fe0"/>`).join("")}</g>` +
    `<g class="tik"><circle cx="${ust[0]}" cy="${ust[1] - 12}" r="14" fill="#18a957"/><path d="M${ust[0] - 6} ${ust[1] - 12}l4 5 8-9" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></g>` +
    `<g class="et"><rect x="${et[0] - en / 2}" y="${et[1] - 13}" width="${en}" height="27" rx="13.5"/><text x="${et[0]}" y="${et[1] + 6.5}" text-anchor="middle">${a.ad}</text></g></g>`;
  return govde + "</g>";
}

const yer = {}; let no = 0;
function oda(b) {
  const o = ODA[b.id], { x, y, w } = o, uye = EKIP.filter(a => a.bolum === b.id), r = b.renk;
  let s = zemin(x, y, w, DER, ton(r, b.id === "yonetim" ? 1.35 : 1.6));
  s += poli(yol(P(x, y), P(x + w, y), P(x + w, y, DUV), P(x, y, DUV)), ton(r, 1.35), 'opacity=".82"');
  s += poli(yol(P(x, y), P(x, y + DER), P(x, y + DER, DUV), P(x, y, DUV)), "#fff", 'opacity=".28"');
  s += `<g fill="none" stroke="#10163a" stroke-width="2" stroke-linejoin="round"><polyline points="${yol(P(x, y + DER), P(x, y + DER, DUV), P(x, y, DUV), P(x + w, y, DUV), P(x + w, y))}"/></g>`;
  // Duvardakiler
  if (b.id === "yonetim") { s += on(x + 3.5, y, .1, 1.7, 1.75, "#5b3a22"); for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) s += on(x + 3.62 + j * .25, y, .22 + k * .55, .2, .34 + (j * 7 % 3) * .04, ["#ff6b4a", "#fff", "#1f4fe0", "#14b8a6", "#ec4899"][(j + k * 2) % 5]); s += zemin(x + .5, y + .45, 3, 2.9, "#1f4fe0", 'opacity=".85"'); }
  if (b.id === "musteri") { s += on(x + .4, y, .75, 1.7, 1.05, "#fff") + `<polyline points="${yol(P(x + .6, y, .95), P(x + 1, y, 1.25), P(x + 1.35, y, 1.1), P(x + 1.85, y, 1.6))}" fill="none" stroke="#ff6b4a" stroke-width="4"/>`; }
  if (b.id === "strateji") [[.4, "#ffc53d"], [1, "#fff"], [1.6, "#ff8fb1"], [.7, "#9be7ff"], [1.3, "#ffc53d"]].forEach(([d, c], k) => s += on(x + d, y, k > 2 ? .8 : 1.35, .42, .4, c));
  if (b.id === "tasarim") ["#ff6b4a", "#ffc53d", "#14b8a6", "#1f4fe0"].forEach((c, k) => s += on(x + .4 + k * .45, y, .9, .4, .9, c));
  if (b.id === "teknik") s += kutu(x + .15, y + .15, 0, .75, .8, 1.8, "#28315f") + [.3, .65, 1, 1.35].map(z => on(x + .25, y + .95, z, .55, .16, "#7dffcf")).join("");
  const bas = b.id === "yonetim" ? 1.6 : b.id === "teknik" ? 1.55 : 1;
  uye.forEach((a, i) => { const px = x + bas + i * 2.3; s += kisi(a, px, y + .75, no++, b.id === "yonetim" ? "#28315f" : r); yer[a.id] = P(px + .35, y + 1.5, 1.6); });
  s += bitki(x + w - .75, y + (b.id === "yonetim" ? 3.2 : .3));
  // ön ve sağ cam
  s += `<g fill="#fff" fill-opacity=".07" stroke="#10163a" stroke-width="1.6" stroke-opacity=".65" pointer-events="none"><polygon points="${yol(P(x + w, y), P(x + w, y + DER), P(x + w, y + DER, DUV), P(x + w, y, DUV))}"/></g>`;
  const t = y > 4 ? P(x + w * .5, 14.2) : P(x + w * .5, y, DUV + .8), en = b.ad.length * 9.6 + 26;
  return [s, `<g class="tabela" pointer-events="none"><rect x="${t[0] - en / 2}" y="${t[1] - 15}" width="${en}" height="29" rx="6"/><text x="${t[0]}" y="${t[1] + 6}" text-anchor="middle">${b.ad}</text></g>`];
}

const bul = id => BOLUMLER.find(b => b.id === id);
const W = 19.5, D = 12.7;
let c = poli(yol(P(0, D), P(W, D), P(W, D, -.5), P(0, D, -.5)), "var(--platL)") + poli(yol(P(W, 0), P(W, D), P(W, D, -.5), P(W, 0, -.5)), "var(--platR)") + zemin(0, 0, W, D, "var(--plat)");
const arka = ["musteri", "strateji", "tasarim"].map(i => oda(bul(i))), onde = ["yonetim", "teknik"].map(i => oda(bul(i)));
c += arka.map(a => a[0]).join("") + onde.map(a => a[0]).join("");
// Dinlenme köşesi
c += zemin(14.8, 8.6, 4, 3.4, "#ffc53d") + kutu(15.2, 8.8, 0, 3, .35, 1, "#ff6b4a") + kutu(15.2, 9.15, 0, 3, .8, .5, "#ff6b4a") + kutu(16, 10.7, 0, 1.4, .8, .35, "#d99c62") + kutu(16.3, 11, .35, .2, .2, .2, "#ffffff") + kutu(16.9, 10.95, .35, .2, .2, .2, "#ffffff") + bitki(18.6, 8.8);
c += arka.concat(onde).map(a => a[1]).join("");
c += etiketler;
c += `<g id="zarf" opacity="0" pointer-events="none"><rect x="-19" y="-13" width="38" height="26" rx="4" fill="#fff" stroke="#10163a" stroke-width="2"/><path d="M-18-11 0 3 18-11" fill="none" stroke="#ff4a2a" stroke-width="3"/></g>`;
const svg = document.getElementById("ofis");
svg.setAttribute("viewBox", "4 0 1130 700");
svg.innerHTML = c;

const kaydir = document.getElementById("kaydir"), az = matchMedia("(prefers-reduced-motion:reduce)");
const odakla = id => { const k = svg.getBoundingClientRect().width / 1130; kaydir.scrollTo({ left: (yer[id][0] - 4) * k - kaydir.clientWidth / 2, behavior: az.matches ? "auto" : "smooth" }); };
window.SAHNE = {
  // durumlar: {ajanId: "calis"|"bitti"|"hata"}
  boya(durumlar) { for (const a of EKIP) for (const e of ["k-", "l-"]) document.getElementById(e + a.id).setAttribute("class", "kisi " + (durumlar[a.id] || "")); },
  odakla,
  tasi(a, b) {
    if (!a || a === b || az.matches) return;
    const p = yer[a], q = yer[b], orta = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 70], t = n => `translate(${n[0]}px,${n[1]}px)`;
    document.getElementById("zarf").animate([{ transform: t(p), opacity: 0 }, { transform: t(p), opacity: 1, offset: .1 }, { transform: t(orta), opacity: 1, offset: .5 }, { transform: t(q), opacity: 1, offset: .9 }, { transform: t(q), opacity: 0 }], { duration: 1500, easing: "ease-in-out" });
  },
};
odakla("mudur");
}
