import { describe, expect, it } from "vitest";
import { FAQS } from "@/lib/faqs";
import { PLANS } from "@/lib/plans";
import { faqSchema, organizationSchema, priceNumber, softwareSchema, toScriptJson } from "@/lib/schema";

describe("structured data (docs/spec-site.md, Structured data)", () => {
  it("names Roadwren as fictional in the organization", () => {
    expect(String(organizationSchema().description)).toContain("fictional");
  });

  it("reads the price number, and none for custom pricing", () => {
    expect(priceNumber("$19 per vehicle / month")).toBe("19");
    expect(priceNumber("Custom pricing")).toBeNull();
  });

  it("offers exactly the priced plans, at the prices the page shows", () => {
    const offers = softwareSchema(PLANS).offers as { name: string; price: string; url: string }[];
    expect(offers.map((o) => [o.name, o.price])).toEqual([["Core", "19"], ["Pro", "29"]]);
    expect(offers[0].url).toMatch(/\/demo\?plan=core$/);
  });

  it("has one question per FAQ, word for word", () => {
    const qs = faqSchema(FAQS).mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(qs).toHaveLength(FAQS.length);
    qs.forEach((q, i) => {
      expect(q.name).toBe(FAQS[i].q);
      expect(q.acceptedAnswer.text).toBe(FAQS[i].a);
    });
  });

  it("cannot close its own script tag", () => {
    const out = toScriptJson({ text: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).text).toBe("</script><script>alert(1)</script>");
  });
});
