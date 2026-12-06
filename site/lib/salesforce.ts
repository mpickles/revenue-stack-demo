import type { Lead } from "./leadSchema";

const API_VERSION = "v66.0";

export type SalesforceConfig = { domain: string; clientId: string; clientSecret: string };

// All three or nothing. A half-set config is treated as not configured.
export function readSalesforceConfig(env: Record<string, string | undefined>): SalesforceConfig | null {
  const domain = (env.SALESFORCE_DOMAIN ?? "").trim().replace(/\/+$/, "");
  const clientId = (env.SALESFORCE_CLIENT_ID ?? "").trim();
  const clientSecret = (env.SALESFORCE_CLIENT_SECRET ?? "").trim();
  if (!domain || !clientId || !clientSecret) return null;
  return { domain, clientId, clientSecret };
}

// The email goes inside a quoted string in the lookup query. A backslash or a
// quote in it would end that string early, so both are escaped first.
export function escapeSoql(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

// Lead field for each value the form may send. Stage, segment, owner and Lead
// Source are not here: the Flows set them. fbclid and ga_client_id have no
// Lead field. Names: crm/salesforce/fields.md.
const OPTIONAL_FIELDS = {
  utm_source: "UTM_Source__c",
  utm_medium: "UTM_Medium__c",
  utm_campaign: "UTM_Campaign__c",
  utm_term: "UTM_Term__c",
  utm_content: "UTM_Content__c",
  gclid: "GCLID__c",
  gbraid: "GBRAID__c",
  wbraid: "WBRAID__c",
  msclkid: "MSCLKID__c",
  li_fat_id: "LI_FAT_ID__c",
  referring_domain: "Referring_Domain__c",
  landing_page: "Landing_Page__c",
  // The visitor's own answer, kept beside the tracked source.
  heard_from: "Heard_From__c",
} as const;

type FieldValue = string | number | boolean;

// A visitor made a choice when its time is stored, or when a value is true: a
// browser that accepted before the time was recorded sends true and no time
// (docs/decisions.md). False with no time is a visitor who never chose.
export function madeConsentChoice(lead: Lead): boolean {
  return Boolean(lead.ad_consent_timestamp) || lead.ad_user_data_consent || lead.ad_personalization_consent;
}

// What the form sends, as Lead fields. An empty click ID or UTM value is left
// out, so a repeat form fill never blanks one that is already stored. The
// consent values go only when the visitor made a choice. The time goes with
// them when there is one.
export function toSalesforceFields(lead: Lead): Record<string, FieldValue> {
  const fields: Record<string, FieldValue> = {
    FirstName: lead.first_name,
    LastName: lead.last_name,
    Email: lead.email,
    Company: lead.company,
    Fleet_Size__c: lead.fleet_size,
  };
  for (const [name, field] of Object.entries(OPTIONAL_FIELDS)) {
    const value = (lead as Record<string, unknown>)[name];
    if (typeof value === "string" && value) fields[field] = value;
  }
  if (madeConsentChoice(lead)) {
    fields.Ad_User_Data_Consent__c = lead.ad_user_data_consent;
    fields.Ad_Personalization_Consent__c = lead.ad_personalization_consent;
    if (lead.ad_consent_timestamp) fields.Ad_Consent_Timestamp__c = lead.ad_consent_timestamp;
  }
  return fields;
}

export type SalesforceResult =
  | { delivered: true; action: "created" | "updated" }
  | { delivered: false; step: "token" | "lookup" | "create" | "update"; status: number };

type Json = Record<string, unknown>;

async function getToken(config: SalesforceConfig): Promise<{ token: string; instance: string } | number> {
  const res = await fetch(`${config.domain}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }).toString(),
  });
  if (!res.ok) return res.status;
  const data = (await res.json()) as Json;
  if (typeof data.access_token !== "string") return res.status;
  const instance = typeof data.instance_url === "string" ? data.instance_url : config.domain;
  return { token: data.access_token, instance };
}

// One lead for one person. Looks for a lead with this email that is not
// converted. None: create it with Form Fill Count 1. One or more: update the
// oldest with the latest values, add 1 to Form Fill Count and stamp the time.
// Never returns or logs a response body or the token: both can identify a
// person. `now` is passed in so a test can fix the time.
export async function deliverToSalesforce(
  lead: Lead,
  config: SalesforceConfig,
  now: Date = new Date(),
): Promise<SalesforceResult> {
  const signedIn = await getToken(config);
  if (typeof signedIn === "number") return { delivered: false, step: "token", status: signedIn };
  const { token, instance } = signedIn;
  const base = `${instance}/services/data/${API_VERSION}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const soql =
    "SELECT Id, Form_Fill_Count__c FROM Lead " +
    `WHERE Email = '${escapeSoql(lead.email)}' AND IsConverted = false ` +
    "ORDER BY CreatedDate ASC LIMIT 1";
  const found = await fetch(`${base}/query?q=${encodeURIComponent(soql)}`, { headers });
  if (!found.ok) return { delivered: false, step: "lookup", status: found.status };
  const records = ((await found.json()) as { records?: Json[] }).records ?? [];
  const existing = records[0];

  const fields = toSalesforceFields(lead);

  if (!existing || typeof existing.Id !== "string") {
    const created = await fetch(`${base}/sobjects/Lead`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...fields, Form_Fill_Count__c: 1 }),
    });
    if (!created.ok) return { delivered: false, step: "create", status: created.status };
    return { delivered: true, action: "created" };
  }

  // A lead made before the count existed has none. It has been sent once.
  const before = typeof existing.Form_Fill_Count__c === "number" ? existing.Form_Fill_Count__c : 1;
  const updated = await fetch(`${base}/sobjects/Lead/${encodeURIComponent(existing.Id)}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      ...fields,
      Form_Fill_Count__c: before + 1,
      Latest_Form_Fill_Date__c: now.toISOString(),
    }),
  });
  if (!updated.ok) return { delivered: false, step: "update", status: updated.status };
  return { delivered: true, action: "updated" };
}
