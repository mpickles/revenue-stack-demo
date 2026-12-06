"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FleetSizeBand } from "@/lib/fleetSize";

// What idling costs a fleet today. Plain arithmetic, shown on the page:
// vans x idle minutes a day x 5 days = idle hours a week (brand.md's own example:
// 10 vans at 30 minutes is 25 hours). Gallons use an assumed burn rate.
const GALLONS_PER_IDLE_HOUR = 0.6;
const DAYS_PER_WEEK = 5;
const WEEKS_PER_YEAR = 50;

function band(vans: number): FleetSizeBand {
  if (vans < 20) return "1-19";
  if (vans < 50) return "20-49";
  if (vans < 200) return "50-199";
  if (vans < 500) return "200-499";
  if (vans < 1000) return "500-999";
  return "1,000+";
}

// Eases a shown number toward its target, so a change reads as a change.
function useTween(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 380);
      const v = a + (target - a) * (1 - (1 - k) ** 3);
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

const whole = (n: number) => Math.round(n).toLocaleString("en-US");

export function IdleCalculator() {
  const [vans, setVans] = useState(25);
  const [minutes, setMinutes] = useState(30);
  const [price, setPrice] = useState(3.5);

  const hoursWeek = (vans * minutes * DAYS_PER_WEEK) / 60;
  const gallonsYear = hoursWeek * WEEKS_PER_YEAR * GALLONS_PER_IDLE_HOUR;
  const dollarsYear = gallonsYear * price;

  const h = useTween(hoursWeek);
  const d = useTween(dollarsYear);

  return (
    <div className="calc">
      <form className="calc-inputs" onSubmit={(e) => e.preventDefault()}>
        <div className="calc-field">
          <label htmlFor="calc-vans">
            Vehicles <output className="data" htmlFor="calc-vans">{vans}</output>
          </label>
          <input id="calc-vans" type="range" min={5} max={500} step={5} value={vans} onChange={(e) => setVans(Number(e.target.value))} />
        </div>
        <div className="calc-field">
          <label htmlFor="calc-min">
            Idle minutes a day, per vehicle <output className="data" htmlFor="calc-min">{minutes}</output>
          </label>
          <input id="calc-min" type="range" min={5} max={90} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </div>
        <div className="calc-field">
          <label htmlFor="calc-price">
            Fuel price a gallon <output className="data" htmlFor="calc-price">${price.toFixed(2)}</output>
          </label>
          <input id="calc-price" type="range" min={2.5} max={6} step={0.1} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
        </div>
      </form>

      <div className="calc-out" aria-live="polite">
        <p className="calc-big">
          <span className="data">{whole(h)}</span> hours
          <span className="calc-sub">of engines running in place every week</span>
        </p>
        <p className="calc-big">
          <span className="data">${whole(d)}</span>
          <span className="calc-sub">of fuel a year, burned standing still</span>
        </p>
        <p className="calc-note">
          {vans} vehicles &times; {minutes} min &times; {DAYS_PER_WEEK} days. Fuel assumes {GALLONS_PER_IDLE_HOUR} gallons
          an idle hour and {WEEKS_PER_YEAR} working weeks. Made-up company, real arithmetic.
        </p>
        <Link className="button button-primary button-lg" href={`/demo?fleet=${encodeURIComponent(band(vans))}`}>
          See where your vans idle
        </Link>
      </div>
    </div>
  );
}
