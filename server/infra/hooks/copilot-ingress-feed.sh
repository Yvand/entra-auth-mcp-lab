# Sourced by the azd hook and prepended to the Container Apps Job command.
read_copilot_ingress_cidrs() {
  curl --fail --silent --show-error --proto '=https' --connect-timeout 10 --max-time 30 --max-filesize 1048576 \
    'https://learn.microsoft.com/en-us/microsoft-365/copilot/connectors/media/federated-connectors/static-egress-ip-addresses.json' |
    jq -ers '
      def ipv4:
        "(0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5])" as $octet |
        test("\\A" + $octet + "(\\." + $octet + "){3}\\z");
      if length == 1 and (.[0] | type == "array" and length > 0 and
        all(.[]; type == "string" and ipv4)) then
        .[0] | unique | map(. + "/32") | join(",")
      else
        error("Expected a nonempty array of IPv4 addresses")
      end'
}
