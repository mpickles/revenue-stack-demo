// What the site does with a click ID: land, meet the banner, reject or accept, submit, and the two places the lead goes.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "land", parts: [box(6, 40, 34, 60, 0, 10, 3, 1.2)] },
  { name: "banner", at: [56, 50, 20], parts: [box(52, 26, 60, 32, 0, 28, 1.5, 0.6), box(52, 68, 60, 74, 0, 28, 1.5, 0.6), box(52, 26, 60, 74, 28, 33, 1.5, 0.6)] },
  { name: "reject", ghost: true, parts: [box(82, 4, 112, 24, 0, 8, 3, 1.2)] },
  { name: "accept", parts: [box(82, 76, 112, 96, 0, 10, 3, 1.2)] },
  { name: "submit", parts: [box(130, 40, 158, 60, 0, 12, 3, 1.2)], lines: (P) => [46, 51, 56].map((y) => HL.seg(P(135, y, 12.2), P(153, y, 12.2))).join("") },
  { name: "ga4", parts: [cyl(194, 20, 11, 0, 7), cyl(194, 20, 11, 9, 16)] },
  { name: "hubspot", parts: [box(180, 70, 208, 90, 0, 12, 3, 1.2)] },
];
const wires = [
  { on: ["land", "banner"], pts: [[34, 50], [52, 50]] },
  { on: ["reject"], dash: true, pts: [[56, 26], [56, 14], [82, 14]] },
  { on: ["accept"], pts: [[56, 74], [56, 86], [82, 86]] },
  { on: ["reject"], dash: true, pts: [[112, 14], [144, 14], [144, 40]] },
  { on: ["accept", "submit"], pts: [[112, 86], [144, 86], [144, 60]] },
  { on: ["ga4"], pts: [[158, 50], [170, 50], [170, 20], [183, 20]] },
  { on: ["hubspot"], pts: [[158, 50], [170, 50], [170, 80], [180, 80]] },
];
window.hairline({
  name: "tracked-site-flow",
  means: "A visitor lands with a click ID, meets the consent banner, rejects or accepts, submits the form, and the lead goes to GA4 and HubSpot.",
  range: [5, 8, 10],
  tour: [[100, 170], [200, 230], [270, 160], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[-6, -2, -5], [214, 102, -5], [214, -2, -5], [-6, 102, -5], [56, 26, 45]], plinth: [-6, -2, 214, 102, 9], objects, wires, rest: "banner", run: [0, 2, 4, 6] }),
});
}
