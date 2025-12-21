# Algorithm AI - System Architecture

## Overview

Algorithm AI is a platform for building and executing AI-powered automation agents. The system uses a modern architecture combining Next.js for the API layer, Supabase for data persistence, and Temporal.io for reliable workflow orchestration.

---

## 1. System Map

The following diagram illustrates the complete flow from user prompt to workflow execution:

```mermaid
flowchart TD
    User[User Prompt/Request] -->|HTTP POST| API[Next.js API Route<br/>/api/agent/run]
    
    API -->|Validate & Authenticate| Auth{Authentication}
    Auth -->|Authenticated| TemporalClient[Temporal Client<br/>startWorkflowExecution]
    Auth -->|Unauthorized| Error401[401 Unauthorized]
    
    TemporalClient -->|Workflow Input| TemporalWorker[Temporal Worker<br/>executeDynamicWorkflow]
    
    TemporalWorker -->|Topological Sort| DAG[DAG Execution Engine]
    DAG -->|Execute Steps| StepExec[Step Executor]
    
    StepExec -->|Code Step| CodeFetch[fetchCodeBlockActivity]
    StepExec -->|Integration Step| IntegrationExec[executeIntegrationActivity]
    StepExec -->|Transform Step| TransformExec[executeTransformActivity]
    
    CodeFetch -->|Query| Supabase[(Supabase Database)]
    Supabase -->|Return Code| BuildsTable[builds.code<br/>TEXT field]
    BuildsTable -->|Compiled TypeScript| CodeExec[executeCodeActivity<br/>Sandboxed Execution]
    
    IntegrationExec -->|API Calls| ExternalAPIs[External Services<br/>OpenAI, Slack, etc.]
    
    CodeExec -->|Results| StepOutputs[Step Outputs]
    IntegrationExec -->|Results| StepOutputs
    TransformExec -->|Results| StepOutputs
    
    StepOutputs -->|Next Level| DAG
    DAG -->|All Steps Complete| WorkflowResult[Workflow Result]
    
    WorkflowResult -->|Store| ExecutionsTable[(executions table)]
    WorkflowResult -->|Return| API
    API -->|JSON Response| User
    
    style User fill:#e1f5ff
    style API fill:#fff4e1
    style TemporalWorker fill:#ffe1f5
    style Supabase fill:#e1ffe1
    style CodeFetch fill:#ffe1e1
    style ExecutionsTable fill:#e1ffe1
```

### Flow Description

1. **User Request**: User sends a POST request to `/api/agent/run` with workflow definition and input data
2. **API Layer** (`src/app/api/agent/run/route.ts`):
   - Validates request body and authenticates user
   - Resolves credentials from Supabase if needed
   - Generates execution ID
   - Calls Temporal client to start workflow
3. **Temporal Client** (`src/lib/temporal.ts`):
   - Connects to Temporal server
   - Starts workflow execution with input payload
   - Returns workflow ID and run ID
4. **Temporal Worker** (`src/temporal/workflows/dynamic-executor.ts`):
   - Receives workflow definition
   - Performs topological sort to determine execution order
   - Executes steps level by level (parallel within levels)
   - For code steps, fetches code from Supabase builds table
   - Executes activities (code, integrations, transforms)
5. **Supabase Database**:
   - Stores agent definitions (`agents` table)
   - Stores compiled code (`builds.code` field)
   - Stores execution records (`executions` table)
6. **Activities** (`src/temporal/activities/integrations.ts`):
   - `fetchCodeBlockActivity`: Retrieves code from builds table
   - `executeCodeActivity`: Executes code in sandboxed environment
   - `executeIntegrationActivity`: Calls external APIs
   - `executeTransformActivity`: Transforms data between steps

---

## 2. The Gap: Code Fetch Implementation

### Location

**File**: `src/temporal/workflows/dynamic-executor.ts`  
**Function**: `executeStep`  
**Line**: 483 (in the `case "execute_code"` block)

