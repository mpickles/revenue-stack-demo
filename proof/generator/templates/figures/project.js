// The GTM system as one path: leads from the ads reach the tracked site, the routing gives each one an owner or a
// nurture, the nurture keeps the rest warm, and the monitors watch all of it.
{
const { box, cyl, scene } = HLKit;
const D = [[10, 26], [20, 40], [8, 52], [22, 64], [12, 76]];
const Q = [26, 50, 74];
const objects = [
  { name: "ads", at: [15, 50, 5], parts: D.map(([x, y]) => cyl(x, y, 4, 0, 8)) },
  { name: "site", at: [48, 50, 22], parts: [box(44, 14, 52, 20, 0, 30, 1.5, 0.6), box(44, 80, 52, 86, 0, 30, 1.5, 0.6), box(44, 14, 52, 86, 30, 36, 1.5, 0.6)] },
  { name: "routing", parts: [cyl(90, 50, 12, 0, 6), cyl(90, 50, 8, 6, 15)] },
  { name: "owners", at: [132, 40, 6], parts: Q.slice(0, 2).map((y) => box(122, y - 6, 146, y + 4, 0, 9, 2.5, 1)) },
  { name: "nurture", at: [170, 76, 4], parts: [0, 1, 2].map((i) => box(126 + i * 26, 70, 144 + i * 26, 82, 0, 3, 1.5, 0.6)) },
  { name: "monitoring", parts: [cyl(196, 22, 9, 0, 4), cyl(196, 22, 3, 4, 20), cyl(196, 22, 8, 20, 26)] },
];
const wires = [
  ...D.map(([x, y]) => ({ on: ["ads"], pts: [[x + 4, y], [44, y]] })),
  { on: ["site", "routing"], pts: [[52, 50], [78, 50]] },
  ...Q.slice(0, 2).map((y) => ({ on: ["owners"], pts: [[102, 50], [110, 50], [110, y - 1], [122, y - 1]] })),
  { on: ["nurture"], pts: [[102, 50], [110, 50], [110, 76], [126, 76]] },
  { on: ["monitoring"], dash: true, pts: [[188, 22], [48, 22], [48, 14]] },
  { on: ["monitoring"], dash: true, pts: [[196, 31], [196, 50], [146, 50]] },
];
window.hairline({
  name: "project",
  means: "Leads from the ads reach the tracked site; the routing gives each one an owner or a nurture; the monitors watch the whole path.",
  labels: { rest: "Point at a part", ads: "Leads from an ad, each with a click ID", site: "1. The tracked site: nothing stored until the visitor agrees", routing: "2. The routing: a stage, a campaign and an owner", owners: "Owned leads: a sales queue by fleet size", nurture: "3. The nurture: five emails, stopped the day the lead qualifies", monitoring: "4. The monitors: a test lead every hour, the tracking every day" },
  range: [5, 8, 10],
  tour: [[110, 160], [190, 160], [300, 200], [340, 110], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.4, fit: [[-6, -6, -5], [216, 100, -5], [216, -6, -5], [-6, 100, -5], [48, 14, 46], [196, 22, 36]], plinth: [-6, -6, 216, 100, 9], objects, wires, rest: "routing", run: [2, 5, 6, 8] }),
});
}
