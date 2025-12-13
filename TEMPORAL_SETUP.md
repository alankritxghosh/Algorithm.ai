# Temporal.io Setup Guide for Algorithm.ai

This guide explains how to set up and run the Temporal.io-based workflow execution engine.

## Overview

Algorithm.ai uses Temporal.io for reliable, scalable workflow execution. The architecture consists of:

1. **Temporal Server** - Orchestrates workflow execution
2. **Temporal Worker** - Executes workflow code and activities
3. **Temporal Client** - API for starting and managing workflows
4. **API Route** - Next.js endpoint for external access

## Prerequisites

- Node.js 18+
- npm or yarn
- Temporal CLI (for local development)

## Installation

### 1. Install Dependencies

```bash
npm install
```

This installs the Temporal packages:
- `@temporalio/client` - Client for connecting to Temporal
- `@temporalio/worker` - Worker for executing workflows
- `@temporalio/workflow` - Workflow definitions
- `@temporalio/activity` - Activity definitions

### 2. Install Temporal CLI (Local Development)

```bash
# macOS
brew install temporal

# Linux/Windows
# See: https://docs.temporal.io/cli#install
```

## Running Locally

### Step 1: Start Temporal Server

```bash
npm run temporal:dev
```

This starts a local Temporal server with a SQLite database (`temporal.db`).

The Temporal Web UI will be available at: http://localhost:8233

### Step 2: Start the Worker

In a new terminal:

```bash
npm run temporal:worker
```

The worker will:
- Connect to the Temporal server
- Register the `executeDynamicWorkflow` workflow
- Register all integration activities
- Poll for tasks on the `algorithm-ai-workflows` queue

### Step 3: Start the Next.js App

In another terminal:

```bash
npm run dev
```

## API Usage

### Start a Workflow

```bash
POST /api/agent/run
Content-Type: application/json

{
  "manifest": {
    "goal": "Send daily email summary",
    "integrations": ["gmail", "openai"],
    "triggers": ["schedule"],
    "required_capabilities": ["email_send", "summarize"],
    "type": "automation"
  },
  "workflowDefinition": {
    "id": "workflow-123",
    "name": "Daily Summary Workflow",
    "description": "Summarizes data and sends email",
    "version": "1.0.0",
    "triggers": [
      { "id": "manual", "type": "manual" }
    ],
    "steps": [
      {
        "id": "step-1",
        "name": "Generate Summary",
        "actionType": "call_integration",
        "dependencies": [],
        "timeout": 60,
        "integrationConfig": {
          "integrationType": "openai",
          "action": "chat",
          "params": {
            "messages": [{"role": "user", "content": "Summarize: ${input.data}"}]
          }
        }
      },
      {
        "id": "step-2",
        "name": "Send Email",
        "actionType": "call_integration",
        "dependencies": ["step-1"],
        "timeout": 30,
        "integrationConfig": {
          "integrationType": "gmail",
          "action": "sendEmail",
          "params": {
            "to": "user@example.com",
            "subject": "Daily Summary",
            "body": "${step-1.output.content}"
          }
        }
      }
    ],
    "errorHandling": {
      "onStepFailure": "abort",
      "maxWorkflowRetries": 1,
      "notifyOnFailure": true
    },
    "monitoring": {
      "enabled": true,
      "logLevel": "info",
      "metricsEnabled": true,
      "traceEnabled": true
    },
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  },
  "credentials": {
    "openai": { "apiKey": "sk-..." },
    "gmail": { "accessToken": "ya29..." }
  },
  "initialInput": {
    "data": "Sales increased 15% this week..."
  },
  "async": true
}
```

### Response (Async Mode)

```json
{
  "success": true,
  "workflowId": "workflow-workflow-123-1704067200000",
  "runId": "abc123...",
  "executionId": "exec-lq3x8k-a1b2c3",
  "status": "started",
  "message": "Workflow started successfully. Use GET /api/agent/run?workflowId=... to check status."
}
```

### Check Workflow Status

```bash
GET /api/agent/run?workflowId=workflow-workflow-123-1704067200000
```

### Response

```json
{
  "success": true,
  "workflowId": "workflow-workflow-123-1704067200000",
  "status": "COMPLETED",
  "startTime": "2024-01-01T00:00:00.000Z",
  "closeTime": "2024-01-01T00:00:05.000Z",
  "isComplete": true
}
```

### Get Result (with includeResult=true)