### Previous Implementation (The Gap)

Before the fix, the `getCodeBlockSource` function was a placeholder that returned hardcoded code instead of fetching from the database:

```typescript
// OLD IMPLEMENTATION (Lines 528-536 in git diff)
function getCodeBlockSource(codeBlockId: string): string {
  // Placeholder - in production, retrieve from database/storage
  return `
    async function execute({ input }) {
      console.log("Executing code block: ${codeBlockId}");
      return { success: true, codeBlockId: "${codeBlockId}", input };
    }
  `;
}
```

**Impact**: Code execution steps would run placeholder code instead of the actual compiled TypeScript stored in the `builds` table. This meant:
- No real code execution
- Workflow steps would always return mock data
- The system could not execute user-generated agent code

### Current Implementation

The function now properly fetches code from Supabase:

```typescript
// CURRENT IMPLEMENTATION (Lines 552-609)
async function getCodeBlockSource(
  codeBlockId: string,
  input: WorkflowExecutionInput
): Promise<string> {
  // Verify userId is provided (required for Supabase RLS)
  if (!input.userId) {
    throw ApplicationFailure.nonRetryable(
      `userId is required in workflow input to fetch code. Provide userId when starting the workflow.`,
      "MISSING_USER_ID",
      { codeBlockId }
    );
  }
  
  // Verify at least one of agentId or buildId is provided
  if (!input.agentId && !input.buildId) {
    throw ApplicationFailure.nonRetryable(
      `Either agentId or buildId must be provided in workflow input to fetch code. codeBlockId: ${codeBlockId}`,
      "MISSING_BUILD_CONTEXT",
      { codeBlockId }
    );
  }
  
  // Call the fetch activity to retrieve code from Supabase
  const codeSource = await fetchCodeBlockActivity(
    input.agentId,
    input.buildId,
    codeBlockId,
    input.userId
  );
  
  return codeSource;
}
```

**Key Changes**:
1. Function is now `async` and returns `Promise<string>`
2. Validates `userId`, `agentId`, and `buildId` from workflow input
3. Calls `fetchCodeBlockActivity` to query Supabase builds table
4. Returns actual compiled TypeScript code from database

---

## 3. Data Model

The system uses three core tables to manage agents, builds, and executions:

### 3.1 Agents Table

**Purpose**: Stores agent definitions and metadata

**Schema**:
```sql
CREATE TABLE public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  manifest JSONB NOT NULL DEFAULT '{}',
  code TEXT,  -- Legacy: may be null, code now stored in builds table
  workflow JSONB,
  nodes JSONB DEFAULT '[]',
  edges JSONB DEFAULT '[]',
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'building', 'ready', 'deployed', 'failed')),
  version TEXT DEFAULT '1.0.0',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deployed_at TIMESTAMPTZ
);
```

**Key Fields**:
- `id`: Primary key (UUID)
- `user_id`: Foreign key to `auth.users` (for Row Level Security)
- `manifest`: JSONB containing project manifest (goal, integrations, triggers, etc.)
- `code`: Legacy field - may be null. Actual code is stored in `builds.code`
- `workflow`: JSONB containing workflow definition
- `status`: Agent lifecycle state

**Relationships**:
- **One-to-Many** with `builds` (via `builds.agent_id`)
- **One-to-Many** with `executions` (via `executions.agent_id`)
- **One-to-Many** with `conversations` (via `conversations.agent_id`)

**Indexes**:
- `idx_agents_user_id` on `user_id`
- `idx_agents_status` on `status`

---

### 3.2 Builds Table

**Purpose**: Stores compiled TypeScript code and workflow definitions generated during agent build process

