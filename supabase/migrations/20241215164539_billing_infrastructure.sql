-- =============================================================================
-- BILLING INFRASTRUCTURE MIGRATION
-- Algorithm AI - Enterprise Usage Ledger & Billing System
-- =============================================================================

-- =============================================================================
-- 1. ORGANIZATIONS TABLE (Stub for B2B)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Organizations are readable by authenticated users (stub policy)
CREATE POLICY "Authenticated users can read organizations" ON public.organizations
  FOR SELECT TO authenticated USING (true);

-- =============================================================================
-- 2. BILLING PLANS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.billing_plans (
  id TEXT PRIMARY KEY, -- 'free', 'pro', 'enterprise'
  monthly_limit_usd NUMERIC(10, 2) NOT NULL,
  features JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.billing_plans ENABLE ROW LEVEL SECURITY;

-- Billing plans are readable by all authenticated users
CREATE POLICY "Anyone can read billing plans" ON public.billing_plans
  FOR SELECT TO authenticated USING (true);

-- Seed default plans
INSERT INTO public.billing_plans (id, monthly_limit_usd, features) VALUES 
  ('free', 10.00, '{"max_agents": 3, "max_executions_per_day": 100}'),
  ('pro', 50.00, '{"max_agents": 20, "max_executions_per_day": 1000}'),
  ('enterprise', 1000.00, '{"max_agents": -1, "max_executions_per_day": -1}')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 3. PROFILE UPDATES (Add billing columns)
-- =============================================================================
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS plan_id TEXT REFERENCES public.billing_plans(id) DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'active';

-- Add check constraint for subscription_status if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_subscription_status_check'
  ) THEN
    ALTER TABLE public.profiles 
      ADD CONSTRAINT profiles_subscription_status_check 
      CHECK (subscription_status IN ('active', 'past_due', 'canceled'));
  END IF;
END $$;

