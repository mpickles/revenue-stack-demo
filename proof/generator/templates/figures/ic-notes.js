// A notes page with a new entry at the top
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [
  { name: "page", depth: -100, parts: [box(20, 6, 100, 78, 0, 2, 3, 1)], lines: (P) => [40, 48, 56, 64].map((y, i) => HL.seg(P(28, y, 2.2), P(28 + [60, 44, 56, 36][i], y, 2.2))).join("") },
  { name: "entry", parts: [box(26, 12, 94, 30, 2, 7, 2.5, 1)], marks: (P) => HL.seg(P(32, 21, 7.2), P(76, 21, 7.2)) },
];
window.hairline({
  name: "ic-notes",
  means: "A notes page with a new entry at the top",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, rest: "entry" }),
});
}
