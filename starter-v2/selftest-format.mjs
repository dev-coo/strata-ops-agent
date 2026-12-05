import fs from "fs";
const R = await import(process.argv[2] ?? "/Users/eunwoo/projects/fdethon/fdethon-setup/participant-kit/starter-v2/rules.mjs");
const inp = JSON.parse(fs.readFileSync("/private/tmp/claude-501/s/627361899230/scratchpad/agent/in_s25.json"));
const startYear = 2025;
const run = (doc) => { const ctx = R.makeCtx({ skus: inp.skus, base: inp.base, startYear }); return JSON.stringify(R.readDoc(doc, ctx).map(r => ({...r, doc_id: undefined}))); };
const M = {
  dateKor: b => b.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_, y, m, d) => `${y}년 ${+m}월 ${+d}일`),
  dateDot: b => b.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, "$1.$2.$3"),
  dateSlash: b => b.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_, y, m, d) => `${+m}/${+d}`),
  won: b => b.replace(/([\d,]{4,})원/g, "₩$1"),
  nocomma: b => b.replace(/(\d),(\d{3})/g, "$1$2").replace(/(\d),(\d{3})/g, "$1$2"),
  spaces: b => b.replace(/[ \t]+/g, "  "),
  crlf: b => b.replace(/\n/g, "\r\n"),
  colon: b => b.replace(/:\s*/g, " : "),
  fullwidthColon: b => b.replace(/:/g, "："),
};
const fails = {}; let base = 0;
for (const d of inp.inbox.docs) {
  const o = run(d); if (o === "[]") continue; base++;
  for (const [k, f] of Object.entries(M)) {
    const b2 = f(d.body ?? ""); if (b2 === d.body) continue;
    const r = run({ ...d, body: b2 });
    if (r !== o) (fails[k] ??= []).push(d.id + (r === "[]" ? "(빈)" : "(다름)"));
  }
}
console.log("기록 나오는 서류", base);
for (const [k, v] of Object.entries(fails)) console.log(k, v.length, v.slice(0, 8).join(" "));
