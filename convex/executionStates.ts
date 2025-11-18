import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Create execution state for a session
export const createExecutionState = mutation({
  args: {
    sessionId: v.id("sessions"),
    nodeMapSnapshot: v.object({
      nodeMapId: v.string(),
      firstNode: v.string(),
      nodes: v.any(),
      metadata: v.object({
        title: v.optional(v.string()),
        version: v.string(),
        createdAt: v.string(),
        imageUrl: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
      }),
    }),
  },
  handler: async (ctx, args) => {
    // Check if execution state already exists for this session
    const existing = await ctx.db
      .query("executionStates")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
    
    if (existing) {
      console.warn(`Execution state already exists for session ${args.sessionId}`);
      return existing._id;
    }
    
    const id = await ctx.db.insert("executionStates", {
      sessionId: args.sessionId,
      nodeMapSnapshot: args.nodeMapSnapshot,
      latestNodeId: args.nodeMapSnapshot.firstNode,
      status: "running",
      completedNodes: [],
      activeInstances: [],
      updatedAt: Date.now(),
    });
    
    return id;
  },
});

// Get execution state for a session
export const getExecutionState = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("executionStates")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
  },
});

// Get execution states for multiple sessions (batch query)
export const getExecutionStatesBySessionIds = query({
  args: { sessionIds: v.array(v.id("sessions")) },
  handler: async (ctx, args) => {
    const states = await Promise.all(
      args.sessionIds.map(async (sessionId) => {
        return await ctx.db
          .query("executionStates")
          .withIndex("sessionId", (q) => q.eq("sessionId", sessionId))
          .first();
      })
    );
    
    // Return as a map for easy lookup
    const stateMap: Record<string, typeof states[0]> = {};
    states.forEach((state, index) => {
      if (state) {
        stateMap[args.sessionIds[index]] = state;
      }
    });
    
    return stateMap;
  },
});

// Update execution state
export const updateExecutionState = mutation({
  args: {
    sessionId: v.id("sessions"),
    latestNodeId: v.optional(v.string()),
    status: v.optional(v.union(v.literal("running"), v.literal("completed"), v.literal("paused"), v.literal("error"))),
    completedNodes: v.optional(v.array(v.string())),
    activeInstances: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const state = await ctx.db
      .query("executionStates")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (!state) {
      throw new Error("Execution state not found");
    }

    const update: any = {
      updatedAt: Date.now(),
    };

    if (args.latestNodeId !== undefined) update.latestNodeId = args.latestNodeId;
    if (args.status !== undefined) update.status = args.status;
    if (args.completedNodes !== undefined) update.completedNodes = args.completedNodes;
    if (args.activeInstances !== undefined) update.activeInstances = args.activeInstances;
    if (args.error !== undefined) update.error = args.error;

    await ctx.db.patch(state._id, update);
  },
});

