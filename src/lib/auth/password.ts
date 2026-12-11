import { randomInt } from "node:crypto";

// Unambiguous characters only (no 0/O, 1/l/I) so credentials are easy to read out.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";

function pick(set: string): string {
  return set[randomInt(set.length)];
}

/** Cryptographically random temporary password (14 chars; always has letters + digits). */
export function generateTempPassword(): string {
  const chars = [pick(LETTERS), pick(LETTERS), pick(DIGITS), pick(DIGITS), pick(SYMBOLS)];
  const all = LETTERS + DIGITS;
  while (chars.length < 14) chars.push(pick(all));
  // Fisher–Yates shuffle with a CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
