// One lead, from the form to the deal: saved, judged by the Flows, converted with its click ID, checked in the reports,
// and readable by Google's Salesforce connector.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "form", parts: [box(6, 16, 34, 36, 0, 12, 3, 1.2)], lines: (P) => [22, 27, 32].map((y) => HL.seg(P(11, y, 12.2), P(29, y, 12.2))).join("") },
  { name: "saved", parts: [box(56, 16, 84, 36, 0, 8, 3, 1.2)] },
  { name: "lead", parts: [cyl(122, 26, 12, 0, 6), cyl(122, 26, 12, 8, 14)] },
  { name: "flows", parts: [cyl(178, 26, 13, 0, 6), cyl(178, 26, 9, 6, 16)] },
  { name: "converts", parts: [box(164, 66, 194, 86, 0, 14, 3, 1.2)] },
  { name: "reports", parts: [2, 9, 16].map((h, i) => box(106 + i * 10, 68, 113 + i * 10, 84, 0, h + 6, 1, 0.4)) },
  { name: "google ads", ghost: true, parts: [box(42, 66, 72, 86, 0, 10, 3, 1.2)] },
];
const wires = [
  { on: ["form", "saved"], pts: [[34, 26], [56, 26]] },
  { on: ["saved", "lead"], pts: [[84, 26], [110, 26]] },
  { on: ["lead", "flows"], pts: [[134, 26], [165, 26]] },
  { on: ["flows", "converts"], pts: [[178, 39], [178, 66]] },
  { on: ["converts", "reports"], pts: [[164, 76], [136, 76]] },
  { on: ["google ads", "reports"], pts: [[106, 76], [72, 76]] },
];
window.hairline({
  name: "routing-flow",
  means: "One lead from the form to the deal: saved, judged and routed by the Flows, converted with its click ID kept, checked in the reports, and readable by Google.",
  range: [5, 8, 10],
  tour: [[80, 150], [200, 140], [320, 150], [310, 220], [170, 240], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[-6, 4, -5], [204, 96, -5], [204, 4, -5], [-6, 96, -5], [178, 26, 26]], plinth: [-6, 4, 204, 96, 9], objects, wires, rest: "flows", run: [0, 1, 2, 3, 4, 5], legMs: 600 }),
});
}
