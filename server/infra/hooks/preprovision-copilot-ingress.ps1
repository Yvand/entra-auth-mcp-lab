$ErrorActionPreference = 'Stop'
if ($env:ENABLE_COPILOT_IP_RESTRICTIONS -cnotin @('true', 'True', 'TRUE', 't', 'T', '1')) { exit 0 }

$uri = 'https://learn.microsoft.com/en-us/microsoft-365/copilot/connectors/media/federated-connectors/static-egress-ip-addresses.json'
try {
    $response = Invoke-WebRequest -Uri $uri -TimeoutSec 30 -MaximumRedirection 0
    $addresses = ConvertFrom-Json -InputObject $response.Content -NoEnumerate
    if ($addresses -isnot [array] -or $addresses.Count -eq 0) {
        throw 'Expected a nonempty array of IPv4 addresses.'
    }

    $octet = '(0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5])'
    $cidrs = [System.Collections.Generic.SortedSet[string]]::new([StringComparer]::Ordinal)
    foreach ($address in $addresses) {
        if ($address -isnot [string] -or $address -notmatch "\A$octet(\.$octet){3}\z") {
            throw 'Expected only IPv4 addresses in the egress IP list.'
        }
        [void]$cidrs.Add("$address/32")
    }
}
catch {
    throw "Could not read the Copilot egress IP list; provisioning stopped. $_"
}

azd env set COPILOT_INGRESS_CIDRS ($cidrs -join ',') --environment $env:AZURE_ENV_NAME
exit $LASTEXITCODE
