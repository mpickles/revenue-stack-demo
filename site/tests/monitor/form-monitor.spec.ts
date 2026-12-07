import { expect, test } from "@playwright/test";
import { MIN_FORM_MS, TRAP_FIELD } from "@/lib/botCheck";

// Build 0, broken form monitor, half A. Fills the real /demo form on the live
// site the way a visitor would and checks the visitor would see thanks. Half B
// (automation/n8n/form_monitor_crm_check.json) checks the lead reached
// Salesforce. Design: automation/monitors/README.md.
//
// The test details are fixed on purpose:
// - one email, so the repeat logic updates one lead instead of making a new one
//   every hour;
// - fleet size 1-19, so the lead is Nurture: no MQL Slack post, no response
//   timer, nothing in a rep queue;
// - company "Roadwren Monitor", so reports can filter it out.
export const MONITOR = {
  firstName: "Form",
  lastName: "Monitor",
  company: "Roadwren Monitor",
  email: "monitor@roadwren-monitor.example.com",
  fleetSize: "1-19",
} as const;

// The bot check drops a send under MIN_FORM_MS (3 s) from the form appearing.
const WAIT_MS = 4_000;

test("demo form on the live site takes a lead and shows thanks", async ({ page }) => {
  // Keep the monitor out of GA4. Tag Manager and its tags still load and run,
  // so a script that breaks the form still breaks this check; only the hits
  // to GA4 are dropped.
  await page.route(/(google-analytics\.com|analytics\.google\.com)\/(g|j)\/collect/, (route) =>
    route.abort(),
  );

  await page.goto("/demo");
  const submit = page.getByRole("button", { name: "Book my demo" });
  await expect(submit).toBeVisible();

  // No consent choice: the banner is left alone, the way many visitors leave it.
  // Wait past the bot check's minimum before touching the form.
  await page.waitForTimeout(WAIT_MS);
  expect(WAIT_MS).toBeGreaterThan(MIN_FORM_MS);

  await page.getByLabel("First name").fill(MONITOR.firstName);
  await page.getByLabel("Last name").fill(MONITOR.lastName);
  await page.getByLabel("Work email").fill(MONITOR.email);
  await page.getByLabel("Company").fill(MONITOR.company);
  await page.getByLabel("Fleet size (vehicles)").selectOption(MONITOR.fleetSize);

  // The trap field is never touched. Fail loudly if something filled it, since
  // the lead would then be dropped as a bot.
  await expect(page.locator(`input[name="${TRAP_FIELD}"]`)).toHaveValue("");

  const answer = page.waitForResponse(
    (res) => res.url().endsWith("/api/lead") && res.request().method() === "POST",
  );
  // A real click on the button, so a button covered or pushed out of view fails.
  await submit.click();
  const res = await answer;

  // The site answers ok to a bot too, so check the lead was really delivered:
  // delivered false means the send was dropped (bot check) or no CRM is set up.
  expect(res.status(), "the lead API status").toBe(200);
  const body = await res.json();
  expect(body, "the lead API answer").toMatchObject({ ok: true, delivered: true });
  // partial means one CRM refused the lead while the other took it. The visitor
  // still sees thanks, so this is the only place that failure shows.
  expect(body.partial, "one CRM refused the lead: see the Vercel log").toBeUndefined();

  await expect(page).toHaveURL(/\/thanks$/);
  await expect(page.getByRole("heading", { name: "Thanks, your demo request is in" })).toBeVisible();
});
