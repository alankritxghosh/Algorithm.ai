"use client";

import { useState, useEffect } from "react";

/**
 * Hook to check if component is mounted (client-side)
 * Prevents hydration mismatches by ensuring client-only rendering
 */
export function useMounted() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
}

/**
 * Generate a unique ID that's stable across SSR/client
 */
let idCounter = 0;
export function generateId(prefix: string = "id"): string {
  idCounter += 1;
  return `${prefix}-${idCounter}-${Math.random().toString(36).substr(2, 9)}`;
}
