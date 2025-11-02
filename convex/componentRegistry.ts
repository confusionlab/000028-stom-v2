import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// Get component by key
export const getComponent = query({
  args: { componentKey: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("componentRegistry")
      .withIndex("componentKey", (q) => q.eq("componentKey", args.componentKey))
      .first();
  },
});

// Get all components
export const getAllComponents = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("componentRegistry").collect();
  },
});

// Register a component (used for syncing from codebase)
export const registerComponent = mutation({
  args: {
    componentKey: v.string(),
    componentId: v.string(),
    version: v.string(),
    nodeTypes: v.array(v.union(
      v.literal("display"),
      v.literal("input"),
      v.literal("ai"),
      v.literal("page"),
      v.literal("branch")
    )),
    propsSchema: v.any(),
    inputDataSchema: v.optional(v.any()),
    capabilities: v.optional(v.object({
      usesAI: v.optional(v.object({
        model: v.optional(v.string()),
        parameters: v.optional(v.any()),
        promptTemplate: v.optional(v.string()),
        outputSchema: v.optional(v.any()),
      })),
      editsPage: v.optional(v.object({
        allowedOperations: v.array(v.string()),
        allowedPaths: v.optional(v.array(v.string())),
        schema: v.optional(v.any()),
      })),
    })),
  },
  handler: async (ctx, args) => {
    // Check if component already exists
    const existing = await ctx.db
      .query("componentRegistry")
      .withIndex("componentKey", (q) => q.eq("componentKey", args.componentKey))
      .first();

    const now = Date.now();

    if (existing) {
      // Update existing component
      await ctx.db.patch(existing._id, {
        componentId: args.componentId,
        version: args.version,
        nodeTypes: args.nodeTypes,
        propsSchema: args.propsSchema,
        inputDataSchema: args.inputDataSchema,
        capabilities: args.capabilities,
        updatedAt: now,
      });
    } else {
      // Create new component
      await ctx.db.insert("componentRegistry", {
        componentKey: args.componentKey,
        componentId: args.componentId,
        version: args.version,
        nodeTypes: args.nodeTypes,
        propsSchema: args.propsSchema,
        inputDataSchema: args.inputDataSchema,
        capabilities: args.capabilities,
        createdAt: now,
        updatedAt: now,
      });
    }
  },
});

