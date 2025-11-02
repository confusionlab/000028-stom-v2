import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Append data to Data KV
export const appendData = mutation({
  args: {
    sessionId: v.id("sessions"),
    dataId: v.string(),
    schemaRef: v.string(),
    nodeInstanceId: v.string(),
    data: v.any(),
  },
  handler: async (ctx, args) => {
    const timestamp = new Date().toISOString();
    const instance = {
      timestamp,
      nodeInstanceId: args.nodeInstanceId,
      data: args.data,
    };

    // Find existing data entry
    const existing = await ctx.db
      .query("dataKV")
      .withIndex("sessionId_dataId", (q) => 
        q.eq("sessionId", args.sessionId).eq("dataId", args.dataId)
      )
      .first();

    if (existing) {
      // Append to existing instances
      await ctx.db.patch(existing._id, {
        instances: [...existing.instances, instance],
      });
    } else {
      // Create new data entry
      await ctx.db.insert("dataKV", {
        sessionId: args.sessionId,
        dataId: args.dataId,
        schemaRef: args.schemaRef,
        instances: [instance],
      });
    }

    return timestamp;
  },
});

// Get data by sessionId and dataId
export const getData = query({
  args: {
    sessionId: v.id("sessions"),
    dataId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("dataKV")
      .withIndex("sessionId_dataId", (q) => 
        q.eq("sessionId", args.sessionId).eq("dataId", args.dataId)
      )
      .first();
  },
});

// Get all data for a session
export const getAllData = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("dataKV")
      .withIndex("sessionId_dataId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
  },
});

