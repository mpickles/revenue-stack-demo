// The nurture: Salesforce decides the stage and HubSpot hears it within minutes. Five emails over 90 days, with a gate
// before every email after the first that ends the run when the lead qualifies.
{
const { box, scene } = HLKit;
const E = [0, 1, 2, 3, 4].map((i) => 40 + i * 36);
const objects = [
  { name: "salesforce", parts: [box(10, 8, 46, 30, 0, 14, 3, 1.2)] },
  { name: "hubspot", parts: [box(10, 56, 46, 78, 0, 14, 3, 1.2)] },
  ...E.map((x, i) => ({ name: "email " + (i + 1), parts: [box(x + 26, 58, x + 48, 74, 0, 3, 1.5, 0.6)], lines: (P) => HL.open([P(x + 26, 58, 3.2), P(x + 37, 66, 3.2), P(x + 48, 58, 3.2)]) })),
  { name: "gates", at: [120, 66, 18], parts: E.slice(1).map((x) => box(x + 18, 54, x + 22, 80, 0, 22, 1, 0.4)) },
];
const wires = [
  { on: ["salesforce", "hubspot"], pts: [[24, 30], [24, 56]] },
  { on: ["salesforce", "hubspot"], dash: true, pts: [[32, 56], [32, 30]] },
  { on: ["hubspot", "email 1"], pts: [[46, 66], [66, 66]] },
  ...E.slice(1).map((x, i) => ({ on: ["gates", "email " + (i + 2)], pts: [[x + 12, 66], [x + 26, 66]] })),
];
window.hairline({
  name: "nurture-sync",
  means: "Salesforce decides each lead's stage and HubSpot hears it within minutes. Five emails follow, with a gate before every email after the first.",
  labels: { rest: "Point at a part", salesforce: "Salesforce: decides each lead's stage", hubspot: "HubSpot: sees the stage within minutes and acts on it", gates: "A gate before emails 2 to 5: has the fleet grown, has the stage changed, has the person unsubscribed?", "email 1": "Email 1: the day they ask", "email 2": "Email 2 of 5", "email 3": "Email 3 of 5", "email 4": "Email 4 of 5", "email 5": "Email 5: day 90, then one a quarter for a year" },
  range: [5, 8, 10],
  tour: [[90, 120], [90, 200], [250, 200], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.3, fit: [[-6, -6, -5], [216, 90, -5], [216, -6, -5], [-6, 90, -5], [24, 8, 24]], plinth: [-6, -6, 216, 90, 9], objects, wires, rest: "gates", run: [0, 2, 3, 4, 5, 6] }),
});
}
