// ekip.js içindeki ekibi .claude/agents altına Claude Code ajanı olarak yazar.
const fs = require("fs"), path = require("path"), vm = require("vm");
const kutu = { module: { exports: {} } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "ekip.js"), "utf8"), kutu);
const { EKIP, KURALLAR, GIRDI, BOLUMLER } = kutu.module.exports;
const hedef = path.join(__dirname, "../.claude/agents");
fs.mkdirSync(hedef, { recursive: true });
for (const a of EKIP) {
  const bolum = BOLUMLER.find(b => b.id === a.bolum).ad;
  const girdi = (GIRDI[a.id] || []).map(i => `\`${i}.md\``).join(", ");
  const cikti = a.id === "onyuz" ? "`site/index.html`" : `\`${a.id}.md\``;
  fs.writeFileSync(path.join(hedef, `ofis-${a.id}.md`), `---
name: ofis-${a.id}
description: ${JSON.stringify(`Web tasarım ofisi, ${bolum}: ${a.ad}. ${a.gorev} /ofis akışında kullanılır.`)}
tools: ${a.araclar}
---

${a.yonerge}

${KURALLAR}

Dosyalar: Sana verilen iş klasöründe çalış, dışına yazma. ${girdi ? `Önce şunlardan var olanları oku: ${girdi.replace("`onyuz.md`", "`site/index.html`")}. ` : ""}Teslimini ${cikti} dosyasına yaz, müdüre iki cümlelik özet dön.
`);
}
console.log(EKIP.length + " ajan yazıldı");
