// Signed requests (Web Bot Auth). Spec: docs/spec-ai-search.md, part 1.
//
// The IP check asks "did this come from an address the company uses?".
// A signature asks a stronger question: "was this request signed with a key
// only that company holds?". The sender signs a few lines of the request with
// a private key. It posts the matching public key at a fixed address on its
// own domain. Anyone can fetch that key and check the signature.
//
// The standard is HTTP Message Signatures (RFC 9421). Web Bot Auth is the
// draft that applies it to bots. Three request headers carry it:
//   Signature-Agent   who signed, as an https address
//   Signature-Input   which lines were signed, when, and with which key
//   Signature         the signature itself
//
// Only the senders in SIGNERS are checked. The key address comes from that
// list, never from the request, so a request cannot make the site fetch an
// address of its choosing.

import { createHash, createPublicKey, verify as verifySignature } from "node:crypto";

export type Signer = { agent: string; bot: string; company: string };

// Agents that act for a person and sign their requests. Both use a normal
// browser name, so without the signature they look like any other visitor.
export const SIGNERS: readonly Signer[] = [
  { agent: "https://chatgpt.com", bot: "ChatGPT-Agent", company: "OpenAI" },
  { agent: "https://agent.bot.goog", bot: "Google-Agent", company: "Google" },
];

const DIRECTORY_PATH = "/.well-known/http-message-signatures-directory";
const KEYS_TTL_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 3000;
const CLOCK_SLACK_S = 60;

type Jwk = { kty?: string; crv?: string; x?: string; kid?: string };
const keyCache = new Map<string, { keys: Jwk[]; fetchedAt: number }>();

export function clearKeyCache(): void {
  keyCache.clear();
}

// The standard name for a key: a hash of its public parts (RFC 7638).
export function keyThumbprint(jwk: Jwk): string {
  const canonical = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x });
  return createHash("sha256").update(canonical).digest("base64url");
}

