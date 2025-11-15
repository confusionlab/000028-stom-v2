import { action } from "./_generated/server";
import { v } from "convex/values";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject, generateText } from "ai";
import { z } from "zod";
import { DEFAULT_AI_MODEL } from "./config";

// System prompt templates
const AI_PROCESS_SYSTEM_PROMPT = `You are a helpful AI assistant that processes user input and provides useful responses.

Your task is to process the user's request and respond appropriately. Give same lowercase as input. Be concise, helpful, and accurate.`;

const AI_SELECT_SYSTEM_PROMPT = `You are a helpful AI assistant that selects from given options based on user input.

Your task is to analyze the user's input and select the most appropriate option from the provided list.

IMPORTANT: You must return ONLY the selected option string. Do not include any descriptions, explanations, or additional text. Do not format the output in any way. Do not bold, italic, or underline the selected option. Just return plain text. Return just the option string that matches one of the provided options exactly.`;

const AI_MODULAR_SYSTEM_PROMPT = `You are a helpful AI assistant that performs multiple operations in a single request.

You will receive:
1. Context text to analyze
2. Multiple operations to perform, each with a key/name

General rules:
- Treat the entire "Context" as a single combined document. If there are multiple entries, different entries may satisfy different requirements.
- When an operation asks whether certain requirements are fulfilled, you must decide based on whether those requirements are clearly present anywhere in the context, not necessarily in the same sentence or entry.
- If the context clearly satisfies a requirement, do NOT behave as if that requirement is missing.

For each operation:
- If it's a "select" operation: Choose ONE option from the provided list and return that exact option string.
- If it's a "process" operation: Generate appropriate output based on the prompt. If the prompt says to return an empty string or no follow-up when conditions are met, follow that instruction exactly.

You must return a JSON object where each key matches an operation name, and the value is the result for that operation.

IMPORTANT:
- Return only valid JSON.
- For select operations, return the exact option string (must match one of the provided options).
- For process operations, return appropriate processed output following the rules in the prompt.
- Do not include any explanations, descriptions, or additional text outside the JSON.`;

// System prompt template lookup
const SYSTEM_PROMPT_TEMPLATES: Record<string, string> = {
  "ai-process": AI_PROCESS_SYSTEM_PROMPT,
  "ai-select": AI_SELECT_SYSTEM_PROMPT,
  "ai-modular": AI_MODULAR_SYSTEM_PROMPT,
};

/**
 * Resolves a system prompt template key to the actual prompt text.
 * If the key doesn't exist, returns the key itself (for backward compatibility).
 */
function resolveSystemPrompt(templateKey: string): string {
  return SYSTEM_PROMPT_TEMPLATES[templateKey] || templateKey;
}

