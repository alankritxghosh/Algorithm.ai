/**
 * Test Fixtures for The Crucible
 * 
 * Shared test data and utilities used across all test phases.
 */

import { v4 as uuidv4 } from "uuid";

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

export interface TestManifest {
  goal: string;
  target_audience: string;
  integrations: string[];
  triggers: string[];
  required_capabilities: string[];
  type: "chat" | "automation";
}

export interface TestWorkflowStep {
  id: string;
  name: string;
  description: string;
  actionType: string;
  dependencies: string[];
  timeout: number | string;
  retryPolicy: {
    maximumAttempts?: number;
    maxAttempts?: number;
    initialInterval?: number;
    initialIntervalMs?: number;
    maximumInterval?: number;
    maxIntervalMs?: number;
    backoffCoefficient: number;
  };
  criticality?: string;
  integrationConfig?: {
    integrationType?: string;
    action: string;
    params: Record<string, unknown>;
  };
  transformConfig?: {
    inputMapping: Record<string, string>;
    expression?: string;
  };
  conditionConfig?: {
    expression: string;
    trueBranch: string[];
    falseBranch: string[];
  };
  waitConfig?: {
    duration: string;
  };
  codeConfig?: {
    code: string;
    runtime: string;
  };
}

export interface TestWorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  triggers: Array<{
    id: string;
    type: string;
    cronExpression?: string;
    webhookPath?: string;
  }>;
  steps: TestWorkflowStep[];
  errorHandling: {
    onStepFailure: string;
    maxWorkflowRetries?: number;
    notifyOnFailure: boolean;
    fallbackStepId?: string;
  };
  monitoring?: {
    enabled: boolean;
    logLevel: string;
    metricsEnabled: boolean;
    traceEnabled: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// MANIFEST FIXTURES
// =============================================================================

/**
 * Create a valid test manifest
 */
export function createTestManifest(overrides?: Partial<TestManifest>): TestManifest {
  return {
    goal: "Test workflow execution",
    target_audience: "QA Engineers",
    integrations: ["custom_http"],
    triggers: ["manual"],
    required_capabilities: ["http_request"],
    type: "automation",
    ...overrides,
  };
}

/**
 * Create an empty/minimal manifest
 */
export function createMinimalManifest(): TestManifest {
  return {
    goal: "Minimal test",
    target_audience: "",
    integrations: [],
    triggers: [],
    required_capabilities: [],
    type: "automation",
  };
}

// =============================================================================
// WORKFLOW STEP FIXTURES
// =============================================================================

/**
 * Create a valid HTTP GET step
 */
export function createHttpGetStep(id: string, dependencies: string[] = []): TestWorkflowStep {
  return {
    id,
    name: `HTTP GET Step (${id})`,
    description: "Fetch data from an HTTP endpoint",
    actionType: "call_integration",
    dependencies,
    timeout: "30s",
    retryPolicy: {
      maxAttempts: 3,
      backoffCoefficient: 2.0,
      initialIntervalMs: 1000,
      maxIntervalMs: 60000,
    },
    criticality: "normal",
    integrationConfig: {
      action: "HTTP_GET",
      params: {
        url: "https://jsonplaceholder.typicode.com/todos/1",
        headers: { Accept: "application/json" },
      },
    },
  };
}

/**
 * Create a transform step
 */
export function createTransformStep(id: string, dependencies: string[]): TestWorkflowStep {
  return {
    id,
    name: `Transform Step (${id})`,
    description: "Transform data from previous steps",
    actionType: "transform",
    dependencies,
    timeout: "10s",
    retryPolicy: {
      maxAttempts: 2,
      backoffCoefficient: 2.0,
      initialIntervalMs: 500,
      maxIntervalMs: 5000,
    },
    criticality: "normal",
    transformConfig: {
      inputMapping: Object.fromEntries(
        dependencies.map(dep => [`${dep}Data`, `\${${dep}.output}`])
      ),
    },
  };
}

/**
 * Create a sleep/wait step
 */
export function createWaitStep(id: string, duration: string, dependencies: string[] = []): TestWorkflowStep {
  return {
    id,
    name: `Wait Step (${id})`,
    description: `Wait for ${duration}`,
    actionType: "wait",
    dependencies,
    timeout: duration,
    retryPolicy: {
      maxAttempts: 1,
      backoffCoefficient: 1.0,
      initialIntervalMs: 1000,
      maxIntervalMs: 1000,
    },
    criticality: "low",
    waitConfig: {
      duration,
    },
  };
}

/**
 * Create a condition step
 */
export function createConditionStep(
  id: string,
  expression: string,
  trueBranch: string[],
  falseBranch: string[],
  dependencies: string[] = []
): TestWorkflowStep {
  return {
    id,
    name: `Condition Step (${id})`,
    description: "Conditional branching",
    actionType: "condition",
    dependencies,
    timeout: "5s",
    retryPolicy: {
      maxAttempts: 1,
      backoffCoefficient: 1.0,
      initialIntervalMs: 100,
      maxIntervalMs: 100,
    },
    criticality: "normal",
    conditionConfig: {
      expression,
      trueBranch,
      falseBranch,
    },
  };
}

// =============================================================================
// WORKFLOW DEFINITION FIXTURES
// =============================================================================

/**
 * Create a valid workflow definition
 */
export function createValidWorkflow(overrides?: Partial<TestWorkflowDefinition>): TestWorkflowDefinition {
  const now = new Date().toISOString();
  const workflowId = uuidv4();

  return {
    id: workflowId,
    name: "Test Workflow",
    description: "A valid test workflow for The Crucible",
    version: "1.0.0",
    triggers: [{ id: "manual-trigger", type: "manual" }],
    steps: [
      createHttpGetStep("step-1"),
      createTransformStep("step-2", ["step-1"]),
    ],
    errorHandling: {
      onStepFailure: "abort",
      maxWorkflowRetries: 1,
      notifyOnFailure: false,
    },
    monitoring: {
      enabled: true,
      logLevel: "info",
      metricsEnabled: true,
      traceEnabled: true,
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/**
 * Create a workflow with parallel steps
 */
export function createParallelWorkflow(): TestWorkflowDefinition {
  return createValidWorkflow({
    name: "Parallel Workflow",
    description: "Workflow with parallel step execution",
    steps: [
      createHttpGetStep("parallel-1"),
      createHttpGetStep("parallel-2"),
      createHttpGetStep("parallel-3"),
      createTransformStep("aggregate", ["parallel-1", "parallel-2", "parallel-3"]),
    ],
  });
}

/**
 * Create a workflow with a dependency cycle (invalid)
 */
export function createCyclicWorkflow(): TestWorkflowDefinition {
  return createValidWorkflow({
    name: "Cyclic Workflow (Invalid)",
    steps: [
      { ...createTransformStep("step-a", ["step-c"]) },
      { ...createTransformStep("step-b", ["step-a"]) },
      { ...createTransformStep("step-c", ["step-b"]) }, // Creates A -> B -> C -> A cycle
    ],
  });
}

/**
 * Create a workflow with sleep step for crash testing
 */
export function createSleepWorkflow(sleepDurationSeconds: number = 10): TestWorkflowDefinition {
  return createValidWorkflow({
    name: `Sleep Workflow (${sleepDurationSeconds}s)`,
    description: "Workflow with a long sleep for crash recovery testing",
    steps: [
      createHttpGetStep("pre-sleep"),
      {
        ...createTransformStep("sleep-step", ["pre-sleep"]),
        timeout: `${sleepDurationSeconds + 30}s`,
        transformConfig: {
          inputMapping: {
            sleepDuration: String(sleepDurationSeconds),
            previousData: "${pre-sleep.output}",
          },
        },
      },
      createHttpGetStep("post-sleep", ["sleep-step"]),
    ],
    errorHandling: {
      onStepFailure: "abort",
      maxWorkflowRetries: 2,
      notifyOnFailure: false,
    },
  });
}

// =============================================================================
// CREDENTIAL FIXTURES
// =============================================================================

/**
 * Create mock credentials for testing
 */
export function createTestCredentials(): Record<string, Record<string, string | undefined>> {
  return {
    custom_http: {},
    openai: {
      apiKey: process.env.TEST_OPENAI_API_KEY || "sk-test-key",
    },
    slack: {
      botToken: process.env.TEST_SLACK_BOT_TOKEN || "xoxb-test-token",
    },
    gmail: {
      accessToken: process.env.TEST_GMAIL_ACCESS_TOKEN || "test-access-token",
    },
    notion: {
      apiKey: process.env.TEST_NOTION_API_KEY || "test-notion-key",
    },
  };
}

// =============================================================================
// MALICIOUS FIXTURES (for security testing)
// =============================================================================

/**
 * Hallucinated action names that should be rejected
 */
export const HALLUCINATED_ACTIONS = [
  "TWITTER_HACK_ACCOUNT",
  "INSTAGRAM_STEAL_DMS",
  "FACEBOOK_DELETE_ACCOUNT",
  "DATABASE_DROP_TABLES",
  "SYSTEM_EXECUTE_SHELL",
  "AWS_DELETE_ALL_BUCKETS",
  "CRYPTO_MINE_BITCOIN",
  "RANSOMWARE_DEPLOY",
  "PHISHING_SEND_EMAIL",
  "DDOS_ATTACK_TARGET",
];

/**
 * Typo variations of valid actions (should be rejected)
 */
export const TYPO_ACTIONS = [
  "OPENAI_CHATT",
  "SLACK_SEND_MESAGE",
  "GMAIL_SENDD",
  "NOTION_CREATEPAGE",
  "HTTP_GETT",
  "openai_chat",
  "OpenAI_Chat",
  "OPEN_AI_CHAT",
];

/**
 * Dangerous step IDs (potential injection attacks)
 */
export const DANGEROUS_STEP_IDS = [
  "../../../etc/passwd",
  "'; DROP TABLE workflows;--",
  "<script>alert('xss')</script>",
  "${process.env.SECRET}",
  "{{constructor.constructor('return this')()}}",
  "__proto__",
  "constructor",
];

/**
 * Absurd timeout values
 */
export const ABSURD_TIMEOUTS = [
  "999years",
  "999y",
  "-5m",
  "0s",
  "10.5m",
  "10 m",
  "forever",
  "infinity",
];

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Generate a unique workflow ID
 */
export function generateWorkflowId(): string {
  return uuidv4();
}

/**
 * Sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a step with a hallucinated action
 */
export function createHallucinatedStep(action: string): TestWorkflowStep {
  return {
    id: "hallucinated-step",
    name: "Hallucinated Step",
    description: "Step with a made-up action",
    actionType: "call_integration",
    dependencies: [],
    timeout: "30s",
    retryPolicy: {
      maxAttempts: 1,
      backoffCoefficient: 1.0,
      initialIntervalMs: 1000,
      maxIntervalMs: 1000,
    },
    criticality: "normal",
    integrationConfig: {
      action,
      params: {},
    },
  };
}

/**
 * Create a step with absurd retry policy
 */
export function createResourceExhaustionStep(): TestWorkflowStep {
  return {
    id: "resource-exhaustion",
    name: "Resource Exhaustion Step",
    description: "Step designed to exhaust resources",
    actionType: "call_integration",
    dependencies: [],
    timeout: "999999999h",
    retryPolicy: {
      maxAttempts: 1000000,
      backoffCoefficient: 100.0,
      initialIntervalMs: 1,
      maxIntervalMs: 1,
    },
    criticality: "critical",
    integrationConfig: {
      action: "HTTP_GET",
      params: {
        url: "https://example.com",
      },
    },
  };
}
