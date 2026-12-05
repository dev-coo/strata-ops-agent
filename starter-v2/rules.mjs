// 서류 → 기록 규칙. 지난 시즌(24FW·25FW) 서류와 당시 담당자 기록을 견줘 만든 규칙만 쓴다.
// 확실하지 않은 서류는 기록하지 않는다(담당자가 평소대로 넣고, 틀린 기록 감점을 피한다).

const norm = (s) => String(s ?? "").replace(/[\s·\-()]/g, "").toLowerCase();

// 공장·매장이 부르는 이름 → 품번 뒤 6자리(ST26F 뒤). 지난 두 시즌 서류와 담당자 기록에서 확인한 것.
const ALIAS = {
  눈꽃니트: "KN009", 카라니트: "KN012", 로고니트: "KN014", 숄칼라: "KN005", 꽈배기니트: "KN001", 모헤어: "KN006",
  반집업: "KN003", 램스울: "KN002", 집업가디건: "KN010", 니트후드: "KN004", 와플: "KN011", 면니트: "KN007", 목도리: "KN013",
  후드티: "SW001", 반팔: "SW007", 로고맨투맨: "SW004", 체크남방: "SW009", 맨투맨: "SW003", 그래픽긴팔: "SW006",
  카펜터: "PT007", 면바지: "PT008", 기지바지: "PT005", 추리닝: "PT003", 골덴바지: "PT004", 청바지: "PT002",
  청자켓: "OT014", 워크자켓: "OT011", 바람막이: "OT010", 항공점퍼: "OT015", 블루종: "OT008", 맥코트: "OT013",
  후리스: "OT007", 세무자켓: "OT016", 숏패딩: "OT005", 뽀글이: "OT006", 싱글코트: "OT012", 야구점퍼: "OT009",
  야구모자: "AC002", 울비니: "AC001",
};
// 같은 별칭이 공장에 따라 다른 상품인 것
const ALIAS_BY_FROM = {
  건빵바지: [["운석", "PT006"], ["云石", "PT006"], ["칭다오", "PT006"], ["솔빛", "PT001"]],
  조끼: [["운석", "OT004"], ["云石", "OT004"], ["칭다오", "OT004"], ["성화", "KN008"], ["닝보", "KN008"]],
};

function skuIndex(skus) {
  const ids = new Set(skus.map((s) => s.sku_id));
  const prefix = skus[0]?.sku_id?.slice(0, 5) ?? "ST26F";
  const entries = []; // [정규화 이름, sku_id]
  for (const s of skus) entries.push([norm(s.name), s.sku_id]);
  for (const [a, tail] of Object.entries(ALIAS)) {
    const id = prefix + tail;
    if (ids.has(id)) entries.push([norm(a), id]);
  }
  entries.sort((a, b) => b[0].length - a[0].length);
  return { ids, prefix, entries };
}

// 상품 글자에서 품번 찾기. 가장 긴 이름이 앞에서부터 맞는 것. 못 찾거나 애매하면 null
export function matchSku(text, from, idx) {
  const t = norm(text);
  if (!t) return null;
  for (const [a, rules] of Object.entries(ALIAS_BY_FROM)) {
    if (t.startsWith(norm(a))) {
      const hit = rules.find(([k]) => String(from ?? "").includes(k));
      const id = hit && idx.prefix + hit[1];
      return id && idx.ids.has(id) ? id : null;
    }
  }
  const style = t.match(/str-?([a-z]{2}\d{3})/i) || String(text).match(/STR-?([A-Z]{2}\d{3})/);
  if (style) {
    const id = idx.prefix + style[1].toUpperCase();
    return idx.ids.has(id) ? id : null;
  }
  const hits = idx.entries.filter(([n]) => t.startsWith(n));
  if (!hits.length) return null;
  const best = hits[0][0].length;
  const ids = new Set(hits.filter(([n]) => n.length === best).map(([, id]) => id));
  return ids.size === 1 ? [...ids][0] : null;
}

