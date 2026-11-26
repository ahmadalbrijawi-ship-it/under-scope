import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { Storage, type File } from "@google-cloud/storage";

const storage = new Storage();

function storageLocation() {
  const directory = process.env.PRIVATE_OBJECT_DIR;
  if (!directory) throw new Error("PRIVATE_OBJECT_DIR is required for image storage");
  const [, bucketName, ...parts] = directory.replace(/^\/?/, "/").split("/");
  const prefix = parts.filter(Boolean).join("/");
  if (!bucketName || !prefix) throw new Error("Expected PRIVATE_OBJECT_DIR=/bucket/private-prefix");
  return { bucketName, prefix };
}

export class ProductImageStorage {
  async createUpload() {
    const { bucketName, prefix } = storageLocation();
    const relativeName = `product-images/${randomUUID()}`;
    const file = storage.bucket(bucketName).file(`${prefix}/${relativeName}`);
    const [uploadURL] = await file.getSignedUrl({
      version: "v4", action: "write", expires: Date.now() + 15 * 60 * 1000,
    });
    return { uploadURL, objectPath: `/objects/${relativeName}` };
  }

  async getFile(objectPath: string): Promise<File> {
    if (!objectPath.startsWith("/objects/") || objectPath.includes("..")) {
      throw new Error("Invalid object path");
    }
    const { bucketName, prefix } = storageLocation();
    return storage.bucket(bucketName).file(`${prefix}/${objectPath.slice("/objects/".length)}`);
  }

  async download(file: File) {
    const [metadata] = await file.getMetadata();
    return new Response(Readable.toWeb(file.createReadStream()) as ReadableStream, {
      headers: {
        "Content-Type": String(metadata.contentType ?? "application/octet-stream"),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }
}
