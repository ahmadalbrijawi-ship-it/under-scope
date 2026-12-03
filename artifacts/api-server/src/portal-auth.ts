import crypto from "node:crypto";

export type PortalRole = "ceo" | "inspector" | "pro" | "finance_ops" | "client";

export type PortalSession = {
  subject: string;
  role: PortalRole;
  expiresAt: number;
};

const scrypt = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  crypto.scrypt(password, salt, 64, (error, key) => {
    if (error) reject(error);
    else resolve(key as Buffer);
  });
});

export async function hashPortalPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("base64url");
  const derived = await scrypt(password, salt);
  return `scrypt$${salt}$${derived.toString("base64url")}`;
}

export async function verifyPortalPassword(password: string, storedHash: string) {
  const [algorithm, salt, expectedText] = storedHash.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedText) return false;
  const expected = Buffer.from(expectedText, "base64url");
  const actual = await scrypt(password, salt);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export function constantTimeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function createPortalSession(subject: string, role: PortalRole, secret: string, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({
    subject,
    role,
    expiresAt: now + 60 * 60 * 12 * 1000,
  } satisfies PortalSession)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readPortalSession(token: string | undefined, secret: string, now = Date.now()): PortalSession | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<PortalSession>;
    if (
      typeof session.subject !== "string"
      || !["ceo", "inspector", "pro", "finance_ops", "client"].includes(String(session.role))
      || typeof session.expiresAt !== "number"
      || session.expiresAt <= now
    ) return null;
    return session as PortalSession;
  } catch {
    return null;
  }
}
