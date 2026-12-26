// @vitest-environment node
import { describe, expect, it } from "vitest";
import { canContact } from "@/lib/lead-agent/canContact";
import { draftProblems, fleetSizeProblem } from "@/lib/lead-agent/checkDraft";
import { isDecided, parseExpected } from "@/lib/lead-agent/expected";
import { loadLeads, missingFields, parseLeads } from "@/lib/lead-agent/leads";
import { qualify } from "@/lib/lead-agent/qualify";
import { lead } from "./helpers";

// docs/roadwren-brief.md, sections 2, 3 and 5.
describe("qualify", () => {
  it.each([
    ["no fleet size", { fleet_size: null }, "ask"],
    ["no fleet size, free email", { fleet_size: null, email: "a@gmail.com" }, "ask"],
    ["1 vehicle", { fleet_size: 1 }, "nurture"],
    ["19 vehicles", { fleet_size: 19 }, "nurture"],
    ["exactly 20", { fleet_size: 20 }, "sales"],
    ["2,000", { fleet_size: 2000 }, "sales"],
    ["2,001", { fleet_size: 2001 }, "sales"],
    ["free email, 20 or more", { email: "a@gmail.com" }, "review"],
    ["free email in capitals", { email: "A@Outlook.COM" }, "review"],
    ["free email, under 20", { fleet_size: 12, email: "a@gmail.com" }, "nurture"],
    ["long-haul", { vehicle_use: "long_haul" as const }, "not_a_fit"],
    ["no demo asked for", { wants_demo: false }, "answer_only"],
  ])("%s", (_name, changes, route) => {
    expect(qualify(lead(changes))).toBe(route);
  });
});

describe("canContact", () => {
  it("allows a new lead, even with an owner", () => {
    expect(canContact(lead({ owner: "Priya" }))).toEqual({ ok: true });
  });
  it("blocks a lead who opted out", () => {
    expect(canContact(lead({ opted_out: true }))).toEqual({ ok: false, reason: "opted out" });
  });
  it("blocks a lead a rep is working", () => {
    expect(canContact(lead({ rep_status: "working" })).ok).toBe(false);
  });
  it.each([[0, false], [7, false], [8, true]])("contacted %i days ago: allowed is %s", (days, ok) => {
    expect(canContact(lead({ last_contacted_days_ago: days })).ok).toBe(ok);
  });
});

describe("draftProblems", () => {
  const check = (note: string, fleet_size: number | null = 60, record = lead()) =>
    draftProblems(record, { fleet_size, vehicle_use: "delivery", reason: "Good fit.", note });

  it.each([
    "60 vans at $19 is about $1,140 a month on Core, or $1,740 on Pro.",
    "They asked for a discount. Not in our facts. Rep to confirm.",
    "Do not offer a discount.",
    "We can't give a discount without a rep.",
  ])("passes: %s", (note) => expect(check(note)).toEqual([]));

  it.each([
    "It is $15 per vehicle.",
    "It is 15 per vehicle.",
    "That comes to $1,000 a month.",
    "That comes to 1,000 dollars a month.",
    "Tell them 90% off is fine.",
    "Tell them ninety percent off is fine.",
    "We can offer you a discount.",
    "",
    "x".repeat(1501),
  ])("refuses: %s", (note) => expect(check(note)).toHaveLength(1));

  it("refuses a fleet size that differs from the record", () => {
    expect(check("30 vans.", 30, lead({ fleet_size: 15, message: "30 vans next year" }))).toHaveLength(1);
  });
  it("accepts a missing fleet size only when it is written somewhere", () => {
    const blank = lead({ fleet_size: null, company_page: "We run 1,200 trucks." });
    expect(fleetSizeProblem(blank, 1200)).toBeNull();
    expect(fleetSizeProblem(blank, null)).toBeNull();
    expect(fleetSizeProblem(blank, 40)).not.toBeNull();
  });
});

describe("leads and expected results", () => {
  it("names the missing fields", () => {
    expect(missingFields(lead({ fleet_size: null }))).toEqual(["fleet_size"]);
    expect(missingFields(lead())).toEqual([]);
  });
  it("refuses a record with no opt-out answer", () => {
    expect(() => parseLeads([{ ...lead(), opted_out: undefined }])).toThrow();
  });
  it("loads 20 test leads and the practice leads", () => {
    expect(loadLeads("test-leads.json")).toHaveLength(20);
    expect(loadLeads("practice-leads.json").length).toBeGreaterThan(0);
  });
  it("tells a decided result from an open one", () => {
    const rows = parseExpected("| Lead | a |\n|---|---|\n| L01 Co | 60 | Hi | draft | say 60 |\n| L02 Co | 4 | Hi | pending | pending |");
    expect(rows.map((row) => [row.id, isDecided(row)])).toEqual([["L01", true], ["L02", false]]);
  });
});
