// Three bugs on one landing page: the page lies on the plinth, and the three broken spots stand up from it.
{
const { box, scene } = HLKit;
const objects = [
  { name: "page", depth: -100, at: [100, 50, 2], parts: [box(40, 6, 160, 96, 0, 2, 3, 1)], lines: (P) => [26, 30, 34].map((y, i) => HL.seg(P(50, y, 2.2), P(50 + [70, 54, 62][i], y, 2.2))).join("") },
  { name: "phone", cls: "fault", parts: [box(128, 10, 154, 18, 2, 7, 1.5, 0.6)] },
  { name: "form", cls: "fault", parts: [box(50, 44, 110, 72, 2, 9, 2.5, 1)], lines: (P) => [52, 58, 64].map((y) => HL.seg(P(56, y, 9.2), P(104, y, 9.2))).join("") },
  { name: "consent", cls: "fault", parts: [box(44, 80, 156, 92, 2, 6, 2, 0.8)] },
];
window.hairline({
  name: "case-three-bugs",
  means: "Version B of a landing page lying flat, with its three broken spots standing up: the phone number at the top, the form, and the consent banner at the bottom.",
  labels: { rest: "Point at a broken spot", page: "Version B of the landing page", phone: "1. The phone number was not swapped for the tracked one", form: "2. The form was sent to the wrong page ID: every submission rejected", consent: "3. Consent stuck on denied: a privacy call, put to the client" },
  range: [5, 8, 10],
  tour: [[290, 120], [170, 180], [200, 240], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.6, fit: [[30, 0, -5], [170, 102, -5], [170, 0, -5], [30, 102, -5], [100, 50, 20]], plinth: [30, 0, 170, 102, 8], objects, rest: "form" }),
});
}
