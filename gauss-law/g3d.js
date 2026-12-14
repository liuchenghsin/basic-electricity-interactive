// 簡易 3D：弱透視投影、線框曲面、3D 電力線與穿越點（高斯定律動畫與互動共用）
const G3 = {
  cam: { yaw: 0.6, pitch: 0.35, s: 1, cx: 640, cy: 380, f: 900 },
  proj(p) { const c = this.cam, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    let x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy, y = p[1];
    const y2 = y * cp - z * sp, z2 = y * sp + z * cp; const k = c.f / (c.f + z2);
    return [c.cx + x * k * c.s, c.cy - y2 * k * c.s, z2, k]; },
  fib(n) { const out = []; const g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = g * i; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return out; },
  // 曲面：type sphere/cube/ellipsoid，size a，中心 c；f<0 在內
  inside(S, p) { const d = [p[0] - S.c[0], p[1] - S.c[1], p[2] - S.c[2]];
    if (S.type === 'cube') return Math.max(Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2])) - S.a;
    if (S.type === 'ellipsoid') return Math.sqrt((d[0] / (S.a * 1.45)) ** 2 + (d[1] / (S.a * .75)) ** 2 + (d[2] / S.a) ** 2) * S.a - S.a;
    return Math.hypot(...d) - S.a; },
  field(cs, p) { let e = [0, 0, 0]; for (const c of cs) { const d = [p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]], r2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1, r = Math.sqrt(r2), k = c.q / (r2 * r); e[0] += d[0] * k; e[1] += d[1] * k; e[2] += d[2] * k; } return e; },
  // 電力線：每單位電荷 n 條
  lines(cs, n = 24, R = 420) { const out = [], anyPos = cs.some(c => c.q > 0);
    for (const c of cs) { if (anyPos ? c.q <= 0 : c.q >= 0) continue; const dir = c.q > 0 ? 1 : -1, m = Math.round(n * Math.abs(c.q));
      for (const u of this.fib(m)) { let p = [c.p[0] + u[0] * 14, c.p[1] + u[1] * 14, c.p[2] + u[2] * 14]; const pts = [p.slice()];
        for (let s = 0; s < 260; s++) { const e = this.field(cs, p), l = Math.hypot(...e) || 1; p = [p[0] + dir * e[0] / l * 5, p[1] + dir * e[1] / l * 5, p[2] + dir * e[2] / l * 5]; pts.push(p.slice());
          if (Math.hypot(...p) > R) break; if (cs.some(o => o !== c && o.q * c.q < 0 && Math.hypot(p[0] - o.p[0], p[1] - o.p[1], p[2] - o.p[2]) < 12)) break; }
        out.push(dir > 0 ? pts : pts.reverse()); } }
    return out; },
  crossings(lines, S) { const out = [], inn = [];
    for (const L of lines) for (let i = 1; i < L.length; i++) { const a = this.inside(S, L[i - 1]), b = this.inside(S, L[i]);
      if (a < 0 && b >= 0) out.push(L[i]); else if (a >= 0 && b < 0) inn.push(L[i]); }
    return { out, inn }; },
  drawLines(ctx, lines, color = '26,162,96', prog = 1, w = 2) {
    for (const L of lines) { const m = Math.max(2, Math.floor(L.length * prog)); let prev = this.proj(L[0]);
      for (let i = 1; i < m; i++) { const q = this.proj(L[i]); const a = Math.max(.15, Math.min(.9, .55 - q[2] / 700));
        ctx.strokeStyle = `rgba(${color},${a})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q; } } },
  dots(ctx, pts, color, r = 5) { for (const p of pts) { const q = this.proj(p); ctx.fillStyle = color; ctx.globalAlpha = q[2] > 0 ? .45 : 1; ctx.beginPath(); ctx.arc(q[0], q[1], r * q[3], 0, 7); ctx.fill(); } ctx.globalAlpha = 1; },
  // 線框曲面
  surface(ctx, S, color = '30,136,229', fill = .08) {
    const pts = (u, v) => { const th = u * Math.PI * 2, ph = v * Math.PI; let p;
      if (S.type === 'cube') return null;
      const sx = S.type === 'ellipsoid' ? 1.45 : 1, sy = S.type === 'ellipsoid' ? .75 : 1;
      return [S.c[0] + S.a * sx * Math.sin(ph) * Math.cos(th), S.c[1] + S.a * sy * Math.cos(ph), S.c[2] + S.a * Math.sin(ph) * Math.sin(th)]; };
    const seg = (a, b) => { const p = this.proj(a), q = this.proj(b), al = Math.max(.12, Math.min(.85, .5 - (p[2] + q[2]) / 1200)); ctx.strokeStyle = `rgba(${color},${al})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    ctx.lineWidth = 1.6;
    if (S.type === 'cube') { const a = S.a, c = S.c, V = []; for (const x of [-a, a]) for (const y of [-a, a]) for (const z of [-a, a]) V.push([c[0] + x, c[1] + y, c[2] + z]);
      const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
      const P = V.map(v => this.proj(v)); ctx.fillStyle = `rgba(${color},${fill})`; const hull = [0,1,3,2]; ctx.beginPath(); [0,4,5,7,3,2].forEach((i, k) => k ? ctx.lineTo(P[i][0], P[i][1]) : ctx.moveTo(P[i][0], P[i][1])); ctx.fill();
      ctx.lineWidth = 2.2; for (const [i, j] of E) seg(V[i], V[j]); return; }
    const c = this.proj(S.c); ctx.fillStyle = `rgba(${color},${fill})`; ctx.beginPath(); ctx.ellipse(c[0], c[1], S.a * c[3] * (S.type === 'ellipsoid' ? 1.45 : 1) * this.cam.s, S.a * c[3] * this.cam.s * (S.type === 'ellipsoid' ? .85 : 1), 0, 0, 7); ctx.fill();
    for (let i = 1; i < 8; i++) for (let j = 0; j < 36; j++) seg(pts(j / 36, i / 8), pts((j + 1) / 36, i / 8));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 24; j++) seg(pts(i / 8, j / 24), pts(i / 8, (j + 1) / 24));
  },
  charge(ctx, p, q, r = 16) { const s = this.proj(p); drawCharge(ctx, s[0], s[1], q, r * s[3] * this.cam.s); return s; }
};
