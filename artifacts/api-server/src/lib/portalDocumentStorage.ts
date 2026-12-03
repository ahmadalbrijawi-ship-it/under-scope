import { randomUUID } from "node:crypto";
import { Storage } from "@google-cloud/storage";

const storage = new Storage();
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

function storageLocation() {
  const directory = process.env.PRIVATE_OBJECT_DIR;
  if (!directory) throw new Error("PRIVATE_OBJECT_DIR is required for private document storage");
  const [, bucketName, ...parts] = directory.replace(/^\/?/, "/").split("/");
  const prefix = parts.filter(Boolean).join("/");
  if (!bucketName || !prefix) throw new Error("Expected PRIVATE_OBJECT_DIR=/bucket/private-prefix");
  return { bucketName, prefix };
}

export class PortalDocumentStorage {
  async createUpload(entityId: number, contentType: string) {
    if (!allowedTypes.has(contentType)) throw new Error("Unsupported document type");
    const { bucketName, prefix } = storageLocation();
    const objectKey = `${prefix}/under-scope-documents/${entityId}/${randomUUID()}`;
    const file = storage.bucket(bucketName).file(objectKey);
    const [uploadUrl] = await file.getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + 15 * 60 * 1000,
      contentType,
    });
    return { objectKey, uploadUrl };
  }

  async getSignedReadUrl(objectKey: string) {
    const { bucketName, prefix } = storageLocation();
    if (!objectKey.startsWith(`${prefix}/under-scope-documents/`) || objectKey.includes("..")) {
      throw new Error("Invalid private document path");
    }
    const [readUrl] = await storage.bucket(bucketName).file(objectKey).getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + 10 * 60 * 1000,
    });
    return readUrl;
  }

  async verifyUploadedObject(objectKey: string, entityId: number, contentType: string) {
    const { bucketName, prefix } = storageLocation();
    if (!objectKey.startsWith(`${prefix}/under-scope-documents/${entityId}/`) || objectKey.includes("..")) {
      throw new Error("Invalid private document path");
    }
    const file = storage.bucket(bucketName).file(objectKey);
    const [metadata] = await file.getMetadata();
    const actualType = String(metadata.contentType ?? "");
    const size = Number(metadata.size);
    if (!allowedTypes.has(actualType) || actualType !== contentType || !Number.isSafeInteger(size) || size < 1 || size > 10 * 1024 * 1024) {
      await file.delete({ ignoreNotFound: true });
      throw new Error("Uploaded document failed validation");
    }
    return { contentType: actualType, size };
  }
}
