import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { nanoid } from "nanoid";

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.resolve("uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const safe = nanoid(16);
    cb(null, `${safe}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

export { UPLOADS_DIR };
