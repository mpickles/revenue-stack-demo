// The keys figure, in Hairline's figure format. A block, so its names stay out of the page's global scope.
{
/**
 * Keys: the operations platform as six keys on a rounded plinth, one per part, in the order data moves:
 * data in, cleaning, the web app (back row); reports, the tracking audit, budgets (front row).
 * Adapted from Terrain, a field of 81 pillars on a rounded plinth. The pointer is projected
 * back onto the ground, and each pillar takes its height from its distance to
 * it, on its own spring. At rest the field is a dune with two rises. A 3 × 3
 * dot mark rides the lid of the pillar under the pointer, or the peak at rest;
 * pillars above half height take the bright stroke. The slider is the radius,
 * in cells.
 *
 * The pattern: a continuous field. Springs, a falloff by distance, a hit test
 * on the ground plane (which never moves), and a rest that is a composition.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, unproj, spring, stepS,
  flatDot, mk, place, pointer, put, register, disposer, solid,
} = HL;

const NI = 3, NJ = 2, CELL = 40, FOOT = 33, HMAX = 46, EXT = NI * CELL, EYT = NJ * CELL, PB = 6;
const N = NI;

/** The share of full height at u radii from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

const NAMES = [["data in", "cleaning", "web app"], ["reports", "audit", "budgets"]];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.9);
  fit(C, [[-6, -6, -PB], [EXT + 6, EYT + 6, -PB], [EXT + 6, -6, -PB], [-6, EYT + 6, -PB], [0, 0, HMAX], [EXT, 0, HMAX]], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value * CELL, over = null;

  const g = mk("g", {}, svg), cols = [];
  const [pr, pi] = rings(-6, -6, EXT + 6, EYT + 6, 10, 2.2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));
  // Diagonal by diagonal from the back corner, so appending is painting back to front.
  const REST = [[10, 5], [16, 8], [26, 12]];
  for (let s = 0; s <= NI + NJ - 2; s++) for (let i = 0; i < NI; i++) {
    const j = s - i;
    if (j < 0 || j >= NJ) continue;
    const h0 = REST[i][j];
    const x0 = i * CELL + (CELL - FOOT) / 2, y0 = j * CELL + (CELL - FOOT) / 2;
    const [ring, inner] = rings(x0, y0, x0 + FOOT, y0 + FOOT, 6, 1.4);
    cols.push({ i, j, h0, ring, inner, sp: spring(h0, { eps: 0.04 }), el: solid(g), drawn: NaN });
  }

  // The mark: a 3 × 3 of dots riding the lid of one pillar, moved in the paint
  // order to just after it, so the pillars in front still cover it.
  const mark = mk("g", {}, g), md = [];
  for (let k = 0; k < 9; k++) md.push(flatDot(mark, C, 1.2, k === 4 ? "dot" : "dot m"));
  const peak = cols.reduce((a, b) => (b.h0 > a.h0 ? b : a));
  const byCell = new Map();
  cols.forEach((c) => byCell.set(c.i + "," + c.j, c));
  let mc = null, want = peak;

  function drawMark() {
    if (want !== mc) { mc = want; mc.el.g.after(mark); }
    const cx = (mc.i + 0.5) * CELL, cy = (mc.j + 0.5) * CELL, h = Math.max(0.6, mc.sp.x);
    md.forEach((el, k) => place(el, P(cx + ((k % 3) - 1) * 6, cy + (Math.floor(k / 3) - 1) * 6, h)));
  }
  // A pillar whose spring hasn't moved keeps its paths: most of the 81 are still on most frames.
  function drawCol(c) {
    const h = Math.max(0.6, c.sp.x);
    if (h === c.drawn) return;
    c.drawn = h;
    put(c.el, prism(P, front, c.ring, c.inner, 0, h));
    c.el.sil.classList.toggle("hi", h > HMAX * 0.5);
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const c of cols) { if (stepS(c.sp, dt)) m = true; drawCol(c); }
    drawMark();
    return m;
  });
  bag.add(B.unregister);

  function retarget() {
    for (const c of cols) {
      if (!over) { c.sp.t = c.h0; continue; }
      const dx = (c.i + 0.5) * CELL - over[0], dy = (c.j + 0.5) * CELL - over[1];
      c.sp.t = HMAX * falloff(Math.hypot(dx, dy) / R);
    }
    if (over) {
      const i = clamp(Math.floor(over[0] / CELL), 0, NI - 1), j = clamp(Math.floor(over[1] / CELL), 0, NJ - 1);
      want = byCell.get(i + "," + j);
      read.textContent = NAMES[j][i];
    } else { want = peak; read.textContent = "rest"; }
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 16); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  // The list beside the figure points too: a row names a key (hl-pick from the host).
  const pickKey = (e) => {
    over = null;
    NAMES.forEach((row, j) => row.forEach((n, i) => { if (n === e.detail) over = [(i + 0.5) * CELL, (j + 0.5) * CELL]; }));
    retarget();
  };
  stage.addEventListener("hl-pick", pickKey);
  bag.add(() => stage.removeEventListener("hl-pick", pickKey));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v * CELL; if (over) retarget(); },
    destroy: bag.dispose,
  };
}

window.hairline({
  name: "keys",
  means: "The platform's six parts as keys: the one under the pointer rises highest, and its neighbours rise less.",
  rules: [1, 3, 5, 9],
  range: [0.8, 1.2, 1.8],
  tour: [[150, 150], [250, 150], [200, 200], null],
  mount,
});
}
