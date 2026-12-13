import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { handleMarketingRequest } from "../lib/marketing.js";

const providers = {
  caption: async () => ({ caption: "Friendly service. #LocalBusiness" }),
  poster: async () => ({ imageDataUrl: "data:image/png;base64,aW1hZ2U=" }),
  video: async () => Buffer.from("mock-video-bytes"),
  suggest: async ({ service, business, format }) => ({ suggestions: [{ label: "Test suggestion", prompt: business + " " + service + " campaign" }], source: "test", format }),
  videoStart: async ({ service, business }) => ({ requestId: "mock-started-job", service, business }),
  videoStatus: async ({ requestId }) => ({ status: "pending", requestId })
};

let server;
let baseUrl;

before(async () => {
  server = createServer((req, res) => {
    const action = req.url.split("/").at(-1);
    void handleMarketingRequest(req, res, action, providers);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

const jsonHeaders = () => ({ "Content-Type": "application/json", Origin: baseUrl });
const basePayload = { service: "Carpentry", prompt: "Friendly local service campaign" };

test("poster endpoint returns provider image JSON", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/poster`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify(basePayload) });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).imageDataUrl, "data:image/png;base64,aW1hZ2U=");
});

test("cross-origin requests are rejected", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/caption`, { method: "POST", headers: { ...jsonHeaders(), Origin: "https://untrusted.example" }, body: JSON.stringify(basePayload) });
  assert.equal(response.status, 403);
});

test("video requires a valid poster image", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/video`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ ...basePayload, imageDataUrl: "data:text/html;base64,SGVsbG8=" }) });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /PNG, JPEG, or WebP/);
});

test("video endpoint returns MP4 bytes with no-store caching", async () => {
  const imageDataUrl = `data:image/png;base64,${Buffer.from("image").toString("base64")}`;
  const response = await fetch(`${baseUrl}/api/marketing/video`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ ...basePayload, imageDataUrl }) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "video/mp4");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from("mock-video-bytes"));
});

test("prompts are bounded", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/caption`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ ...basePayload, prompt: "x".repeat(2401) }) });
  assert.equal(response.status, 400);
});


test("video-suggest route uses the video suggestion format", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/video-suggest`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ ...basePayload, business: "Kap Carpentry" }) });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.format, "video");
});

test("video-status route returns a pending job state", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/video-status`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ requestId: "mock-job-123" }) });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "pending");
});


test("video-start route returns a job ID without waiting for rendering", async () => {
  const response = await fetch(`${baseUrl}/api/marketing/video-start`, { method: "POST", headers: jsonHeaders(), body: JSON.stringify({ ...basePayload, imageDataUrl: `data:image/png;base64,${Buffer.from("image").toString("base64")}` }) });
  assert.equal(response.status, 202);
  assert.equal((await response.json()).requestId, "mock-started-job");
});
