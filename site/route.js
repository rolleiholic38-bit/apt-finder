// Minutes by subway from every station to one target station (same model as subway.mjs)
function makeRouter(g) {
  const R = g.r, at = g.st.map(() => []);
  R.forEach((r, ri) => r.x.forEach((s, i) => at[s].push([ri, i])));
  return function toTarget(name) {
    const D = new Map(), H = [];
    const up = (k) => { while (k > 0) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
    const down = (k) => { for (;;) { let m = k; const a = 2 * k + 1, b = a + 1; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === k) return; [H[m], H[k]] = [H[k], H[m]]; k = m; } };
    const push = (ri, i, d, c) => { const k = (ri * 1000 + i) * 8 + c, o = D.get(k); if (o !== undefined && o <= d) return; D.set(k, d); H.push([d, ri, i, c]); up(H.length - 1); };
    g.st.forEach((s, i) => { if (s[0] === name) for (const [ri, j] of at[i]) push(ri, j, 0, 0); });
    while (H.length) {
      const top = H[0], last = H.pop(); if (H.length) { H[0] = last; down(0); }
      const [d, ri, i, c] = top; if (D.get((ri * 1000 + i) * 8 + c) < d) continue;
      const r = R[ri];
      if (i > 0) push(ri, i - 1, d + r.t[i - 1], c);
      if (c < 4) for (const [rj, j] of at[r.x[i]]) if (rj !== ri) { const same = R[rj].ref === r.ref; push(rj, j, d + (same && !/급행/.test(r.n + R[rj].n) ? 0 : 3) + r.w, c + (same ? 0 : 1)); }
    }
    const best = g.st.map(() => null);
    for (const [k, d] of D) { const c = k % 8, q = (k - c) / 8, ri = Math.floor(q / 1000), s = R[ri].x[q % 1000]; const b = best[s] || (best[s] = { m: Infinity, c: 0, z: Infinity }); if (d < b.m || (d === b.m && c < b.c)) { b.m = d; b.c = c; } if (c === 0 && d < b.z) b.z = d; }
    return best;
  };
}
if (typeof module !== "undefined") module.exports = makeRouter;
