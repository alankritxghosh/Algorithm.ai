/**
 * Usage Service
 * 
 * Handles token usage tracking, cost calculation, and budget checking
 * for the algorithm.ai billing system.
 * 
 * Uses an immutable ledger pattern with idempotency protection.
 */

import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { createLogger } from "@/lib/utils/logger";
import crypto from "crypto";
import type {
  Provider,
  NormalizedUsage,
  ModelPricing,
  BudgetCheckResult,
  TrackUsageInput,
  OpenAIResponse,
  AnthropicResponse,
  GeminiResponse,
  ModelPricingRow,
  BudgetStatusRow,
} from "./types/usage";

const log = createLogger("usage-service");

// =============================================================================
// PRICING CACHE
// =============================================================================

interface CacheEntry<T> {
  data: T;
  expiry: number;
}

class PricingCache {
  private cache: Map<string, CacheEntry<ModelPricing>> = new Map();
  private allPricingCache: CacheEntry<ModelPricing[]> | null = null;
  private readonly TTL_MS = 10 * 60 * 1000; // 10 minutes

  get(modelId: string): ModelPricing | null {
    const entry = this.cache.get(modelId);
    if (entry && Date.now() < entry.expiry) {
      return entry.data;
    }
    this.cache.delete(modelId);
    return null;
  }

  set(modelId: string, pricing: ModelPricing): void {
    this.cache.set(modelId, {
      data: pricing,
      expiry: Date.now() + this.TTL_MS,
    });
  }

  getAllPricing(): ModelPricing[] | null {
    if (this.allPricingCache && Date.now() < this.allPricingCache.expiry) {
      return this.allPricingCache.data;
    }
    this.allPricingCache = null;
    return null;
  }

  setAllPricing(pricing: ModelPricing[]): void {
    this.allPricingCache = {
      data: pricing,
      expiry: Date.now() + this.TTL_MS,
    };
    // Also populate individual cache
    for (const p of pricing) {
      this.set(p.id, p);
    }
  }

  clear(): void {
    this.cache.clear();
    this.allPricingCache = null;
  }
}

// Singleton cache instance
const pricingCache = new PricingCache();

// =============================================================================
// FALLBACK PRICING
// =============================================================================

const FALLBACK_PRICING: ModelPricing = {
  id: 'unknown',
  provider: 'unknown',
  inputCostPer1k: 0.01,
  outputCostPer1k: 0.03,
  isActive: false,
};

// =============================================================================
// USAGE SERVICE CLASS
// =============================================================================

export class UsageService {
  /**
   * Get the current billing period (YYYY-MM format)
   */
  private getCurrentBillingPeriod(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  /**
   * Normalize usage from different provider response formats
   */
  normalizeUsage(provider: Provider, rawResponse: unknown): NormalizedUsage {
    try {
      switch (provider) {
        case 'openai': {
          const response = rawResponse as OpenAIResponse;
          const usage = response?.usage;
          return {
            inputTokens: usage?.prompt_tokens ?? 0,
            outputTokens: usage?.completion_tokens ?? 0,
            totalTokens: usage?.total_tokens ?? (usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0),
          };
        }

        case 'anthropic': {
          const response = rawResponse as AnthropicResponse;
          const usage = response?.usage;
          return {
            inputTokens: usage?.input_tokens ?? 0,
            outputTokens: usage?.output_tokens ?? 0,
            totalTokens: (usage?.input_tokens ?? 0) + (usage?.output_tokens ?? 0),
          };
        }

        case 'gemini': {
          const response = rawResponse as GeminiResponse;
          const usage = response?.usageMetadata;
          return {
            inputTokens: usage?.promptTokenCount ?? 0,
            outputTokens: usage?.candidatesTokenCount ?? 0,
            totalTokens: usage?.totalTokenCount ?? (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? 0),
          };
        }

        default:
          log.warn('Unknown provider, cannot normalize usage', { provider });
          return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
      }
    } catch (error) {
      log.error('Error normalizing usage', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        provider 
      });
      return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
    }
  }

