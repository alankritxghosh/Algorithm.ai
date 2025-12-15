import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth/middleware";
import { usageService } from "@/lib/billing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createLogger } from "@/lib/utils/logger";

const log = createLogger("billing-api");

/**
 * GET /api/billing/usage
 * 
 * Returns the current user's usage and budget status
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthUser();
    
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userId = auth.userId;

    // Get budget status
    const budgetStatus = await usageService.checkCap(userId);

    // Get current period usage details
    const currentUsage = await usageService.getCurrentPeriodUsage(userId);

    // Get billing period
    const now = new Date();
    const billingPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Get user's plan info
    const supabase = await createSupabaseServerClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_id, subscription_status')
      .eq('id', userId)
      .single();

    const { data: plan } = await supabase
      .from('billing_plans')
      .select('id, monthly_limit_usd, features')
      .eq('id', profile?.plan_id || 'free')
      .single();

    return NextResponse.json({
      success: true,
      data: {
        billingPeriod,
        plan: {
          id: plan?.id || 'free',
          monthlyLimit: plan?.monthly_limit_usd || 10,
          features: plan?.features || {},
        },
        subscriptionStatus: profile?.subscription_status || 'active',
        usage: {
          totalCost: currentUsage.totalCost,
          totalInputTokens: currentUsage.totalInputTokens,
          totalOutputTokens: currentUsage.totalOutputTokens,
          recordCount: currentUsage.recordCount,
        },
        budget: {
          allowed: budgetStatus.allowed,
          remaining: budgetStatus.remaining,
          percentUsed: plan?.monthly_limit_usd 
            ? Math.round((currentUsage.totalCost / Number(plan.monthly_limit_usd)) * 100)
            : 0,
        },
      },
    });
  } catch (error) {
    log.error("Error fetching usage", { 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
    
    return NextResponse.json(
      { success: false, error: "Failed to fetch usage data" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/billing/usage/history
 * 
 * Returns usage history with optional pagination and filtering
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthUser();
    
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userId = auth.userId;
    const body = await request.json();
    const { 
      billingPeriod,
      limit = 50,
      offset = 0,
    } = body;

    const supabase = await createSupabaseServerClient();

    // Build query
    let query = supabase
      .from('usage_ledger')
      .select('id, model_id, input_tokens, output_tokens, cost_usd, created_at, metadata')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (billingPeriod) {
      query = query.eq('billing_period', billingPeriod);
    }

    const { data: records, error } = await query;

    if (error) {
      log.error("Error fetching usage history", { error: error.message });
      return NextResponse.json(
        { success: false, error: "Failed to fetch usage history" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        records: records || [],
        pagination: {
          limit,
          offset,
          hasMore: (records?.length || 0) === limit,
        },
      },
    });
  } catch (error) {
    log.error("Error fetching usage history", { 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
    
    return NextResponse.json(
      { success: false, error: "Failed to fetch usage history" },
      { status: 500 }
    );
  }
}
