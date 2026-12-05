// The desk figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Desk: Max's desk, drawn from a photo and kept sparse. On the back wall, a window onto the Chicago skyline. Behind the desk,
 * a big monitor (skills) with a clamp lamp reaching over it (light and dark) and headphones hanging on the lamp (music).
 * On the desk: the laptop (projects), keyboard and mouse, a game controller, a camera (photography), a football (fantasy
 * football), a toy alpaca (the story), a phone (contact) and a notebook (work history). The object under the pointer lifts
 * and takes the bright edge; the read-out names it. At rest the laptop is bright: the work comes first. In dark mode the
 * lamp's bar glows and the city's windows light up.
 */
const { Cam, circ, facing, fit, prism, proj, rings, open, poly, hull, run, seg, spring, stepS, solid, put, mk, pointer, register, disposer } = HL;

const DX = 240, DY = 120, LIFT = 16, AZ = 30;
/** Depth toward the viewer, for painting back to front. */
const K = (x, y) => x * Math.sin((AZ * Math.PI) / 180) + y * Math.cos((AZ * Math.PI) / 180);

/** One part: a ring footprint (rounded rect or circle at a centre) standing from z0 to z1. */
const rect = (x0, y0, x1, y1, r, b, z0, z1) => ({ ring: rings(x0, y0, x1, y1, r, b), z0, z1, k: K((x0 + x1) / 2, (y0 + y1) / 2), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
function disc(cx, cy, R, b, z0, z1, n = 40) {
  const shift = (ring) => ring.map((q) => ({ u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }));
  return { ring: [shift(circ(R, n)), shift(circ(Math.max(0.4, R - b), n))], z0, z1, k: K(cx, cy), cx, cy };
}
/** Any solid given by its corner points: drawn as the hull of their projections; face, if given, is its crease. */
function pts(points, face, k) {
  const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]), zs = points.map((q) => q[2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { custom: (P) => ({ sil: poly(hull(points.map((q) => P(...q)))), crease: face ? poly(face.map((q) => P(...q))) : "" }), z0: Math.min(...zs), z1: Math.max(...zs), k: k ?? K(cx, cy), cx, cy };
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
/** A short cylinder lying along +y, facing the viewer (a lens). */
function lens(cx, cz, R, y0, y1) {
  const ring = (y, r) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; });
  return { custom: (P) => ({ sil: poly(hull(ring(y0, R).concat(ring(y1, R)).map((q) => P(...q)))), crease: poly(ring(y1, R - 1.2).map((q) => P(...q))) }), z0: cz - R, z1: cz + R, k: K(cx, y1), cx, cy: y1 };
}
/** A low rounded body (a mouse), or with pointed set, a football lying on its side. */
function dome(cx, cy, a, b, hgt, z0, pointed) {
  const p = [];
  for (let i = 0; i <= 20; i++) for (let j = 0; j < 16; j++) {
    const t = -1 + (2 * i) / 20, ang = (j / 16) * Math.PI * 2, f = Math.sqrt(Math.max(0, 1 - (i / 20) ** 2)), w = 1 - t * t;
    p.push(pointed ? [cx + a * t, cy + b * w * Math.cos(ang), z0 + hgt / 2 + (hgt / 2) * w * Math.sin(ang)] : [cx + a * f * Math.cos(ang), cy + b * f * Math.sin(ang), z0 + hgt * (i / 20)]);
  }
  const lace = (t, dy) => P0(cx + a * t, cy + dy, z0 + hgt / 2 + (hgt / 2) * (1 - t * t));
  let P0;
  return { custom: (P) => { P0 = P; return { sil: poly(hull(p.map((q) => P(...q)))), crease: pointed ? open([-0.45, -0.2, 0, 0.2, 0.45].map((t) => lace(t, 0))) + [-0.24, -0.08, 0.08, 0.24].map((t) => seg(lace(t, -1.4), lace(t, 1.4))).join("") : "" }; }, z0, z1: z0 + hgt, k: K(cx, cy), cx, cy };
}
/** A capsule between two footprint points, standing from z0 to z1 (a controller grip). */
function pill(x0, y0, x1, y1, r, z0, z1) {
  const c = [];
  for (const [x, y] of [[x0, y0], [x1, y1]]) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; for (const z of [z0, z1]) c.push([x + r * Math.cos(a), y + r * Math.sin(a), z]); }
  return pts(c);
}
/** The toy alpaca, at scale s, its back left foot at (ox, oy). */
function alpaca(ox, oy, s) {
  const R = (x0, y0, x1, y1, r, b, z0, z1) => rect(ox + (x0 - 17) * s, oy + (y0 - 29) * s, ox + (x1 - 17) * s, oy + (y1 - 29) * s, r * s, b * s, z0 * s, z1 * s);
  return [R(20, 31, 24, 35, 1.2, 0.5, 0, 13), R(20, 42, 24, 46, 1.2, 0.5, 0, 13), R(46, 31, 50, 35, 1.2, 0.5, 0, 13), R(46, 42, 50, 46, 1.2, 0.5, 0, 13),
    R(17, 29, 53, 48, 6, 1.6, 12, 26), R(44, 34, 53, 43, 3, 1, 26, 46), R(44, 34, 62, 43, 3.5, 1.2, 43, 51), R(45, 35, 48, 38, 1, 0.4, 51, 56), R(45, 39, 48, 42, 1, 0.4, 51, 56)];
}
/** The game controller, facing the viewer: width across, grips toward you. Plain lines for the sticks' rims and buttons. */
function pad(cx, cy) {
  const at = (u, w) => [cx + u, cy + w];
  const body = [];
  for (const [cu, cw, a0] of [[12, 1, 0], [-12, 1, 90], [-12, -3, 180], [12, -3, 270]]) for (let i = 0; i <= 6; i++) {
    const a = ((a0 + 15 * i) * Math.PI) / 180; const [x, y] = at(cu + 6 * Math.cos(a), cw + 6 * Math.sin(a)); body.push([x, y, 0], [x, y, 6]);
  }
  const grip = (side) => { const [x0, y0] = at(side * 12, 3), [x1, y1] = at(side * 14.5, 11); return pill(x0, y0, x1, y1, 5.2, 0, 5.5); };
  const stick = (u, w) => { const [x, y] = at(u, w); return disc(x, y, 2.8, 0.8, 6, 8.5); };
  const parts = [grip(-1), grip(1), { ...pts(body), k: K(cx, cy) + 0.5 }, stick(-8, -2), stick(5, 3)];
  const lines = (P, h) => {
    const z = 6.1 + h, Q = (u, w) => P(...at(u, w), z), ring = (u, w, r) => open(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return Q(u + r * Math.cos(a), w + r * Math.sin(a)); }));
    return seg(Q(-6, 3.5), Q(-1.5, 3.5)) + seg(Q(-3.75, 1.25), Q(-3.75, 5.75)) + ring(0, -5, 1.5) + [[9, -4], [11.5, -1.5], [9, 1], [6.5, -1.5]].map(([u, w]) => ring(u, w, 1)).join("");
  };
  return { parts, lines };
}