  /**
   * Generate an idempotency key from the provider response
   */
  generateIdempotencyKey(provider: Provider, rawResponse: unknown): string {
    try {
      switch (provider) {
        case 'openai': {
          const response = rawResponse as OpenAIResponse;
          if (response?.id) {
            return `openai:${response.id}`;
          }
          break;
        }

        case 'anthropic': {
          const response = rawResponse as AnthropicResponse;
          if (response?.id) {
            return `anthropic:${response.id}`;
          }
          break;
        }

        case 'gemini': {
          // Gemini doesn't have a stable response ID, so we hash the response
          const response = rawResponse as GeminiResponse;
          const text = response?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
          const tokenCount = response?.usageMetadata?.totalTokenCount ?? 0;
          const hash = crypto
            .createHash('sha256')
            .update(`${text.slice(0, 100)}:${tokenCount}:${Date.now()}`)
            .digest('hex')
            .slice(0, 16);
          return `gemini:${hash}`;
        }
      }
    } catch (error) {
      log.warn('Error generating idempotency key', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        provider 
      });
    }

    // Fallback: Generate a unique key with timestamp
    return `${provider}:${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Get model pricing from cache or database
   */
  async getModelPricing(modelId: string): Promise<ModelPricing> {
    // Check cache first
    const cached = pricingCache.get(modelId);
    if (cached) {
      return cached;
    }

    try {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase
        .from('model_pricing')
        .select('id, provider, input_cost_per_1k, output_cost_per_1k, is_active')
        .eq('id', modelId)
        .single();

      if (error || !data) {
        log.warn('Model pricing not found, using fallback', { modelId });
        return FALLBACK_PRICING;
      }

      const pricing: ModelPricing = {
        id: data.id,
        provider: data.provider,
        inputCostPer1k: Number(data.input_cost_per_1k),
        outputCostPer1k: Number(data.output_cost_per_1k),
        isActive: data.is_active,
      };

      pricingCache.set(modelId, pricing);
      return pricing;
    } catch (error) {
      log.error('Error fetching model pricing', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        modelId 
      });
      return FALLBACK_PRICING;
    }
  }

  /**
   * Calculate cost in USD for given token counts
   */
  calculateCost(pricing: ModelPricing, inputTokens: number, outputTokens: number): number {
    const inputCost = (inputTokens / 1000) * pricing.inputCostPer1k;
    const outputCost = (outputTokens / 1000) * pricing.outputCostPer1k;
    return Number((inputCost + outputCost).toFixed(6));
  }

  /**
   * Track usage in the ledger
   * 
   * CRITICAL: This method NEVER throws. Errors are logged but not propagated.
   */
  async trackUsage(input: TrackUsageInput): Promise<void> {
    try {
      const { userId, organizationId, model, provider, rawResponse, metadata = {} } = input;

      // Normalize usage
      const usage = this.normalizeUsage(provider, rawResponse);

      // Skip if no tokens used
      if (usage.totalTokens === 0) {
        log.debug('Skipping usage tracking - no tokens used', { model, userId });
        return;
      }

      // Get pricing
      const pricing = await this.getModelPricing(model);

      // Calculate cost
      const costUsd = this.calculateCost(pricing, usage.inputTokens, usage.outputTokens);

      // Generate idempotency key
      const idempotencyKey = this.generateIdempotencyKey(provider, rawResponse);

      // Get billing period
      const billingPeriod = this.getCurrentBillingPeriod();

      // Insert into ledger (using admin client to bypass RLS)
      const supabase = createSupabaseAdminClient();
      const { error } = await supabase
        .from('usage_ledger')
        .upsert(
          {
            user_id: userId,
            organization_id: organizationId || null,
            model_id: model,
            input_tokens: usage.inputTokens,
            output_tokens: usage.outputTokens,
            cost_usd: costUsd,
            billing_period: billingPeriod,
            idempotency_key: idempotencyKey,
            metadata: {
              ...metadata,
              provider,
              pricing_used: pricing.id,
            },
          },
          { 
            onConflict: 'idempotency_key',
            ignoreDuplicates: true 
          }
        );

      if (error) {
        log.error('Failed to insert usage record', { 
          error: error.message,
          userId,
          model,
          idempotencyKey 
        });
        return;
      }

      log.debug('Usage tracked successfully', {
        userId,
        model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        costUsd,
        billingPeriod,
      });
    } catch (error) {
      // CRITICAL: Never throw from this method
      log.error('Unexpected error in trackUsage', {
        error: error instanceof Error ? error.message : 'Unknown error',
        input: { userId: input.userId, model: input.model },
      });
    }
  }

  /**
   * Check if user has budget remaining
   */
  async checkCap(userId: string): Promise<BudgetCheckResult> {
    try {
      const supabase = createSupabaseAdminClient();
      
      // Use the RPC function for efficient budget checking
      const { data, error } = await supabase
        .rpc('get_user_budget_status', { p_user_id: userId })
        .single();

      if (error || !data) {
        log.warn('Could not get user budget status', { userId, error: error?.message });
        // Default to allowing if we can't check (fail open for MVP)
        return { allowed: true, remaining: 0, reason: 'user_not_found' };
      }

      const status = data as BudgetStatusRow;

      // Check subscription status first
      if (status.subscription_status !== 'active') {
        return { 
          allowed: false, 
          remaining: 0, 
          reason: 'subscription_inactive' 
        };
      }

      // Check budget
      const remaining = Number(status.remaining);
      if (remaining <= 0) {
        return { 
          allowed: false, 
          remaining: 0, 
          reason: 'budget_exceeded' 
        };
      }

      return { 
        allowed: true, 
        remaining 
      };
    } catch (error) {
      log.error('Error checking budget cap', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
      });
      // Fail open for MVP - allow the request but log the error
      return { allowed: true, remaining: 0 };
    }
  }

  /**
   * Get user's usage history for the current billing period
   */
  async getCurrentPeriodUsage(userId: string): Promise<{
    totalCost: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    recordCount: number;
  }> {
    try {
      const billingPeriod = this.getCurrentBillingPeriod();
      const supabase = await createSupabaseServerClient();

      const { data, error } = await supabase
        .from('usage_ledger')
        .select('cost_usd, input_tokens, output_tokens')
        .eq('user_id', userId)
        .eq('billing_period', billingPeriod);

      if (error) {
        log.error('Error fetching usage history', { error: error.message, userId });
        return { totalCost: 0, totalInputTokens: 0, totalOutputTokens: 0, recordCount: 0 };
      }

      const records = (data || []) as Array<{ cost_usd: number | null; input_tokens: number; output_tokens: number }>;
      return {
        totalCost: records.reduce((sum: number, r) => sum + Number(r.cost_usd || 0), 0),
        totalInputTokens: records.reduce((sum: number, r) => sum + (r.input_tokens || 0), 0),
        totalOutputTokens: records.reduce((sum: number, r) => sum + (r.output_tokens || 0), 0),
        recordCount: records.length,
      };
    } catch (error) {
      log.error('Unexpected error fetching usage', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
      });
      return { totalCost: 0, totalInputTokens: 0, totalOutputTokens: 0, recordCount: 0 };
    }
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

export const usageService = new UsageService();

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Detect provider from model name
 */
export function detectProvider(model: string): Provider {
  const modelLower = model.toLowerCase();
  
  if (modelLower.includes('gpt') || modelLower.includes('davinci') || modelLower.includes('turbo')) {
    return 'openai';
  }
  
  if (modelLower.includes('claude')) {
    return 'anthropic';
  }
  
  if (modelLower.includes('gemini')) {
    return 'gemini';
  }
  
  return 'unknown';
}

/**
 * Convenience function for tracking usage
 */
export async function trackUsage(
  userId: string,
  model: string,
  rawResponse: unknown,
  organizationId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const provider = detectProvider(model);
  return usageService.trackUsage({
    userId,
    organizationId,
    model,
    provider,
    rawResponse,
    metadata,
  });
}

/**
 * Convenience function for checking budget
 */
export async function checkBudget(userId: string): Promise<BudgetCheckResult> {
  return usageService.checkCap(userId);
}