```bash
GET /api/agent/run?workflowId=workflow-workflow-123-1704067200000&includeResult=true
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `TEMPORAL_ADDRESS` | `localhost:7233` | Temporal server address |
| `TEMPORAL_NAMESPACE` | `default` | Temporal namespace |
| `TEMPORAL_TASK_QUEUE` | `algorithm-ai-workflows` | Task queue name |
| `TEMPORAL_CLOUD_ENABLED` | `false` | Use Temporal Cloud |
| `TEMPORAL_CLOUD_CERT_PATH` | - | Path to mTLS certificate |
| `TEMPORAL_CLOUD_KEY_PATH` | - | Path to mTLS private key |

### Temporal Cloud Setup

1. Create a Temporal Cloud account at https://temporal.io/cloud

2. Create a namespace and download mTLS certificates

3. Set environment variables:

```bash
TEMPORAL_CLOUD_ENABLED=true
TEMPORAL_ADDRESS=your-namespace.abcd1.tmprl.cloud:7233
TEMPORAL_NAMESPACE=your-namespace.abcd1
TEMPORAL_CLOUD_CERT_PATH=./certs/client.pem
TEMPORAL_CLOUD_KEY_PATH=./certs/client.key
```

## Architecture

### Workflow Execution Flow

```
1. API receives POST /api/agent/run
   ↓
2. Validates request against Zod schemas
   ↓
3. Temporal Client starts workflow
   ↓
4. Temporal Server queues the workflow
   ↓
5. Worker picks up the workflow task
   ↓
6. executeDynamicWorkflow runs:
   a. Performs topological sort on steps
   b. Groups steps by execution level
   c. Executes each level (parallel within level)
   d. Activities call integration handlers
   e. Results flow between steps
   ↓
7. Workflow completes, result stored
   ↓
8. Client can query status/result
```

### Topological Sort

The workflow engine uses Kahn's algorithm to sort the DAG:

1. Calculate in-degree for each step
2. Start with steps that have no dependencies (in-degree 0)
3. Process steps level-by-level
4. Steps in the same level run in parallel via `Promise.all`
5. Detect cycles by checking if all steps were processed

### Error Handling

Activities throw `ApplicationFailure` with context:

```typescript
throw ApplicationFailure.nonRetryable(
  `No credentials for: ${integrationType}`,
  "MISSING_CREDENTIALS",
  { stepId: step.id, integrationType }
);
```

Error codes:
- `INVALID_STEP_TYPE` - Step configuration mismatch
- `UNKNOWN_INTEGRATION` - Integration type not supported
- `MISSING_CREDENTIALS` - No credentials provided
- `MISSING_CONFIG` - Step missing required config
- `INTEGRATION_FAILED` - External API call failed
- `CODE_EXECUTION_FAILED` - Custom code execution error
- `TRANSFORM_FAILED` - Data transformation error
- `CYCLE_DETECTED` - Workflow DAG contains a cycle
- `INVALID_DEPENDENCY` - Step depends on non-existent step

## Monitoring

### Temporal Web UI

Access at http://localhost:8233 (local) or your Cloud dashboard.

Features:
- View running/completed workflows
- Inspect workflow history
- View activity inputs/outputs
- Debug failed executions
- Terminate stuck workflows

### Queries

Query running workflows for current state:

```typescript
import { queryWorkflowState } from '@/lib/temporal';

const state = await queryWorkflowState(workflowId);
console.log(state.completedSteps);
console.log(state.currentSteps);
```

### Signals

Control running workflows:

```typescript
import { signalWorkflow, cancelWorkflow } from '@/lib/temporal';

// Pause a workflow
await signalWorkflow(workflowId, 'pause', []);

// Resume a paused workflow
await signalWorkflow(workflowId, 'resume', []);

// Cancel a workflow
await cancelWorkflow(workflowId);
```

## Troubleshooting

### Worker Not Connecting

1. Ensure Temporal server is running: `npm run temporal:dev`
2. Check server address matches `TEMPORAL_ADDRESS`
3. Check for firewall blocking port 7233

### Workflow Not Starting

1. Check worker is running and connected
2. Verify task queue name matches
3. Check Temporal UI for queued tasks

### Activity Failures

1. Check activity logs in worker terminal
2. Inspect error details in Temporal UI
3. Verify credentials are correct
4. Check external API availability

### Workflow Stuck

1. Check for circular dependencies in steps
2. Verify all dependencies exist
3. Check if worker has crashed
4. Use Temporal UI to terminate if needed

## Development

### Adding New Integration

1. Add handler in `src/lib/integrations/handlers/`
2. Register in `IntegrationHandlerFactory` in `src/temporal/activities/integrations.ts`
3. Add type to `IntegrationType` in `src/lib/types/agent-schema.ts`

### Adding New Activity

1. Create activity function in `src/temporal/activities/`
2. Export from `src/temporal/activities/index.ts`
3. Add to worker registration in `src/temporal/worker.ts`
4. Proxy in workflow file

### Testing Workflows

```typescript
// Use the Temporal testing framework
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { executeDynamicWorkflow } from './workflows';

describe('Dynamic Workflow', () => {
  let testEnv: TestWorkflowEnvironment;

  beforeAll(async () => {
    testEnv = await TestWorkflowEnvironment.createLocal();
  });

  afterAll(async () => {
    await testEnv.teardown();
  });

  it('executes simple workflow', async () => {
    const { client } = testEnv;
    // ... test implementation
  });
});
```
