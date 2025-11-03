/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as actionHistory from "../actionHistory.js";
import type * as ai from "../ai.js";
import type * as blockHistory from "../blockHistory.js";
import type * as componentRegistry from "../componentRegistry.js";
import type * as dataKV from "../dataKV.js";
import type * as executionStates from "../executionStates.js";
import type * as pages from "../pages.js";
import type * as prompts_ai_process from "../prompts/ai-process.js";
import type * as prompts_ai_select from "../prompts/ai-select.js";
import type * as sessions from "../sessions.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  actionHistory: typeof actionHistory;
  ai: typeof ai;
  blockHistory: typeof blockHistory;
  componentRegistry: typeof componentRegistry;
  dataKV: typeof dataKV;
  executionStates: typeof executionStates;
  pages: typeof pages;
  "prompts/ai-process": typeof prompts_ai_process;
  "prompts/ai-select": typeof prompts_ai_select;
  sessions: typeof sessions;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
