// The data-in figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Data in: five sources on the left, the warehouse in the middle (three stacked discs), and the three things that read
 * it on the right, all on one plinth. Pipes run along the plinth from each source into the warehouse and out to each
 * reader. The part under the pointer lifts and takes the bright edge, and its pipe lights; the warehouse lights every
 * pipe, because everything passes through it. At rest the warehouse is bright.
 */
const { circ, Cam, facing, fit, prism, proj, rings, open, spring, stepS, solid, put, mk, pointer, register, disposer } = HL;

const W = 220, D = 100, LIFT = 10, WX = 110, WY = 50, WR = 17;
const rect = (x0, y0, x1, y1, r, b, z0, z1) => ({ ring: rings(x0, y0, x1, y1, r, b), z0, z1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
function disc(cx, cy, R, b, z0, z1) {
  const shift = (ring) => ring.map((q) => ({ u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }));
  return { ring: [shift(circ(R, 48)), shift(circ(R - b, 48))], z0, z1, cx, cy };
}

const SOURCES = ["google ads", "microsoft ads", "crm", "tags", "tasks"];
const READERS = ["web app", "reports", "claude"];
const OBJECTS = [
  ...SOURCES.map((name, i) => { const y = 8 + i * 18; return { name, side: -1, port: [44, y + 6], parts: [rect(12, y, 44, y + 12, 2.5, 1, 0, 6)] }; }),
  { name: "warehouse", parts: [disc(WX, WY, WR, 1.4, 0, 9), disc(WX, WY, WR, 1.4, 11, 20), disc(WX, WY, WR, 1.4, 22, 31)] },
  ...READERS.map((name, i) => { const y = 12 + i * 28; return { name, side: 1, port: [172, y + 9], parts: [rect(172, y, 208, y + 18, 3, 1.2, 0, 11)] }; }),
];

/** A pipe on the plinth: out of a part, a bend, into the warehouse's rim. */
function pipe(P, [x, y], side) {
  const ex = WX + side * (WR + 1), mx = (x + ex) / 2, z = 0.4;
  return open([[x, y], [mx, y], [mx, WY], [ex, WY]].map(([u, v]) => P(u, v, z)));
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;
  const C = Cam(28, 0.52, 1.32);
  fit(C, [[-6, -6, -6], [W + 6, D + 6, -6], [W + 6, -6, -6], [-6, D + 6, -6], [WX, WY, 31 + LIFT], [190, 12, 11 + LIFT]], 200, 165);
  const P = proj(C), front = facing(C);

  const base = mk("g", {}, svg), pipes = mk("g", {}, svg), g = mk("g", {}, svg);
  const [pr, pi] = rings(-6, -6, W + 6, D + 6, 9, 2);
  put(solid(base), prism(P, front, pr, pi, -6, 0));

  // Back to front by footprint, so appending is painting back to front.
  const objs = OBJECTS.map((o) => ({ ...o, depth: o.parts[0].cx * Math.sin(0.4887) + o.parts[0].cy * Math.cos(0.4887), sp: spring(0), drawn: NaN })).sort((a, b) => a.depth - b.depth);
  objs.forEach((o) => {
    o.g = mk("g", {}, g);
    o.els = o.parts.map(() => solid(o.g));
    if (o.port) { o.pipe = mk("path", { class: "nf lo" }, pipes); o.pipe.setAttribute("d", pipe(P, o.port, o.side)); }
    const p = o.parts[0], top = o.parts[o.parts.length - 1].z1;
    o.rest = P(p.cx, p.cy, top / 2);
  });

  function draw(o) {
    const h = o.sp.x;
    if (h === o.drawn) return;
    o.drawn = h;
    o.parts.forEach((p, i) => put(o.els[i], prism(P, front, p.ring[0], p.ring[1], p.z0 + h, p.z1 + h)));
  }
  const B = register(stage, (dt) => { let m = false; for (const o of objs) { if (stepS(o.sp, dt)) m = true; draw(o); } return m; });
  bag.add(B.unregister);

  let act = "";
  function choose(name) {
    if (name === act) return;
    act = name;
    const lit = name || "warehouse";
    objs.forEach((o) => {
      o.sp.t = o.name === name ? lift : 0;
      o.els.forEach((e) => e.sil.classList.toggle("hi", o.name === lit));
      if (o.pipe) { const on = o.name === lit || lit === "warehouse"; o.pipe.classList.toggle("hi", on); o.pipe.classList.toggle("lo", !on); }
    });
    read.textContent = name || "rest";
    B.wake();
  }
  choose(null);

  // Picks by each part's rest point on screen, never the pose on screen.
  function hit([x, y]) {
    let best = null, d0 = 30;
    for (const o of objs) { const d = Math.hypot(x - o.rest[0], y - o.rest[1]); if (d < d0) { d0 = d; best = o.name; } }
    return best;
  }
  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(null) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { lift = v; }, destroy: bag.dispose };
}

window.hairline({
  name: "pf-data-in",
  means: "Five sources on the left feed one warehouse in the middle; three things on the right read from it. Point at one and its pipe lights.",
  rules: [1, 4, 5],
  range: [5, 8, 10],
  tour: [[110, 110], [200, 150], [300, 170], null],
  mount,
});
}
