/* 電感實驗室：電路與磁場計算（瀏覽器與 Node 共用）
   座標：螢幕 x 向右、y 向下、z 朝向觀看者。
   端點 a 在線圈左端、b 在右端（未旋轉時）。wind=+1 時，電流 a→b 產生由 a 指向 b 的磁通。 */
(function (root) {
  const LEN = 120, R = 26, LEAD = 50;
  const EPS = 1e-9, K_ZERO = 0.002;
  const rad = d => d * Math.PI / 180;
  const axis = c => [Math.cos(rad(c.ang)), Math.sin(rad(c.ang))];
  function toWorld(c, lx, ly) { const [u, v] = axis(c); return [c.x + lx * u - ly * v, c.y + lx * v + ly * u]; }

  /* 端點位置與出線方向 */
  function terminal(st, key) {
    if (key === 'S+') return { p: [st.src.x - 50, st.src.y], n: [-1, 0] };
    if (key === 'S-') return { p: [st.src.x + 50, st.src.y], n: [1, 0] };
    const c = st.coils.find(k => k.id === parseInt(key)); if (!c) return null;
    const a = key.endsWith('a'), side = (a ? -1 : 1) * c.wind, [u, v] = axis(c);
    return { p: toWorld(c, (a ? -1 : 1) * 57, side * LEAD), n: [-side * v, side * u] };
  }
  const terminals = st => ['S+', 'S-', ...st.coils.flatMap(c => [c.id + 'a', c.id + 'b'])];

  /* 線圈本體是否重疊（分離軸判定） */
  function overlap(c, d) {
    const A = axis(c), B = axis(d), D = [d.x - c.x, d.y - c.y], hx = 64, hy = 28, dot = (p, q) => Math.abs(p[0] * q[0] + p[1] * q[1]);
    const n = v => [-v[1], v[0]], ext = (u, t) => hx * dot(u, t) + hy * dot(n(u), t);
    return [A, n(A), B, n(B)].every(t => dot(D, t) < ext(A, t) + ext(B, t) - 1e-6);
  }
  /* 幾何耦合係數（參考電流皆為 a→b，含正負號）：有限長螺線管兩端磁極模型，只適用於不重疊的線圈。
     空心螺線管自感對應的分母為 4·LEN/R² − (2/R − 2/√(LEN²+R²))；GAIN 為教學用放大倍率。 */
  const GAIN = 5, SELF = 4 * LEN / (R * R) - (2 / R - 2 / Math.hypot(LEN, R));
  function geomK(c, d) {
    const ends = k => { const [u, v] = axis(k), h = LEN / 2 * k.wind; return [[k.x + u * h, k.y + v * h], [k.x - u * h, k.y - v * h]]; };
    const g = (p, q) => 1 / Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + R * R);
    const [n1, s1] = ends(c), [n2, s2] = ends(d);
    const k = (g(n1, s2) + g(s1, n2) - g(n1, n2) - g(s1, s2)) * GAIN / SELF;
    return Math.abs(k) < EPS ? 0 : k;
  }
  const pairKey = (i, j) => Math.min(i, j) + '-' + Math.max(i, j);
  function pairK(st, c, d) {
    const g = geomK(c, d); if (st.mode !== 'manual') return g;
    /* 手動模式：幾乎沒有淨交鏈的位置視為無互感 */
    if (Math.abs(g) < K_ZERO) return 0;
    const m = st.K[pairKey(c.id, d.id)];
    return Math.sign(g) * (m == null ? Math.abs(g) : m);
  }

  function solveLinear(A, b) {
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    const scale = Math.max(1, ...A.flat().map(Math.abs));
    for (let i = 0; i < n; i++) {
      let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-11 * scale) return null;
      [M[i], M[p]] = [M[p], M[i]];
      for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; if (f) for (let k = i; k <= n; k++) M[r][k] -= f * M[i][k]; }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; }
    return x;
  }
  function positiveDefinite(A) {
    const n = A.length, C = A.map(r => r.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = A[i][j]; for (let k = 0; k < j; k++) s -= C[i][k] * C[j][k];
      if (i === j) { if (s < -1e-9) return false; C[i][i] = Math.sqrt(Math.max(s, 1e-12)); } else C[i][j] = s / C[j][j];
    }
    return true;
  }
  function unionFind(keys) {
    const p = Object.fromEntries(keys.map(k => [k, k]));
    const find = k => p[k] === k ? k : (p[k] = find(p[k]));
    return { find, join: (a, b) => { p[find(a)] = find(b); } };
  }

  /* 回傳 status: ok | open | short | singular | bad；p[i] 為各線圈電流比例（a→b 為正，總電流＝1） */
  function solve(st) {
    const cs = st.coils, n = cs.length, keys = terminals(st), nets = unionFind(keys);
    st.wires.forEach(w => nets.join(w.a, w.b));
    const Kmat = cs.map((c, i) => cs.map((d, j) => i === j ? 1 : pairK(st, c, d)));
    const Lm = Kmat.map((r, i) => r.map((k, j) => k * Math.sqrt(cs[i].L * cs[j].L)));
    const out = { status: 'ok', Kmat, Lm, p: cs.map(() => 0), LT: null, wire: st.wires.map(() => 0), kind: '', pairs: [], ...dots(st, Kmat) };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.pairs.push({ i, j, K: Kmat[i][j], M: Math.abs(Lm[i][j]), eff: 0 });
    const N = k => nets.find(k);
    out.over = out.pairs.filter(q => overlap(cs[q.i], cs[q.j]));
    if (out.over.length) { out.status = 'overlap'; return out; }
    if (N('S+') === N('S-')) { out.status = 'short'; return out; }
    if (!positiveDefinite(Kmat)) { out.status = 'bad'; return out; }
    const comp = unionFind([...new Set(keys.map(N))]);
    cs.forEach(c => comp.join(N(c.id + 'a'), N(c.id + 'b')));
    if (comp.find(N('S+')) !== comp.find(N('S-'))) { out.status = 'open'; return out; }
    const nodes = [...new Set(keys.map(N))], grounds = new Set([N('S-')]), seen = new Set([comp.find(N('S-'))]);
    nodes.forEach(k => { const r = comp.find(k); if (!seen.has(r)) { seen.add(r); grounds.add(k); } });
    const free = nodes.filter(k => !grounds.has(k)), idx = Object.fromEntries(free.map((k, i) => [k, i])), m = free.length;
    /* 未知數：節點電壓、各線圈 di/dt、電源 di/dt；電源電壓取 1 */
    const T = m + n + 1, A = Array.from({ length: T }, () => Array(T).fill(0)), b = Array(T).fill(0);
    cs.forEach((c, i) => {
      const na = idx[N(c.id + 'a')], nb = idx[N(c.id + 'b')], row = m + i;
      if (na !== undefined) { A[na][row] += 1; A[row][na] += 1; }
      if (nb !== undefined) { A[nb][row] -= 1; A[row][nb] -= 1; }
      for (let j = 0; j < n; j++) A[row][m + j] = -Lm[i][j];
    });
    const sp = idx[N('S+')]; A[sp][T - 1] = -1; A[T - 1][sp] = 1; b[T - 1] = 1;
    const x = solveLinear(A, b);
    if (!x || !x.every(Number.isFinite)) { out.status = 'singular'; return out; }
    const js = x[T - 1]; if (Math.abs(js) < EPS) { out.status = 'open'; return out; }
    out.LT = 1 / js;
    out.p = cs.map((c, i) => { const v = x[m + i] / js; return Math.abs(v) < 1e-7 ? 0 : v; });
    out.pairs.forEach(q => { const e = q.K * out.p[q.i] * out.p[q.j]; q.eff = Math.abs(e) < 1e-9 ? 0 : Math.sign(e); });
    const act = cs.map((c, i) => i).filter(i => out.p[i]);
    const plus = N('S+'), minus = N('S-');
    if (act.every(i => Math.abs(Math.abs(out.p[i]) - 1) < 1e-6 && N(cs[i].id + 'a') !== N(cs[i].id + 'b'))) out.kind = act.length === 1 ? 'single' : 'series';
    else if (act.every(i => { const a = N(cs[i].id + 'a'), z = N(cs[i].id + 'b'); return (a === plus && z === minus) || (a === minus && z === plus); })) out.kind = 'parallel';
    else out.kind = 'mixed';
    /* 並聯時每個線圈由哪端接正極（與電流實際方向無關） */
    out.orient = cs.map(c => N(c.id + 'a') === plus ? 1 : -1);
    out.active = act; out.wire = wireFlow(st, nets, out.p);
    return out;
  }

  /* 同一節點內各條導線的電流：把導線視為相同的小電阻 */
  function wireFlow(st, nets, p) {
    const keys = terminals(st), inj = Object.fromEntries(keys.map(k => [k, 0]));
    inj['S+'] = 1; inj['S-'] = -1;
    st.coils.forEach((c, i) => { inj[c.id + 'a'] = -p[i]; inj[c.id + 'b'] = p[i]; });
    const pot = {};
    [...new Set(keys.map(nets.find))].forEach(r => {
      const ks = keys.filter(k => nets.find(k) === r); pot[ks[0]] = 0;
      const fr = ks.slice(1); if (!fr.length) return;
      const A = fr.map(() => fr.map(() => 0)), b = fr.map(k => inj[k]);
      st.wires.forEach(w => { const i = fr.indexOf(w.a), j = fr.indexOf(w.b);
        if (i >= 0) A[i][i]++; if (j >= 0) A[j][j]++; if (i >= 0 && j >= 0) { A[i][j]--; A[j][i]--; } });
      const x = solveLinear(A, b) || b.map(() => 0); fr.forEach((k, i) => pot[k] = x[i]);
    });
    return st.wires.map(w => { const f = pot[w.a] - pot[w.b]; return Math.abs(f) < 1e-7 ? 0 : f; });
  }

  /* 極性黑點：由耦合最強的線圈對開始指定；三個以上時可能無法全部一致 */
  function dots(st, K) {
    const n = st.coils.length, s = Array(n).fill(0);
    for (let r = 0; r < n; r++) { if (s[r]) continue; s[r] = 1;
      for (;;) { let best = null;
        for (let i = 0; i < n; i++) if (s[i]) for (let j = 0; j < n; j++) if (!s[j] && K[i][j] && (!best || Math.abs(K[i][j]) > best[2])) best = [i, j, Math.abs(K[i][j])];
        if (!best) break; s[best[1]] = s[best[0]] * Math.sign(K[best[0]][best[1]]); } }
    const conflicts = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (K[i][j] && Math.sign(K[i][j]) !== s[i] * s[j]) conflicts.push([i, j]);
    return { dot: s.map(v => v > 0 ? 'a' : 'b'), conflicts };
  }

  /* 磁場：把每個螺線管切成多個圓形線圈，以必歐－沙伐定律相加 */
  const NL = 9, NS = 10;
  function segments(c, w) {
    const [u, v] = axis(c), o = [], s = w * c.wind;
    const pt = (x, t) => { const y = R * Math.sin(t), z = R * Math.cos(t); return [c.x + x * u - y * v, c.y + x * v + y * u, z]; };
    for (let i = 0; i < NL; i++) { const x = -LEN / 2 + LEN * (i + .5) / NL;
      for (let k = 0; k < NS; k++) { const p = pt(x, 2 * Math.PI * k / NS), q = pt(x, 2 * Math.PI * (k + 1) / NS);
        o.push((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, (q[0] - p[0]) * s, (q[1] - p[1]) * s, (q[2] - p[2]) * s); } }
    return o;
  }
  /* 螢幕座標 y 向下是左手系，因此外積取反號，才符合實際的右手定則 */
  function field(sg, x, y, z) {
    let bx = 0, by = 0, bz = 0;
    for (let i = 0; i < sg.length; i += 6) {
      const rx = x - sg[i], ry = y - sg[i + 1], rz = z - sg[i + 2], d2 = rx * rx + ry * ry + rz * rz + 9, f = 1 / (d2 * Math.sqrt(d2));
      bx -= (sg[i + 4] * rz - sg[i + 5] * ry) * f; by -= (sg[i + 5] * rx - sg[i + 3] * rz) * f; bz -= (sg[i + 3] * ry - sg[i + 4] * rx) * f;
    }
    return [bx, by, bz];
  }
  function trace(sg, coils, s0, sign, max) {
    const pts = [s0]; let p = s0, len = 0;
    const dir = q => { const b = field(sg, q[0], q[1], q[2]), m = Math.hypot(...b); return m < 1e-14 ? null : b.map(v => v / m * sign); };
    for (let i = 0; i < max; i++) {
      let near = 1e9; coils.forEach(c => near = Math.min(near, Math.hypot(p[0] - c.x, p[1] - c.y, p[2])));
      const h = Math.max(4, Math.min(16, (near - 60) * .07));
      const d1 = dir(p); if (!d1) break;
      const d2 = dir(p.map((v, k) => v + d1[k] * h / 2)); if (!d2) break;
      p = p.map((v, k) => v + d2[k] * h); len += h; pts.push(p);
      if (len > 120 && Math.hypot(p[0] - s0[0], p[1] - s0[1], p[2] - s0[2]) < h * 1.1) { pts.push(s0); return { pts, closed: true }; }
      if (p[0] < -300 || p[0] > 1300 || p[1] < -300 || p[1] > 940 || Math.abs(p[2]) > 500) break;
    }
    return { pts, closed: false };
  }
  function line(sg, coils, seed, max) {
    const f = trace(sg, coils, seed, 1, max); if (f.closed) return f;
    const b = trace(sg, coils, seed, -1, max);
    return { pts: [...b.pts.reverse(), ...f.pts.slice(1)], closed: false };
  }
  /* seeds：線圈中央截面上的 [橫向, 高度] 比例 */
  function fluxLines(st, p, view, seeds, max = 420) {
    const act = st.coils.map((c, i) => ({ c, i, w: p[i] * Math.sqrt(c.L) })).filter(o => Math.abs(o.w) > 1e-6);
    const all = act.flatMap(o => segments(o.c, o.w)), out = [];
    act.forEach(o => { const sg = view === 'total' ? all : segments(o.c, o.w);
      seeds.forEach(([a, z]) => { const q = toWorld(o.c, 0, a * R);
        out.push({ coil: o.i, ...line(sg, st.coils, [q[0], q[1], z * R], max) }); }); });
    return out;
  }

  /* 匯入資料一律檢查後重建，不直接採用外部內容 */
  /* 安培右手定則：回傳 N 極在 b 端 (+1) 或 a 端 (−1)；無電流為 0 */
  const pole = (c, p) => Math.sign(p) * c.wind;
  function sanitize(o) {
    const num = (v, lo, hi, d) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
    if (!o || !Array.isArray(o.coils)) throw new Error('格式不符');
    const ids = new Set(), st = { coils: [], wires: [], K: {}, mode: o.mode === 'manual' ? 'manual' : 'auto', src: { x: num(o.src && o.src.x, 80, 920, 500), y: num(o.src && o.src.y, 40, 600, 570) } };
    o.coils.slice(0, 12).forEach(c => { if (!c || !Number.isInteger(c.id) || c.id < 1 || c.id > 99 || ids.has(c.id)) return; ids.add(c.id);
      st.coils.push({ id: c.id, x: num(c.x, 40, 960, 500), y: num(c.y, 40, 600, 300), ang: ((Math.round(num(c.ang, -3600, 3600, 0)) % 360) + 360) % 360, wind: c.wind === -1 ? -1 : 1, L: num(c.L, 0.001, 1000, 1) }); });
    const ok = new Set(terminals(st));
    (Array.isArray(o.wires) ? o.wires : []).slice(0, 200).forEach(w => { if (w && ok.has(w.a) && ok.has(w.b)) addWire(st, w.a, w.b); });
    st.coils.forEach((c, i) => st.coils.slice(i + 1).forEach(d => { const k = pairKey(c.id, d.id), v = o.K && o.K[k]; if (typeof v === 'number') st.K[k] = num(v, 0, 1, 0); }));
    return st;
  }
  function addWire(st, a, b) {
    if (a === b || st.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return false;
    st.wires.push({ a, b }); return true;
  }
  root.Core = { LEN, R, LEAD, axis, toWorld, terminal, terminals, geomK, overlap, pole, coupled: (c, d) => Math.abs(geomK(c, d)) >= K_ZERO, pairK, pairKey, solve, field, segments, fluxLines, sanitize, addWire };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof globalThis !== 'undefined' ? globalThis : this);
