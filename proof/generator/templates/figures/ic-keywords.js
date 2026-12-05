// Scattered keywords sorted into three tidy groups, one highlighted
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const S = [[8, 10], [22, 30], [12, 50], [30, 64], [6, 70], [28, 12], [18, 40]];
const objects = [
  { name: "scattered", parts: S.map(([x, y]) => box(x, y, x + 6, y + 6, 0, 5, 1, 0.4)) },
  { name: "groups", parts: [12, 62].flatMap((y) => [0, 1, 2].map((i) => box(66 + i * 10, y, 72 + i * 10, y + 6, 0, 5, 1, 0.4))) },
  { name: "theme", parts: [0, 1, 2].map((i) => box(66 + i * 10, 37, 72 + i * 10, 43, 0, 5, 1, 0.4)) },
];
const wires = [{ on: ["theme"], pts: [[40, 40], [64, 40]] }];
window.hairline({
  name: "ic-keywords",
  means: "Scattered keywords sorted into three tidy groups, one highlighted",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, wires, rest: "theme", run: [0] }),
});
}
