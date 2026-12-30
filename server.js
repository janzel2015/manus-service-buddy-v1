import { createServer } from "node:http";
import { access, readFile, stat } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { handleMarketingRequest } from "./lib/marketing.js";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

async function staticRoot() {
  const dist = path.join(projectRoot, "dist");
  try {
    await access(path.join(dist, "index.html"), fsConstants.R_OK);
    return dist;
  } catch {
    return projectRoot;
  }
}

function sendText(res, status, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

export function createAppServer(options = {}) {
  const rootPromise = options.root ? Promise.resolve(options.root) : staticRoot();
  const providers = options.providers;
  return createServer(async (req, res) => {
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    const apiPaths = {
      "/api/marketing/caption": "caption",
      "/api/marketing/poster": "poster",
      "/api/marketing/video": "video",
      "/api/marketing/suggest": "suggest"
    };
    if (apiPaths[pathname]) {
      await handleMarketingRequest(req, res, apiPaths[pathname], providers);
      return;
    }
    if (pathname === "/api/messages" || pathname === "/api/merchants") {
      if (pathname === "/api/messages") {
        const u = new URL(req.url || "/", "http://localhost");
        u.searchParams.set("resource", "messages");
        req.url = u.pathname + u.search;
      }
      const { default: merchantsHandler } = await import("./api/merchants.js");
      await merchantsHandler(req, res);
      return;
    }
    if (pathname === "/_app/health") {
      return sendText(res, 200, JSON.stringify({ ok: true }), "application/json; charset=utf-8");
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return sendText(res, 405, "Method not allowed");
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      return sendText(res, 400, "Bad request");
    }
    const safePath = decodedPath === "/" ? "/index.html" : decodedPath;
    if (safePath.split("/").some((segment) => segment.startsWith("."))) return sendText(res, 404, "Not found");

    const root = await rootPromise;
    const filePath = path.resolve(root, `.${safePath}`);
    if (filePath !== root && !filePath.startsWith(`${path.resolve(root)}${path.sep}`)) return sendText(res, 404, "Not found");
    try {
      const fileStat = await stat(filePath);
      if (!fileStat.isFile()) return sendText(res, 404, "Not found");
      const contentType = contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": contentType,
        "Content-Length": String(fileStat.size),
        "Cache-Control": path.basename(filePath) === "index.html" ? "no-cache" : "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      });
      if (req.method === "HEAD") return res.end();
      return res.end(await readFile(filePath));
    } catch {
      return sendText(res, 404, "Not found");
    }
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer();
  server.requestTimeout = 120_000;
  server.headersTimeout = 125_000;
  server.listen(port, "0.0.0.0", () => console.log(`Kap dashboard server listening on ${port}`));
}
