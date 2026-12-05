// The map of the platform: the sources feed part 1, which feeds 2, which feeds the web app; reports, the tracking audit
// and the budgets read from it. Every part opens its own page on a click.
{
const { box, cyl, scene } = HLKit;
const SRC = [8, 24, 40, 56, 72];
const objects = [
  { name: "sources", at: [12, 44, 4], parts: SRC.map((y) => box(4, y, 20, y + 10, 0, 6, 2, 0.8)) },
  { name: "data in", parts: [cyl(52, 44, 13, 0, 7), cyl(52, 44, 13, 9, 16)] },
  { name: "cleaning", at: [92, 44, 14], parts: [box(84, 30, 100, 58, 0, 10, 2.5, 1), box(86, 30, 98, 58, 10, 18, 2, 0.8)] },
  { name: "web app", parts: [box(122, 30, 150, 58, 0, 2, 3, 1), box(124, 30, 148, 34, 2, 26, 1.5, 0.6)] },
  { name: "reports", parts: [box(176, 4, 200, 22, 0, 3, 2, 0.8), box(179, 2, 203, 20, 3, 6, 2, 0.8)] },
  { name: "audit", parts: [cyl(188, 44, 8, 0, 4), cyl(188, 44, 2, 4, 16), cyl(188, 44, 6, 16, 19)] },
  { name: "budgets", parts: [0, 1, 2, 3].map((i) => box(178 + i * 6, 70, 182 + i * 6, 82, 0, 5 + i * 3, 0.8, 0.3)) },
];
const wires = [
  ...SRC.map((y) => ({ on: ["sources", "data in"], pts: [[20, y + 5], [30, y + 5], [30, 44], [39, 44]] })),
  { on: ["data in", "cleaning"], pts: [[65, 44], [84, 44]] },
  { on: ["cleaning", "web app"], pts: [[100, 44], [122, 44]] },
  { on: ["reports"], pts: [[150, 44], [164, 44], [164, 12], [176, 12]] },
  { on: ["audit"], pts: [[150, 44], [180, 44]] },
  { on: ["budgets"], pts: [[150, 44], [164, 44], [164, 76], [178, 76]] },
];
window.hairline({
  name: "map",
  means: "Map of the platform: the sources feed getting the data in, then cleaning and testing, then the web app; reports, the tracking audit and the budgets read from it.",
  range: [5, 8, 10],
  tour: [[110, 160], [200, 160], [310, 150], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.65, fit: [[-4, -2, -4], [208, 90, -4], [208, -2, -4], [-4, 90, -4], [136, 32, 26]], plinth: [-4, -2, 208, 90, 8], objects, wires, rest: "web app", run: [2, 5, 6, 7], go: { "data in": "platform-data-in.html", cleaning: "platform-clean.html", "web app": "platform-web-app.html", reports: "platform-reports.html", audit: "platform-audit.html", budgets: "platform-spend.html" } }),
});
}
