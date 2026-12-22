import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createServer, type Server } from "node:http";

let server: Server;
let baseUrl: string;

before(async () => {
  process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:65432/test?schema=public";
  process.env.JWT_SECRET ??= "test-secret-that-is-long-enough-for-jwt-signing";
  const { app } = await import("../server/src/index");
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

describe("required API contracts", () => {
  it("serves GET /api/health", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });

  it("does not allow signup to choose an admin role", async () => {
    const response = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "fan@example.com", password: "password123", name: "Example Fan", role: "admin" }),
    });
    assert.equal(response.status, 400);
  });

  it("validates since on GET /api/matches/:id/balls", async () => {
    const response = await fetch(`${baseUrl}/api/matches/demo/balls?since=invalid`);
    assert.equal(response.status, 400);
  });

  it("requires admin authentication on POST /api/matches/:id/simulate", async () => {
    const response = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ runs: 4 }),
    });
    assert.equal(response.status, 401);
  });
});
