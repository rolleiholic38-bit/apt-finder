// data/base.json + 국토부 실거래(/tmp/trades.json) → site/apts.json, site/meta.json
// 실거래를 새로 못 받았으면 site/apts.json 에 있던 실거래를 그대로 씀
import fs from "node:fs";
const TR = process.argv[2] || "/tmp/trades.json";
const A = JSON.parse(fs.readFileSync("data/base.json", "utf8"));
const zmeta = JSON.parse(fs.readFileSync("data/zig-meta.json", "utf8"));
const oldMeta = fs.existsSync("site/meta.json") ? JSON.parse(fs.readFileSync("site/meta.json", "utf8")) : {};
const keyOf = a => a.z ? "z" + a.z : "n" + a.i;
let T = null; try { T = JSON.parse(fs.readFileSync(TR, "utf8")); } catch {}
const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
let meta;
if (!T || !T.all || T.done < T.all * 0.9) {
  const old = new Map(JSON.parse(fs.readFileSync("site/apts.json", "utf8")).filter(a => a.m).map(a => [keyOf(a), a.m]));
  for (const a of A) { const m = old.get(keyOf(a)); if (m) a.m = m; }
  console.log("국토부 새 자료 없음: 예전 실거래 유지", T ? `${T.done}/${T.all}` : "");
  meta = { ...oldMeta };
} else {
  const nm = s => (s || "").replace(/\(.*?\)|아파트|[\s\-·.,'()]/g, "").toLowerCase();
  const sim = (a, b) => { a = nm(a); b = nm(b); if (!a || !b) return 0; if (a === b) return 1; if (a.includes(b) || b.includes(a)) return 0.9; const A2 = new Set(); for (let i = 0; i < a.length - 1; i++) A2.add(a.slice(i, i + 2)); let h = 0, n = 0; for (let i = 0; i < b.length - 1; i++) { n++; if (A2.has(b.slice(i, i + 2))) h++; } return n ? 2 * h / (n + Math.max(1, a.length - 1)) : 0; };
  const G = new Map();
  for (const t of T.trades) { const k = t[0] + "|" + t[1] + "|" + t[3] + "|" + t[4]; let g = G.get(k); if (!g) G.set(k, g = { sgg: t[0], dong: t[1], apt: t[3], built: t[9], tr: [] }); g.tr.push([t[5], t[6], t[7]]); }
  const byDong = new Map();
  A.forEach((a, i) => { const p = a.a.split(" "); a._d = p[p.length - 1]; a._g = p.length > 1 ? p[p.length - 2] : ""; (byDong.get(a._d) || byDong.set(a._d, []).get(a._d)).push(i); });
  const pick = (g, guOf) => { let best = null; for (const i of byDong.get(g.dong) || []) { const a = A[i]; if (guOf && guOf[g.sgg] && a._g && guOf[g.sgg] !== a._g) continue; let s = sim(g.apt, a.n); if (a.y && g.built && Math.abs(a.y - g.built) <= 1) s += 0.15; if (!best || s > best[0]) best = [s, i]; } return best; };
  const votes = {};
  for (const g of G.values()) { const b = pick(g); if (b && b[0] >= 1) { const gu = A[b[1]]._g; (votes[g.sgg] ||= {})[gu] = (votes[g.sgg][gu] || 0) + 1; } }
  const guOf = {}; for (const [s, v] of Object.entries(votes)) guOf[s] = Object.entries(v).sort((x, y) => y[1] - x[1])[0][0];
  const per = new Map(); let mt = 0;
  for (const g of G.values()) { const b = pick(g, guOf); if (!b || b[0] < 0.75) continue; mt += g.tr.length; (per.get(b[1]) || per.set(b[1], []).get(b[1])).push(...g.tr); }
  for (const [i, tr] of per) {
    const by = new Map();
    for (const [d, ar, p] of tr) { const k = Math.round(ar); let b = by.get(k); if (!b) by.set(k, b = [Math.round(ar * 100) / 100, 0, 0, 0, 1e12, 0, []]); b[1]++; if (d > b[2]) { b[2] = d; b[3] = p; } b[4] = Math.min(b[4], p); b[5] = Math.max(b[5], p); b[6].push(p); }
    // [전용㎡, 건수, 최근 거래일, 최근가, 최저, 최고, 중간값] (가격은 만원)
    A[i].m = [...by.values()].map(b => { const v = b[6].sort((x, y) => x - y); return [...b.slice(0, 6), v[v.length >> 1]]; }).sort((x, y) => x[0] - y[0]);
  }
  for (const a of A) { delete a._d; delete a._g; }
  meta = { molitDate: kst, molitYear: T.year, trades: T.trades.length, matched: mt, apts: per.size };
  console.log(`국토부: 거래 ${T.trades.length}건 중 ${mt}건(${Math.round(mt / T.trades.length * 100)}%)을 ${per.size}개 단지에 연결`);
}
meta = { ...meta, built: kst, zigDate: zmeta.date, total: A.length };
fs.writeFileSync("site/apts.json", JSON.stringify(A));
fs.writeFileSync("site/meta.json", JSON.stringify(meta));
console.log("site/apts.json", A.length, "단지,", fs.statSync("site/apts.json").size, "bytes");
