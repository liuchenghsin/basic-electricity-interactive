const $ = id => document.getElementById(id), svg = $('svg'), C = Core;
const COL = ['#d9822b', '#168a83', '#7356bf', '#c2447a', '#2f74c0', '#6b8e23', '#a0522d', '#607d8b', '#b8860b', '#3f51b5', '#00897b', '#ad1457'];
const sub = n => String(n).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]), nm = c => 'L' + sub(c.id), color = c => COL[(c.id - 1) % COL.length];
const f = v => { const a = Math.abs(v); return a < 1e-9 ? '0' : a >= 1e5 || a < 1e-3 ? v.toExponential(2) : String(+v.toPrecision(4)); };
const empty = () => ({ coils: [], wires: [], K: {}, mode: 'auto', src: { x: 500, y: 570 } });
let st = empty(), sel = null, pend = null, drag = null, res, hist = [], tab = 'free', freeState = null, quiz = null, score = [0, 0], show3 = false, v3d = null, movers = [];
let run = !matchMedia('(prefers-reduced-motion: reduce)').matches, phase = 0;
const byId = id => st.coils.find(c => c.id === id), locked = () => tab === 'quiz', hideAns = () => locked() && quiz && !quiz.done;
const snap = () => JSON.stringify(st);
function commit() { hist.push(snap()); if (hist.length > 60) hist.shift(); }
function saveLocal() { if (tab === 'free') try { localStorage.setItem('inductor-lab', snap()); } catch (e) { } }

/* ---------- 繪圖 ---------- */
const bez = w => { const A = C.terminal(st, w.a), B = C.terminal(st, w.b), d = Math.min(110, 25 + Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) * .3);
  return [A.p, [A.p[0] + A.n[0] * d, A.p[1] + A.n[1] * d], [B.p[0] + B.n[0] * d, B.p[1] + B.n[1] * d], B.p]; };
