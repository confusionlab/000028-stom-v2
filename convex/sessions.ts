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
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("sessions").withIndex("userId", (q) => q.eq("userId", args.userId));
    
    if (args.status) {
      const status = args.status;
      query = ctx.db.query("sessions").withIndex("userId_status", (q) => 
        q.eq("userId", args.userId).eq("status", status)
      );
    }

    const sessions = await query.collect();
    
    // Sort by startedAt descending (latest first)
    sessions.sort((a, b) => b.startedAt - a.startedAt);
    
    // Apply limit if provided
    if (args.limit !== undefined) {
      return sessions.slice(0, args.limit);
    }
    
    return sessions;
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

// Delete session and all related data
export const deleteSession = mutation({
  args: {
    sessionId: v.id("sessions"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Verify the session belongs to the user
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== args.userId) {
      throw new Error("Session not found or unauthorized");
    }

    // Delete all related data
    // Execution states
    const executionStates = await ctx.db
      .query("executionStates")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const state of executionStates) {
      await ctx.db.delete(state._id);
    }

    // Data KV
    const dataKV = await ctx.db
      .query("dataKV")
      .withIndex("sessionId_dataId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const kv of dataKV) {
      await ctx.db.delete(kv._id);
    }

    // Block history
    const blockHistory = await ctx.db
      .query("blockHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const history of blockHistory) {
      await ctx.db.delete(history._id);
    }

    // Action history
    const actionHistory = await ctx.db
      .query("actionHistory")
      .withIndex("sessionId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const history of actionHistory) {
      await ctx.db.delete(history._id);
    }

    // Pages
    const pages = await ctx.db
      .query("pages")
      .withIndex("sessionId_pageId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const page of pages) {
      await ctx.db.delete(page._id);
    }

    // Finally, delete the session itself
    await ctx.db.delete(args.sessionId);
  },
});

// Delete all sessions for a user and all related data
export const deleteAllSessionsByUser = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Get all sessions for the user
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("userId", (q) => q.eq("userId", args.userId))
      .collect();

    // Delete all related data for each session
    for (const session of sessions) {
      // Execution states
      const executionStates = await ctx.db
        .query("executionStates")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const state of executionStates) {
        await ctx.db.delete(state._id);
      }

      // Data KV
      const dataKV = await ctx.db
        .query("dataKV")
        .withIndex("sessionId_dataId", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const kv of dataKV) {
        await ctx.db.delete(kv._id);
      }

      // Block history
      const blockHistory = await ctx.db
        .query("blockHistory")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const history of blockHistory) {
        await ctx.db.delete(history._id);
      }

      // Action history
      const actionHistory = await ctx.db
        .query("actionHistory")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const history of actionHistory) {
        await ctx.db.delete(history._id);
      }

      // Pages
      const pages = await ctx.db
        .query("pages")
        .withIndex("sessionId_pageId", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const page of pages) {
        await ctx.db.delete(page._id);
      }

      // Delete the session itself
      await ctx.db.delete(session._id);
    }

    return { deletedCount: sessions.length };
  },
});