**Schema**:
```sql
CREATE TABLE public.builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  manifest JSONB NOT NULL DEFAULT '{}',
  state TEXT DEFAULT 'PENDING' CHECK (state IN (
    'PENDING', 'BUILDING', 'GENERATING_CODE', 'CREATING_WORKFLOW', 
    'DEPLOYING', 'STRESS_TESTING', 'COMPLETED', 'FAILED'
  )),
  code TEXT,  -- ⭐ THIS IS WHAT GETS FETCHED BY fetchCodeBlockActivity
  workflow JSONB,
  nodes JSONB DEFAULT '[]',
  edges JSONB DEFAULT '[]',
  version TEXT DEFAULT '1.0.0',
  logs JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  deployed_at TIMESTAMPTZ
);
```

**Key Fields**:
- `id`: Primary key (UUID) - used as `buildId` in workflow input
- `user_id`: Foreign key to `auth.users` (required for RLS)
- `conversation_id`: Optional link to conversation that generated this build
- `agent_id`: Optional link to agent (used for fallback lookup)
- `code`: **Compiled TypeScript code as TEXT** - this is what `fetchCodeBlockActivity` retrieves
- `workflow`: JSONB workflow definition
- `state`: Build lifecycle state

**State Lifecycle**:
```
PENDING → BUILDING → GENERATING_CODE → CREATING_WORKFLOW → 
DEPLOYING → STRESS_TESTING → COMPLETED/FAILED
```

**Relationships**:
- **Many-to-One** with `agents` (via `agent_id`, nullable)
- **Many-to-One** with `conversations` (via `conversation_id`, nullable)
- **Many-to-One** with `auth.users` (via `user_id`)

**Indexes**:
- `idx_builds_user_id` on `user_id`
- `idx_builds_conversation_id` on `conversation_id`
- `idx_builds_state` on `state`

**RLS Policy**: Users can only access builds where `auth.uid() = user_id`

---

### 3.3 Executions Table

**Purpose**: Tracks each execution run of an agent workflow

**Schema**:
```sql
CREATE TABLE public.executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  workflow_id TEXT,  -- Temporal workflow ID
  run_id TEXT,       -- Temporal run ID
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'cancelled')),
  input JSONB DEFAULT '{}',
  output JSONB,
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
```

**Key Fields**:
- `id`: Primary key (UUID) - execution record ID
- `agent_id`: Foreign key to `agents` table
- `user_id`: Foreign key to `auth.users` (for RLS)
- `workflow_id`: Temporal workflow ID (string)
- `run_id`: Temporal run ID (string)
- `status`: Execution state
- `input`: JSONB input data passed to workflow
- `output`: JSONB output data from workflow (null until completion)
- `error`: Error message if execution failed
- `duration_ms`: Execution duration in milliseconds

**Relationships**:
- **Many-to-One** with `agents` (via `agent_id`)
- **Many-to-One** with `auth.users` (via `user_id`)
- **One-to-Many** with `execution_logs` (via `execution_logs.execution_id`)

**Indexes**:
- `idx_executions_agent_id` on `agent_id`
- `idx_executions_user_id` on `user_id`
- `idx_executions_status` on `status`

**RLS Policy**: Users can only access executions where `auth.uid() = user_id`

---

### 3.4 Entity Relationship Diagram

```mermaid
erDiagram
    auth_users ||--o{ agents : "owns"
    auth_users ||--o{ builds : "owns"
    auth_users ||--o{ executions : "owns"
    
    agents ||--o{ builds : "has builds"
    agents ||--o{ executions : "executes"
    agents ||--o{ conversations : "used in"
    
    conversations ||--o{ builds : "generates"
    
    executions ||--o{ execution_logs : "has logs"
    
    agents {
        uuid id PK
        uuid user_id FK
        text name
        jsonb manifest
        text code "legacy"
        jsonb workflow
        text status
    }
    
    builds {
        uuid id PK
        uuid user_id FK
        uuid agent_id FK "nullable"
        uuid conversation_id FK "nullable"
        jsonb manifest
        text state
        text code "⭐ fetched by fetchCodeBlockActivity"
        jsonb workflow
    }
    
    executions {
        uuid id PK
        uuid agent_id FK
        uuid user_id FK
        text workflow_id
        text run_id
        text status
        jsonb input
        jsonb output
    }
```

