/**
 * No-Op Workflow for Load Testing
 * 
 * A lightweight workflow that does nothing but start and complete.
 * Used to test Temporal ingestion throughput without the overhead
 * of real workflow execution.
 * 
 * This allows load tests to measure:
 * - Temporal server ingestion rate
 * - Workflow start latency
 * - Database write throughput
 */

import { sleep } from '@temporalio/workflow';

/**
 * A minimal workflow that sleeps briefly and returns immediately.
 * 
 * The 1ms sleep ensures:
 * 1. The workflow persists to the database (durable)
 * 2. It releases quickly to maximize throughput
 * 3. It exercises the full workflow lifecycle (start -> complete)
 * 
 * @returns 'acknowledged' - Simple string confirming execution
 */
export async function noopWorkflow(): Promise<string> {
  // Sleep for 1ms to ensure it persists to DB but releases quickly
  await sleep(1);
  return 'acknowledged';
}
