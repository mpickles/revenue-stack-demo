// A dot connected by a dashed line to a table
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [
  { name: "claude", parts: [cyl(18, 40, 9, 0, 6), cyl(18, 40, 5, 6, 14)] },
  { name: "table", parts: [box(56, 14, 116, 66, 0, 4, 2.5, 1)], lines: (P) => [27, 40, 53].map((y) => HL.seg(P(58, y, 4.2), P(114, y, 4.2))).join("") + [76, 96].map((x) => HL.seg(P(x, 16, 4.2), P(x, 64, 4.2))).join("") },
];
const wires = [{ on: ["claude", "table"], dash: true, pts: [[27, 40], [56, 40]] }];
window.hairline({
  name: "ic-claude-table",
  means: "A dot connected by a dashed line to a table",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, wires, rest: "table", hub: "claude", run: [0] }),
});
}
