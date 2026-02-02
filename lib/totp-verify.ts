/**
 * Minimal TOTP verification using Node crypto.
 * Decodes secret with the same base32 plugin otplib uses (setup) so verification matches.
 */
import crypto from "crypto";
import { base32 } from "@otplib/plugin-base32-scure";

const STEP_SEC = 30;
const DIGITS = 6;

/**
 * Decode base32 secret using otplib's plugin (same as generateSecret / generateURI).
 */
function decodeBase32Secret(secret: string): Buffer {
  const s = secret.trim().toUpperCase().replace(/\s/g, "");
  const bytes = base32.decode(s);
  return Buffer.from(bytes);
}

/**
 * Compute TOTP token for a given time step (RFC 6238 / RFC 4226).
 */
function hotpToken(secretBytes: Buffer, counter: number): string {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac("sha1", secretBytes);
  hmac.update(counterBuf);
  const hash = hmac.digest();
  const offset = hash[19]! & 0x0f;
  const p =
    ((hash[offset]! & 0x7f) << 24) |
    ((hash[offset + 1]! & 0xff) << 16) |
    ((hash[offset + 2]! & 0xff) << 8) |
    (hash[offset + 3]! & 0xff);
  const token = ((p >>> 0) % 1_000_000).toString(10).padStart(DIGITS, "0");
  return token;
}

/**
 * Verify a TOTP token. Uses same algorithm as Google Authenticator.
 * @param secretBase32 - Base32-encoded secret (from otplib generateSecret)
 * @param token - 6-digit code from the user
 * @param windowSteps - Number of 30s steps to allow before/after (e.g. 3 = ±90s)
 */
export function verifyTOTP(
  secretBase32: string,
  token: string,
  windowSteps = 3
): boolean {
  const code = token.replace(/\D/g, "").padStart(DIGITS, "0").slice(0, DIGITS);
  if (code.length !== DIGITS) return false;

  let secretBytes: Buffer;
  try {
    secretBytes = decodeBase32Secret(secretBase32);
  } catch {
    return false;
  }
  if (secretBytes.length < 10) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  const currentStep = Math.floor(nowSec / STEP_SEC);

  for (let d = -windowSteps; d <= windowSteps; d++) {
    const step = currentStep + d;
    const expected = hotpToken(secretBytes, step);
    if (expected === code) return true;
  }
  return false;
}
