import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { APP_ROLES, type TokenIdentity } from "./auth.js";
import { registerMagosTools, registerMiningTools } from "./mining-tools.js";

export const SERVER_NAME = "Forge World Sacred Cogitator";
export const SERVER_VERSION = "1.0.0";

/**
 * Builds a fresh MCP server bound to the identity of the caller whose access
 * token was validated for this request.
 */
export function createMcpServer(identity: TokenIdentity): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        "Simulate asteroid mining. Tools require a scoped Microsoft Entra ID access token; mining commands require an assigned app role.",
    },
  );

  server.registerTool(
    "whoami",
    {
      title: "Who am I",
      description:
        "Returns the safe identity claims from the validated Entra ID access token.",
      inputSchema: {},
      outputSchema: {
        subject: z.string(),
        objectId: z.string().optional(),
        tenantId: z.string().optional(),
        clientId: z.string().optional(),
        username: z.string().optional(),
        name: z.string().optional(),
        scopes: z.array(z.string()),
        roles: z.array(z.enum(APP_ROLES)),
        issuer: z.string(),
        audience: z.string(),
        issuedAt: z.number().optional(),
        expiresAt: z.number().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => ({
      content: [
        { type: "text" as const, text: JSON.stringify(identity, null, 2) },
      ],
      structuredContent: identity as unknown as Record<string, unknown>,
    }),
  );

  server.registerTool(
    "echo",
    {
      title: "Echo",
      description: "Echoes a message back, prefixed with the caller's subject.",
      inputSchema: { message: z.string().min(1).max(4000) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ message }) => ({
      content: [
        { type: "text" as const, text: `${identity.subject}: ${message}` },
      ],
    }),
  );

  const isMagos = identity.roles.includes("Magos");
  if (isMagos || identity.roles.includes("Tech-Adept")) registerMiningTools(server);
  if (isMagos) registerMagosTools(server);

  return server;
}
