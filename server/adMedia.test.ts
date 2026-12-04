import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink, readdir } from "node:fs/promises";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import test from "node:test";
import { adUploadDirectory, createAdMediaUpload, servePersistentAdMedia, serveRecoveredAdMedia, restoredAdMedia } from "./adMedia";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6zQAAAABJRU5ErkJggg==", "base64");

function uploadBody(name = "artwork.png", type = "image/png", bytes: Uint8Array = png) {
  const body = new FormData();
  body.append("file", new Blob([bytes as BlobPart], { type }), name);
  return body;
}

test("production ad storage needs explicit configuration, development remains usable", () => {
  assert.throws(() => adUploadDirectory({ env: { NODE_ENV: "production" } }), /persistent storage/);
  assert.throws(() => adUploadDirectory({ env: { AD_MEDIA_STORAGE_DIR: "relative-folder" } }), /absolute/);
  assert.throws(() => adUploadDirectory({ env: { AD_MEDIA_STORAGE_DIR: "/" } }), /dedicated/);
  assert.equal(adUploadDirectory({ env: {}, cwd: "/release" }), "/release/client/public/uploads");
});

test("ad upload, persistent reads and legacy fallback survive an application replacement", async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), "quoteus-ads-"));
  const volume = path.join(root, "volume");
  const release = path.join(root, "release");
  const oldUploads = path.join(release, "client", "public", "uploads");
  await mkdir(oldUploads, { recursive: true });
  await mkdir(volume);
  const options = { env: { NODE_ENV: "production", AD_MEDIA_STORAGE_DIR: volume }, cwd: release };
  const servers: ReturnType<express.Express["listen"]>[] = [];
  async function start(settings = options) {
    const app = express();
    app.post("/upload", createAdMediaUpload(settings), (req, res) => {
      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      res.json({ url: `/uploads/${req.file.filename}` });
    });
    app.get("/health", (_req, res) => res.send("ok"));
    app.use("/uploads", servePersistentAdMedia(settings));
    app.use("/uploads", express.static(path.join(settings.cwd, "client/public/uploads")));
    app.use("/uploads", serveRecoveredAdMedia());
    app.use((_req, res) => res.status(404).json({ error: "Not found" }));
    const server = app.listen(0, "127.0.0.1");
    servers.push(server);
    await once(server, "listening");
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }
  try {
    const base = await start();
    let mediaUrl = "";
    await t.test("uploads the original bytes to the configured volume", async () => {
      const response = await fetch(`${base}/upload`, { method: "POST", body: uploadBody() });
      assert.equal(response.status, 200);
      mediaUrl = (await response.json()).url;
      assert.match(mediaUrl, /^\/uploads\/ad-[a-f0-9-]+\.png$/);
      assert.deepEqual(await readFile(path.join(volume, path.basename(mediaUrl))), png);
      const image = await fetch(base + mediaUrl);
      assert.equal(image.headers.get("content-type"), "image/png");
      assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
    });
    await t.test("new application release reads the same persistent image", async () => {
      const newBase = await start({ ...options, cwd: path.join(root, "new-release") });
      const response = await fetch(newBase + mediaUrl);
      assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
    });
    await t.test("existing legacy ad URLs continue to work", async () => {
      await writeFile(path.join(oldUploads, "ad-123-456.png"), png);
      const response = await fetch(`${base}/uploads/ad-123-456.png`);
      assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
    });
    await t.test("missing ad returns genuine 404 instead of unrelated artwork", async () => {
      const response = await fetch(`${base}/uploads/ad-missing.png`);
      assert.equal(response.status, 404);
      assert.match(response.headers.get("content-type") || "", /json/);
    });
    await t.test("three exact lost URLs serve the supplied matching artwork", async () => {
      for (const [filename, artwork] of Object.entries(restoredAdMedia)) {
        const response = await fetch(`${base}/uploads/${filename}`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("content-type"), "image/webp");
        const bytes = Buffer.from(await response.arrayBuffer());
        assert.deepEqual(bytes, await readFile(path.resolve("client/public/advertisements", artwork)));
        assert.equal(bytes.subarray(0, 4).toString(), "RIFF");
        assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
      }
    });
    await t.test("real files take priority over recovery artwork", async () => {
      const filename = Object.keys(restoredAdMedia)[0];
      await writeFile(path.join(volume, filename), png);
      const response = await fetch(`${base}/uploads/${filename}`);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
    });
    await t.test("persistent directory does not expose documents, traversal or symlinks", async () => {
      await writeFile(path.join(volume, "private.pdf"), "private");
      await writeFile(path.join(root, "outside.png"), png);
      await symlink(path.join(root, "outside.png"), path.join(volume, "ad-symlink.png"));
      for (const name of ["private.pdf", "ad-symlink.png", "ad-%2e%2e%2foutside.png"]) {
        assert.equal((await fetch(`${base}/uploads/${name}`)).status, 404);
      }
    });
    await t.test("rejects unsupported or mismatched file formats without crashing", async () => {
      for (const body of [uploadBody("script.html", "text/html"), uploadBody("fake.png", "text/html")]) {
        assert.equal((await fetch(`${base}/upload`, { method: "POST", body })).status, 400);
      }
      assert.equal((await fetch(`${base}/health`)).status, 200);
    });
    await t.test("rejects empty or disguised image bytes and discards only failed new uploads", async () => {
      const before = await readdir(volume);
      for (const bytes of [Buffer.alloc(0), Buffer.from("<html>not an image</html>")]) {
        const response = await fetch(`${base}/upload`, { method: "POST", body: uploadBody("fake.png", "image/png", bytes) });
        assert.equal(response.status, 400);
      }
      assert.deepEqual(await readdir(volume), before);
      assert.deepEqual(await readFile(path.join(volume, path.basename(mediaUrl))), png);
    });
    await t.test("storage verification failure never reports success or removes the previous image", async st => {
      const before = await readdir(volume);
      st.mock.method(fs.promises, "open", async () => { throw new Error("Simulated verification failure"); });
      const response = await fetch(`${base}/upload`, { method: "POST", body: uploadBody() });
      assert.equal(response.status, 503);
      assert.match((await response.json()).error, /existing advertisement has not been changed/);
      st.mock.restoreAll();
      assert.deepEqual(await readdir(volume), before);
      assert.deepEqual(await readFile(path.join(volume, path.basename(mediaUrl))), png);
    });
    await t.test("unconfigured production upload fails clearly, leaving the server running", async () => {
      const unconfigured = await start({ env: { NODE_ENV: "production", AD_MEDIA_STORAGE_DIR: "" }, cwd: release });
      const response = await fetch(`${unconfigured}/upload`, { method: "POST", body: uploadBody() });
      assert.equal(response.status, 503);
      assert.match((await response.json()).error, /persistent storage/);
      assert.equal((await fetch(`${unconfigured}/health`)).status, 200);
    });
    await t.test("development upload continues to use the existing upload folder", async () => {
      const dev = await start({ env: { NODE_ENV: "development", AD_MEDIA_STORAGE_DIR: "" }, cwd: release });
      const response = await fetch(`${dev}/upload`, { method: "POST", body: uploadBody() });
      assert.equal(response.status, 200);
      const { url } = await response.json();
      assert.deepEqual(await readFile(path.join(oldUploads, path.basename(url))), png);
    });
  } finally {
    await Promise.all(servers.map(server => new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    })));
    await rm(root, { recursive: true, force: true });
  }
});
