// Data read per day, before and after, for three parts of the system. Bars to scale: 30 GB stands 30 units tall.
{
const { box, scene } = HLKit;
const PARTS = [["build", 30, 7.5], ["screens", 7.1, 1.7], ["scripts", 9.1, 1.3]];
const objects = PARTS.map(([name, a, b], i) => ({ name, parts: [box(20 + i * 62, 30, 40 + i * 62, 50, 0, a * 1.4, 2, 0.8), box(46 + i * 62, 30, 66 + i * 62, 50, 0, Math.max(1.2, b * 1.4), 2, 0.8)] }));
window.hairline({
  name: "dataread",
  means: "Three pairs of bars: data read per day before and after, for the morning build, the screens in the app and the scripts outside the build.",
  range: [4, 6, 8],
  tour: [[110, 170], [210, 190], [300, 200], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.75, fit: [[4, 20, -4], [200, 60, -4], [200, 20, -4], [4, 60, -4], [30, 40, 50]], plinth: [4, 20, 200, 60, 7], objects, rest: "build" }),
});
}
