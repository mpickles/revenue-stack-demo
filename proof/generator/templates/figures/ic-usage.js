// Bars rising week by week
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const H = [3, 4, 6, 7, 9, 12, 14, 17];
const objects = [{ name: "weeks", parts: H.map((h, i) => box(6 + i * 14, 30, 16 + i * 14, 46, 0, h * 1.6, 1.2, 0.5)) }];
window.hairline({
  name: "ic-usage",
  means: "Bars rising week by week",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[0, 20, -4], [120, 56, -4], [120, 20, -4], [0, 56, -4], [110, 38, 30]], plinth: [0, 20, 120, 56, 6], az: 22, k: 0.55, scale: 2.4, objects, rest: "weeks" }),
});
}
