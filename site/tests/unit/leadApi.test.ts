// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/lead/route";
import { FLEET_SIZE_BANDS } from "@/lib/fleetSize";

const EMAIL = "Dana.Fake@Example-Fleet.test";

const CHOSEN_AT = "2026-11-23T18:04:05.000Z";

const validLead = (overrides: Record<string, unknown> = {}) => ({
  form_id: "demo",
  first_name: "Dana",
  last_name: "Fake",
  email: EMAIL,
  company: "Example Fleet Co",
  fleet_size: "50-199",
  plan: "pro",
  gclid: "TEST123",
  utm_source: "google",
  fbclid: "",
  ga_client_id: "1234567890.1731500000",
  ...overrides,
});

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const SALESFORCE_ENV = ["SALESFORCE_DOMAIN", "SALESFORCE_CLIENT_ID", "SALESFORCE_CLIENT_SECRET"] as const;
const clearSalesforceEnv = () => {
  for (const name of SALESFORCE_ENV) delete process.env[name];
};

let logged: string[] = [];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  logged = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  }
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  delete process.env.HUBSPOT_TOKEN;
  clearSalesforceEnv();
});

afterEach(() => {
  // No test may ever log an email address, in any case.
  for (const line of logged) {
    expect(line.toLowerCase()).not.toContain(EMAIL.toLowerCase());
    expect(line).not.toContain("@");
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete process.env.HUBSPOT_TOKEN;
  clearSalesforceEnv();
});

describe("POST /api/lead without HUBSPOT_TOKEN", () => {
  it("validates, does not call HubSpot, logs one line and says not delivered", async () => {
    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: false, reason: "hubspot_not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logged).toHaveLength(1);
  });
});

describe("POST /api/lead validation", () => {
  it("rejects a malformed email", async () => {
    const res = await post(validLead({ email: "not-an-email" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["email"]);
  });

  it("lists every missing required field", async () => {
    const res = await post({ form_id: "demo" });
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["first_name", "last_name", "email", "company", "fleet_size"]);
  });

  it("has exactly the six fleet size bands from the company brief", () => {
    expect([...FLEET_SIZE_BANDS]).toEqual(["1-19", "20-49", "50-199", "200-499", "500-999", "1,000+"]);
  });

  it.each([...FLEET_SIZE_BANDS])("accepts the fleet size band %s", async (band) => {
    const res = await post(validLead({ fleet_size: band }));
    expect(res.status).toBe(200);
  });

  it("rejects a fleet size value that is not on the list", async () => {
    const res = await post(validLead({ fleet_size: "lots" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["fleet_size"]);
  });

  it.each(["1000+", "1-49", "5000+", "20", "", 50])("rejects the fleet size %j", async (value) => {
    const res = await post(validLead({ fleet_size: value }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["fleet_size"]);
  });

  it("rejects a lead that still sends employees and no fleet size", async () => {
    const { fleet_size: _omit, ...old } = validLead();
    const res = await post({ ...old, employees: "50-199" });
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["fleet_size"]);
  });

  it("sends the 1,000+ band to HubSpot exactly as written", async () => {
    process.env.HUBSPOT_TOKEN = "fake-token-for-tests";
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    await post(validLead({ fleet_size: "1,000+" }));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const { properties } = JSON.parse(init.body as string).inputs[0];
    expect(properties.fleet_size).toBe("1,000+");
    expect(properties).not.toHaveProperty("employees");
  });

  it("rejects a plan that is not core, pro or enterprise", async () => {
    const res = await post(validLead({ plan: "gold" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["plan"]);
  });

  it("accepts a missing or null plan", async () => {
    const { plan: _omit, ...noPlan } = validLead();
    expect((await post(noPlan)).status).toBe(200);
    expect((await post(validLead({ plan: null }))).status).toBe(200);
  });

  it("rejects an unknown form_id", async () => {
    const res = await post(validLead({ form_id: "other" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["form_id"]);
  });

  it("rejects a hidden field that is too long", async () => {
    const res = await post(validLead({ gclid: "x".repeat(501) }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["gclid"]);
  });

  it("rejects a referring domain or landing page that is too long or not text", async () => {
    const long = await post(validLead({ landing_page: "/" + "x".repeat(501) }));
    expect(long.status).toBe(400);
    expect((await long.json()).errors).toEqual(["landing_page"]);

    const notText = await post(validLead({ referring_domain: 42 }));
    expect(notText.status).toBe(400);
    expect((await notText.json()).errors).toEqual(["referring_domain"]);
  });

  it("accepts consent booleans and an ISO consent timestamp", async () => {
    for (const granted of [true, false]) {
      const res = await post(
        validLead({
          ad_user_data_consent: granted,
          ad_personalization_consent: granted,
          ad_consent_timestamp: CHOSEN_AT,
        }),
      );
      expect(res.status).toBe(200);
    }
  });

  it("accepts a lead with no consent values, as a lead with no consent", async () => {
    expect((await post(validLead())).status).toBe(200);
    expect((await post(validLead({ ad_consent_timestamp: "" }))).status).toBe(200);
  });

  it.each(["true", "false", 1, 0, "granted", {}])("rejects the consent value %j", async (value) => {
    const res = await post(validLead({ ad_user_data_consent: value, ad_personalization_consent: value }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual(["ad_user_data_consent", "ad_personalization_consent"]);
  });

  it.each(["yesterday", "2026-11-23", 1732385045, "2026-13-45T99:99:99Z"])(
    "rejects the consent timestamp %j",
    async (value) => {
      const res = await post(validLead({ ad_consent_timestamp: value }));
      expect(res.status).toBe(400);
      expect((await res.json()).errors).toEqual(["ad_consent_timestamp"]);
    },
  );

  it("rejects a body that is not JSON", async () => {
    const res = await post("{not json");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, errors: ["body"] });
  });

  it("does not echo the email back in an error response", async () => {
    const res = await post(validLead({ email: "bad@" }));
    expect(await res.text()).not.toContain("bad@");
  });
});

describe("POST /api/lead with HUBSPOT_TOKEN", () => {
  beforeEach(() => {
    process.env.HUBSPOT_TOKEN = "fake-token-for-tests";
  });

  it("upserts the contact on email and reports delivered", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "COMPLETE", results: [{}] }), { status: 200 }));

    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.hubapi.com/crm/v3/objects/contacts/batch/upsert");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer fake-token-for-tests");

    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      inputs: [
        {
          idProperty: "email",
          id: "dana.fake@example-fleet.test",
          properties: {
            email: "dana.fake@example-fleet.test",
            firstname: "Dana",
            lastname: "Fake",
            company: "Example Fleet Co",
            fleet_size: "50-199",
            plan: "pro",
            form_id: "demo",
            gclid: "TEST123",
            utm_source: "google",
            ga_client_id: "1234567890.1731500000",
          },
        },
      ],
    });
  });

  const sentProperties = async (lead: Record<string, unknown>) => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    expect((await post(lead)).status).toBe(200);
    const [, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    return JSON.parse(init.body as string).inputs[0].properties as Record<string, string>;
  };

  it("sends the referring domain and the landing page to HubSpot", async () => {
    const properties = await sentProperties(
      validLead({ referring_domain: "Search.Example", landing_page: "/pricing" }),
    );
    expect(properties.referring_domain).toBe("search.example");
    expect(properties.landing_page).toBe("/pricing");
  });

  it("leaves an empty referring domain and landing page out of the upsert", async () => {
    const properties = await sentProperties(validLead({ referring_domain: "", landing_page: "" }));
    expect(properties).not.toHaveProperty("referring_domain");
    expect(properties).not.toHaveProperty("landing_page");
  });

  it("sends the consent values and the time to HubSpot on the accept path", async () => {
    const properties = await sentProperties(
      validLead({ ad_user_data_consent: true, ad_personalization_consent: true, ad_consent_timestamp: CHOSEN_AT }),
    );
    expect(properties.ad_user_data_consent).toBe("true");
    expect(properties.ad_personalization_consent).toBe("true");
    expect(properties.ad_consent_timestamp).toBe(CHOSEN_AT);
    expect(properties.gclid).toBe("TEST123");
  });

  it("sends the consent values and the time to HubSpot on the reject path", async () => {
    const properties = await sentProperties(
      validLead({
        ad_user_data_consent: false,
        ad_personalization_consent: false,
        ad_consent_timestamp: CHOSEN_AT,
        gclid: "",
        utm_source: "",
        ga_client_id: "",
      }),
    );
    expect(properties).toEqual({
      email: "dana.fake@example-fleet.test",
      firstname: "Dana",
      lastname: "Fake",
      company: "Example Fleet Co",
      fleet_size: "50-199",
      plan: "pro",
      form_id: "demo",
      ad_user_data_consent: "false",
      ad_personalization_consent: "false",
      ad_consent_timestamp: CHOSEN_AT,
    });
  });

  it("sends the consent timestamp to HubSpot in UTC", async () => {
    const properties = await sentProperties(
      validLead({ ad_user_data_consent: true, ad_personalization_consent: true, ad_consent_timestamp: "2026-11-23T12:04:05-06:00" }),
    );
    expect(properties.ad_consent_timestamp).toBe(CHOSEN_AT);
  });

  it("leaves the consent properties out when the visitor made no choice", async () => {
    const properties = await sentProperties(
      validLead({ ad_user_data_consent: false, ad_personalization_consent: false, ad_consent_timestamp: "" }),
    );
    expect(properties).not.toHaveProperty("ad_user_data_consent");
    expect(properties).not.toHaveProperty("ad_personalization_consent");
    expect(properties).not.toHaveProperty("ad_consent_timestamp");
  });

  it("returns 502 and logs only the status when HubSpot fails", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: `Contact ${EMAIL} already exists` }), { status: 500 }),
    );
    const res = await post(validLead());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, delivered: false, reason: "crm_error" });
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain("500");
  });

  it("treats a 207 multi-status as not delivered", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "COMPLETE", errors: [{}] }), { status: 207 }));
    const res = await post(validLead());
    expect(res.status).toBe(502);
  });

  it("returns 502 when the request to HubSpot throws", async () => {
    fetchMock.mockRejectedValue(new TypeError(`fetch failed for ${EMAIL}`));
    const res = await post(validLead());
    expect(res.status).toBe(502);
    expect(logged).toHaveLength(1);
  });
});

