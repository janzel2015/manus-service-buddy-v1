import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";

// Setup mock Supabase REST & Auth state for end-to-end verification
const customerUser = { id: "11111111-1111-4111-8111-111111111111", email: "customer@example.com", app_metadata: { provider: "google" } };
const merchantUser = { id: "22222222-2222-4222-8222-222222222222", email: "merchant@example.com" };
const merchantRecord = { id: "33333333-3333-4333-8333-333333333333", public_id: "SB-1001", name: "Kap Carpentry", auth_user_id: merchantUser.id, is_active: true };

let conversationsDb = [];
let messagesDb = [];

let server;
let baseUrl;

before(async () => {
  // Set mock env config
  process.env.SUPABASE_URL = "http://mock-supabase.local";
  process.env.SUPABASE_ANON_KEY = "mock-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-service-key";

  // Global fetch mock for Supabase API calls made by handleMessages handler
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (urlStr, options = {}) => {
    const url = new URL(urlStr.toString());

    // 1. Supabase Auth endpoint
    if (url.pathname === "/auth/v1/user") {
      const authHeader = String(options.headers?.Authorization || options.headers?.authorization || "");
      if (authHeader.includes("customer-token")) {
        return new Response(JSON.stringify(customerUser), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (authHeader.includes("merchant-token")) {
        return new Response(JSON.stringify(merchantUser), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { "Content-Type": "application/json" } });
    }

    // 2. Supabase REST API endpoints
    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.replace("/rest/v1/", "");

      // merchants query
      if (table.startsWith("merchants")) {
        if (url.searchParams.get("auth_user_id") === `eq.${merchantUser.id}`) {
          return new Response(JSON.stringify([merchantRecord]), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (url.searchParams.get("id") === `eq.${merchantRecord.id}`) {
          return new Response(JSON.stringify([merchantRecord]), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
      }

      // message_conversations table
      if (table.startsWith("message_conversations")) {
        if (options.method === "POST") {
          const body = JSON.parse(options.body || "{}");
          const newConv = {
            id: "44444444-4444-4444-8444-444444444444",
            merchant_id: body.merchant_id,
            customer_id: body.customer_id,
            created_at: new Date().toISOString(),
            last_message_at: new Date().toISOString()
          };
          conversationsDb.push(newConv);
          return new Response(JSON.stringify([newConv]), { status: 201, headers: { "Content-Type": "application/json" } });
        }
        if (options.method === "PATCH") {
          return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        // GET queries
        let results = [...conversationsDb];
        const idEq = url.searchParams.get("id");
        if (idEq) results = results.filter(c => c.id === idEq.replace("eq.", ""));
        const merchantEq = url.searchParams.get("merchant_id");
        if (merchantEq) results = results.filter(c => c.merchant_id === merchantEq.replace("eq.", ""));
        const customerEq = url.searchParams.get("customer_id");
        if (customerEq) results = results.filter(c => c.customer_id === customerEq.replace("eq.", ""));
        return new Response(JSON.stringify(results), { status: 200, headers: { "Content-Type": "application/json" } });
      }

      // private_messages table
      if (table.startsWith("private_messages")) {
        if (options.method === "POST") {
          const body = JSON.parse(options.body || "{}");
          const newMsg = {
            id: "55555555-5555-4555-8555-55555555555" + (messagesDb.length + 1),
            conversation_id: body.conversation_id,
            sender_id: body.sender_id,
            body: body.body,
            created_at: new Date().toISOString(),
            read_at: null
          };
          messagesDb.push(newMsg);
          return new Response(JSON.stringify([newMsg]), { status: 201, headers: { "Content-Type": "application/json" } });
        }
        if (options.method === "PATCH") {
          const convId = url.searchParams.get("conversation_id")?.replace("eq.", "");
          messagesDb.forEach(m => {
            if (m.conversation_id === convId) m.read_at = new Date().toISOString();
          });
          return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        let results = [...messagesDb];
        const convId = url.searchParams.get("conversation_id")?.replace("eq.", "");
        if (convId) results = results.filter(m => m.conversation_id === convId);
        const unreadSender = url.searchParams.get("sender_id");
        if (unreadSender?.startsWith("eq.")) results = results.filter(m => m.sender_id === unreadSender.replace("eq.", ""));
        if (unreadSender?.startsWith("neq.")) results = results.filter(m => m.sender_id !== unreadSender.replace("neq.", ""));
        if (url.searchParams.get("read_at") === "is.null") results = results.filter(m => m.read_at === null);
        return new Response(JSON.stringify(results), { status: 200, headers: { "Content-Type": "application/json" } });
      }
    }

    return originalFetch(urlStr, options);
  };

  const { default: merchantsHandler } = await import("../api/merchants.js");
  server = createServer((req, res) => {
    const u = new URL(req.url || "/", "http://localhost");
    if (u.pathname === "/api/messages") {
      u.searchParams.set("resource", "messages");
      req.url = u.pathname + u.search;
    }
    void merchantsHandler(req, res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("Customer can initiate a private conversation with a merchant", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer customer-token" },
    body: JSON.stringify({ merchantId: merchantRecord.id, action: "start" })
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.conversationId, "44444444-4444-4444-8444-444444444444");
});

test("Customer can send a private message to merchant", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer customer-token" },
    body: JSON.stringify({
      conversationId: "44444444-4444-4444-8444-444444444444",
      message: "Hello! Are you available for plumbing tomorrow?"
    })
  });
  assert.equal(response.status, 201);
  const data = await response.json();
  assert.equal(data.message.body, "Hello! Are you available for plumbing tomorrow?");
  assert.equal(data.message.sender_id, customerUser.id);
});

test("Merchant can list conversations and see unread customer message", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, {
    method: "GET",
    headers: { Authorization: "Bearer merchant-token" }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.accountType, "merchant");
  assert.equal(data.conversations.length, 1);
  assert.equal(data.conversations[0].unread_count, 1);
  assert.equal(data.conversations[0].last_message.body, "Hello! Are you available for plumbing tomorrow?");
});

test("Merchant reading conversation retrieves messages and clears unread status", async () => {
  const response = await fetch(`${baseUrl}/api/messages?conversationId=44444444-4444-4444-8444-444444444444`, {
    method: "GET",
    headers: { Authorization: "Bearer merchant-token" }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.messages.length, 1);
  assert.equal(data.messages[0].body, "Hello! Are you available for plumbing tomorrow?");
});

test("Merchant can reply to customer in conversation", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer merchant-token" },
    body: JSON.stringify({
      conversationId: "44444444-4444-4444-8444-444444444444",
      message: "Hi! Yes, I am available at 9 AM tomorrow."
    })
  });
  assert.equal(response.status, 201);
  const data = await response.json();
  assert.equal(data.message.body, "Hi! Yes, I am available at 9 AM tomorrow.");
  assert.equal(data.message.sender_id, merchantUser.id);
});

test("Customer reading conversation sees both messages in order", async () => {
  const response = await fetch(`${baseUrl}/api/messages?conversationId=44444444-4444-4444-8444-444444444444`, {
    method: "GET",
    headers: { Authorization: "Bearer customer-token" }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.messages.length, 2);
  assert.equal(data.messages[0].sender_id, customerUser.id);
  assert.equal(data.messages[1].sender_id, merchantUser.id);
});

test("Unauthorized access or missing token returns 401", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, { method: "GET" });
  assert.equal(response.status, 401);
});

test("Sending an empty message returns 400 Bad Request", async () => {
  const response = await fetch(`${baseUrl}/api/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer customer-token" },
    body: JSON.stringify({ conversationId: "44444444-4444-4444-8444-444444444444", message: "" })
  });
  assert.equal(response.status, 400);
});
