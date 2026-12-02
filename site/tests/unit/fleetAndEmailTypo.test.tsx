import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoForm } from "@/app/demo/DemoForm";
import { suggestEmail } from "@/lib/emailTypo";
import { FLEET_SIZE_BANDS, toFleetSizeBand } from "@/lib/fleetSize";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("?fleet= on /demo", () => {
  it("accepts each of the six bands exactly as written", () => {
    for (const band of FLEET_SIZE_BANDS) expect(toFleetSizeBand(band)).toBe(band);
  });

  it("ignores anything that is not one of the six bands", () => {
    for (const bad of ["", "20", "20-50", "200+", "1-19 ", "<script>", undefined]) {
      expect(toFleetSizeBand(bad)).toBeNull();
    }
  });

  it("takes the first value when the parameter is repeated", () => {
    expect(toFleetSizeBand(["50-199", "1-19"])).toBe("50-199");
  });
});

describe("email typo check", () => {
  it("fixes known misspellings of the big providers", () => {
    expect(suggestEmail("sam@gmial.com")).toBe("sam@gmail.com");
    expect(suggestEmail("sam@hotmial.com")).toBe("sam@hotmail.com");
    expect(suggestEmail("sam@outlok.com")).toBe("sam@outlook.com");
    expect(suggestEmail("sam@yaho.com")).toBe("sam@yahoo.com");
  });

  it("fixes a slip for .com on any domain", () => {
    expect(suggestEmail("sam@gmail.con")).toBe("sam@gmail.com");
    expect(suggestEmail("sam@northfield-plumbing.cmo")).toBe("sam@northfield-plumbing.com");
  });

  it("fixes both at once", () => {
    expect(suggestEmail("sam@gmial.con")).toBe("sam@gmail.com");
  });

  it("says nothing for an address that looks right", () => {
    for (const ok of ["sam@gmail.com", "sam@northfield-plumbing.com", "sam@fleet.co", "sam@acme.com", "sam@olive.com"]) {
      expect(suggestEmail(ok)).toBeNull();
    }
  });

  it("says nothing for text that is not an address yet", () => {
    for (const partial of ["", "sam", "sam@", "@gmail.con"]) expect(suggestEmail(partial)).toBeNull();
  });

  it("keeps the part before the @ as typed", () => {
    expect(suggestEmail("Sam.Ortiz@gmial.com")).toBe("Sam.Ortiz@gmail.com");
  });
});

describe("the demo form", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const select = () => container.querySelector<HTMLSelectElement>("#fleet_size")!;
  const email = () => container.querySelector<HTMLInputElement>("#email")!;
  const leaveEmailWith = (value: string) =>
    act(() => {
      email().value = value;
      email().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });

  it("preselects the fleet size it is given", () => {
    act(() => root.render(<DemoForm plan={null} fleet="20-49" />));
    expect(select().value).toBe("20-49");
  });

  it("stays on Choose a range when it is given none", () => {
    act(() => root.render(<DemoForm plan={null} />));
    expect(select().value).toBe("");
  });

  it("offers the fix after the email field is left, and fills it on click", () => {
    act(() => root.render(<DemoForm plan={null} />));
    expect(container.querySelector(".email-fix")).toBeNull();
    leaveEmailWith("sam@gmial.con");
    const fix = container.querySelector<HTMLButtonElement>(".email-fix button")!;
    expect(fix.textContent).toBe("sam@gmail.com");
    act(() => fix.click());
    expect(email().value).toBe("sam@gmail.com");
    expect(container.querySelector(".email-fix")).toBeNull();
  });

  it("offers nothing for an address that looks right", () => {
    act(() => root.render(<DemoForm plan={null} />));
    leaveEmailWith("sam@northfield-plumbing.com");
    expect(container.querySelector(".email-fix")).toBeNull();
  });
});
