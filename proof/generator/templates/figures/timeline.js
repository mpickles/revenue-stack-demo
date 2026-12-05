// Three tracks on one timeline: changes in the account, the work the team logged, and leads per week. A change is
// followed by more leads. Made-up data.
{
const { box, hullOf, scene } = HLKit;
const rail = (y) => box(0, y, 200, y + 6, 0, 1.5, 2, 0.8);
const LEADS = [5, 6, 5, 6, 5, 6, 9, 11, 12, 13, 13, 14];
const objects = [
  { name: "changes", at: [100, 13, 4], parts: [rail(10), ...[30, 96, 150].map((x) => box(x, 10, x + 3, 16, 1.5, 9, 0.8, 0.3))] },
  { name: "work", at: [100, 43, 4], parts: [rail(40), ...[14, 48, 70, 112, 136, 172].map((x) => box(x, 40, x + 10, 46, 1.5, 4.5, 1, 0.4))] },
  { name: "leads", at: [60, 73, 6], parts: [rail(70), ...LEADS.slice(0, 6).map((h, i) => box(6 + i * 16, 70, 14 + i * 16, 76, 1.5, 1.5 + h, 1, 0.4))] },
  { name: "after", parts: LEADS.slice(6).map((h, i) => box(102 + i * 16, 70, 110 + i * 16, 76, 1.5, 1.5 + h, 1, 0.4)) },
];
const wires = [{ on: ["after", "changes"], dash: true, pts: [[97.5, 16], [97.5, 70]] }];
window.hairline({
  name: "timeline",
  means: "Three tracks on one timeline: account changes, team work and leads per week. A change is followed by more leads.",
  range: [4, 6, 8],
  tour: [[150, 120], [210, 170], [300, 200], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.7, fit: [[-4, 4, -4], [204, 82, -4], [204, 4, -4], [-4, 82, -4], [100, 40, 20]], plinth: [-4, 4, 204, 82, 7], objects, wires, rest: "after" }),
});
}
