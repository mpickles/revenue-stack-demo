// The desk figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Desk: Max's real desk, redrawn from a photo of it. A window with the Chicago skyline behind, a sill under it holding the
 * camera (photography). On the desk: the laptop on the left
 * (projects), a big monitor on a stand (skills), a mechanical keyboard and mouse, a game controller, a football (fantasy football), a toy alpaca
 * (the story), a notebook (work history) and a phone (contact). A clamp lamp reaches over it all with a light bar; headphones hang on its arm (music). In dark mode
 * the lamp is on and the city's windows light up. The object under the pointer lifts and takes the bright edge; the read-out
 * names it. At rest the laptop is bright: the work comes first.
 */
const { Cam, circ, facing, fit, prism, proj, rings, open, poly, hull, run, seg, spring, stepS, solid, put, mk, pointer, register, disposer } = HL;

const DX = 200, DY = 120, LIFT = 18, SILL = 21;

/** One part: a ring footprint (rounded rect or circle at a centre) standing from z0 to z1. */
const rect = (x0, y0, x1, y1, r, b, z0, z1) => ({ ring: rings(x0, y0, x1, y1, r, b), z0, z1, k: (x0 + x1) / 2 + (y0 + y1) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
function disc(cx, cy, R, b, z0, z1, n = 40) {
  const shift = (ring) => ring.map((q) => ({ u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }));
  return { ring: [shift(circ(R, n)), shift(circ(Math.max(0.4, R - b), n))], z0, z1, k: cx + cy, cx, cy };
}
/** Any solid given by its corner points in the world: drawn as the hull of their projections. face, if given, is the crease. */
function pts(points, face, k) {
  const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]), zs = points.map((q) => q[2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { custom: (P) => ({ sil: poly(hull(points.map((q) => P(...q)))), crease: face ? poly(face.map((q) => P(...q))) : "" }), z0: Math.min(...zs), z1: Math.max(...zs), k: k ?? cx + cy, cx, cy };
}
/** A rod of square section w from a to b. */
function rod(a, b, w) {
  const d = a.map((v, i) => b[i] - v), L = Math.hypot(...d), u0 = d.map((v) => v / L);
  const t = Math.abs(u0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const n1 = cr(u0, t), l1 = Math.hypot(...n1), e1 = n1.map((v) => (v / l1) * w / 2), e2 = cr(u0, e1);
  const c = [];
  for (const p of [a, b]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) c.push(p.map((v, i) => v + s1 * e1[i] + s2 * e2[i]));
  return pts(c);
}
/** A lens: a short cylinder lying along +y, facing the viewer. Written as two rings, as rule 09 allows. */
function lens(cx, cz, R, y0, y1) {
  const ring = (y, r) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; });
  return { custom: (P) => ({ sil: poly(hull(ring(y0, R).concat(ring(y1, R)).map((q) => P(...q)))), crease: poly(ring(y1, R - 1.2).map((q) => P(...q))) }), z0: cz - R, z1: cz + R, k: cx + y1, cx, cy: y1 };
}
/** A rounded body lying flat: an ellipse of half-axes a (x) and b (y), domed to height hgt. pointed makes the ends come to a point (a football). */
function dome(cx, cy, a, b, hgt, z0, pointed) {
  const p = [];
  for (let i = 0; i <= 20; i++) for (let j = 0; j < 16; j++) {
    const t = -1 + (2 * i) / 20, w = pointed ? 1 - t * t : Math.sqrt(Math.max(0, 1 - t * t)), ang = (j / 16) * Math.PI * 2;
    const f = Math.sqrt(Math.max(0, 1 - (i / 20) ** 2));
    p.push(pointed ? [cx + a * t, cy + b * w * Math.cos(ang), z0 + hgt / 2 + (hgt / 2) * w * Math.sin(ang)] : [cx + a * f * Math.cos(ang), cy + b * f * Math.sin(ang), z0 + hgt * (i / 20)]);
  }
  return { custom: (P) => ({ sil: poly(hull(p.map((q) => P(...q)))), crease: pointed ? open([-0.5, -0.25, 0, 0.25, 0.5].map((t) => P(cx + a * t, cy, z0 + hgt / 2 + (hgt / 2) * (1 - t * t)))) + [-0.3, -0.15, 0, 0.15, 0.3].map((t) => seg(P(cx + a * t, cy - 1.3, z0 + hgt * (0.5 + 0.5 * (1 - t * t))), P(cx + a * t, cy + 1.3, z0 + hgt * (0.5 + 0.5 * (1 - t * t))))).join("") : "" }), z0, z1: z0 + hgt, k: cx + cy, cx, cy };
}
/** A rounded capsule between two footprint points, standing from z0 to z1 (a controller grip). */
function pill(x0, y0, x1, y1, r, z0, z1, k) {
  const c = [];
  for (const [x, y] of [[x0, y0], [x1, y1]]) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; for (const z of [z0, z1]) c.push([x + r * Math.cos(a), y + r * Math.sin(a), z]); }
  return pts(c, null, k);
}
/** A ring of a circle at height z, for small round buttons drawn as lines. */
const dot = (P, x, y, z, r) => open(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return P(x + r * Math.cos(a), y + r * Math.sin(a), z); }));
/** The toy alpaca, at scale s, its back left foot at (ox, oy, oz). */
function alpaca(ox, oy, oz, s) {
  const R = (x0, y0, x1, y1, r, b, z0, z1) => rect(ox + (x0 - 17) * s, oy + (y0 - 29) * s, ox + (x1 - 17) * s, oy + (y1 - 29) * s, r * s, b * s, oz + z0 * s, oz + z1 * s);
  return [R(20, 31, 24, 35, 1.2, 0.5, 0, 13), R(20, 42, 24, 46, 1.2, 0.5, 0, 13), R(46, 31, 50, 35, 1.2, 0.5, 0, 13), R(46, 42, 50, 46, 1.2, 0.5, 0, 13),
    R(17, 29, 53, 48, 6, 1.6, 12, 26), R(44, 34, 53, 43, 3, 1, 26, 46), R(44, 34, 62, 43, 3.5, 1.2, 43, 51), R(45, 35, 48, 38, 1, 0.4, 51, 56), R(45, 39, 48, 42, 1, 0.4, 51, 56)];
}

