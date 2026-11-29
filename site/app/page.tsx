import Link from "next/link";
import type { ReactNode } from "react";
import { ProductTabs, type ProductTab } from "@/components/ProductTabs";
import { RevealOnScroll } from "@/components/RevealOnScroll";

// Every number, vehicle and driver on this page is made up, like the company.
// The pictures are drawn in SVG, so the site ships no image files.

const FLEET_TYPES = [
  "Last-mile delivery",
  "Distribution",
  "HVAC",
  "Plumbing",
  "Electrical",
  "Landscaping",
  "Pest control",
];

const FACTS = [
  { figure: "20 to 2,000", label: "Vehicles per fleet" },
  { figure: "3 in 1", label: "Location, safety and maintenance" },
  { figure: "30 min", label: "To see it on your own routes" },
];

const PLAN_ROWS = [
  { label: "Core", figure: "$19", body: "Per vehicle a month. Live vehicle location and 90 days of trip history." },
  { label: "Pro", figure: "$29", body: "Per vehicle a month. Adds driver safety scores and maintenance alerts." },
  { label: "Enterprise", figure: "Custom", body: "For large fleets with many depots. Single sign-on and a data export API." },
];

const FLEETS = [
  { title: "Last-mile delivery", body: "See which stops are done, which van is running late, and who can take one more drop." },
  { title: "Distribution", body: "Track trucks between depots and know when each one is due back at the dock." },
  { title: "HVAC", body: "Send the closest technician to an urgent call and keep service vans on schedule." },
  { title: "Plumbing and electrical", body: "Know who is on site, who is driving and who is free for the next job." },
  { title: "Landscaping", body: "Follow crews across job sites and cut the time trucks spend idling." },
  { title: "Pest control", body: "Keep recurring routes tight and every vehicle serviced on time." },
];

const REASONS = [
  {
    icon: <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
    title: "One screen, not three tools",
    body: "Location, safety and maintenance share one map and one vehicle list, so nobody stitches reports together.",
  },
  {
    icon: <path d="M4 18V9m5 9V5m5 13v-7m5 7V8M3 21h18" />,
    title: "Priced by the vehicle",
    body: "You pay per vehicle, per month. Adding ten vans changes the bill by ten vans, and nothing else.",
  },
  {
    icon: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4" />,
    title: "Built for 20 to 2,000",
    body: "Made for delivery and service fleets of light and medium duty vehicles, not for long-haul trucking.",
  },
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
    q: "What happens in the demo?",
    a: "A 30-minute call. You see your kind of routes on a live map, how safety scores are worked out, and how maintenance alerts are set up.",
  },
  {
    q: "Is Roadwren a real company?",
    a: "No. Roadwren is a fictional company made for a demo project. The prices, vehicles and numbers on this site are made up, and no one will contact you.",
  },
];

// A van seen from above, nose up.
function VanTop({ className, tone = "#f6f7f3" }: { className?: string; tone?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 264" aria-hidden="true" focusable="false">
      <rect x="6" y="66" width="12" height="16" rx="4" fill="#20302a" />
      <rect x="102" y="66" width="12" height="16" rx="4" fill="#20302a" />
      <rect x="12" y="6" width="96" height="252" rx="22" fill={tone} stroke="rgba(16,35,28,0.18)" />
      <path d="M22 30 Q60 14 98 30 L98 52 Q60 44 22 52 Z" fill="rgba(16,35,28,0.06)" />
      <rect x="20" y="10" width="16" height="7" rx="3.5" fill="#ffe9a8" />
      <rect x="84" y="10" width="16" height="7" rx="3.5" fill="#ffe9a8" />
      <path d="M22 60 Q60 50 98 60 L92 92 Q60 86 28 92 Z" fill="#1b2a25" />
      <path d="M30 64 Q60 57 78 61 L70 84 Q50 82 34 86 Z" fill="rgba(255,255,255,0.12)" />
      <rect x="20" y="98" width="80" height="138" rx="8" fill="#ffffff" stroke="rgba(16,35,28,0.12)" />
      <path d="M28 124 H92 M28 150 H92 M28 176 H92 M28 202 H92" stroke="rgba(16,35,28,0.08)" strokeWidth="2" />
      <rect x="30" y="244" width="60" height="6" rx="3" fill="#1b2a25" />
      <rect x="18" y="250" width="12" height="5" rx="2.5" fill="#e2574c" />
      <rect x="90" y="250" width="12" height="5" rx="2.5" fill="#e2574c" />
    </svg>
  );
}

