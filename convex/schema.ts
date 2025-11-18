import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  // Users (Clerk-synced)
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),
    profileImage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('clerkId', ['clerkId'])
    .index('email', ['email']),

  // Sessions (lightweight metadata for home page)
  sessions: defineTable({
    userId: v.id('users'),
    nodeMapId: v.string(),
    status: v.union(v.literal('running'), v.literal('completed'), v.literal('paused'), v.literal('error')),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    latestNodeId: v.optional(v.string()),
    metadata: v.object({
      title: v.optional(v.string()),
      templateName: v.optional(v.string()),
      lastActivityAt: v.number(),
      nodeCount: v.optional(v.number()),
      completedNodeCount: v.optional(v.number()),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('userId', ['userId'])
    .index('status', ['status'])
    .index('userId_status', ['userId', 'status']),

  // Execution State (full session state, only loaded when opening session)
  executionStates: defineTable({
    sessionId: v.id('sessions'),
    nodeMapSnapshot: v.object({
      nodeMapId: v.string(),
      firstNode: v.string(),
      nodes: v.any(), // Record<string, NodeObject>
      metadata: v.object({
        title: v.optional(v.string()),
        version: v.string(),
        createdAt: v.string(),
        imageUrl: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
      }),
    }),
    latestNodeId: v.optional(v.string()),
    status: v.union(v.literal('running'), v.literal('completed'), v.literal('paused'), v.literal('error')),
    completedNodes: v.array(v.string()),
    activeInstances: v.array(v.string()),
    error: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index('sessionId', ['sessionId']),

  // Data KV (append-only data instances)
  dataKV: defineTable({
    sessionId: v.id('sessions'),
    dataId: v.string(),
    schemaRef: v.string(),
    instances: v.array(v.object({
      timestamp: v.string(),
      nodeInstanceId: v.string(),
      data: v.any(),
    })),
  })
    .index('sessionId_dataId', ['sessionId', 'dataId']),

  // Block History (append-only)
  blockHistory: defineTable({
    sessionId: v.id('sessions'),
    history: v.array(v.object({
      nodeInstanceId: v.string(),
      timestamp: v.string(),
      type: v.union(v.literal('display'), v.literal('input')),
      component: v.string(),
      props: v.any(),
    })),
  })
    .index('sessionId', ['sessionId']),

  // Action History (append-only event log)
  actionHistory: defineTable({
    sessionId: v.id('sessions'),
    history: v.array(v.object({
      nodeInstanceId: v.string(),
      timestamp: v.string(),
      status: v.union(v.literal('enqueued'), v.literal('processing'), v.literal('success'), v.literal('error')),
      error: v.optional(v.string()),
      qid: v.optional(v.string()),
      queueOrder: v.optional(v.number()),
      action: v.any(), // AI Action | Page Action | Branch Action
    })),
  })
    .index('sessionId', ['sessionId']),

  // Pages (mutable)
  pages: defineTable({
    sessionId: v.id('sessions'),
    pageId: v.string(),
    updatedAt: v.string(),
    doc: v.any(),
  })
    .index('sessionId_pageId', ['sessionId', 'pageId']),

  // Component Registry (read-only, synced from codebase)
  componentRegistry: defineTable({
    componentKey: v.string(),
    componentId: v.string(),
    version: v.string(),
    nodeTypes: v.array(v.union(
      v.literal('display'),
      v.literal('input'),
      v.literal('ai'),
      v.literal('page'),
      v.literal('branch')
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
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('componentKey', ['componentKey'])
    .index('componentId_version', ['componentId', 'version']),
});

