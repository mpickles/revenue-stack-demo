"use client";

import { useEffect, useState } from "react";

// The hero's made-up dispatch map. Five vans drive, one sits idling, and a feed of
// events ticks over every few seconds. Decorative: the words beside it say the same.

const ROADS_H = [130, 210, 300];
const ROADS_V = [110, 190, 300, 380, 460];

// Blocks fill the gaps between roads, 12 map units in from each road.
function blocks() {
  const xs = [0, ...ROADS_V, 520];
  const ys = [0, ...ROADS_H, 360];
  const out: string[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const x = xs[i] + 12;
      const y = ys[j] + 12;
      const w = xs[i + 1] - xs[i] - 24;
      const h = ys[j + 1] - ys[j] - 24;
      if (w > 0 && h > 0 && (i * 7 + j * 3) % 5 !== 0) out.push(`M${x} ${y}h${w}v${h}h${-w}z`);
    }
  }
  return out.join(" ");
}
const BLOCKS = blocks();
const ROADS = [
  ...ROADS_H.map((y) => `M0 ${y}H520`),
  ...ROADS_V.map((x) => `M${x} 0V360`),
].join(" ");

const ROUTE = "M20 300 H190 V210 H380 V130 H500";

const VANS = [
  { id: "a", path: ROUTE, main: true },
  { id: "b", path: "M460 -20 V380" },
  { id: "c", path: "M-20 130 H540" },
  { id: "d", path: "M110 380 V210 H300 V-20" },
  { id: "e", path: "M540 300 H300 V210 H190 V-20" },
];

type Event = { van: string; text: string; alert?: boolean };

const EVENTS: Event[] = [
  { van: "Van 14", text: "Arrived at stop 6 of 11" },
  { van: "Van 09", text: "Idling 14 min at a customer site", alert: true },
  { van: "Truck 07", text: "Back at Depot North" },
  { van: "Van 22", text: "Left stop 2 of 9" },
  { van: "Driver 27", text: "Harsh braking on Route 5", alert: true },
  { van: "Truck 03", text: "Oil change due in 400 mi" },
  { van: "Van 31", text: "Started Route 8, 12 stops" },
];

const AGES = ["Now", "1 min ago", "3 min ago"];

export function LiveMap() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 3200);
    return () => window.clearInterval(timer);
  }, []);

  // The newest event first, then the two before it.
  const shown = [0, 1, 2].map((k) => {
    const i = (((tick - k) % EVENTS.length) + EVENTS.length) % EVENTS.length;
    return { ...EVENTS[i], key: tick - k, age: AGES[k] };
  });
  const moving = 42 + (tick % 3 === 1 ? 1 : 0);

  return (
    <div className="live" aria-hidden="true">
      <div className="map">
        <svg viewBox="0 0 520 360" preserveAspectRatio="xMidYMid slice" focusable="false">
          <path className="map-block" d={BLOCKS} />
          <path className="map-road" d={ROADS} />
          <path className="map-route" pathLength={1} d={ROUTE} />
          <circle className="map-stop map-stop-done" cx="20" cy="300" r="6" />
          <circle className="map-stop map-stop-done" cx="190" cy="210" r="6" />
          <circle className="map-stop" cx="380" cy="130" r="6" />
          <circle className="map-stop" cx="500" cy="130" r="6" />
          <g className="van van-alert" transform="translate(245 130)">
            <circle className="van-ring" r="14" />
            <rect x="-11" y="-6" width="22" height="12" rx="3" />
          </g>
          {VANS.map((v) => (
            <g key={v.id} className={`van van-${v.id}${v.main ? " van-main" : ""}`} style={{ offsetPath: `path("${v.path}")` }}>
              <rect x="-12" y="-6.5" width="24" height="13" rx="3" />
              <rect className="van-glass" x="4" y="-4.5" width="5" height="9" rx="1.5" />
            </g>
          ))}
        </svg>

        <div className="feed">
          <p className="feed-head">
            <span>Dispatch</span>
            <span className="data">{moving} of 45 moving</span>
          </p>
          <ol className="feed-list">
            {shown.map((e) => (
              <li key={e.key} className={e.alert ? "feed-alert" : undefined}>
                <span className="data feed-van">{e.van}</span>
                <span className="feed-text">{e.text}</span>
                <span className="data feed-age">{e.age}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
