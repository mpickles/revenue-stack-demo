// The path one request takes: who is asking comes from Postgres, every number from the tested tables, and both go
// through one data layer to Claude, the web app or a report deck. The tabs beside the drawing pick a request (hl-set).
{
const { box, cyl, scene } = HLKit;
const objects = [
  { name: "pg", parts: [cyl(22, 18, 13, 0, 7), cyl(22, 18, 13, 9, 16)] },
  { name: "bq", parts: [cyl(22, 78, 13, 0, 7), cyl(22, 78, 13, 9, 16), cyl(22, 78, 13, 18, 25)] },
  { name: "dl", parts: [box(80, 20, 112, 76, 0, 18, 3, 1.2)], lines: (P) => [34, 48, 62].map((y) => HL.seg(P(86, y, 18.2), P(106, y, 18.2))).join("") },
  { name: "claude", parts: [box(164, 6, 196, 28, 0, 12, 3, 1.2)] },
  { name: "app", parts: [box(164, 38, 196, 60, 0, 12, 3, 1.2)] },
  { name: "deck", parts: [box(164, 72, 196, 92, 0, 3, 2, 0.8), box(167, 69, 199, 89, 3, 6, 2, 0.8)] },
];
const wires = [
  { tag: "pd", on: ["pg", "dl"], pts: [[35, 18], [60, 18], [60, 30], [80, 30]] },
  { tag: "bd", on: ["bq", "dl"], pts: [[35, 74], [60, 74], [60, 66], [80, 66]] },
  { tag: "dc", on: ["claude", "dl"], pts: [[112, 30], [140, 30], [140, 17], [164, 17]] },
  { tag: "da", on: ["app", "dl"], pts: [[112, 49], [164, 49]] },
  { tag: "bk", on: ["deck", "bq"], dash: true, pts: [[35, 84], [140, 84], [140, 80], [164, 80]] },
];
window.hairline({
  name: "request",
  means: "Who is asking comes from Postgres and every number from the tested tables; both go through one data layer to Claude, the web app or a report deck.",
  labels: { rest: "Point at a part", pg: "Postgres: the people and their clients", bq: "Tested tables: every number", dl: "The data layer: who is asking, their clients only, cache and cost cap", claude: "The team's Claude, through the connector", app: "The web app: client pages", deck: "Report decks: a draft for review" },
  range: [5, 8, 10],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[-6, -2, -5], [206, 98, -5], [206, -2, -5], [-6, 98, -5], [22, 78, 25], [96, 20, 28]], plinth: [-6, -2, 206, 98, 9], objects, wires, rest: "dl", legMs: 1000 }),
});
}