async function publicKeys(agent: string, now: number): Promise<Jwk[] | null> {
  const cached = keyCache.get(agent);
  if (cached && now - cached.fetchedAt < KEYS_TTL_MS) return cached.keys;
  try {
    const response = await fetch(`${agent}${DIRECTORY_PATH}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const body = (await response.json()) as { keys?: unknown };
    const keys = Array.isArray(body.keys) ? (body.keys as Jwk[]) : [];
    if (keys.length === 0) throw new Error("no keys");
    keyCache.set(agent, { keys, fetchedAt: now });
    return keys;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.error(`[ai-crawl] could not read keys for ${agent}: ${reason}`);
    return null;
  }
}

// "a=1, b=(...);x=2" split on the commas that are not inside quotes or brackets.
function splitMembers(header: string): Map<string, string> {
  const members = new Map<string, string>();
  let depth = 0;
  let quoted = false;
  let start = 0;
  const push = (end: number) => {
    const part = header.slice(start, end).trim();
    const eq = part.indexOf("=");
    if (eq > 0) members.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  };
  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (ch === '"' && header[i - 1] !== "\\") quoted = !quoted;
    else if (!quoted && ch === "(") depth++;
    else if (!quoted && ch === ")") depth--;
    else if (!quoted && depth === 0 && ch === ",") {
      push(i);
      start = i + 1;
    }
  }
  push(header.length);
  return members;
}

const unquote = (text: string) => text.trim().replace(/^"(.*)"$/, "$1");

// The signer named in Signature-Agent. Two spellings exist in the drafts:
// a plain quoted address, and a labelled one (g="https://agent.bot.goog").
export function namedSigner(headers: Headers): { signer: Signer; label: string | null } | null {
  const raw = headers.get("signature-agent")?.trim();
  if (!raw) return null;
  const candidates: [string | null, string][] = raw.startsWith('"')
    ? [[null, unquote(raw)]]
    : [...splitMembers(raw)].map(([label, value]) => [label, unquote(value.split(";")[0])] as [string, string]);
  for (const [label, address] of candidates) {
    const signer = SIGNERS.find((s) => s.agent === address.replace(/\/+$/, ""));
    if (signer) return { signer, label };
  }
  return null;
}

type Parsed = { covered: string[]; params: string; values: Map<string, string> };

function parseInput(value: string): Parsed | null {
  const match = value.match(/^\(([^)]*)\)(.*)$/);
  if (!match) return null;
  const covered = match[1].match(/"[^"]*"(?:;[a-z-]+="[^"]*")*/g) ?? [];
  const values = new Map<string, string>();
  for (const pair of match[2].split(";").slice(1)) {
    const eq = pair.indexOf("=");
    if (eq > 0) values.set(pair.slice(0, eq).trim(), unquote(pair.slice(eq + 1)));
  }
  return { covered, params: value, values };
}

export type SignedRequest = { method: string; url: URL; headers: Headers };

// One line of the text that was signed, for one covered item.
function componentValue(item: string, request: SignedRequest): string | null {
  const name = item.match(/^"([^"]*)"/)?.[1] ?? "";
  const key = item.match(/;key="([^"]*)"/)?.[1];
  if (name === "@authority") return request.url.host.toLowerCase();
  if (name === "@method") return request.method.toUpperCase();
  if (name === "@path") return request.url.pathname;
  if (name === "@query") return request.url.search || "?";
  if (name === "@scheme") return request.url.protocol.replace(":", "");
  if (name === "@target-uri") return request.url.href;
  if (name.startsWith("@")) return null;
  const header = request.headers.get(name);
  if (header === null) return null;
  if (!key) return header.trim();
  return splitMembers(header).get(key) ?? null;
}

export type SignatureResult =
  | { state: "none" } // no signature from a known signer on this request
  | { state: "valid"; signer: Signer }
  | { state: "invalid"; signer: Signer } // claims a known signer, does not check out
  | { state: "unchecked"; signer: Signer }; // the signer's keys could not be read

export async function checkSignature(request: SignedRequest, now: number): Promise<SignatureResult> {
  const named = namedSigner(request.headers);
  if (!named) return { state: "none" };
  const { signer } = named;
  const invalid: SignatureResult = { state: "invalid", signer };

  const inputs = splitMembers(request.headers.get("signature-input") ?? "");
  const signatures = splitMembers(request.headers.get("signature") ?? "");
  // Use the signer's own label when it gave one. Otherwise the web-bot-auth one.
  const labels = named.label && inputs.has(named.label) ? [named.label] : [...inputs.keys()];
  const label = labels.find((l) => /;tag="web-bot-auth"/.test(inputs.get(l) ?? "")) ?? labels[0];
  const input = label ? parseInput(inputs.get(label) ?? "") : null;
  const signatureText = label ? signatures.get(label)?.match(/^:([A-Za-z0-9+/=]+):$/)?.[1] : undefined;
  if (!input || !signatureText) return invalid;

  // A signature is only good for a short window, so an old one cannot be replayed.
  const seconds = Math.floor(now / 1000);
  const created = Number(input.values.get("created"));
  const expires = Number(input.values.get("expires"));
  if (!Number.isFinite(created) || created > seconds + CLOCK_SLACK_S) return invalid;
  if (!Number.isFinite(expires) || expires < seconds) return invalid;
  const alg = input.values.get("alg");
  if (alg && alg !== "ed25519") return invalid;

  // Rebuild, line by line, the exact text the sender signed.
  const lines: string[] = [];
  for (const item of input.covered) {
    const value = componentValue(item, request);
    if (value === null) return invalid;
    lines.push(`${item}: ${value}`);
  }
  lines.push(`"@signature-params": ${input.params}`);

  const keys = await publicKeys(signer.agent, now);
  if (!keys) return { state: "unchecked", signer };
  const keyid = input.values.get("keyid");
  const jwk = keys.find((k) => k.kty === "OKP" && k.crv === "Ed25519" && (keyThumbprint(k) === keyid || k.kid === keyid));
  if (!jwk) return invalid;
  try {
    const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: jwk.x }, format: "jwk" });
    const good = verifySignature(null, Buffer.from(lines.join("\n")), key, Buffer.from(signatureText, "base64"));
    return good ? { state: "valid", signer } : invalid;
  } catch {
    return invalid;
  }
}
