import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const bashHook = "infra/hooks/preprovision-copilot-ingress.sh";
const powerShellHook = "infra/hooks/preprovision-copilot-ingress.ps1";

const runners = [
  {
    name: "Bash",
    available: spawnSync("jq", ["--version"]).status === 0,
    command: "bash",
    args: [
      "-c",
      `curl() { printf '%s' "$FEED"; return "$FETCH_EXIT"; }
       azd() { printf '%s' "$*"; }
       source "$0"`,
      bashHook,
    ],
  },
  {
    name: "PowerShell",
    available: spawnSync("pwsh", ["-NoProfile", "-Command", "exit 0"]).status === 0,
    command: "pwsh",
    args: [
      "-NoProfile",
      "-Command",
      `function Invoke-WebRequest {
         if ($env:FETCH_EXIT -ne '0') { throw 'Download failed' }
         @{ Content = $env:FEED }
       }
       function azd { $global:LASTEXITCODE = 0; $args -join ' ' }
       & ./${powerShellHook}
       exit $LASTEXITCODE`,
    ],
  },
];

describe.each(runners)("$name Copilot ingress hook", (runner) => {
  function run(feed: string, fetchExit = 0, enabled = "true") {
    return spawnSync(runner.command, runner.args, {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        AZURE_ENV_NAME: "fixture",
        ENABLE_COPILOT_IP_RESTRICTIONS: enabled,
        FEED: feed,
        FETCH_EXIT: String(fetchExit),
      },
    });
  }

  it.skipIf(!runner.available)("passes the same normalized rules to azd", () => {
    const result = run('["192.0.2.1","192.0.2.0","192.0.2.1"]');
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.trim()).toBe(
      "env set COPILOT_INGRESS_CIDRS 192.0.2.0/32,192.0.2.1/32 --environment fixture",
    );
  });

  it.skipIf(!runner.available).each([
    ["empty list", "[]", 0],
    ["mixed-invalid list", '["192.0.2.1","256.0.0.1"]', 0],
    ["failed download", '["192.0.2.1"]', 1],
  ])("aborts without writing an allowlist on %s", (_name, feed, fetchExit) => {
    const result = run(feed, fetchExit);
    expect(result.status).toBe(1);
    expect(result.stdout.trim()).toBe("");
  });

  it.skipIf(!runner.available)("skips a disabled refresh", () => {
    const result = run("", 1, "false");
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.trim()).toBe("");
  });
});
