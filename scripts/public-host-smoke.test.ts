import assert from "node:assert/strict";
import { test } from "node:test";
import http from "node:http";
import { publicPages, canonicalUrl, SEO_ORIGIN } from "../shared/seo";
import { formatReport, requestPublic, runSmoke, type Reply } from "./public-host-smoke";

const escape = (s: string) => s.replaceAll("&", "&amp;");
function fixture(url: URL): Reply {
  if (url.origin !== SEO_ORIGIN) return {
    status: 301, type: "text/html", body: "",
    location: SEO_ORIGIN + url.pathname + url.search,
  };
  if (url.pathname === "/robots.txt") return {
    status: 200, type: "text/plain",
    body: `User-agent: *\nAllow: /\nSitemap: ${SEO_ORIGIN}/sitemap.xml\n`,
  };
  if (url.pathname === "/sitemap.xml") return {
    status: 200, type: "application/xml",
    body: `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(publicPages).map(path => `<url><loc>${canonicalUrl(path)}</loc></url>`).join("")}</urlset>`,
  };
  const page = publicPages[url.pathname];
  return {
    status: page ? 200 : 404, type: "text/html",
    body: page ? `<html><head><title>${escape(page.title)}</title><link href="${canonicalUrl(url.pathname)}" rel="canonical"></head></html>` : "Not found",
  };
}
test("healthy four-host matrix includes campaigns, preserves encoded queries, and stays public", async () => {
  const seen: URL[] = [];
  const results = await runSmoke(async url => { seen.push(url); return fixture(url); });
  assert.ok(results.every(r => r.ok), formatReport(results));
  assert.equal(seen.length, 4 * (Object.keys(publicPages).length + 3));
  for (const url of seen) {
    assert.ok(["quoteus.ca", "www.quoteus.ca"].includes(url.hostname));
    assert.ok(Object.hasOwn(publicPages, url.pathname)
      || ["/robots.txt", "/sitemap.xml", "/__quoteus_public_smoke_missing_7c91__"].includes(url.pathname));
  }
  for (const path of ["/rent-clock", "/rent-guarantee", "/rent-guarantee-guide"]) {
    assert.equal(seen.filter(u => u.pathname === path).length, 4);
    assert.ok(seen.find(u => u.pathname === path)?.search.includes("release%2Fcheck&probe=one&probe=two"));
  }
});

const cases: [string, (url: URL, reply: Reply) => Reply][] = [
  ["redirect loop", (u, r) => u.hostname.startsWith("www") ? { ...r, location: u.href } : r],
  ["temporary redirect", (u, r) => u.origin !== SEO_ORIGIN ? { ...r, status: 302 } : r],
  ["lost query", (u, r) => u.origin !== SEO_ORIGIN ? { ...r, location: SEO_ORIGIN + u.pathname } : r],
  ["lost path", (u, r) => u.origin !== SEO_ORIGIN ? { ...r, location: SEO_ORIGIN + "/" + u.search } : r],
  ["unsafe redirect", (u, r) => u.hostname.startsWith("www") ? { ...r, location: "https://evil.example/sign/secret" } : r],
  ["robots HTML fallback", (u, r) => u.pathname === "/robots.txt" ? { ...r, body: "<html>OK</html>" } : r],
  ["robots wrong type", (u, r) => u.pathname === "/robots.txt" ? { ...r, type: "text/html" } : r],
  ["sitemap wrong type", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, type: "text/html" } : r],
  ["sitemap HTML fallback", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, body: "<html>OK</html>" } : r],
  ["sitemap missing campaign", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, body: r.body.replace("<url><loc>https://quoteus.ca/rent-clock</loc></url>", "") } : r],
  ["sitemap unsafe URL", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, body: r.body.replace("/rent-clock", "/sign/secret") } : r],
  ["sitemap duplicate", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, body: r.body.replace("/rent-clock", "/auto") } : r],
  ["sitemap malformed XML", (u, r) => u.pathname === "/sitemap.xml" ? { ...r, body: r.body.replace("</loc>", "</loc><priority>1</lastmod>") } : r],
  ["wrong title", (u, r) => u.pathname === "/auto" ? { ...r, body: r.body.replace(publicPages["/auto"].title, "Home") } : r],
  ["wrong canonical", (u, r) => u.pathname === "/auto" ? { ...r, body: r.body.replace('href="https://quoteus.ca/auto"', 'href="https://quoteus.ca/"') } : r],
  ["duplicate canonical", (u, r) => u.pathname === "/auto" ? { ...r, body: r.body.replace("</head>", '<link rel="canonical" href="https://quoteus.ca/auto"></head>') } : r],
  ["campaign 404", (u, r) => u.pathname === "/rent-clock" ? { ...r, status: 404 } : r],
  ["missing soft 404", (u, r) => u.pathname.startsWith("/__") ? { ...r, status: 200 } : r],
  ["missing redirects home", (u, r) => u.pathname.startsWith("/__") ? { ...r, status: 301, location: SEO_ORIGIN } : r],
  ["server error", (u, r) => u.pathname === "/auto" ? { ...r, status: 503 } : r],
];
for (const [name, mutate] of cases) {
  test(`detects ${name} without following response URLs or leaking content`, async () => {
    let count = 0;
    const results = await runSmoke(async url => { count++; return mutate(url, fixture(url)); });
    assert.ok(results.some(r => !r.ok));
    assert.equal(count, 4 * (Object.keys(publicPages).length + 3));
    assert.doesNotMatch(formatReport(results), /evil\.example|secret/);
  });
}
for (const [code, expected] of [
  ["ERR_TLS_CERT_ALTNAME_INVALID", "TLS"], ["CERT_HAS_EXPIRED", "TLS"],
  ["UNABLE_TO_VERIFY_LEAF_SIGNATURE", "TLS"], ["ENOTFOUND", "DNS"],
  ["TIMEOUT", "timed out"], ["ECONNRESET", "network"],
]) {
  test(`sanitizes ${code} and reports other probes`, async () => {
    const results = await runSmoke(async url => {
      if (url.hostname.startsWith("www")) throw Object.assign(new Error("secret upstream body"), { code });
      return fixture(url);
    });
    assert.ok(results.some(r => r.ok));
    assert.match(formatReport(results), new RegExp(expected));
    assert.doesNotMatch(formatReport(results), /secret upstream body/);
  });
}
test("real transport bounds stalled headers, stalled body and oversized responses", async () => {
  const server = http.createServer((req, res) => {
    if (req.url === "/body") { res.writeHead(200); res.write("partial"); }
    else if (req.url === "/large") res.end("x".repeat(2 * 1024 * 1024 + 1));
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    for (const path of ["/headers", "/body", "/large"]) {
      await assert.rejects(requestPublic(new URL(`http://127.0.0.1:${address.port}${path}`), path === "/large" ? 2000 : 50),
        (error: NodeJS.ErrnoException) => error.code === (path === "/large" ? "BODY_LIMIT" : "TIMEOUT"));
    }
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
