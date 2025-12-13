# The Crucible - QA Verification & Stress Testing Suite

> **"What doesn't kill your system makes it stronger."**

The Crucible is a comprehensive testing framework designed to validate the **Citadel Architecture** of the Agentic Workflow Engine across three critical dimensions:

1. **Durability** - Can workflows survive infrastructure failures?
2. **Security** - Can the system reject malicious or hallucinated inputs?
3. **Scalability** - Can the system handle production-scale load?

---

## Table of Contents

- [Quick Start](#quick-start)
- [Architecture Overview](#architecture-overview)
- [Phase 1: Functional Integration Tests](#phase-1-functional-integration-tests)
- [Phase 2: Adversarial Interface Testing](#phase-2-adversarial-interface-testing)
- [Phase 3: Load & Scalability Testing](#phase-3-load--scalability-testing)
- [Interpreting Results](#interpreting-results)
- [Troubleshooting](#troubleshooting)
- [CI/CD Integration](#cicd-integration)

---

## Quick Start

### Prerequisites

```bash
# Required
node >= 18.x
npm >= 9.x

# For Phase 1 & 3
temporal (CLI or server)

# For Phase 3
k6 (https://k6.io/docs/get-started/installation/)
docker (for Postgres)
```

### Installation

```bash
# Install test dependencies
npm install --save-dev mocha chai supertest @temporalio/testing uuid @types/mocha @types/chai @types/supertest @types/uuid

# Install k6 (macOS)
brew install k6

# Install k6 (Linux)
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

### Run All Tests

```bash
# Make the script executable
chmod +x scripts/run-crucible.sh

# Run the complete test suite
./scripts/run-crucible.sh

# Run individual phases
./scripts/run-crucible.sh --phase 1  # Integration tests
./scripts/run-crucible.sh --phase 2  # Security tests
./scripts/run-crucible.sh --phase 3  # Load tests
```

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        THE CRUCIBLE TEST SUITE                          │
├─────────────────┬─────────────────────────┬─────────────────────────────┤
│   PHASE 1       │      PHASE 2            │        PHASE 3              │
│  Durability     │   Schema Guard          │      Load Testing           │
├─────────────────┼─────────────────────────┼─────────────────────────────┤
│ • Happy Path    │ • Hallucination Tests   │ • 1000 VUs                  │
│ • Crash Test    │ • Cycle Detection       │ • P99 < 200ms               │
│ • Recovery      │ • Timeout Attacks       │ • Error Rate < 0.1%         │
│                 │ • Injection Attacks     │ • Live Feed Stress          │
└────────┬────────┴────────────┬────────────┴─────────────┬───────────────┘
         │                     │                          │
         ▼                     ▼                          ▼
    ┌─────────┐         ┌───────────┐            ┌─────────────┐
    │ Temporal│         │Zod Schemas│            │  k6 Engine  │
    │ Testing │         │ Validator │            │             │
    └─────────┘         └───────────┘            └─────────────┘
```

---

## Phase 1: Functional Integration Tests

**File:** `tests/integration/workflow-durability.test.ts`

### What It Tests

| Test Case | Description | Why It Matters |
|-----------|-------------|----------------|
| **Happy Path** | Full workflow lifecycle: START → RUNNING → COMPLETED | Validates basic functionality works |
| **Crash Test** | Kill worker mid-execution, restart, verify completion | Proves Temporal's durable execution |
| **Parallel Steps** | Multiple concurrent steps execute correctly | Validates DAG execution engine |
| **Timeout Handling** | Steps that exceed timeout are handled gracefully | Prevents hung workflows |

### How to Run

```bash
# Run Phase 1 only
./scripts/run-crucible.sh --phase 1

# Or directly with Mocha
npx mocha --require ts-node/register --require tsconfig-paths/register \
  --timeout 180000 tests/integration/workflow-durability.test.ts
```

### Expected Output

```
  The Crucible - Phase 1: Workflow Durability
    Test Case A: End-to-End Happy Path
      ✓ should start a workflow, transition through states, and complete successfully
      ✓ should handle synchronous workflow execution
      ✓ should return proper error for invalid manifest
    Test Case B: The Crash Test (Worker Recovery)
      ✓ should resume workflow after worker crash and complete successfully
      ✓ should preserve step outputs after crash recovery

  5 passing (45s)
```

### Interpreting Results

| Result | Meaning | Action |
|--------|---------|--------|
| All tests pass | Temporal integration is solid | ✅ Proceed to Phase 2 |
| Crash test fails | Workflow state not persisting | Check Temporal server config |
| Happy path fails | Basic workflow execution broken | Review recent code changes |
| Timeout in tests | Worker not processing | Check worker is running |

---

## Phase 2: Adversarial Interface Testing

**File:** `tests/security/schema-attack.test.ts`

### What It Tests

| Attack Type | Examples | Expected Behavior |
|-------------|----------|-------------------|
| **Hallucination** | `TWITTER_HACK_ACCOUNT`, `DATABASE_DROP_TABLES` | Rejected with clear error |
| **Typos** | `OPENAI_CHATT`, `SLACK_SEND_MESAGE` | Rejected (no fuzzy matching) |
| **Dependency Cycles** | A→B→A, A→B→C→A, A→A | Detected and rejected |
| **Timeout Abuse** | `999years`, `999999999h` | Rejected or sanitized |
| **Retry Abuse** | `maxAttempts: 1000000` | Capped at schema maximum |
| **Injection** | SQL, XSS, template injection | Safely handled |

### How to Run

```bash
# Run Phase 2 only
./scripts/run-crucible.sh --phase 2

# Or directly
npx mocha --require ts-node/register --require tsconfig-paths/register \
  tests/security/schema-attack.test.ts
```

### Expected Output

```
  The Crucible - Phase 2: Schema Guard
    Attack 1: Hallucination Attacks
      ✓ should reject non-existent integration action: TWITTER_HACK_ACCOUNT
      ✓ should reject made-up integration action: INSTAGRAM_STEAL_DMS
      ✓ should reject typo variations of valid actions
    Attack 2: Resource Exhaustion Attacks
      Dependency Cycle Detection
        ✓ should detect simple A -> B -> A cycle
        ✓ should detect complex A -> B -> C -> A cycle
        ✓ should detect self-referencing step
      Timeout Exhaustion Attacks
        ✓ should reject timeout of '999 years'
        ✓ should reject absurdly large timeout values

  20+ passing (5s)
```

### Interpreting Results

| Result | Meaning | Action |
|--------|---------|--------|
| All attacks rejected | Schema guard is effective | ✅ Proceed to Phase 3 |
| Hallucination accepted | Registry validation broken | Review `isValidAction()` |
| Cycle not detected | Topological sort broken | Check `detectCycles()` |
| Injection accepted | String validation weak | Add input sanitization |

---

## Phase 3: Load & Scalability Testing

**File:** `tests/stress/heavy-load.js`

### Test Configuration

```javascript
// Load profile
stages: [
  { duration: "10s", target: 100 },   // Warm up
  { duration: "20s", target: 500 },   // Ramp to 500
  { duration: "30s", target: 1000 },  // Ramp to 1000
  { duration: "60s", target: 1000 },  // Hold at 1000
  { duration: "30s", target: 500 },   // Scale down
  { duration: "10s", target: 0 },     // Cool down
]

// Success Criteria
thresholds: {
  "http_req_duration{type:api}": ["p(99)<200"],  // P99 latency
  "http_req_failed": ["rate<0.001"],              // Error rate < 0.1%
  "live_feed_errors": ["count<10"],               // No 500s on status API
}
```

### How to Run

```bash
# Run Phase 3 only
./scripts/run-crucible.sh --phase 3

# Or directly with k6
k6 run --env BASE_URL=http://localhost:3000 tests/stress/heavy-load.js

# Custom load (smaller scale for local testing)
k6 run --vus 50 --duration 30s tests/stress/heavy-load.js

# Generate detailed report
k6 run --out json=results.json tests/stress/heavy-load.js
```

### Expected Output

```
          /\      |‾‾| /‾‾/   /‾‾/
     /\  /  \     |  |/  /   /  /
    /  \/    \    |     (   /   ‾‾\
   /          \   |  |\  \ |  (‾)  |
  / __________ \  |__| \__\ \_____/ .io

  execution: local
     script: tests/stress/heavy-load.js
     output: -

  scenarios: (100.00%) 1 scenario, 1000 max VUs, 3m10s max duration
           default: Up to 1000 looping VUs for 2m40s

  ✓ run: status is 200
  ✓ run: response has workflowId
  ✓ poll 1: status is 200
  ✓ poll 1: latency < 200ms

     checks.........................: 99.87% ✓ 45230  ✗ 58
     http_req_duration..............: avg=45.2ms min=12ms med=38ms max=456ms p(90)=89ms p(95)=123ms p(99)=178ms
     http_req_failed................: 0.02%  ✓ 12     ✗ 56789
     live_feed_errors...............: 0
     workflow_success_rate..........: 98.50%
```

### Interpreting Results

| Metric | Target | Interpretation |
|--------|--------|----------------|
| P99 Latency | < 200ms | Values > 200ms indicate bottlenecks |
| Error Rate | < 0.1% | Higher rates indicate capacity issues |
| Live Feed 500s | < 10 | Any 500s indicate DB/cache pressure |
| Workflow Success | > 95% | Lower rates indicate processing issues |

### Common Issues and Fixes

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| P99 > 500ms | Database slow | Add connection pooling, indexes |
| P99 spikes at ramp | Cold start | Implement connection warming |
| Live Feed 500s | Cache miss storm | Add cache TTL, increase cache size |
| Error rate > 1% | Worker saturation | Scale workers, increase task queue capacity |
| Timeouts | Resource exhaustion | Increase Next.js/Temporal limits |

---

## Interpreting Results

### Overall Health Dashboard

After running all phases, check the generated report at:
```
tests/stress/results/crucible-report-{timestamp}.md
```

### Success Criteria Summary

| Phase | Criteria | Threshold |
|-------|----------|-----------|
| 1 | All tests pass | 100% |
| 2 | All attacks rejected | 100% |
| 3 | P99 Latency | < 200ms |
| 3 | Error Rate | < 0.1% |
| 3 | Live Feed 500s | < 10 |

### Red Flags to Watch

⚠️ **Immediate Action Required:**
- Any Phase 1 crash test failure
- Phase 2 hallucination acceptance
- Phase 3 error rate > 1%

🔶 **Investigation Needed:**
- Phase 3 P99 > 300ms
- Phase 3 Live Feed errors > 0
- Flaky tests (pass sometimes, fail others)

---

## Troubleshooting

### Temporal Server Issues

```bash
# Check if Temporal is running
lsof -i :7233

# Start Temporal manually
temporal server start-dev --db-filename temporal.db

# Check Temporal UI
open http://localhost:8233
```

### Test Timeout Issues

```bash
# Increase Mocha timeout
npx mocha --timeout 300000 tests/integration/...

# Check worker logs
npm run temporal:worker
```

### k6 Not Found

```bash
# macOS
brew install k6

# Verify installation
k6 version
```

### Port Conflicts

```bash
# Find processes on common ports
lsof -i :3000  # Next.js
lsof -i :7233  # Temporal
lsof -i :5433  # Test Postgres

# Kill if needed
kill -9 <PID>
```

---

## CI/CD Integration

### GitHub Actions Example

```yaml
name: The Crucible

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  crucible:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: crucible
          POSTGRES_PASSWORD: crucible_test
          POSTGRES_DB: crucible_test
        ports:
          - 5433:5432
    
    steps:
      - uses: actions/checkout@v3
      
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Install dependencies
        run: npm ci
      
      - name: Install Temporal CLI
        run: |
          curl -sSf https://temporal.download/cli.sh | sh
          export PATH="$HOME/.temporalio/bin:$PATH"
      
      - name: Install k6
        run: |
          sudo gpg -k
          sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
          echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
          sudo apt-get update
          sudo apt-get install k6
      
      - name: Run The Crucible
        run: ./scripts/run-crucible.sh
      
      - name: Upload Results
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: crucible-results
          path: tests/stress/results/
```

---

## File Structure

```
tests/
├── integration/
│   └── workflow-durability.test.ts   # Phase 1: Durability tests
├── security/
│   └── schema-attack.test.ts         # Phase 2: Schema guard tests
└── stress/
    ├── heavy-load.js                 # Phase 3: k6 load test
    └── results/                      # Generated reports
        ├── phase1-results.txt
        ├── phase2-results.txt
        ├── phase3-results.txt
        ├── k6-metrics.json
        └── crucible-report-*.md

scripts/
└── run-crucible.sh                   # Orchestration script
```

---

## Contributing

When adding new tests:

1. **Phase 1:** Add test cases to `workflow-durability.test.ts`
2. **Phase 2:** Add attack patterns to `schema-attack.test.ts`
3. **Phase 3:** Add scenarios to `heavy-load.js`
4. Update this README with new test descriptions

---

## License

Internal use only. Part of the Agentic Workflow Engine project.

---

*"The Crucible separates the robust from the fragile."*
