// The desk figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Desk: Max's desk on four legs, a window with the Chicago skyline behind it. Back row: a toy alpaca (the story) and the
 * laptop (the work). A clamp lamp on the back corner reaches a light bar over the laptop (light and dark); headphones hang
 * on a hook on its post (music). In front of the laptop, a notebook and pen (work history);
 * to the sides, a phone (contact) and a camera (photography). The object
 * under the pointer lifts and takes the bright edge; the read-out names it. At rest the laptop is bright: the work comes
 * first. In dark mode the lamp's bar glows and the city's windows light up.
 */
const { Cam, circ, ringAt: _ra, facing, fit, prism, proj, rings, rrect, ringAt, open, poly, hull, run, seg, spring, stepS, solid, put, mk, pointer, register, disposer } = HL;

const DX = 200, DY = 120, LIFT = 18;

/** One part: a ring footprint (rounded rect or circle at a centre) standing from z0 to z1. */
const rect = (x0, y0, x1, y1, r, b, z0, z1) => ({ ring: rings(x0, y0, x1, y1, r, b), z0, z1, k: (x0 + x1) / 2 + (y0 + y1) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
function disc(cx, cy, R, b, z0, z1, n = 40) {
  const shift = (ring) => ring.map((q) => ({ u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }));
  return { ring: [shift(circ(R, n)), shift(circ(Math.max(0.4, R - b), n))], z0, z1, k: cx + cy, cx, cy };
}

/** Any solid given by its corner points: drawn as the hull of their projections; face, if given, is its crease. */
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
  return { custom: (P) => ({ sil: poly(hull(ring(y0, R).concat(ring(y1, R)).map((q) => P(...q)))), crease: poly(ring(y1, R - 1.2).map((q) => P(...q))) }), z0: cz - R, z1: cz + R, k: cx + y1, cx, cy: y1, lift: true };
}

// The lamp: a clamp on the back right corner, a post up, and a light bar reaching left over the laptop.
const TOP = [192, 3, 118], TIP = [104, 22, 118];

const OBJECTS = [
  { name: "window", parts: [rect(12, -30, 164, -25, 2.5, 1, 26, 118)], lines: (P, h) => {
      const y = -25, sky = [[18, 30], [18, 46], [28, 46], [28, 58], [36, 58], [36, 40], [44, 40], [44, 70], [48, 76], [52, 70], [52, 52], [62, 52], [62, 88], [66, 88], [66, 96], [68, 96], [68, 88], [72, 88], [72, 96], [74, 96], [74, 88], [78, 88], [78, 48], [90, 48], [90, 62], [100, 62], [100, 44], [112, 44], [116, 74], [114, 74], [114, 80], [118, 80], [118, 74], [122, 44], [132, 44], [132, 56], [144, 56], [144, 38], [158, 38], [158, 30]];
      return open(sky.map(([x, z]) => P(x, y, z + h))) + seg(P(88, y, 30 + h), P(88, y, 114 + h));
    } },
  { name: "lamp", at: [152, 12, 118], parts: [rect(186, -3, 198, 9, 1.5, 0.6, -6, 6), rod([192, 3, 6], TOP, 2.6), rod(TOP, TIP, 5)] },
  { name: "headphones", depth: 1e3, parts: [rect(181, 7, 187, 17, 3, 1, 62, 78), rect(197, 7, 203, 17, 3, 1, 62, 78), rod([192, 3, 84.5], [192, 14, 84.5], 1.8)], lines: (P, h) => {
      const arc = (r) => open(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (i / 14); return P(192 - r * Math.cos(a), 12, 77 + (r + 1.5) * Math.sin(a) + h); }));
      return arc(8) + arc(6.5);
    } },
  { name: "projects", parts: [rect(66, 14, 138, 58, 3.5, 1.4, 0, 3), rect(66, 8, 138, 12, 2, 0.8, 3, 50)], lines: (P, h) => [16, 24, 32, 40].map((z, i) => seg(P(76, 12, z + h), P(76 + [44, 30, 50, 22][i], 12, z + h))).join("") },
  { name: "alpaca", parts: [
      rect(20, 31, 24, 35, 1.2, 0.5, 0, 13), rect(20, 42, 24, 46, 1.2, 0.5, 0, 13), rect(46, 31, 50, 35, 1.2, 0.5, 0, 13), rect(46, 42, 50, 46, 1.2, 0.5, 0, 13),
      rect(17, 29, 53, 48, 6, 1.6, 12, 26), rect(44, 34, 53, 43, 3, 1, 26, 46), rect(44, 34, 62, 43, 3.5, 1.2, 43, 51),
      rect(45, 35, 48, 38, 1, 0.4, 51, 56), rect(45, 39, 48, 42, 1, 0.4, 51, 56)] },
  { name: "notebook", parts: [rect(80, 68, 118, 96, 2, 0.9, 0, 4), rod([126, 70, 1], [130, 94, 1], 2)], lines: (P, h) => seg(P(85, 68, 4.2 + h), P(85, 96, 4.2 + h)) + [75, 81, 87].map((y) => seg(P(90, y, 4.2 + h), P(113, y, 4.2 + h))).join("") },
  { name: "phone", parts: [rect(32, 66, 44, 90, 2.5, 1, 0, 2)] },
  { name: "camera", parts: [rect(156, 28, 184, 40, 2.5, 1, 0, 16), rect(160, 30, 168, 38, 1.5, 0.6, 16, 19), disc(178, 33, 2, 0.6, 16, 18), lens(170, 8, 5, 40, 45)] },
];

