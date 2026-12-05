// The nurture flow: the form writes to both systems, Salesforce sets the stage, the sync carries it to HubSpot, and
// before every email after the first the stage is checked again.
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "form", parts: [box(4, 40, 30, 60, 0, 12, 3, 1.2)] },
  { name: "salesforce", parts: [box(48, 14, 80, 34, 0, 14, 3, 1.2)] },
  { name: "stage", parts: [box(96, 16, 124, 32, 0, 6, 2.5, 1)] },
  { name: "sync", parts: [cyl(64, 70, 8, 0, 5), cyl(64, 70, 5, 5, 11)] },
  { name: "hubspot", parts: [box(96, 60, 128, 80, 0, 14, 3, 1.2)] },
  { name: "emails", parts: [0, 1, 2].map((i) => box(146 + i * 3, 62 - i * 3, 168 + i * 3, 76 - i * 3, i * 2.5, i * 2.5 + 2.5, 1.5, 0.6)) },
  { name: "check", at: [188, 50, 18], parts: [box(186, 40, 190, 60, 0, 26, 1, 0.4)] },
  { name: "stop", ghost: true, parts: [box(176, 6, 206, 24, 0, 8, 3, 1.2)] },
];
const wires = [
  { on: ["form", "salesforce"], pts: [[30, 46], [40, 46], [40, 24], [48, 24]] },
  { on: ["form", "hubspot"], pts: [[30, 54], [40, 54], [40, 84], [112, 84], [112, 80]] },
  { on: ["salesforce", "stage"], pts: [[80, 24], [96, 24]] },
  { on: ["sync", "salesforce"], pts: [[64, 34], [64, 62]] },
  { on: ["sync", "hubspot"], pts: [[72, 70], [96, 70]] },
  { on: ["emails"], pts: [[128, 70], [146, 70]] },
  { on: ["check", "emails"], pts: [[174, 60], [186, 60]] },
  { on: ["stop", "check"], dash: true, pts: [[188, 40], [188, 24]] },
];
window.hairline({
  name: "nurture-flow",
  means: "The form writes to Salesforce and HubSpot; Salesforce sets the stage and the sync carries it over; the emails go out, with a check before each one after the first.",
  range: [5, 8, 10],
  tour: [[110, 140], [200, 200], [320, 170], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[-6, 0, -5], [212, 92, -5], [212, 0, -5], [-6, 92, -5], [188, 50, 36]], plinth: [-6, 0, 212, 92, 9], objects, wires, rest: "check", run: [0, 3, 4, 5, 6, 7] }),
});
}
