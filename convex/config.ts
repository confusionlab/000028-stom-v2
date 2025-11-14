/**
 * Central configuration for Convex backend
 */

/**
 * Default AI model to use when no model is specified.
 * 
 * NOTE: This value should match the default in:
 * - src/lib/config.ts (for frontend)
 * - src/components/registry/ai-*.json (for JSON schema defaults)
 */
export const DEFAULT_AI_MODEL = "google/gemini-2.5-flash-lite";