---

## 4. Code Fetch Flow

The code retrieval process follows these steps:

### 4.1 Workflow Input Requirements

When starting a workflow execution, the input must include:
- `userId`: Required for Supabase Row Level Security
- `agentId` OR `buildId`: At least one must be provided to locate the build
- `codeBlockId`: Provided in step configuration (may be the `buildId` itself)

```typescript
interface WorkflowExecutionInput {
  manifest: ProjectManifest;
  workflowDefinition: WorkflowDefinition;
  credentials: Record<string, CredentialData>;
  initialInput: Record<string, unknown>;
  executionId?: string;
  agentId?: string;    // ⭐ Required for code fetch
  buildId?: string;    // ⭐ Required for code fetch
  userId?: string;     // ⭐ Required for Supabase RLS
}
```

### 4.2 Code Fetch Process

```mermaid
sequenceDiagram
    participant W as Workflow<br/>dynamic-executor.ts
    participant G as getCodeBlockSource
    participant F as fetchCodeBlockActivity
    participant S as Supabase<br/>builds table
    participant E as executeCodeActivity
    
    W->>G: getCodeBlockSource(codeBlockId, input)
    G->>G: Validate userId, agentId/buildId
    G->>F: fetchCodeBlockActivity(agentId, buildId, codeBlockId, userId)
    
    alt Strategy 1: codeBlockId as buildId
        F->>S: SELECT * FROM builds WHERE id = codeBlockId AND user_id = userId
        S-->>F: build record
    else Strategy 2: Use provided buildId
        F->>S: SELECT * FROM builds WHERE id = buildId AND user_id = userId
        S-->>F: build record
    else Strategy 3: Fallback to agentId
        F->>S: SELECT * FROM builds<br/>WHERE agent_id = agentId<br/>AND state = 'COMPLETED'<br/>AND code IS NOT NULL<br/>ORDER BY deployed_at DESC<br/>LIMIT 1
        S-->>F: latest build record
    end
    
    F->>F: Validate build.code exists and is not empty
    F-->>G: compiled TypeScript code (string)
    G-->>W: code source
    W->>E: executeCodeActivity(step, codeSource, ...)
    E->>E: Execute in sandboxed isolated-vm context
    E-->>W: execution result
```

### 4.3 Lookup Strategies

The `fetchCodeBlockActivity` uses three strategies in order:

1. **Primary Strategy**: Use `codeBlockId` as `buildId` if it's a valid UUID
   ```typescript
   if (codeBlockId && !buildId) {
     build = await getBuild(userId, codeBlockId);
   }
   ```

2. **Secondary Strategy**: Use provided `buildId` directly
   ```typescript
   if (!build && buildId) {
     build = await getBuild(userId, buildId);
   }
   ```

3. **Fallback Strategy**: Query by `agentId` to find latest completed build
   ```typescript
   if (!build && agentId) {
     const { data } = await supabase
       .from("builds")
       .select("*")
       .eq("user_id", userId)
       .eq("agent_id", agentId)
       .eq("state", "COMPLETED")
       .not("code", "is", null)
       .order("deployed_at", { ascending: false })
       .limit(1)
       .single();
   }
   ```

### 4.4 Error Handling

The activity throws `ApplicationFailure.nonRetryable` for:
- Missing `userId`: Required for Supabase RLS
- Build not found: No build matches the provided criteria
- Code is empty: Build exists but `code` field is null or empty

The activity throws `ApplicationFailure.retryable` for:
- Database query errors (transient failures)
- Unexpected errors during fetch

### 4.5 Code Execution

Once code is retrieved:
1. Code is passed to `executeCodeActivity`
2. Activity validates code is not empty
3. Code is executed in a fresh `isolated-vm` isolate
4. Sandbox has 128MB memory limit and configurable timeout
5. Console output is captured
6. Result is returned to workflow

