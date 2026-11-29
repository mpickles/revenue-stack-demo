import Link from "next/link";
import type { ReactNode } from "react";
import { RevealOnScroll } from "@/components/RevealOnScroll";

// Every number, vehicle and driver on this page is made up, like the company.

const FACTS = [
  { figure: "20 to 2,000", label: "vehicles in the fleets Roadwren is built for" },
  { figure: "Every few seconds", label: "each vehicle's position is updated on the map" },
  { figure: "$19", label: "per vehicle a month on the Core plan" },
  { figure: "30 minutes", label: "for a demo on your own routes" },
];

const VEHICLES = [
  { name: "Van 14", place: "Route 3, stop 6 of 11", status: "Moving", tone: "go" },
  { name: "Truck 07", place: "Depot North", status: "Stopped", tone: "stop" },
  { name: "Van 22", place: "Route 5, stop 2 of 9", status: "Moving", tone: "go" },
  { name: "Van 09", place: "Customer site, 14 min", status: "Idling", tone: "warn" },
];

const DRIVERS = [
  { name: "Driver 12", score: 96 },
  { name: "Driver 31", score: 88 },
  { name: "Driver 08", score: 74 },
  { name: "Driver 27", score: 61 },
];

const SERVICES = [
  { name: "Truck 07", job: "Oil change", due: "400 mi left", used: 92 },
  { name: "Van 14", job: "Brake check", due: "1,900 mi left", used: 68 },
  { name: "Van 22", job: "Tire rotation", due: "3,200 mi left", used: 41 },
];

const STEPS = [
  {
    title: "Book a demo",
    icon: "call",
    body: "Tell us how many vehicles you run. A 30-minute call shows Roadwren on routes like yours.",
  },
  {
    title: "Connect your vehicles",
    icon: "plug",
    body: "Each van and truck gets a tracker. Vehicles appear on the map as they come online.",
  },
  {
    title: "Run the fleet from one screen",
    icon: "screen",
    body: "Location, safety scores and service reminders sit together, for dispatch and for the shop.",
  },
];

const FLEETS = [
  { title: "Last-mile delivery", icon: "box", body: "See which stops are done and which van is running late." },
  { title: "Distribution", icon: "depot", body: "Track trucks between depots and know when each one is due back." },
  { title: "HVAC", icon: "fan", body: "Send the closest technician and keep service vans on schedule." },
  { title: "Plumbing and electrical", icon: "wrench", body: "Know who is on site, who is driving and who is free." },
  { title: "Landscaping", icon: "leaf", body: "Follow crews across job sites and cut the time spent idling." },
  { title: "Pest control", icon: "shield", body: "Keep recurring routes tight and vehicles serviced on time." },
];

const FAQS = [
  {
    q: "How big does a fleet need to be?",
    a: "Roadwren is built for fleets of 20 to 2,000 vehicles. Smaller fleets can still ask for a demo.",
  },
  {
    q: "How is it priced?",
    a: "Per vehicle, per month. Core is $19 and Pro is $29. Enterprise is priced for each fleet.",
  },
  {
    q: "What kinds of vehicles does it cover?",
    a: "Light and medium duty vans and trucks used for delivery and field service work.",
  },
  {
    q: "Is Roadwren a real company?",
    a: "No. Roadwren is a fictional company made for a demo project. The prices, vehicles and numbers on this site are made up, and no one will contact you.",
  },
];

// Line icons, drawn here so the site ships no image files.
const ICONS: Record<string, ReactNode> = {
  box: <path d="M3 8l9-5 9 5v8l-9 5-9-5V8zm0 0l9 5 9-5m-9 5v8" />,
  depot: <path d="M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10" />,
  fan: <path d="M12 12c0-5 1-8 4-8s3 5-4 8zm0 0c5 0 8 1 8 4s-5 3-8-4zm0 0c0 5-1 8-4 8s-3-5 4-8zm0 0c-5 0-8-1-8-4s5-3 8 4z" />,
  wrench: <path d="M14.5 6.5a4 4 0 0 0 5 5L21 13l-8 8-2-2 6-6-1.5-1.5a4 4 0 0 1-5-5L13 9l2-2-2.5-2.5zM5 19l5-5" />,
  leaf: <path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15zm0 0c2-5 5-8 9-10" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4" />,
  call: <path d="M4 5h16v11H9l-5 4V5zm4 4h8M8 12h5" />,
  plug: <path d="M9 3v5m6-5v5M6 8h12v3a6 6 0 0 1-12 0V8zm6 9v4" />,
  screen: <path d="M3 5h18v11H3V5zm6 15h6m-3-4v4M7 12l3-3 2 2 4-4" />,
};

