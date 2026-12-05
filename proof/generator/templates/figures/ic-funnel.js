// A click becomes a lead, and the lead becomes a deal
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [
  { name: "click", parts: [cyl(14, 40, 6, 0, 6)] },
  { name: "lead", parts: [box(44, 30, 66, 50, 0, 10, 2.5, 1)] },
  { name: "deal", parts: [box(90, 24, 118, 56, 0, 16, 3, 1.2)] },
];
const wires = [{ on: ["click", "lead"], pts: [[20, 40], [44, 40]] }, { on: ["lead", "deal"], pts: [[66, 40], [90, 40]] }];
window.hairline({
  name: "ic-funnel",
  means: "A click becomes a lead, and the lead becomes a deal",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, wires, rest: "deal", run: [0, 1] }),
});
}
