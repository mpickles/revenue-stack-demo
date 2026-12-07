import { checkForBot } from "@/lib/botCheck";
import { upsertContact } from "@/lib/hubspot";
import { validateLead, type Lead } from "@/lib/leadSchema";
import { deliverToSalesforce, readSalesforceConfig } from "@/lib/salesforce";

const MAX_BODY_BYTES = 10_000;

// True when HubSpot has the contact. Logs the status only.
async function sendToHubSpot(lead: Lead, token: string): Promise<boolean> {
  try {
    const upsert = await upsertContact(lead, token);
    if (upsert.delivered) return true;
    console.error(`[lead] HubSpot upsert failed: status=${upsert.status}, form_id=${lead.form_id}`);
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[lead] HubSpot request failed: ${name}, form_id=${lead.form_id}`);
  }
  return false;
}

// True when Salesforce has the lead. Logs the step and the status only: an
// error body from Salesforce can hold the visitor's details.
async function sendToSalesforce(lead: Lead): Promise<boolean | null> {
  const config = readSalesforceConfig(process.env);
  if (!config) return null;
  try {
    const result = await deliverToSalesforce(lead, config);
    if (result.delivered) return true;
    console.error(
      `[lead] Salesforce ${result.step} failed: status=${result.status}, form_id=${lead.form_id}`,
    );
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[lead] Salesforce request failed: ${name}, form_id=${lead.form_id}`);
  }
  return false;
}

// Log lines carry form_id and status only. Never an email or a request body.
export async function POST(request: Request): Promise<Response> {
  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) throw new Error("too large");
    input = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, errors: ["body"] }, { status: 400 });
  }

  // A bot gets the same answer as a person and no lead is sent anywhere.
  const verdict = checkForBot(input);
  if (verdict.bot) {
    console.info(`[lead] dropped: ${verdict.reason}`);
    return Response.json({ ok: true, delivered: false, reason: "accepted" });
  }

  const result = validateLead(input);
  if (!result.ok) {
    return Response.json({ ok: false, errors: result.errors }, { status: 400 });
  }
  const { lead } = result;

  // Salesforce is tried on its own, so a HubSpot failure never costs the lead
  // and a Salesforce failure never costs the contact.
  const inSalesforce = await sendToSalesforce(lead);

  const token = process.env.HUBSPOT_TOKEN;
  if (!token) {
    if (inSalesforce === null) {
      console.info(`[lead] not delivered: HUBSPOT_TOKEN unset, form_id=${lead.form_id}`);
      return Response.json({ ok: true, delivered: false, reason: "hubspot_not_configured" });
    }
    if (inSalesforce) return Response.json({ ok: true, delivered: true });
    return Response.json({ ok: false, delivered: false, reason: "crm_error" }, { status: 502 });
  }

  const inHubSpot = await sendToHubSpot(lead, token);
  // The visitor sees thanks when either CRM has them. The failure is in the log.
  // partial marks one CRM that is set up refusing, so the hourly monitor fails
  // on it. Salesforce not being set up (null) is not a refusal.
  if (inHubSpot && inSalesforce !== false) return Response.json({ ok: true, delivered: true });
  if (inHubSpot || inSalesforce) return Response.json({ ok: true, delivered: true, partial: true });
  return Response.json({ ok: false, delivered: false, reason: "crm_error" }, { status: 502 });
}
