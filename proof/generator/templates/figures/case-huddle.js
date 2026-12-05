// Huddle: organic traffic month by month for a year, from 1 before the program to 20x after 12 months.
{
const { box, scene } = HLKit;
const H = [1, 1.3, 1.8, 2.5, 3.4, 4.6, 6.2, 8.2, 10.5, 13, 16.5, 20];
const bar = (i) => box(8 + i * 15, 30, 18 + i * 15, 44, 0, 1.2 + H[i] * 2.4, 1.2, 0.5);
const objects = [
  { name: "before", parts: [bar(0)] },
  { name: "climb", parts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(bar) },
  { name: "after", parts: [bar(11)] },
];
window.hairline({
  name: "case-huddle",
  means: "Twelve bars of organic traffic rising from 1, before the program, to 20 times that after 12 months.",
  labels: { rest: "Point at the months", before: "Before the program: traffic = 1", climb: "The year: content, pages and links, month by month", after: "After 12 months: 20x the organic traffic, 364 booked appointments" },
  range: [4, 6, 8],
  tour: [[90, 200], [200, 170], [320, 110], null],
  mount: scene({ az: 22, k: 0.55, scale: 1.75, fit: [[0, 22, -5], [190, 52, -5], [190, 22, -5], [0, 52, -5], [178, 37, 50 + 8]], plinth: [0, 22, 190, 52, 6], objects, rest: "after" }),
});
}
