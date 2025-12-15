/**
 * Billing Module
 * 
 * Public exports for the billing and usage tracking system.
 */

// Main service
export { 
  UsageService, 
  usageService, 
  trackUsage, 
  checkBudget,
  detectProvider 
} from './usage-service';

// Types
export type {
  Provider,
  NormalizedUsage,
  ModelPricing,
  BudgetCheckResult,
  TrackUsageInput,
  UsageRecord,
  BillingPlan,
  UserBudgetStatus,
  OpenAIResponse,
  AnthropicResponse,
  GeminiResponse,
} from './types/usage';

export { FALLBACK_PRICING } from './types/usage';
