// @vitest-environment node
// Spec: docs/spec-site.md, "How did you hear about us?".
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEARD_FROM_OPTIONS, isHeardFrom } from "@/lib/heardFrom";
import { toHubSpotProperties } from "@/lib/hubspot";
import { validateLead, type Lead } from "@/lib/leadSchema";
import { toSalesforceFields } from "@/lib/salesforce";

const body = (extra: Record<string, unknown> = {}) => ({
  form_id: "demo",
  first_name: "Dana",
  last_name: "Fake",
  email: "dana.fake@example-fleet.test",
  company: "Example Fleet Co",
  fleet_size: "50-199",
  ...extra,
});

const leadFrom = (extra: Record<string, unknown> = {}): Lead => {
  const result = validateLead(body(extra));
  if (!result.ok) throw new Error(result.errors.join(","));
  return result.lead;
};

describe("How did you hear about us?", () => {
  it("offers AI assistant as its own answer, apart from search engine", () => {
    const values = HEARD_FROM_OPTIONS.map(([value]) => value);
    expect(values).toContain("ai_assistant");
    expect(values).toContain("search_engine");
    expect(values[values.length - 1]).toBe("other");
  });

  it("is optional: a lead with no answer is still a good lead", () => {
    expect(validateLead(body())).toMatchObject({ ok: true });
    expect(leadFrom()).not.toHaveProperty("heard_from");
    expect(leadFrom({ heard_from: "" })).not.toHaveProperty("heard_from");
  });

  it("keeps an answer that is on the list", () => {
    expect(leadFrom({ heard_from: "ai_assistant" }).heard_from).toBe("ai_assistant");
  });

  it("rejects an answer that is not on the list, naming the field and not the value", () => {
    expect(validateLead(body({ heard_from: "my cousin <script>" }))).toEqual({ ok: false, errors: ["heard_from"] });
    expect(isHeardFrom("AI assistant")).toBe(false);
  });

  it("goes to HubSpot and Salesforce only when the visitor answered", () => {
    expect(toHubSpotProperties(leadFrom({ heard_from: "ai_assistant" })).heard_from).toBe("ai_assistant");
    expect(toSalesforceFields(leadFrom({ heard_from: "ai_assistant" })).Heard_From__c).toBe("ai_assistant");
    // No answer sends nothing, so a repeat form fill never blanks a stored answer.
    expect(toHubSpotProperties(leadFrom())).not.toHaveProperty("heard_from");
    expect(toSalesforceFields(leadFrom())).not.toHaveProperty("Heard_From__c");
  });

  it("has the same values in the site, the HubSpot script and the Salesforce field", () => {
    const hubspot = readFileSync("../crm/hubspot/create_properties.py", "utf8");
    const salesforce = readFileSync(
      "../crm/salesforce/force-app/main/default/objects/Lead/fields/Heard_From__c.field-meta.xml",
      "utf8",
    );
    for (const [value, label] of HEARD_FROM_OPTIONS) {
      expect(hubspot).toContain(`("${value}", "${label}")`);
      expect(salesforce).toContain(`<fullName>${value}</fullName>`);
      expect(salesforce).toContain(`<label>${label}</label>`);
    }
  });
});
