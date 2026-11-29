"use client";

import { useEffect, useState, type ReactNode } from "react";

export type ProductTab = { id: string; title: string; body: string; screen: ReactNode };

const HOLD_MS = 6000;

// A list of products on the left and one screen on the right. It moves to the
// next product on its own, pauses under the pointer or keyboard focus, and
// stays still for visitors who ask for reduced motion.
export function ProductTabs({ tabs }: { tabs: ProductTab[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    setAuto(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!auto || paused) return;
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % tabs.length), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [active, auto, paused, tabs.length]);

  return (
    <div
      className="tabs"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="tabs-list" role="tablist" aria-label="Product">
        {tabs.map((tab, i) => (
          <div key={tab.id} id={tab.id} className={i === active ? "tabs-item is-active" : "tabs-item"}>
            <button
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={i === active}
              aria-controls="tabs-screen"
              onClick={() => setActive(i)}
            >
              {tab.title}
            </button>
            <p>{tab.body}</p>
          </div>
        ))}
      </div>
      <div className="tabs-stage">
        <div className="tabs-screen" id="tabs-screen" role="tabpanel" aria-labelledby={`tab-${tabs[active].id}`}>
          <div key={active} className="tabs-screen-inner">
            {tabs[active].screen}
          </div>
        </div>
        <div className="tabs-progress" aria-hidden="true">
          <i key={`${active}-${paused}`} className={auto && !paused ? "is-running" : ""} style={{ animationDuration: `${HOLD_MS}ms` }} />
        </div>
      </div>
    </div>
  );
}
