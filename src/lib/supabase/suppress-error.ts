/**
 * Suppress Supabase errors in console when not configured
 * This is only for Phase 1 when Supabase is not required
 */

if (typeof window !== "undefined") {
  // Suppress Supabase environment variable warnings
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    const message = args[0] as string;
    if (
      typeof message === "string" &&
      (message.includes("Supabase environment variables") ||
        message.includes("supabaseUrl is required"))
    ) {
      // Suppress this specific error - Supabase is optional for Phase 1
      return;
    }
    originalError.apply(console, args);
  };

  // Also catch uncaught errors related to Supabase
  window.addEventListener("error", (event) => {
    if (
      event.message?.includes("supabaseUrl is required") ||
      event.message?.includes("Supabase")
    ) {
      event.preventDefault();
      console.warn(
        "Supabase is not configured (optional for Phase 1). This is expected."
      );
    }
  });
}

