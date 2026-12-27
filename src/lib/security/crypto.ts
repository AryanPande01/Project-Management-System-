import crypto from "node:crypto";
import { env } from "@/lib/env";

/**
 * Authenticated encryption for secrets stored at rest (GitHub OAuth tokens and
 * PATs). Uses AES-256-GCM with a key derived from TOKEN_ENCRYPTION_KEY (falling
 * back to JWT_SECRET so it works zero-config — in production JWT_SECRET is
 * required to be strong). A dedicated TOKEN_ENCRYPTION_KEY is recommended so
 * rotating the session secret doesn't invalidate stored tokens.
 *
 * Stored format:  enc:v1:<iv-b64>:<tag-b64>:<ciphertext-b64>
 * decryptSecret() passes through any value NOT in that format, so tokens stored
 * before encryption was added keep working until they're next written.
 */

const PREFIX = "enc:v1:";

function key(): Buffer {
  const material = env.TOKEN_ENCRYPTION_KEY || env.JWT_SECRET;
  // Derive a fixed 32-byte key regardless of the secret's length.
  return crypto.createHash("sha256").update(material).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored; // legacy plaintext — pass through
  const [, , ivB64, tagB64, dataB64] = stored.split(":");
  if (!ivB64 || !tagB64 || !dataB64) return stored;
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    // Wrong key or tampered value — fail closed rather than return garbage.
    throw new Error("Failed to decrypt stored token");
  }
}
