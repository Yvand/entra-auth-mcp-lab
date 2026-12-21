const microsoftSchemas = "https://developer.microsoft.com/json-schemas";

export const appSchemaUrl = `${microsoftSchemas}/teams/v1.31/MicrosoftTeams.schema.json`;
export const agentSchemaUrl = `${microsoftSchemas}/copilot/declarative-agent/v1.9/schema.json`;
export const pluginSchemaUrl = `${microsoftSchemas}/copilot/plugin/v2.4/schema.json`;

export async function fetchSchema(url) {
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    throw new Error(`Could not load Microsoft schema ${url}: ${error.message}`, { cause: error });
  }
}