/**
 * The game controller, turned to face the viewer like the one on the real desk: its width runs across the screen and the
 * grips point down at you. Local (u across, w toward the grips) maps to the desk's x and y turned 45 degrees.
 */
const PAD = (() => {
  const C0 = [40, 94], q = Math.SQRT1_2;
  const at = (u, w) => [C0[0] + (u + w) * q, C0[1] + (w - u) * q];
  const body = [];
  for (const [cu, cw, a0] of [[13, 1, 0], [-13, 1, 90], [-13, -4, 180], [13, -4, 270]]) for (let i = 0; i <= 6; i++) {
    const a = ((a0 + 15 * i) * Math.PI) / 180; const [x, y] = at(cu + 6 * Math.cos(a), cw + 6 * Math.sin(a)); body.push([x, y, 0], [x, y, 7]);
  }
  const top = body.filter((_, i) => i % 2).map(([x, y]) => [x, y, 7]);
  const grip = (side) => { const [x0, y0] = at(side * 13, 3), [x1, y1] = at(side * 15, 12); return pill(x0, y0, x1, y1, 5.5, 0, 6.5); };
  const stick = (u, w) => { const [x, y] = at(u, w); return disc(x, y, 3, 0.9, 7, 10); };
  const parts = [grip(-1), grip(1), { ...pts(body, null), k: C0[0] + C0[1] + 1 }, stick(-9, -2), stick(5, 4)];
  const lines = (P, h) => {
    const z = 7.1 + h, Q = (u, w) => P(...at(u, w), z), ring = (u, w, r) => open(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return Q(u + r * Math.cos(a), w + r * Math.sin(a)); }));
    return seg(Q(-6.5, 4), Q(-1.5, 4)) + seg(Q(-4, 1.5), Q(-4, 6.5)) + ring(0, -6, 1.7) + [[10, -5], [12.8, -2.4], [10, 0.2], [7.2, -2.4]].map(([u, w]) => ring(u, w, 1.15)).join("") + seg(Q(-2.6, -2.2), Q(-1.4, -2.2)) + seg(Q(1.4, -2.2), Q(2.6, -2.2));
  };
  return { parts, lines };
})();

