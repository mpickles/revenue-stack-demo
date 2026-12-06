"use client";

import { useEffect, useRef, useState } from "react";

// The hero: a service area drawn as a street map, never a map tile. The streets, blocks,
// buildings, parks, river and paper grain are generated on a canvas; the roads, the route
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

function css(el: Element, name: string) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

// Side streets between the main roads (the main roads are drawn in SVG on top).
const SIDE_X = [40, 80, 120, 155, 230, 270, 310, 345, 420, 460, 495];
const SIDE_Y = [35, 72, 100, 168, 250, 335];
const MAIN_X = [190, 380];
const MAIN_Y = [130, 210, 300];
// Parks and the depot yard: blocks with no buildings.
const PARKS = [
  { x: 400, y: 140, w: 120, h: 62 },
  { x: 0, y: 140, w: 120, h: 62 },
];
const DEPOT = { x: 196, y: 216, w: 110, h: 80 };

function inside(r: { x: number; y: number; w: number; h: number }, x: number, y: number) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function drawLand(canvas: HTMLCanvasElement) {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // The same "slice" fit as the SVG on top, so streets and land line up.
  const scale = Math.max(box.width / W, box.height / H);
  const ox = (box.width - W * scale) / 2;
  const oy = (box.height - H * scale) / 2;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const street = css(canvas, "--map-road");
  const block = css(canvas, "--map-block");
  const building = css(canvas, "--map-building");
  const edge = css(canvas, "--map-edge");
  const park = css(canvas, "--map-park");
  const tree = css(canvas, "--map-hedge");
  const water = css(canvas, "--map-water");
  const grain = css(canvas, "--map-grain");

  // Streets are the ground; blocks sit on them.
  ctx.fillStyle = street;
  ctx.fillRect(-40, -40, W + 80, H + 80);

  const xs = [...new Set([-40, ...SIDE_X, ...MAIN_X, W + 40])].sort((p, q) => p - q);
  const ys = [...new Set([-40, ...SIDE_Y, ...MAIN_Y, H + 40])].sort((p, q) => p - q);
  const half = (v: number, main: number[]) => (main.includes(v) ? 6 : 3);
  const r = rng(3);

  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const x0 = xs[i] + half(xs[i], MAIN_X);
      const x1 = xs[i + 1] - half(xs[i + 1], MAIN_X);
      const y0 = ys[j] + half(ys[j], MAIN_Y);
      const y1 = ys[j + 1] - half(ys[j + 1], MAIN_Y);
      const w = x1 - x0;
      const h = y1 - y0;
      if (w <= 2 || h <= 2) continue;
      const cx = x0 + w / 2;
      const cy = y0 + h / 2;
      const isPark = PARKS.some((p) => inside(p, cx, cy));
      const isDepot = inside(DEPOT, cx, cy);

      ctx.fillStyle = isPark ? park : block;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 0.6;
      ctx.strokeRect(x0, y0, w, h);

      if (isPark) {
        ctx.fillStyle = tree;
        for (let t = 0; t < (w * h) / 140; t++) {
          ctx.beginPath();
          ctx.arc(x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), 1.3 + r(), 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (isDepot) continue;

      // Buildings: a few lots per block, set back from the street.
      const cols = Math.max(1, Math.round(w / (14 + r() * 10)));
      const rows = h > 28 ? 2 : 1;
      for (let c = 0; c < cols; c++) {
        for (let k = 0; k < rows; k++) {
          if (r() < 0.12) continue;
          const lw = w / cols;
          const lh = h / rows;
          const inset = 1.5 + r() * 1.5;
          const bx = x0 + c * lw + inset;
          const by = y0 + k * lh + inset;
          const bw = lw - inset * 2 - r() * 3;
          const bh = lh - inset * 2 - r() * 3;
          if (bw < 3 || bh < 3) continue;
          ctx.fillStyle = building;
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = edge;
          ctx.lineWidth = 0.4;
          ctx.strokeRect(bx, by, bw, bh);
        }
      }
    }
  }

  // The river, over the side streets; only the main roads bridge it.
  ctx.strokeStyle = water;
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-20, 20);
  ctx.bezierCurveTo(60, 40, 100, 70, 150, 118);
  ctx.bezierCurveTo(200, 165, 250, 175, 300, 178);
  ctx.bezierCurveTo(360, 182, 430, 230, 540, 245);
  ctx.stroke();

  // Paper grain, on the map only.
  ctx.fillStyle = grain;
  for (let i = 0; i < 1800; i++) ctx.fillRect(r() * W, r() * H, 0.6, 0.6);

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
        <path className="road-edge" d={ROADS} />
        <path className="road-fill" d={ROADS} />
        <g className="depot" transform="translate(222 228)">
          <rect width="52" height="30" />
          <path d="M0 10 L10 0 M0 20 L20 0 M0 30 L30 0 M10 30 L40 0 M20 30 L50 0 M30 30 L52 8 M40 30 L52 18" />
        </g>
        <text className="place" x="230" y="272">Depot North</text>
        <text className="place place-street" x="70" y="210">Harbor Ave</text>
        <text className="place place-street" x="250" y="130">Market St</text>
        <text className="place place-street" x="380" y="340" transform="rotate(-90 380 340)">Quarry Ln</text>
        <text className="place place-street" x="190" y="80" transform="rotate(-90 190 80)">Main St</text>
        <text className="place place-park" x="430" y="152">Riverside Park</text>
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