const bezAt = (b, t) => [0, 1].map(k => (1 - t) ** 3 * b[0][k] + 3 * t * (1 - t) ** 2 * b[1][k] + 3 * t * t * (1 - t) * b[2][k] + t ** 3 * b[3][k]);
const wireStr = w => { const b = bez(w); return `M${b[0]}C${b[1]} ${b[2]} ${b[3]}`; };
const chev = (x, y, a, s, fill) => `<path d="M${s} 0L${-s} ${-s * .8}L${-s * .4} 0L${-s} ${s * .8}Z" transform="translate(${x} ${y}) rotate(${a})" fill="${fill}"/>`;
function coilSvg(c, i) {
  const w = c.wind, col = color(c), n = 7, pitch = 16, x0 = -57, d = 8, h = 30, p = hideAns() ? 0 : res.p[i];
  let back = '', front = '', arr = '';
  for (let k = 0; k < n; k++) { const x = x0 + k * (114 - d) / (n - 1), nx = x0 + (k + 1) * (114 - d) / (n - 1);
    front += `M${x} ${-h * w}L${x + d} ${h * w}`; if (k < n - 1) back += `M${x + d} ${h * w}L${nx} ${-h * w}`;
    if (p && k % 2) arr += chev(x + d / 2, 0, (Math.sign(p) * w > 0 ? 90 : -90) - Math.sign(p) * 8, 6, '#263238'); }
  const la = [-57, -C.LEAD * w], lb = [57, C.LEAD * w], on = sel && sel.coil === c.id;
  const dt = res.dot[i] === 'a' ? [-77, -20 * w] : [77, 20 * w];
  const s = Math.sin(c.ang * Math.PI / 180), k = Math.cos(c.ang * Math.PI / 180), ly = 0;
  const hy = -84;
  return `<g class="coil" data-coil="${c.id}" tabindex="${locked() ? -1 : 0}" role="button" aria-label="電感 L${c.id}，角度 ${c.ang} 度" transform="translate(${c.x} ${c.y}) rotate(${c.ang})">
  <rect x="-66" y="-30" width="132" height="60" fill="transparent"/><path d="${back}" stroke="${col}" stroke-width="2" opacity=".3" stroke-dasharray="3 3"/>
  <rect x="-64" y="-23" width="128" height="46" rx="5" fill="#b0bec5" fill-opacity=".45" stroke="${on ? '#ffb300' : '#78909c'}" stroke-width="${on ? 3 : 1}"/>
  <path d="${front}M${la}V${-h * w}M${lb}V${h * w}" stroke="${col}" stroke-width="5" stroke-linecap="round" fill="none"/>${arr}
  ${$('dots').checked && !hideAns() ? `<path d="M0 -8L8 6H-8Z" transform="translate(${dt}) rotate(${-c.ang})" fill="#fff" stroke="#111" stroke-width="2"/>` : ''}
  ${$('poles').checked && p ? [1, -1].map(e => { const x = e * C.pole(c, p), n = e > 0; return `${n ? `<circle cx="${x * 78}" cy="0" r="7" fill="#111" stroke="#fff" stroke-width="1.5"/>` : ''}<g transform="translate(${x * (n ? 98 : 80)} 0) rotate(${-c.ang})"><text text-anchor="middle" dominant-baseline="central" font-size="19" font-weight="bold" fill="${n ? '#c62828' : '#1565c0'}" stroke="#fdfaf3" stroke-width="5" paint-order="stroke">${n ? 'N' : 'S'}</text></g>`; }).join('') : ''}
  ${$('pol').checked && p ? [[-78, -1], [78, 1]].map(([x, e]) => { const plus = (p > 0) === (e < 0); return `<g transform="translate(${x} ${e * 50 * w}) rotate(${-c.ang})"><text text-anchor="middle" dominant-baseline="central" font-size="22" font-weight="bold" fill="${plus ? '#c62828' : '#1565c0'}" stroke="#fdfaf3" stroke-width="4" paint-order="stroke">${plus ? '＋' : '－'}</text></g>`; }).join('') : ''}
  <g transform="translate(0 ${-46}) rotate(${-c.ang})"><text text-anchor="middle" dominant-baseline="central" font-size="19" font-weight="bold" fill="${col}" stroke="#fdfaf3" stroke-width="5" paint-order="stroke">${nm(c)}</text></g>
  ${on && !locked() ? `<path d="M0 -58V${hy}" stroke="#ffb300" stroke-width="2"/><circle data-rot="${c.id}" cx="0" cy="${hy}" r="11" fill="#ffb300" stroke="#fff" stroke-width="2" style="cursor:grab"/>` : ''}</g>`;
}
function srcSvg() { const s = st.src; return `<g class="src" data-src="1" transform="translate(${s.x} ${s.y})"><path d="M-50 0H-34M50 0H34" stroke="#263238" stroke-width="3"/><rect x="-34" y="-21" width="68" height="42" rx="8" fill="#fff" stroke="#263238" stroke-width="2"/><text text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="bold" fill="#263238">電源</text><text x="-50" y="-17" text-anchor="middle" font-size="20" font-weight="bold" fill="#c62828">＋</text><text x="50" y="-17" text-anchor="middle" font-size="20" font-weight="bold" fill="#1565c0">－</text></g>`; }
const termSvg = k => { const t = C.terminal(st, k).p, on = pend && pend.key === k, used = st.wires.some(w => w.a === k || w.b === k);
  return `<g class="term" data-term="${k}"><circle cx="${t[0]}" cy="${t[1]}" r="17" fill="transparent"/><circle cx="${t[0]}" cy="${t[1]}" r="${on ? 10 : 7}" fill="${on ? '#ffb300' : used ? '#455a64' : '#fff'}" stroke="#455a64" stroke-width="2.5"/></g>`; };
