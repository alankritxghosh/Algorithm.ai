# Algorithm.ai - Product Overview

## Executive Summary

Algorithm.ai is a platform that builds AI workflow agents for founders through natural language interviews. Users describe what they want their AI agent to do in a conversational interface, and the platform automatically extracts requirements, generates production-ready TypeScript code, creates visual workflows, tests agents through automated QA, and deploys them for immediate use.

---

## Architecture Overview

### High-Level Architecture

The platform follows a three-tier architecture:

1. **Client Layer (Browser)**
   - Next.js 15 App Router with React
   - Zustand for client-side state management
   - ReactFlow for workflow visualization
   - Tailwind CSS + Shadcn/UI for styling

2. **Server Layer (Next.js API Routes & Server Actions)**
   - Next.js API routes for REST endpoints
   - Server actions for AI processing
   - Google Gemini 2.0 for LLM operations
   - Integration handlers for external APIs
   - Secure code sandbox (isolated-vm)

3. **External Services**
   - Supabase (PostgreSQL + Auth)
   - Temporal.io (workflow orchestration)
   - Google Gemini API
   - Integration APIs (OpenAI, Slack, Gmail, Notion, Google Sheets, etc.)

### Component Architecture

**Frontend Structure:**
- `/app/dashboard/new-agent` - Interview flow where users describe their agent
- `/app/dashboard/build/[id]` - Build progress view showing code generation
- `/app/dashboard/agent/[id]` - Agent dashboard with playground, workflow, integrations, and debug tabs
- `/app/dashboard/agents` - List of all user's agents

**Backend Structure:**
- `/app/api/agents/[agentId]/execute` - Execute agent workflows
- `/app/api/agents/[agentId]/debug` - Debug and analyze agent issues
- `/app/api/agents/[agentId]/hotfix` - Apply code fixes
- `/app/api/conversations` - Manage interview conversations
- `/app/api/builds` - Manage agent builds
- `/app/api/credentials` - Manage encrypted API credentials
- `/app/api/billing/usage` - Track usage for billing

**Core Libraries:**
- `/lib/actions/` - Server actions (interview, build, debug)
- `/lib/agents/` - AI agents (architect, gauntlet)
- `/lib/integrations/` - External API handlers
- `/lib/services/` - Supabase service layer
- `/lib/store/` - Zustand stores (client-side state)
- `/temporal/workflows/` - Temporal workflow definitions

---

## What Works (Current Capabilities)

### 1. Interview Engine ✅
- **Natural Language Interview**: Users can describe their agent through a conversational chat interface
- **Real-time Manifest Extraction**: The system extracts structured requirements (goal, audience, integrations, triggers, capabilities) as the conversation progresses
- **Live Context Panel**: Animated updates showing extracted requirements in real-time
- **Sign-off Flow**: Users review a summary (problem statement, solution, workflow steps) before confirming build
- **State Management**: Interview state persists in Zustand store (client-side) and can be synced to Supabase

### 2. Build System ✅
- **Code Generation**: Generates production-ready TypeScript code using Google Gemini 2.0
- **Workflow Generation**: Creates visual workflow definitions with nodes and edges
- **Architect Agent**: Generates problem statement, solution description, and Mermaid diagram
- **Gauntlet QA**: Automated testing pipeline that:
  - Generates test cases from manifest
  - Executes tests against generated code
  - Self-corrects on failures (up to 2 attempts)
  - Returns pass/fail results
- **Build Progress Tracking**: Real-time build state updates (PENDING → BUILDING → GENERATING_CODE → CREATING_WORKFLOW → DEPLOYING → STRESS_TESTING → COMPLETED)

### 3. Agent Dashboard ✅
- **Playground Tab**: Test agents with sample inputs
  - Chat mode for conversational agents
  - Form-based input for automation agents
  - Execution logs and response display
- **Workflow Tab**: Visual node diagram using ReactFlow
  - Custom node types (trigger, action, condition)
  - Node inspector panel
  - Credential status indicators
- **Integrations Tab**: Manage API credentials
  - Add/edit/delete credentials
  - Test connections
  - Encrypted storage (AES-256-GCM)
- **Debug Tab**: Natural language debugging
  - Describe issues in chat
  - AI-powered analysis
  - One-click fix application

### 4. Integration System ✅
**Supported Integrations:**
- OpenAI (chat, completion, embeddings, image generation)
- Anthropic Claude (messages API)
- Google Gemini (generate content)
- Slack (send messages, list channels, get users)
- Gmail (send email, list messages, search)
- Notion (create page, query database, update page)
- Google Sheets (read range, write range, append rows)
- Custom HTTP (any REST API)

