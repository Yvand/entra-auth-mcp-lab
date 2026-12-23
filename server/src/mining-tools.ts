import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const servitors = [
  { id: "S-01", name: "Clank", status: "ready" },
  { id: "S-02", name: "Click", status: "mining" },
  { id: "S-03", name: "Static", status: "flagged" },
] as const;

const fields = [
  { id: "A-01", name: "Rust Halo", ore: "iron", tonnesPerShift: 12 },
  { id: "A-02", name: "Ash Belt", ore: "nickel", tonnesPerShift: 8 },
] as const;

const servitorId = z.string().min(1).max(32).describe("Servitor ID from list_servitors");
const fieldId = z.string().min(1).max(32).describe("Field ID from inspect_mining_operation");
const readOnly = { readOnlyHint: true, openWorldHint: false };
const simulation = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

function reply(text: string, isError = false) {
  const content = [{ type: "text" as const, text }];
  return isError ? { content, isError } : { content };
}

export function registerMiningTools(server: McpServer): void {
  server.registerTool("inspect_mining_operation", {
    description: "Summarize the fictional mining operation and identify its asteroid fields.",
    inputSchema: {},
    annotations: readOnly,
  }, async () => reply(
    `Forge World mining is operational. Fields: ${fields.map(({ id, name }) => `${id} (${name})`).join(", ")}. The Fabricator-General demands more ore.`,
  ));

  server.registerTool("list_servitors", {
    description: "List mining servitors and their current fictional statuses.",
    inputSchema: {},
    annotations: readOnly,
  }, async () => reply(servitors.map(({ id, name, status }) => `${id}: ${name} (${status})`).join("\n")));

  server.registerTool("inspect_servitor", {
    description: "Look up a mining servitor by ID.",
    inputSchema: { servitorId },
    annotations: readOnly,
  }, async ({ servitorId }) => {
    const servitor = servitors.find(({ id }) => id === servitorId);
    return servitor
      ? reply(`${servitor.id}: ${servitor.name} is ${servitor.status}. The flesh is weak.`)
      : reply("Unknown servitor. Consult list_servitors.", true);
  });

  server.registerTool("scan_asteroid_field", {
    description: "Report the ore and yield of a known asteroid field.",
    inputSchema: { fieldId },
    annotations: readOnly,
  }, async ({ fieldId }) => {
    const field = fields.find(({ id }) => id === fieldId);
    return field
      ? reply(`${field.name}: ${field.ore}, ${field.tonnesPerShift} tonnes per shift. Praise the Omnissiah!`)
      : reply("Unknown asteroid field. Consult inspect_mining_operation.", true);
  });

  server.registerTool("assign_servitor", {
    description: "Simulate assigning a servitor to an asteroid field. Nothing is saved.",
    inputSchema: { servitorId, fieldId },
    annotations: simulation,
  }, async ({ servitorId, fieldId }) => {
    const servitor = servitors.find(({ id }) => id === servitorId);
    const field = fields.find(({ id }) => id === fieldId);
    if (!servitor || !field) return reply("Unknown servitor or asteroid field.", true);
    if (servitor.status === "flagged") return reply("Servitor flagged. The machine spirit is displeased.", true);
    return reply(`Simulation receipt: ${servitor.id} (${servitor.name}) assigned to ${field.name}. No assignment was saved.`);
  });

  server.registerTool("calculate_production_forecast", {
    description: "Estimate a field's ore output over a requested number of shifts.",
    inputSchema: { fieldId, shifts: z.number().int().min(1).max(30) },
    annotations: readOnly,
  }, async ({ fieldId, shifts }) => {
    const field = fields.find(({ id }) => id === fieldId);
    return field
      ? reply(`${field.name} forecast: ${field.tonnesPerShift * shifts} tonnes of ${field.ore} over ${shifts} shift(s).`)
      : reply("Unknown asteroid field. Consult inspect_mining_operation.", true);
  });
}

export function registerMagosTools(server: McpServer): void {
  server.registerTool("execute_heretek_servitor", {
    description: "Issue a fictional Skitarii disposition order for a flagged servitor. Nothing is saved.",
    inputSchema: { servitorId },
    annotations: simulation,
  }, async ({ servitorId }) => {
    const servitor = servitors.find(({ id }) => id === servitorId);
    return servitor?.status === "flagged"
      ? reply(`Simulation receipt: Skitarii order logged for ${servitor.id}. The machine spirit has stopped filing complaints.`)
      : reply("No flagged servitor with that ID. Consult list_servitors.", true);
  });

  server.registerTool("activate_waaagh_defense_protocol", {
    description: "Simulate the Forge World's defense response to an Ork WAAAGH. Nothing is saved.",
    inputSchema: {},
    annotations: simulation,
  }, async () => reply("Simulation receipt: WAAAGH defense protocol activated. The Orks have been asked to queue elsewhere. Praise the Omnissiah!"));
}
