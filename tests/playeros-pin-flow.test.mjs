import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
process.env.SUPABASE_SECRET_KEY = "test-server-secret-key";
process.env.PLAYEROS_PIN_PEPPER = "test-only-pepper-that-is-not-used-outside-this-file";
process.env.PLAYEROS_PIN_PILOT_CODES = "47";

const operator = { auth_user_id: "00000000-0000-4000-8000-000000000047", codigo: "47", activo: true };
const authUser = { id: operator.auth_user_id, email: "player47@example.test", user_metadata: {} };
let authPassword = "old-password";
let pinAccess = null;
let setupToken = null;
let tokenSequence = 0;
const sessions = new Map();

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
}

function readBody(init) {
  if (!init?.body) return {};
  return typeof init.body === "string" ? JSON.parse(init.body) : {};
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  const method = (init.method || (typeof input === "string" ? "GET" : input.method) || "GET").toUpperCase();
  const headers = new Headers(init.headers || (typeof input === "string" ? undefined : input.headers));
  const body = readBody(init);

  if (url.pathname === `/auth/v1/admin/users/${operator.auth_user_id}` && method === "GET") {
    return jsonResponse({ user: authUser });
  }
  if (url.pathname === `/auth/v1/admin/users/${operator.auth_user_id}` && method === "PUT") {
    authPassword = body.password;
    return jsonResponse({ user: authUser });
  }
  if (url.pathname === `/auth/v1/admin/users/${operator.auth_user_id}` && method === "PATCH") {
    authPassword = body.password;
    return jsonResponse({ user: authUser });
  }
  if (url.pathname === "/auth/v1/token" && method === "POST") {
    if (body.email !== authUser.email || body.password !== authPassword) {
      return jsonResponse({ code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
    }
    tokenSequence += 1;
    const accessToken = `access-${tokenSequence}`;
    const refreshToken = `refresh-${tokenSequence}`;
    sessions.set(accessToken, authUser);
    return jsonResponse({ access_token: accessToken, refresh_token: refreshToken, token_type: "bearer", expires_in: 3600, user: authUser });
  }
  if (url.pathname === "/auth/v1/user" && method === "GET") {
    const token = headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const user = sessions.get(token);
    return user ? jsonResponse(user) : jsonResponse({ message: "invalid token" }, 401);
  }

  if (url.pathname === "/rest/v1/rpc/reserve_playeros_pin_attempt" && method === "POST") return jsonResponse(true);
  if (url.pathname === "/rest/v1/rpc/clear_playeros_pin_attempts" && method === "POST") return new Response(null, { status: 204 });
  if (url.pathname === "/rest/v1/rpc/claim_playeros_pin_setup" && method === "POST") {
    if (pinAccess?.configured) return jsonResponse(false);
    const now = new Date().toISOString();
    setupToken = body.p_setup_token;
    pinAccess = { auth_user_id: body.p_auth_user_id, configured: false, setup_token: setupToken, setup_started_at: now, updated_at: now };
    return jsonResponse(true);
  }

  if (url.pathname === "/rest/v1/operarios" && method === "GET") {
    const filter = url.searchParams.get("codigo") || url.searchParams.get("auth_user_id") || "";
    if (filter === "eq.47" || filter === `eq.${operator.auth_user_id}`) return jsonResponse(operator);
    return jsonResponse({ code: "PGRST116", details: "The result contains 0 rows", message: "JSON object requested, multiple (or no) rows returned" }, 406);
  }

  if (url.pathname === "/rest/v1/playeros_pin_access" && method === "GET") {
    if (pinAccess && url.searchParams.get("auth_user_id") === `eq.${operator.auth_user_id}`) return jsonResponse(pinAccess);
    return jsonResponse({});
  }
  if (url.pathname === "/rest/v1/playeros_pin_access" && method === "PATCH") {
    const tokenFilter = url.searchParams.get("setup_token");
    if (!pinAccess || tokenFilter !== `eq.${setupToken}`) return jsonResponse([]);
    pinAccess = { ...pinAccess, ...body };
    return jsonResponse(pinAccess);
  }

  return jsonResponse({ message: `Unhandled test request: ${method} ${url.pathname}` }, 404);
};

const { POST: enroll } = await import("../app/api/playeros/pin/enroll/route.ts");
const { POST: login } = await import("../app/api/playeros/pin/login/route.ts");
const { POST: change } = await import("../app/api/playeros/pin/change/route.ts");

function post(path, body, accessToken) {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      "x-nf-client-connection-ip": "192.0.2.47",
    },
    body: JSON.stringify(body),
  });
}

test("pilot 47 enrolls, signs in, changes PIN, and rejects the old PIN", async () => {
  try {
    const enrollmentResponse = await enroll(post("/api/playeros/pin/enroll", {
      codigo: "47",
      currentPassword: "old-password",
      pin: "0047",
      repeatPin: "0047",
    }));
    assert.equal(enrollmentResponse.status, 200);
    const enrolled = await enrollmentResponse.json();
    assert.ok(enrolled.session.access_token);
    assert.ok(enrolled.session.refresh_token);
    assert.equal(pinAccess.configured, true);
    assert.notEqual(authPassword, "old-password");

    const wrongPinResponse = await login(post("/api/playeros/pin/login", { codigo: "47", pin: "9999" }));
    assert.equal(wrongPinResponse.status, 401);

    const loginResponse = await login(post("/api/playeros/pin/login", { codigo: "47", pin: "0047" }));
    assert.equal(loginResponse.status, 200);
    const loggedIn = await loginResponse.json();
    assert.ok(loggedIn.session.access_token);

    const changeResponse = await change(post("/api/playeros/pin/change", {
      currentPin: "0047",
      newPin: "7351",
      repeatPin: "7351",
    }, loggedIn.session.access_token));
    assert.equal(changeResponse.status, 200);
    const changed = await changeResponse.json();
    assert.ok(changed.session.access_token);

    const oldPinResponse = await login(post("/api/playeros/pin/login", { codigo: "47", pin: "0047" }));
    assert.equal(oldPinResponse.status, 401);
    const newPinResponse = await login(post("/api/playeros/pin/login", { codigo: "47", pin: "7351" }));
    assert.equal(newPinResponse.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
