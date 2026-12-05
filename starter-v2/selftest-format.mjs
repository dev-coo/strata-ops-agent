import fs from "fs";
const R = await import(process.argv[2]);
const inp = JSON.parse(fs.readFileSync("/private/tmp/claude-501/s/627361899230/scratchpad/agent/in_s25.json"));
const K = "/Users/eunwoo/projects/fdethon/fdethon-setup/participant-kit/starter/";
const parse = (f) => { const t = fs.readFileSync(K + f, "utf8"); const out = [];
  for (const m of t.matchAll(/^## (D\d+) · (\d)턴 · (.*?) · (.*)\n\n```\n([\s\S]*?)\n```/gm)) out.push({ id: m[1], round: +m[2], from: m[3], subject: m[4], body: m[5] });
  return out; };
const sets = { s24: [parse("dump-s24.md"), 2024], s25: [parse("dump-s25.md"), 2025] };
const M = {
  crlf: b => b.replace(/\n/g, "\r\n"),
  spaces: b => b.replace(/[ \t]+/g, "  "),
  fwColon: b => b.replace(/:/g, "："),
  won: b => b.replace(/([\d,]{4,})원/g, "₩$1"),
  nocomma: b => b.replace(/(\d),(\d{3})(?!\d)/g, "$1$2"),
  tabCsv: b => b.split("\n").map(l => (l.match(/,/g)?.length ?? 0) >= 3 ? l.replace(/,/g, "\t") : l).join("\n"),
  dateKor: b => b.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_, y, m, d) => `${y}년 ${+m}월 ${+d}일`),
  dateDot: b => b.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, "$1.$2.$3"),
  monthSpace: b => b.replace(/(\d{1,2})월(\d{1,2})일/g, "$1월 $2일"),
  trailing: b => b.split("\n").map(l => l + "  ").join("\n"),
  blankLines: b => b.replace(/\n/g, "\n\n"),
};
for (const [name, [docs, y]] of Object.entries(sets)) {
  const run = (d) => { const ctx = R.makeCtx({ skus: inp.skus, base: inp.base, startYear: y }); return JSON.stringify(R.readDoc(d, ctx).map(r => ({ ...r, doc_id: undefined }))); };
  let base = 0; const fails = {};
  for (const d of docs) { const o = run(d); if (o === "[]") continue; base++;
    for (const [k, f] of Object.entries(M)) { const b2 = f(d.body); if (b2 === d.body) continue; const r = run({ ...d, body: b2 }); if (r !== o) (fails[k] ??= []).push(d.id + (r === "[]" ? "빈" : "다름")); } }
  console.log(`${name}: 서류 ${docs.length}건 중 기록 나오는 서류 ${base}`);
  for (const [k, v] of Object.entries(fails)) console.log("  ", k, v.length, v.slice(0, 10).join(" "));
}
