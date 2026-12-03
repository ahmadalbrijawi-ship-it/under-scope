import test from "node:test";
import assert from "node:assert/strict";
import {
  createPortalSession,
  hashPortalPassword,
  readPortalSession,
  verifyPortalPassword,
} from "./portal-auth.ts";

test("portal passwords are salted and verify only against the matching password", async () => {
  const firstHash = await hashPortalPassword("a-long-test-password");
  const secondHash = await hashPortalPassword("a-long-test-password");

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPortalPassword("a-long-test-password", firstHash), true);
  assert.equal(await verifyPortalPassword("incorrect-password", firstHash), false);
  assert.equal(await verifyPortalPassword("a-long-test-password", "invalid-hash"), false);
});

test("portal sessions reject tampering, expiration, and a different signing secret", () => {
  const now = 1_800_000_000_000;
  const token = createPortalSession("42", "client", "test-secret", now);

  assert.deepEqual(readPortalSession(token, "test-secret", now + 1), {
    subject: "42",
    role: "client",
    expiresAt: now + 12 * 60 * 60 * 1000,
  });
  assert.equal(readPortalSession(`${token}x`, "test-secret", now + 1), null);
  assert.equal(readPortalSession(token, "different-secret", now + 1), null);
  assert.equal(readPortalSession(token, "test-secret", now + 12 * 60 * 60 * 1000), null);
  assert.equal(readPortalSession("not-a-session", "test-secret", now + 1), null);
});
