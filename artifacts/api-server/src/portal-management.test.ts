import assert from "node:assert/strict";
import test from "node:test";
import { canDeleteContract, canDeletePortalUser, canUpdatePortalUser } from "./portal-management.ts";

test("CEO accounts cannot be demoted or deactivated", () => {
  assert.equal(canUpdatePortalUser("ceo"), true);
  assert.equal(canUpdatePortalUser("ceo", "ceo", true), true);
  assert.equal(canUpdatePortalUser("ceo", "inspector"), false);
  assert.equal(canUpdatePortalUser("ceo", undefined, false), false);
  assert.equal(canUpdatePortalUser("client", "inspector", false), true);
});

test("only inactive non-CEO accounts can be permanently deleted", () => {
  assert.equal(canDeletePortalUser("client", false), true);
  assert.equal(canDeletePortalUser("client", true), false);
  assert.equal(canDeletePortalUser("ceo", false), false);
});

test("only unsigned, unapproved contract requests can be permanently deleted", () => {
  assert.equal(canDeleteContract("pending_review", null, null), true);
  assert.equal(canDeleteContract("rejected", null, null), true);
  assert.equal(canDeleteContract("client_signed", new Date(), null), false);
  assert.equal(canDeleteContract("approved", new Date(), new Date()), false);
});
