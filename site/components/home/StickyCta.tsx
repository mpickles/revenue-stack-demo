"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// On a phone, a booking bar slides up once the first screen's button is out of view,
// and steps aside again near the closing band so two buttons never stack.
export function StickyCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hero = document.querySelector(".hero-copy");
    const end = document.querySelector(".cta-band");
    if (!hero || !end) return;
    let pastHero = false;
    let atEnd = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) pastHero = !e.isIntersecting && e.boundingClientRect.top < 0;
        if (e.target === end) atEnd = e.isIntersecting;
      }
      setShow(pastHero && !atEnd);
    });
    io.observe(hero);
    io.observe(end);
    return () => io.disconnect();
  }, []);

  return (
    <div className={show ? "sticky-cta is-on" : "sticky-cta"} aria-hidden={!show}>
      <span>
        <b>30-minute demo</b>
        <small>On your own routes</small>
      </span>
      <Link className="button button-primary" href="/demo" tabIndex={show ? 0 : -1}>
        Book a demo
      </Link>
    </div>
  );
}
