param appName string
param roleDefinitionId string
param principalId string

resource app 'Microsoft.App/containerApps@2025-07-01' existing = {
  name: appName
}

resource jobRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(app.id, roleDefinitionId, principalId)
  scope: app
  properties: {
    roleDefinitionId: roleDefinitionId
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}

output roleAssignmentId string = jobRole.id
