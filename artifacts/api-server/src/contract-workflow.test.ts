import assert from "node:assert/strict";
import test from "node:test";
import {
  canApproveContract,
  canIssueContractForSignature,
  finalizeContractText,
  hasValidContractTerms,
  matchesContractRepresentative,
} from "./contract-workflow.ts";

test("a draft is issued only from review after its terms are completed", () => {
  assert.equal(canIssueContractForSignature("pending_review", "x".repeat(50), 12500, "2026-01-01", "2026-12-31"), true);
  assert.equal(canIssueContractForSignature("pending_review", "x".repeat(50), 0, "2026-01-01", "2026-12-31"), false);
  assert.equal(canIssueContractForSignature("pending_review", "x".repeat(50), 12500, "2026-12-31", "2026-01-01"), false);
  assert.equal(canIssueContractForSignature("pending_review", "   ", 12500, "2026-01-01", "2026-12-31"), false);
  assert.equal(canIssueContractForSignature("client_signed", "x".repeat(80), 12500, "2026-01-01", "2026-12-31"), false);
});

test("contract terms require a positive price and an ordered valid date range", () => {
  assert.equal(hasValidContractTerms(1, "2026-01-01", "2026-01-01"), true);
  assert.equal(hasValidContractTerms(-1, "2026-01-01", "2026-12-31"), false);
  assert.equal(hasValidContractTerms(1, "2026-02-30", "2026-12-31"), false);
});

test("issued contract text contains the confirmed price and dates without placeholders", () => {
  const text = finalizeContractText(
    "قيمة الباقة: {{PACKAGE_VALUE}}.\nالمدة: {{CONTRACT_START_DATE}} إلى {{CONTRACT_END_DATE}}.",
    12500,
    "2026-01-01",
    "2026-12-31",
  );
  assert.match(text, /12500\.00 ريال سعودي/);
  assert.match(text, /2026-01-01 إلى 2026-12-31/);
  assert.doesNotMatch(text, /\{\{/);
});

test("company approval waits for the client's signature and a named approver", () => {
  assert.equal(canApproveContract("client_signed", "مدير الشركة"), true);
  assert.equal(canApproveContract("client_signed", " "), false);
  assert.equal(canApproveContract("awaiting_client_signature", "مدير الشركة"), false);
});

test("client signature name must match the requested representative", () => {
  assert.equal(matchesContractRepresentative(" أحمد علي ", "أحمد علي"), true);
  assert.equal(matchesContractRepresentative("أحمد علي", "محمد علي"), false);
});
