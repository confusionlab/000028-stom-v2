import { action } from "./_generated/server";
import { v } from "convex/values";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject, generateText } from "ai";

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
    console.log("[ PIPELINE ] Convex AI action called, model:", args.request.model || "openai/google/gemini-2.5-flash-lite");
    
    // Get the AI model from OpenRouter
    const openrouter = createOpenRouter({
      apiKey: process.env.OPENROUTER_API_KEY,
    });
    const model = openrouter(args.request.model || "openai/google/gemini-2.5-flash-lite");

    try {
      if (args.outputSchema) {
        // Generate structured output
        console.log("[ PIPELINE ] Convex AI generating structured output");
        const result = await generateObject({
          model,
          system: args.request.systemPromptTemplate,
          prompt: args.request.userPrompt,
          schema: args.outputSchema,
        });

        console.log("[ PIPELINE ] Convex AI structured output completed");
        return {
          json: result.object,
          rawText: null,
        };
      } else {
        // Generate text output
        console.log("[ PIPELINE ] Convex AI generating text output");
        const result = await generateText({
          model,
          system: args.request.systemPromptTemplate,
          prompt: args.request.userPrompt,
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