let lines = [];
function draw() {
  res = C.solve(st); movers = [];
  const showFlux = !hideAns() && res.status === 'ok' && $('flux').value !== 'none';
  lines = showFlux ? C.fluxLines(st, res.p, $('flux').value, drag ? [[-.8, 0], [.8, 0]] : [[-.85, 0], [-.5, 0], [-.2, 0], [.2, 0], [.5, 0], [.85, 0]], drag ? 260 : 600) : [];
  const fcol = l => $('flux').value === 'total' ? '#d84315' : color(st.coils[l.coil]);
  let h = '<g fill="none">' + lines.map(l => `<path d="M${l.pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" stroke="${fcol(l)}" stroke-width="1.8" opacity=".55"/>`).join('') + '</g>';
  const cur = !hideAns() && res.status === 'ok';
  h += st.wires.map((w, i) => { const d = wireStr(w), on = sel && sel.wire === i;
    return `<g class="wire" data-wire="${i}"><path d="${d}" stroke="transparent" stroke-width="18" fill="none"/><path d="${d}" stroke="${on ? '#ffb300' : '#455a64'}" stroke-width="${on ? 6 : 3.5}" fill="none"/></g>`; }).join('');
  h += st.coils.map(coilSvg).join('') + srcSvg();
  if (pend && pend.to) { const p = C.terminal(st, pend.key).p; h += `<path d="M${p}L${pend.to}" stroke="#ffb300" stroke-width="3" stroke-dasharray="7 5" pointer-events="none"/>`; }
  h += C.terminals(st).map(termSvg).join('') + '<g id="mv" pointer-events="none"></g>';
  const foc = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-coil]');
  svg.innerHTML = h; if (foc) { const e = svg.querySelector(`[data-coil="${foc.dataset.coil}"]`); if (e) e.focus({ preventScroll: true }); }
  let m = '';
  lines.forEach(l => { const cum = [0]; for (let i = 1; i < l.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]));
    const n = Math.max(2, Math.min(14, Math.round(cum[cum.length - 1] / 150))); for (let k = 0; k < n; k++) { movers.push({ l, cum, o: k / n }); m += chev(0, 0, 0, 7, fcol(l)); } });
  if (cur) st.wires.forEach((w, i) => { if (!res.wire[i]) return; const b = bez(w), L = Math.hypot(b[0][0] - b[3][0], b[0][1] - b[3][1]), n = Math.max(1, Math.min(6, Math.round(L / 90)));
    for (let k = 0; k < n; k++) { movers.push({ b, s: Math.sign(res.wire[i]), L: L + 40, o: (k + .5) / n }); m += chev(0, 0, 0, 7, '#e65100'); } });
  $('mv').innerHTML = m; movers.forEach((o, i) => o.e = $('mv').children[i]); place();
  if (show3 && v3d) v3d.update(st, res, { flux: hideAns() ? 'none' : $('flux').value, dots: $('dots').checked && !hideAns(), pol: $('pol').checked && !hideAns(), poles: $('poles').checked && !hideAns(), cur, color, nm, bez, bezAt });
}
function place() {
  movers.forEach(o => { let p, q;
    if (o.b) { let t = ((o.o + o.s * phase * 60 / o.L) % 1 + 1) % 1; p = bezAt(o.b, t); const e = .01 * o.s; q = bezAt(o.b, t + e); }
    else { const T = o.cum[o.cum.length - 1], s = (o.o * T + phase * 70) % T; let a = 0, b = o.cum.length - 1; while (b - a > 1) { const k = a + b >> 1; o.cum[k] <= s ? a = k : b = k; }
      const u = (s - o.cum[a]) / (o.cum[b] - o.cum[a] || 1), A = o.l.pts[a], B = o.l.pts[b]; p = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; q = [p[0] + B[0] - A[0], p[1] + B[1] - A[1]]; }
    o.e.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) rotate(${(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI).toFixed(1)})`); });
}
let last = 0; function loop(t) { if (run) { phase += Math.min(.05, (t - last) / 1000); if (show3) v3d && v3d.tick(phase); else place(); } last = t; requestAnimationFrame(loop); }
let queued = false; const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
function hint(s) { $('hint').textContent = s || (locked() ? '觀察擺法、繞向與接線後，在右側作答。' : pend ? '再點另一個端點完成接線，點空白處取消。' : !st.coils.length ? '按「＋ 電感器」開始，或載入範例。' : '拖曳線圈移動，從端點拖到另一個端點接線。'); }
function refresh() { draw(); panelSel(); panelRes(); hint(); $('undo').disabled = !hist.length; saveLocal(); }

/* ---------- 面板 ---------- */
function panelSel() {
  const e = $('selCard'), c = sel && byId(sel.coil); e.hidden = locked();
  if (sel && sel.wire != null) { e.innerHTML = '<h2>已選取導線</h2><button id="del">刪除導線</button>'; $('del').onclick = remove; return; }
  if (!c) { e.innerHTML = '<h2>電感器設定</h2><small>點選一個電感器，可調整電感量、角度與繞向。</small>'; return; }
  e.innerHTML = `<h2 style="color:${color(c)}">${nm(c)} 設定</h2><div class="row"><label>電感量 <input type="number" id="pL" min="0.001" max="1000" step="any" value="${c.L}"> H</label></div>
  <label>擺放角度 <span id="pAv">${c.ang}</span>°<input type="range" id="pA" min="0" max="345" step="15" value="${c.ang}"></label>
  <div class="row"><button id="pW">改變繞向</button><span class="mut">目前：${c.wind > 0 ? '繞向 A' : '繞向 B'}</span></div><div class="row"><button id="pF">轉 180°</button><button id="pD">複製</button><button id="del">刪除</button></div>`;
  $('pL').onchange = () => { const v = +$('pL').value; if (!(v >= .001 && v <= 1000)) { $('pL').value = c.L; hint('電感量請輸入 0.001 到 1000 之間的數值。'); return; } commit(); c.L = v; refresh(); };
  let first = true; $('pA').oninput = () => { if (first) { commit(); first = false; } c.ang = +$('pA').value; $('pAv').textContent = c.ang; draw(); panelRes(); }; $('pA').onchange = refresh;
  $('pW').onclick = () => { commit(); c.wind *= -1; refresh(); }; $('pF').onclick = () => { commit(); c.ang = (c.ang + 180) % 360; refresh(); };
  $('pD').onclick = () => addCoil(c); $('del').onclick = remove;
}
function formula() {
  const a = res.active, cs = st.coils, L = i => nm(cs[i]), prs = res.pairs.filter(q => q.eff && q.M > 1e-9);
  const M = q => 'M' + sub(cs[q.i].id) + (cs[q.i].id > 9 || cs[q.j].id > 9 ? ',' : '') + sub(cs[q.j].id), sg = q => q.eff > 0 ? ' + ' : ' − ';
  if (res.kind === 'single') return `L<sub>T</sub> = ${L(a[0])} = ${f(res.LT)} H`;
  if (res.kind === 'series') return `<b>串聯</b><br>L<sub>T</sub> = ${a.map(L).join(' + ')}${prs.map(q => sg(q) + '2' + M(q)).join('')}<br>= ${a.map(i => f(cs[i].L)).join(' + ')}${prs.map(q => sg(q) + '2(' + f(q.M) + ')').join('')}<br>= <b>${f(res.LT)} H</b>`;
  if (res.kind === 'parallel') { const cp = res.pairs.filter(q => q.M > 1e-9 && a.includes(q.i) && a.includes(q.j));
    if (!cp.length && a.length === cs.length) return `<b>並聯（無互感）</b><br>1/L<sub>T</sub> = ${a.map(i => '1/' + L(i)).join(' + ')}<br>= ${a.map(i => '1/' + f(cs[i].L)).join(' + ')}<br>L<sub>T</sub> = <b>${f(res.LT)} H</b>`;
    if (a.length === 2 && cs.length === 2) { const q = cp[0], aid = q.K * res.orient[q.i] * res.orient[q.j] > 0, l1 = cs[q.i].L, l2 = cs[q.j].L, s = aid ? '−' : '+';
      return `<b>並聯${aid ? '互助' : '互消'}</b><br>L<sub>T</sub> = (${L(q.i)}${L(q.j)} − M²) / (${L(q.i)} + ${L(q.j)} ${s} 2M)<br>= (${f(l1)}×${f(l2)} − ${f(q.M)}²) / (${f(l1)} + ${f(l2)} ${s} 2×${f(q.M)})<br>= <b>${f(res.LT)} H</b>`; } }
  return `<b>${res.kind === 'parallel' ? '並聯（多個互感）' : '混聯或含感應迴路'}</b><br>由各迴路電壓方程式聯立求解：<br>v = Σ(L·Δi/Δt ± M·Δi/Δt)<br>L<sub>T</sub> = v ÷ (Δi總/Δt) = <b>${f(res.LT)} H</b>`;
}
function panelRes() {
  const e = $('resCard'); e.hidden = hideAns(); if (hideAns()) return;
  const cs = st.coils, bad = { overlap: '線圈重疊：' + (res.over || []).map(q => nm(cs[q.i]) + '、' + nm(cs[q.j])).join('；') + '。請移開後再觀察。', open: '電路尚未形成迴路，沒有電流。請從電源＋經過電感器接回電源－。', short: '電源＋與－被導線直接相連，形成短路。', bad: st.mode === 'manual' ? '這組 K 值在實體上無法同時成立（儲能會變成負值），請調低部分 K 值。' : '線圈過於密集，超出估算模型的範圍，請拉開距離。', singular: '此組合的總電感趨近 0 或無法求解，請調整 K 值或接線。' };
  let h = '<h2>總電感與算式</h2>';
  if (!cs.length) h += '<small>放入電感器並接線後，這裡會顯示計算過程。</small>';
  else h += res.status === 'ok' ? `<div class="big">L<sub>T</sub> = ${f(res.LT)} H</div><div class="formula">${formula()}</div>` : `<div class="msg ${res.status === 'open' ? '' : 'bad'}">${bad[res.status]}</div>`;
  if (cs.length > 1) {
    h += `<div class="row"><label>K 值 <select id="mode" ${locked() ? 'disabled' : ''}><option value="auto">自動估算</option><option value="manual">手動輸入</option></select></label></div><div class="scroll"><table><tr><th>線圈對</th><th>K</th><th>M (H)</th><th>關係</th></tr>`;
    res.pairs.forEach((q, n) => { const g = C.coupled(cs[q.i], cs[q.j]), k = Math.abs(q.K);
      h += `<tr><td>${nm(cs[q.i])}、${nm(cs[q.j])}</td><td>${st.mode === 'manual' && g && !locked() ? `<input type="number" data-k="${n}" min="0" max="1" step="0.05" value="${+k.toFixed(4)}" style="width:74px" aria-label="K 值">` : f(+k.toFixed(4))}</td><td>${f(q.M)}</td><td>${!q.K ? '<span class="mut">無互感</span>' : res.status !== 'ok' ? '－' : q.eff > 0 ? '<span class="ok">互助</span>' : q.eff < 0 ? '<span class="no">互消</span>' : '<span class="mut">無電流</span>'}</td></tr>`; });
    h += '</table></div>';
    if (res.conflicts.length && $('dots').checked) h += `<div class="msg">一組同名端記號無法同時表示所有線圈對，下列線圈對請看表格判斷：${res.conflicts.map(([i, j]) => nm(cs[i]) + '、' + nm(cs[j])).join('；')}。</div>`;
  }
  if (res.status === 'ok' && res.kind !== 'series' && res.kind !== 'single') h += `<h2 style="margin-top:12px">電流分配</h2><div class="scroll"><table><tr><th>線圈</th><th>占總電流</th></tr>${cs.map((c, i) => `<tr><td>${nm(c)}</td><td>${f(+(Math.abs(res.p[i]) * 100).toFixed(1))}%</td></tr>`).join('')}</table></div><small>比例可能超過 100%，因為互感會使某些支路的電流反向。</small>`;
  e.innerHTML = h;
  if ($('mode')) { $('mode').value = st.mode; $('mode').onchange = () => { commit(); st.mode = $('mode').value; if (st.mode === 'manual') st.coils.forEach((c, i) => st.coils.slice(i + 1).forEach(d => { const k = C.pairKey(c.id, d.id); if (st.K[k] == null) st.K[k] = +Math.abs(C.geomK(c, d)).toFixed(2); })); refresh(); }; }
  e.querySelectorAll('[data-k]').forEach(x => x.onchange = () => { const q = res.pairs[x.dataset.k], v = parseFloat(x.value); if (!(v >= 0 && v <= 1)) { refresh(); hint('K 值必須在 0 到 1 之間。'); return; } commit(); st.K[C.pairKey(cs[q.i].id, cs[q.j].id)] = v; refresh(); });
}

/* ---------- 編輯 ---------- */
function addCoil(copy) {
  if (st.coils.length >= 12) { hint('最多可放 12 個電感器。'); return; }
  let id = 1; while (byId(id)) id++;
  let x = 180, y = 120;
  outer: for (y of [120, 270, 420]) for (x of [180, 360, 540, 720, 880]) if (!st.coils.some(c => Math.hypot(c.x - x, c.y - y) < 130)) break outer;
  commit(); Object.keys(st.K).forEach(k => { if (k.split('-').includes(String(id))) delete st.K[k]; });
  const c = { id, x, y, ang: copy ? copy.ang : 0, wind: copy ? copy.wind : 1, L: copy ? copy.L : 4 };
  if (st.mode === 'manual') st.coils.forEach(d => st.K[C.pairKey(d.id, id)] = +Math.abs(C.geomK(c, d)).toFixed(2));
  st.coils.push(c); sel = { coil: id }; refresh();
}
function remove() {
  if (!sel || locked()) return; commit();
  if (sel.wire != null) st.wires.splice(sel.wire, 1);
  else { const id = sel.coil; st.coils = st.coils.filter(c => c.id !== id); st.wires = st.wires.filter(w => parseInt(w.a) !== id && parseInt(w.b) !== id); Object.keys(st.K).forEach(k => { if (k.split('-').includes(String(id))) delete st.K[k]; }); }
  sel = null; pend = null; refresh();
}
function wireAll(series) {
  if (!st.coils.length) return hint('請先放入電感器。'); commit(); st.wires = [];
  if (series) { let p = 'S+'; st.coils.forEach(c => { C.addWire(st, p, c.id + 'a'); p = c.id + 'b'; }); C.addWire(st, p, 'S-'); }
  else st.coils.forEach((c, i) => { const q = st.coils[i - 1]; C.addWire(st, q ? q.id + 'a' : 'S+', c.id + 'a'); C.addWire(st, q ? q.id + 'b' : 'S-', c.id + 'b'); });
  sel = pend = null; refresh();
}
const pos = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
const nearTerm = p => { let b = null, d = 24; C.terminals(st).forEach(k => { const t = C.terminal(st, k).p, r = Math.hypot(t[0] - p[0], t[1] - p[1]); if (r < d) { d = r; b = k; } }); return b; };
function join(a, b) { const s = snap(); if (C.addWire(st, a, b)) { hist.push(s); pend = null; sel = null; refresh(); } else { pend = null; refresh(); hint('這兩個端點已經接好了。'); } }
svg.addEventListener('pointerdown', e => {
  if (locked() || e.button) return; const p = pos(e), t = e.target, tm = t.closest('[data-term]'), rot = t.closest('[data-rot]'), co = t.closest('[data-coil]'), wi = t.closest('[data-wire]');
  e.preventDefault(); svg.setPointerCapture(e.pointerId);
  if (rot) { drag = { rot: byId(+rot.dataset.rot), s: snap() }; return; }
  if (tm) { const k = tm.dataset.term; if (pend && pend.key !== k) return join(pend.key, k); if (pend) { pend = null; return refresh(); } pend = { key: k, down: true }; sel = null; return refresh(); }
  pend = null;
  if (co) { const c = byId(+co.dataset.coil); sel = { coil: c.id }; drag = { o: c, dx: c.x - p[0], dy: c.y - p[1], s: snap() }; refresh(); const n = svg.querySelector(`[data-coil="${c.id}"]`); n && n.focus({ preventScroll: true }); return; }
  if (t.closest('[data-src]')) { sel = null; drag = { o: st.src, dx: st.src.x - p[0], dy: st.src.y - p[1], s: snap() }; return refresh(); }
  sel = wi ? { wire: +wi.dataset.wire } : null; refresh();
});
svg.addEventListener('pointermove', e => {
  const p = pos(e);
  if (pend) { pend.to = p; return later(); }
  if (!drag) return; drag.moved = true;
  if (drag.rot) { const c = drag.rot; c.ang = ((Math.round((Math.atan2(p[1] - c.y, p[0] - c.x) * 180 / Math.PI + 90) / 15) * 15) % 360 + 360) % 360; }
  else { drag.o.x = Math.max(80, Math.min(920, Math.round((p[0] + drag.dx) / 10) * 10)); drag.o.y = Math.max(50, Math.min(600, Math.round((p[1] + drag.dy) / 10) * 10)); }
  later();
});
const up = e => {
  if (pend && pend.down) { pend.down = false; const k = e.type === 'pointerup' && nearTerm(pos(e)); if (k && k !== pend.key) return join(pend.key, k); if (k !== pend.key) pend = null; refresh(); }
  if (drag) { const d = drag; drag = null; if (d.moved && d.s !== snap()) hist.push(d.s); refresh(); }
};
svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || show3 || locked()) return;
  if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); return undo(); } if (e.metaKey || e.ctrlKey || e.altKey) return;
  const fc = e.target.closest && e.target.closest('[data-coil]'); if (fc) sel = { coil: +fc.dataset.coil };
  if (e.key === 'Escape') { pend = sel = null; return refresh(); } if (!sel) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return remove(); }
  const c = byId(sel.coil); if (!c) return; const k = e.key.toLowerCase(), mv = { arrowleft: [-10, 0], arrowright: [10, 0], arrowup: [0, -10], arrowdown: [0, 10] }[k];
  if (!mv && k !== 'r' && k !== 'w') return; e.preventDefault(); commit();
  if (mv) { c.x = Math.max(80, Math.min(920, c.x + mv[0])); c.y = Math.max(50, Math.min(600, c.y + mv[1])); } else if (k === 'r') c.ang = (c.ang + 15) % 360; else c.wind *= -1; refresh();
});
function undo() { if (!hist.length) return; st = JSON.parse(hist.pop()); sel = pend = null; refresh(); }

/* ---------- 範例 ---------- */
const mk = (cs, w, mode = 'manual', K = { '1-2': .5 }) => ({ coils: cs.map((c, i) => ({ id: i + 1, x: 500, y: 300, ang: 0, wind: 1, L: [4, 9, 4][i], ...c })), wires: w.map(([a, b]) => ({ a, b })), K, mode, src: { x: 500, y: 570 } });
const CO = [{ x: 400 }, { x: 600 }], PA = [{ y: 190 }, { y: 330 }], FW = [['S+', '1a'], ['1b', '2a'], ['2b', 'S-']], RV = [['S+', '1a'], ['1b', '2b'], ['2a', 'S-']];
const EX = [['同軸串聯互助（19 H）', () => mk(CO, FW)], ['同軸串聯互消（7 H）', () => mk(CO, RV)], ['並排串聯互消（7 H）', () => mk(PA, FW)], ['並排串聯互助（19 H）', () => mk(PA, RV)],
['互相垂直，無互感（13 H）', () => mk([{ x: 380 }, { x: 600, ang: 90 }], FW)], ['同軸並聯互助', () => mk(CO, [['S+', '1a'], ['1a', '2a'], ['1b', '2b'], ['2b', 'S-']])],
['三個線圈串聯（自動估算）', () => mk([{ x: 300 }, { x: 500 }, { x: 700 }], [['S+', '1a'], ['1b', '2a'], ['2b', '3b'], ['3a', 'S-']], 'auto', {})]];
$('example').innerHTML += EX.map((x, i) => `<option value="${i}">${x[0]}</option>`).join('');
$('example').onchange = () => { const v = $('example').value; $('example').value = ''; if (v === '') return; commit(); st = EX[v][1](); sel = pend = null; refresh(); };

/* ---------- 練習題 ---------- */
const pick = a => a[Math.floor(Math.random() * a.length)];
function newQuiz() {
  const [L1, L2, K] = pick([[4, 9, .5], [1, 4, .5], [2, 8, .5], [4, 16, .25], [9, 16, .5], [3, 12, .5], [5, 20, .4], [4, 4, .25]]), par = Math.random() < .5;
  st = mk((par ? PA : CO).map((c, i) => ({ ...c, L: [L1, L2][i], wind: pick([1, -1]) })), [], 'manual', { '1-2': K });
  const a = pick(['a', 'b']), b = pick(['a', 'b']), o = s => s === 'a' ? 'b' : 'a'; [['S+', '1' + a], ['1' + o(a), '2' + b], ['2' + o(b), 'S-']].forEach(w => C.addWire(st, ...w));
  const r = C.solve(st); quiz = { K, aid: r.pairs[0].eff > 0, LT: r.LT, M: r.pairs[0].M, par, done: false }; sel = pend = null; quizPanel(); refresh();
}
function quizPanel() {
  const q = quiz, [a, b] = st.coils, e = $('quizCard');
  e.innerHTML = `<h2>判斷互助或互消</h2><p style="line-height:1.7">兩線圈${q.par ? '平行並排' : '同軸排列'}並串聯，L₁ = ${a.L} H、L₂ = ${b.L} H、K = ${q.K}。電流由電源＋流出，請依繞向判斷關係並求總電感。</p>
  <div class="row"><label><input type="radio" name="rel" value="1"> 互助</label><label><input type="radio" name="rel" value="0"> 互消</label></div><div class="row"><label>L<sub>T</sub> = <input type="number" id="ansL" step="any"> H</label></div>
  <div class="row"><button class="pri" id="chk">對答案</button><button id="nxt">下一題</button><span>答對 ${score[0]}／${score[1]} 題</span></div><div id="qm" aria-live="polite"></div>`;
  $('nxt').onclick = newQuiz;
  $('chk').onclick = () => { const r = e.querySelector('[name=rel]:checked'), v = $('ansL').value; if (!r || v === '') { $('qm').innerHTML = '<div class="msg">請選擇互助或互消，並填入總電感。</div>'; return; }
    const okR = (r.value === '1') === q.aid, okL = Math.abs(+v - q.LT) < .011 * q.LT; q.done = true; score[1]++; if (okR && okL) score[0]++; quizPanel();
    e.querySelector(`[name=rel][value="${r.value}"]`).checked = true; $('ansL').value = v; e.querySelectorAll('input,#chk').forEach(x => x.disabled = true);
    $('qm').innerHTML = `<p>關係：<span class="${okR ? 'ok' : 'no'}">${okR ? '正確' : '不正確'}</span>　總電感：<span class="${okL ? 'ok' : 'no'}">${okL ? '正確' : '不正確'}</span></p><div class="formula">M = ${q.K}√(${a.L}×${b.L}) = ${f(q.M)} H<br>${q.aid ? '互助' : '互消'}：L<sub>T</sub> = ${a.L} + ${b.L} ${q.aid ? '+' : '−'} 2(${f(q.M)}) = <b>${f(q.LT)} H</b></div><p>${q.par ? '並排時，一個線圈的磁通從外側繞回，穿過另一個線圈時方向相反。' : '同軸時，一個線圈的磁通會沿原方向穿過另一個線圈。'}畫面已顯示磁力線，可切換 3D 觀察。</p>`; refresh(); };
}
function setTab(t) {
  if (t === tab) return; if (t === 'quiz') { saveLocal(); freeState = { st, hist }; hist = []; tab = t; newQuiz(); } else { tab = t; st = freeState.st; hist = freeState.hist; quiz = null; sel = pend = null; refresh(); }
  $('tabFree').classList.toggle('on', t === 'free'); $('tabQuiz').classList.toggle('on', t === 'quiz'); $('quizCard').hidden = t !== 'quiz'; $('editBar').hidden = $('shareCard').hidden = t === 'quiz';
}

/* ---------- 儲存與分享 ---------- */
const enc = () => btoa(snap()).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec = s => C.sanitize(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
$('link').onclick = async () => { const u = location.href.split('#')[0] + '#c=' + enc(); $('linkBox').hidden = false; $('linkText').value = u; $('linkText').select(); try { await navigator.clipboard.writeText(u); $('shareMsg').textContent = '已複製連結，開啟後會看到相同的電路。'; } catch (e) { $('shareMsg').textContent = '無法自動複製，請手動複製上方連結。'; } };
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })); a.download = '電感電路.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); $('shareMsg').textContent = '已下載電感電路.json。'; };
$('load').onclick = () => $('file').click();
$('file').onchange = async () => { const x = $('file').files[0]; $('file').value = ''; if (!x) return; try { const s = C.sanitize(JSON.parse(await x.text())); commit(); st = s; sel = pend = null; refresh(); $('shareMsg').textContent = '已開啟檔案。'; } catch (e) { $('shareMsg').textContent = '無法開啟：這不是電感實驗室的檔案。'; } };
function fromHash() { const m = location.hash.match(/^#c=(.+)$/); if (!m) return false; try { st = dec(m[1]); history.replaceState(null, '', location.pathname + location.search); return true; } catch (e) { $('shareMsg').textContent = '分享連結不完整，無法載入。'; return false; } }
addEventListener('hashchange', () => { if (!location.hash.startsWith('#c=')) return; if (tab === 'quiz') setTab('free'); commit(); if (fromHash()) { sel = pend = null; refresh(); } });

/* ---------- 控制 ---------- */
$('add').onclick = () => { if (show3) setView(false); addCoil(); }; $('autoS').onclick = () => wireAll(true); $('autoP').onclick = () => wireAll(false); $('undo').onclick = undo;
$('clearW').onclick = () => { if (!st.wires.length) return; commit(); st.wires = []; sel = pend = null; refresh(); };
$('clearA').onclick = () => { if (!st.coils.length) return; commit(); st = empty(); sel = pend = null; refresh(); hint('已全部清除，按「復原」可以還原。'); };
$('flux').onchange = draw; $('dots').onchange = $('poles').onchange = $('pol').onchange = refresh;
const playText = () => $('play').textContent = run ? '暫停動畫' : '播放動畫'; $('play').onclick = () => { run = !run; playText(); };
async function setView(on) {
  if (on && !v3d) { try { v3d = (await import('./view3d.js')).create($('three')); } catch (e) { hint(location.protocol === 'file:' ? '3D 檢視需透過網站開啟，直接開啟檔案時請使用 2D。' : '這個瀏覽器無法顯示 3D，請使用 2D。'); return; } }
  show3 = on; pend = null; $('three').hidden = !on; svg.style.visibility = on ? 'hidden' : ''; $('v2').classList.toggle('on', !on); $('v3').classList.toggle('on', on); refresh(); if (on) hint('拖曳旋轉視角，滾輪或雙指縮放。要移動或接線請回到 2D 編輯。');
}
$('v2').onclick = () => setView(false); $('v3').onclick = () => setView(true); $('tabFree').onclick = () => setTab('free'); $('tabQuiz').onclick = () => setTab('quiz');
if (!fromHash()) { let s = null; try { s = localStorage.getItem('inductor-lab'); } catch (e) { } try { st = s ? C.sanitize(JSON.parse(s)) : EX[0][1](); } catch (e) { st = EX[0][1](); } }
playText(); refresh(); requestAnimationFrame(loop);