// Where things stand. x runs left to right, y from the back of the desk toward you, z up.
const WIN = [6, 100, 50, 126];            // the window on the back wall: x0, x1, z0, z1
const HINGE = 32, LEAN = 8, LID = 38;     // the laptop lid leans back from its hinge
const LAMP = [232, 2], TOP = [232, 2, 128], TIP = [128, 22, 128];
const SKY = [[12, 62], [12, 76], [22, 76], [22, 90], [30, 90], [30, 72], [38, 72], [38, 104], [42, 110], [46, 104], [46, 84], [54, 84], [54, 116], [58, 116], [58, 122], [60, 122], [60, 116], [64, 116], [64, 86], [74, 86], [74, 96], [82, 96], [82, 78], [94, 78], [94, 62]];
const TOWERS = [[23, 29, 88], [39, 45, 102], [47, 53, 82], [55, 63, 114], [65, 73, 84], [75, 81, 94], [83, 93, 76]];
const LIT = TOWERS.flatMap(([x0, x1, top]) => {
  const out = [];
  for (let z = 58; z < top - 2; z += 4) for (let x = x0 + 0.6; x + 1.6 <= x1 - 0.4; x += 2.8) if (Math.round(x * 7 + z * 13) % 5 < 3) out.push([x, z]);
  return out;
});
const PAD = pad(34, 96);

