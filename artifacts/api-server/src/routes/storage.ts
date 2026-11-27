import { Readable } from "node:stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { requireAdmin } from "./admin";
import { ProductImageStorage } from "../lib/productImageStorage";

const router: IRouter = Router();
const imageStorage = new ProductImageStorage();
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

router.post("/storage/product-images/request-url", requireAdmin, async (req: Request, res: Response) => {
  const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "";
  const size = Number(req.body?.size);
  if (!allowedTypes.has(contentType) || !Number.isInteger(size) || size < 1 || size > 5 * 1024 * 1024) {
    res.status(400).json({ error: "الصورة يجب أن تكون JPG أو PNG أو WebP وبحجم لا يتجاوز 5 ميجابايت" });
    return;
  }
  if (!process.env.PRIVATE_OBJECT_DIR) {
    res.status(503).json({ error: "رفع الملفات يحتاج إلى إعداد App Storage أولًا. يمكنك استخدام رابط صورة في محرر المحتوى حاليًا." });
    return;
  }
  try {
    res.json(await imageStorage.createUpload());
  } catch (error) {
    req.log.error({ err: error }, "failed to prepare product image upload");
    res.status(500).json({ error: "تعذر تجهيز رفع الصورة" });
  }
});

router.get("/storage/objects/*path", async (req: Request, res: Response) => {
  try {
    const raw = req.params.path;
    const path = `/objects/${Array.isArray(raw) ? raw.join("/") : raw}`;
    const file = await imageStorage.getFile(path);
    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "الصورة غير موجودة" });
      return;
    }
    const response = await imageStorage.download(file);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.body) Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    else res.end();
  } catch {
    res.status(404).json({ error: "الصورة غير موجودة" });
  }
});

export default router;