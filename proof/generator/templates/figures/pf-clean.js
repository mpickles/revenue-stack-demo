// Cleaning and testing: uneven raw tables reach a gate of tests; clean tables come out lined up; one bad row is stopped.
{
const { box, scene } = HLKit;
const ROWS = [20, 34, 48, 62], RAW = [52, 38, 60, 30];
const objects = [
  { name: "raw", parts: ROWS.map((y, i) => box(10, y, 10 + RAW[i], y + 8, 0, 5, 2, 0.8)) },
  { name: "stopped", parts: [box(64, 66, 92, 74, 0, 5, 2, 0.8)] },
  { name: "tests", at: [100, 45, 28], parts: [box(96, 8, 104, 14, 0, 30, 1.5, 0.6), box(96, 76, 104, 82, 0, 30, 1.5, 0.6), box(96, 8, 104, 82, 30, 35, 1.5, 0.6)] },
  { name: "clean", parts: ROWS.slice(0, 3).map((y) => box(124, y, 206, y + 8, 0, 5, 2, 0.8)) },
];
const wires = [
  ...ROWS.slice(0, 3).map((y, i) => ({ on: ["raw", "tests"], pts: [[12 + RAW[i], y + 4], [96, y + 4]] })),
  ...ROWS.slice(0, 3).map((y) => ({ on: ["clean", "tests"], pts: [[104, y + 4], [124, y + 4]] })),
  { on: ["stopped"], dash: true, pts: [[92, 70], [96, 70]] },
];
window.hairline({
  name: "pf-clean",
  means: "Uneven raw tables reach a gate of tests. Three come out lined up; one bad row is stopped at the gate.",
  labels: { rest: "Point at a part", raw: "Raw tables: loaded from every source, uneven", tests: "808 tests: a failing test stops everything after it", clean: "215 clean models: what every report and screen reads", stopped: "A bad number: stopped before it reaches a client" },
  range: [5, 8, 10],
  tour: [[110, 160], [200, 120], [290, 190], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.4, fit: [[-6, -6, -5], [216, 96, -5], [216, -6, -5], [-6, 96, -5], [100, 8, 45], [100, 82, 45]], plinth: [-6, -6, 216, 96, 9], objects, wires, rest: "clean", hub: "tests", run: [1, 4] }),
});
}
