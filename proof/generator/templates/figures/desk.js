// The desk figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Desk: Max's desk on four legs, a window with the Chicago skyline behind it. Back row: a toy alpaca
 * (the story), a laptop (the projects) and a monitor (the skills), a lamp (light and dark). Front
 * row: a notebook (work history), a game controller, a football, a phone (contact), a camera (photography). Headphones sit on a
 * stand (music). In dark mode the city's windows light up and the lamp is on. The object under the pointer lifts and takes the
 * bright edge; the read-out names it. At rest the laptop is bright: the work comes first.
 */
const { Cam, circ, ringAt: _ra, facing, fit, prism, proj, rings, rrect, ringAt, open, poly, hull, run, seg, spring, stepS, solid, put, mk, pointer, register, disposer } = HL;

const DX = 200, DY = 120, LIFT = 18;

/** One part: a ring footprint (rounded rect or circle at a centre) standing from z0 to z1. */
const rect = (x0, y0, x1, y1, r, b, z0, z1) => ({ ring: rings(x0, y0, x1, y1, r, b), z0, z1, k: (x0 + x1) / 2 + (y0 + y1) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
function disc(cx, cy, R, b, z0, z1, n = 40) {
  const shift = (ring) => ring.map((q) => ({ u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }));
  return { ring: [shift(circ(R, n)), shift(circ(Math.max(0.4, R - b), n))], z0, z1, k: cx + cy, cx, cy };
}

/** A lens: a short cylinder lying along +y, facing the viewer. Written as two rings, as rule 09 allows. */
function lens(cx, cz, R, y0, y1) {
  const ring = (y, r) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; });
  return { custom: (P) => ({ sil: poly(hull(ring(y0, R).concat(ring(y1, R)).map((q) => P(...q)))), crease: poly(ring(y1, R - 1.2).map((q) => P(...q))) }), z0: cz - R, z1: cz + R, k: cx + y1, cx, cy: y1, lift: true };
}

/** A football lying on its side, long axis along x: the hull of its outline, with the laces as the crease. */
function ball(cx, cy, A, R) {
  const pts = [];
  for (let i = 0; i <= 24; i++) for (let j = 0; j < 16; j++) {
    const t = -1 + (2 * i) / 24, r = R * (1 - t * t), a = (j / 16) * Math.PI * 2;
    pts.push([cx + A * t, cy + r * Math.cos(a), R + r * Math.sin(a)]);
  }
  return { custom: (P) => ({ sil: poly(hull(pts.map((q) => P(...q)))), crease: open([-0.5, -0.25, 0, 0.25, 0.5].map((t) => P(cx + A * t, cy, R + R * (1 - t * t)))) + [-0.3, -0.15, 0, 0.15, 0.3].map((t) => seg(P(cx + A * t, cy - 1.4, R + R * (1 - t * t)), P(cx + A * t, cy + 1.4, R + R * (1 - t * t)))).join("") }), z0: 0, z1: 2 * R, k: cx + cy, cx, cy, lift: true };
}

