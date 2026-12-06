"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

// Three jobs, one screen. Tabs move on by themselves until the visitor touches them.
// Every vehicle, driver and number here is made up.

const VEHICLES = [
  { name: "Van 14", place: "Route 3, stop 6 of 11", status: "Moving", tone: "ok" },
  { name: "Truck 07", place: "Depot North", status: "Stopped", tone: "off" },
  { name: "Van 22", place: "Route 5, stop 2 of 9", status: "Moving", tone: "ok" },
  { name: "Van 09", place: "Customer site", status: "Idling 14 min", tone: "alert" },
  { name: "Van 31", place: "Route 8, stop 1 of 12", status: "Moving", tone: "ok" },
];

const DRIVERS = [
  { name: "Driver 12", score: 96, note: "0 events" },
  { name: "Driver 31", score: 88, note: "2 speeding" },
  { name: "Driver 08", score: 74, note: "4 harsh braking" },
  { name: "Driver 27", score: 61, note: "7 harsh braking" },
];

const SERVICES = [
  { name: "Truck 07", job: "Oil change", due: "400 mi left", used: 92 },
  { name: "Van 14", job: "Brake check", due: "1,900 mi left", used: 68 },
  { name: "Van 22", job: "Tire rotation", due: "3,200 mi left", used: 41 },
  { name: "Van 31", job: "Inspection", due: "26 days left", used: 30 },
];

const TABS = [
  {
    id: "location",
    label: "Live location",
    title: "See every van and truck on one map",
    body: "Positions update every few seconds, so dispatch answers “where is it?” without a phone call.",
    points: ["Moving, stopped and idling at a glance", "Each route with its stops, done and to do", "Trip history you can replay"],
  },
  {
    id: "safety",
    label: "Safety scores",
    title: "Know how each vehicle is driven",
    body: "Harsh braking, speeding and idling are scored per driver and per week, so coaching starts from the same facts for everyone.",
    points: ["One score per driver, from 0 to 100", "The events behind every score", "Week over week, so progress shows"],
  },
  {
    id: "maintenance",
    label: "Maintenance",
    title: "Service a vehicle before it breaks down",
    body: "Reminders by mileage and engine hours reach the shop while the vehicle is still on the road, not on a tow truck.",
    points: ["Schedules by mileage or engine hours", "One list of what is due next", "Alerts by email when a service is close"],
  },
] as const;

const STEP_MS = 7000;

function Screen({ tab }: { tab: (typeof TABS)[number]["id"] }) {
  if (tab === "location") {
    return (
      <>
        <p className="crop-title">
          Vehicles <span className="data">45 online</span>
        </p>
        <ul className="rows">
          {VEHICLES.map((v, i) => (
            <li key={v.name} style={{ "--i": i } as React.CSSProperties}>
              <span className="data row-name">{v.name}</span>
              <span className="row-place">{v.place}</span>
              <span className={`status status-${v.tone}`}>{v.status}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }
  if (tab === "safety") {
    return (
      <>
        <p className="crop-title">
          Safety scores <span className="data">This week</span>
        </p>
        <ul className="rows">
          {DRIVERS.map((d, i) => (
            <li key={d.name} style={{ "--i": i } as React.CSSProperties}>
              <span className="data row-name">{d.name}</span>
              <span className="bar">
                <i className={d.score < 70 ? "bar-alert" : undefined} style={{ "--to": d.score / 100 } as React.CSSProperties} />
              </span>
              <span className="row-note">{d.note}</span>
              <span className="data row-num">{d.score}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      <p className="crop-title">
        Service due <span className="data">Next 30 days</span>
      </p>
      <ul className="rows">
        {SERVICES.map((s, i) => (
          <li key={s.name} className="row-stack" style={{ "--i": i } as React.CSSProperties}>
            <span className="row-top">
              <span>
                <span className="data">{s.name}</span>, {s.job}
              </span>
              <span className="data row-due">{s.due}</span>
            </span>
            <span className="bar">
              <i className={s.used >= 90 ? "bar-alert" : undefined} style={{ "--to": s.used / 100 } as React.CSSProperties} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ProductTour() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Start the clock when the tour scrolls into view. Stop for reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(false);
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || !seen) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % TABS.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [active, auto, seen]);

  // The footer links to /#location, /#safety and /#maintenance: open that tab.
  useEffect(() => {
    const open = () => {
      const i = TABS.findIndex((t) => `#${t.id}` === window.location.hash);
      if (i >= 0) {
        setActive(i);
        setAuto(false);
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const choose = (i: number) => {
    setActive(i);
    setAuto(false);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + TABS.length) % TABS.length;
    choose(next);
    tabs.current[next]?.focus();
  };

  const tab = TABS[active];

  return (
    <div className="tour" ref={root} onPointerEnter={() => setAuto(false)}>
      <div className="tour-tabs" role="tablist" aria-label="Roadwren features" onKeyDown={onKey}>
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={t.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            type="button"
            aria-selected={i === active}
            aria-controls="tour-panel"
            tabIndex={i === active ? 0 : -1}
            className="tour-tab"
            onClick={() => choose(i)}
          >
            <span className="data tour-n">{i + 1}</span>
            {t.label}
            {i === active && auto && seen && <span className="tour-clock" style={{ animationDuration: `${STEP_MS}ms` }} />}
          </button>
        ))}
      </div>

      <div className="tour-body" id="tour-panel" role="tabpanel" aria-labelledby={tab.id} key={tab.id}>
        <div className="tour-copy">
          <h3>{tab.title}</h3>
          <p>{tab.body}</p>
          <ul className="dashes">
            {tab.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
        <figure className="crop tour-screen" aria-hidden="true">
          <Screen tab={tab.id} />
        </figure>
      </div>
    </div>
  );
}
