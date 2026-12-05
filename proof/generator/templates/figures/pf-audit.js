// The tracking audit: the path a lead's tracking takes, site to CRM, with the nightly audit in the middle checking every link.
{
const { box, cyl, scene } = HLKit;
const STEPS = [["site", "The site's form", 22, 22], ["tag manager", "Tag Manager: the tags that should fire", 70, 14], ["ga4", "GA4: the conversion event", 122, 22], ["google ads", "Google Ads: the conversion it learns from", 172, 14], ["crm", "The CRM: where the lead lands", 196, 62]];
const objects = [
  ...STEPS.map(([name, , x, y]) => ({ name, parts: [box(x - 10, y - 7, x + 10, y + 7, 0, 10, 2.5, 1)] })),
  { name: "audit", parts: [cyl(96, 70, 11, 0, 5), cyl(96, 70, 2, 5, 22), cyl(96, 70, 8, 22, 26)] },
  { name: "alert", parts: [box(26, 64, 52, 84, 0, 14, 3, 1.2)], marks: (P) => HL.seg(P(39, 70, 14.2), P(39, 76, 14.2)) + HL.seg(P(39, 79, 14.2), P(39, 79.6, 14.2)) },
];
const chain = STEPS.slice(1).map(([name, , x, y], i) => ({ on: [STEPS[i][0], name], pts: [[STEPS[i][2] + 10, STEPS[i][3]], [x - 10, y]] }));
const wires = [
  ...chain,
  ...STEPS.map(([name, , x, y]) => ({ on: [name], dash: true, pts: [[96, 70], [x, y + 7]] })),
  { on: ["alert"], pts: [[85, 74], [52, 74]] },
];
window.hairline({
  name: "pf-audit",
  means: "A lead's tracking runs from the site to the CRM. The nightly audit in the middle checks every link and raises a morning alert.",
  labels: Object.assign({ rest: "Point at a part", audit: "The audit: checks every client's tracking every night", alert: "The morning alert: what broke, and for which client" }, Object.fromEntries(STEPS.map((s) => [s[0], s[1]]))),
  range: [5, 8, 10],
  tour: [[200, 190], [120, 220], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.4, fit: [[-6, -6, -5], [216, 96, -5], [216, -6, -5], [-6, 96, -5], [96, 70, 36], [70, 14, 20]], plinth: [-6, -6, 216, 96, 9], objects, wires, rest: "audit", hub: "audit", run: [4, 5, 6, 7, 8, 9, 10] }),
});
}
