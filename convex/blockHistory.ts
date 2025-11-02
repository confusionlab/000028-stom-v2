import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Append to block history
export const appendBlockHistory = mutation({
  args: {
    sessionId: v.id("sessions"),
    nodeInstanceId: v.string(),
    type: v.union(v.literal("display"), v.literal("input")),
    component: v.string(),
    props: v.any(),
  },
  handler: async (ctx, args) => {
    const timestamp = new Date().toISOString();
    const entry = {
      nodeInstanceId: args.nodeInstanceId,
      timestamp,
      type: args.type,
      component: args.component,
      props: args.props,
    };

    // Find existing block history
    const existing = await ctx.db
      .query("blockHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (existing) {
      // Append to existing history
      await ctx.db.patch(existing._id, {
        history: [...existing.history, entry],
      });
    } else {
      // Create new block history
      await ctx.db.insert("blockHistory", {
        sessionId: args.sessionId,
        history: [entry],
      });
    }

    return timestamp;
  },
});

// Get block history for a session
export const getBlockHistory = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("blockHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
  },
});

