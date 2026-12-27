import bcrypt from "bcryptjs";

/**
 * Password hashing using bcrypt (via the pure-JS `bcryptjs` implementation,
 * which avoids native build issues on serverless platforms).
 *
 * A cost factor of 10 is a good balance of security and latency for a demo/
 * portfolio deployment on free-tier compute.
 */
const SALT_ROUNDS = 10;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
