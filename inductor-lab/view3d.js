import * as THREE from '../lib/three.module.js';
/* 俯視時與 2D 畫面一致：螢幕 x→X、螢幕 y→Z、朝向觀看者→Y */
const S = 1 / 50, V = (x, y, z = 0) => new THREE.Vector3((x - 500) * S, z * S, (y - 320) * S);
export function create(box) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); box.appendChild(r.domElement); r.domElement.style.display = 'block';
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1.56, .1, 200); sc.add(new THREE.AmbientLight(0xffffff, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(5, 12, 7); sc.add(dl);
  let g = null, labs = [], mv = [], yaw = .35, pit = .75, dist = 14, ph = 0; const tgt = new THREE.Vector3();
  const mats = {}, mat = (c, o = 1) => mats[c + o] || (mats[c + o] = new THREE.MeshStandardMaterial({ color: c, roughness: .5, transparent: o < 1, opacity: o, depthWrite: o === 1 }));
  const sphere = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(.1, .3, 10), shared = new Set([sphere, cone]);
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); g.add(o); return o; };
  const tube = (p, c, w, n, o) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n, w, 8), mat(c, o));
  const ball = (p, s, c) => { const o = add(sphere, mat(c)); o.scale.setScalar(s); o.position.copy(p); return o; };
  function mover(pts, sign, gap, spd, geo, c, scale) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = cum[cum.length - 1], n = Math.max(1, Math.min(40, Math.round(T / gap)));
    for (let k = 0; k < n; k++) { const o = add(geo, mat(c)); o.scale.setScalar(scale); mv.push({ o, pts, cum, T, off: (k + .5) / n * T, v: spd * sign, turn: geo === cone }); } }
  const Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  function render() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const sz = r.getSize(new THREE.Vector2()); if (sz.x !== w || sz.y !== h) { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    cam.position.set(dist * Math.sin(yaw) * Math.cos(pit), dist * Math.sin(pit), dist * Math.cos(yaw) * Math.cos(pit)).add(tgt); cam.lookAt(tgt);
    mv.forEach(m => { const s = ((m.off + ph * m.v) % m.T + m.T) % m.T; let a = 0, b = m.cum.length - 1; while (b - a > 1) { const k = a + b >> 1; m.cum[k] <= s ? a = k : b = k; }
      m.o.position.copy(m.pts[a]).lerp(m.pts[b], (s - m.cum[a]) / (m.cum[b] - m.cum[a] || 1)); if (m.turn) { d.subVectors(m.pts[b], m.pts[a]).normalize(); m.o.quaternion.setFromUnitVectors(Y, d); } });
    r.render(sc, cam); labs.forEach(([e, p]) => { const v = p.clone().project(cam); e.style.transform = `translate(${(v.x + 1) * w / 2}px,${(1 - v.y) * h / 2}px) translate(-50%,-50%)`; });
  }
  function label(s, p, c) { const e = document.createElement('span'); e.className = 'lab'; e.textContent = s; e.style.color = c; box.appendChild(e); labs.push([e, p]); }
  function update(st, res, o) {
    if (g) { sc.remove(g); g.traverse(m => { if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose(); }); } labs.forEach(l => l[0].remove()); labs = []; mv = []; g = new THREE.Group(); sc.add(g);
    const C = Core, H = C.LEN / 2 - 3, RR = 30;
    st.coils.forEach((c, i) => {
      const w = c.wind, col = o.color(c), pts = [], at = (x, y, z) => { const q = C.toWorld(c, x, y); return V(q[0], q[1], z); };
      pts.push(at(-57, -C.LEAD * w, 0), at(-57, -(C.LEAD + RR) / 2 * w, 0));
      const N = 6.5, n = 260; for (let k = 0; k <= n; k++) { const t = k / n, a = w * (-Math.PI / 2 + t * N * 2 * Math.PI); pts.push(at(-H + 2 * H * t, RR * Math.sin(a), RR * Math.cos(a))); }
      pts.push(at(57, (C.LEAD + RR) / 2 * w, 0), at(57, C.LEAD * w, 0));
      tube(pts, col, .075, 520);
      const core = add(new THREE.CylinderGeometry(.46, .46, 2.7, 28), mat('#90a4ae', .3)), u = C.axis(c); core.position.copy(V(c.x, c.y)); core.quaternion.setFromUnitVectors(Y, new THREE.Vector3(u[0], 0, u[1]));
      if (o.cur && res.p[i]) mover(pts, Math.sign(res.p[i]), 1.5, 1.4, sphere, '#ff8f00', .12);
      if (o.dots) label('△', res.dot[i] === 'a' ? at(-77, -20 * w, 0) : at(77, 20 * w, 0), '#111111');
      if (o.poles && res.p[i]) { const x = C.pole(c, res.p[i]); ball(at(x * 78, 0, 0), .15, '#111111'); label('N', at(x * 98, 0, 0), '#c62828'); label('S', at(-x * 82, 0, 0), '#1565c0'); }
      if (o.pol && res.p[i]) [-1, 1].forEach(e => { const plus = (res.p[i] > 0) === (e < 0); label(plus ? '＋' : '－', at(e * 78, e * 50 * w, 8), plus ? '#c62828' : '#1565c0'); });
      label(o.nm(c), V(c.x, c.y, 58), col);
    });
    st.wires.forEach((w, i) => { const b = o.bez(w), p = []; for (let k = 0; k <= 30; k++) { const t = k / 30, q = o.bezAt(b, t); p.push(V(q[0], q[1], 0)); } tube(p, '#455a64', .05, 40); if (o.cur && res.wire[i]) mover(p, Math.sign(res.wire[i]), 1.8, 1.4, sphere, '#ff8f00', .12); });
    C.terminals(st).forEach(k => ball(V(...C.terminal(st, k).p), .12, k === 'S+' ? '#c62828' : k === 'S-' ? '#1565c0' : '#455a64'));
    const s = add(new THREE.BoxGeometry(2, .7, .9), mat('#eceff1')); s.position.copy(V(st.src.x, st.src.y)); label('電源', V(st.src.x, st.src.y, 40), '#263238'); label('＋', V(st.src.x - 50, st.src.y, 25), '#c62828'); label('－', V(st.src.x + 50, st.src.y, 25), '#1565c0');
    if (o.flux !== 'none' && res.status === 'ok') { const seeds = [0, 1, 2, 3, 4, 5].map(k => [.8 * Math.cos(k * Math.PI / 3), .8 * Math.sin(k * Math.PI / 3)]).concat([[-.25, 0], [.25, 0]]);
      C.fluxLines(st, res.p, o.flux, seeds, 420).forEach(l => { const p = l.pts.map(q => V(...q)), c = o.flux === 'total' ? '#d84315' : o.color(st.coils[l.coil]); if (p.length < 3) return;
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: .6 }))); mover(p, 1, 3.2, 1.6, cone, c, 1); }); }
    const xs = [...st.coils.map(c => c.x), st.src.x], ys = [...st.coils.map(c => c.y), st.src.y]; tgt.copy(V((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2)); render();
  }
  const turn = (x, y) => { yaw -= x; pit = Math.max(-1.5, Math.min(1.5, pit + y)); render(); }, zoom = k => { dist = Math.max(5, Math.min(45, dist * k)); render(); };
  const ps = new Map(); box.onpointerdown = e => { ps.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => { const p = ps.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY]; if (ps.size === 2) { const o = [...ps].find(([k]) => k !== e.pointerId)[1]; zoom(Math.hypot(p[0] - o[0], p[1] - o[1]) / (Math.hypot(q[0] - o[0], q[1] - o[1]) || 1)); } else turn((q[0] - p[0]) * .008, (q[1] - p[1]) * .008); ps.set(e.pointerId, q); };
  box.onpointerup = box.onpointercancel = e => ps.delete(e.pointerId);
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  box.onkeydown = e => { const k = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (k) { e.preventDefault(); turn(...k); } else if (e.key === '+' || e.key === '=') zoom(.9); else if (e.key === '-') zoom(1.1); };
  new ResizeObserver(render).observe(box);
  return { update, tick: t => { ph = t; render(); } };
}