// A small card that floats over a picture: a label, one big figure, a status and an action.
function Metric({
  className,
  label,
  figure,
  unit,
  status,
  action,
}: {
  className?: string;
  label: string;
  figure: string;
  unit?: string;
  status: string;
  action: string;
}) {
  return (
    <div className={className ? `metric ${className}` : "metric"}>
      <span className="metric-label">{label}</span>
      <span className="metric-main">
        <b>
          {figure}
          {unit && <small>{unit}</small>}
        </b>
        <em>{status}</em>
      </span>
      <span className="metric-action">{action}</span>
    </div>
  );
}

function Frame({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`frame ${className}`} aria-hidden="true" data-reveal="frame">
      {children}
    </div>
  );
}

// A two-lane road seen from the air.
function RoadScene() {
  return (
    <svg className="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="400" height="420" fill="#b9c4a4" />
      <g transform="rotate(-24 200 210)">
        <rect x="-60" y="-120" width="150" height="660" fill="#a9b592" />
        <path d="M-40 -80 H70 M-40 0 H70 M-40 80 H70 M-40 160 H70 M-40 240 H70 M-40 320 H70 M-40 400 H70" stroke="#99a683" strokeWidth="10" />
        <rect x="90" y="-120" width="220" height="660" fill="#39443f" />
        <rect x="98" y="-120" width="5" height="660" fill="#e9c75a" />
        <rect x="297" y="-120" width="5" height="660" fill="#e9c75a" />
        <path className="scene-dash" d="M200 -120 V540" stroke="#f4f5f0" strokeWidth="5" strokeDasharray="34 30" />
      </g>
    </svg>
  );
}

// A street and a row of parked vehicles seen from the air.
function StreetScene() {
  const parked = [40, 96, 152, 264, 320];
  return (
    <svg className="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="400" height="420" fill="#c9bfa4" />
      <rect y="0" width="400" height="120" fill="#b7ad92" />
      <path d="M20 20 H160 V100 H20 Z M190 20 H380 V100 H190 Z" fill="#a39a80" />
      <rect y="120" width="400" height="190" fill="#3b4541" />
      <path d="M0 215 H400" stroke="#f4f5f0" strokeWidth="4" strokeDasharray="26 22" />
      <path d="M0 128 H400 M0 302 H400" stroke="#d9dcd3" strokeWidth="3" />
      {parked.map((x) => (
        <g key={x} transform={`translate(${x} 136)`}>
          <rect width="36" height="62" rx="9" fill={x === 152 ? "#f0b25a" : "#f6f7f3"} />
          <rect x="5" y="12" width="26" height="12" rx="4" fill="#1b2a25" />
        </g>
      ))}
      <g className="scene-drive">
        <rect x="-70" y="236" width="70" height="38" rx="10" fill="#f6f7f3" />
        <rect x="-26" y="241" width="13" height="28" rx="4" fill="#1b2a25" />
      </g>
      <rect y="310" width="400" height="110" fill="#b7ad92" />
      <path d="M30 340 H200 V420 H30 Z M230 340 H370 V420 H230 Z" fill="#a39a80" />
    </svg>
  );
}

// A depot yard with a row of vans, nose in.
function DepotScene() {
  return (
    <svg className="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="400" height="420" fill="#4a544f" />
      <rect width="400" height="96" fill="#8c9788" />
      <path d="M0 96 H400" stroke="#6f7a6d" strokeWidth="8" />
      {[30, 104, 178, 252, 326].map((x, i) => (
        <g key={x}>
          <path d={`M${x - 8} 120 V300`} stroke="#d9dcd3" strokeWidth="3" />
          <g transform={`translate(${x} 128)`}>
            <rect width="52" height="150" rx="12" fill={i === 3 ? "#86d6b4" : "#f6f7f3"} />
            <rect x="6" y="20" width="40" height="20" rx="6" fill="#1b2a25" />
            <rect x="6" y="50" width="40" height="86" rx="5" fill="rgba(255,255,255,0.7)" />
          </g>
        </g>
      ))}
      <path d="M392 120 V300" stroke="#d9dcd3" strokeWidth="3" />
      <path d="M0 360 H400" stroke="#e9c75a" strokeWidth="4" strokeDasharray="30 20" />
    </svg>
  );
}

