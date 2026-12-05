// EventMobi: the year before = 100, against the year after, for the three figures Upgrow published.
{
const { box, scene } = HLKit;
const PAIRS = [["revenue", 180, "Paid search revenue: +80% year over year"], ["customers", 158, "New customers: +58%"], ["roas", 156, "Return on ad spend: +56%"]];
const objects = PAIRS.map(([name, after], i) => ({ name, parts: [box(16 + i * 64, 30, 34 + i * 64, 48, 0, 24, 2, 0.8), box(40 + i * 64, 30, 58 + i * 64, 48, 0, 24 * after / 100, 2, 0.8)] }));
window.hairline({
  name: "case-eventmobi",
  means: "Three pairs of bars: the year before set to 100, beside the year after. Revenue 180, new customers 158, return on ad spend 156.",
  labels: Object.assign({ rest: "Point at a pair: the year before = 100, then the year after" }, Object.fromEntries(PAIRS.map((p) => [p[0], p[2]]))),
  range: [4, 6, 8],
  tour: [[120, 170], [200, 180], [290, 190], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.75, fit: [[0, 20, -5], [196, 58, -5], [196, 20, -5], [0, 58, -5], [49, 39, 43 + 8]], plinth: [0, 20, 196, 58, 6], objects, rest: "revenue" }),
});
}