const OBJECTS = [
  { name: "window", parts: [rect(WIN[0], -6, WIN[1], -2, 2, 1, WIN[2], WIN[3])], lines: (P, h) => open(SKY.map(([x, z]) => P(x, -2, z + h))) },
  { name: "skills", parts: [rect(140, 14, 176, 38, 9, 1.4, 0, 2.5), rect(155, 15, 161, 20, 1.5, 0.6, 2.5, 38), rect(106, 10, 210, 14, 2, 0.9, 36, 102)],
    lines: (P, h) => [[118, 14], [130, 26], [142, 20], [154, 36], [166, 28], [178, 44], [190, 38], [200, 50]].map(([x, t]) => seg(P(x, 10, 44 + h), P(x, 10, 44 + t + h))).join("") },
  { name: "lamp", at: [180, 12, 128], parts: [rect(226, -4, 238, 8, 1.5, 0.6, -6, 6), rod([232, 2, 6], TOP, 2.6), rod(TOP, TIP, 5)] },
  { name: "headphones", parts: [rect(226, -10, 238, -5, 2.5, 0.9, 72, 90), rect(226, 9, 238, 14, 2.5, 0.9, 72, 90)], lines: (P, h) => {
      const arc = (r) => open(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (i / 14); return P(232, 2 - r * Math.cos(a), 90 + (r + 1) * Math.sin(a) + h); }));
      return arc(9.5) + arc(8);
    } },
  { name: "projects", parts: [rect(14, HINGE, 82, 70, 3, 1.2, 0, 2.5), pts([[14, HINGE - 1.5, 2.5], [82, HINGE - 1.5, 2.5], [14, HINGE, 2.5], [82, HINGE, 2.5], [14, HINGE - LEAN - 1.5, 2.5 + LID], [82, HINGE - LEAN - 1.5, 2.5 + LID], [14, HINGE - LEAN, 2.5 + LID], [82, HINGE - LEAN, 2.5 + LID]], [[17, HINGE - 0.4, 5], [79, HINGE - 0.4, 5], [79, HINGE - LEAN + 0.4, LID], [17, HINGE - LEAN + 0.4, LID]], K(48, HINGE) - 0.5)],
    lines: (P, h) => {
      const on = (x, t) => P(x, HINGE - LEAN * t, 2.5 + LID * t + h);
      return [0.3, 0.45, 0.6, 0.75].map((t, i) => seg(on(24, t), on(24 + [38, 24, 44, 18][i], t))).join("") + seg(P(36, 58, 2.6 + h), P(60, 58, 2.6 + h)) + seg(P(36, 66, 2.6 + h), P(60, 66, 2.6 + h)) + seg(P(36, 58, 2.6 + h), P(36, 66, 2.6 + h)) + seg(P(60, 58, 2.6 + h), P(60, 66, 2.6 + h));
    } },
  { name: "keyboard", at: [143, 70, 3], parts: [rect(104, 60, 182, 86, 3, 1.2, 0, 4.5), { ...dome(198, 74, 6, 9, 4, 0), k: K(143, 73) }],
    lines: (P, h) => [66, 71, 76, 81].map((y) => seg(P(108, y, 4.6 + h), P(178, y, 4.6 + h))).join("") },
  { name: "controller", parts: PAD.parts, lines: PAD.lines },
  { name: "camera", parts: [rect(82, 100, 108, 110, 2.5, 1, 0, 14), rect(90, 101, 100, 109, 1.5, 0.6, 14, 18), disc(104, 105, 2, 0.6, 14, 16), lens(95, 7, 5.5, 110, 115)] },
  { name: "football", parts: [dome(162, 108, 10, 5.5, 11, 0, true)] },
  { name: "alpaca", parts: alpaca(198, 18, 0.55) },
  { name: "phone", parts: [rect(214, 54, 226, 78, 2.5, 1, 0, 2)] },
  { name: "notebook", parts: [rect(190, 92, 228, 116, 2, 0.9, 0, 4)], lines: (P, h) => seg(P(195, 92, 4.2 + h), P(195, 116, 4.2 + h)) + [99, 105, 111].map((y) => seg(P(200, y, 4.2 + h), P(223, y, 4.2 + h))).join("") },
];

/** The lamp's light, drawn in dark mode only: the underside of its bar, lit. */
function glow(P, h) {
  const under = (p) => P(p[0], p[1], p[2] - 2.6 + h);
  return seg(under(TOP), under(TIP));
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(AZ, 0.5, 1.12);
  fit(C, [[-8, -8, -62], [DX + 8, DY + 8, -62], [DX + 8, -8, -62], [-8, DY + 8, -62], [WIN[0], -6, WIN[3] + LIFT], [WIN[1], -6, WIN[3] + LIFT], [238, 2, 130 + LIFT], [TIP[0], TIP[1], 130 + LIFT]], 200, 160);
  const P = proj(C), front = facing(C);

  const back = mk("g", {}, svg);
  const g = mk("g", {}, svg);
  // The desk: four legs (far ones first), then the top. The window sits behind it, in the object list.
  const legs = [[0, 0], [DX - 6, 0], [0, DY - 6], [DX - 6, DY - 6]].sort((a, b) => K(...a) - K(...b));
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
    if (o.city) o.city.setAttribute("d", LIT.map(([x, z]) => seg(P(x, -2, z + h), P(x + 1.6, -2, z + h))).join(""));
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
  means: "My desk in Chicago, drawn from a photo of it: a laptop, a big monitor with a clamp lamp over it and headphones hanging on the lamp, a keyboard and mouse, a game controller, a camera, a football, a toy alpaca, a phone and a notebook, with a window onto the skyline. Point at one and it lifts.",
  rules: [1, 4, 5, 9],
  range: [7, 13, 18],
  tour: [[215, 150], [130, 150], [175, 215], null],
  mount,
});
}
