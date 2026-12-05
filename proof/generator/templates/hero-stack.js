// The hero figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Stack: the platform as five rounded plates. Four sources (ads, tags, crm, work)
 * under the warehouse, which carries a grid of tables. Each source is numbered by
 * dots on its near edge. The pointer's x spreads the stack, its height picks a
 * plate, which takes the bright edge. The slider is the widest spread.
 */
const { Cam, clamp, facing, fit, proj, rings, prism, ringAt, seg, spring, stepS, solid, put, mk, place, pointer, register, disposer } = HL;

const N = 5, X0 = -52, X1 = 52, Y0 = -40, Y1 = 40, R = 11, B = 1.8, T = 5;
const NAMES = ["ads", "tags", "crm", "work", "warehouse"], REST = 13;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let max = value;
  const C = Cam(45, 0.5, 1.72);
  const hiZ = (N - 1) * 28 + T;
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, hiZ], [X1, Y1, hiZ]], 200, 166);
  const P = proj(C), front = facing(C);
  const [ring, inner] = rings(X0, Y0, X1, Y1, R, B);

  const g = mk("g", {}, svg), plates = [];
  for (let i = 0; i < N; i++) {
    const s = solid(g), marks = mk("path", { class: "nf lo" }, s.g), dots = [];
    if (i < N - 1) for (let k = 0; k <= i; k++) dots.push(mk("circle", { r: 1.5, class: "dot off" }, s.g));
    plates.push({ s, marks, dots });
  }
  const gap = spring(REST);

  /** Plate i at height z: its solid, the warehouse's table grid, a source's dot code. */
  function draw(i, z) {
    const p = plates[i];
    put(p.s, prism(P, front, ring, inner, z, z + T));
    const top = z + T;
    if (i === N - 1) {
      let d = "";
      for (let k = 1; k < 4; k++) { const y = Y0 + (k * (Y1 - Y0)) / 4; d += seg(P(X0 + 10, y, top), P(X1 - 10, y, top)); }
      d += seg(P(X0 + 30, Y0 + 8, top), P(X0 + 30, Y1 - 8, top));
      p.marks.setAttribute("d", d);
    }
    p.dots.forEach((el, k) => place(el, P(X1 - 10 - k * 7, Y1 - 8, top)));
  }

  let shown = -1;
  const loop = register(stage, (dt) => {
    const moving = stepS(gap, dt);
    if (moving || shown !== gap.x) { for (let i = 0; i < N; i++) draw(i, i * gap.x); shown = gap.x; }
    return moving;
  });
  bag.add(loop.unregister);

  // Rest: slightly apart, the warehouse bright: where the eye starts.
  let act = -2;
  function choose(a) {
    if (a === act) return;
    act = a;
    const pick = a < 0 ? N - 1 : a;
    plates.forEach((p, i) => {
      p.s.sil.classList.toggle("hi", i === pick);
      p.dots.forEach((d) => d.setAttribute("class", "dot " + (i === a ? "m" : "off")));
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
  }
  choose(-1);

  /** Picks by the plates' target heights (the spring's .t), never the pose on screen. */
  function hit([x, y]) {
    const g0 = gap.t, cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
    let best = -1, d0 = Infinity;
    for (let i = 0; i < N; i++) {
      const c = P(cx, cy, i * g0 + T), d = Math.abs(y - c[1]);
      if (d < d0) { d0 = d; best = i; }
    }
    const L = P(X0, Y1, 0)[0] - 8, Rr = P(X1, Y0, 0)[0] + 8;
    return x < L || x > Rr ? -1 : best;
  }

  bag.add(pointer(stage, {
    move: (p) => {
      const L = P(X0, Y1, 0)[0], Rr = P(X1, Y0, 0)[0];
      gap.t = REST + (max - REST) * clamp((p[0] - L) / (Rr - L), 0, 1);
      choose(hit(p)); loop.wake();
    },
    leave: () => { gap.t = REST; choose(-1); loop.wake(); },
  }));
  for (let i = 0; i < N; i++) draw(i, i * REST);
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { max = v; }, destroy: bag.dispose };
}

window.hairline({
  name: "stack",
  means: "Four data sources under one warehouse: move across to spread the stack, and the plate you point at lights up.",
  rules: [1, 3, 4, 5],
  range: [14, 21, 28],
  tour: [[120, 230], [200, 160], [290, 90], null],
  mount,
});
}
