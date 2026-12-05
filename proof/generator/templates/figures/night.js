// One night of data: four sources land in raw, dbt cleans them into staging and builds the tested marts, a check runs
// on every push, and the web app, the team's Claude, the decks and the alerts all read the same marts. The stepper
// beside the drawing lights each step (hl-set); pointing at a part names it.
{
const { box, scene } = HLKit;
const ROWS = [10, 32, 54, 76];
const objects = [
  { name: "src", at: [18, 46, 5], parts: ROWS.map((y) => box(4, y, 32, y + 14, 0, 8, 2.5, 1)) },
  { name: "raw", parts: [box(52, 8, 72, 92, 0, 9, 3, 1.2)] },
  { name: "stg", parts: [box(92, 8, 112, 92, 0, 12, 3, 1.2)] },
  { name: "mart", parts: [box(132, 8, 152, 92, 0, 15, 3, 1.2)] },
  { name: "ci", parts: [box(108, -26, 136, -10, 0, 12, 3, 1.2)], marks: (P) => HL.open([P(116, -18, 12.2), P(120, -14, 12.2), P(128, -22, 12.2)]) },
  { name: "con", at: [186, 46, 5], parts: ROWS.map((y) => box(172, y, 200, y + 14, 0, 8, 2.5, 1)) },
];
const wires = [
  ...ROWS.map((y) => ({ tag: "s", on: ["src", "raw"], pts: [[32, y + 7], [52, y + 7]] })),
  ...ROWS.map((y) => ({ tag: "rs", on: ["raw", "stg"], pts: [[72, y + 7], [92, y + 7]] })),
  ...ROWS.map((y) => ({ tag: "sm", on: ["stg", "mart"], pts: [[112, y + 7], [132, y + 7]] })),
  ...ROWS.map((y) => ({ tag: "c", on: ["mart", "con"], pts: [[152, y + 7], [172, y + 7]] })),
  { tag: "ci", on: ["ci"], dash: true, pts: [[114, -10], [102, -10], [102, 8]] },
  { tag: "ci", on: ["ci"], dash: true, pts: [[130, -10], [142, -10], [142, 8]] },
];
window.hairline({
  name: "night",
  means: "Four sources land in raw; staging cleans them; the marts are tested; a check runs on every push; four readers read the same marts.",
  labels: { rest: "Point at a part", src: "The sources: ad platforms, CRM leads, tasks and calls, tag containers", raw: "Raw: as delivered, never edited", stg: "Staging: cleaned, one shape, built at 5 am", mart: "Marts: daily facts and rollups, all tested", ci: "A check on every push: tested before it ships", con: "The readers: the web app, the team's Claude, report decks, alerts" },
  range: [5, 8, 10],
  mount: scene({ az: 22, k: 0.55, scale: 1.55, fit: [[-6, -30, -5], [206, 100, -5], [206, -30, -5], [-6, 100, -5], [122, -26, 22], [142, 8, 25]], plinth: [-6, -30, 206, 100, 9], objects, wires, rest: "mart", legMs: 1100 }),
});
}
