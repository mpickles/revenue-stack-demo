// The web app: five separate apps on the left, one screen on the right that holds the whole account.
{
const { box, panel, scene } = HLKit;
const APPS = [["google ads", "Google Ads"], ["microsoft ads", "Microsoft Ads"], ["analytics", "Google Analytics"], ["tag manager", "Tag Manager"], ["hubspot", "HubSpot"]];
const objects = [
  ...APPS.map(([name], i) => ({ name, parts: [box(14, 10 + i * 17, 46, 13 + i * 17, 0, 18, 1.4, 0.6)] })),
  { name: "web app", at: [150, 40, 32], parts: [box(140, 52, 160, 64, 0, 2, 3, 1), box(148, 44, 152, 48, 2, 12, 0.8, 0.4), panel(100, 200, 44, 12, 66, 2.5)],
    lines: (P) => [24, 32, 40, 48, 56].map((z, i) => H(P, 108 + (i === 2 ? 0 : 0), 41.4, z, [80, 56, 84, 64, 72][i])).join(""),
    marks: (P) => H(P, 108, 41.4, 40, 84) },
];
function H(P, x, y, z, w) { return HL.seg(P(x, y, z), P(x + w, y, z)); }
const wires = APPS.map(([name], i) => ({ on: [name], pts: [[46, 11.5 + i * 17], [70, 11.5 + i * 17], [70, 50], [100, 50]] }));
window.hairline({
  name: "pf-web-app",
  means: "Five separate apps on the left feed one screen on the right, which shows the whole account. Point at one and its line lights.",
  labels: Object.assign({ rest: "Point at a part", "web app": "The web app: the whole account on one screen, one page per client" }, Object.fromEntries(APPS)),
  range: [5, 8, 10],
  tour: [[100, 150], [250, 120], null],
  mount: scene({ az: 28, k: 0.52, scale: 1.35, fit: [[-6, -6, -5], [216, 96, -5], [216, -6, -5], [-6, 96, -5], [100, 44, 76], [200, 44, 76]], plinth: [-6, -6, 216, 96, 9], objects, wires, rest: "web app", hub: "web app", run: [0, 4] }),
});
}