// The laptop's screen leans back from its hinge.
const HINGE = 34, LEAN = 9, LID = 40;
const lid = (x, t, z) => [x, HINGE - LEAN * t - 1.5 + z * 0, 2.5 + LID * t];
const SKY = [[18, 30], [18, 46], [28, 46], [28, 58], [36, 58], [36, 40], [44, 40], [44, 70], [48, 76], [52, 70], [52, 52], [62, 52], [62, 88], [66, 88], [66, 96], [68, 96], [68, 88], [72, 88], [72, 96], [74, 96], [74, 88], [78, 88], [78, 48], [90, 48], [90, 62], [100, 62], [100, 44], [112, 44], [116, 74], [114, 74], [114, 80], [118, 80], [118, 74], [122, 44], [132, 44], [132, 56], [144, 56], [144, 38], [158, 38], [158, 30]];
// The lamp: a clamp on the back right corner, an arm up, and a light bar reaching left over the monitor.
const ELBOW = [189, 8, 76], TOP = [196, 14, 116], TIP = [104, 34, 116];

const OBJECTS = [
  { name: "window", parts: [rect(12, -30, 164, -25, 2.5, 1, 24, 118), rect(6, -30, 170, -10, 1.5, 0.7, SILL - 3, SILL)], lines: (P, h) => open(SKY.map(([x, z]) => P(x, -25, z + h))) + seg(P(88, -25, 30 + h), P(88, -25, 114 + h)) },
  { name: "camera", parts: [rect(8, -27, 34, -17, 2.5, 1, SILL, SILL + 14), rect(16, -26, 26, -18, 1.5, 0.6, SILL + 14, SILL + 19), disc(30, -22, 2, 0.6, SILL + 14, SILL + 16), lens(19, SILL + 7, 5.5, -17, -9)] },
  { name: "alpaca", parts: alpaca(2, 104, 0, 0.6) },
  { name: "football", parts: [dome(158, -20, 9, 5, 10, SILL, true)] },
  { name: "projects", parts: [rect(10, HINGE, 72, 72, 3, 1.2, 0, 2.5), pts([[10, HINGE - 1.5, 2.5], [72, HINGE - 1.5, 2.5], [10, HINGE, 2.5], [72, HINGE, 2.5], [10, HINGE - LEAN - 1.5, 2.5 + LID], [72, HINGE - LEAN - 1.5, 2.5 + LID], [10, HINGE - LEAN, 2.5 + LID], [72, HINGE - LEAN, 2.5 + LID]], [[13, HINGE - 0.6, 5], [69, HINGE - 0.6, 5], [69, HINGE - LEAN + 0.6, LID], [13, HINGE - LEAN + 0.6, LID]], 45)],
    lines: (P, h) => {
      const on = (x, t) => P(x, HINGE - LEAN * t, 2.5 + LID * t + h);
      const rows = [0.25, 0.38, 0.51, 0.64, 0.77].map((t, i) => seg(on(18, t), on(18 + [36, 22, 40, 16, 30][i], t))).join("");
      const keys = [42, 48, 54, 60].map((y) => seg(P(16, y, 2.6 + h), P(66, y, 2.6 + h))).join("") + seg(P(32, 63, 2.6 + h), P(50, 63, 2.6 + h)) + seg(P(32, 69, 2.6 + h), P(50, 69, 2.6 + h));
      return rows + keys;
    } },
  { name: "skills", parts: [rect(110, 24, 152, 50, 9, 1.4, 0, 2.5), rect(128, 25, 134, 31, 1.5, 0.6, 2.5, 36), rect(82, 20, 180, 24, 2, 0.9, 34, 98)],
    lines: (P, h) => [[92, 14], [102, 26], [112, 20], [122, 38], [132, 30], [142, 46], [152, 40], [162, 52], [172, 44]].map(([x, t]) => seg(P(x, 20, 42 + h), P(x, 20, 42 + t + h))).join("") + seg(P(88, 20, 41 + h), P(176, 20, 41 + h)) },
  { name: "keyboard", parts: [rect(76, 72, 150, 98, 2.5, 1.2, 0, 4.5), { ...dome(166, 89, 6, 9.5, 4, 0), k: 150 }],
    lines: (P, h) => {
      let d = "";
      for (let r = 0; r < 5; r++) { const y = 75.5 + r * 4.4; for (let c = 0; c < 15; c++) { const x = 79.5 + c * 4.55 + (r % 2) * 1.2; if (x + 3.3 < 147) d += open([P(x, y, 4.6 + h), P(x + 3.3, y, 4.6 + h), P(x + 3.3, y + 3.3, 4.6 + h), P(x, y + 3.3, 4.6 + h), P(x, y, 4.6 + h)]); } }
      return d;
    } },
  { name: "controller", parts: PAD.parts, lines: PAD.lines },
  { name: "notebook", parts: [rect(158, 32, 194, 60, 2, 0.9, 0, 4)], lines: (P, h) => seg(P(163, 32, 4.2 + h), P(163, 60, 4.2 + h)) + [39, 45, 51].map((y) => seg(P(168, y, 4.2 + h), P(189, y, 4.2 + h))).join("") },
  { name: "phone", parts: [rect(180, 70, 192, 96, 2.5, 1, 0, 2)] },
  { name: "lamp", at: [150, 24, 116], parts: [rect(184, -2, 198, 10, 1.5, 0.6, -6, 6), rod([191, 4, 6], ELBOW, 2.4), rod(ELBOW, TOP, 2.4), rod(TOP, TIP, 4.5)] },
  { name: "headphones", parts: [rect(188, 1, 197, 6, 2.5, 0.9, 74, 90), rect(188, 18, 197, 23, 2.5, 0.9, 74, 90)], lines: (P, h) => {
      const arc = (r) => open(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return P(192.5, 12 - r * Math.cos(a), 90 + (r + 2) * Math.sin(a) + h); }));
      return arc(9) + arc(7.5);
    } },
];

