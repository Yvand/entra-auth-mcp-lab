targetScope = 'subscription'

// Creates the API and shared Copilot Web-client registrations using the Microsoft Graph
// Bicep extension. See docs/entra-app-registrations.md for ID/scope reference.
// See docs/azure-deployment.md for the azd-managed registration workflow.
//
// This file is a module invoked from infra/main.bicep (guarded by the
// createEntraAppRegistrations parameter), so it deploys as part of the normal `azd
// provision` / `azd up` flow — no separate `az` invocation needed. It requires no
// resource group: Microsoft Graph objects aren't Azure resources.
//
// Requires the azd/az principal to be allowed to create app registrations and grant
// tenant-wide admin consent (e.g. Application Administrator / Cloud Application
// Administrator — some tenants require a higher-privileged role for admin consent).

extension microsoftGraphV1

param environmentName string

@description('Optional exact API app display name. Empty uses Forge World MCP - API - <environment>.')
param apiDisplayName string = ''

@description('Optional exact shared Copilot Web-client display name. Empty uses Forge World MCP - Copilot Client - <environment>.')
param clientDisplayName string = ''

@description('Web redirect URI for the Copilot authorization code flow. The default is the Microsoft Teams OAuth callback.')
param redirectUri string = 'https://teams.microsoft.com/api/platform/v1.0/oAuthRedirect'

@description('Delegated scope name exposed by the API and required by the server (MCP_REQUIRED_SCOPE).')
param scopeName string = 'mcp.invoke'

@description('Optional custom Application ID URI used to request the API scope, e.g. api://contoso-mcp-api. This does not change the bare API app ID in the "aud" claim of v2 access tokens.')
param apiIdentifierUri string = ''

@description('Grant tenant-wide admin consent for the client to call the API scope. Requires a privileged role; set to false to consent manually afterward.')
param grantAdminConsent bool = true

@description('Also pre-authorize the well-known Microsoft Azure CLI first-party app for the mcp.invoke scope, so `az` can call the API without a consent prompt.')
param authorizeAzureCliClient bool = true

@description('App ID of the well-known Microsoft Azure CLI first-party application. Only used when authorizeAzureCliClient is true.')
param azureCliAppId string = '04b07795-8ddb-461a-bbee-02f9e1bf7b46'

var effectiveApiDisplayName = empty(apiDisplayName) ? 'Forge World MCP - API - ${environmentName}' : apiDisplayName
var effectiveClientDisplayName = empty(clientDisplayName) ? 'Forge World MCP - Copilot Client - ${environmentName}' : clientDisplayName
var scopeId = guid(subscription().id, effectiveApiDisplayName, scopeName)
var appRoles = [
  {
    allowedMemberTypes: ['User']
    description: 'Operate the Forge World mining simulator.'
    displayName: 'Tech-Adept'
    id: 'd20ea0ba-1fe5-4e31-bd8a-11b3c23c1505'
    isEnabled: true
    value: 'Tech-Adept'
  }
  {
    allowedMemberTypes: ['User']
    description: 'Operate the mining simulator and issue Magos commands.'
    displayName: 'Magos'
    id: '23b69ed1-ffd6-4f4b-85ea-3de7928b823b'
    isEnabled: true
    value: 'Magos'
  }
]
var ownershipSuffix = uniqueString(subscription().id, environmentName)
var ownershipTag = 'azd-forge-world-mcp-${ownershipSuffix}'
var apiUniqueName = 'forge-world-mcp-api-${ownershipSuffix}'
var clientUniqueName = 'forge-world-mcp-copilot-client-${ownershipSuffix}'

resource apiApp 'Microsoft.Graph/applications@v1.0' = {
  uniqueName: apiUniqueName
  tags: [ownershipTag]
  displayName: effectiveApiDisplayName
  signInAudience: 'AzureADMyOrg'
  appRoles: appRoles
  identifierUris: empty(apiIdentifierUri) ? [] : [apiIdentifierUri]
  api: {
    requestedAccessTokenVersion: 2
    oauth2PermissionScopes: [
      {
        id: scopeId
        value: scopeName
        type: 'User'
        isEnabled: true
        adminConsentDisplayName: 'Invoke Forge World MCP tools'
        adminConsentDescription: 'Allows the app to invoke Forge World MCP tools on behalf of the signed-in user.'
        userConsentDisplayName: 'Invoke Forge World MCP tools'
        userConsentDescription: 'Allows the app to invoke Forge World MCP tools on your behalf.'
      }
    ]
  }
}

