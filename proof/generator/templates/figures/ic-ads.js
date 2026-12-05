// Three ads, one each for North America, the UK and Europe
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [0, 1, 2].map((i) => ({ name: "ad " + (i + 1), parts: [panel(10 + i * 36, 38 + i * 36, 30 + i * 6, 0, 30, 2)], lines: (P) => [22, 16, 10].map((z, j) => HL.seg(P(14 + i * 36, 28 + i * 6 - 0.2, z), P(14 + i * 36 + [18, 14, 10][j], 28 + i * 6 - 0.2, z))).join("") }));
window.hairline({
  name: "ic-ads",
  means: "Three ads, one each for North America, the UK and Europe",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[0, 20, -4], [124, 56, -4], [124, 20, -4], [0, 56, -4], [60, 40, 34]], plinth: [0, 20, 124, 56, 6], az: 22, k: 0.55, scale: 2.2, objects, rest: "ad 1" }),
});
}
