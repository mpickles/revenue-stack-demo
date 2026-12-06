// @vitest-environment node
// Spec: docs/spec-ai-search.md, part 1, signed requests.
import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logAiCrawl, clearRangesCache } from "@/lib/aiCrawlLog";
import { checkSignature, clearKeyCache, keyThumbprint, namedSigner } from "@/lib/botSignature";

// A key pair made for the test. The public half is what a signer would post.
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const jwk = publicKey.export({ format: "jwk" }) as { kty: string; crv: string; x: string };
const keyid = keyThumbprint(jwk);

const NOW = Date.parse("2026-12-06T15:00:00Z");
const SECONDS = Math.floor(NOW / 1000);
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";

type Opts = { agent?: string; label?: string; labelled?: boolean; created?: number; expires?: number; path?: string; signedPath?: string };

// Builds the three headers the way a signer does: write out the lines, sign them.
function signedRequest(opts: Opts = {}) {
  const agent = opts.agent ?? "https://chatgpt.com";
  const label = opts.label ?? "sig1";
  const agentHeader = opts.labelled ? `${label}="${agent}"` : `"${agent}"`;
  const agentItem = opts.labelled ? `"signature-agent";key="${label}"` : `"signature-agent"`;
  const created = opts.created ?? SECONDS - 5;
  const expires = opts.expires ?? SECONDS + 300;
  const params = `("@authority" "@method" "@path" ${agentItem});created=${created};keyid="${keyid}";alg="ed25519";expires=${expires};nonce="abc123";tag="web-bot-auth"`;
  const agentValue = opts.labelled ? `"${agent}"` : agentHeader;
  const base = [
    `"@authority": site.test`,
    `"@method": GET`,
    `"@path": ${opts.signedPath ?? opts.path ?? "/pricing"}`,
    `${agentItem}: ${agentValue}`,
    `"@signature-params": ${params}`,
  ].join("\n");
  const signature = sign(null, Buffer.from(base), privateKey).toString("base64");
  const headers = new Headers({
    "user-agent": CHROME,
    "signature-agent": agentHeader,
    "signature-input": `${label}=${params}`,
    signature: `${label}=:${signature}:`,
  });
  return { method: "GET", url: new URL(`https://site.test${opts.path ?? "/pricing"}`), headers };
}

let directoryCalls: string[] = [];
let directoryAnswer: () => Response;

beforeEach(() => {
  clearKeyCache();
  clearRangesCache();
  directoryCalls = [];
  directoryAnswer = () => Response.json({ keys: [jwk] });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("/.well-known/http-message-signatures-directory")) {
        directoryCalls.push(url);
        return directoryAnswer();
      }
      if (url.startsWith("https://store.test")) return Response.json([]);
      if (url.startsWith("https://site.test")) return new Response(null, { status: 200 });
      return new Response("no", { status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a signed request", () => {
  it("is valid when the signature matches the key the signer posts", async () => {
    const result = await checkSignature(signedRequest(), NOW);
    expect(result).toMatchObject({ state: "valid", signer: { bot: "ChatGPT-Agent", company: "OpenAI" } });
    expect(directoryCalls).toEqual(["https://chatgpt.com/.well-known/http-message-signatures-directory"]);
  });

  it("is valid in the labelled spelling Google uses", async () => {
    const result = await checkSignature(signedRequest({ agent: "https://agent.bot.goog", label: "g", labelled: true }), NOW);
    expect(result).toMatchObject({ state: "valid", signer: { bot: "Google-Agent" } });
  });

  it("is invalid when the request was changed after signing", async () => {
    const result = await checkSignature(signedRequest({ path: "/demo", signedPath: "/pricing" }), NOW);
    expect(result.state).toBe("invalid");
  });

  it("is invalid when the signature has expired, so an old one cannot be replayed", async () => {
    const result = await checkSignature(signedRequest({ created: SECONDS - 900, expires: SECONDS - 600 }), NOW);
    expect(result.state).toBe("invalid");
  });

  it("is invalid when it claims a time in the future", async () => {
    expect((await checkSignature(signedRequest({ created: SECONDS + 3600, expires: SECONDS + 7200 }), NOW)).state).toBe("invalid");
  });

  it("is invalid when the signer posts a different key", async () => {
    const other = generateKeyPairSync("ed25519").publicKey.export({ format: "jwk" });
    directoryAnswer = () => Response.json({ keys: [other] });
    expect((await checkSignature(signedRequest(), NOW)).state).toBe("invalid");
  });

  it("is unchecked when the signer's keys cannot be read", async () => {
    directoryAnswer = () => new Response("down", { status: 503 });
    expect((await checkSignature(signedRequest(), NOW)).state).toBe("unchecked");
  });

  it("ignores a signer that is not on the list, and fetches nothing for it", async () => {
    const result = await checkSignature(signedRequest({ agent: "https://evil.example" }), NOW);
    expect(result.state).toBe("none");
    expect(directoryCalls).toHaveLength(0);
  });

  it("reads the signer from both spellings of the header", () => {
    expect(namedSigner(new Headers({ "signature-agent": '"https://chatgpt.com"' }))?.signer.bot).toBe("ChatGPT-Agent");
    expect(namedSigner(new Headers({ "signature-agent": 'g="https://agent.bot.goog"' }))).toMatchObject({ label: "g" });
    expect(namedSigner(new Headers())).toBeNull();
  });

  it("reads the keys once, not once per request", async () => {
    await checkSignature(signedRequest(), NOW);
    await checkSignature(signedRequest({ path: "/demo" }), NOW);
    expect(directoryCalls).toHaveLength(1);
  });
});

describe("signed requests in the crawl log", () => {
  const ENV = { KV_REST_API_URL: "https://store.test", KV_REST_API_TOKEN: "t" };
  const facts = (request: ReturnType<typeof signedRequest>) => ({
    userAgent: CHROME,
    headers: request.headers,
    origin: "https://site.test",
    pathname: request.url.pathname,
    method: "GET",
    search: "",
  });

  it("logs an agent on a normal browser name as signed, with its page and status", async () => {
    const row = await logAiCrawl(facts(signedRequest()), ENV, new Date(NOW));
    expect(row).toEqual({
      day: "2026-12-06",
      bot: "ChatGPT-Agent",
      company: "OpenAI",
      purpose: "user_action",
      verdict: "signed",
      status: 200,
      page: "/pricing",
    });
  });

  it("logs a bad signature as unverified, with no page", async () => {
    const row = await logAiCrawl(facts(signedRequest({ path: "/demo", signedPath: "/pricing" })), ENV, new Date(NOW));
    expect(row).toMatchObject({ bot: "ChatGPT-Agent", verdict: "unverified", page: "", status: 0 });
  });

  it("does not log a normal browser with no signature", async () => {
    const plain = { userAgent: CHROME, headers: new Headers({ "user-agent": CHROME }), origin: "https://site.test", pathname: "/pricing" };
    expect(await logAiCrawl(plain, ENV, new Date(NOW))).toBeNull();
  });

  it("logs a bot whose company publishes no IP list as unchecked", async () => {
    const ua = "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)";
    const row = await logAiCrawl(
      { userAgent: ua, headers: new Headers({ "user-agent": ua, "x-real-ip": "203.0.113.5" }), origin: "https://site.test", pathname: "/" },
      ENV,
      new Date(NOW),
    );
    expect(row).toMatchObject({ bot: "meta-externalagent", company: "Meta", verdict: "unchecked", page: "" });
  });
});
