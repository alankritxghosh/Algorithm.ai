-- =============================================================================
-- CONVERSATIONS & SETTINGS ENHANCEMENT MIGRATION
-- Algorithm AI - Full Data Persistence
-- =============================================================================

-- =============================================================================
-- 1. ADD TITLE COLUMN TO CONVERSATIONS
-- =============================================================================
ALTER TABLE public.conversations 
  ADD COLUMN IF NOT EXISTS title TEXT DEFAULT 'New Conversation';

-- =============================================================================
-- 2. PROFILE SETTINGS COLUMNS
-- =============================================================================
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS notifications_email BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notifications_updates BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notifications_marketing BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'dark',
  ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';

-- =============================================================================
-- 3. BUILDS TABLE (Agent build progress tracking)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  manifest JSONB NOT NULL DEFAULT '{}',
  state TEXT DEFAULT 'PENDING' CHECK (state IN ('PENDING', 'BUILDING', 'GENERATING_CODE', 'CREATING_WORKFLOW', 'DEPLOYING', 'STRESS_TESTING', 'COMPLETED', 'FAILED')),
  code TEXT,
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

-- Enable RLS
ALTER TABLE public.builds ENABLE ROW LEVEL SECURITY;

-- Policies for builds
CREATE POLICY "Users can manage own builds" ON public.builds
  FOR ALL USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_builds_user_id ON public.builds(user_id);
CREATE INDEX IF NOT EXISTS idx_builds_conversation_id ON public.builds(conversation_id);
CREATE INDEX IF NOT EXISTS idx_builds_state ON public.builds(state);

-- Updated_at trigger for builds
CREATE TRIGGER update_builds_updated_at
  BEFORE UPDATE ON public.builds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- 4. OAUTH TOKENS TABLE (For OAuth-based integrations)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.oauth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  provider TEXT NOT NULL, -- 'google', 'slack', 'notion', etc.
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_type TEXT DEFAULT 'Bearer',
  scope TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, provider)
);

-- Enable RLS
ALTER TABLE public.oauth_tokens ENABLE ROW LEVEL SECURITY;

-- Policies for oauth_tokens
CREATE POLICY "Users can manage own oauth tokens" ON public.oauth_tokens
  FOR ALL USING (auth.uid() = user_id);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_oauth_tokens_user_provider ON public.oauth_tokens(user_id, provider);

-- Updated_at trigger
CREATE TRIGGER update_oauth_tokens_updated_at
  BEFORE UPDATE ON public.oauth_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================
