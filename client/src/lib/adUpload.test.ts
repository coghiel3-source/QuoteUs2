import assert from "node:assert/strict";
import test from "node:test";
import { uploadAdvertisementMedia } from "./adUpload";

const url = "/uploads/ad-test-file.png";
const file = new File(["image bytes"], "artwork.png", { type: "image/png" });

test("upload success requires a second public-media check without a cached response", async () => {
  const requests: { input: unknown; init?: RequestInit }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    requests.push({ input, init });
    return init?.method === "POST"
      ? Response.json({ url })
      : new Response(null, { status: 200, headers: { "content-type": "image/png" } });
  };
  assert.deepEqual(await uploadAdvertisementMedia(file, fetcher), { url });
  assert.equal(requests[0].input, "/api/admin/advertisements/upload");
  assert.ok(requests[0].init?.body instanceof FormData);
  assert.equal(requests[1].input, url);
  assert.equal(requests[1].init?.method, "HEAD");
  assert.equal(requests[1].init?.cache, "no-store");
});

test("a setup failure stays explicit and does not return a replacement URL", async () => {
  const fetcher: typeof fetch = async () => Response.json({ error: "Persistent storage needs configuration" }, { status: 503 });
  await assert.rejects(uploadAdvertisementMedia(file, fetcher), /Persistent storage needs configuration/);
});

test("missing media and a misleading HTML 200 never become successful uploads", async () => {
  for (const [status, contentType] of [[404, "application/json"], [200, "text/html"], [200, "video/mp4"]] as const) {
    const fetcher: typeof fetch = async (_input, init) => init?.method === "POST"
      ? Response.json({ url })
      : new Response(null, { status, headers: { "content-type": contentType } });
    await assert.rejects(uploadAdvertisementMedia(file, fetcher), /not ready to display/);
  }
});

test("unexpected upload response does not cause a request outside public ad media", async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls++;
    return Response.json({ url: "/api/admin/settings" });
  };
  await assert.rejects(uploadAdvertisementMedia(file, fetcher), /valid advertisement image address/);
  assert.equal(calls, 1);
});

test("interrupted transfers explain that the existing advertisement was not changed", async () => {
  const fetcher: typeof fetch = async () => { throw new Error("Network failure"); };
  await assert.rejects(uploadAdvertisementMedia(file, fetcher), /existing advertisement has not been changed/);
});

test("video uploads require a video response when checking their public URL", async () => {
  const video = new File(["video bytes"], "artwork.mp4", { type: "video/mp4" });
  const fetcher: typeof fetch = async (_input, init) => init?.method === "POST"
    ? Response.json({ url: "/uploads/ad-test-file.mp4" })
    : new Response(null, { headers: { "content-type": "video/mp4" } });
  assert.deepEqual(await uploadAdvertisementMedia(video, fetcher), { url: "/uploads/ad-test-file.mp4" });
});
