import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Get or create user by Clerk ID
export const getOrCreateUser = mutation({
  args: {
    clerkId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),
    profileImage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try to find existing user
    const existing = await ctx.db
      .query("users")
      .withIndex("clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();

    if (existing) {
      // Update existing user
      await ctx.db.patch(existing._id, {
        email: args.email,
        name: args.name,
        profileImage: args.profileImage,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    // Create new user
    const now = Date.now();
    return await ctx.db.insert("users", {
      clerkId: args.clerkId,
      email: args.email,
      name: args.name,
      profileImage: args.profileImage,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Get user by Clerk ID
export const getUserByClerkId = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
  },
});

// Store/update user (called on sign-in)
export const storeUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Called storeUser without authentication present");
    }

    // Clerk's subject is the user ID
    const clerkId = identity.subject;
    const existing = await ctx.db
      .query("users")
      .withIndex("clerkId", (q) => q.eq("clerkId", clerkId))
      .first();

    if (existing) {
      // Update existing user
      await ctx.db.patch(existing._id, {
        email: identity.email ?? existing.email,
        name: identity.name ?? existing.name,
        profileImage: (identity.picture as string) ?? existing.profileImage,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    // Create new user
    const now = Date.now();
    return await ctx.db.insert("users", {
      clerkId: clerkId,
      email: identity.email ?? "",
      name: identity.name ?? undefined,
      profileImage: (identity.picture as string) ?? undefined,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Get current user
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    // Clerk's subject is the user ID
    const clerkId = identity.subject;
    return await ctx.db
      .query("users")
      .withIndex("clerkId", (q) => q.eq("clerkId", clerkId))
      .first();
  },
});

