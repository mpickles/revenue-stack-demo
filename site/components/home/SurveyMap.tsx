"use client";

import { useEffect, useRef, useState } from "react";

// The hero: a service area drawn as a survey map, never a map tile. The land (contours,
// a river, hedges, grain, two fold creases) is generated on a canvas; the roads, the route
// and the vans sit on top as SVG in the same 520 x 360 units. Everything here is made up.

const W = 520;
const H = 360;

// Seeded random, so the land is the same on every visit.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed: number) {
  const r = rng(seed);
  const N = 64;
  const grid = Array.from({ length: N * N }, () => r());
  const at = (x: number, y: number) => grid[((y % N) + N) % N * N + (((x % N) + N) % N)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const value = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = smooth(x - xi);
    const fy = smooth(y - yi);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
  return (x: number, y: number) =>
    (value(x / 90, y / 90) * 0.6 + value(x / 40, y / 40) * 0.3 + value(x / 18, y / 18) * 0.1);
}

function css(el: Element, name: string) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

function drawLand(canvas: HTMLCanvasElement) {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // The same "slice" fit as the SVG on top, so roads and land line up.
  const scale = Math.max(box.width / W, box.height / H);
  const ox = (box.width - W * scale) / 2;
  const oy = (box.height - H * scale) / 2;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const ground = css(canvas, "--map-paper");
  const contour = css(canvas, "--map-contour");
  const water = css(canvas, "--map-water");
  const hedge = css(canvas, "--map-hedge");
  const grain = css(canvas, "--map-grain");

  ctx.fillStyle = ground;
  ctx.fillRect(-40, -40, W + 80, H + 80);

  // Grain and fibre, on the map only.
  const r = rng(7);
  ctx.fillStyle = grain;
  for (let i = 0; i < 2600; i++) ctx.fillRect(r() * W, r() * H, 0.6, 0.6);
  ctx.strokeStyle = grain;
  ctx.lineWidth = 0.3;
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const y = r() * H;
    const a = r() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.stroke();
  }

  // Contours by marching squares.
  const noise = makeNoise(11);
  const step = 5;
  const cols = Math.ceil(W / step) + 1;
  const rows = Math.ceil(H / step) + 1;
  const v: number[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) v.push(noise(i * step, j * step));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  let n = 0;
  for (let level = 0.3; level < 0.75; level += 0.025, n++) {
    const heavy = n % 5 === 0;
    ctx.strokeStyle = contour;
    ctx.globalAlpha = heavy ? 0.85 : 0.45;
    ctx.lineWidth = heavy ? 0.9 : 0.5;
    ctx.beginPath();
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = v[j * cols + i];
        const b = v[j * cols + i + 1];
        const c = v[(j + 1) * cols + i + 1];
        const d = v[(j + 1) * cols + i];
        const x = i * step;
        const y = j * step;
        const pts: [number, number][] = [];
        if ((a < level) !== (b < level)) pts.push([lerp(x, x + step, (level - a) / (b - a)), y]);
        if ((b < level) !== (c < level)) pts.push([x + step, lerp(y, y + step, (level - b) / (c - b))]);
        if ((d < level) !== (c < level)) pts.push([lerp(x, x + step, (level - d) / (c - d)), y + step]);
        if ((a < level) !== (d < level)) pts.push([x, lerp(y, y + step, (level - a) / (d - a))]);
        if (pts.length >= 2) {
          ctx.moveTo(pts[0][0], pts[0][1]);
          ctx.lineTo(pts[1][0], pts[1][1]);
        }
        if (pts.length === 4) {
          ctx.moveTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[3][0], pts[3][1]);
        }
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The river.
  ctx.strokeStyle = water;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-20, 40);
  ctx.bezierCurveTo(90, 70, 70, 160, 140, 170);
  ctx.bezierCurveTo(220, 180, 250, 260, 330, 270);
  ctx.bezierCurveTo(420, 280, 470, 340, 540, 350);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hedges, dotted along field edges.
  ctx.strokeStyle = hedge;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([0.1, 3.2]);
  ctx.lineCap = "round";
  for (const [x1, y1, x2, y2] of [
    [230, 20, 230, 110], [230, 110, 350, 110], [410, 150, 410, 200], [410, 150, 500, 150],
    [30, 230, 160, 230], [220, 240, 350, 240], [400, 250, 400, 340],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Two fold creases.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const [x1, y1, x2, y2] of [
    [box.width / 2, 0, box.width / 2, box.height],
    [0, box.height / 2, box.width, box.height / 2],
  ]) {
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1 + 1, y1 + 1);
    ctx.lineTo(x2 + 1, y2 + 1);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

const ROADS = "M0 210 H520 M190 0 V360 M380 0 V360 M190 130 H520 M0 300 H190";
const ROUTE = "M20 300 H190 V210 H380 V130 H500";

// Stops on Route 3, in order. Done ones are filled.
const STOPS = [
  { x: 20, y: 300, done: true },
  { x: 120, y: 300, done: true },
  { x: 190, y: 250, done: true },
  { x: 290, y: 210, done: true },
  { x: 380, y: 170, done: false },
  { x: 500, y: 130, done: false },
];

type Entry = { van: string; state: string; time: string; cells: [string, string][]; flag?: boolean };

const ENTRIES: Entry[] = [
  { van: "Van 14", state: "Arrived", time: "07:40", cells: [["Route", "3"], ["Stop", "6 of 11"], ["Driver", "12"], ["Next", "07:52"]] },
  { van: "Van 09", state: "Idling", time: "07:43", flag: true, cells: [["Where", "Customer site"], ["For", "14 min"], ["Driver", "27"], ["Fuel", "0.14 gal"]] },
  { van: "Truck 07", state: "Service due", time: "07:45", flag: true, cells: [["Job", "Oil change"], ["Left", "400 mi"], ["Shop", "Depot North"], ["Book by", "Fri"]] },
  { van: "Van 22", state: "Left stop", time: "07:48", cells: [["Route", "5"], ["Stop", "2 of 9"], ["Driver", "31"], ["Next", "08:05"]] },
];

export function SurveyMap() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const draw = () => drawLand(el);
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", draw);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", draw);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 3600);
    return () => window.clearInterval(t);
  }, []);

  const entry = ENTRIES[tick % ENTRIES.length];

  return (
    <div className="survey" aria-hidden="true">
      <canvas ref={canvas} className="survey-land" />
      <svg className="survey-top" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" focusable="false">
        <path className="area" d="M200 140 H370 V200 H200 Z M390 20 H510 V120 H390 Z" />
        <path className="road-edge" d={ROADS} />
        <path className="road-fill" d={ROADS} />
        <g className="depot" transform="translate(222 228)">
          <rect width="52" height="30" />
          <path d="M0 10 L10 0 M0 20 L20 0 M0 30 L30 0 M10 30 L40 0 M20 30 L50 0 M30 30 L52 8 M40 30 L52 18" />
        </g>
        <text className="place" x="230" y="272">Depot North</text>
        <text className="place" x="40" y="292">Mill Road</text>
        <text className="place place-v" x="372" y="330" transform="rotate(-90 372 330)">Quarry Lane</text>
        <text className="place place-area" x="396" y="36">Route 3, east</text>
        <path className="route" pathLength={1} d={ROUTE} />
        {STOPS.map((s, i) => (
          <rect
            key={i}
            className={s.done ? "pin pin-stop pin-done" : "pin pin-stop"}
            x={s.x - 4.5}
            y={s.y - 4.5}
            width="9"
            height="9"
            transform={`rotate(45 ${s.x} ${s.y})`}
            style={{ animationDelay: `${0.5 + i * 0.12}s` }}
          />
        ))}
        <g className="pin pin-flag" transform="translate(300 100)" style={{ animationDelay: "1.3s" }}>
          <path d="M0 -8 L8 6 H-8 Z" />
          <g className="tag tag-flag" transform="translate(12 -16)">
            <rect width="104" height="17" rx="2" />
            <text x="6" y="12">Van 09 · 14 min</text>
          </g>
        </g>
        <g className="mover mover-a">
          <circle className="pin-van" r="6.5" />
          <g className="tag" transform="translate(10 -24)">
            <rect width="62" height="17" rx="2" />
            <text x="6" y="12">Van 14</text>
          </g>
        </g>
        <g className="mover mover-b">
          <circle className="pin-van pin-van-2" r="5.5" />
          <g className="tag tag-quiet" transform="translate(9 4)">
            <rect width="54" height="17" rx="2" />
            <text x="6" y="12">Van 22</text>
          </g>
        </g>
        <g className="mover mover-c">
          <circle className="pin-van pin-van-2" r="5.5" />
        </g>
      </svg>

      <div className="entry" key={tick}>
        <p className={entry.flag ? "entry-head entry-head-flag" : "entry-head"}>
          <span>
            {entry.van}, {entry.state.toLowerCase()}
          </span>
          <span className="num entry-time">{entry.time}</span>
        </p>
        <dl className="entry-cells">
          {entry.cells.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="num">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="entry-foot">
          <span className="num">42 of 45</span> vehicles moving
        </p>
      </div>
    </div>
  );
}