---

## 5. Key Files Reference

### API Layer
- **`src/app/api/agent/run/route.ts`**: Next.js API route handler
  - POST: Starts workflow execution
  - GET: Checks workflow status
  - Handles authentication and credential resolution

### Temporal Integration
- **`src/lib/temporal.ts`**: Temporal client wrapper
  - `startWorkflowExecution()`: Starts workflow with input
  - `getWorkflowResult()`: Retrieves workflow result
  - `getWorkflowStatus()`: Gets current workflow status

### Workflow Execution
- **`src/temporal/workflows/dynamic-executor.ts`**: Main workflow executor
  - `executeDynamicWorkflow()`: Top-level workflow function
  - `executeStep()`: Executes individual workflow steps
  - `getCodeBlockSource()`: Fetches code from database (⭐ fixed gap)

### Activities
- **`src/temporal/activities/integrations.ts`**: Activity implementations
  - `fetchCodeBlockActivity()`: Retrieves code from builds table
  - `executeCodeActivity()`: Executes code in sandbox
  - `executeIntegrationActivity()`: Calls external APIs
  - `executeTransformActivity()`: Transforms data

### Database Services
- **`src/lib/services/build-service.ts`**: Build service
  - `getBuild()`: Fetches build by ID
  - `getBuildByConversation()`: Fetches build by conversation
  - `createBuild()`, `updateBuild()`, `deleteBuild()`: CRUD operations

### Database Schema
- **`supabase/schema.sql`**: Core schema definitions
  - `agents` table
  - `executions` table
  - `execution_logs` table
- **`supabase/migrations/20241217_conversations_and_settings.sql`**: Builds table definition

---

## 6. Security Considerations

### Row Level Security (RLS)

All tables enforce RLS policies:
- **agents**: Users can only access their own agents
- **builds**: Users can only access their own builds
- **executions**: Users can only access their own executions

### Code Execution

- Code is executed in `isolated-vm` sandbox
- Each execution uses a fresh isolate (no state pollution)
- Memory limit: 128MB
- Timeout: Configurable per step (default 30s, max 5min)
- Console output is captured but not executed

### Credential Management

- Credentials are encrypted in `credentials` table
- Credentials are resolved server-side from user's stored credentials
- Client-provided credentials override server-resolved ones
- Credentials are never logged or exposed in error messages

---

## 7. Workflow Execution Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created: POST /api/agent/run
    Created --> Validated: Validate input
    Validated --> Authenticated: Check auth
    Authenticated --> WorkflowStarted: Start Temporal workflow
    WorkflowStarted --> TopologicalSort: Sort DAG
    TopologicalSort --> ExecutingLevel: Execute level
    ExecutingLevel --> FetchingCode: Code step?
    FetchingCode --> ExecutingCode: Code retrieved
    ExecutingCode --> StepComplete: Code executed
    ExecutingLevel --> CallingIntegration: Integration step?
    CallingIntegration --> StepComplete: API called
    ExecutingLevel --> Transforming: Transform step?
    Transforming --> StepComplete: Data transformed
    StepComplete --> MoreLevels: More levels?
    MoreLevels --> ExecutingLevel: Next level
    MoreLevels --> AllComplete: All complete
    AllComplete --> Stored: Store in executions table
    Stored --> [*]: Return result
```

---

## Summary

This architecture enables:
1. **Reliable Execution**: Temporal ensures workflow steps complete even with failures
2. **Code Persistence**: Compiled TypeScript code is stored in Supabase and fetched on-demand
3. **Security**: RLS policies ensure users can only access their own data
4. **Scalability**: Temporal workers can scale horizontally
5. **Observability**: Execution records and logs are stored for debugging

The key fix documented here (the code fetch gap) ensures that agent code is properly retrieved from the database and executed, rather than using placeholder code.
