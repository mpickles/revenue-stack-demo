import { describe, expect, it } from "vitest";
import { MIN_FORM_MS, checkForBot } from "@/lib/botCheck";

describe("checkForBot", () => {
  it("lets a person through: trap empty, form open long enough", () => {
    expect(checkForBot({ website: "", form_ms: MIN_FORM_MS })).toEqual({ bot: false });
  });

  it("flags a filled trap field", () => {
    expect(checkForBot({ website: "https://spam.example", form_ms: 60_000 })).toEqual({
      bot: true,
      reason: "trap",
    });
  });

  it("does not flag a trap field that holds only spaces", () => {
    expect(checkForBot({ website: "   ", form_ms: 60_000 })).toEqual({ bot: false });
  });

  it("flags a form sent faster than a person can type", () => {
    expect(checkForBot({ website: "", form_ms: MIN_FORM_MS - 1 })).toEqual({ bot: true, reason: "too_fast" });
  });

  it("lets a body with neither field through", () => {
    expect(checkForBot({ email: "x" })).toEqual({ bot: false });
  });

  it("ignores a timing value that is not a number", () => {
    expect(checkForBot({ form_ms: "5" })).toEqual({ bot: false });
  });

  it("does not throw on a body that is not an object", () => {
    expect(checkForBot(null)).toEqual({ bot: false });
    expect(checkForBot("text")).toEqual({ bot: false });
  });
});
