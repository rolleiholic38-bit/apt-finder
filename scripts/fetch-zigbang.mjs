// 직방 단지 목록과 시세를 다시 받아 data/base.json 을 갱신 (6일이 지났거나 FORCE=1 일 때)
import fs from "node:fs";
const META = "data/zig-meta.json", BASE = "data/base.json";
const meta = JSON.parse(fs.readFileSync(META, "utf8"));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (process.env.FORCE !== "1" && (Date.parse(today) - Date.parse(meta.date)) / 864e5 < 6) { console.log("직방: 최근에 받아서 건너뜀", meta.date); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const B32 = "0123456789bcdefghjkmnpqrstuvwxyz";
function geohash(lat, lon, len = 5) { let la = [-90, 90], lo = [-180, 180], h = "", bit = 0, ch = 0, even = true; while (h.length < len) { const r = even ? lo : la, v = even ? lon : lat, mid = (r[0] + r[1]) / 2; if (v >= mid) { ch = ch * 2 + 1; r[0] = mid; } else { ch = ch * 2; r[1] = mid; } even = !even; if (++bit === 5) { h += B32[ch]; bit = 0; ch = 0; } } return h; }
const cells = new Set(); for (let lat = 36.9; lat <= 38.05; lat += 0.02) for (let lon = 126.3; lon <= 127.9; lon += 0.02) cells.add(geohash(lat, lon));
const Z = new Map(); let ok = 0;
for (const c of cells) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(`https://apis.zigbang.com/apt/locals/prices/on-danjis?geohash=${c}&tranTypeIn[0]=trade&includeOfferStat=true`, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      for (const v of Object.values(j)) if (Array.isArray(v)) for (const d of v) if (d && d.id && d.lat) Z.set(d.id, d);
      ok++; break;
    } catch (e) { if (t === 3 && ok < 5) console.log("직방 실패", c, String(e.message).slice(0, 80)); await sleep(3000 * t); }
  }
  await sleep(400);
}
console.log(`직방: 구역 ${ok}/${cells.size}, 단지 ${Z.size}`);
if (ok < cells.size * 0.9) { console.log("직방: 실패한 구역이 많아서 이번에는 갱신하지 않음"); process.exit(0); }
const base = JSON.parse(fs.readFileSync(BASE, "utf8")), g = JSON.parse(fs.readFileSync("site/graph.json", "utf8"));
const SIDO = { 서울특별시: "서울", 경기도: "", 인천광역시: "인천" };
const eok = v => v ? Math.round(v / 100) / 100 : 0;
const km = (lo1, la1, lo2, la2) => Math.hypot((lo1 - lo2) * 88.3, (la1 - la2) * 111);
const byZ = new Map(base.filter(r => r.z).map(r => [r.z, r]));
let upd = 0, add = 0;
for (const d of Z.values()) {
  if (d.real_type !== "아파트" || !(d.sido in SIDO) || !/입주2년/.test(d["서비스구분"] || "")) continue;
  const p = d.price?.sales; if (!p || !p.min) continue;
  const zp = [eok(p.min), eok(p.max), p.perArea || 0];
  const o = byZ.get(d.id);
  if (o) { o.zp = zp; if (d["총세대수"]) o.h = d["총세대수"]; upd++; continue; }
  let b = null; g.st.forEach((s, i) => { const k = km(s[1], s[2], d.lng, d.lat); if (!b || k < b[0]) b = [k, i]; });
  if (!b || b[0] > 3) continue;
  const wd = Math.round(b[0] * 1000 * 1.05);
  base.push({ z: d.id, n: d.name, a: [SIDO[d.sido], d.gugun, d.dong].filter(Boolean).join(" "), la: +d.lat.toFixed(6), lo: +d.lng.toFixed(6), y: +String(d["사용승인일"] || "0").slice(0, 4), h: d["총세대수"] || 0, zp, wd, wm: Math.max(1, Math.round(wd / 67)), wn: g.st[b[1]][0] + "역", si: b[1] });
  add++;
}
fs.writeFileSync(BASE, JSON.stringify(base));
fs.writeFileSync(META, JSON.stringify({ date: today, count: base.filter(r => r.z).length }));
console.log(`직방: 시세 갱신 ${upd}곳, 새 단지 ${add}곳`);
