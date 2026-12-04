import http from "node:http";
import https from "node:https";
import { checkServerIdentity } from "node:tls";
import { pathToFileURL } from "node:url";
import { canonicalUrl, publicPages, SEO_ORIGIN } from "../shared/seo";

export type Reply = { status: number; type: string; location?: string; body: string };
export type Transport = (url: URL) => Promise<Reply>;
export type Result = { label: string; ok: boolean; detail: string };
const QUERY = "?utm_source=hosting-smoke&utm_campaign=release%2Fcheck&probe=one&probe=two";
const MISSING = "/__quoteus_public_smoke_missing_7c91__";
const REQUIRED = ["/rent-clock", "/rent-guarantee", "/rent-guarantee-guide"];
const MAX_BYTES = 2 * 1024 * 1024;

// No fetch redirects, cookies, credentials, proxy agents, or TLS bypass switches.
// An absolute deadline includes DNS, TLS, headers AND the response body.
export function requestPublic(url: URL, timeoutMs = 10_000): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(url, {
      agent: false,
      rejectUnauthorized: true,
      checkServerIdentity,
      headers: { "User-Agent": "QuoteUs-Public-Host-Smoke/1.0", Accept: "*/*", "Accept-Encoding": "identity" },
    }, res => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) req.destroy(Object.assign(new Error(), { code: "BODY_LIMIT" }));
        else chunks.push(chunk);
      });
      res.on("error", fail);
      res.on("end", () => {
        clearTimeout(timer);
        resolve({
          status: res.statusCode ?? 0,
          type: (res.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase(),
          location: res.headers.location,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });
    });
    const timer = setTimeout(() => req.destroy(Object.assign(new Error(), { code: "TIMEOUT" })), timeoutMs);
    function fail(error: Error) { clearTimeout(timer); reject(error); }
    req.on("error", fail);
  });
}

function demand(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[entity.toLowerCase()];
  });
}
function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(m => [m[1].toLowerCase(), decode(m[2] ?? m[3])]));
}
function checkHtml(reply: Reply, path: string) {
  demand(reply.status === 200, "expected HTTP 200");
  demand(reply.type === "text/html", "expected text/html");
  const head = reply.body.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? "";
  const titles = [...head.matchAll(/<title\b[^>]*>([^<]*)<\/title\s*>/gi)];
  demand(titles.length === 1 && decode(titles[0][1]).trim() === publicPages[path].title, "wrong or duplicate route title");
  const canonicals = [...head.matchAll(/<link\b[^>]*>/gi)].map(m => attributes(m[0]))
    .filter(a => a.rel?.toLowerCase().split(/\s+/).includes("canonical"));
  demand(canonicals.length === 1 && canonicals[0].href === canonicalUrl(path), "wrong or duplicate canonical");
}
function checkRobots(reply: Reply) {
  demand(reply.status === 200 && reply.type === "text/plain", "robots must be HTTP 200 text/plain");
  demand(!/<(?:html|!doctype)/i.test(reply.body), "robots contains HTML");
  demand(/^\s*User-agent\s*:/im.test(reply.body), "robots lacks User-agent");
  const maps = [...reply.body.matchAll(/^\s*Sitemap:\s*(\S+)\s*$/gim)].map(m => m[1]);
  demand(maps.includes(`${SEO_ORIGIN}/sitemap.xml`), "robots lacks canonical sitemap");
}
function checkSitemap(reply: Reply) {
  demand(reply.status === 200 && ["application/xml", "text/xml"].includes(reply.type), "sitemap must be HTTP 200 XML");
  // Accept only the public urlset format, not HTML, an index, a DTD or external entities.
  const xml = reply.body.replace(/^\s*<\?xml[^?]*\?>/, "").trim();
  demand(/^<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["'][^>]*>[\s\S]*<\/urlset>$/.test(xml)
    && !/<!|<html/i.test(xml), "invalid sitemap urlset");
  const entryPattern = /<url>\s*<loc>([^<]+)<\/loc>(?:\s*(?:<lastmod>[^<]*<\/lastmod>|<changefreq>[^<]*<\/changefreq>|<priority>[^<]*<\/priority>))*\s*<\/url>/g;
  const entries = [...xml.matchAll(entryPattern)];
  const remainder = xml.replace(/^<urlset\b[^>]*>/, "").replace(/<\/urlset>$/, "")
    .replace(entryPattern, "").trim();
  demand(!remainder, "invalid sitemap entries");
  const urls = entries.map(m => decode(m[1]));
  const expected = Object.keys(publicPages).map(canonicalUrl);
  demand(urls.length === expected.length && new Set(urls).size === urls.length
    && expected.every(url => urls.includes(url)), "sitemap URLs differ from public route registry");
  // Never request URLs discovered in the response.
}

function safeNetworkError(error: unknown): string {
  const code = (error as NodeJS.ErrnoException)?.code ?? "";
  if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO_VERIFY|DEPTH_ZERO/.test(code)) return "TLS certificate/handshake failed";
  if (["TIMEOUT", "ETIMEDOUT"].includes(code)) return "request timed out";
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) return "DNS lookup failed";
  if (code === "BODY_LIMIT") return "response exceeded 2 MiB limit";
  return "network request failed";
}

