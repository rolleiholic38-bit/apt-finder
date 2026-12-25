// 국토교통부 아파트 매매 실거래가(올해)를 받아 /tmp/trades.json 에 저장
// 필요: 환경변수 MOLIT_KEY (data.go.kr 인증키, GitHub 저장소 Secrets 에 넣음)
import fs from "node:fs";
const OUT = process.argv[2] || "/tmp/trades.json";
const key0 = (process.env.MOLIT_KEY || "").trim();
if (!key0) { console.log("MOLIT_KEY 가 없어서 건너뜀"); process.exit(0); }
const key = /%[0-9A-Fa-f]{2}/.test(key0) ? key0 : encodeURIComponent(key0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const kst = new Date(Date.now() + 9 * 3600e3), YEAR = kst.getUTCFullYear(), MON = kst.getUTCMonth() + 1;
const months = Array.from({ length: MON }, (_, i) => `${YEAR}${String(i + 1).padStart(2, "0")}`);
const LAWD = [
  "11110","11140","11170","11200","11215","11230","11260","11290","11305","11320","11350","11380","11410","11440","11470","11500","11530","11545","11560","11590","11620","11650","11680","11710","11740",
  "28110","28140","28177","28185","28200","28237","28245","28260","28710",
  "41111","41113","41115","41117","41131","41133","41135","41150","41171","41173","41192","41194","41196","41210","41220","41250","41271","41273","41281","41285","41287","41290","41310","41360","41370","41390","41410","41430","41450","41461","41463","41465","41480","41500","41550","41570","41591","41593","41595","41597","41610","41630","41650","41670","41800","41820","41830"
];
const unxml = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").trim();
const items = xml => [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => Object.fromEntries([...m[1].matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(x => [x[1], unxml(x[2])])));
async function get(url) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.text(); if (i >= 4) throw new Error("HTTP " + r.status); }
    catch (e) { if (i >= 4) throw e; }
    await sleep(4000 * i);
  }
}
let fatal = "";
async function job(c, m) {
  const rows = []; let page = 1;
  for (;;) {
    const x = await get(`https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev?serviceKey=${key}&LAWD_CD=${c}&DEAL_YMD=${m}&pageNo=${page}&numOfRows=1000`);
    const code = (x.match(/<resultCode>([^<]*)</) || [])[1];
    if (!code || !/^0+$/.test(code)) { const msg = (x.match(/<resultMsg>([^<]*)</) || x.match(/<returnAuthMsg>([^<]*)</) || [])[1] || x.slice(0, 100); if (/KEY|LIMIT|SERVICE|AUTH|등록|인증/i.test(msg + code)) fatal = msg; throw new Error(code + " " + msg); }
    const total = +((x.match(/<totalCount>(\d+)</) || [])[1] || 0);
    for (const it of items(x)) {
      if ((it.cdealType || "").trim()) continue; // 해제된 거래 제외
      rows.push([it.sggCd || c, it.umdNm || "", it.jibun || "", it.aptNm || "", it.aptSeq || "", +(it.dealYear || 0) * 10000 + +(it.dealMonth || 0) * 100 + +(it.dealDay || 0), +it.excluUseAr || 0, +String(it.dealAmount || "0").replace(/[^0-9]/g, ""), +it.floor || 0, +it.buildYear || 0]);
    }
    if (page * 1000 >= total) return rows;
    page++; await sleep(200);
  }
}
const jobs = []; for (const c of LAWD) for (const m of months) jobs.push([c, m]);
const trades = []; let done = 0, fail = 0, i = 0;
async function worker() {
  while (i < jobs.length && !fatal) {
    const [c, m] = jobs[i++];
    try { trades.push(...await job(c, m)); done++; } catch (e) { fail++; if (fail <= 5) console.log("실패", c, m, String(e.message).slice(0, 120)); }
    await sleep(150);
  }
}
await Promise.all([worker(), worker(), worker()]);
if (fatal) console.log("국토부 인증키 문제로 멈춤:", fatal);
console.log(`국토부: ${done}/${jobs.length} 성공, 거래 ${trades.length}건`);
fs.writeFileSync(OUT, JSON.stringify({ year: YEAR, done, all: jobs.length, trades }));
