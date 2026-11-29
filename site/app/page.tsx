import Link from "next/link";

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
    body: "Tell us how many vehicles you run. A 30-minute call shows Roadwren on routes like yours.",
  },
  {
    title: "Connect your vehicles",
    body: "Each van and truck gets a tracker. Vehicles appear on the map as they come online.",
  },
  {
    title: "Run the fleet from one screen",
    body: "Location, safety scores and service reminders sit together, for dispatch and for the shop.",
  },
];

const FLEETS = [
  { title: "Last-mile delivery", body: "See which stops are done and which van is running late." },
  { title: "Distribution", body: "Track trucks between depots and know when each one is due back." },
  { title: "HVAC", body: "Send the closest technician and keep service vans on schedule." },
  { title: "Plumbing and electrical", body: "Know who is on site, who is driving and who is free." },
  { title: "Landscaping", body: "Follow crews across job sites and cut the time spent idling." },
  { title: "Pest control", body: "Keep recurring routes tight and vehicles serviced on time." },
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
      <section className="hero band-night">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-pill">Fleet telematics for delivery and service fleets</p>
            <h1 className="hero-title">Know where every vehicle is, and how it is driven</h1>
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
                  d="M30 330 L30 290 Q30 290 190 290 L190 210 L380 210 L380 130 L500 130"
                />
                <circle className="map-stop" cx="30" cy="330" r="7" />
                <circle className="map-stop" cx="190" cy="210" r="7" />
                <circle className="map-stop" cx="500" cy="130" r="7" />
                <circle className="map-pulse" cx="300" cy="210" r="18" />
                <circle className="map-vehicle" cx="300" cy="210" r="8" />
                <circle className="map-vehicle map-vehicle-dim" cx="190" cy="80" r="6" />
                <circle className="map-vehicle map-vehicle-dim" cx="440" cy="210" r="6" />
                <circle className="map-vehicle map-vehicle-warn" cx="110" cy="130" r="6" />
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

      <section className="facts" aria-label="Roadwren at a glance">
        <ul className="wrap facts-grid">
          {FACTS.map((fact) => (
            <li key={fact.figure}>
              <span className="fact-figure">{fact.figure}</span>
              <span className="fact-label">{fact.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" id="product" aria-labelledby="product-title">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">The product</p>
            <h2 id="product-title">One place to run the fleet</h2>
            <p>Three jobs that usually live in three tools, on one screen.</p>
          </div>

          <div className="split" id="location">
            <div className="split-copy">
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
            <div className="panel" aria-hidden="true">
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
            <div className="split-copy">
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
            <div className="panel" aria-hidden="true">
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
            <div className="split-copy">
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
            <div className="panel" aria-hidden="true">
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
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2 id="steps-title">From first call to a live map</h2>
          </div>
          <ol className="steps-grid">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="fleets" aria-labelledby="fleets-title">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">Who it is for</p>
            <h2 id="fleets-title">Built for fleets that deliver and fix things</h2>
            <p>Light and medium duty vehicles, out on local routes every day.</p>
          </div>
          <ul className="card-grid">
            {FLEETS.map((fleet) => (
              <li key={fleet.title} className="feature-card">
                <h3>{fleet.title}</h3>
                <p>{fleet.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section-tint" id="faq" aria-labelledby="faq-title">
        <div className="wrap faq-wrap">
          <div className="section-head">
            <p className="eyebrow">Questions</p>
            <h2 id="faq-title">Before you book</h2>
          </div>
          <div className="faq">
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
        <div className="wrap cta-inner">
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