-- =============================================================================
-- 4. MODEL PRICING TABLE (Source of Truth)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.model_pricing (
  id TEXT PRIMARY KEY, -- 'gpt-4o', 'claude-3-5-sonnet-20240620'
  provider TEXT NOT NULL,
  input_cost_per_1k NUMERIC(10, 6) NOT NULL,
  output_cost_per_1k NUMERIC(10, 6) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.model_pricing ENABLE ROW LEVEL SECURITY;

-- Model pricing is readable by all authenticated users
CREATE POLICY "Anyone can read model pricing" ON public.model_pricing
  FOR SELECT TO authenticated USING (true);

-- Partial index for active models (optimization)
CREATE INDEX IF NOT EXISTS idx_model_pricing_active ON public.model_pricing(id) WHERE is_active = true;

-- Seed comprehensive model pricing data
INSERT INTO public.model_pricing (id, provider, input_cost_per_1k, output_cost_per_1k) VALUES
  -- OpenAI Models
  ('gpt-4o', 'openai', 0.005000, 0.015000),
  ('gpt-4o-mini', 'openai', 0.000150, 0.000600),
  ('gpt-4-turbo', 'openai', 0.010000, 0.030000),
  ('gpt-4', 'openai', 0.030000, 0.060000),
  ('gpt-3.5-turbo', 'openai', 0.000500, 0.001500),
  -- Anthropic Models
  ('claude-3-5-sonnet-20240620', 'anthropic', 0.003000, 0.015000),
  ('claude-3-opus-20240229', 'anthropic', 0.015000, 0.075000),
  ('claude-3-sonnet-20240229', 'anthropic', 0.003000, 0.015000),
  ('claude-3-haiku-20240307', 'anthropic', 0.000250, 0.001250),
  -- Google Gemini Models
  ('gemini-1.5-pro', 'gemini', 0.003500, 0.010500),
  ('gemini-1.5-flash', 'gemini', 0.000350, 0.001050),
  ('gemini-2.0-flash-exp', 'gemini', 0.000000, 0.000000), -- Free during experimental
  ('gemini-pro', 'gemini', 0.000500, 0.001500)
ON CONFLICT (id) DO UPDATE SET 
  input_cost_per_1k = EXCLUDED.input_cost_per_1k,
  output_cost_per_1k = EXCLUDED.output_cost_per_1k,
  updated_at = NOW();

-- =============================================================================
-- 5. USAGE LEDGER TABLE (Immutable Append-Only)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.usage_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- Preserve history
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL, -- Preserve history
  model_id TEXT NOT NULL, -- No FK to allow fallback/archived models
  input_tokens INT DEFAULT 0,
  output_tokens INT DEFAULT 0,
  cost_usd NUMERIC(10, 6) NOT NULL,
  billing_period TEXT NOT NULL, -- Format 'YYYY-MM' for aggregation/partitioning
  idempotency_key TEXT UNIQUE, -- Critical: Prevents double-counting on retries
  metadata JSONB DEFAULT '{}', -- Store provider response IDs, context
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.usage_ledger ENABLE ROW LEVEL SECURITY;

-- Service Role ONLY can insert (bypasses RLS)
CREATE POLICY "Service role can insert usage" ON public.usage_ledger
  FOR INSERT TO service_role WITH CHECK (true);

-- Service Role can also update (for corrections if needed)
CREATE POLICY "Service role can update usage" ON public.usage_ledger
  FOR UPDATE TO service_role USING (true);

-- Users can view their own usage
CREATE POLICY "Users view own usage" ON public.usage_ledger
  FOR SELECT USING (auth.uid() = user_id);

-- =============================================================================
-- 6. INDEXES FOR PERFORMANCE
-- =============================================================================

-- Primary hot path: Monthly spend aggregation
CREATE INDEX IF NOT EXISTS idx_usage_monthly_spend 
ON public.usage_ledger(user_id, billing_period);

-- Reporting: Recent usage by user
CREATE INDEX IF NOT EXISTS idx_usage_reporting 
ON public.usage_ledger(user_id, created_at DESC);

-- Organization-level reporting (for B2B)
CREATE INDEX IF NOT EXISTS idx_usage_org_period 
ON public.usage_ledger(organization_id, billing_period) 
WHERE organization_id IS NOT NULL;

-- Model analytics
CREATE INDEX IF NOT EXISTS idx_usage_model 
ON public.usage_ledger(model_id, created_at DESC);

-- =============================================================================
-- 7. RPC FUNCTIONS
-- =============================================================================

-- Fast aggregation for budget checking
CREATE OR REPLACE FUNCTION get_monthly_spend(p_user_id UUID, p_billing_period TEXT)
RETURNS NUMERIC AS $$
  SELECT COALESCE(SUM(cost_usd), 0)
  FROM public.usage_ledger
  WHERE user_id = p_user_id AND billing_period = p_billing_period;
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Get user's current plan limit
CREATE OR REPLACE FUNCTION get_user_budget_status(p_user_id UUID)
RETURNS TABLE(
  plan_id TEXT,
  monthly_limit NUMERIC,
  current_spend NUMERIC,
  remaining NUMERIC,
  subscription_status TEXT
) AS $$
DECLARE
  v_billing_period TEXT := to_char(NOW(), 'YYYY-MM');
BEGIN
  RETURN QUERY
  SELECT 
    p.plan_id,
    bp.monthly_limit_usd as monthly_limit,
    COALESCE(get_monthly_spend(p_user_id, v_billing_period), 0) as current_spend,
    GREATEST(0, bp.monthly_limit_usd - COALESCE(get_monthly_spend(p_user_id, v_billing_period), 0)) as remaining,
    p.subscription_status
  FROM public.profiles p
  JOIN public.billing_plans bp ON bp.id = p.plan_id
  WHERE p.id = p_user_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- 8. TRIGGER FOR MODEL PRICING UPDATES
-- =============================================================================

-- Apply updated_at trigger to model_pricing
CREATE TRIGGER update_model_pricing_updated_at
  BEFORE UPDATE ON public.model_pricing
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================