/** Lit windows in the towers, as short dashes. Shown in dark mode only (the page's CSS), so the city lights up at night. */
const TOWERS = [[29, 35, 58], [45, 51, 70], [53, 61, 52], [63, 77, 88], [79, 87, 48], [91, 99, 62], [101, 111, 44], [113, 121, 72], [123, 131, 44], [133, 143, 56]];
const LIT = TOWERS.flatMap(([x0, x1, top]) => {
  const out = [];
  for (let z = 33; z < top - 2; z += 4) for (let x = x0 + 0.8; x + 1.6 <= x1 - 0.6; x += 3) if (Math.round(x * 7 + z * 13) % 5 < 3) out.push([x, z]);
  return out;
});

/** The lamp's light, drawn in dark mode only: the underside of its bar, lit. */
function glow(P, h) {
  const under = (p) => P(p[0], p[1], p[2] - 2.6 + h);
  return seg(under(TOP), under(TIP));
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(45, 0.5, 1.12);
  fit(C, [[-8, -8, -62], [DX + 8, DY + 8, -62], [DX + 8, -8, -62], [-8, DY + 8, -62], [12, -30, 118 + LIFT], [164, -30, 118 + LIFT], [51, 38, 56 + LIFT], [198, 3, 122 + LIFT], [TIP[0], TIP[1], 122 + LIFT]], 200, 160);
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
    return { ...o, parts, depth: o.depth ?? cx, sp: spring(0), drawn: NaN };  // depth set by hand where an object hangs over another
  }).sort((a, b) => a.depth - b.depth);
  objs.forEach((o) => {
    o.g = mk("g", {}, o.name === "window" ? back : g);
    o.els = o.parts.map(() => solid(o.g));
    if (o.lines) o.path = mk("path", { class: o.name === "headphones" ? "nf band" : "nf lo" }, o.g);  // the headband is a part, not a detail
    if (o.name === "window") o.city = mk("path", { class: "city" }, o.g);
    if (o.name === "lamp") o.glow = mk("path", { class: "glow" }, o.g);
    const top = o.parts.reduce((m, p) => Math.max(m, p.z1), 0), n = o.parts.length;
    o.rest = o.at ? P(...o.at) : P(o.parts.reduce((s, p) => s + p.cx, 0) / n, o.parts.reduce((s, p) => s + p.cy, 0) / n, top * 0.5);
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
  means: "My desk in Chicago: a toy alpaca, a laptop, a clamp lamp with headphones hanging on it, a notebook and pen, a phone and a camera, with a window onto the skyline. Point at one and it lifts.",
  rules: [1, 4, 5, 9],
  range: [7, 13, 18],
  tour: [[215, 150], [130, 150], [175, 215], null],
  mount,
});
}
