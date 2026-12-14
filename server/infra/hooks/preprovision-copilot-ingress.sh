#!/usr/bin/env bash
set -euo pipefail

case "${ENABLE_COPILOT_IP_RESTRICTIONS:-false}" in
  true|True|TRUE|t|T|1) ;;
  *) exit 0 ;;
esac

source "$(dirname "$0")/copilot-ingress-feed.sh"
if ! cidrs=$(read_copilot_ingress_cidrs); then
  echo "Could not read the Copilot egress IP list; provisioning stopped." >&2
  exit 1
fi

azd env set COPILOT_INGRESS_CIDRS "$cidrs" --environment "$AZURE_ENV_NAME"
