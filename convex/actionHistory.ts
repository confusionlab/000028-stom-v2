import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Append to action history
export const appendActionHistory = mutation({
  args: {
    sessionId: v.id("sessions"),
    nodeInstanceId: v.string(),
    status: v.union(v.literal("enqueued"), v.literal("processing"), v.literal("success"), v.literal("error")),
    error: v.optional(v.string()),
    qid: v.optional(v.string()),
    queueOrder: v.optional(v.number()),
    action: v.any(),
  },
  handler: async (ctx, args) => {
    const timestamp = new Date().toISOString();
    const entry = {
      nodeInstanceId: args.nodeInstanceId,
      timestamp,
      status: args.status,
      error: args.error,
      qid: args.qid,
      queueOrder: args.queueOrder,
      action: args.action,
    };

    // Find existing action history
    const existing = await ctx.db
      .query("actionHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (existing) {
      // Append to existing history
      await ctx.db.patch(existing._id, {
        history: [...existing.history, entry],
      });
    } else {
      // Create new action history
      await ctx.db.insert("actionHistory", {
        sessionId: args.sessionId,
        history: [entry],
      });
    }

    return timestamp;
  },
});

// Get action history for a session
export const getActionHistory = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("actionHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
  },
});