**Features:**
- Integration registry with field definitions
- Dynamic credential forms
- Connection testing
- Encrypted credential storage
- Usage tracking for LLM integrations (OpenAI, Anthropic, Gemini)
- Budget checking before LLM calls

### 5. Temporal Workflow Engine ✅
- **Dynamic Workflow Execution**: Executes any valid DAG (Directed Acyclic Graph) defined in JSON format
- **Topological Sorting**: Determines execution order using Kahn's algorithm
- **Parallel Execution**: Runs independent steps in parallel within execution levels
- **State Management**: Maintains execution state throughout workflow
- **Error Handling**: Configurable error policies (abort on failure, continue, etc.)
- **Signals & Queries**: Support for cancel, pause, resume signals and state queries
- **Activity Proxies**: Integration activities, code execution activities, transform activities

### 6. Security Features ✅
- **Row Level Security (RLS)**: All Supabase tables have RLS policies
- **Credential Encryption**: AES-256-GCM encryption for API keys
- **Code Sandboxing**: isolated-vm for secure code execution
- **SSRF Protection**: Blocks internal/private IPs in HTTP requests
- **Rate Limiting**: 100 requests/minute per IP on API routes
- **Input Validation**: Zod schemas for runtime validation
- **Authentication**: Supabase Auth with email/password and OAuth (Google, GitHub)

### 7. Database Schema ✅
**Tables:**
- `profiles` - User profiles (extends auth.users)
- `credentials` - Encrypted integration credentials
- `agents` - Agent definitions and manifests
- `conversations` - Interview sessions
- `messages` - Chat messages within conversations
- `executions` - Workflow execution history
- `execution_logs` - Step-by-step execution logs
- `credential_bindings` - Links credentials to agent nodes
- `builds` - Build records (separate from agents table)

**Features:**
- Automatic profile creation on signup
- Updated_at triggers on all tables
- Indexes for performance
- Foreign key constraints with CASCADE deletes

### 8. Billing & Usage Tracking ✅
- **Usage Tracking**: Tracks token usage for LLM integrations
- **Budget Checking**: Validates user budget before LLM calls
- **Usage API**: `/api/billing/usage` endpoint for retrieving usage data
- **Metadata Storage**: Stores usage with metadata (action type, model, etc.)

---

## What Doesn't Work (Known Issues & Limitations)

### 1. Temporal Worker Not Running ⚠️
- **Issue**: Temporal workflows are defined but the worker may not be running
- **Impact**: Workflow execution via Temporal may not work
- **Status**: Worker script exists (`npm run temporal:worker`) but needs to be started separately
- **Location**: `/src/temporal/worker.ts`

### 2. Code Block Storage Placeholder ⚠️
- **Issue**: In `dynamic-executor.ts`, the `getCodeBlockSource()` function returns placeholder code
- **Impact**: Code execution steps in workflows won't use actual generated code
- **Status**: Needs implementation to retrieve code from database/storage
- **Location**: `/src/temporal/workflows/dynamic-executor.ts:533`

### 3. Expression Evaluator Simplistic ⚠️
- **Issue**: Condition evaluation in workflows uses very basic truthy checks
- **Impact**: Complex conditional logic may not work correctly
- **Status**: Uses placeholder evaluation; needs proper expression parser
- **Location**: `/src/temporal/workflows/dynamic-executor.ts:546`

### 4. Supabase Integration Status ⚠️
- **Issue**: Some services check for Supabase but may work in dev mode without it
- **Impact**: Features may work client-side only (Zustand) but not persist
- **Status**: Mixed - some features require Supabase, others work client-side
- **Note**: Auth middleware has `isAuthRequired()` check that can skip auth in dev

### 5. Mermaid Diagram Generation ⚠️
- **Issue**: Sign-off card mentions Mermaid diagram but may not be fully rendered
- **Impact**: Workflow visualization in sign-off may be incomplete
- **Status**: Mermaid.js is installed but rendering may need verification
- **Location**: `/src/components/interview/sign-off-card.tsx`

### 6. OAuth Integration Status ⚠️
- **Issue**: OAuth routes exist but may need configuration
- **Impact**: Google/GitHub OAuth may not work without proper setup
- **Status**: Routes exist at `/app/api/oauth/` but require Supabase OAuth configuration
- **Documentation**: `/supabase/OAUTH_SETUP.md`

### 7. Build Service Table Mismatch ⚠️
- **Issue**: Build service references a `builds` table, but schema.sql shows `agents` table
- **Impact**: Build persistence may fail if `builds` table doesn't exist
- **Status**: Need to verify if `builds` table exists or if should use `agents` table
- **Location**: `/src/lib/services/build-service.ts` vs `/supabase/schema.sql`

