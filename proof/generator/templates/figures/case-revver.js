// Revver: qualified leads a month, as bars on a plinth. Level, one low month, then the climb to 5x. The owner's call
// (Dec 4): no month names and no caption, just the bars and the 5x beside them.
{
const { box, scene } = HLKit;
const H = [6, 6.5, 6, 7, 6.5, 3.5, 9, 15, 26, 30, 32];
const bar = (i) => box(10 + i * 18, 30, 22 + i * 18, 46, 0, H[i] * 1.6, 1.5, 0.6);
const objects = [
  { name: "start", parts: [0, 1, 2, 3, 4].map(bar) },
  { name: "low", cls: "fault", parts: [bar(5)] },
  { name: "rebuild", parts: [6, 7].map(bar) },
  { name: "after", parts: [8, 9, 10].map(bar) },
];
window.hairline({
  name: "case-revver",
  means: "Qualified leads a month: level, one low month, then a climb to five times the start.",
  labels: { rest: "", start: "The start: a handful of expensive qualified leads a month", low: "The worst month yet, and the reason to dig in", rebuild: "Measurable again: new ads and landing pages", after: "5x the qualified leads, at 73% lower cost each" },
  range: [4, 6, 8],
  tour: [[110, 180], [190, 190], [300, 120], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.65, fit: [[0, 22, -5], [212, 54, -5], [212, 22, -5], [0, 54, -5], [190, 38, 51 + 8]], plinth: [0, 22, 212, 54, 6], objects, rest: "after" }),
});
}