// A dark street map with a route and three vans driving on it.
function MapScene() {
  return (
    <svg className="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="400" height="420" fill="#16231e" />
      <path d="M0 110 H400 M0 250 H400 M130 0 V420 M290 0 V420" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
      <path
        d="M40 40 h60 v40 h-60z M160 30 h100 v50 h-100z M320 40 h50 v40 h-50z M30 140 h70 v80 h-70z M160 140 h100 v80 h-100z M320 140 h60 v80 h-60z M30 280 h70 v100 h-70z M160 280 h100 v100 h-100z M320 280 h60 v100 h-60z"
        fill="rgba(255,255,255,0.04)"
      />
      <path
        className="scene-route"
        d="M30 390 L130 390 L130 250 L290 250 L290 110 L380 110"
        fill="none"
        stroke="#86d6b4"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="390" r="7" fill="#16231e" stroke="#86d6b4" strokeWidth="3" />
      <circle cx="380" cy="110" r="7" fill="#16231e" stroke="#86d6b4" strokeWidth="3" />
      <g className="scene-van-a">
        <circle className="scene-pulse" r="18" fill="rgba(134,214,180,0.3)" />
        <rect x="-12" y="-7" width="24" height="14" rx="4" fill="#ffffff" />
      </g>
      <g className="scene-van-b">
        <rect x="-10" y="-6" width="20" height="12" rx="3.5" fill="rgba(255,255,255,0.6)" />
      </g>
      <g className="scene-van-c">
        <rect x="-10" y="-6" width="20" height="12" rx="3.5" fill="#f0b25a" />
      </g>
    </svg>
  );
}