// No client secret or certificate: this server only validates tokens, it never requests them.
resource apiServicePrincipal 'Microsoft.Graph/servicePrincipals@v1.0' = {
  appId: apiApp.appId
  displayName: effectiveApiDisplayName
  tags: [ownershipTag]
}

resource clientApp 'Microsoft.Graph/applications@v1.0' = {
  uniqueName: clientUniqueName
  tags: [ownershipTag]
  displayName: effectiveClientDisplayName
  signInAudience: 'AzureADMyOrg'
  isFallbackPublicClient: false
  web: {
    redirectUris: [redirectUri]
  }
  requiredResourceAccess: [
    {
      resourceAppId: apiApp.appId
      resourceAccess: [
        {
          id: scopeId
          type: 'Scope'
        }
      ]
    }
  ]
}

resource clientServicePrincipal 'Microsoft.Graph/servicePrincipals@v1.0' = {
  appId: clientApp.appId
  displayName: effectiveClientDisplayName
  tags: [ownershipTag]
}

// Adds the client to the API's "Authorized client applications" list (Expose an API blade),
// so Entra skips the consent prompt for this scope/client combination. This must be a
// second `applications` resource (upserted by `uniqueName`) rather than a property added
// directly to `apiApp` above: `clientApp` already depends on `apiApp.appId`
// (requiredResourceAccess), so referencing `clientApp.appId` back on `apiApp` would create a
// circular dependency (Bicep BCP080). Declaring it here, after `clientApp`, breaks the cycle.
// Azure CLI's app ID is a literal, well-known constant (not a Bicep resource reference), so
// it can be added directly to the array below with no such dependency concern.
//
// This second resource is also where the default Application ID URI gets set: `apiApp`
// can't reference its own `appId` to build `api://<appId>` at creation time, so the
// default is computed here instead, once `apiApp.appId` is known.
resource apiAppAuthorizeClient 'Microsoft.Graph/applications@v1.0' = {
  uniqueName: apiUniqueName
  tags: [ownershipTag]
  displayName: effectiveApiDisplayName
  signInAudience: 'AzureADMyOrg'
  appRoles: appRoles
  identifierUris: [empty(apiIdentifierUri) ? 'api://${apiApp.appId}' : apiIdentifierUri]
  api: {
    requestedAccessTokenVersion: 2
    oauth2PermissionScopes: [
      {
        id: scopeId
        value: scopeName
        type: 'User'
        isEnabled: true
        adminConsentDisplayName: 'Invoke Forge World MCP tools'
        adminConsentDescription: 'Allows the app to invoke Forge World MCP tools on behalf of the signed-in user.'
        userConsentDisplayName: 'Invoke Forge World MCP tools'
        userConsentDescription: 'Allows the app to invoke Forge World MCP tools on your behalf.'
      }
    ]
    preAuthorizedApplications: concat(
      [
        {
          appId: clientApp.appId
          delegatedPermissionIds: [scopeId]
        }
      ],
      authorizeAzureCliClient
        ? [
            {
              appId: azureCliAppId
              delegatedPermissionIds: [scopeId]
            }
          ]
        : []
    )
  }
}

// Delegated permission grant + admin consent, equivalent to `az ad app permission add` +
// `az ad app permission admin-consent` in the CLI scripts. Runs even though the scope type
// is `User`, so setup also works in tenants that restrict user self-consent.
resource adminConsentGrant 'Microsoft.Graph/oauth2PermissionGrants@v1.0' = if (grantAdminConsent) {
  clientId: clientServicePrincipal.id
  consentType: 'AllPrincipals'
  resourceId: apiServicePrincipal.id
  scope: scopeName
}

output ENTRA_TENANT_ID string = tenant().tenantId
output API_APP_ID string = apiApp.appId
output CLIENT_APP_ID string = clientApp.appId
output APP_OWNERSHIP_TAG string = ownershipTag
output ENTRA_AUDIENCE string = apiApp.appId
output MCP_REQUIRED_SCOPE string = scopeName
output REQUESTED_SCOPE string = '${empty(apiIdentifierUri) ? 'api://${apiApp.appId}' : apiIdentifierUri}/${scopeName}'
