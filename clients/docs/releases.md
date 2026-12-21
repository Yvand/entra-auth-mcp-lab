# Release both Forge World clients

Each release contains two **configuration templates**, not install-ready apps. Users download either [Forge World - Chat](../declarative-agent/README.md) or [Forge World - Cowork](../cowork-plugin/README.md) and configure its endpoint and OAuth settings.

From the repository root, tag the commit containing both ready-to-ship clients:

```bash
git tag releases/clients/v1.2.3
git push origin refs/tags/releases/clients/v1.2.3
```

Choose an unused `releases/clients/vX.Y.Z` tag with no leading zeros, prerelease, or build suffix. The [release workflow](../../.github/workflows/release-clients.yml) runs both client suites and stamps the same version into both ZIP manifests, without changing source versions or deploying the server.

Before publishing the draft, confirm it contains:

| Client | Draft asset |
| --- | --- |
| Chat | `forge-world-mcp-declarative-agent-template-<version>.zip` |
| Cowork | `forge-world-mcp-cowork-plugin-template-<version>.zip` |

Check that both ZIPs show the intended version and retain their connection placeholders. For a local rehearsal, run `npm ci`, `npm test`, and `npm run package -- --tag releases/clients/v1.2.3` from each client directory. The ZIPs appear in each client's `build/` directory. Packaging downloads the [pinned Microsoft schemas](../schema/README.md); no tag push, tenant, or credentials are needed.