function VehicleScreen() {
  const rows = [
    { name: "Van 14", place: "Route 3, stop 6 of 11", status: "Moving", tone: "go" },
    { name: "Truck 07", place: "Depot North", status: "Stopped", tone: "stop" },
    { name: "Van 22", place: "Route 5, stop 2 of 9", status: "Moving", tone: "go" },
    { name: "Van 09", place: "Customer site, 14 min", status: "Idling", tone: "warn" },
  ];
  return (
    <div className="screen">
      <p className="screen-title">
        Vehicles <span>45 online</span>
      </p>
      <ul className="rows">
        {rows.map((v) => (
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
  );
}

function SafetyScreen() {
  const rows = [
    { name: "Driver 12", score: 96 },
    { name: "Driver 31", score: 88 },
    { name: "Driver 08", score: 74 },
    { name: "Driver 27", score: 61 },
  ];
  return (
    <div className="screen">
      <p className="screen-title">
        Safety scores <span>This week</span>
      </p>
      <ul className="rows">
        {rows.map((d) => (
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
  );
}

function ServiceScreen() {
  const rows = [
    { name: "Truck 07, oil change", due: "400 mi left", used: 92 },
    { name: "Van 14, brake check", due: "1,900 mi left", used: 68 },
    { name: "Van 22, tire rotation", due: "3,200 mi left", used: 41 },
  ];
  return (
    <div className="screen">
      <p className="screen-title">
        Service due <span>Next 30 days</span>
      </p>
      <ul className="rows">
        {rows.map((s) => (
          <li key={s.name} className="row-stack">
            <span className="row-top">
              <b>{s.name}</b>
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
  );
}

const PRODUCT_TABS: ProductTab[] = [
  {
    id: "location",
    title: "Live vehicle location",
    body: 'Every van and truck on one map, updated every few seconds. Dispatch answers "where is it?" without a phone call.',
    screen: (
      <>
        <MapScene />
        <VehicleScreen />
      </>
    ),
  },
  {
    id: "safety",
    title: "Driver safety scores",
    body: "Harsh braking, speeding and idling, scored per driver and per week, so coaching starts from the same facts.",
    screen: (
      <>
        <StreetScene />
        <SafetyScreen />
      </>
    ),
  },
  {
    id: "maintenance",
    title: "Maintenance alerts",
    body: "Service reminders by mileage and engine hours reach the shop while the vehicle is still on the road.",
    screen: (
      <>
        <DepotScene />
        <ServiceScreen />
      </>
    ),
  },
];

function Rings({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {[150, 230, 310, 390, 470, 550, 630].map((r) => (
        <circle key={r} cx="600" cy="560" r={r} />
      ))}
    </svg>
  );
}

export default function Home() {
  return (
    <main className="home">
      <RevealOnScroll />

      <div className="wrap">
        <section className="hero">
          <Rings className="hero-rings" />
          <div className="hero-copy">
            <h1 className="hero-title">
              <span>Know where every vehicle is</span>
              <i className="hero-rule" aria-hidden="true">
                <b />
              </i>
              <span>and how it is driven</span>
            </h1>
            <p className="hero-sub">
              Roadwren puts live location, driver safety scores and maintenance alerts on one
              screen, for delivery and service fleets.
            </p>
            <Link className="button button-ink" href="/demo">
              Book a demo
            </Link>
          </div>
          <div className="hero-stage" aria-hidden="true">
            <VanTop className="hero-van" />
            <Metric
              className="hero-metric-a"
              label="Idling today"
              figure="41"
              unit="min"
              status="Above fleet average"
              action="See idling by driver"
            />
            <Metric
              className="hero-metric-b"
              label="Oil life"
              figure="400"
              unit="mi"
              status="Service due"
              action="Schedule oil change"
            />
          </div>
          <Link className="hero-promo" href="/pricing">
            <span>
              <small>Plans from $19 per vehicle</small>
              <b>See plans and pricing</b>
            </span>
            <i aria-hidden="true">&rarr;</i>
          </Link>
        </section>

        <div className="types" aria-hidden="true">
          <div className="types-track">
            {[0, 1].map((copy) => (
              <ul key={copy}>
                {FLEET_TYPES.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        <section className="statement" aria-label="What Roadwren does">
          <p>
            Stop calling drivers to ask where they are. See every vehicle, score how each one is
            driven, and service it before it breaks down, from one screen.
          </p>
        </section>

        <section className="facts" aria-label="Roadwren at a glance">
          <Frame className="facts-frame">
            <RoadScene />
            <VanTop className="road-van" />
          </Frame>
          <div className="facts-list">
            <p className="kicker">What Roadwren is built for</p>
            <ul>
              {FACTS.map((fact) => (
                <li key={fact.label} data-reveal>
                  <b>{fact.figure}</b>
                  <span>{fact.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="how" id="how" aria-labelledby="how-title">
        <div className="wrap">
          <h2 className="kicker kicker-center" id="how-title">
            How Roadwren works
          </h2>

          <div className="step">
            <div className="step-copy" data-reveal>
              <span className="step-num">01</span>
              <h3>See the whole fleet</h3>
              <p>
                Every van and truck on one map, updated every few seconds. No more calls to ask
                where a driver is.
              </p>
            </div>
            <Frame className="step-frame">
              <MapScene />
              <Metric
                className="frame-metric frame-metric-tr"
                label="On the road"
                figure="42"
                unit="/45"
                status="2 stopped, 1 idling"
                action="Open fleet map"
              />
            </Frame>
          </div>

          <div className="step step-flip">
            <div className="step-copy" data-reveal>
              <span className="step-num">02</span>
              <h3>Know how each one is driven</h3>
              <p>
                Harsh braking, speeding and idling become one score per driver, per week, with
                the events behind it.
              </p>
            </div>
            <Frame className="step-frame">
              <StreetScene />
              <Metric
                className="frame-metric frame-metric-tl"
                label="Harsh braking"
                figure="6"
                unit="events"
                status="This week"
                action="See events for Van 14"
              />
            </Frame>
          </div>

          <div className="step">
            <div className="step-copy" data-reveal>
              <span className="step-num">03</span>
              <h3>Fix it before it breaks down</h3>
              <p>
                Reminders by mileage and engine hours tell the shop what is due next, while the
                vehicle is still earning.
              </p>
            </div>
            <Frame className="step-frame">
              <DepotScene />
              <div className="frame-card">
                <p className="screen-title">
                  Truck 07 <span>Take action</span>
                </p>
                <ul className="rows">
                  <li>
                    <span>Oil life</span>
                    <b className="tone-stop">400 mi left</b>
                  </li>
                  <li>
                    <span>Brake pads</span>
                    <b>Good</b>
                  </li>
                  <li>
                    <span>Tire pressure</span>
                    <b>Good</b>
                  </li>
                </ul>
              </div>
            </Frame>
          </div>
        </div>
      </section>

      <div className="wrap">
        <section className="panel-mint plans-panel" aria-labelledby="plans-title">
          <h2 className="visually-hidden" id="plans-title">
            Plans
          </h2>
          <ul>
            {PLAN_ROWS.map((row) => (
              <li key={row.label} data-reveal>
                <span className="kicker">{row.label}</span>
                <b>{row.figure}</b>
                <p>{row.body}</p>
              </li>
            ))}
          </ul>
          <Link className="text-link" href="/pricing">
            Compare the plans
          </Link>
        </section>
      </div>

      <section className="night-band" aria-label="What dispatch sees">
        <svg className="night-map" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <path d="M0 90 H1200 M0 210 H1200 M0 330 H1200 M150 0 V420 M360 0 V420 M600 0 V420 M830 0 V420 M1040 0 V420" />
          <path d="M0 420 L520 0 M700 420 L1200 60" />
        </svg>
        <div className="wrap night-inner">
          <p className="kicker kicker-dot">What dispatch sees</p>
          <p className="night-quote" data-reveal>
            Forty-five vehicles, one screen. The three that need attention are at the top.
          </p>
          <Metric
            className="night-metric night-metric-a"
            label="Speeding"
            figure="74"
            unit="mph"
            status="In a 55 zone"
            action="Notify the driver"
          />
          <Metric
            className="night-metric night-metric-b"
            label="Parked"
            figure="9"
            unit="days"
            status="Van 31"
            action="See idle vehicles"
          />
        </div>
      </section>

      <div className="wrap">
        <section className="product" id="product" aria-labelledby="product-title">
          <h2 className="lede" id="product-title">
            Roadwren brings location, safety and maintenance together, and shows what needs
            attention first.
          </h2>
          <ProductTabs tabs={PRODUCT_TABS} />
        </section>
      </div>

      <section className="fleets" id="fleets" aria-labelledby="fleets-title">
        <div className="wrap fleets-grid">
          <div className="fleets-side">
            <h2 className="kicker" id="fleets-title">
              Who it is for
            </h2>
            <Frame className="fleets-frame">
              <DepotScene />
            </Frame>
          </div>
          <div className="accordion">
            {FLEETS.map((fleet, i) => (
              <details key={fleet.title} name="fleets" open={i === 0}>
                <summary>
                  <span>{fleet.title}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{fleet.body}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="wrap">
        <section className="panel-mint why" aria-labelledby="why-title">
          <h2 className="kicker kicker-center" id="why-title">
            Why Roadwren
          </h2>
          <ul>
            {REASONS.map((reason, i) => (
              <li key={reason.title} data-reveal style={{ transitionDelay: `${i * 100}ms` }}>
                <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  {reason.icon}
                </svg>
                <h3>{reason.title}</h3>
                <p>{reason.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="closing" id="faq" aria-labelledby="faq-title">
        <div className="wrap closing-grid">
          <h2 className="closing-title" id="faq-title">
            FAQ
          </h2>
          <div className="accordion accordion-night">
            {FAQS.map((item) => (
              <details key={item.q} name="faq">
                <summary>
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
        <div className="wrap closing-cta">
          <div data-reveal>
            <p>
              See Roadwren on your own routes. Tell us your fleet size and we will show you the
              rest.
            </p>
            <Link className="button button-mint" href="/demo">
              Book a demo
            </Link>
          </div>
          <Metric
            className="closing-metric"
            label="Service overdue"
            figure="6"
            unit="days"
            status="Van 03"
            action="Book the shop"
          />
        </div>
      </section>
    </main>
  );
}