function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}

// A van seen from above, nose to the right. Drawn here, so no image files.
function Van({ className, tone = "#f6f7f3" }: { className?: string; tone?: string }) {
  return (
    <svg className={className} viewBox="0 0 264 120" aria-hidden="true" focusable="false">
      <ellipse className="van-shadow" cx="132" cy="66" rx="128" ry="50" />
      <rect x="182" y="2" width="16" height="12" rx="4" fill="#0e1513" />
      <rect x="182" y="106" width="16" height="12" rx="4" fill="#0e1513" />
      <rect x="6" y="12" width="252" height="96" rx="22" fill={tone} />
      <path d="M234 22 Q250 60 234 98 L212 98 Q220 60 212 22 Z" fill="rgba(11,26,23,0.08)" />
      <rect x="247" y="20" width="7" height="16" rx="3.5" fill="#ffe9a8" />
      <rect x="247" y="84" width="7" height="16" rx="3.5" fill="#ffe9a8" />
      <path d="M204 22 Q214 60 204 98 L172 92 Q178 60 172 28 Z" fill="#12201c" />
      <path d="M200 30 Q207 60 203 78 L180 70 Q182 50 178 34 Z" fill="rgba(255,255,255,0.14)" />
      <rect x="28" y="20" width="138" height="80" rx="8" fill="#ffffff" opacity="0.9" />
      <path d="M62 28 V92 M88 28 V92 M114 28 V92 M140 28 V92" stroke="rgba(11,26,23,0.1)" strokeWidth="2" />
      <rect x="14" y="30" width="6" height="60" rx="3" fill="#12201c" />
      <rect x="9" y="18" width="5" height="12" rx="2.5" fill="#e2574c" />
      <rect x="9" y="90" width="5" height="12" rx="2.5" fill="#e2574c" />
      <path className="van-beam" d="M254 28 L330 4 L330 52 Z M254 92 L330 68 L330 116 Z" />
    </svg>
  );
}

