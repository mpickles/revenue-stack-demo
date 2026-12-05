// The tracked site: visitors from an ad reach the consent banner. Past it, only with consent, Tag Manager fires,
// GA4 counts one conversion and the form carries the click ID into the CRM.
{
const { box, cyl, scene } = HLKit;
const V = [[14, 18], [26, 34], [12, 50], [28, 66], [16, 80]];
const objects = [
  { name: "visitors", at: [20, 50, 6], parts: V.map(([x, y]) => cyl(x, y, 5, 0, 10)) },
  { name: "banner", at: [64, 48, 26], parts: [box(60, 8, 68, 14, 0, 34, 1.5, 0.6), box(60, 82, 68, 88, 0, 34, 1.5, 0.6), box(60, 8, 68, 88, 34, 40, 1.5, 0.6)] },
  { name: "tag manager", parts: [box(100, 14, 134, 38, 0, 12, 3, 1.2)] },
  { name: "ga4", parts: [cyl(178, 26, 12, 0, 8), cyl(178, 26, 12, 10, 18)] },
  { name: "crm", parts: [box(156, 58, 200, 84, 0, 14, 3, 1.2)] },
];
const wires = [
  ...V.map(([x, y], i) => ({ on: ["visitors"], pts: [[x + 5, y], [60, y]] })),
  { on: ["tag manager"], pts: [[68, 26], [100, 26]] },
  { on: ["ga4", "tag manager"], pts: [[134, 26], [166, 26]] },
  { on: ["crm"], pts: [[68, 70], [156, 70]] },
];
window.hairline({
  name: "tracked-site",
  means: "Visitors from an ad reach the consent banner. Past it, only with consent, tags fire, GA4 counts one conversion and the form carries the click ID into the CRM.",
  labels: { rest: "Point at a part", visitors: "Visitors from an ad: the click ID waits in memory", banner: "The consent banner: nothing is stored until Accept", "tag manager": "Tag Manager: tags fire only after consent", ga4: "GA4: one conversion event per form fill", crm: "The CRM: the form carries the click ID and UTM values" },
  range: [5, 8, 10],
  tour: [[80, 150], [170, 130], [290, 200], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.4, fit: [[-6, -6, -5], [216, 100, -5], [216, -6, -5], [-6, 100, -5], [64, 8, 50], [64, 88, 50]], plinth: [-6, -6, 216, 100, 9], objects, wires, rest: "banner", hub: "banner", run: [1, 5, 6] }),
});
}