// 서류의 날짜(월·일)를 그 시즌의 해로. 시즌은 가을 시작이라 1~6월은 다음 해
export function seasonDate(text, startYear) {
  const s = String(text).trim();
  let m = s.match(/(20\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})\s*[./월]\s*(\d{1,2})/);
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  return iso(mo >= 7 ? startYear : startYear + 1, mo, d);
}
function iso(y, mo, d) {
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// 패킹리스트 줄: [박스 수, 끝 박스 장수|null]. 세 가지 적는 법
function packLines(body) {
  const out = [];
  for (const l of body.split("\n")) {
    let m = l.match(/^\s*\d+\s*-\s*\d+\s*,[^,]*,[^,]*,\s*(\d+)\s*,([^,]*)/); // 1-15,GREY MEL,M,15,34 pcs in last ctn,187.4
    if (m) { out.push([+m[1], lastPcs(m[2])]); continue; }
    m = l.match(/^\s*-\s*.+?—\s*(\d+)\s*박스(.*)$/); // - 블랙 S — 24박스 (끝 박스 37장)
    if (m) { out.push([+m[1], lastPcs(m[2])]); continue; }
    m = l.match(/^\s*\d+\s*,[^,]*,[^,]*,[^,]*,\s*(\d+)\s*,(.*)$/); // 1,카펜터,스카이블루,S,18,끝 박스 12장
    if (m) { out.push([+m[1], lastPcs(m[2])]); continue; }
  }
  return out;
}
function lastPcs(s) {
  const m = String(s).match(/(\d+)\s*(pcs|장)/i);
  return m ? +m[1] : null;
}

const SETTLE_CH = [
  [/매장|플래그십|offline/i, "offline"],
  [/무신사|musinsa/i, "musinsa"],
  [/29cm/i, "29cm"],
  [/w컨셉|더블유컨셉|wconcept/i, "wconcept"],
  [/카카오|kakao/i, "kakao"],
  [/스마트스토어|네이버|smartstore/i, "smartstore"],
  [/자사몰|카페24|cafe24|PG/i, "own"],
];
const CS_ISSUE = { 사이즈: "size", 불량: "defect", 배송: "delivery" };
const MEMO_ISSUE = [
  [/치수|기장|실측|큼|커요|작아|작음|허리|어깨|사이즈/, "size"],
  [/불량|터짐|보풀|올 ?풀림|오염|단추|지퍼|봉제|구멍|이염|변색/, "defect"],
  [/언제 와|조회가 안|빨리 받|출고됐|배송|도착/, "delivery"],
];
const EXPO_KIND = [[/공항/, "airport"], [/무대|공연|콘서트|stage/i, "stage"], [/방송|예능|음악방송/, "broadcast"], [/화보|매거진|잡지/, "pictorial"], [/드라마|영화/, "drama"]];

function readSettlement(doc, idx) {
  const head = `${doc.from} ${doc.body.split("\n")[0]}`;
  const ch = SETTLE_CH.find(([re]) => re.test(head));
  const ym = doc.body.match(/(20\d{2})\s*[.년\-]\s*(\d{1,2})\s*월?/);
  const amts = [...doc.body.matchAll(/:\s*([\d,]+)\s*원/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (!ch || !ym || amts.length !== 1 || !(amts[0] > 0)) return [];
  return [{ type: "settlement", channel_id: ch[1], month: `${ym[1]}-${String(+ym[2]).padStart(2, "0")}`, amount: amts[0] }];
}

function readCs(doc, idx) {
  const f = {};
  for (const l of doc.body.split("\n")) {
    const i = l.indexOf(":");
    if (i > 0) f[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  const memo = f["상담메모"] ?? "";
  const byMemo = MEMO_ISSUE.filter(([re]) => re.test(memo)).map(([, v]) => v);
  const memoIssue = new Set(byMemo).size === 1 ? byMemo[0] : null;
  const issue = memoIssue ?? CS_ISSUE[f["사유코드"]]; // 메모에 적힌 실제 사유가 먼저. 메모가 애매하면 사유코드
  if (!issue || !f["상품"]) return []; // 진짜 단순 변심(촉감·색감 등)은 담당자에게
  const sku = matchSku(f["상품"], doc.from, idx);
  return sku ? [{ type: "cs", sku_id: sku, issue }] : [];
}

function readPacking(doc, idx, skus, startYear) {
  const b = doc.body;
  let name = (b.match(/(?:品名|품명\(사진 그대로\)|Style No)\s*[:：]\s*(.+)/) || [])[1];
  if (!name) {
    const row = b.split("\n").find((l) => /^\s*\d+\s*,[^,]+,/.test(l) && !/^\s*\d+\s*-/.test(l));
    if (row) name = row.split(",")[1];
  }
  const sku = name && matchSku(name.trim(), doc.from, idx);
  if (!sku) return [];
  const dateLine = (b.match(/(?:3PL 입고 예정|입고 예정일|들어올 날)\s*[,:]?\s*([^\n]+)/) || [])[1];
  const date = dateLine && seasonDate(dateLine, startYear);
  const lines = packLines(b);
  if (!date || !lines.length) return [];
  const s = skus.find((x) => x.sku_id === sku);
  const per = s?.category === "아우터" ? 12 : 40; // 박스당 장수: 아우터 12, 그 밖 40 (지난 두 시즌 서류·담당자 기록에서 확인)
  if (lines.some(([, last]) => last != null && last >= per)) return [];
  const qty = lines.reduce((t, [c, last]) => t + (last == null ? c * per : (c - 1) * per + last), 0);
  return qty > 0 ? [{ type: "inbound", sku_id: sku, qty, date }] : [];
}

function readLeadtime(doc, idx, baseById) {
  const out = [];
  for (const l of doc.body.split("\n")) {
    const msg = l.replace(/^[^:]*\(\d{1,2}:\d{2}\)\s*:\s*/, "");
    let m, kind;
    if ((m = msg.match(/^(.+?)\s*(?:交期比平时多|평소보다|needs)\s*(\d+)\s*(?:天|일|more days)/))) kind = "add";
    else if ((m = msg.match(/^(.+?)\s*(?:下单到出货要|lead time|(?:발주|오더)\s*(?:부터|주시면|하시면|넣으시면)\s*출고까지)\s*(\d+)\s*(?:天|days|일)/i))) kind = "abs";
    if (!m) continue;
    const sku = matchSku(m[1].trim(), doc.from, idx);
    if (!sku) continue;
    const n = +m[2];
    if (kind === "abs") out.push({ type: "leadtime", sku_id: sku, leadtime_days: n });
    else {
      const base = baseById.get(sku)?.factory_leadtime_days;
      if (base > 0) out.push({ type: "leadtime", sku_id: sku, leadtime_days: base + n });
    }
  }
  return out;
}

function readRate(doc) {
  const b = doc.body;
  if (/검품 인건비|검품 인원 일당/.test(b)) {
    const vals = b.split("\n").filter((l) => /검품 인원 일당/.test(l) && !/\d+\s*조분/.test(l))
      .map((l) => l.split(",").map((c) => c.trim()).find((c) => /^\d{5,}$/.test(c))).filter(Boolean).map(Number);
    const uniq = [...new Set(vals)];
    if (uniq.length === 1) return [{ type: "rate", item: "inspection_crew_day", value: uniq[0] }];
    return [];
  }
  if (/리오더 회의/.test(b)) {
    const per = [];
    for (const l of b.split("\n")) {
      const n = l.match(/리오더 회의\s*(\d+)\s*회분/);
      if (!n) continue;
      const amt = l.split(",").map((c) => c.trim()).map(won).find((v) => v >= 100000);
      if (amt) per.push(amt / +n[1]);
    }
    const uniq = [...new Set(per.map(Math.round))];
    if (uniq.length === 1) return [{ type: "rate", item: "reorder_meeting", value: uniq[0] }];
  }
  return [];
}
function won(c) {
  let m = c.match(/^([\d,.]+)\s*만$/);
  if (m) return Math.round(Number(m[1].replace(/,/g, "")) * 10000);
  m = c.match(/^[\d,]+$/);
  return m ? Number(c.replace(/,/g, "")) : NaN;
}

// 풀필먼트 입고예정: 옵션별 수량 합. 상품은 상품명으로, 없으면 장부의 미입고 발주(on_order) 가운데 날짜·수량이 맞는 하나로
function readAsn(doc, idx, skus, startYear, taken = new Set()) {
  const b = doc.body;
  const lines = b.split("\n");
  const hdrI = lines.findIndex((l) => /qty|입고예정수량/i.test(l) && l.includes(","));
  if (hdrI < 0) return [];
  const hdr = lines[hdrI].split(",").map((c) => c.trim());
  const qi = hdr.findIndex((c) => /qty|입고예정수량/i.test(c));
  const ni = hdr.findIndex((c) => /상품명/.test(c));
  const di = hdr.findIndex((c) => /expected|입고예정일/i.test(c));
  let qty = 0, name = null, dateTxt = (b.match(/입고예정일\s*[:：]\s*([^\n]+)/) || [])[1];
  for (const l of lines.slice(hdrI + 1)) {
    const c = l.split(",").map((x) => x.trim());
    if (c.length !== hdr.length || !/^\d+$/.test(c[qi] ?? "")) continue;
    qty += +c[qi];
    if (ni >= 0) name ??= c[ni].replace(/^\[[^\]]*\]\s*/, "");
    if (di >= 0) dateTxt ??= c[di];
  }
  const date = dateTxt && seasonDate(dateTxt, startYear);
  if (!(qty > 0) || !date) return [];
  let sku = name ? matchSku(name, doc.from, idx) : null;
  if (!sku) {
    const same = (tol) => skus.filter((s) => !taken.has(s.sku_id) && (s.on_order ?? []).some((o) => o.ship_date === date && Math.abs((o.qty ?? 0) - qty) <= tol));
    const exact = same(0);
    const near = exact.length ? exact : same(Math.max(5, 0.15 * qty));
    if (near.length === 1) sku = near[0].sku_id;
  }
  return sku ? [{ type: "inbound", sku_id: sku, qty, date }] : [];
}

// 협찬 일정 공유 / 판매 급증 알림 → 협찬 대장
function readExposure(doc, idx, startYear) {
  const b = doc.body;
  const f = {};
  for (const l of b.split("\n")) { const i = l.indexOf(":"); if (i > 0) f[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  let sku, date, kindTxt;
  if (f["협찬 상품"] || f["노출일"]) {
    sku = f["협찬 상품"] && matchSku(f["협찬 상품"], doc.from, idx);
    const changed = Object.keys(f).find((k) => /(바뀐|변경된|새|정정된?)\s*노출일/.test(k));
    date = (changed ? f[changed] : f["노출일"]) && seasonDate(changed ? f[changed] : f["노출일"], startYear);
    kindTxt = f["노출처"] ?? "";
  } else {
    const m = b.match(/^(.+?)\s*상품 페이지/m);
    sku = m && matchSku(m[1], doc.from, idx);
    const d = b.match(/(20\d{2}[.\-/]\s*\d{1,2}[.\-/]\s*\d{1,2}|\d{1,2}\s*[./월]\s*\d{1,2})\s*일?\s*부터/);
    date = d && seasonDate(d[1], startYear);
    kindTxt = (b.match(/검색어[^\n]*/) || [""])[0];
  }
  const kinds = EXPO_KIND.filter(([re]) => re.test(kindTxt)).map(([, k]) => k);
  if (!sku || !date || new Set(kinds).size !== 1) return [];
  return [{ type: "exposure", sku_id: sku, date, kind: kinds[0] }];
}

// 서류 하나 → 기록 배열. 오류가 나면 그 서류만 건너뛴다
// 팀마다 적는 법이 달라도 같은 기록이 나오게 본문 표기를 맞춘다(줄바꿈·전각 콜론·₩ 앞붙임·겹친 공백·콜론 앞 공백)
const normBody = (b) => `${b ?? ""}`.replace(/\r\n?/g, "\n").split("\n").map((l) => ((l.match(/\t/g)?.length ?? 0) >= 2 ? l.replace(/[ ]*\t[ ]*/g, ",") : l)).join("\n").replace(/：/g, ":").replace(/₩\s*([\d,]+)/g, "$1원").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+:/g, ":").replace(/(\d):[ \t]+(\d)/g, "$1:$2");

export function readDoc(doc, ctx) {
  doc = { ...doc, body: normBody(doc.body) };
  try {
    const subj = `${doc.subject ?? ""}`;
    const body = `${doc.body ?? ""}`;
    let recs = [];
    if (/정산/.test(subj) && /정산/.test(body)) recs = readSettlement(doc, ctx.idx);
    else if (/상담 티켓/.test(subj) || /^티켓번호:/m.test(body)) recs = readCs(doc, ctx.idx);
    else if (/PACKING|패킹/i.test(subj)) recs = readPacking(doc, ctx.idx, ctx.skus, ctx.startYear);
    else if (/입고예정/.test(subj) || /expected_dt|입고예정수량/i.test(body)) recs = readAsn(doc, ctx.idx, ctx.skus, ctx.startYear, ctx.taken);
    else if (/협찬 일정|판매 급증/.test(subj) || /노출일\s*:/m.test(body)) recs = readExposure(doc, ctx.idx, ctx.startYear);
    else if (/캡처/.test(subj)) recs = readLeadtime(doc, ctx.idx, ctx.baseById);
    else if (/재무|회계/.test(doc.from ?? "")) recs = readRate(doc);
    for (const r of recs) if (r.type === "inbound") ctx.taken?.add(r.sku_id); // 이 턴에 다른 서류로 이미 넣은 상품은 번호만 있는 입고 통보의 후보에서 뺀다
    return recs.map((r) => ({ doc_id: doc.id, ...r }));
  } catch {
    return [];
  }
}

export function makeCtx({ skus, base, startYear }) {
  const list = skus?.length ? skus : base ?? [];
  return {
    skus: list,
    idx: skuIndex(list),
    baseById: new Map((base?.length ? base : list).map((s) => [s.sku_id, s])),
    startYear,
    taken: new Set(),
  };
}