// AI action for processing AI requests
export const processAI = action({
  args: {
    request: v.object({
      userPrompt: v.string(),
      systemPromptTemplate: v.string(),
      vars: v.any(),
      model: v.string(),
    }),
    outputSchema: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    console.log("[ PIPELINE ] Convex AI action called, model:", args.request.model || DEFAULT_AI_MODEL);
    
    // Resolve system prompt template key to actual prompt text
    const systemPrompt = resolveSystemPrompt(args.request.systemPromptTemplate);
    console.log("[ PIPELINE ] System prompt template key:", args.request.systemPromptTemplate);
    console.log("[ PIPELINE ] Resolved system prompt length:", systemPrompt.length);
    console.log("[ PIPELINE ] Resolved system prompt content:", systemPrompt);
    console.log("[ PIPELINE ] Is using template (vs raw key):", SYSTEM_PROMPT_TEMPLATES[args.request.systemPromptTemplate] !== undefined);
    
    // Build the user prompt - append options if they exist in vars (for ai-select components)
    let userPrompt = args.request.userPrompt;
    if (args.request.vars && args.request.vars.options && Array.isArray(args.request.vars.options)) {
      const optionsList = args.request.vars.options.map((opt: string, idx: number) => `${idx + 1}. ${opt}`).join('\n');
      userPrompt = `${userPrompt}\n\nAvailable options:\n${optionsList}\n\nReturn only the selected option string (one of the options listed above).`;
    }
    
    // Get the AI model from OpenRouter
    const openrouter = createOpenRouter({
      apiKey: process.env.OPENROUTER_API_KEY,
    });
    const model = openrouter(args.request.model || DEFAULT_AI_MODEL);

    try {
      if (args.outputSchema) {
        // Generate structured output
        console.log("[ PIPELINE ] Convex AI generating structured output");

        // Convert plain JSON schema from client to a Zod schema that generateObject expects
        let zodSchema: any;
        const s: any = args.outputSchema;
        if (s && s.type === "object" && s.properties && typeof s.properties === "object") {
          const shape: Record<string, any> = {};
          for (const [key, prop] of Object.entries(s.properties)) {
            const p: any = prop;
            if (p && Array.isArray(p.enum) && p.enum.length > 0) {
              // Select operation → enum of allowed options
              // Cast to [string, ...string[]] to satisfy z.enum typing
              const values = p.enum as string[];
              // When enum has duplicates or empty, z.enum will throw; ensure unique and non-empty
              const uniqueValues = Array.from(new Set(values));
              if (uniqueValues.length === 0) {
                shape[key] = z.string();
              } else {
                shape[key] = z.enum(uniqueValues as [string, ...string[]]);
              }
            } else {
              // Process operation → free-form string
              shape[key] = z.string();
            }
          }
          zodSchema = z.object(shape);
        } else if (s && s.type === "string") {
          zodSchema = z.string();
        } else {
          // Fallback: if schema is not recognized, request plain text instead
          console.warn("[ PIPELINE ] Unrecognized outputSchema, falling back to text generation");
          console.log("[ PIPELINE ] ========== FULL AI REQUEST PROMPT (EXACT VALUES BEING SENT) ==========");
          console.log("[ PIPELINE ] System Prompt (system param):", JSON.stringify(systemPrompt));
          console.log("[ PIPELINE ] User Prompt (prompt param):", JSON.stringify(userPrompt));
          console.log("[ PIPELINE ] ====================================================================");
          const result = await generateText({
            model,
            system: systemPrompt,
            prompt: userPrompt,
          });
          console.log("[ PIPELINE ] Convex AI text output (fallback) completed");
          return { rawText: result.text, json: null };
        }

        console.log("[ PIPELINE ] ========== FULL AI REQUEST PROMPT (EXACT VALUES BEING SENT) ==========");
        console.log("[ PIPELINE ] System Prompt (system param):", JSON.stringify(systemPrompt));
        console.log("[ PIPELINE ] User Prompt (prompt param):", JSON.stringify(userPrompt));
        console.log("[ PIPELINE ] ====================================================================");
        const result = await generateObject({
          model,
          system: systemPrompt,
          prompt: userPrompt,
          schema: zodSchema,
        });

        console.log("[ PIPELINE ] Convex AI structured output completed");
        return {
          json: result.object,
          rawText: null,
        };
      } else {
        // Generate text output
        console.log("[ PIPELINE ] Convex AI generating text output");
        console.log("[ PIPELINE ] ========== FULL AI REQUEST PROMPT (EXACT VALUES BEING SENT) ==========");
        console.log("[ PIPELINE ] System Prompt (system param):", JSON.stringify(systemPrompt));
        console.log("[ PIPELINE ] User Prompt (prompt param):", JSON.stringify(userPrompt));
        console.log("[ PIPELINE ] ====================================================================");
        const result = await generateText({
          model,
          system: systemPrompt,
          prompt: userPrompt,
        });

        console.log("[ PIPELINE ] Convex AI text output completed");
        return {
          rawText: result.text,
          json: null,
        };
      }
    } catch (error) {
      console.error("[ PIPELINE ] Convex AI processing error:", error);
      throw new Error(`AI processing failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  },
});