const OBJECTS = [
  { name: "window", parts: [rect(12, -30, 164, -25, 2.5, 1, 26, 118)], lines: (P, h) => {
      const y = -25, sky = [[18, 30], [18, 46], [28, 46], [28, 58], [36, 58], [36, 40], [44, 40], [44, 70], [48, 76], [52, 70], [52, 52], [62, 52], [62, 88], [66, 88], [66, 96], [68, 96], [68, 88], [72, 88], [72, 96], [74, 96], [74, 88], [78, 88], [78, 48], [90, 48], [90, 62], [100, 62], [100, 44], [112, 44], [116, 74], [114, 74], [114, 80], [118, 80], [118, 74], [122, 44], [132, 44], [132, 56], [144, 56], [144, 38], [158, 38], [158, 30]];
      return open(sky.map(([x, z]) => P(x, y, z + h))) + seg(P(88, y, 30 + h), P(88, y, 114 + h));
    } },
  { name: "headphones", parts: [disc(190, 68, 7, 1, 0, 2), disc(190, 68, 1.3, 0.4, 2, 48), rect(185, 55, 195, 61, 2.5, 0.9, 24, 40), rect(185, 75, 195, 81, 2.5, 0.9, 24, 40)], lines: (P, h) => {
      const arc = (r) => open(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return P(190, 68 - r * Math.cos(a), 40 + (r + 2.5) * Math.sin(a) + h); }));
      return arc(10) + arc(8.5);
    } },
  { name: "controller", parts: [rect(63, 81, 99, 96, 6, 1.4, 0, 6), disc(69, 97, 5.5, 1.2, 0, 6), disc(93, 97, 5.5, 1.2, 0, 6), disc(71, 87, 2.6, 0.7, 6, 9), disc(85, 92, 2.6, 0.7, 6, 9)], lines: (P, h) => {
      const z = 6.2 + h, d = (x, y) => seg(P(x - 0.7, y, z), P(x + 0.7, y, z));
      return seg(P(74, 93, z), P(79, 93, z)) + seg(P(76.5, 90.5, z), P(76.5, 95.5, z)) + d(91, 85) + d(94, 87.5) + d(91, 90) + d(88, 87.5);
    } },
  { name: "football", parts: [ball(184, 98, 11, 6)] },
  { name: "lamp", parts: [disc(188, 30, 10, 1.4, 0, 3), disc(188, 30, 1.6, 0.4, 3, 50), disc(186, 32, 11, 1.6, 48, 58)] },
  { name: "projects", parts: [rect(64, 18, 112, 54, 3.5, 1.4, 0, 3), rect(64, 12, 112, 16, 2, 0.8, 3, 46)], lines: (P, h) => [12, 19, 26, 33, 40].map((z, i) => seg(P(70, 12, z + h), P(70 + [34, 22, 38, 16, 28][i], 12, z + h))).join("") },
  { name: "skills", parts: [rect(136, 16, 160, 32, 2, 0.8, 0, 2), rect(146, 18, 150, 22, 0.8, 0.4, 2, 20), rect(114, 12, 184, 16, 2, 0.8, 22, 98)], lines: (P, h) => [[124, 14], [133, 28], [142, 20], [151, 38], [160, 30], [169, 46]].map(([x, t]) => seg(P(x + 1, 12, 32 + h), P(x + 1, 12, 32 + t * 1.3 + h))).join("") },
  { name: "alpaca", parts: [
      rect(20, 31, 24, 35, 1.2, 0.5, 0, 13), rect(20, 42, 24, 46, 1.2, 0.5, 0, 13), rect(46, 31, 50, 35, 1.2, 0.5, 0, 13), rect(46, 42, 50, 46, 1.2, 0.5, 0, 13),
      rect(17, 29, 53, 48, 6, 1.6, 12, 26), rect(44, 34, 53, 43, 3, 1, 26, 46), rect(44, 34, 62, 43, 3.5, 1.2, 43, 51),
      rect(45, 35, 48, 38, 1, 0.4, 51, 56), rect(45, 39, 48, 42, 1, 0.4, 51, 56)] },
  { name: "notebook", parts: [rect(20, 80, 56, 106, 2, 0.9, 0, 4)], lines: (P, h) => seg(P(25, 80, 4.2 + h), P(25, 106, 4.2 + h)) + [87, 93, 99].map((y) => seg(P(30, y, 4.2 + h), P(51, y, 4.2 + h))).join("") },
  { name: "phone", parts: [rect(110, 82, 122, 106, 2.5, 1, 0, 2)] },
  { name: "camera", parts: [rect(140, 88, 168, 100, 2.5, 1, 0, 16), rect(144, 90, 152, 98, 1.5, 0.6, 16, 19), disc(162, 93, 2, 0.6, 16, 18), lens(154, 8, 5, 100, 105)] },
];

/** Lit windows in the towers, as short dashes. Shown in dark mode only (the page's CSS), so the city lights up at night. */
const TOWERS = [[29, 35, 58], [45, 51, 70], [53, 61, 52], [63, 77, 88], [79, 87, 48], [91, 99, 62], [101, 111, 44], [113, 121, 72], [123, 131, 44], [133, 143, 56]];
const LIT = TOWERS.flatMap(([x0, x1, top]) => {
  const out = [];
  for (let z = 33; z < top - 2; z += 4) for (let x = x0 + 0.8; x + 1.6 <= x1 - 0.6; x += 3) if (Math.round(x * 7 + z * 13) % 5 < 3) out.push([x, z]);
  return out;
});

