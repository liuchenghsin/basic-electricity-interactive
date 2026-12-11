// 共用：電荷繪製與電力線計算
const C = { pos:'#e53935', neg:'#29a8e0', line:'#1aa260', bg:'#fdfaf3', ink:'#263238' };

function drawCharge(ctx, x, y, q, r = 22) {
  const g = ctx.createRadialGradient(x - r*.35, y - r*.35, r*.15, x, y, r);
  if (q > 0) { g.addColorStop(0,'#ffb3a8'); g.addColorStop(1,'#c62828'); }
  else { g.addColorStop(0,'#c6f1ff'); g.addColorStop(1,'#0b84c4'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold ${r*1.1}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(q > 0 ? '+' : '−', x, y + 1);
}

function field(charges, x, y) {
  let ex = 0, ey = 0;
  for (const c of charges) {
    const dx = x - c.x, dy = y - c.y, r2 = dx*dx + dy*dy + 1, r = Math.sqrt(r2);
    ex += c.q * dx / (r2 * r); ey += c.q * dy / (r2 * r);
  }
  return [ex, ey];
}

// 從每個電荷出發積分電力線；回傳點陣列
function fieldLines(charges, n = 16, W = 2000, H = 2000) {
  const lines = [];
  const anyPos = charges.some(c => c.q > 0);
  for (const c of charges) {
    if (anyPos && c.q < 0) continue;          // 有正電荷就從正電荷出發
    const dir = c.q > 0 ? 1 : -1;
    const k = Math.round(n * Math.abs(c.q));
    for (let i = 0; i < k; i++) {
      const a = (i + .5) / k * Math.PI * 2;
      let x = c.x + Math.cos(a) * 24, y = c.y + Math.sin(a) * 24;
      const pts = [[x, y]];
      for (let s = 0; s < 900; s++) {
        const [ex, ey] = field(charges, x, y), m = Math.hypot(ex, ey) || 1;
        x += dir * ex / m * 4; y += dir * ey / m * 4;
        pts.push([x, y]);
        if (x < -60 || y < -60 || x > W + 60 || y > H + 60) break;
        if (charges.some(o => o !== c && Math.hypot(o.x - x, o.y - y) < 20)) break;
      }
      lines.push(dir > 0 ? pts : pts.reverse());
    }
  }
  return lines;
}

function drawLines(ctx, lines, prog = 1, color = C.line, width = 2.2) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  for (const L of lines) {
    const m = Math.max(2, Math.floor(L.length * prog));
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < m; i++) ctx.lineTo(L[i][0], L[i][1]);
    ctx.stroke();
    const j = Math.floor(m * .5);
    if (j > 2) arrowHead(ctx, L[j-2][0], L[j-2][1], L[j][0], L[j][1]);
  }
}

function arrowHead(ctx, x0, y0, x1, y1, s = 9) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - s*Math.cos(a - .45), y1 - s*Math.sin(a - .45));
  ctx.lineTo(x1 - s*Math.cos(a + .45), y1 - s*Math.sin(a + .45));
  ctx.closePath(); ctx.fill();
}

function arrow(ctx, x0, y0, x1, y1, color, w = 4) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  arrowHead(ctx, x0, y0, x1, y1, 10 + w);
}
