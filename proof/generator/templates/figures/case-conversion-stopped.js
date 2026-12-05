// A conversion that stopped counting: daily conversions as bars, nine empty days, then back; the ad clicks run level
// above them the whole time.
{
const { box, hullOf, scene } = HLKit;
const N = 34, GAP = [14, 23], h = (i) => 7 + ((i * 7) % 5);
const bar = (i) => box(6 + i * 6, 34, 10 + i * 6, 46, 0, h(i), 0.8, 0.3);
const days = [...Array(N).keys()];
const rod = (y) => hullOf([[4, y, 22], [210, y, 22], [4, y + 1.6, 22], [210, y + 1.6, 22], [4, y, 23.4], [210, y, 23.4], [4, y + 1.6, 23.4], [210, y + 1.6, 23.4]]);
const objects = [
  { name: "clicks", at: [107, 30, 22], parts: [rod(30)] },
  { name: "before", parts: days.filter((i) => i < GAP[0]).map(bar) },
  { name: "gap", cls: "fault", parts: [box(6 + GAP[0] * 6, 34, 6 + GAP[1] * 6 - 2, 46, 0, 1, 0.8, 0.3)] },
  { name: "after", parts: days.filter((i) => i >= GAP[1]).map(bar) },
];
window.hairline({
  name: "case-conversion-stopped",
  means: "Daily conversions as bars under a level line of ad clicks. The bars stop for 9 days while the clicks hold, then come back after the rebuild.",
  labels: { rest: "Point at the days", clicks: "Ad clicks: level the whole time, so demand never dropped", before: "Before: about 50 conversions a week", gap: "9 days with none recorded, from the goal cleanup to the rebuild", after: "After the rebuild: the conversions came back" },
  range: [4, 6, 8],
  tour: [[100, 190], [200, 200], [300, 190], [200, 130], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.75, fit: [[0, 24, -5], [214, 52, -5], [214, 24, -5], [0, 52, -5], [107, 30, 24 + 8]], plinth: [0, 24, 214, 52, 6], objects, rest: "gap" }),
});
}
