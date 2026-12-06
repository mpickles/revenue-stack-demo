import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { FleetPicker } from "@/components/home/FleetPicker";
import { IdleCalculator } from "@/components/home/IdleCalculator";
import { SurveyMap } from "@/components/home/SurveyMap";
import { ProductTour } from "@/components/home/ProductTour";
import { StickyCta } from "@/components/home/StickyCta";
import { FAQS } from "@/lib/faqs";
import { PLANS } from "@/lib/plans";
import { faqSchema } from "@/lib/schema";

// Every number, vehicle, driver and customer on this page is made up, like the company.
// Layout and rules: docs/brand.md, "Site layout".

const FACTS = [
  { figure: "20 to 2,000", label: "vehicles in the fleets Roadwren is built for" },
  { figure: "$19", label: "per vehicle a month on the Core plan" },
  { figure: "30 min", label: "for a demo on your own routes" },
];

const STEPS = [
  {
    title: "Book a demo",
    when: "Day 1",
    body: "Tell us how many vehicles you run. A 30-minute call shows Roadwren on routes like yours.",
  },
  {
    title: "Connect your vehicles",
    when: "Week 1",
    body: "Each van and truck gets a tracker. Vehicles appear on the map as they come online.",
  },
  {
    title: "Run the fleet from one screen",
    when: "From then on",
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
            <FleetPicker id="hero-fleet" />
            <p className="hero-alt">
              Not ready to talk? <Link className="text-link" href="/pricing">See plans and pricing</Link>
            </p>
          </div>
          <div className="hero-field">
            <SurveyMap />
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
          <ProductTour />
        </div>
      </section>

      <section className="section section-rule calc-section" id="idling" aria-labelledby="idling-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="idling-title">What idling costs you now</h2>
            <p>Move the sliders to match your fleet. Ten vans idling 30 minutes a day is 25 hours a week.</p>
          </div>
          <IdleCalculator />
        </div>
      </section>

      <section className="section" id="story" aria-labelledby="story-title">
        <div className="wrap story">
          <div className="story-copy">
            <h2 id="story-title" className="story-kicker">The whiteboard broke at 20 vans</h2>
            <p>
              Northfield Plumbing ran 14 vans off a whiteboard and a group text. It worked for
              years. Then they hired their 20th tech. Two vans showed up at the same job. One sat
              in a lot all morning. They moved the board into Roadwren in an afternoon.
            </p>
            <figure className="quote">
              <blockquote>
                <p>&ldquo;We did not need software at 14 vans. At 20 we could not run without it.&rdquo;</p>
              </blockquote>
              <figcaption>
                <span className="quote-mark" aria-hidden="true">SO</span>
                <span>
                  <b>Sam Ortiz</b>
                  <small>Owner, Northfield Plumbing, 22 vans</small>
                </span>
              </figcaption>
            </figure>
            <p className="story-note">
              This story is an illustration. Northfield Plumbing is made up, and Roadwren is a demo company.
            </p>
          </div>
          <ol className="story-line" aria-label="Northfield Plumbing, in three steps">
            <li>
              <span className="data story-n">14</span>
              <span>vans on a whiteboard and a group text</span>
            </li>
            <li className="story-break">
              <span className="data story-n">20th</span>
              <span>tech hired. Two vans at one job, one sitting in a lot</span>
            </li>
            <li>
              <span className="data story-n">22</span>
              <span>vans on one map, moved over in an afternoon</span>
            </li>
          </ol>
        </div>
      </section>

      <section className="section section-rule" id="how" aria-labelledby="steps-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="steps-title">From first call to a live map</h2>
          </div>
          <ol className="route-steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="route-stop" aria-hidden="true" />
                <span className="data route-when">{step.when}</span>
                <h3>
                  <span className="visually-hidden">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p>{step.body}</p>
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
                  <Link className="price-link" href={`/demo?plan=${plan.id}`}>
                    Book a demo for {plan.name}
                  </Link>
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

      <section className="band cta-band" aria-labelledby="cta-title">
        <div className="wrap cta-inner">
          <div>
            <h2 id="cta-title">See Roadwren on your own routes</h2>
            <p>A 30-minute demo. Tell us your fleet size and we will show you the rest.</p>
          </div>
          <FleetPicker id="end-fleet" tone="band" />
        </div>
      </section>

      <StickyCta />
    </main>
  );
}
