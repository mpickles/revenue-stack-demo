import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { FAQS } from "@/lib/faqs";
import { PLANS } from "@/lib/plans";
import { faqSchema } from "@/lib/schema";

// Every number, vehicle and driver on this page is made up, like the company.
// Layout and rules: docs/brand.md, "Site layout".

const FACTS = [
  { figure: "20 to 2,000", label: "vehicles in the fleets Roadwren is built for" },
  { figure: "$19", label: "per vehicle a month on the Core plan" },
  { figure: "30 min", label: "for a demo on your own routes" },
];

// tone: "ok" is fine, "off" is parked, "alert" is the one thing to look at.
const VEHICLES = [
  { name: "Van 14", place: "Route 3, stop 6 of 11", status: "Moving", tone: "ok" },
  { name: "Truck 07", place: "Depot North", status: "Stopped", tone: "off" },
  { name: "Van 22", place: "Route 5, stop 2 of 9", status: "Moving", tone: "ok" },
  { name: "Van 09", place: "Customer site", status: "Idling 14 min", tone: "alert" },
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

const ROUTE = "M30 330 L30 290 L190 290 L190 210 L380 210 L380 130 L500 130";

// "$19 per vehicle / month" -> amount "$19", unit "per vehicle / month".
function splitPrice(price: string) {
  const [first, ...rest] = price.split(" ");
  return first.startsWith("$") ? { amount: first, unit: rest.join(" ") } : { amount: price, unit: "" };
}

export default function Home() {
  return (
    <main className="home">
      <JsonLd data={faqSchema(FAQS)} />

      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1 id="hero-title" className="hero-title">Know where every van is.</h1>
            <p className="hero-sub">
              Live location, driver safety scores and maintenance alerts for delivery and
              service fleets of 20 to 2,000 vehicles.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary button-lg" href="/demo">
                Book a 30-minute demo
              </Link>
              <Link className="text-link" href="/pricing">
                See plans and pricing
              </Link>
            </div>
          </div>

          {/* A made-up fleet map in the teal field. Decorative. */}
          <div className="hero-field" aria-hidden="true">
            <div className="map">
              <svg viewBox="0 0 520 360" preserveAspectRatio="xMidYMid slice" focusable="false">
                <path
                  className="map-block"
                  d="M60 40 h110 v70 h-110 z M210 40 h150 v70 h-150 z M400 40 h90 v70 h-90 z M60 150 h110 v120 h-110 z M210 150 h150 v40 h-150 z M210 230 h150 v90 h-150 z M400 230 h90 v90 h-90 z M400 150 h90 v40 h-90 z"
                />
                <path className="map-road" d="M0 130 H520 M0 210 H520 M190 0 V360 M380 0 V360" />
                <path className="map-route" pathLength={1} d={ROUTE} />
                <circle className="map-stop map-stop-done" cx="30" cy="330" r="6" />
                <circle className="map-stop map-stop-done" cx="190" cy="210" r="6" />
                <circle className="map-stop" cx="500" cy="130" r="6" />
                <g className="van van-parked" transform="translate(440 210)">
                  <rect x="-11" y="-6" width="22" height="12" rx="3" />
                </g>
                <g className="van van-parked van-alert" transform="translate(190 60)">
                  <rect x="-11" y="-6" width="22" height="12" rx="3" />
                </g>
                <g className="van van-main">
                  <rect x="-13" y="-7" width="26" height="14" rx="3" />
                  <rect className="van-glass" x="4" y="-5" width="6" height="10" rx="1.5" />
                </g>
              </svg>
              <p className="map-chip">
                <span className="data">Van 14</span>
                <span>Route 3, stop 6 of 11</span>
                <span className="data map-chip-time">2 min ago</span>
              </p>
            </div>
          </div>
        </div>

        <ul className="wrap facts" aria-label="Roadwren at a glance">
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
            <h2 id="product-title">One place to run the fleet</h2>
            <p>
              Stop calling drivers to ask where they are. See every vehicle, score how each one
              is driven, and service it before it breaks down. Three jobs that usually live in
              three tools, on one screen.
            </p>
          </div>

          <article className="job" id="location" aria-labelledby="location-title">
            <div className="job-copy">
              <h3 id="location-title">See every van and truck on one map</h3>
              <p>
                Positions update every few seconds, so dispatch answers &ldquo;where is it?&rdquo;
                without a phone call.
              </p>
              <ul className="dashes">
                <li>Moving, stopped and idling at a glance</li>
                <li>Each route with its stops, done and to do</li>
                <li>Trip history you can replay</li>
              </ul>
            </div>
            <figure className="crop" aria-hidden="true">
              <p className="crop-title">
                Vehicles <span className="data">45 online</span>
              </p>
              <ul className="rows">
                {VEHICLES.map((v) => (
                  <li key={v.name}>
                    <span className="data row-name">{v.name}</span>
                    <span className="row-place">{v.place}</span>
                    <span className={`status status-${v.tone}`}>{v.status}</span>
                  </li>
                ))}
              </ul>
            </figure>
          </article>

          <article className="job" id="safety" aria-labelledby="safety-title">
            <div className="job-copy">
              <h3 id="safety-title">Know how each vehicle is driven</h3>
              <p>
                Harsh braking, speeding and idling are scored per driver and per week, so
                coaching starts from the same facts for everyone.
              </p>
              <ul className="dashes">
                <li>One score per driver, from 0 to 100</li>
                <li>The events behind every score</li>
                <li>Week over week, so progress shows</li>
              </ul>
            </div>
            <figure className="crop" aria-hidden="true">
              <p className="crop-title">
                Safety scores <span className="data">This week</span>
              </p>
              <ul className="rows">
                {DRIVERS.map((d) => (
                  <li key={d.name}>
                    <span className="data row-name">{d.name}</span>
                    <span className="bar">
                      <i
                        className={d.score < 70 ? "bar-alert" : undefined}
                        style={{ transform: `scaleX(${d.score / 100})` }}
                      />
                    </span>
                    <span className="data row-num">{d.score}</span>
                  </li>
                ))}
              </ul>
            </figure>
          </article>

          <article className="job" id="maintenance" aria-labelledby="maintenance-title">
            <div className="job-copy">
              <h3 id="maintenance-title">Service a vehicle before it breaks down</h3>
              <p>
                Reminders by mileage and engine hours reach the shop while the vehicle is still
                on the road, not on a tow truck.
              </p>
              <ul className="dashes">
                <li>Schedules by mileage or engine hours</li>
                <li>One list of what is due next</li>
                <li>Alerts by email when a service is close</li>
              </ul>
            </div>
            <figure className="crop" aria-hidden="true">
              <p className="crop-title">
                Service due <span className="data">Next 30 days</span>
              </p>
              <ul className="rows">
                {SERVICES.map((s) => (
                  <li key={s.name} className="row-stack">
                    <span className="row-top">
                      <span>
                        <span className="data">{s.name}</span>, {s.job}
                      </span>
                      <span className="data row-due">{s.due}</span>
                    </span>
                    <span className="bar">
                      <i
                        className={s.used >= 90 ? "bar-alert" : undefined}
                        style={{ transform: `scaleX(${s.used / 100})` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </figure>
          </article>
        </div>
      </section>

      <section className="section section-rule" aria-labelledby="steps-title">
        <div className="wrap two-col">
          <h2 id="steps-title">From first call to a live map</h2>
          <ol className="numbered">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="data numbered-n">{i + 1}</span>
                <span>
                  <b>{step.title}</b>
                  <span className="numbered-body">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section-rule" id="fleets" aria-labelledby="fleets-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="fleets-title">Built for fleets that deliver and fix things</h2>
            <p>Light and medium duty vehicles, out on local routes every day.</p>
          </div>
          <dl className="fleet-list">
            {FLEETS.map((fleet) => (
              <div key={fleet.title}>
                <dt>{fleet.title}</dt>
                <dd>{fleet.body}</dd>
              </div>
            ))}
          </dl>
          <p className="fit-note">
            Roadwren is built for fleets of 20 to 2,000 vehicles. Smaller fleets can still ask
            for a demo.
          </p>
        </div>
      </section>

      <section className="section section-rule" id="pricing" aria-labelledby="pricing-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="pricing-title">Priced per vehicle, per month</h2>
            <p>
              Billed monthly. All prices are made up. <Link href="/pricing">Compare the plans</Link>
            </p>
          </div>
          <ul className="price-rows">
            {PLANS.map((plan) => {
              const { amount, unit } = splitPrice(plan.price);
              return (
                <li key={plan.id}>
                  <b>{plan.name}</b>
                  <span className={unit ? "price-amount" : "price-amount price-amount-text"}>{amount}</span>
                  {unit && <span className="price-unit">{unit}</span>}
                  <span className="price-summary">{plan.summary}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="section section-rule" id="faq" aria-labelledby="faq-title">
        <div className="wrap two-col">
          <h2 id="faq-title">Questions before you book</h2>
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

      <section className="cta-band" aria-labelledby="cta-title">
        <div className="wrap cta-inner">
          <h2 id="cta-title">See Roadwren on your own routes</h2>
          <p>A 30-minute demo. Tell us your fleet size and we will show you the rest.</p>
          <Link className="button button-on-band button-lg" href="/demo">
            Book a 30-minute demo
          </Link>
        </div>
      </section>
    </main>
  );
}
