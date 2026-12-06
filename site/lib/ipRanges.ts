// Is an IP address inside a list of published ranges?
//
// A range is written as CIDR: "203.0.113.0/24" means the first 24 bits are
// fixed and the rest can be anything. An address is turned into one big
// number, and it is in the range when its first 24 bits equal the range's.

export type Range = { version: 4 | 6; base: bigint; bits: number };

function parseV4(text: string): bigint | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = (value << 8n) | BigInt(n);
  }
  return value;
}

function parseV6(text: string): bigint | null {
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const groups = (side: string) => (side === "" ? [] : side.split(":"));
  const head = groups(halves[0]);
  const tail = halves.length === 2 ? groups(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const all = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  let value = 0n;
  for (const group of all) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  return value;
}

// An address as its version and number. "::ffff:203.0.113.5" is an IPv4
// address written the IPv6 way, so it is read as IPv4.
export function parseIp(text: string): { version: 4 | 6; value: bigint } | null {
  const clean = text.trim().toLowerCase();
  const mapped = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const v4 = parseV4(mapped ? mapped[1] : clean);
  if (v4 !== null) return { version: 4, value: v4 };
  if (!clean.includes(":") || clean.includes(".")) return null;
  const v6 = parseV6(clean);
  return v6 === null ? null : { version: 6, value: v6 };
}

export function parseRange(cidr: string): Range | null {
  const [address, length, extra] = cidr.trim().split("/");
  if (extra !== undefined) return null;
  const ip = parseIp(address ?? "");
  if (!ip) return null;
  const width = ip.version === 4 ? 32 : 128;
  const bits = length === undefined ? width : Number(length);
  if (!/^\d+$/.test(length ?? String(width)) || bits > width) return null;
  return { version: ip.version, base: ip.value, bits };
}

export function ipInRanges(ipText: string, ranges: readonly Range[]): boolean {
  const ip = parseIp(ipText);
  if (!ip) return false;
  const width = ip.version === 4 ? 32n : 128n;
  return ranges.some((range) => {
    if (range.version !== ip.version) return false;
    const shift = width - BigInt(range.bits);
    return ip.value >> shift === range.base >> shift;
  });
}

// The file format OpenAI, Anthropic and Perplexity all publish:
// { "prefixes": [ { "ipv4Prefix": "..." }, { "ipv6Prefix": "..." } ] }.
// Entries that do not parse are skipped. An empty result means "no list".
export function rangesFromPublishedFile(body: unknown): Range[] {
  const prefixes = (body as { prefixes?: unknown } | null)?.prefixes;
  if (!Array.isArray(prefixes)) return [];
  const ranges: Range[] = [];
  for (const entry of prefixes) {
    const item = entry as { ipv4Prefix?: unknown; ipv6Prefix?: unknown } | null;
    const text = item?.ipv4Prefix ?? item?.ipv6Prefix;
    const range = typeof text === "string" ? parseRange(text) : null;
    if (range) ranges.push(range);
  }
  return ranges;
}
