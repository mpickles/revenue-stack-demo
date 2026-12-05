// A budget meter with a limit line and daily bars
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const D = [7, 9, 8, 10, 9, 11, 12, 10, 12, 13];
const objects = [
  { name: "spend", parts: D.map((h, i) => box(8 + i * 10, 30, 14 + i * 10, 46, 0, h * 1.6, 1, 0.4)) },
  { name: "budget", at: [60, 28, 24], parts: [hullOf([[4, 27, 24], [114, 27, 24], [4, 29, 24], [114, 29, 24], [4, 27, 25.4], [114, 27, 25.4], [4, 29, 25.4], [114, 29, 25.4]])] },
];
window.hairline({
  name: "ic-budget",
  means: "A budget meter with a limit line and daily bars",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[0, 20, -4], [120, 56, -4], [120, 20, -4], [0, 56, -4], [60, 38, 30]], plinth: [0, 20, 120, 56, 6], az: 22, k: 0.55, scale: 2.4, objects, rest: "budget" }),
});
}
