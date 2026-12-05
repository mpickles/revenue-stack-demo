// Getting the data in: five sources, the warehouse, and the three things that read it.
{
const { box, cyl, scene } = HLKit;
const SRC = [["google ads", "Google Ads"], ["microsoft ads", "Microsoft Ads"], ["crm", "CRM leads"], ["tags", "Tag containers"], ["tasks", "Tasks and call summaries"]];
const OUT = [["web app", "The web app: the whole account on one page"], ["reports", "Reports and alerts: built overnight"], ["claude", "The team's Claude: questions get the real numbers"]];
const objects = [
  ...SRC.map(([name], i) => ({ name, parts: [box(12, 8 + i * 18, 44, 20 + i * 18, 0, 6)] })),
  { name: "warehouse", parts: [cyl(110, 50, 17, 0, 9), cyl(110, 50, 17, 11, 20), cyl(110, 50, 17, 22, 31)] },
  ...OUT.map(([name], i) => ({ name, parts: [box(172, 12 + i * 28, 208, 30 + i * 28, 0, 11, 3, 1.2)] })),
];
const wires = [
  ...SRC.map(([name], i) => ({ on: [name], pts: [[44, 14 + i * 18], [76, 14 + i * 18], [76, 50], [92, 50]] })),
  ...OUT.map(([name], i) => ({ on: [name], pts: [[128, 50], [150, 50], [150, 21 + i * 28], [172, 21 + i * 28]] })),
];
window.hairline({
  name: "pf-data-in",
  means: "Five sources on the left feed one warehouse in the middle; three things on the right read from it. Point at one and its pipe lights.",
  labels: Object.assign({ rest: "Point at a part", warehouse: "The warehouse: every client's data, cleaned and tested" }, Object.fromEntries(SRC.concat(OUT))),
  range: [5, 8, 10],
  tour: [[110, 110], [200, 150], [300, 170], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.32, fit: [[-6, -6, -5], [226, 106, -5], [226, -6, -5], [-6, 106, -5], [110, 50, 41]], plinth: [-6, -6, 226, 106, 9], objects, wires, rest: "warehouse", hub: "warehouse", run: [2, 5] }),
});
}