/** Lit windows in the towers, as short dashes. Shown in dark mode only (the page's CSS), so the city lights up at night. */
const TOWERS = [[29, 35, 58], [45, 51, 70], [53, 61, 52], [63, 77, 88], [79, 87, 48], [91, 99, 62], [101, 111, 44], [113, 121, 72], [123, 131, 44], [133, 143, 56]];
const LIT = TOWERS.flatMap(([x0, x1, top]) => {
  const out = [];
  for (let z = 33; z < top - 2; z += 4) for (let x = x0 + 0.8; x + 1.6 <= x1 - 0.6; x += 3) if (Math.round(x * 7 + z * 13) % 5 < 3) out.push([x, z]);
  return out;
});

/** The lamp's light, drawn in dark mode only: the underside of the bar, lit. */
function glow(P, h) {
  const under = (p) => P(p[0], p[1], p[2] - 2.4 + h);
  return seg(under(TOP), under(TIP));
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(45, 0.5, 1.12);
  fit(C, [[-8, -8, -62], [DX + 8, DY + 8, -62], [DX + 8, -8, -62], [-8, DY + 8, -62], [6, -30, 118 + LIFT], [170, -30, 118 + LIFT], [198, 14, 116 + LIFT], [104, 34, 116 + LIFT]], 200, 160);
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
    if (o.name === "lamp") o.glow = mk("path", { class: "glow" }, o.g);
    const top = o.parts.reduce((m, p) => Math.max(m, p.z1), -99), bot = o.parts.reduce((m, p) => Math.min(m, p.z0), 99), n = o.parts.length;
    o.rest = o.at ? P(...o.at) : P(o.parts.reduce((s, p) => s + p.cx, 0) / n, o.parts.reduce((s, p) => s + p.cy, 0) / n, (top + bot) / 2);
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
  means: "My desk in Chicago, drawn from a photo of it: a laptop, a big monitor, a keyboard and mouse, a game controller, a notebook, a phone, a clamp lamp with headphones hanging on it, a football, a toy alpaca, and a camera on the windowsill. Point at one and it lifts.",
  rules: [1, 4, 5, 9],
  range: [7, 13, 18],
  tour: [[215, 150], [130, 150], [175, 215], null],
  mount,
});
}
