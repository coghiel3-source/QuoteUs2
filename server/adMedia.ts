import type { RequestHandler } from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import multer from "multer";

type StorageOptions = { env?: NodeJS.ProcessEnv; cwd?: string };
const mediaName = /^ad-[a-zA-Z0-9-]+\.(?:jpe?g|png|gif|webp|mp4|webm|mov)$/i;
const mimeTypes: Record<string, string[]> = {
  ".jpg": ["image/jpeg", "image/jpg"], ".jpeg": ["image/jpeg"],
  ".png": ["image/png"], ".gif": ["image/gif"], ".webp": ["image/webp"],
  ".mp4": ["video/mp4"], ".webm": ["video/webm"], ".mov": ["video/quicktime"],
};

// Only the three confirmed missing URLs use the user's supplied originals.
// Never infer replacement artwork for other filenames or change ad records.
export const restoredAdMedia: Readonly<Record<string, string>> = Object.freeze({
  "ad-1796008597289-606085799.png": "onekonnex-digital-business-cards.webp",
  "ad-1796008070641-11635542.png": "maxwell-winter-tires.webp",
  "ad-1796007585983-362063016.png": "coghiel-associates-law-firm.webp",
});

export function serveRecoveredAdMedia(directory = path.resolve("client/public/advertisements")): RequestHandler {
  return (req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method)) return next();
    const filename = req.path.slice(1);
    if (!Object.prototype.hasOwnProperty.call(restoredAdMedia, filename)) return next();
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(path.join(directory, restoredAdMedia[filename]), (error: NodeJS.ErrnoException | undefined) => {
      if (!error) return;
      if (res.headersSent) return res.destroy();
      res.status(503).json({ error: "Restored advertisement artwork is unavailable in this deployment." });
    });
  };
}

class StorageConfigurationError extends Error {}

export function adUploadDirectory({ env = process.env, cwd = process.cwd() }: StorageOptions = {}) {
  const configured = env.AD_MEDIA_STORAGE_DIR?.trim();
  if (configured) {
    if (!path.isAbsolute(configured) || path.resolve(configured) === path.parse(configured).root) {
      throw new StorageConfigurationError("AD_MEDIA_STORAGE_DIR must be an absolute, dedicated advertisement folder.");
    }
    return path.resolve(configured);
  }
  if (env.NODE_ENV === "production") {
    throw new StorageConfigurationError(
      "Advertisement uploads are paused to prevent lost images. Ask your hosting administrator to mount persistent storage and set AD_MEDIA_STORAGE_DIR.",
    );
  }
  return path.join(cwd, "client", "public", "uploads");
}

/** Public ads only. Never mount the private document directory as a static root. */
export function servePersistentAdMedia(options: StorageOptions = {}): RequestHandler {
  return (req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method) || !(options.env || process.env).AD_MEDIA_STORAGE_DIR?.trim()) return next();
    let filename: string;
    try {
      filename = decodeURIComponent(req.path.slice(1));
    } catch {
      return next();
    }
    if (!mediaName.test(filename)) return next();
    let file: string;
    try {
      file = path.join(adUploadDirectory(options), filename);
    } catch {
      return res.status(503).json({ error: "Advertisement storage configuration is invalid." });
    }
    fs.lstat(file, (error, stat) => {
      if (error) {
        if (error.code === "ENOENT" || error.code === "ENOTDIR") return next();
        res.status(503).json({ error: "Advertisement storage is unavailable." });
        return;
      }
      if (!stat.isFile() || stat.isSymbolicLink()) return next();
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.sendFile(file, { dotfiles: "deny" }, (sendError: NodeJS.ErrnoException | undefined) => {
        if (!sendError) return;
        if (res.headersSent) return res.destroy();
        if (sendError.code === "ENOENT") return next();
        res.status(503).json({ error: "Advertisement could not be read from storage." });
      });
    });
  };
}

/** Catch upload errors here: the application's global error handler rethrows. */
export function createAdMediaUpload(options: StorageOptions = {}): RequestHandler {
  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, done) => {
        try {
          const directory = adUploadDirectory(options);
          fs.mkdirSync(directory, { recursive: true });
          done(null, directory);
        } catch (error) {
          done(error as Error, "");
        }
      },
      filename: (_req, file, done) => done(null, `ad-${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, done) => {
      if (mimeTypes[path.extname(file.originalname).toLowerCase()]?.includes(file.mimetype)) {
        done(null, true);
      } else {
        done(new Error("Only JPG, PNG, GIF, WEBP, MP4, WEBM and MOV files with matching media types are allowed."));
      }
    },
  }).single("file");
  return (req, res, next) => {
    upload(req, res, error => {
      if (!error) return next();
      if (error instanceof StorageConfigurationError) return res.status(503).json({ error: error.message });
      if (error instanceof multer.MulterError) {
        return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
          error: error.code === "LIMIT_FILE_SIZE" ? "Advertisement files must be 50 MB or smaller." : "Upload one advertisement file at a time.",
        });
      }
      const storageFailure = error && typeof error === "object" && "code" in error;
      return res.status(storageFailure ? 503 : 400).json({
        error: storageFailure
          ? "Advertisement storage is unavailable. Ask your hosting administrator to check the persistent volume and permissions."
          : error.message || "Advertisement upload failed.",
      });
    });
  };
}