export async function runSmoke(transport: Transport = requestPublic): Promise<Result[]> {
  const results: Result[] = [];
  async function probe(label: string, origin: string, target: string, validate: (r: Reply) => void) {
    try {
      let reply: Reply;
      try { reply = await transport(new URL(target, origin)); }
      catch (error) { throw new Error(safeNetworkError(error)); }
      validate(reply);
      results.push({ label, ok: true, detail: "OK" });
    } catch (error) {
      results.push({ label, ok: false, detail: (error as Error).message });
    }
  }
  for (const path of REQUIRED) {
    demand(Object.hasOwn(publicPages, path), "required campaign route missing from registry");
  }
  const targets = [...Object.keys(publicPages).map(path => path + QUERY), "/robots.txt", "/sitemap.xml", MISSING];
  // Four bounded workers; each origin is sequential. All requests are fixed public GETs.
  await Promise.all(["https://quoteus.ca", "https://www.quoteus.ca", "http://quoteus.ca", "http://www.quoteus.ca"].map(async origin => {
    for (const target of targets) {
      const path = target.split("?")[0];
      await probe(`${origin}${path}`, origin, target, reply => {
        if (origin !== SEO_ORIGIN) {
          demand([301, 308].includes(reply.status), "expected permanent redirect (301/308)");
          let destination: URL;
          try { destination = new URL(reply.location ?? "", origin + target); }
          catch { throw new Error("invalid redirect location"); }
          demand(destination.href === SEO_ORIGIN + target, "redirect must go directly to HTTPS apex and preserve path/query");
        } else if (path === "/robots.txt") checkRobots(reply);
        else if (path === "/sitemap.xml") checkSitemap(reply);
        else if (path === MISSING) demand(reply.status === 404, "missing page must return HTTP 404, not redirect or soft 404");
        else checkHtml(reply, path);
      });
    }
  }));
  return results.sort((a, b) => a.label.localeCompare(b.label));
}

export function formatReport(results: Result[]): string {
  const failures = results.filter(r => !r.ok);
  const groups = new Map<string, string[]>();
  for (const result of failures) {
    const url = new URL(result.label);
    const key = `${url.origin}: ${result.detail}`;
    groups.set(key, [...(groups.get(key) ?? []), url.pathname]);
  }
  return [`Public hosts: ${results.length - failures.length}/${results.length} checks passed; ${failures.length} failed.`,
    ...[...groups].map(([key, paths]) => `FAIL ${key} (${paths.length} checks: ${paths.slice(0, 4).join(", ")}${paths.length > 4 ? ", …" : ""})`),
    "Read-only GETs; no redirects followed, cookies stored, forms submitted, or DNS changed."].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length > 2) {
    console.error("Usage: npm run smoke:public (fixed public hosts; no URL or TLS overrides)");
    process.exitCode = 2;
  } else {
    runSmoke().then(results => {
      console.log(formatReport(results));
      process.exitCode = results.every(r => r.ok) ? 0 : 1;
    }).catch(() => { console.error("Smoke-check configuration failed."); process.exitCode = 2; });
  }
}
