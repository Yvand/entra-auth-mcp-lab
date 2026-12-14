set -euo pipefail

if ! cidrs=$(read_copilot_ingress_cidrs); then
  echo "Could not read the Copilot egress IP list; existing ingress rules were not changed." >&2
  exit 1
fi
desired=$(jq -nc --arg cidrs "$cidrs" '
  $cidrs | split(",") | map({
    name: ("copilot-" + (sub("/32$"; "") | gsub("\\."; "-"))),
    action: "Allow",
    ipAddressRange: .
  }) | sort_by(.name)')

az login --identity --allow-no-subscriptions --only-show-errors --output none
uri="https://management.azure.com${MCP_APP_RESOURCE_ID}?api-version=2025-07-01"
read_app() {
  az rest --method get --uri "$uri" --only-show-errors --output json
}
app=$(read_app)
current=$(jq -c '
  (.properties.configuration.ingress.ipSecurityRestrictions // []) |
  map({name, action, ipAddressRange}) | sort_by(.name)' <<< "$app")
if [[ "$desired" == "$current" ]]; then
  echo "Copilot ingress rules already current."
  exit 0
fi

if ! jq -e 'length > 0 and all(.[]; .action == "Allow" and
  (.name | startswith("copilot-")))' <<< "$current" >/dev/null; then
  echo "No active Copilot-managed allowlist, or unrelated rules exist; not updating ingress." >&2
  exit 1
fi

patch=$(jq -ec --argjson rules "$desired" '
  {location, properties: {configuration: {ingress: {ipSecurityRestrictions: $rules}}}} |
  select(.location | type == "string" and length > 0)' <<< "$app")
az rest --method patch --uri "$uri" --headers Content-Type=application/json \
  --body "$patch" --only-show-errors --output none

for ((attempt=0; attempt<12; attempt++)); do
  app=$(read_app)
  if jq -e --argjson rules "$desired" '
    .properties.provisioningState == "Succeeded" and
    ((.properties.configuration.ingress.ipSecurityRestrictions // []) |
      map({name, action, ipAddressRange}) | sort_by(.name)) == $rules' <<< "$app" >/dev/null; then
    echo "Copilot ingress rules refreshed."
    exit 0
  fi
  sleep 5
done
echo "Could not confirm the Copilot ingress update." >&2
exit 1
