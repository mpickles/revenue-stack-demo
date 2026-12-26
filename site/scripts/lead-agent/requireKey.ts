// Says which key is missing. Never prints a value.
export function requireKey(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is missing. Add it to site/.env.local, then run this again.`);
    process.exit(1);
  }
  return value;
}
