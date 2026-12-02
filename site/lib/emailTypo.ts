// Catches a mistyped email domain before the lead is saved. A typo here means
// no email can ever reach the person, so the form asks "did you mean" once.
// It never blocks the submit: the visitor may really own the odd domain.

const DOMAIN_FIXES: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmaill.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.co": "outlook.com",
  "iclod.com": "icloud.com",
  "icoud.com": "icloud.com",
};

// Endings that are one slip away from .com and are not real top-level domains.
const TLD_FIXES: Record<string, string> = { con: "com", cmo: "com", comm: "com", vom: "com", xom: "com" };

// Returns the corrected address, or null when nothing looks wrong.
export function suggestEmail(raw: string): string | null {
  const email = raw.trim();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return null;
  const local = email.slice(0, at);
  let domain = email.slice(at + 1).toLowerCase();

  const dot = domain.lastIndexOf(".");
  if (dot > 0) {
    const tld = domain.slice(dot + 1);
    if (TLD_FIXES[tld]) domain = `${domain.slice(0, dot)}.${TLD_FIXES[tld]}`;
  }
  domain = DOMAIN_FIXES[domain] ?? domain;

  const fixed = `${local}@${domain}`;
  return fixed.toLowerCase() === email.toLowerCase() ? null : fixed;
}
