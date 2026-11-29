"use client";

import { useEffect } from "react";

// Fades each [data-reveal] element in the first time it scrolls into view.
// Content is only hidden once this has run, so the page still reads with
// JavaScript off. Visitors who ask for reduced motion get no animation.
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const items = document.querySelectorAll("[data-reveal]");
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            seen.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.1 },
    );
    root.classList.add("reveal-on");
    items.forEach((item) => seen.observe(item));
    return () => {
      seen.disconnect();
      root.classList.remove("reveal-on");
    };
  }, []);
  return null;
}
