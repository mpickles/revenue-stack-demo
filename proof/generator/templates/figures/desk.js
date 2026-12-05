// The desk figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Desk: Max's desk on four legs, a window with the Chicago skyline behind it. Back row: a toy alpaca
 * (the story), two monitors (left: the projects, right: the skills), a lamp (light and dark). Front
 * row: a notebook (work history), a game controller, a football, a phone (contact), a camera (photography). A shelf on the wall holds
 * headphones (music). In dark mode the city's windows light up. The object under the pointer lifts and takes the
 * bright edge; the read-out names it. At rest the projects monitor is bright: the work comes first.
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
  { name: "shelf", parts: [rect(168, -30, 206, -14, 1.2, 0.6, 78, 81), rect(172, -30, 175, -26, 0.6, 0.3, 70, 78), rect(199, -30, 202, -26, 0.6, 0.3, 70, 78)] },
  { name: "headphones", parts: [rect(174, -25, 180, -18, 2, 0.8, 81, 92), rect(194, -25, 200, -18, 2, 0.8, 81, 92)], lines: (P, h) => {
      const arc = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return P(187 - 10 * Math.cos(a), -21.5, 90 + 13 * Math.sin(a) + h); });
      return open(arc);
    } },
  { name: "controller", parts: [rect(66, 86, 92, 98, 5, 1.2, 0, 5), disc(70, 99, 4, 1.1, 0, 5), disc(88, 99, 4, 1.1, 0, 5)], lines: (P, h) => {
      const z = 5.2 + h;
      return seg(P(70, 90, z), P(74, 90, z)) + seg(P(72, 88, z), P(72, 92, z)) + [[85, 89], [88, 91], [85, 93], [82, 91]].map(([x, y]) => seg(P(x - 0.6, y, z), P(x + 0.6, y, z))).join("");
    } },
  { name: "football", parts: [ball(186, 92, 11, 6)] },
  { name: "lamp", parts: [disc(188, 30, 10, 1.4, 0, 3), disc(188, 30, 1.6, 0.4, 3, 50), disc(186, 32, 11, 1.6, 48, 58)] },
  { name: "projects", parts: [rect(66, 16, 86, 32, 2, 0.8, 0, 2), rect(74, 19, 78, 23, 0.8, 0.4, 2, 18), rect(44, 12, 107, 16, 2, 0.8, 16, 74)], lines: (P, h) => [28, 37, 46, 55, 64].map((z, i) => seg(P(52, 12, z + h), P(52 + [44, 30, 48, 22, 36][i], 12, z + h))).join("") },
  { name: "skills", parts: [rect(128, 16, 148, 32, 2, 0.8, 0, 2), rect(136, 19, 140, 23, 0.8, 0.4, 2, 18), rect(109, 12, 172, 16, 2, 0.8, 16, 74)], lines: (P, h) => [[118, 14], [127, 26], [136, 20], [145, 36], [154, 30], [163, 44]].map(([x, t]) => seg(P(x, 12, 24 + h), P(x, 12, 24 + t + h))).join("") },
  { name: "alpaca", parts: [
      rect(20, 31, 24, 35, 1.2, 0.5, 0, 13), rect(20, 42, 24, 46, 1.2, 0.5, 0, 13), rect(46, 31, 50, 35, 1.2, 0.5, 0, 13), rect(46, 42, 50, 46, 1.2, 0.5, 0, 13),
      rect(17, 29, 53, 48, 6, 1.6, 12, 26), rect(44, 34, 53, 43, 3, 1, 26, 46), rect(44, 34, 62, 43, 3.5, 1.2, 43, 51),
      rect(45, 35, 48, 38, 1, 0.4, 51, 56), rect(45, 39, 48, 42, 1, 0.4, 51, 56)] },
  { name: "notebook", parts: [rect(26, 80, 62, 106, 2, 0.9, 0, 4)], lines: (P, h) => seg(P(31, 80, 4.2 + h), P(31, 106, 4.2 + h)) + [87, 93, 99].map((y) => seg(P(36, y, 4.2 + h), P(57, y, 4.2 + h))).join("") },
  { name: "phone", parts: [rect(96, 82, 108, 106, 2.5, 1, 0, 2)] },
  { name: "camera", parts: [rect(140, 88, 168, 100, 2.5, 1, 0, 16), rect(144, 90, 152, 98, 1.5, 0.6, 16, 19), disc(162, 93, 2, 0.6, 16, 18), lens(154, 8, 5, 100, 105)] },
];

/** Lit windows in the towers, as short dashes. Shown in dark mode only (the page's CSS), so the city lights up at night. */
const TOWERS = [[29, 35, 58], [45, 51, 70], [53, 61, 52], [63, 77, 88], [79, 87, 48], [91, 99, 62], [101, 111, 44], [113, 121, 72], [123, 131, 44], [133, 143, 56]];
const LIT = TOWERS.flatMap(([x0, x1, top]) => {
  const out = [];
  for (let z = 33; z < top - 2; z += 4) for (let x = x0 + 0.8; x + 1.6 <= x1 - 0.6; x += 3) if (Math.round(x * 7 + z * 13) % 5 < 3) out.push([x, z]);
  return out;
});

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(45, 0.5, 1.12);
  fit(C, [[-8, -8, -62], [DX + 8, DY + 8, -62], [DX + 8, -8, -62], [-8, DY + 8, -62], [12, -30, 118 + LIFT], [164, -30, 118 + LIFT], [206, -30, 103 + LIFT], [206, -14, 78], [51, 38, 56 + LIFT]], 200, 160);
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
    if (o.lines) o.path = mk("path", { class: "nf lo" }, o.g);
    if (o.name === "window") o.city = mk("path", { class: "city" }, o.g);
    const top = o.parts.reduce((m, p) => Math.max(m, p.z1), 0), n = o.parts.length;
    o.rest = P(o.parts.reduce((s, p) => s + p.cx, 0) / n, o.parts.reduce((s, p) => s + p.cy, 0) / n, top * 0.5);
  });

  function draw(o) {
    const h = o.sp.x;
    if (h === o.drawn) return;
    o.drawn = h;
    o.parts.forEach((p, i) => put(o.els[i], p.custom ? p.custom((x, y, z) => P(x, y, z + h)) : prism(P, front, p.ring[0], p.ring[1], p.z0 + h, p.z1 + h)));
    if (o.lines) o.path.setAttribute("d", o.lines(P, h));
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
  means: "My desk in Chicago: a toy alpaca, two monitors, a lamp, a notebook, a game controller, a phone, a camera and a football, with headphones on a shelf. Point at one and it lifts.",
  rules: [1, 4, 5, 9],
  range: [7, 13, 18],
  tour: [[215, 150], [130, 150], [175, 215], null],
  mount,
});
}
