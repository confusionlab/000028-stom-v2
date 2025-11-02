import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Get page document
export const getPage = query({
  args: {
    sessionId: v.id("sessions"),
    pageId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pages")
      .withIndex("sessionId_pageId", (q) => 
        q.eq("sessionId", args.sessionId).eq("pageId", args.pageId)
      )
      .first();
  },
});

// Get all pages for a session
export const getAllPages = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pages")
      .withIndex("sessionId_pageId", (q) => q.eq("sessionId", args.sessionId))
      .collect();
  },
});

// Upsert page document
export const upsertPage = mutation({
  args: {
    sessionId: v.id("sessions"),
    pageId: v.string(),
    doc: v.any(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("pages")
      .withIndex("sessionId_pageId", (q) => 
        q.eq("sessionId", args.sessionId).eq("pageId", args.pageId)
      )
      .first();

    const updatedAt = new Date().toISOString();

    if (existing) {
      // Update existing page
      await ctx.db.patch(existing._id, {
        doc: args.doc,
        updatedAt,
      });
    } else {
      // Create new page
      await ctx.db.insert("pages", {
        sessionId: args.sessionId,
        pageId: args.pageId,
        doc: args.doc,
        updatedAt,
      });
    }

    return updatedAt;
  },
});

// Delete page
export const deletePage = mutation({
  args: {
    sessionId: v.id("sessions"),
    pageId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("pages")
      .withIndex("sessionId_pageId", (q) => 
        q.eq("sessionId", args.sessionId).eq("pageId", args.pageId)
      )
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

