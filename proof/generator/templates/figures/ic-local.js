// A list of local search results with the first one highlighted
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [
  { name: "results", parts: [28, 44, 60].map((y) => box(18, y, 102, y + 12, 0, 3, 2, 0.8)) },
  { name: "first", parts: [box(14, 8, 106, 22, 0, 9, 2.5, 1)], marks: (P) => HL.seg(P(22, 15, 9.2), P(70, 15, 9.2)) },
];
window.hairline({
  name: "ic-local",
  means: "A list of local search results with the first one highlighted",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, rest: "first" }),
});
}
