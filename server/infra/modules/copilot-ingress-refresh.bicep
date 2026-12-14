param name string
param location string
param tags object
param environmentResourceId string
param appName string

resource app 'Microsoft.App/containerApps@2025-07-01' existing = {
  name: appName
}

var feedReader = loadTextContent('../hooks/copilot-ingress-feed.sh')
var jobRunner = loadTextContent('../hooks/refresh-copilot-ingress.sh')

resource job 'Microsoft.App/jobs@2025-07-01' = {
  name: name
  location: location
  tags: tags
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    environmentId: environmentResourceId
    configuration: {
      triggerType: 'Schedule'
      scheduleTriggerConfig: {
        cronExpression: '0 6 * * 1-5'
        parallelism: 1
        replicaCompletionCount: 1
      }
      replicaRetryLimit: 2
      replicaTimeout: 240
    }
    template: {
      containers: [
        {
          name: 'refresh'
          image: 'mcr.microsoft.com/azure-cli:2.94.0-azurelinux3.0@sha256:0bcd21fe0c494530e7fb9fdef3f9f848b1802d7f58b9111345256b2c5f7ff9e0'
          command: [
            '/bin/bash'
            '-c'
          ]
          args: [
            '${feedReader}\n${jobRunner}'
          ]
          env: [
            {
              name: 'MCP_APP_RESOURCE_ID'
              value: app.id
            }
          ]
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
        }
      ]
    }
  }
}

resource refreshRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(resourceGroup().id, 'copilot-ingress-refresh')
  properties: {
    roleName: 'Copilot ingress refresh (${uniqueString(resourceGroup().id)})'
    description: 'Read and update the Container App for Copilot ingress refresh.'
    type: 'CustomRole'
    assignableScopes: [resourceGroup().id]
    permissions: [
      {
        actions: [
          'Microsoft.App/containerApps/read'
          'Microsoft.App/containerApps/write'
        ]
      }
    ]
  }
}

resource jobRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(app.id, job.id, refreshRole.name)
  scope: app
  properties: {
    roleDefinitionId: refreshRole.id
    principalId: job.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

output jobName string = job.name
output roleAssignmentId string = jobRole.id
output roleDefinitionName string = refreshRole.name
