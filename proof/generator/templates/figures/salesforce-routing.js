// Lead routing: the demo form, the Flow that judges each lead by fleet size, the queues it can land in, and the deal
// that keeps the ad click.
{
const { box, cyl, scene } = HLKit;
const Q = [["nurture", "Nurture: under 20 vehicles", 12], ["small business", "Small Business: 20 to 49 vehicles", 32], ["mid-market", "Mid-market: 50 to 499 vehicles", 52], ["enterprise", "Enterprise: 500 vehicles or more", 72], ["review", "Needs Review: no fleet size, or a free email", 92]];
const objects = [
  { name: "form", parts: [box(8, 38, 40, 66, 0, 12, 3, 1.2)], lines: (P) => [46, 52, 58].map((y) => HL.seg(P(14, y, 12.2), P(34, y, 12.2))).join("") },
  { name: "flow", parts: [cyl(78, 52, 13, 0, 6), cyl(78, 52, 9, 6, 16)] },
  ...Q.map(([name, , y]) => ({ name, parts: [box(122, y - 6, 156, y + 4, 0, 8, 2.5, 1)] })),
  { name: "deal", parts: [box(180, 44, 210, 62, 0, 16, 3, 1.2)] },
];
const wires = [
  { on: ["form", "flow"], pts: [[40, 52], [65, 52]] },
  ...Q.map(([name, , y]) => ({ on: [name], pts: [[91, 52], [106, 52], [106, y - 1], [122, y - 1]] })),
  { on: ["deal", "mid-market"], pts: [[156, 51], [180, 51]] },
];
window.hairline({
  name: "salesforce-routing",
  means: "A demo request reaches the Flow, which sends it to one of five queues by fleet size; a qualified lead becomes a deal and keeps its ad click.",
  labels: Object.assign({ rest: "Point at a part", form: "The demo form: asks how many vehicles", flow: "The Flow: sets the stage, the campaign and the owner", deal: "The deal: the click ID, UTMs and consent survive the conversion" }, Object.fromEntries(Q.map((q) => [q[0], q[1]]))),
  range: [5, 8, 10],
  tour: [[90, 170], [160, 160], [260, 160], [330, 170], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.4, fit: [[-6, -6, -5], [216, 102, -5], [216, -6, -5], [-6, 102, -5], [78, 52, 26]], plinth: [-6, -6, 216, 102, 9], objects, wires, rest: "flow", hub: "flow", run: [0, 3, 6] }),
});
}
