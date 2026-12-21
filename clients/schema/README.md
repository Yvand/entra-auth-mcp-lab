# Microsoft manifest schemas

The client packagers fetch official versioned schemas from Microsoft at build
time. Both use the [unified app manifest v1.31 schema](https://developer.microsoft.com/json-schemas/teams/v1.31/MicrosoftTeams.schema.json).
Chat also uses [declarative agent v1.9](https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.9/schema.json)
and [MCP plugin v2.4](https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json).

To upgrade a schema, update its pin in [`schemas.mjs`](schemas.mjs) and the
matching manifest fields, then rerun the affected client suites. Packaging
requires access to `developer.microsoft.com`, not a tenant or a running MCP
server. It fails if the pinned schema cannot be downloaded.
