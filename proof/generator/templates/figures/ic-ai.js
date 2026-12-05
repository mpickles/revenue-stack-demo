// A question to an AI assistant, and an answer that names the clinic
{
const { box, cyl, hullOf, panel, scene } = HLKit;
const objects = [
  { name: "question", parts: [box(10, 8, 70, 26, 0, 4, 3, 1)], lines: (P) => HL.seg(P(16, 17, 4.2), P(58, 17, 4.2)) },
  { name: "answer", parts: [box(40, 36, 114, 76, 0, 4, 3, 1)], lines: (P) => [46, 66].map((y) => HL.seg(P(48, y, 4.2), P(104, y, 4.2))).join(""), marks: (P) => HL.seg(P(48, 56, 4.4), P(90, 56, 4.4)) },
];
const wires = [{ on: ["question", "answer"], pts: [[40, 26], [40, 30], [60, 30], [60, 36]] }];
window.hairline({
  name: "ic-ai",
  means: "A question to an AI assistant, and an answer that names the clinic",
  labels: { rest: "" },
  range: [4, 6, 8],
  mount: scene({ fit: [[-4, -4, -4], [124, 84, -4], [124, -4, -4], [-4, 84, -4], [60, 40, 24]], plinth: [-4, -4, 124, 84, 7], az: 26, k: 0.55, scale: 2.3, objects, wires, rest: "answer", run: [0] }),
});
}
