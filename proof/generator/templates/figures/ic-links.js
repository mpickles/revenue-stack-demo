// Many other sites linking in to one site
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const R = [[10, 10], [10, 40], [10, 70], [40, 74], [80, 74], [110, 70], [110, 10], [80, 6]];
const objects = [
  { name: "sites", parts: R.map(([x, y]) => cyl(x, y, 5, 0, 6)) },
  { name: "site", parts: [box(48, 28, 76, 52, 0, 14, 3, 1.2)] },
];
const wires = R.map(([x, y]) => ({ on: ["sites", "site"], pts: [[x, y], [62, 40]] }));
window.hairline({
  name: "ic-links",
  means: "Many other sites linking in to one site",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, wires, rest: "site", hub: "site", run: [0, 3, 6] }),
});
}
