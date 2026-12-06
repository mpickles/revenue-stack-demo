import { FLEET_SIZE_BANDS } from "@/lib/fleetSize";

// Step one of booking: pick a fleet size here, finish on /demo with it chosen.
// A plain GET form, so it works without JavaScript. /demo reads ?fleet=.
export function FleetPicker({ id, tone = "paper" }: { id: string; tone?: "paper" | "band" }) {
  return (
    <form className={`picker picker-${tone}`} action="/demo" method="get">
      <label htmlFor={id}>How many vehicles do you run?</label>
      <div className="picker-row">
        <select id={id} name="fleet" required defaultValue="">
          <option value="" disabled>
            Choose a fleet size
          </option>
          {FLEET_SIZE_BANDS.map((band) => (
            <option key={band} value={band}>
              {band} vehicles
            </option>
          ))}
        </select>
        <button className={tone === "band" ? "button button-on-band" : "button button-primary"} type="submit">
          Book a demo
        </button>
      </div>
    </form>
  );
}