describe("POST /api/lead bot checks", () => {
  beforeEach(() => {
    process.env.HUBSPOT_TOKEN = "fake-token-for-tests";
  });

  it("gives a filled trap field the same thanks and sends no lead anywhere", async () => {
    const res = await post(validLead({ website: "https://spam.example" }));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logged).toEqual(["[lead] dropped: trap"]);
  });

  it("gives a form sent too fast the same thanks and sends no lead anywhere", async () => {
    const res = await post(validLead({ form_ms: 400 }));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logged).toEqual(["[lead] dropped: too_fast"]);
  });

  it("sends a lead from a form that was open long enough, with the trap empty", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    const res = await post(validLead({ website: "", form_ms: 45_000 }));
    expect(await res.json()).toEqual({ ok: true, delivered: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not pass the trap or the timing on to HubSpot", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    await post(validLead({ website: "", form_ms: 45_000 }));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const properties = JSON.parse(init.body as string).inputs[0].properties;
    expect(properties).not.toHaveProperty("website");
    expect(properties).not.toHaveProperty("form_ms");
  });
});

describe("POST /api/lead with Salesforce configured", () => {
  const SF = "https://fake.my.salesforce.test";
  const TOKEN = { access_token: "fake-access-token", instance_url: SF };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  // Answers each request by where it is going, so the order does not matter.
  const answer = (handlers: { token?: Response; query?: Response; lead?: Response; hubspot?: Response }) => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/services/oauth2/token")) return (handlers.token ?? json(TOKEN)).clone();
      if (url.includes("/query")) return (handlers.query ?? json({ records: [] })).clone();
      if (url.includes("/sobjects/Lead")) return (handlers.lead ?? json({ id: "00Qfake" }, 201)).clone();
      if (url.includes("hubapi.com")) return (handlers.hubspot ?? json({}, 200)).clone();
      throw new Error("unexpected request");
    });
  };
  const urls = () => fetchMock.mock.calls.map(([url]) => String(url));

  beforeEach(() => {
    process.env.SALESFORCE_DOMAIN = SF;
    process.env.SALESFORCE_CLIENT_ID = "fake-id";
    process.env.SALESFORCE_CLIENT_SECRET = "fake-secret";
    process.env.HUBSPOT_TOKEN = "fake-token-for-tests";
  });

  it("creates the lead in Salesforce and still sends the contact to HubSpot", async () => {
    answer({});
    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true });
    expect(urls().some((url) => url.endsWith("/sobjects/Lead"))).toBe(true);
    expect(urls().some((url) => url.includes("hubapi.com"))).toBe(true);
    expect(logged).toEqual([]);
  });

  it("does not send stage, segment or owner to Salesforce", async () => {
    answer({});
    await post(validLead());
    const create = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/sobjects/Lead")) as [string, RequestInit];
    const body = JSON.parse(create[1].body as string);
    expect(body).toMatchObject({ Fleet_Size__c: "50-199", GCLID__c: "TEST123", Form_Fill_Count__c: 1 });
    for (const name of ["Lifecycle_Stage__c", "Segment__c", "OwnerId", "LeadSource"]) {
      expect(body).not.toHaveProperty(name);
    }
  });

  it("shows thanks, logs one line with the status only, and still sends HubSpot when Salesforce refuses the lead", async () => {
    answer({ lead: json([{ message: `Duplicate of ${EMAIL}`, errorCode: "DUPLICATES_DETECTED" }], 400) });
    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true, partial: true });
    expect(urls().some((url) => url.includes("hubapi.com"))).toBe(true);
    expect(logged).toEqual(["[lead] Salesforce create failed: status=400, form_id=demo"]);
  });

  it("shows thanks and logs one line when Salesforce cannot be reached", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("hubapi.com")) return new Response("{}", { status: 200 });
      throw new TypeError(`fetch failed for ${EMAIL}`);
    });
    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(logged).toEqual(["[lead] Salesforce request failed: TypeError, form_id=demo"]);
  });

  it("never logs the token or the secret", async () => {
    answer({ query: json([{ errorCode: "INVALID_SESSION_ID" }], 401) });
    await post(validLead());
    for (const line of logged) {
      expect(line).not.toContain("fake-access-token");
      expect(line).not.toContain("fake-secret");
    }
    expect(logged).toEqual(["[lead] Salesforce lookup failed: status=401, form_id=demo"]);
  });

  it("shows thanks when HubSpot fails and Salesforce has the lead", async () => {
    answer({ hubspot: json({ message: "down" }, 500) });
    const res = await post(validLead());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true, partial: true });
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain("HubSpot");
  });

  it("returns 502 only when both fail", async () => {
    answer({ hubspot: json({}, 500), token: json({ error: "invalid_client" }, 401) });
    const res = await post(validLead());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, delivered: false, reason: "crm_error" });
    expect(logged).toHaveLength(2);
  });

  it("works with Salesforce alone, when HubSpot is not configured", async () => {
    delete process.env.HUBSPOT_TOKEN;
    answer({});
    const res = await post(validLead());
    expect(await res.json()).toEqual({ ok: true, delivered: true });
    expect(urls().some((url) => url.includes("hubapi.com"))).toBe(false);
  });

  it("treats a half-set Salesforce config as not configured", async () => {
    delete process.env.SALESFORCE_CLIENT_SECRET;
    answer({});
    await post(validLead());
    expect(urls().some((url) => url.includes("salesforce"))).toBe(false);
  });
});
