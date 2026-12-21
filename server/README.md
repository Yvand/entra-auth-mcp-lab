# Forge World Sacred Cogitator

[Repository overview](../README.md) | [Cowork plugin](../clients/cowork-plugin/README.md) | [Declarative agent](../clients/declarative-agent/README.md)

A small TypeScript [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that validates Microsoft Entra **delegated access tokens** before running tools. It uses Express and stateless Streamable HTTP; clients send a bearer token on every `POST /mcp`.

## Tools and access

Every tool requires an Entra access token with the delegated `mcp.invoke` scope (or its configured replacement). The server uses the token's `roles` claim to decide which tools to list and run. **Magos** includes **Tech-Adept** access; no second assignment is needed. See [how to assign roles](docs/entra-app-registrations.md#assign-mining-roles).

| Minimum access | Tools |
| --- | --- |
| Valid scoped token, no role required | `whoami` (safe claims and recognized roles), `echo` |
| Tech-Adept | `inspect_mining_operation`, `list_servitors`, `inspect_servitor`, `scan_asteroid_field`, `assign_servitor`, `calculate_production_forecast` |
| Magos | `execute_heretek_servitor`, `activate_waaagh_defense_protocol` |

Mining tools use a small fictional catalog. Commands return simulation receipts without changing any later result.

## Recommended: deploy to Azure

**[Follow the Azure deployment walkthrough](docs/azure-deployment.md).** It creates the HTTPS server and Entra registrations with `azd up`. `CREATE_ENTRA_APP_REGISTRATIONS` defaults to `true`, so you do not need to register the API manually.

After deployment, choose the [Cowork plugin](../clients/cowork-plugin/README.md) or [Copilot Chat declarative agent](../clients/declarative-agent/README.md). Reuse the generated **Copilot Web client** (`Forge World MCP - Copilot Client - <environment>` by default), identified by `ENTRA_COPILOT_CLIENT_APP_ID`; manually create its secret and client-specific portal auth configs using [shared OAuth setup](../clients/docs/oauth-setup.md). No second Entra client registration is needed.

## Alternative setup paths

- **[Azure with existing registrations](docs/azure-existing-registrations.md):** explicitly set `CREATE_ENTRA_APP_REGISTRATIONS=false` and supply the tenant and API audience.
- **[Local development](docs/local-development.md):** run with Node.js or a local container, without azd.
- **[Manual API registration](docs/entra-app-registrations.md#manual-portal-setup):** for those alternative paths, not a prerequisite for the recommended Azure deployment.

## Reference and development

Run server npm, Docker, and azd commands from **`server/`**.

| Topic | Guide |
| --- | --- |
| IDs, scopes, registration permissions, client types | [Entra app registrations](docs/entra-app-registrations.md) |
| Offline tests and authenticated live checks | [Testing](docs/testing.md) |
| Configuration, endpoints, updates, troubleshooting, cleanup | [Operations](docs/operations.md) |
| Azure, Entra, and client naming conventions | [Project and deployment names](docs/operations.md#project-and-deployment-names) |

The API validates tokens; it does not sign users in, issue tokens, or handle OAuth callbacks. It needs no client secret, database, or MCP session state. App-only tokens cannot replace the required delegated scope.

### Code map

| Path | Responsibility |
| --- | --- |
| `src/config.ts` | Runtime configuration and tenant-derived issuer/JWKS URLs |
| `src/auth.ts` | Token verification, delegated-scope enforcement, safe identity and role mapping |
| `src/mcp-server.ts` | Diagnostics and request-scoped tool authorization |
| `src/mining-tools.ts` | Fictional catalog and stateless mining and Magos tools |
| `src/app.ts`, `src/index.ts` | HTTP endpoints, transport, startup |
| `test/` | Offline authentication, HTTP/MCP, and mocked cleanup-hook tests |
| `.env.example`, `Dockerfile` | Local configuration template and container build |
| `azure.yaml`, `infra/` | Azure deployment, automatic registrations, and ownership-checked cleanup |
