// Reports: the numbers come out of the warehouse, a deck is drafted, a checker tests it, the account lead approves it.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "warehouse", parts: [cyl(26, 46, 13, 0, 7), cyl(26, 46, 13, 9, 16), cyl(26, 46, 13, 18, 25)] },
  { name: "deck", parts: [box(64, 30, 112, 62, 0, 2.5, 2, 0.8), box(68, 26, 116, 58, 2.5, 5, 2, 0.8), box(72, 22, 120, 54, 5, 7.5, 2, 0.8)],
    lines: (P) => [30, 36, 42].map((y, i) => HL.seg(P(78, y, 7.6), P(78 + [30, 22, 34][i], y, 7.6))).join("") },
  { name: "check", parts: [box(144, 32, 168, 60, 0, 16, 3, 1.2)], marks: (P) => HL.open([P(150, 46, 16.2), P(155, 51, 16.2), P(163, 39, 16.2)]) },
  { name: "lead", parts: [cyl(196, 46, 8, 0, 4), cyl(196, 46, 3, 4, 20), cyl(196, 46, 7, 20, 28)] },
];
const wires = [
  { on: ["warehouse", "deck"], pts: [[39, 46], [64, 46]] },
  { on: ["deck", "check"], pts: [[120, 46], [144, 46]] },
  { on: ["check", "lead"], pts: [[168, 46], [188, 46]] },
];
window.hairline({
  name: "pf-reports",
  means: "The numbers leave the warehouse, a deck is drafted, a checker tests it, and the account lead approves it. Point at a step.",
  labels: { rest: "Point at a step", warehouse: "The numbers: pulled from the warehouse overnight", deck: "The deck: drafted for every client", check: "The checker: tests the numbers on every slide", lead: "The account lead: edits the draft and approves it" },
  range: [5, 8, 10],
  tour: [[90, 160], [180, 170], [260, 180], [330, 170], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.45, fit: [[-6, -6, -5], [216, 96, -5], [216, -6, -5], [-6, 96, -5], [26, 46, 35], [196, 46, 38]], plinth: [-6, -6, 216, 96, 9], objects, wires, rest: "check", run: [0, 1, 2] }),
});
}
