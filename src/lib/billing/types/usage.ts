/**
 * Billing & Usage Types
 * 
 * Type definitions for the usage ledger and billing system.
 */

// =============================================================================
// PROVIDER TYPES
// =============================================================================

export type Provider = 'openai' | 'anthropic' | 'gemini' | 'unknown';

// =============================================================================
// USAGE TYPES
// =============================================================================

export interface NormalizedUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface UsageRecord {
  id: string;
  userId: string;
  organizationId: string | null;
  modelId: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  billingPeriod: string;
  idempotencyKey: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

// =============================================================================
// PRICING TYPES
// =============================================================================

export interface ModelPricing {
  id: string;
  provider: string;
  inputCostPer1k: number;
  outputCostPer1k: number;
  isActive: boolean;
}

// Fallback pricing for unknown models
export const FALLBACK_PRICING: ModelPricing = {
  id: 'unknown',
  provider: 'unknown',
  inputCostPer1k: 0.01,
  outputCostPer1k: 0.03,
  isActive: false,
};

// =============================================================================
// BILLING PLAN TYPES
// =============================================================================

export interface BillingPlan {
  id: string;
  monthlyLimitUsd: number;
  features: Record<string, unknown>;
}

export interface UserBudgetStatus {
  planId: string;
  monthlyLimit: number;
  currentSpend: number;
  remaining: number;
  subscriptionStatus: 'active' | 'past_due' | 'canceled';
}

// =============================================================================
// BUDGET CHECK RESULT
// =============================================================================

export interface BudgetCheckResult {
  allowed: boolean;
  remaining: number;
  reason?: 'budget_exceeded' | 'subscription_inactive' | 'user_not_found';
}

// =============================================================================
// TRACK USAGE INPUT
// =============================================================================

export interface TrackUsageInput {
  userId: string;
  organizationId?: string | null;
  model: string;
  provider: Provider;
  rawResponse: unknown;
  metadata?: Record<string, unknown>;
}

// =============================================================================
// PROVIDER RESPONSE SHAPES
// =============================================================================

/**
 * OpenAI response shape (relevant fields)
 */
export interface OpenAIResponse {
  id: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Anthropic response shape (relevant fields)
 */
export interface AnthropicResponse {
  id: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
  };
}

/**
 * Gemini response shape (relevant fields)
 */
export interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

// =============================================================================
// DATABASE ROW TYPES (for mapping)
// =============================================================================

export interface UsageLedgerRow {
  id: string;
  user_id: string | null;
  organization_id: string | null;
  model_id: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  billing_period: string;
  idempotency_key: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ModelPricingRow {
  id: string;
  provider: string;
  input_cost_per_1k: number;
  output_cost_per_1k: number;
  is_active: boolean;
}

export interface ProfileRow {
  id: string;
  plan_id: string;
  subscription_status: string;
}

export interface BudgetStatusRow {
  plan_id: string;
  monthly_limit: number;
  current_spend: number;
  remaining: number;
  subscription_status: string;
}