### 8. Test Coverage Gaps ⚠️
- **Issue**: Some test files reference features that may not be fully implemented
- **Impact**: Tests may fail or be skipped
- **Status**: Test infrastructure exists but coverage may be incomplete
- **Location**: `/tests/` directory

### 9. Agent Execution Without Credentials ⚠️
- **Issue**: Agents can be executed in "simulation" mode when credentials are missing
- **Impact**: May give false sense that agent works when it's just simulating
- **Status**: This is intentional but could be clearer to users

### 10. Anthropic & Gemini Handlers ⚠️
- **Issue**: Anthropic and Gemini handlers are implemented in executor but may not be in handlers directory
- **Impact**: These integrations may work but code organization is inconsistent
- **Status**: Handlers exist in executor class, not separate handler files

---

## Backend Architecture Details

### API Routes Structure

**Agent Operations:**
- `POST /api/agents/[agentId]/execute` - Execute agent with input
- `POST /api/agents/[agentId]/debug` - Debug agent issues
- `POST /api/agents/[agentId]/hotfix` - Apply code fixes
- `GET /api/agents/[agentId]/execute` - Get execution history

**Conversation Management:**
- `GET /api/conversations` - List all conversations
- `POST /api/conversations` - Create new conversation
- `GET /api/conversations/[id]` - Get conversation with messages
- `PUT /api/conversations/[id]` - Update conversation
- `DELETE /api/conversations/[id]` - Delete conversation
- `GET /api/conversations/[id]/messages` - Get messages
- `POST /api/conversations/[id]/messages` - Add message

**Build Management:**
- `GET /api/builds` - List all builds
- `POST /api/builds` - Create new build
- `GET /api/builds/[id]` - Get build details
- `PUT /api/builds/[id]` - Update build

**Credential Management:**
- `GET /api/credentials` - List credentials
- `POST /api/credentials` - Create credential
- `GET /api/credentials/[id]` - Get credential
- `PUT /api/credentials/[id]` - Update credential
- `DELETE /api/credentials/[id]` - Delete credential
- `POST /api/credentials/[id]/test` - Test connection

**OAuth:**
- `GET /api/oauth/connect/[provider]` - Initiate OAuth
- `GET /api/oauth/callback/google` - OAuth callback
- `POST /api/oauth/disconnect/[provider]` - Disconnect OAuth
- `GET /api/oauth/status` - Get OAuth status

**Billing:**
- `GET /api/billing/usage` - Get usage statistics

**Agent Run (Legacy?):**
- `POST /api/agent/run` - Start workflow execution
- `GET /api/agent/[id]/status` - Get workflow status

### Server Actions

**Interview Actions** (`/lib/actions/interview.ts`):
- `processInterviewMessage()` - Process user message, extract manifest, return AI response

**Build Actions** (`/lib/actions/build.ts`):
- `generateAgentCodeAction()` - Generate TypeScript code from manifest
- `generateWorkflowAction()` - Generate workflow definition
- `runGauntletAction()` - Run QA tests
- `generateNodesAction()` - Generate ReactFlow nodes/edges

**Debug Actions** (`/lib/actions/debug.ts`):
- `analyzeAgentIssue()` - Analyze agent problems
- `generateFix()` - Generate code fixes
- `generateTestSuggestions()` - Suggest test cases

### Service Layer

**Conversation Service** (`/lib/services/conversation-service.ts`):
- CRUD operations for conversations and messages
- Supabase integration with RLS

**Build Service** (`/lib/services/build-service.ts`):
- CRUD operations for builds
- Build state management

**Credential Service** (`/lib/services/credential-service.ts`):
- Encrypted credential storage
- Credential retrieval and decryption

**Profile Service** (`/lib/services/profile-service.ts`):
- User profile management
- Usage statistics aggregation

**OAuth Service** (`/lib/services/oauth-service.ts`):
- OAuth connection management
- Token refresh handling

**Credential Resolver** (`/lib/services/credential-resolver.ts`):
- Resolves credentials for workflow nodes
- Handles credential bindings

### AI Agents

**Architect Agent** (`/lib/agents/architect.ts`):
- Generates problem statement
- Creates solution description
- Generates Mermaid workflow diagram
- Produces workflow steps list

**Gauntlet QA** (`/lib/agents/gauntlet.ts`):
- Generates test cases from manifest
- Executes tests in sandbox
- Self-corrects failures
- Returns comprehensive test results

### Integration System

**Executor** (`/lib/integrations/executor.ts`):
- Routes to appropriate handler
- Tracks usage for LLM integrations
- Checks budgets before LLM calls
- Handles Anthropic and Gemini directly

