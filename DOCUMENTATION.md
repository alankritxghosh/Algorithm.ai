# Algorithm.ai - Complete Technical Documentation

> **Version:** 2.0  
> **Last Updated:** January 2025  
> **Status:** Production Build

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Architecture](#2-architecture)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [Core Concepts](#5-core-concepts)
6. [Data Flow](#6-data-flow)
7. [Type System](#7-type-system)
8. [State Management](#8-state-management)
9. [API Reference](#9-api-reference)
10. [Components Reference](#10-components-reference)
11. [Integration System](#11-integration-system)
12. [AI System](#12-ai-system)
13. [Security](#13-security)
14. [Setup & Configuration](#14-setup--configuration)
15. [Development Guide](#15-development-guide)

---

## 1. Product Overview

### What is Algorithm.ai?

Algorithm.ai is a platform that **builds AI workforce agents for founders via natural language interviews**. Users describe what they want their AI agent to do through a conversational interface, and the platform automatically:

1. Extracts structured requirements from the conversation
2. Generates production-ready TypeScript code
3. Creates a visual workflow representation
4. Tests the agent through automated QA (The Gauntlet)
5. Deploys the agent for immediate use
6. Allows real-world integration via API credentials

### Key Value Proposition

- **No-code agent creation**: Build AI agents by simply describing what you need
- **Production-ready output**: Generated code runs in Next.js serverless functions
- **Real integrations**: Connect to Slack, Gmail, OpenAI, Notion, and more
- **Self-healing**: Agents can be debugged and fixed through natural language

### User Journey

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   1. Interview  │────▶│    2. Build     │────▶│   3. Deploy     │
│                 │     │                 │     │                 │
│ User describes  │     │ System generates│     │ Agent goes live │
│ their agent     │     │ code & workflow │     │ with dashboard  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                      │                       │
         ▼                      ▼                       ▼
   Chat Interface         Build Progress          Agent Dashboard
   Live Manifest          Code Preview            - Playground
   Sign-off Card          QA Testing              - Workflow
                          Deployment              - Integrations
                                                  - Debug & Fix
```

---

## 2. Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                             │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────┐ │
│  │  Interview  │  │    Build    │  │    Agent    │  │   Stores   │ │
│  │    Page     │  │    View     │  │  Dashboard  │  │  (Zustand) │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────┬──────┘ │
│         │                │                │                │        │
│         └────────────────┼────────────────┼────────────────┘        │
│                          │                │                          │
│                          ▼                ▼                          │
│                    Server Actions    API Routes                      │
└─────────────────────────────┬───────────────┬───────────────────────┘
                              │               │
                              ▼               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         SERVER (Next.js)                             │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────┐ │
│  │  Interview  │  │    Build    │  │   Execute   │  │   Debug    │ │
│  │   Action    │  │   Actions   │  │    Route    │  │   Route    │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────┬──────┘ │
│         │                │                │                │        │
│         └────────────────┼────────────────┼────────────────┘        │
│                          │                │                          │
│                          ▼                ▼                          │
│                    AI Agents         Integrations                    │
│                    (Gemini)          (External APIs)                 │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      EXTERNAL SERVICES                               │
├─────────────────────────────────────────────────────────────────────┤
│  Google Gemini  │  OpenAI  │  Slack  │  Gmail  │  Notion  │  etc.  │
└─────────────────────────────────────────────────────────────────────┘
```

### Component Architecture

```
src/
├── app/                          # Next.js App Router
│   ├── page.tsx                  # Landing → redirects to dashboard
│   ├── layout.tsx                # Root layout with providers
│   ├── dashboard/
│   │   ├── new-agent/            # Interview flow
│   │   ├── build/[id]/           # Build progress view
│   │   └── agent/[id]/           # Agent dashboard
│   └── api/agents/[agentId]/     # API routes
│       ├── execute/              # Run agent
│       ├── debug/                # Debug & analyze
│       └── hotfix/               # Apply code fixes
│
├── components/
│   ├── interview/                # Interview phase components
│   ├── build/                    # Build phase components
│   ├── agent/                    # Agent dashboard components
│   └── ui/                       # Shadcn UI primitives
│
└── lib/
    ├── actions/                  # Server actions
    ├── agents/                   # AI agent logic
    ├── ai/                       # Gemini client & prompts
    ├── integrations/             # External API handlers
    ├── store/                    # Zustand stores
    ├── types/                    # TypeScript types
    └── utils/                    # Utilities
```

---

## 3. Tech Stack

| Category | Technology | Purpose |
|----------|------------|---------|
| **Framework** | Next.js 15 (App Router) | Full-stack React framework |
| **Language** | TypeScript (Strict) | Type-safe development |
| **Styling** | Tailwind CSS | Utility-first CSS |
| **UI Components** | Shadcn/UI (Zinc theme) | Pre-built accessible components |
| **State Management** | Zustand + Persist | Client-side state with localStorage |
| **AI Runtime** | Google Gemini API | LLM for code generation & chat |
| **Visualization** | ReactFlow | Workflow node visualization |
| **Diagrams** | Mermaid.js | Flowchart rendering |
| **Icons** | Lucide React | Consistent iconography |
| **Validation** | Zod | Runtime type validation |
| **Encryption** | Web Crypto API | AES-256-GCM for credentials |

### Why These Choices?

- **Next.js 15**: Server components, server actions, and API routes in one framework
- **Zustand**: Simpler than Redux, works well with persistence middleware
- **Gemini**: Cost-effective, capable model with good code generation
- **ReactFlow**: Industry-standard for node-based workflow editors
- **Zod**: Runtime validation that integrates with TypeScript

---

## 4. Project Structure

```
algorithm-ai/
├── src/
│   ├── app/                              # Next.js App Router pages
│   │   ├── page.tsx                      # Home (redirects to dashboard)
│   │   ├── layout.tsx                    # Root layout + providers
│   │   ├── globals.css                   # Global styles (Zinc theme)
│   │   ├── error.tsx                     # Error boundary
│   │   ├── global-error.tsx              # Global error handler
│   │   │
│   │   ├── dashboard/
│   │   │   ├── layout.tsx                # Dashboard layout
│   │   │   ├── new-agent/
│   │   │   │   ├── page.tsx              # Interview page
│   │   │   │   ├── new-agent-client.tsx  # Client component
│   │   │   │   ├── loading.tsx           # Loading state
│   │   │   │   └── not-found.tsx         # 404 page
│   │   │   ├── build/[id]/
│   │   │   │   ├── page.tsx              # Build progress page
│   │   │   │   └── build-view-client.tsx # Client component
│   │   │   └── agent/[id]/
│   │   │       ├── page.tsx              # Agent dashboard page
│   │   │       └── agent-dashboard-client.tsx
│   │   │
│   │   └── api/agents/[agentId]/
│   │       ├── execute/route.ts          # POST: Run agent
│   │       ├── debug/route.ts            # POST: Debug agent
│   │       └── hotfix/route.ts           # POST: Apply fixes
│   │
│   ├── components/
│   │   ├── interview/
│   │   │   ├── chat-interface.tsx        # Chat UI for interview
│   │   │   ├── live-manifest.tsx         # Real-time requirements panel
│   │   │   └── sign-off-card.tsx         # Confirmation card
│   │   │
│   │   ├── build/
│   │   │   ├── build-progress.tsx        # Build status & logs
│   │   │   ├── build-logs.tsx            # Log viewer
│   │   │   ├── code-preview.tsx          # Generated code viewer
│   │   │   └── agent-config.tsx          # Manifest display
│   │   │
│   │   ├── agent/
│   │   │   ├── playground.tsx            # Test agent interface
│   │   │   ├── workflow-visualizer.tsx   # ReactFlow diagram
│   │   │   ├── debug-terminal.tsx        # Debug chat interface
│   │   │   ├── credential-manager.tsx    # API key management
│   │   │   └── integration-badge.tsx     # Credential status
│   │   │
│   │   ├── conversation/
│   │   │   └── conversation-sidebar.tsx  # Previous conversations
│   │   │
│   │   ├── ui/                           # Shadcn UI components
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── input.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── scroll-area.tsx
│   │   │   └── separator.tsx
│   │   │
│   │   └── providers.tsx                 # Context providers
│   │
│   └── lib/
│       ├── actions/
│       │   ├── interview.ts              # Process interview messages
│       │   ├── build.ts                  # Generate code & workflow
│       │   └── debug.ts                  # Analyze & fix code
│       │
│       ├── agents/
│       │   ├── architect.ts              # Summary generation
│       │   └── gauntlet.ts               # QA test pipeline
│       │
│       ├── ai/
│       │   ├── gemini-client.ts          # Gemini API client
│       │   └── prompts.ts                # System prompts
│       │
│       ├── integrations/
│       │   ├── index.ts                  # Module exports
│       │   ├── registry.ts               # Integration definitions
│       │   ├── executor.ts               # Execution router
│       │   └── handlers/
│       │       ├── index.ts
│       │       ├── openai.ts
│       │       ├── slack.ts
│       │       ├── gmail.ts
│       │       ├── notion.ts
│       │       ├── sheets.ts
│       │       └── custom-http.ts
│       │
│       ├── store/
│       │   ├── interview-store.ts        # Interview state
│       │   ├── conversation-store.ts     # Conversation history
│       │   ├── build-store.ts            # Build state
│       │   ├── execution-store.ts        # Execution logs
│       │   └── credential-store.ts       # Encrypted credentials
│       │
│       ├── types/
│       │   └── agent-schema.ts           # All TypeScript types & Zod schemas
│       │
│       ├── hooks/
│       │   └── use-mounted.ts            # Hydration helper
│       │
│       ├── utils/
│       │   ├── crypto.ts                 # Encryption utilities
│       │   └── build-processor.ts        # Build queue processor
│       │
│       ├── supabase/
│       │   ├── client.ts                 # Supabase client (stubbed)
│       │   └── suppress-error.ts         # Error suppression
│       │
│       └── utils.ts                      # General utilities (cn)
│
├── public/                               # Static assets
├── package.json                          # Dependencies
├── tsconfig.json                         # TypeScript config
├── tailwind.config.ts                    # Tailwind config
├── next.config.js                        # Next.js config
├── postcss.config.js                     # PostCSS config
├── README.md                             # Quick start guide
├── SETUP_GUIDE.md                        # Setup instructions
├── IMPLEMENTATION_SUMMARY.md             # Phase 1 summary
└── DOCUMENTATION.md                      # This file
```

---

## 5. Core Concepts

### 5.1 Interview Phase

The interview is a conversational process where users describe their desired agent.

**State Machine:**
```
AWAITING_INPUT → ANALYZING → PROBING → READY_FOR_SIGNOFF → COMPLETED
```

**Key Components:**
- `chat-interface.tsx`: Chat UI with message history
- `live-manifest.tsx`: Real-time extracted requirements
- `sign-off-card.tsx`: Final confirmation with workflow preview

**Data Extracted (ProjectManifest):**
```typescript
interface ProjectManifest {
  goal: string;                    // What the agent does
  target_audience: string;         // Who uses it
  integrations: string[];          // APIs/services needed
  triggers: string[];              // Activation events
  required_capabilities: string[]; // What it must be able to do
  type: "chat" | "automation";     // Agent runtime type
  inputs?: ManifestInput[];        // Input field definitions
}
```

### 5.2 Build Phase

The build phase transforms the manifest into working code.

**Build State Machine:**
```
PENDING → BUILDING → GENERATING_CODE → CREATING_WORKFLOW → DEPLOYING → STRESS_TESTING → COMPLETED | FAILED
```

**Build Pipeline:**
1. **Architect Agent**: Generates problem statement, solution, and Mermaid diagram
2. **Code Generator**: Creates TypeScript agent class
3. **Workflow Generator**: Creates node/edge structure for visualization
4. **Gauntlet QA**: Runs synthetic tests and self-corrects failures
5. **Deployment**: Marks agent as ready for use

### 5.3 Agent Dashboard

The dashboard provides tools to interact with and manage deployed agents.

**Tabs:**
| Tab | Purpose |
|-----|---------|
| **Playground** | Test the agent with sample inputs |
| **Workflow** | Visual node diagram (ReactFlow) |
| **Integrations** | Manage API credentials |
| **Debug & Fix** | Report issues and apply fixes |

### 5.4 Integration System

Connects agents to real external services via stored API credentials.

**Supported Integrations:**
| Type | Service | Auth Method |
|------|---------|-------------|
| `openai` | OpenAI API | API Key |
| `anthropic` | Anthropic Claude | API Key |
| `gemini` | Google Gemini | API Key |
| `slack` | Slack | Bot Token |
| `gmail` | Gmail API | OAuth Token |
| `notion` | Notion API | Integration Token |
| `google_sheets` | Google Sheets | OAuth Token |
| `custom_http` | Any REST API | Configurable |

---

## 6. Data Flow

### 6.1 Interview Flow

```
User Message
     │
     ▼
┌─────────────────────────┐
│  chat-interface.tsx     │
│  (captures user input)  │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  interview.ts           │
│  (server action)        │
│  - Sends to Gemini      │
│  - Parses response      │
│  - Extracts manifest    │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  interview-store.ts     │
│  - Updates messages     │
│  - Merges manifest      │
│  - Updates phase        │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  live-manifest.tsx      │
│  (displays updates)     │
└─────────────────────────┘
```

### 6.2 Build Flow

```
Sign-off Confirmed
     │
     ▼
┌─────────────────────────┐
│  build-store.ts         │
│  - Creates build record │
│  - Sets state: PENDING  │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  build-processor.ts     │
│  (orchestrates build)   │
└───────────┬─────────────┘
            │
     ┌──────┼──────┐
     ▼      ▼      ▼
┌────────┐ ┌────────┐ ┌────────┐
│Architect│ │ Code  │ │Workflow│
│ Agent  │ │ Gen   │ │  Gen   │
└────┬───┘ └───┬────┘ └───┬────┘
     │         │          │
     └────┬────┴────┬─────┘
          │         │
          ▼         ▼
    ┌────────────────────┐
    │    gauntlet.ts     │
    │    (QA testing)    │
    └─────────┬──────────┘
              │
              ▼
    ┌────────────────────┐
    │  build-store.ts    │
    │  state: COMPLETED  │
    └────────────────────┘
```

### 6.3 Execution Flow

```
User Input (Playground)
     │
     ▼
┌─────────────────────────┐
│  playground.tsx         │
│  - Captures input       │
│  - Sends to API         │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  /api/agents/[id]/execute│
│  - Checks for creds     │
│  - Routes to handler    │
└───────────┬─────────────┘
            │
     ┌──────┴──────┐
     ▼             ▼
┌──────────┐  ┌──────────┐
│  Real    │  │ Simulate │
│ Execute  │  │ (no creds)│
└────┬─────┘  └────┬─────┘
     │             │
     └──────┬──────┘
            │
            ▼
┌─────────────────────────┐
│  Response to client     │
└─────────────────────────┘
```

---

## 7. Type System

All types are defined in `src/lib/types/agent-schema.ts`.

### 7.1 Core Types

```typescript
// Interview phase states
type InterviewState = 
  | "AWAITING_INPUT" 
  | "ANALYZING" 
  | "PROBING" 
  | "READY_FOR_SIGNOFF" 
  | "COMPLETED";

// Build phase states
type BuildState = 
  | "PENDING" 
  | "BUILDING" 
  | "GENERATING_CODE" 
  | "CREATING_WORKFLOW" 
  | "DEPLOYING" 
  | "STRESS_TESTING" 
  | "COMPLETED" 
  | "FAILED";

// Agent runtime type
type AgentType = "chat" | "automation";
```

### 7.2 Project Manifest

```typescript
interface ProjectManifest {
  goal: string;
  target_audience: string;
  integrations: string[];
  triggers: string[];
  required_capabilities: string[];
  type: AgentType;
  inputs?: ManifestInput[];
}

interface ManifestInput {
  name: string;
  type: "string" | "number" | "boolean" | "json";
  required: boolean;
  description?: string;
  default?: any;
}
```

### 7.3 Agent Build

```typescript
interface AgentBuild {
  id: string;
  conversationId: string;
  manifest: ProjectManifest;
  state: BuildState;
  code?: string;
  workflow?: string;
  nodes: AgentNode[];
  edges: AgentEdge[];
  logs: BuildLog[];
  version: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  deployedAt?: Date;
}
```

### 7.4 Workflow Nodes & Edges

```typescript
interface AgentNode {
  id: string;
  type: "trigger" | "action" | "condition";
  position: { x: number; y: number };
  data: {
    label: string;
    description?: string;
    code?: string;
    integration?: string;
    config?: Record<string, any>;
  };
}

interface AgentEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
}
```

### 7.5 Execution Types

```typescript
interface Execution {
  id: string;
  agentId: string;
  status: "running" | "success" | "failed";
  input: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
}

interface ExecutionLog {
  id: string;
  executionId: string;
  nodeId: string;
  status: "pending" | "running" | "success" | "failed";
  input?: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  timestamp: Date;
  durationMs?: number;
}
```

### 7.6 Credential Types

```typescript
type IntegrationType = 
  | "openai" 
  | "anthropic" 
  | "gemini" 
  | "slack" 
  | "gmail" 
  | "notion" 
  | "google_sheets" 
  | "custom_http";

interface IntegrationCredential {
  id: string;
  type: IntegrationType;
  name: string;
  encryptedData: string;  // AES-256-GCM encrypted
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface CredentialData {
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
  baseUrl?: string;
  // ... other fields
}

interface NodeCredentialBinding {
  nodeId: string;
  credentialId: string;
  integrationName: string;
}
```

### 7.7 Zod Schemas

```typescript
// Runtime validation for manifest
const ProjectManifestSchema = z.object({
  goal: z.string().min(1, "Goal is required"),
  target_audience: z.string().default(""),
  integrations: z.array(z.string()).default([]),
  triggers: z.array(z.string()).default([]),
  required_capabilities: z.array(z.string()).default([]),
  type: z.enum(["chat", "automation"]).default("automation"),
  inputs: z.array(ManifestInputSchema).optional(),
});
```

---

## 8. State Management

All state is managed using Zustand with persistence middleware.

### 8.1 Interview Store

**File:** `src/lib/store/interview-store.ts`

**Purpose:** Manages interview conversation state

```typescript
interface InterviewStore {
  // State
  conversationId: string | null;
  messages: Message[];
  manifest: ProjectManifest;
  phase: InterviewState;
  
  // Actions
  setConversationId: (id: string) => void;
  addMessage: (message: Omit<Message, "id" | "timestamp">) => void;
  updateManifest: (partial: Partial<ProjectManifest>) => void;
  setPhase: (phase: InterviewState) => void;
  reset: () => void;
}
```

**Persistence:** `interview-storage` in localStorage

### 8.2 Build Store

**File:** `src/lib/store/build-store.ts`

**Purpose:** Manages agent build state

```typescript
interface BuildStore {
  // State
  builds: AgentBuild[];
  currentBuildId: string | null;
  
  // Actions
  createBuild: (conversationId: string, manifest: ProjectManifest) => string;
  updateBuildState: (id: string, state: BuildState) => void;
  addBuildLog: (id: string, log: BuildLog) => void;
  updateBuildCode: (id: string, code: string) => void;
  updateBuildNodes: (id: string, nodes: AgentNode[], edges: AgentEdge[]) => void;
  markDeployed: (id: string) => void;
  getBuild: (id: string) => AgentBuild | null;
  getDeployedAgents: () => AgentBuild[];
  deleteBuild: (id: string) => void;
}
```

**Persistence:** `build-storage` in localStorage

### 8.3 Execution Store

**File:** `src/lib/store/execution-store.ts`

**Purpose:** Tracks agent execution history

```typescript
interface ExecutionStore {
  executions: Execution[];
  executionLogs: ExecutionLog[];
  
  startExecution: (agentId: string, input: Record<string, any>) => string;
  completeExecution: (executionId: string, output: Record<string, any>) => void;
  failExecution: (executionId: string, error: string) => void;
  getExecutionsByAgent: (agentId: string) => Execution[];
}
```

**Persistence:** `execution-storage` in localStorage

### 8.4 Credential Store

**File:** `src/lib/store/credential-store.ts`

**Purpose:** Manages encrypted API credentials

```typescript
interface CredentialStore {
  credentials: IntegrationCredential[];
  agentConfigs: AgentCredentialConfig[];
  
  addCredential: (type, name, data) => Promise<string>;
  updateCredential: (id, data) => Promise<void>;
  deleteCredential: (id) => void;
  getDecryptedCredential: (id) => Promise<CredentialData | null>;
  bindToNode: (agentId, nodeId, credentialId, integrationName) => void;
  hasCredentialFor: (integrationName) => boolean;
}
```

**Persistence:** `credential-storage` in localStorage (encrypted)

### 8.5 Conversation Store

**File:** `src/lib/store/conversation-store.ts`

**Purpose:** Tracks conversation history for sidebar

---

## 9. API Reference

### 9.1 Execute Agent

**Endpoint:** `POST /api/agents/[agentId]/execute`

**Purpose:** Run an agent with given input

**Request Body:**
```typescript
{
  input: Record<string, any>;           // Agent input
  credentials?: CredentialData;          // Decrypted credentials (optional)
  integrationAction?: {                  // For direct integration calls
    type: IntegrationType;
    action: string;
    params: Record<string, any>;
  };
}
```

**Response:**
```typescript
{
  success: boolean;
  output: any;
  error?: string;
  executionId: string;
  duration: number;
  mode: "integration" | "simulation";
}
```

### 9.2 Debug Agent

**Endpoint:** `POST /api/agents/[agentId]/debug`

**Purpose:** Analyze agent issues and suggest fixes

**Request Body:**
```typescript
{
  feedback: string;                // User's issue description
  code: string;                    // Current agent code
  manifest: ProjectManifest;       // Agent specification
}
```

**Response:**
```typescript
{
  analysis: string;                // Issue analysis
  suggestedFix?: string;           // Corrected code
  canAutoFix: boolean;             // Whether fix can be auto-applied
}
```

### 9.3 Apply Hotfix

**Endpoint:** `POST /api/agents/[agentId]/hotfix`

**Purpose:** Apply a code fix to the agent

**Request Body:**
```typescript
{
  code: string;                    // Current code
  feedback: string;                // Fix instructions
  manifest: ProjectManifest;       // Agent specification
}
```

**Response:**
```typescript
{
  fixedCode: string;               // Corrected code
  changes: string;                 // Description of changes
  newVersion: string;              // Updated version number
}
```

### 9.4 Get Execution History

**Endpoint:** `GET /api/agents/[agentId]/execute`

**Purpose:** Retrieve execution history for an agent

**Response:**
```typescript
{
  agentId: string;
  executions: {
    id: string;
    status: string;
    startedAt: string;
    duration: number;
  }[];
  total: number;
}
```

---

## 10. Components Reference

### 10.1 Interview Components

#### ChatInterface
**File:** `src/components/interview/chat-interface.tsx`

**Purpose:** Handles the conversational UI for the interview

**Props:**
```typescript
interface ChatInterfaceProps {
  onSignOff?: () => void;
}
```

**Features:**
- Message history display
- Input field with send button
- Loading states during AI processing
- Triggers sign-off flow

#### LiveManifest
**File:** `src/components/interview/live-manifest.tsx`

**Purpose:** Displays extracted requirements in real-time

**Features:**
- Animated badge additions
- Category sections (Goal, Audience, Integrations, etc.)
- Empty state handling

#### SignOffCard
**File:** `src/components/interview/sign-off-card.tsx`

**Purpose:** Final confirmation before build

**Features:**
- Problem/solution summary (from Architect)
- Workflow steps preview
- Mermaid diagram
- Confirm/Edit buttons

### 10.2 Build Components

#### BuildProgress
**File:** `src/components/build/build-progress.tsx`

**Purpose:** Shows build pipeline progress

**Features:**
- Step-by-step progress indicator
- Current state highlighting
- Log stream integration

#### CodePreview
**File:** `src/components/build/code-preview.tsx`

**Purpose:** Displays generated TypeScript code

**Features:**
- Syntax highlighting (via pre/code)
- Copy to clipboard
- Expandable view

#### AgentConfig
**File:** `src/components/build/agent-config.tsx`

**Purpose:** Displays the agent manifest

### 10.3 Agent Dashboard Components

#### Playground
**File:** `src/components/agent/playground.tsx`

**Purpose:** Interactive testing interface

**Features:**
- **Chat mode**: Conversational interface for chat agents
- **Automation mode**: Form-based input for automation agents
- Execution logs
- Response display

#### WorkflowVisualizer
**File:** `src/components/agent/workflow-visualizer.tsx`

**Purpose:** Visual node diagram of agent workflow

**Features:**
- ReactFlow canvas
- Custom node types (trigger, action, condition)
- Node inspector panel
- Credential status indicators
- MiniMap and controls

#### CredentialManager
**File:** `src/components/agent/credential-manager.tsx`

**Purpose:** Full-page credential management

**Features:**
- List stored credentials
- Add new credentials (dynamic form)
- Test connection
- Edit/delete credentials
- Integration registry display

#### DebugTerminal
**File:** `src/components/agent/debug-terminal.tsx`

**Purpose:** Debug and fix agent issues

**Features:**
- Chat interface for describing issues
- AI-powered analysis
- One-click fix application
- Version tracking

---

## 11. Integration System

### 11.1 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Integration System                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐ │
│  │  Registry   │    │  Executor   │    │     Handlers        │ │
│  │  (defs)     │───▶│  (router)   │───▶│  (implementations)  │ │
│  └─────────────┘    └─────────────┘    └─────────────────────┘ │
│                                                                  │
│  ┌─────────────┐    ┌─────────────┐                             │
│  │ Credential  │    │   Crypto    │                             │
│  │   Store     │───▶│  (encrypt)  │                             │
│  └─────────────┘    └─────────────┘                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 11.2 Registry

**File:** `src/lib/integrations/registry.ts`

Defines all supported integrations with their field requirements:

```typescript
const INTEGRATION_REGISTRY: Record<IntegrationType, IntegrationDefinition> = {
  openai: {
    type: "openai",
    name: "OpenAI",
    description: "GPT-4, DALL-E, and other OpenAI models",
    requiredFields: [
      { key: "apiKey", label: "API Key", type: "password", placeholder: "sk-..." }
    ],
    docsUrl: "https://platform.openai.com/api-keys"
  },
  // ... other integrations
};
```

### 11.3 Handlers

Each integration has a dedicated handler:

| Handler | Actions |
|---------|---------|
| `openai.ts` | chat, complete, embed, image |
| `slack.ts` | sendMessage, listChannels, getUser |
| `gmail.ts` | sendEmail, listMessages, searchMessages |
| `notion.ts` | createPage, queryDatabase, updatePage |
| `sheets.ts` | readRange, writeRange, appendRows |
| `custom-http.ts` | request (any HTTP method) |

### 11.4 Executor

**File:** `src/lib/integrations/executor.ts`

Routes execution to appropriate handlers:

```typescript
class IntegrationExecutor {
  async execute(
    type: IntegrationType,
    credentials: CredentialData,
    action: string,
    params: Record<string, any>
  ): Promise<IntegrationResult>
  
  async testConnection(
    type: IntegrationType,
    credentials: CredentialData
  ): Promise<IntegrationResult>
}
```

### 11.5 Encryption

**File:** `src/lib/utils/crypto.ts`

All credentials are encrypted using AES-256-GCM:

```typescript
// Key derivation (PBKDF2, 100,000 iterations)
async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey>

// Encryption
async function encrypt(data: string, password: string): Promise<string>

// Decryption
async function decrypt(encryptedData: string, password: string): Promise<string>

// High-level helpers
async function encryptCredential(data: Record<string, any>): Promise<string>
async function decryptCredential(encryptedData: string): Promise<Record<string, any>>
```

---

## 12. AI System

### 12.1 Gemini Client

**File:** `src/lib/ai/gemini-client.ts`

```typescript
// Interview model (higher temperature for conversation)
const getGemini25Pro = () => geminiClient.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: { temperature: 0.7, topP: 0.95, topK: 40 }
});

// Build model (lower temperature for precision)
const getGemini3Pro = () => geminiClient.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: { temperature: 0.3, topP: 0.9, topK: 40 }
});
```

### 12.2 System Prompts

**File:** `src/lib/ai/prompts.ts`

**Interviewer Prompt:** Extracts structured manifest from conversation

**Architect Prompt:** Generates problem statement, solution, and Mermaid diagram

### 12.3 Architect Agent

**File:** `src/lib/agents/architect.ts`

Generates comprehensive summary when user confirms sign-off:

```typescript
interface ArchitectSummary {
  problemStatement: string;
  proposedSolution: string;
  workflowSteps: string[];
  mermaidDiagram: string;
}
```

### 12.4 Gauntlet (QA Pipeline)

**File:** `src/lib/agents/gauntlet.ts`

Automated quality assurance:

1. **Generate test cases** from manifest
2. **Execute tests** against generated code
3. **Self-correct** on failures (up to 2 attempts)
4. **Return results** with pass/fail status

```typescript
interface GauntletResult {
  passed: boolean;
  testCases: GauntletTestCase[];
  attempts: number;
  finalCode?: string;
}
```

---

## 13. Security

### 13.1 Credential Encryption

- **Algorithm:** AES-256-GCM (via Web Crypto API)
- **Key Derivation:** PBKDF2 with 100,000 iterations
- **Salt:** 16 bytes, randomly generated per encryption
- **IV:** 12 bytes, randomly generated per encryption

### 13.2 Storage

- Credentials stored in localStorage (encrypted)
- Encryption key auto-generated and stored separately
- Future: Migration to Supabase server-side storage

### 13.3 API Key Handling

- Keys never logged (sanitized in all handlers)
- Displayed masked in UI (last 4 chars only)
- Decrypted only when needed for execution

### 13.4 Best Practices

1. Environment variables for server-side keys
2. No credentials in git (`.env.local` in `.gitignore`)
3. HTTPS required in production
4. Input validation with Zod schemas

---

## 14. Setup & Configuration

### 14.1 Prerequisites

- Node.js 18+
- npm or yarn
- Google Cloud account (for Gemini API)

### 14.2 Environment Variables

Create `.env.local`:

```env
# Required: Gemini API Key
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key

# Optional: For future Supabase integration
# NEXT_PUBLIC_SUPABASE_URL=
# NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

### 14.3 Installation

```bash
# Clone repository
git clone <repo-url>
cd algorithm-ai

# Install dependencies
npm install

# Start development server
npm run dev
```

### 14.4 Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

---

## 15. Development Guide

### 15.1 Adding a New Integration

1. **Add type to schema:**
```typescript
// src/lib/types/agent-schema.ts
export type IntegrationType = 
  | "openai"
  | "new_service"  // Add here
  // ...
```

2. **Add definition to registry:**
```typescript
// src/lib/integrations/registry.ts
export const INTEGRATION_REGISTRY = {
  new_service: {
    type: "new_service",
    name: "New Service",
    description: "...",
    requiredFields: [...]
  }
};
```

3. **Create handler:**
```typescript
// src/lib/integrations/handlers/new-service.ts
export async function executeNewService(
  credentials: CredentialData,
  actionConfig: NewServiceAction
): Promise<IntegrationResult> {
  // Implementation
}
```

4. **Register in executor:**
```typescript
// src/lib/integrations/executor.ts
case "new_service":
  return executeNewService(credentials, actionConfig);
```

### 15.2 Adding a New Store

```typescript
// src/lib/store/new-store.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface NewStore {
  // State
  data: any[];
  
  // Actions
  addData: (item: any) => void;
}

export const useNewStore = create<NewStore>()(
  persist(
    (set, get) => ({
      data: [],
      addData: (item) => set((state) => ({ 
        data: [...state.data, item] 
      })),
    }),
    {
      name: "new-storage",
      // Custom serialization if needed
    }
  )
);
```

### 15.3 Adding a New Component

```typescript
// src/components/feature/new-component.tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";

interface NewComponentProps {
  data: any;
  onAction: () => void;
}

export function NewComponent({ data, onAction }: NewComponentProps) {
  const [state, setState] = useState(null);
  
  return (
    <Card className="bg-zinc-900 border-zinc-800">
      {/* Component content */}
    </Card>
  );
}
```

### 15.4 Code Style Guidelines

1. **TypeScript Strict Mode**: No `any` types except in edge cases
2. **Functional Components**: Use hooks, not class components
3. **Server Actions**: Mark with `"use server"` at top of file
4. **Client Components**: Mark with `"use client"` at top of file
5. **Error Handling**: Always use try-catch with proper error messages
6. **Logging**: Use console.log for debugging, but sanitize sensitive data

### 15.5 Testing

Currently, testing is handled by:
1. **Gauntlet QA**: Automated synthetic tests for generated agents
2. **TypeScript**: Compile-time type checking
3. **ESLint**: Code quality and consistency

Future: Add Jest/Vitest for unit and integration tests.

---

## Appendix A: Glossary

| Term | Definition |
|------|------------|
| **Agent** | An AI-powered automation that performs tasks |
| **Manifest** | Structured requirements extracted from interview |
| **Gauntlet** | Automated QA pipeline that tests generated code |
| **Architect** | AI agent that summarizes and visualizes the agent design |
| **Node** | Visual element in the workflow diagram |
| **Edge** | Connection between nodes in workflow |
| **Credential** | Encrypted API key or token for integrations |
| **Execution** | A single run of an agent with input/output |

---

## Appendix B: Troubleshooting

### Build Fails with Environment Variable Error

**Error:** `GOOGLE_GENERATIVE_AI_API_KEY is not set`

**Solution:** Ensure `.env.local` contains the API key and restart the dev server.

### Credentials Not Persisting

**Cause:** localStorage may be cleared or blocked

**Solution:** Check browser settings, ensure cookies/localStorage are enabled.

### ReactFlow Not Rendering

**Cause:** Missing CSS or hydration mismatch

**Solution:** Ensure `reactflow/dist/style.css` is imported.

### TypeScript Errors After Adding Types

**Solution:** Run `npm run build` to check for type errors, then fix them.

---

*This documentation is maintained alongside the codebase. For updates, see the git commit history.*
