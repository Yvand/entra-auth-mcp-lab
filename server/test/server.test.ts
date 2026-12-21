import { describe, expect, it, beforeAll, afterAll } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  SignJWT,
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  jwtVerify,
} from "jose";
import { createApp } from "../src/app.js";
import type { JwtVerifier } from "../src/auth.js";
import { loadConfig } from "../src/config.js";

const config = loadConfig({
  ENTRA_TENANT_ID: "tenant-id",
  ENTRA_AUDIENCE: "client-id",
  MCP_REQUIRED_SCOPE: "mcp.invoke",
  PUBLIC_BASE_URL: "http://mcp.test",
} as NodeJS.ProcessEnv);

let httpServer: Server;
let baseUrl: string;
let sign: (claims: Record<string, unknown>) => Promise<string>;

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwks = createLocalJWKSet({
    keys: [{ ...(await exportJWK(publicKey)), alg: "RS256", kid: "test-key" }],
  });

  sign = (claims) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer(config.issuer)
      .setAudience(config.audiences[0]!)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

  const verify: JwtVerifier = async (token) => {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: config.issuer,
      audience: config.audiences,
      algorithms: ["RS256"],
    });
    return payload;
  };

  httpServer = createApp(config, verify).listen(0, "127.0.0.1");
  await new Promise((resolve) => httpServer.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => httpServer.close(resolve));
});

async function mcpRequest(body: unknown, token?: string): Promise<Response> {
  return fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

const initializeRequest = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test-client", version: "1.0.0" },
  },
};

function toolCall(name: string, args: Record<string, unknown> = {}) {
  return {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name, arguments: args },
  };
}

describe("unauthenticated access", () => {
  it("rejects requests without a token and advertises the resource metadata", async () => {
    const response = await mcpRequest(initializeRequest);
    expect(response.status).toBe(401);
    const challenge = response.headers.get("www-authenticate") ?? "";
    expect(challenge).toContain('error="invalid_request"');
    expect(challenge).toContain(
      'resource_metadata="http://mcp.test/.well-known/oauth-protected-resource"',
    );
  });

  it("rejects a garbage token with 401 invalid_token", async () => {
    const response = await mcpRequest(initializeRequest, "not-a-jwt");
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain(
      'error="invalid_token"',
    );
  });

  it("rejects a role-bearing token missing mcp.invoke with 403", async () => {
    const token = await sign({ sub: "sub-1", roles: ["Magos"] });
    const response = await mcpRequest(toolCall("activate_waaagh_defense_protocol"), token);
    expect(response.status).toBe(403);
    const challenge = response.headers.get("www-authenticate");
    expect(challenge).toContain('error="insufficient_scope"');
    expect(challenge).toContain('scope="mcp.invoke"');
  });
});

describe("public endpoints", () => {
  it("serves health without a token", async () => {
    const response = await fetch(`${baseUrl}/healthz`);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      status: "ok",
      server: "Forge World Sacred Cogitator",
    });
  });

  it("serves protected-resource metadata", async () => {
    const response = await fetch(
      `${baseUrl}/.well-known/oauth-protected-resource`,
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      resource: "http://mcp.test",
      scopes_supported: ["client-id/mcp.invoke"],
    });
  });

  it("rejects GET on the MCP endpoint", async () => {
    const response = await fetch(`${baseUrl}/mcp`);
    expect(response.status).toBe(405);
  });

  it("returns a JSON-RPC parse error for malformed authenticated bodies", async () => {
    const token = await sign({ sub: "sub-1", scp: "mcp.invoke" });
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${token}`,
      },
      body: "{not json",
    });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32700 },
    });
  });
});

describe("authenticated stateless MCP", () => {
  it("initializes and returns safe identity claims from whoami", async () => {
    const token = await sign({
      sub: "sub-1",
      oid: "oid-1",
      tid: "tenant-id",
      azp: "client-id",
      preferred_username: "user@contoso.com",
      name: "Test User",
      scp: "mcp.invoke",
      roles: ["Tech-Adept", "unknown"],
    });

    const initResponse = await mcpRequest(initializeRequest, token);
    expect(initResponse.status).toBe(200);
    await expect(initResponse.json()).resolves.toMatchObject({
      result: { serverInfo: { name: "Forge World Sacred Cogitator" } },
    });

    const callResponse = await mcpRequest(toolCall("whoami"), token);
    const called = (await callResponse.json()) as {
      result: { structuredContent: Record<string, unknown> };
    };
    expect(called.result.structuredContent).toMatchObject({
      subject: "sub-1",
      objectId: "oid-1",
      tenantId: "tenant-id",
      clientId: "client-id",
      username: "user@contoso.com",
      scopes: ["mcp.invoke"],
      roles: ["Tech-Adept"],
    });
  });

  const diagnostics = ["echo", "whoami"];
  const mining = [
    "inspect_mining_operation", "list_servitors", "inspect_servitor",
    "scan_asteroid_field", "assign_servitor", "calculate_production_forecast",
  ];
  const magos = ["execute_heretek_servitor", "activate_waaagh_defense_protocol"];

  it.each([
    { roles: undefined, allowed: [], denied: [...mining, ...magos] },
    { roles: "Magos", allowed: [], denied: [...mining, ...magos] },
    { roles: ["Magos", 1], allowed: [], denied: [...mining, ...magos] },
    { roles: ["magos"], allowed: [], denied: [...mining, ...magos] },
    { roles: ["Tech-Adept"], allowed: mining, denied: magos },
    { roles: ["Magos"], allowed: [...mining, ...magos], denied: [] },
  ])("filters discovery and direct calls for roles $roles", async ({ roles, allowed, denied }) => {
    const token = await sign({ sub: "sub-1", scp: "mcp.invoke", roles });
    const listed = await mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }, token);
    const { result } = await listed.json() as { result: { tools: { name: string }[] } };
    expect(result.tools.map(({ name }) => name).sort()).toEqual([...diagnostics, ...allowed].sort());
    const call = (name: string, args?: Record<string, unknown>) =>
      mcpRequest(toolCall(name, args), token).then((response) => response.json());
    await expect(call("echo", { message: "hello" })).resolves.toMatchObject({
      result: { content: [{ text: "sub-1: hello" }] },
    });
    for (const name of denied) {
      await expect(call(name)).resolves.toMatchObject({
        result: { isError: true, content: [{ text: expect.stringContaining(`Tool ${name} not found`) }] },
      });
    }
    if (allowed.some((name) => name === "assign_servitor")) {
      await expect(call("assign_servitor", { servitorId: "S-01", fieldId: "A-01" }))
        .resolves.toMatchObject({ result: { content: [{ text: expect.stringContaining("assigned to Rust Halo") }] } });
      await expect(call("inspect_servitor", { servitorId: "S-01" }))
        .resolves.toMatchObject({ result: { content: [{ text: expect.stringContaining("Clank is ready") }] } });
      await expect(call("calculate_production_forecast", { fieldId: "A-01", shifts: 3 }))
        .resolves.toMatchObject({ result: { content: [{ text: expect.stringContaining("36 tonnes") }] } });
    }
    if (allowed.some((name) => name === "activate_waaagh_defense_protocol")) {
      await expect(call("activate_waaagh_defense_protocol")).resolves.toMatchObject({
        result: { content: [{ text: expect.stringContaining("Simulation receipt") }] },
      });
    }
  });
});