**Handlers** (`/lib/integrations/handlers/`):
- `openai.ts` - OpenAI API calls
- `slack.ts` - Slack API calls
- `gmail.ts` - Gmail API calls
- `notion.ts` - Notion API calls
- `sheets.ts` - Google Sheets API calls
- `custom-http.ts` - Generic HTTP requests

**Registry** (`/lib/integrations/registry.ts`):
- Defines all integrations
- Field requirements
- Documentation URLs

### Temporal Workflows

**Dynamic Executor** (`/temporal/workflows/dynamic-executor.ts`):
- Executes DAG-based workflows
- Topological sorting
- Parallel execution
- State management
- Error handling

**Activities** (`/temporal/activities/`):
- `integrations.ts` - Integration activity execution
- Other activities for code execution, transforms

**Worker** (`/temporal/worker.ts`):
- Registers workflows and activities
- Connects to Temporal server

### Security Layer

**Sandbox** (`/lib/sandbox/executor.ts`):
- Uses isolated-vm for code execution
- Timeout and memory limits
- Secure execution environment

**Crypto** (`/lib/utils/crypto.ts`):
- AES-256-GCM encryption
- PBKDF2 key derivation
- Credential encryption/decryption

**Auth Middleware** (`/lib/auth/middleware.ts`):
- Supabase session validation
- User ID extraction
- Dev mode bypass

---

## Data Flow

### Interview Flow
1. User types message in chat interface
2. Client calls `processInterviewMessage()` server action
3. Server sends to Gemini API with interview prompt
4. Server extracts manifest from response
5. Server returns AI response and manifest updates
6. Client updates Zustand store
7. Live manifest panel updates in real-time
8. When ready, user confirms sign-off
9. System generates architect summary
10. Build process begins

### Build Flow
1. Sign-off confirmed → build record created
2. Architect agent generates summary
3. Code generator creates TypeScript code
4. Workflow generator creates node/edge structure
5. Gauntlet QA runs tests
6. If tests fail, self-correction attempts (up to 2)
7. Build marked as COMPLETED
8. Agent deployed and available in dashboard

### Execution Flow
1. User provides input in playground
2. Client calls `/api/agents/[id]/execute`
3. Server checks for credentials
4. If credentials exist: execute with real integrations
5. If no credentials: simulate execution
6. Response returned to client
7. Execution logged to database

### Workflow Execution (Temporal)
1. Workflow definition provided to Temporal
2. Topological sort determines execution order
3. Steps executed level by level (parallel within levels)
4. Each step calls appropriate activity
5. Activities execute integrations or code
6. Results passed to next steps
7. Final output returned
8. State queryable throughout execution

---

## Technology Stack

**Frontend:**
- Next.js 15 (App Router)
- React 18
- TypeScript (Strict Mode)
- Tailwind CSS
- Shadcn/UI (Zinc theme)
- Zustand (state management)
- ReactFlow (workflow visualization)
- Framer Motion (animations)
- Mermaid.js (diagrams)

**Backend:**
- Next.js API Routes
- Next.js Server Actions
- Google Gemini 2.0 API
- Supabase (PostgreSQL + Auth)
- Temporal.io (workflow orchestration)

**Security:**
- isolated-vm (code sandbox)
- Web Crypto API (encryption)
- Row Level Security (RLS)
- Rate limiting middleware

**Development:**
- TypeScript
- Zod (validation)
- ESLint
- Mocha (testing)
- K6 (load testing)

---

## Environment Requirements

**Required:**
- Node.js 18+
- Google Gemini API key
- Supabase project (for production)

**Optional:**
- Temporal server (for workflow execution)
- OAuth credentials (for OAuth integrations)

**Environment Variables:**
- `GOOGLE_GENERATIVE_AI_API_KEY` - Required
- `NEXT_PUBLIC_SUPABASE_URL` - For Supabase
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - For Supabase
- `SUPABASE_SERVICE_ROLE_KEY` - For Supabase
- `TEMPORAL_ADDRESS` - For Temporal
- `TEMPORAL_NAMESPACE` - For Temporal
- `TEMPORAL_TASK_QUEUE` - For Temporal
- `TEMPORAL_ENCRYPTION_KEY` - For Temporal

---

## Summary

Algorithm.ai is a sophisticated platform with a solid foundation. The core interview and build systems work well, the integration system is comprehensive, and the security measures are robust. However, there are some gaps in the Temporal workflow execution (worker may not be running, placeholder code storage), and some features may need Supabase to be fully functional. The platform is production-ready for the core use case (interview → build → deploy) but may need additional work for advanced workflow execution features.







