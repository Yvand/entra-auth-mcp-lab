# Forge World MCP

> The Emperor protects. Entra authenticates.
> The Omnissiah authorizes.

A fictional asteroid mine and a learning lab for Microsoft Entra authorization. Both Microsoft 365 Copilot clients connect to the **Forge World Sacred Cogitator**, a stateless MCP server. Any caller with a valid delegated token can run `whoami` and `echo`; assigned **Tech-Adept** and **Magos** roles unlock [mining tools](server/README.md#tools-and-access).

## Recommended setup

1. **[Deploy the server to Azure](server/docs/azure-deployment.md).** `azd up` deploys the HTTPS endpoint and creates the API and shared Copilot Web-client registrations.
2. **[Assign a role](server/docs/entra-app-registrations.md#assign-mining-roles)** if you want to try the mining tools. You can test sign-in and echo without a role.
3. **Choose a client below.** Each [GitHub Release](https://github.com/Yvand/forge-world-mcp/releases) contains both template ZIPs. Download the one you want, complete [OAuth setup](clients/docs/oauth-setup.md), and configure the template with standard ZIP tools.

| Experience | Recommended client guide |
| --- | --- |
| Forge World - Chat | [Configure the Copilot Chat declarative agent](clients/declarative-agent/README.md) |
| Forge World - Cowork | [Configure the Copilot Cowork plugin](clients/cowork-plugin/README.md) |

**Release ZIPs are configuration templates, not install-ready apps.** They include no server or OAuth credentials. Download users need no clone, Node.js, npm, or ATK; developers can use the separate source workflows.

Both clients reuse `ENTRA_COPILOT_CLIENT_APP_ID` (`Forge World MCP - Copilot Client - <environment>` by default), with client-specific auth configs.

## Other approaches and reference

| Goal | Guide |
| --- | --- |
| Deploy with existing Entra registrations | [Alternative Azure setup](server/docs/azure-existing-registrations.md) |
| Run or develop the server locally | [Local development](server/docs/local-development.md) |
| Understand the server, tools, or tests | [Server overview](server/README.md) |
| Build the Cowork plugin from source | [Cowork source packaging](clients/cowork-plugin/docs/from-source.md) |
| Develop the Chat agent with Agents Toolkit | [Chat source workflow](clients/declarative-agent/docs/from-source.md) |
| Publish both client templates | [Shared release guide](clients/docs/releases.md) |