function Check() {
  return (
    <svg className="tick" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3.5 8.5 L6.5 11.5 L12.5 5" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="home">
      <RevealOnScroll />
      <section className="hero band-night">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-pill">Fleet telematics for delivery and service fleets</p>
            <h1 className="hero-title">
              Know where every vehicle is, <span className="hero-accent">and how it is driven</span>
            </h1>
            <p className="hero-sub">
              Live location, driver safety scores and maintenance alerts in one place.
              Built for fleet managers and operations leaders running 20 to 2,000 vehicles.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary button-lg" href="/demo">
                Book a demo
              </Link>
              <Link className="button button-ghost button-lg" href="/pricing">
                See plans and pricing
              </Link>
            </div>
          </div>

          {/* A made-up fleet map with three alerts on it. Decorative. */}
          <div className="console" aria-hidden="true">
            <div className="console-bar">
              <span className="console-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="console-title">Fleet map</span>
              <span className="console-live">Live</span>
            </div>
            <div className="console-map">
              <svg viewBox="0 0 520 360" preserveAspectRatio="xMidYMid slice" focusable="false">
                <defs>
                  <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" className="map-grid" />
                  </pattern>
                </defs>
                <rect width="520" height="360" fill="url(#map-grid)" />
                <path className="map-block" d="M60 40 h110 v70 h-110 z M210 40 h150 v70 h-150 z M400 40 h90 v150 h-90 z M60 150 h110 v120 h-110 z M210 150 h150 v40 h-150 z M210 230 h150 v90 h-150 z M400 230 h90 v90 h-90 z" />
                <path className="map-road" d="M0 130 H520 M0 210 H380 M190 0 V360 M380 0 V360" />
                <path
                  className="map-route"
                  d="M30 330 L30 290 L190 290 L190 210 L380 210 L380 130 L500 130"
                />
                <circle className="map-stop" cx="30" cy="330" r="7" />
                <circle className="map-stop" cx="190" cy="210" r="7" />
                <circle className="map-stop" cx="500" cy="130" r="7" />
                <path className="map-route map-route-glow" d="M30 330 L30 290 L190 290 L190 210 L380 210 L380 130 L500 130" />
                <g className="van van-main">
                  <circle className="map-pulse" r="20" />
                  <rect className="van-body" x="-13" y="-7" width="26" height="14" rx="4" />
                  <rect className="van-glass" x="4" y="-5" width="6" height="10" rx="2" />
                </g>
                <g className="van van-b">
                  <rect className="van-body van-dim" x="-11" y="-6" width="22" height="12" rx="3.5" />
                  <rect className="van-glass" x="3" y="-4" width="5" height="8" rx="1.5" />
                </g>
                <g className="van van-c">
                  <rect className="van-body van-warn" x="-11" y="-6" width="22" height="12" rx="3.5" />
                  <rect className="van-glass" x="3" y="-4" width="5" height="8" rx="1.5" />
                </g>
              </svg>
              <div className="float-card float-card-a">
                <span className="float-dot float-dot-warn" />
                <span>
                  <b>Harsh braking</b>
                  <small>Van 14, Route 3, 2 min ago</small>
                </span>
              </div>
              <div className="float-card float-card-b">
                <span className="float-dot float-dot-go" />
                <span>
                  <b>42 of 45 moving</b>
                  <small>2 stopped, 1 idling</small>
                </span>
              </div>
              <div className="float-card float-card-c">
                <span className="float-dot float-dot-stop" />
                <span>
                  <b>Service due</b>
                  <small>Truck 07, oil change in 400 mi</small>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <ul key={copy}>
              {FLEETS.map((fleet) => (
                <li key={fleet.title}>
                  <Icon name={fleet.icon} />
                  {fleet.title}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <section className="facts" aria-label="Roadwren at a glance">
        <ul className="wrap facts-grid">
          {FACTS.map((fact) => (
            <li key={fact.figure} data-reveal style={{ transitionDelay: `${FACTS.indexOf(fact) * 80}ms` }}>
              <span className="fact-figure">{fact.figure}</span>
              <span className="fact-label">{fact.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="statement" aria-label="What Roadwren does">
        <p className="wrap">
          Stop calling drivers to ask where they are. See every vehicle, score how each one is
          driven, and service it before it breaks down.
        </p>
      </section>

      {/* A road seen from above. Made-up vans drive across it with their readings. */}
      <section className="road band-night" aria-hidden="true">
        <div className="road-lane road-lane-a">
          <div className="road-rig road-rig-1">
            <Van className="road-van" />
            <span className="tag"><b>Van 14</b>38 mph, Route 3</span>
          </div>
          <div className="road-rig road-rig-2">
            <Van className="road-van" tone="#f0b25a" />
            <span className="tag tag-warn"><b>Van 09</b>Harsh braking</span>
          </div>
        </div>
        <div className="road-lane road-lane-b">
          <div className="road-rig road-rig-3">
            <Van className="road-van" />
            <span className="tag"><b>Truck 07</b>Oil change in 400 mi</span>
          </div>
          <div className="road-rig road-rig-4">
            <Van className="road-van" tone="#9be3c6" />
            <span className="tag tag-go"><b>Van 22</b>On time, stop 2 of 9</span>
          </div>
        </div>
      </section>

      <section className="section" id="product" aria-labelledby="product-title">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="eyebrow">The product</p>
            <h2 id="product-title">One place to run the fleet</h2>
            <p>Three jobs that usually live in three tools, on one screen.</p>
          </div>

          <div className="split" id="location">
            <div className="split-copy" data-reveal>
              <p className="eyebrow">Live vehicle location</p>
              <h3>See every van and truck on one map</h3>
              <p>
                Positions update every few seconds, so dispatch answers "where is it?"
                without a phone call.
              </p>
              <ul className="ticks">
                <li><Check />Moving, stopped and idling at a glance</li>
                <li><Check />Each route with its stops, done and to do</li>
                <li><Check />Trip history you can replay</li>
              </ul>
            </div>
            <div className="panel" aria-hidden="true" data-reveal="right">
              <p className="panel-title">Vehicles <span>45 online</span></p>
              <ul className="rows">
                {VEHICLES.map((v) => (
                  <li key={v.name}>
                    <span>
                      <b>{v.name}</b>
                      <small>{v.place}</small>
                    </span>
                    <span className={`chip chip-${v.tone}`}>{v.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="split split-flip" id="safety">
            <div className="split-copy" data-reveal>
              <p className="eyebrow">Driver safety scores</p>
              <h3>Know how each vehicle is driven</h3>
              <p>
                Harsh braking, speeding and idling are scored per driver and per week,
                so coaching starts from the same facts for everyone.
              </p>
              <ul className="ticks">
                <li><Check />One score per driver, from 0 to 100</li>
                <li><Check />The events behind every score</li>
                <li><Check />Week over week, so progress shows</li>
              </ul>
            </div>
            <div className="panel" aria-hidden="true" data-reveal="right">
              <p className="panel-title">Safety scores <span>This week</span></p>
              <ul className="rows">
                {DRIVERS.map((d) => (
                  <li key={d.name}>
                    <b className="row-name">{d.name}</b>
                    <span className="meter">
                      <i
                        className={d.score >= 85 ? "meter-go" : d.score >= 70 ? "meter-warn" : "meter-stop"}
                        style={{ width: `${d.score}%` }}
                      />
                    </span>
                    <b className="row-num">{d.score}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="split" id="maintenance">
            <div className="split-copy" data-reveal>
              <p className="eyebrow">Maintenance alerts</p>
              <h3>Service a vehicle before it breaks down</h3>
              <p>
                Reminders by mileage and engine hours reach the shop while the vehicle
                is still on the road, not on a tow truck.
              </p>
              <ul className="ticks">
                <li><Check />Schedules by mileage or engine hours</li>
                <li><Check />One list of what is due next</li>
                <li><Check />Alerts by email when a service is close</li>
              </ul>
            </div>
            <div className="panel" aria-hidden="true" data-reveal="right">
              <p className="panel-title">Service due <span>Next 30 days</span></p>
              <ul className="rows">
                {SERVICES.map((s) => (
                  <li key={s.name} className="row-stack">
                    <span className="row-top">
                      <b>{s.name}, {s.job}</b>
                      <small>{s.due}</small>
                    </span>
                    <span className="meter meter-wide">
                      <i
                        className={s.used >= 90 ? "meter-stop" : s.used >= 60 ? "meter-warn" : "meter-go"}
                        style={{ width: `${s.used}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-tint" aria-labelledby="steps-title">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="eyebrow">How it works</p>
            <h2 id="steps-title">From first call to a live map</h2>
          </div>
          <ol className="steps-grid">
            {STEPS.map((step, i) => (
              <li key={step.title} data-reveal style={{ transitionDelay: `${i * 110}ms` }}>
                <span className="step-top">
                  <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="icon-badge"><Icon name={step.icon} /></span>
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="fleets" aria-labelledby="fleets-title">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="eyebrow">Who it is for</p>
            <h2 id="fleets-title">Built for fleets that deliver and fix things</h2>
            <p>Light and medium duty vehicles, out on local routes every day.</p>
          </div>
          <ul className="card-grid">
            {FLEETS.map((fleet, i) => (
              <li key={fleet.title} className="feature-card" data-reveal style={{ transitionDelay: `${(i % 3) * 90}ms` }}>
                <span className="icon-badge"><Icon name={fleet.icon} /></span>
                <h3>{fleet.title}</h3>
                <p>{fleet.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section-tint" id="faq" aria-labelledby="faq-title">
        <div className="wrap faq-wrap">
          <div className="section-head" data-reveal>
            <p className="eyebrow">Questions</p>
            <h2 id="faq-title">Before you book</h2>
          </div>
          <div className="faq" data-reveal>
            {FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band band-night" aria-labelledby="cta-title">
        <div className="cta-drive" aria-hidden="true">
          <Van className="cta-van" />
        </div>
        <div className="wrap cta-inner" data-reveal>
          <h2 id="cta-title">See Roadwren on your own routes</h2>
          <p>A 30-minute demo. Tell us your fleet size and we will show you the rest.</p>
          <div className="hero-actions">
            <Link className="button button-primary button-lg" href="/demo">
              Book a demo
            </Link>
            <Link className="button button-ghost button-lg" href="/pricing">
              See plans and pricing
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
