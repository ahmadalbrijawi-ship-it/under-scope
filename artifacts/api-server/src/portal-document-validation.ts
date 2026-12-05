export const portalDocumentContentTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const maxPortalDocumentBytes = 10 * 1024 * 1024;
export const maxDatabasePortalDocumentBytes = 100 * 1024 * 1024;

export function canStorePortalDocument(currentBytes: number, incomingBytes: number) {
  return Number.isSafeInteger(currentBytes)
    && Number.isSafeInteger(incomingBytes)
    && currentBytes >= 0
    && incomingBytes > 0
    && incomingBytes <= maxPortalDocumentBytes
    && currentBytes + incomingBytes <= maxDatabasePortalDocumentBytes;
}

export function sanitizePortalDocumentFileName(fileName: string) {
  return fileName.replace(/[\\/]/g, "_").replace(/[\u0000-\u001f\u007f]/g, "").trim();
}
