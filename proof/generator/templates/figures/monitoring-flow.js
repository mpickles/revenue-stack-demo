// The two monitors: every hour a browser fills in the real form and the test lead is read in Salesforce; every day a
// watchdog reads new leads for lost tracking. Either one raises the Slack alert, and only when something is wrong.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "hourly", parts: [cyl(16, 24, 9, 0, 4), cyl(16, 24, 3, 4, 18), cyl(16, 24, 8, 18, 24)] },
  { name: "read", parts: [box(84, 14, 116, 34, 0, 14, 3, 1.2)] },
  { name: "daily", parts: [cyl(16, 74, 9, 0, 4), cyl(16, 74, 3, 4, 18), cyl(16, 74, 8, 18, 24)] },
  { name: "lost", ghost: true, parts: [box(84, 64, 116, 84, 0, 10, 3, 1.2)] },
  { name: "alert", parts: [box(168, 38, 196, 62, 0, 18, 3, 1.2)], marks: (P) => HL.seg(P(182, 45, 18.2), P(182, 52, 18.2)) + HL.seg(P(182, 55, 18.2), P(182, 55.6, 18.2)) },
];
const wires = [
  { on: ["hourly", "read"], pts: [[25, 24], [84, 24]] },
  { on: ["read", "alert"], dash: true, pts: [[116, 24], [140, 24], [140, 46], [168, 46]] },
  { on: ["daily", "lost"], pts: [[25, 74], [84, 74]] },
  { on: ["lost", "alert"], dash: true, pts: [[116, 74], [140, 74], [140, 54], [168, 54]] },
];
window.hairline({
  name: "monitoring-flow",
  means: "Every hour a test lead goes through the real form and is read in Salesforce; every day a watchdog reads new leads. Either raises the alert when something is wrong.",
  range: [5, 8, 10],
  tour: [[90, 140], [90, 230], [320, 170], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[-6, 2, -5], [204, 96, -5], [204, 2, -5], [-6, 96, -5], [16, 24, 34]], plinth: [-6, 2, 204, 96, 9], objects, wires, rest: "alert", run: [0, 1, 2, 3] }),
});
}
