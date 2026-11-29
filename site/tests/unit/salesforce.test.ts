// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Lead } from "@/lib/leadSchema";
import { deliverToSalesforce, escapeSoql, readSalesforceConfig, toSalesforceFields } from "@/lib/salesforce";

const CONFIG = { domain: "https://fake.my.salesforce.test", clientId: "fake-id", clientSecret: "fake-secret" };
const NOW = new Date("2026-11-28T20:00:00.000Z");

const lead = (overrides: Partial<Lead> = {}): Lead => ({
  form_id: "demo",
  first_name: "Dana",
  last_name: "Fake",
  email: "dana.fake@example-fleet.test",
  company: "Example Fleet Co",
  fleet_size: "50-199",
  plan: null,
  ad_user_data_consent: false,
  ad_personalization_consent: false,
  ad_consent_timestamp: "",
  ...overrides,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const TOKEN = { access_token: "fake-access-token", instance_url: "https://fake.my.salesforce.test" };

let fetchMock: ReturnType<typeof vi.fn>;
let logged: string[] = [];

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  logged = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  // The client itself never logs. The route does, with status only.
  expect(logged).toEqual([]);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const call = (index: number) => fetchMock.mock.calls[index] as [string, RequestInit];
const sentBody = (index: number) => JSON.parse(call(index)[1].body as string) as Record<string, unknown>;

describe("readSalesforceConfig", () => {
  it("needs all three values", () => {
    expect(readSalesforceConfig({ SALESFORCE_DOMAIN: "https://x.test", SALESFORCE_CLIENT_ID: "a" })).toBeNull();
    expect(readSalesforceConfig({})).toBeNull();
  });

  it("trims the values and drops a trailing slash from the domain", () => {
    expect(
      readSalesforceConfig({
        SALESFORCE_DOMAIN: " https://x.test/ ",
        SALESFORCE_CLIENT_ID: " a ",
        SALESFORCE_CLIENT_SECRET: " b ",
      }),
    ).toEqual({ domain: "https://x.test", clientId: "a", clientSecret: "b" });
  });
});

describe("escapeSoql", () => {
  it("escapes a quote so it cannot end the string in the query", () => {
    expect(escapeSoql("o'brien@example.test")).toBe("o\\'brien@example.test");
  });

  it("escapes a backslash before the quote", () => {
    expect(escapeSoql("a\\'b")).toBe("a\\\\\\'b");
  });
});

describe("toSalesforceFields", () => {
  it("maps the form's values to Lead fields", () => {
    expect(
      toSalesforceFields(
        lead({ gclid: "TEST123", utm_source: "google", utm_medium: "cpc", referring_domain: "search.example" }),
      ),
    ).toEqual({
      FirstName: "Dana",
      LastName: "Fake",
      Email: "dana.fake@example-fleet.test",
      Company: "Example Fleet Co",
      Fleet_Size__c: "50-199",
      GCLID__c: "TEST123",
      UTM_Source__c: "google",
      UTM_Medium__c: "cpc",
      Referring_Domain__c: "search.example",
    });
  });

  it("sends the 1,000+ band exactly as the picklist has it", () => {
    expect(toSalesforceFields(lead({ fleet_size: "1,000+" })).Fleet_Size__c).toBe("1,000+");
  });

  it("never sends stage, segment, owner or Lead Source", () => {
    const fields = toSalesforceFields(lead({ gclid: "X" }));
    for (const name of ["Lifecycle_Stage__c", "Segment__c", "OwnerId", "LeadSource", "Stage_Reason__c"]) {
      expect(fields).not.toHaveProperty(name);
    }
  });

  it("leaves out an empty click ID or UTM value, so a repeat cannot blank a stored one", () => {
    const fields = toSalesforceFields(lead({ gclid: "", utm_campaign: "" }));
    expect(fields).not.toHaveProperty("GCLID__c");
    expect(fields).not.toHaveProperty("UTM_Campaign__c");
  });

  it("sends the three consent values together when the visitor made a choice", () => {
    const fields = toSalesforceFields(
      lead({
        ad_user_data_consent: true,
        ad_personalization_consent: false,
        ad_consent_timestamp: "2026-11-23T18:04:05.000Z",
      }),
    );
    expect(fields.Ad_User_Data_Consent__c).toBe(true);
    expect(fields.Ad_Personalization_Consent__c).toBe(false);
    expect(fields.Ad_Consent_Timestamp__c).toBe("2026-11-23T18:04:05.000Z");
  });

  it("sends a saved yes with no saved time as true, and leaves the time out", () => {
    const fields = toSalesforceFields(
      lead({ ad_user_data_consent: true, ad_personalization_consent: true, ad_consent_timestamp: "" }),
    );
    expect(fields.Ad_User_Data_Consent__c).toBe(true);
    expect(fields.Ad_Personalization_Consent__c).toBe(true);
    expect(fields).not.toHaveProperty("Ad_Consent_Timestamp__c");
  });

  it("leaves the consent fields out when the visitor made no choice", () => {
    const fields = toSalesforceFields(lead());
    expect(fields).not.toHaveProperty("Ad_User_Data_Consent__c");
    expect(fields).not.toHaveProperty("Ad_Consent_Timestamp__c");
  });

  it("has no field for fbclid or ga_client_id", () => {
    const fields = toSalesforceFields(lead({ fbclid: "FB1", ga_client_id: "1.2" }));
    expect(Object.values(fields)).not.toContain("FB1");
    expect(Object.values(fields)).not.toContain("1.2");
  });
});

describe("deliverToSalesforce", () => {
  it("signs in with the client credentials flow", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [] }))
      .mockResolvedValueOnce(json({ id: "00Qfake", success: true }, 201));
    await deliverToSalesforce(lead(), CONFIG, NOW);

    const [url, init] = call(0);
    expect(url).toBe("https://fake.my.salesforce.test/services/oauth2/token");
    expect(init.method).toBe("POST");
    const form = new URLSearchParams(init.body as string);
    expect(form.get("grant_type")).toBe("client_credentials");
    expect(form.get("client_id")).toBe("fake-id");
    expect(form.get("client_secret")).toBe("fake-secret");
  });

  it("creates a lead with Form Fill Count 1 when no open lead has the email", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [] }))
      .mockResolvedValueOnce(json({ id: "00Qfake", success: true }, 201));

    expect(await deliverToSalesforce(lead({ gclid: "TEST123" }), CONFIG, NOW)).toEqual({
      delivered: true,
      action: "created",
    });

    const [lookupUrl, lookupInit] = call(1);
    const soql = new URL(lookupUrl).searchParams.get("q") ?? "";
    expect(soql).toContain("Email = 'dana.fake@example-fleet.test'");
    expect(soql).toContain("IsConverted = false");
    expect((lookupInit.headers as Record<string, string>).Authorization).toBe("Bearer fake-access-token");

    const [createUrl, createInit] = call(2);
    expect(createUrl).toBe("https://fake.my.salesforce.test/services/data/v66.0/sobjects/Lead");
    expect(createInit.method).toBe("POST");
    expect(sentBody(2)).toMatchObject({ Email: "dana.fake@example-fleet.test", GCLID__c: "TEST123", Form_Fill_Count__c: 1 });
    expect(sentBody(2)).not.toHaveProperty("Latest_Form_Fill_Date__c");
  });

  it("updates the open lead, adds 1 to the count and stamps the time, for the same person again", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [{ Id: "00Qexisting", Form_Fill_Count__c: 1 }] }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    expect(await deliverToSalesforce(lead({ fleet_size: "200-499" }), CONFIG, NOW)).toEqual({
      delivered: true,
      action: "updated",
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [url, init] = call(2);
    expect(url).toBe("https://fake.my.salesforce.test/services/data/v66.0/sobjects/Lead/00Qexisting");
    expect(init.method).toBe("PATCH");
    expect(sentBody(2)).toMatchObject({
      Fleet_Size__c: "200-499",
      Form_Fill_Count__c: 2,
      Latest_Form_Fill_Date__c: "2026-11-28T20:00:00.000Z",
    });
  });

  it("does not blank a stored click ID when the repeat carries none", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [{ Id: "00Qexisting", Form_Fill_Count__c: 2 }] }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deliverToSalesforce(lead(), CONFIG, NOW);
    expect(sentBody(2)).not.toHaveProperty("GCLID__c");
    expect(sentBody(2).Form_Fill_Count__c).toBe(3);
  });

  it("counts a lead with no count yet as sent once", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [{ Id: "00Qexisting", Form_Fill_Count__c: null }] }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deliverToSalesforce(lead(), CONFIG, NOW);
    expect(sentBody(2).Form_Fill_Count__c).toBe(2);
  });

  it("escapes the email in the lookup query", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [] }))
      .mockResolvedValueOnce(json({ id: "00Qfake" }, 201));
    await deliverToSalesforce(lead({ email: "o'brien@example-fleet.test" }), CONFIG, NOW);
    const soql = new URL(call(1)[0]).searchParams.get("q") ?? "";
    expect(soql).toContain("Email = 'o\\'brien@example-fleet.test'");
  });

  it("reports the step and the status when the sign-in is refused, and stops", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: "invalid_client" }, 401));
    expect(await deliverToSalesforce(lead(), CONFIG, NOW)).toEqual({ delivered: false, step: "token", status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports the step and the status when the lookup fails, and creates nothing", async () => {
    fetchMock.mockResolvedValueOnce(json(TOKEN)).mockResolvedValueOnce(json([{ errorCode: "INVALID_FIELD" }], 400));
    expect(await deliverToSalesforce(lead(), CONFIG, NOW)).toEqual({ delivered: false, step: "lookup", status: 400 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports the step and the status when Salesforce refuses the lead", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [] }))
      .mockResolvedValueOnce(json([{ errorCode: "INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST" }], 400));
    expect(await deliverToSalesforce(lead(), CONFIG, NOW)).toEqual({ delivered: false, step: "create", status: 400 });
  });

  it("reports the step and the status when the update is refused", async () => {
    fetchMock
      .mockResolvedValueOnce(json(TOKEN))
      .mockResolvedValueOnce(json({ records: [{ Id: "00Qexisting", Form_Fill_Count__c: 1 }] }))
      .mockResolvedValueOnce(json([{ errorCode: "INSUFFICIENT_ACCESS" }], 403));
    expect(await deliverToSalesforce(lead(), CONFIG, NOW)).toEqual({ delivered: false, step: "update", status: 403 });
  });
});
