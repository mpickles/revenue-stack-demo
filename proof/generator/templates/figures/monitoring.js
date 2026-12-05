// Monitoring: every hour a test lead goes through the real form to Salesforce; every day the tracking on new leads is
// read. Both stay quiet unless something breaks, and then the alert goes up.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "hourly", parts: [cyl(20, 30, 9, 0, 4), cyl(20, 30, 3, 4, 18), cyl(20, 30, 8, 18, 24)] },
  { name: "form", parts: [box(56, 18, 92, 44, 0, 14, 3, 1.2)], lines: (P) => [25, 31, 37].map((y) => HL.seg(P(62, y, 14.2), P(86, y, 14.2))).join("") },
  { name: "salesforce", parts: [box(130, 18, 166, 44, 0, 14, 3, 1.2)] },
  { name: "daily", parts: [cyl(148, 74, 9, 0, 4), cyl(148, 74, 3, 4, 18), cyl(148, 74, 8, 18, 24)] },
  { name: "alert", parts: [box(186, 22, 210, 46, 0, 18, 3, 1.2)], marks: (P) => HL.seg(P(198, 30, 18.2), P(198, 37, 18.2)) + HL.seg(P(198, 40, 18.2), P(198, 40.6, 18.2)) },
];
const wires = [
  { on: ["hourly", "form"], pts: [[29, 30], [56, 30]] },
  { on: ["form", "salesforce"], pts: [[92, 31], [130, 31]] },
  { on: ["daily", "salesforce"], dash: true, pts: [[148, 65], [148, 44]] },
  { on: ["alert"], pts: [[166, 34], [186, 34]] },
];
window.hairline({
  name: "monitoring",
  means: "Every hour a test lead goes through the real form to Salesforce; every day the tracking on new leads is read. An alert goes up only when something breaks.",
  labels: { rest: "Point at a part", hourly: "The hourly check: a test lead through the real form", form: "The real form, filled in the way a visitor would", salesforce: "Salesforce: where the test lead must land", daily: "The daily check: new leads that lost their tracking", alert: "The alert: silent on a clean run, 5 of 5 planted failures caught" },
  range: [5, 8, 10],
  tour: [[90, 170], [220, 160], [250, 220], [330, 160], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.45, fit: [[-6, -6, -5], [216, 90, -5], [216, -6, -5], [-6, 90, -5], [20, 30, 34]], plinth: [-6, -6, 216, 90, 9], objects, wires, rest: "alert", run: [0, 1, 3] }),
});
}
