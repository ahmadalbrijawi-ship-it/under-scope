import assert from "node:assert/strict";
import test from "node:test";
import {
  canStorePortalDocument,
  maxDatabasePortalDocumentBytes,
  maxPortalDocumentBytes,
  sanitizePortalDocumentFileName,
} from "./portal-document-validation.ts";

test("database document storage enforces per-file and total temporary limits", () => {
  assert.equal(canStorePortalDocument(0, maxPortalDocumentBytes), true);
  assert.equal(canStorePortalDocument(0, maxPortalDocumentBytes + 1), false);
  assert.equal(canStorePortalDocument(maxDatabasePortalDocumentBytes - 1, 1), true);
  assert.equal(canStorePortalDocument(maxDatabasePortalDocumentBytes, 1), false);
  assert.equal(canStorePortalDocument(-1, 1), false);
});

test("document filenames cannot contain path separators or control characters", () => {
  assert.equal(sanitizePortalDocumentFileName("..\\client/permit.pdf\r\n"), ".._client_permit.pdf");
});
