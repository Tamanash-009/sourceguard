/*
 * Minimal static server for the exported build.
 *
 * The app is a static export, so serving `out/` is all it needs. No framework
 * server, no API, no network calls out.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "out");
const port = Number(process.env.PORT ?? 4321);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

async function fileOrNull(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? path : null;
  } catch {
    return null;
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const base = join(root, safe);

  let file = await fileOrNull(base);
  if (!file && (pathname.endsWith("/") || !extname(pathname))) {
    file = (await fileOrNull(join(base, "index.html"))) ?? (await fileOrNull(`${base}.html`));
  }
  if (!file) {
    const notFound = (await fileOrNull(join(root, "404.html"))) ?? null;
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    response.end(notFound ? await readFile(notFound) : "Not found");
    return;
  }

  const body = await readFile(file);
  response.writeHead(200, {
    "content-type": MIME[extname(file)] ?? "application/octet-stream",
    "cache-control": "no-cache",
    "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
  });
  response.end(body);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`SourceGuard static build on http://127.0.0.1:${port}`);
});
