import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Create a new session
export const createSession = mutation({
  args: {
    userId: v.id("users"),
    nodeMapId: v.string(),
    metadata: v.object({
      title: v.optional(v.string()),
      templateName: v.optional(v.string()),
      nodeCount: v.optional(v.number()),
    }),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const sessionId = await ctx.db.insert("sessions", {
      userId: args.userId,
      nodeMapId: args.nodeMapId,
      status: "running",
      startedAt: now,
      metadata: {
        ...args.metadata,
        lastActivityAt: now,
        completedNodeCount: 0,
      },
      createdAt: now,
      updatedAt: now,
    });

    return sessionId;
  },
});

// Get sessions for a user
export const getSessionsByUser = query({
  args: {
    userId: v.id("users"),
    status: v.optional(v.union(v.literal("running"), v.literal("completed"), v.literal("paused"), v.literal("error"))),
  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("sessions").withIndex("userId", (q) => q.eq("userId", args.userId));
    
    if (args.status) {
      const status = args.status;
      query = ctx.db.query("sessions").withIndex("userId_status", (q) => 
        q.eq("userId", args.userId).eq("status", status)
      );
    }

    return await query.collect();
  },
});

// Get a specific session
export const getSession = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.sessionId);
  },
});

// Update session status
export const updateSessionStatus = mutation({
  args: {
    sessionId: v.id("sessions"),
    status: v.union(v.literal("running"), v.literal("completed"), v.literal("paused"), v.literal("error")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Session not found");
    }

    const update: any = {
      status: args.status,
      updatedAt: Date.now(),
    };

    if (args.status === "completed" && !session.completedAt) {
      update.completedAt = Date.now();
    }

    if (args.error) {
      update.error = args.error;
    }

    await ctx.db.patch(args.sessionId, update);
  },
});

// Update session metadata
export const updateSessionMetadata = mutation({
  args: {
    sessionId: v.id("sessions"),
    metadata: v.object({
      title: v.optional(v.string()),
      templateName: v.optional(v.string()),
      nodeCount: v.optional(v.number()),
      completedNodeCount: v.optional(v.number()),
    }),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.patch(args.sessionId, {
      metadata: {
        ...args.metadata,
        lastActivityAt: now,
      },
      updatedAt: now,
    });
  },
});

// Update latest node ID
export const updateLatestNodeId = mutation({
  args: {
    sessionId: v.id("sessions"),
    latestNodeId: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sessionId, {
      latestNodeId: args.latestNodeId,
      updatedAt: Date.now(),
    });
  },
});

