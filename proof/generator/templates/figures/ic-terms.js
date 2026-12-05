// A list of search terms with two struck out
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const ROWS = [8, 22, 36, 50, 64];
const objects = [
  { name: "terms", depth: -100, parts: [box(14, 2, 106, 78, 0, 2, 3, 1)], lines: (P) => [0, 2, 4].map((i) => HL.seg(P(22, ROWS[i] + 5, 2.2), P(22 + [64, 50, 58][i / 2], ROWS[i] + 5, 2.2))).join("") },
  { name: "excluded", cls: "fault", parts: [1, 3].map((i) => box(18, ROWS[i], 102, ROWS[i] + 10, 2, 5, 2, 0.8)), marks: (P) => [1, 3].map((i) => HL.seg(P(24, ROWS[i] + 5, 5.2), P(96, ROWS[i] + 5, 5.2))).join("") },
];
window.hairline({
  name: "ic-terms",
  means: "A list of search terms with two struck out",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, rest: "excluded" }),
});
}
