// Budgets: the month's spend so far, the projection to month end, the budget line, the recommended daily budget, and the search terms.
{
const { box, hullOf, scene } = HLKit;
const DAYS = [10, 13, 11, 15, 12, 14, 16, 13, 15, 17, 14, 16, 18, 15];
const objects = [
  { name: "spend", parts: DAYS.map((h, i) => box(12 + i * 8, 30, 17 + i * 8, 40, 0, h * 1.6, 1, 0.4)) },
  { name: "projection", parts: [0, 1, 2, 3, 4, 5].map((i) => box(124 + i * 8, 30, 129 + i * 8, 40, 0, 24, 1, 0.4)) },
  { name: "budget", at: [90, 28, 30], parts: [hullOf([[8, 27, 30], [176, 27, 30], [8, 29, 30], [176, 29, 30], [8, 27, 31.5], [176, 27, 31.5], [8, 29, 31.5], [176, 29, 31.5]])] },
  { name: "recommend", parts: [box(186, 26, 210, 44, 0, 14, 3, 1.2)], marks: (P) => HL.seg(P(192, 35, 14.2), P(204, 35, 14.2)) + HL.seg(P(198, 31, 14.2), P(198, 39, 14.2)) },
  { name: "terms", parts: [box(60, 62, 140, 86, 0, 4, 2.5, 1)], lines: (P) => [67, 73, 79].map((y, i) => HL.seg(P(68, y, 4.2), P(68 + [44, 60, 36][i], y, 4.2))).join(""), marks: (P) => HL.seg(P(68, 73, 4.4), P(128, 73, 4.4)) },
];
const wires = [{ on: ["recommend", "projection"], pts: [[172, 35], [186, 35]] }, { on: ["terms"], dash: true, pts: [[140, 74], [198, 74], [198, 44]] }];
window.hairline({
  name: "pf-spend",
  means: "A month of daily spend rising toward a budget line, the projection to month end, a recommended daily budget, and the search terms to exclude.",
  labels: { rest: "Point at a part", spend: "Spend so far this month, day by day", projection: "The projection: where the month will land", budget: "The month's budget", recommend: "The recommended daily budget: a person approves it", terms: "Search terms: the review suggests what to exclude" },
  range: [5, 8, 10],
  tour: [[120, 150], [250, 150], [200, 220], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.45, fit: [[-6, -6, -5], [216, 96, -5], [216, -6, -5], [-6, 96, -5], [100, 30, 40]], plinth: [-6, -6, 216, 96, 9], objects, wires, rest: "recommend", run: [0, 1] }),
});
}
