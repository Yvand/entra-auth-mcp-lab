@minLength(1)
@description('The approved IPv4 CIDRs. An empty list would leave public ingress unrestricted.')
param cidrs string[]

output rules array = [
  for cidr in cidrs: {
    name: 'copilot-${replace(replace(cidr, '/32', ''), '.', '-')}'
    action: 'Allow'
    ipAddressRange: cidr
  }
]