/** The lamp's light, drawn in dark mode only: a cone from under the shade to a pool on the desk. */
function glow(P, h) {
  const at = (r, z) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [186 + r * Math.cos(a), 32 + r * Math.sin(a), z]; });
  const pool = at(17, 0.3), rim = at(10, 48 + h);
  return open(pool.map((q) => P(...q))) + [4, 12, 20, 28].map((i) => seg(P(...rim[i]), P(...pool[i]))).join("");
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(45, 0.5, 1.12);
  fit(C, [[-8, -8, -62], [DX + 8, DY + 8, -62], [DX + 8, -8, -62], [-8, DY + 8, -62], [12, -30, 118 + LIFT], [164, -30, 118 + LIFT], [51, 38, 56 + LIFT]], 200, 160);
  const P = proj(C), front = facing(C);

  const back = mk("g", {}, svg);
  const g = mk("g", {}, svg);
  // The desk: four legs (far ones first), then the top. The window sits behind it, in the object list.
  const legs = [[0, 0], [DX - 6, 0], [0, DY - 6], [DX - 6, DY - 6]].sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  const deskG = mk("g", {}, svg); svg.insertBefore(deskG, g);
  for (const [x, y] of legs) { const [lr, li] = rings(x, y, x + 6, y + 6, 1.8, 0.7); put(solid(deskG), prism(P, front, lr, li, -62, -6)); }
  const [pr, pi] = rings(-8, -8, DX + 8, DY + 8, 8, 2);
  put(solid(deskG), prism(P, front, pr, pi, -6, 0));

  // Objects back to front by footprint, parts back to front and bottom to top inside each.
  const objs = OBJECTS.map((o) => {
    const parts = o.parts.slice().sort((a, b) => a.z0 - b.z0 || a.k - b.k);
    const cx = parts.reduce((s, p) => s + p.k, 0) / parts.length;
    return { ...o, parts, depth: cx, sp: spring(0), drawn: NaN };
  }).sort((a, b) => a.depth - b.depth);
  objs.forEach((o) => {
    o.g = mk("g", {}, o.name === "window" ? back : g);
    o.els = o.parts.map(() => solid(o.g));
    if (o.lines) o.path = mk("path", { class: o.name === "headphones" ? "nf" : "nf lo" }, o.g);  // the headband is a part, not a detail
    if (o.name === "window") o.city = mk("path", { class: "city" }, o.g);
    if (o.name === "lamp") { o.glow = mk("path", { class: "glow" }, o.g); o.g.insertBefore(o.glow, o.g.firstChild); }
    const top = o.parts.reduce((m, p) => Math.max(m, p.z1), 0), n = o.parts.length;
    o.rest = P(o.parts.reduce((s, p) => s + p.cx, 0) / n, o.parts.reduce((s, p) => s + p.cy, 0) / n, top * 0.5);
  });

  function draw(o) {
    const h = o.sp.x;
    if (h === o.drawn) return;
    o.drawn = h;
    o.parts.forEach((p, i) => put(o.els[i], p.custom ? p.custom((x, y, z) => P(x, y, z + h)) : prism(P, front, p.ring[0], p.ring[1], p.z0 + h, p.z1 + h)));
    if (o.lines) o.path.setAttribute("d", o.lines(P, h));
    if (o.glow) o.glow.setAttribute("d", glow(P, h));
    if (o.city) o.city.setAttribute("d", LIT.map(([x, z]) => seg(P(x, -25, z + h), P(x + 1.6, -25, z + h))).join(""));
  }
  const B = register(stage, (dt) => { let m = false; for (const o of objs) { if (stepS(o.sp, dt)) m = true; draw(o); } return m; });
  bag.add(B.unregister);

  let act = "";
  function choose(name) {
    if (name === act) return;
    act = name;
    const lit = name || "projects";
    objs.forEach((o) => {
      o.sp.t = o.name === name ? lift : 0;
      o.els.forEach((e) => e.sil.classList.toggle("hi", o.name === lit));
    });
    read.textContent = name || "rest";
    B.wake();
  }
  choose(null);

  // Picks by each object's rest point on screen, never the pose on screen.
  function hit([x, y]) {
    let best = null, d0 = 46;
    for (const o of objs) { const d = Math.hypot(x - o.rest[0], y - o.rest[1]); if (d < d0) { d0 = d; best = o.name; } }
    return best;
  }
  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(null) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { lift = v; }, destroy: bag.dispose };
}

window.hairline({
  name: "desk",
  means: "My desk in Chicago: a toy alpaca, a laptop, a monitor, a lamp, headphones on a stand, a notebook, a game controller, a phone, a camera and a football. Point at one and it lifts.",
  rules: [1, 4, 5, 9],
  range: [7, 13, 18],
  tour: [[215, 150], [130, 150], [175, 215], null],
  mount,
});
}
