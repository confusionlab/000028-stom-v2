# Technical Specification: Node System Data & Runtime Architecture

## 0. Overview

This document defines the full data and runtime architecture for the node-based system. It includes immutable authoring schemas, persistent storage models, runtime-only structures, and execution flow.

---

## 0.0 Application Structure

### File Structure

```
/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Auth routes (sign-in, sign-up, etc.)
│   ├── page.tsx                  # Home page - session list & templates
│   ├── sessions/
│   │   └── [id]/
│   │       └── page.tsx          # Individual session page
│   └── layout.tsx                # Root layout with auth
├── convex/                       # Convex backend
│   ├── schema.ts                 # Database schema
│   ├── auth.ts                   # Clerk integration
│   ├── users.ts                  # User mutations/queries
│   ├── sessions.ts               # Session mutations/queries
│   ├── executionStates.ts        # Execution state mutations/queries
│   ├── dataKV.ts                 # Data KV mutations/queries
│   ├── blockHistory.ts           # Block history mutations/queries
│   ├── actionHistory.ts          # Action history mutations/queries
│   ├── pages.ts                  # Pages mutations/queries
│   ├── componentRegistry.ts      # Component registry queries
│   └── ai.ts                     # AI action for external API calls
├── src/
│   ├── lib/                      # Core system libraries
│   │   ├── engine/
│   │   │   ├── executionEngine.ts    # Execution Engine
│   │   │   ├── nodeFunnel.ts         # Node Funnel
│   │   │   └── processors/
│   │   │       ├── activeBlockProcessor.ts  # Display/Input processor
│   │   │       ├── aiProcessor.ts           # AI processor
│   │   │       ├── pageProcessor.ts         # Page processor
│   │   │       └── branchProcessor.ts       # Branch processor
│   │   ├── stores/               # Store implementations
│   │   │   ├── aiActionStore.ts      # AI action store (calls Convex)
│   │   │   ├── dataKVStore.ts
│   │   │   ├── blockHistoryStore.ts
│   │   │   ├── actionHistoryStore.ts
│   │   │   ├── pageStore.ts
│   │   │   ├── componentRegistryStore.ts
│   │   │   └── nodeMapStore.ts
│   │   ├── renderer/             # UI rendering
│   │   │   └── renderer.ts
│   │   ├── data/                 # Data handling
│   │   │   ├── dataWriter.ts
│   │   │   └── interpolationHelper.ts
│   │   └── types.ts              # Shared types
│   ├── components/               # UI components (shadcn/ui + custom)
│   │   ├── ui/                   # Base UI components
│   │   └── session/              # Session-specific components
│   ├── templates/                # Node map templates (JSON files)
│   │   └── *.json
│   └── components/registry/      # Component registry (JSON files)
│       └── **/*.json
├── public/
├── package.json
└── tsconfig.json
```

### Page Routing

**Root Route (`/`)**: Home Page
- Displays list of previous sessions for the current user
- Shows available templates to start new sessions
- Lightweight queries using `sessions` table metadata only

**Session Route (`/sessions/[id]`)**: Individual Session Page
- Loads full session execution state
- Renders active blocks and manages user interactions
- Fetches all session data: executionState, dataKV, blockHistory, actionHistory, pages
- Handles session continuation and crash recovery

**Editor Route (`/editor`)**: Development Node Map Editor
- Visual node map editor using ReactFlow
- Loads session template JSON files from `src/templates/`
- Allows visual editing of node maps based on nodes
- Save edited node maps back to template files
- Development-only feature (not available in production)

### Component Organization

**System Components** (`src/lib/`): Core execution logic
- Execution Engine, Node Funnel, Processors
- Stores for Convex persistence
- Data handling (validation, interpolation)

**UI Components** (`src/components/`): User-facing components
- Display nodes, Input nodes, Session management UI
- Built with shadcn/ui and Tailwind CSS

**Templates** (`src/templates/`): Node map definitions
- JSON files containing node-map configurations
- Examples: journal flows, assessment flows, etc.

**Component Registry** (`src/components/registry/`): Component definitions
- JSON files defining component schemas, capabilities
- One file per component version

---

## 0.0.0 V1 Components

The following components are used by blocks in V1:

### Display Components

**text-simple**
- Simple text display component
- Used for displaying basic text content

**text-heading**
- Heading component with two text levels
- Small text at top and main heading below
- Used for titles and headers

**text-input**
- Text display component showing a prompt/question and response
- Same style as text-simple but with additional props:
  - `prompt`: Instruction/question text displayed to user
  - `response`: Response text to display (read-only, not interactive)

### Input Components

**cards-single-select**
- Horizontal list of cards (scrollable)
- Single selection mode
- Used for selecting one option from a list

**cards-multi-select**
- Horizontal list of cards (scrollable)
- Multiple selection mode
- Used for selecting multiple options from a list

### AI Components

**ai-process**
- AI processing component
- Uses system-prompt-template "ai-process" for processing
- LLM is instructed to provide clean JSON without code fences
- Used for general AI processing tasks

**ai-select**
- Does NOT do actual branching decision. (branch does.)
- This is only to pick from set of given options and write to variable in reliable way.
- Uses system-prompt-template "ai-select" for decision making
- LLM is instructed to provide clean JSON without code fences and to only pick from provided options
- Used for conditional logic and routing decisions
- Can be used to implement AI-based branching by leveraging AI to make decisions

### Branch Components

**branch**
- Branch component that reads variables
- Not AI-based - evaluates conditions based on data values
- Used for conditional logic and routing decisions based on data state
- Can be used with AI outputs (e.g., using ai-process results to make branching decisions)

### Pages (V2 Scope)

Pages functionality is not included in V1. Essential endpoints for the page system will be created for the engine, but full page components and features will be implemented in V2.

---

## 0.1 Tech Stack

### Core Framework & Infrastructure
* **Next.js** - React framework for the application
* **TypeScript** - Type safety for schemas and complex data structures
* **Convex** - Database and real-time backend (handles all persistence, reactive queries, logging, and error tracking)

### Authentication
* **Clerk** - User authentication and session management

### Validation & Schema
* **Zod** - Runtime schema validation
* **ajv** - JSON Schema validation for author-time validation
* **zod-to-json-schema** - Convert Zod schemas to JSON Schema format

### Rich Text Editing
* **Draft.js** - Rich text editor for input components

### Animations
* **GSAP** - Animation library for UI transitions and effects

### AI Integration
* **Open Router** - AI API routing service for accessing multiple AI models
* **Vercel AI SDK** - AI SDK for making AI requests (works with Open Router)

### Form Handling
* **React Hook Form** - Form library with Zod integration for Input nodes

### Utilities
* **uuid** or **nanoid** - UUID generation for node-instance-ids, session-ids, etc.
* **date-fns** or **dayjs** - Date/time handling for ISO8601 timestamps

### UI Components & Styling
* **Tailwind CSS** - Utility-first CSS framework
* **shadcn/ui** - Component library (works with Tailwind + React)

### State Management
* **Zustand** or **Jotai** - Lightweight React state management for runtime queues and active blocks (or React Context)

### Built-in Convex Features (Preferred Over External Libraries)
The following use Convex's built-in capabilities instead of external libraries:

* **JSON Pointer handling** - Implement JSON Pointer path operations in application code (Convex provides native JSON manipulation capabilities for building these operations)
* **Error tracking & logging** - Use Convex's built-in logging and error tracking features
* **Data fetching** - Use Convex's reactive queries (no need for React Query/SWR)
* **Real-time subscriptions** - Use Convex's real-time data subscriptions

### Optional / Conditional
* **ReactFlow** - Visual node editor for development `/editor` route (required for node map editing)
* **React DnD** or **Dnd Kit** - Alternative drag-and-drop library (not needed if using ReactFlow)
* **Monaco Editor** - Only if building a code editor for authoring node maps

---

## 1. Identifiers

* **node-map-id**: UUID (authoring time)
* **node-id**: UUID (authoring time)
* **node-instance-id**: UUID (generated by node-funnel per execution, unique per run)
* **session-id**: UUID (per execution session)
* **component-id**: string (registry key)
* **data-id**: string (stable key for all instances)
* **page-id**: string (unique per mutable page)
* **qid**: string (generated queue identifier, format: `{node-instance-id}:{data-id}` for AI Queue, `{node-instance-id}` for Page Queue)

---

## 2. Authoring Schemas (Immutable)

### 2.1 Node Object

```json
{
  "node-id": "uuid",
  "node-type": "display | input | ai | page | branch",
  "component": "component-id",
  "component-version": "semver",
  "props": { "...": "validated by component schema" },
  "write-data-id?": "string",
  "next-node?": "node-id",
  "branch-condition?": {
    "op": "and | or",
    "args": [
      {
        "left": { "var": "path" },
        "cmp": "== | != | > | >= | < | <=",
        "right": { "const": 18 }
      }
    ]
  },
  "metadata?": { "label?": "string", "notes?": "string" }
}
```

#### Node Types

| Characteristic | Display | Input | AI | Page | Branch |
|----------------|---------|-------|----|------|--------|
| **Category** | Blocks | Blocks | Actions | Actions | Actions |
| **Visibility** | Visible component | Visible component | Invisible action | Invisible action | Invisible action |
| **Execution** | Blocking | Blocking | Non-blocking | Non-blocking | Blocking |
| **Read Data** | `${data-id}` interpolation | `${data-id}` interpolation | `${data-id}` interpolation | `${data-id}` interpolation | `${data-id}` interpolation |
| **Write Data** | - | Write to Data KV (append-only) | Write to Data KV (append-only) | Edit Page (mutable) | - |
| **Flow Control** | `next-node` | `next-node` | `next-node` | `next-node` | Conditional routes |

### 2.2 Node Map

```json
{
  "node-map-id": "uuid",
  "first-node": "node-id",
  "nodes": { "node-id": { /* Node Object */ } },
  "metadata": { "title?": "string", "version": "semver", "createdAt": "iso8601" }
}
```

### 2.3 Component Registry

```json
{
  "component-id": "string",
  "version": "semver",
  "node-types": ["display", "input", "ai", "page", "branch"],
  "propsSchema": { "$schema": "https://json-schema.org/draft/2020-12/schema", "...": "..." },
  "inputDataSchema?": { "$schema": "https://json-schema.org/draft/2020-12/schema", "...": "..." },
  "capabilities": {
    "usesAI?": {
      "model?": "string",
      "parameters?": { /* model-specific parameters */ },
      "promptTemplate?": "string",
      "outputSchema?": { /* Schema for AI output and Data KV write */ }
    },
    "editsPage?": {
      "allowedOperations": ["set", "upsert", "patch", "delete"],
      "allowedPaths?": ["json-pointer-pattern"],
      "schema?": { /* Schema for page document structure */ }
    }
  }
}
```

Note on Page components: The target page must be supplied via component `props` (e.g., `pageId: string`). The `PageProcessor` extracts this value to populate the `page-id` field in the Page Action at runtime.

---

## 3. Persistent Stores

### 3.1 Data KV (Immutable Append-Only)

```json
{
  "data-id": "string",
  "schemaRef": "component-id@version | custom://path",
  "instances": [
    {
      "timestamp": "iso8601",
      "node-instance-id": "uuid",
      "data": { /* validated payload matching schemaRef */ }
    }
  ]
}
```

* **Schema Reference Mapping:**
  * For **Input nodes**: `schemaRef` points to `inputDataSchema` of the component (submitted data is validated as input payload)
  * For **AI nodes**: `schemaRef` points to `capabilities.usesAI.outputSchema` of the component (AI output is validated against outputSchema)
  * Interpolation paths navigate within the `data` payload only (metadata fields like `timestamp` and `node-instance-id` are ignored for path resolution)

### 3.2 Block History (Append-Only)

```json
{
  "history": [
    {
      "node-instance-id": "uuid",
      "timestamp": "iso8601",
      "type": "display | input",
      "component": "component-id@version",
      "props": {}
    }
  ]
}
```

* **Props are fully resolved:** All interpolation references (e.g., `${data-id.field}`) have been resolved to actual values at the time the block was executed. No interpolation syntax remains in the stored props.

### 3.3 Action History (Append-Only)

```json
{
  "history": [
    {
      "node-instance-id": "uuid",
      "timestamp": "iso8601",
      "status": "enqueued | processing | success | error",
      "error?": "string",
      "qid?": "string",
      "queue-order?": "integer",
      "action": { /* AI Action | Page Action | Branch Action */ }
    }
  ]
}
```

* **Actions contain fully resolved data:** All interpolation references have been resolved to actual values at the time the action was executed. No interpolation syntax remains in the stored action data.
* Sorted by timestamp
* Append-only event log; multiple entries per `node-instance-id` are allowed to represent state transitions


### 3.4 Pages (Mutable)

```json
{
  "page-id": "string",
  "updatedAt": "iso8601",
  "doc": {}
}
```

### 3.5 Execution State (Mutable)

```json
{
  "session-id": "uuid",
  "node-map-id": "uuid",
  "started-at": "iso8601",
  "latest-node-id": "node-id",
  "status": "running | completed | paused | error",
  "completed-nodes": ["node-instance-id"],
  "active-instances": ["node-instance-id"],
  "error?": "string"
}
```

### 3.6 Component Registry (Immutable)

```json
{
  "component-id@version": {
    "component-id": "string",
    "version": "semver",
    "node-types": ["display", "input", "ai", "page", "branch"],
    "propsSchema": { "$schema": "https://json-schema.org/draft/2020-12/schema", "...": "..." },
    "capabilities": { /* as defined in 2.3 */ }
  }
}
```

### 3.7 Persistence

**Storage Backend:** Convex is used as the database for all persistent data.

The following data is persisted in Convex:

* **Immutable Stores:**
  * Block History
  * Data KV
  * Action History
  * Node Map
  * Component Registry

* **Mutable:**
  * Pages
  * Execution State

* **Runtime-Only (Not Persisted):**
  * Active Block
  * AI Process Queue
  * Page Process Queue

### 3.7.1 Local-Only Runtime Architecture

**Key Design Principle:** All runtime execution operates on **local-only in-memory stores**. Convex is used **only** for initial restore (loading existing session state) and periodic autosave (throttled saves).

**Runtime Data Flow:**

1. **Session Start/Restore:**
   * Load all session data from Convex once: Data KV, Block History, Action History, Execution State, Pages
   * Copy data into local in-memory stores
   * Begin execution using local stores as the source of truth

2. **During Runtime:**
   * All reads/writes operate on local in-memory stores only
   * No synchronous Convex reads during execution
   * Processors execute against local stores for maximum performance

3. **Autosave (Throttled):**
   * All writes to local stores trigger a scheduled autosave
   * Autosave is throttled to a maximum frequency of once every 30 seconds
   * Prevents excessive bandwidth usage while ensuring crash recovery
   * Multiple writes within 30 seconds are batched into a single save
   * On save, all local store changes are synchronized to Convex

4. **Crash Recovery:**
   * On restart, load latest state from Convex (last successful autosave)
   * Reconstruct local stores from Convex data
   * Resume execution from the last persisted state

**Benefits:**
* **Performance:** No network latency during execution
* **Offline-first:** Execution works without continuous connectivity
* **Bandwidth efficiency:** Throttled saves reduce server load
* **Consistency:** Local stores provide immediate consistency guarantees
* **Reliability:** Autosave ensures minimal data loss on crash

**Implementation:**
* Local stores are implemented as React refs or Zustand stores
* Autosave uses a 30-second throttle with batching
* Processors and engine operate exclusively on local stores
* Convex mutations are called only during restore and throttled autosave

---

## 3.8 Convex Database Schema

### 3.8.1 Authentication & Users

**Clerk Integration:**
Convex has built-in support for Clerk authentication. The integration pattern follows:
* Use `ConvexProviderWithClerk` component wrapper for the application
* Clerk authentication state is automatically available in Convex queries/mutations
* Use Clerk webhooks to sync user data when users are created/updated/deleted in Clerk

**Users Table:**
```typescript
{
  _id: Id<"users">,
  clerkId: string,                    // Clerk's unique user identifier
  email: string,
  name?: string,
  profileImage?: string,
  createdAt: number,                  // Unix timestamp
  updatedAt: number                 // Unix timestamp
}
```
* **Index:** `clerkId` (unique index for quick lookups)
* **Index:** `email` (for email-based queries)

**User Data Sync:**
* Clerk webhook events (`user.created`, `user.updated`, `user.deleted`) trigger Convex webhook handlers
* Webhook handlers create/update/delete corresponding user records in Convex `users` table
* This keeps user data synchronized between Clerk and Convex

### 3.8.2 Sessions

**Sessions Table (Lightweight Metadata):**
```typescript
{
  _id: Id<"sessions">,
  userId: Id<"users">,               // Reference to user who owns the session
  nodeMapId: string,                  // The node-map-id that was used (reference to template)
  status: "running" | "completed" | "paused" | "error",
  startedAt: number,                  // Unix timestamp
  completedAt?: number,               // Unix timestamp (when status becomes "completed")
  latestNodeId?: string,              // Current node-id (for resume capability)
  metadata: {                         // Lightweight metadata for home page queries
    title?: string,                   // User-friendly title
    templateName?: string,            // Name of the template used
    lastActivityAt: number,           // Unix timestamp of last activity
    nodeCount?: number,               // Total nodes in the session
    completedNodeCount?: number       // Number of completed nodes
  },
  createdAt: number,
  updatedAt: number
}
```
* **Index:** `userId` (to fetch all sessions for a user)
* **Index:** `status` (to filter by status)
* **Index:** `userId_status` (composite index: `userId`, `status`) for efficient home page queries

**Home Page Query Pattern:**
When querying the home page, only fetch lightweight session metadata. Query should:
* Filter by `userId` (current authenticated user)
* Filter by `status` (e.g., "running", "completed") as needed
* Project only: `_id`, `nodeMapId`, `status`, `startedAt`, `completedAt`, `metadata`
* Exclude full execution state and session data until user opens a specific session

**Full Session Execution State:**
The full execution state (as defined in section 3.5) is stored in a separate table for performance:

**ExecutionState Table:**
```typescript
{
  _id: Id<"executionStates">,
  sessionId: Id<"sessions">,         // Reference to sessions table
  nodeMapSnapshot: {                  // Snapshot of node-map at session creation
    nodeMapId: string,
    firstNode: string,
    nodes: Record<string, NodeObject>,
    metadata: {
      title?: string,
      version: string,
      createdAt: string
    }
  },
  latestNodeId?: string,
  status: "running" | "completed" | "paused" | "error",
  completedNodes: string[],           // Array of node-instance-ids
  activeInstances: string[],          // Array of node-instance-ids
  error?: string,
  updatedAt: number
}
```
* **Index:** `sessionId` (unique index, one execution state per session)
* This table is only queried when opening a specific session (not on home page)

### 3.8.3 Session Templates & Snapshots

**Template Storage:**
* Session templates (node-maps) are stored in the **codebase** as JSON files
* Component registry is stored in the **codebase** as JSON files
* These serve as the source of truth for creating new sessions

**Session Creation Snapshot Process:**
When a user creates a session from a template:
1. Load the node-map template from codebase
2. Load all referenced components from codebase component registry
3. Create a **snapshot** of the node-map (copy it completely)
4. Store the snapshot in `executionState.nodeMapSnapshot` in the database
5. Store lightweight metadata in `sessions` table

**Why Snapshots:**
* Templates and components in codebase may evolve over time
* Existing sessions must remain immutable and reference the exact template/component versions they were created with
* This ensures session replay/recovery works correctly even after codebase updates

### 3.8.4 Data KV

**DataKV Table:**
```typescript
{
  _id: Id<"dataKV">,
  sessionId: Id<"sessions">,         // Which session this data belongs to
  dataId: string,                    // The data-id key
  schemaRef: string,                  // Component-id@version or custom://path
  instances: Array<{
    timestamp: string,                // ISO8601
    nodeInstanceId: string,           // UUID
    data: any                         // Validated payload matching schemaRef
  }>
}
```
* **Index:** `sessionId_dataId` (composite index: `sessionId`, `dataId`) for fast lookups
* Append-only: new instances are added to the `instances` array, never modified
* Query pattern: Filter by `sessionId` and `dataId`, read the `instances` array

### 3.8.5 Block History

**BlockHistory Table:**
```typescript
{
  _id: Id<"blockHistory">,
  sessionId: Id<"sessions">,
  history: Array<{
    nodeInstanceId: string,           // UUID
    timestamp: string,                 // ISO8601
    type: "display" | "input",
    component: string,                // component-id@version
    props: Record<string, any>
  }>
}
```
* **Index:** `sessionId` for fetching all block history for a session
* Append-only: new entries are added to the `history` array
* Sorted by `timestamp` when queried

### 3.8.6 Action History

**ActionHistory Table:**
```typescript
{
  _id: Id<"actionHistory">,
  sessionId: Id<"sessions">,
  history: Array<{
    nodeInstanceId: string,           // UUID
    timestamp: string,                 // ISO8601
    status: "enqueued" | "processing" | "success" | "error",
    error?: string,
    qid?: string,                     // Queue identifier
    queueOrder?: number,
    action: {                         // AI Action | Page Action | Branch Action
      type: "ai" | "page" | "branch",
      timestamp: string,
      // ... action-specific fields (see section 4)
    }
  }>
}
```
* **Index:** `sessionId` for fetching all action history for a session
* Append-only event log: multiple entries per `node-instance-id` represent state transitions
* Sorted by `timestamp` when queried
* Used for crash recovery: reconstruct queues from Action History entries with `status: "enqueued"` or `"processing"`

### 3.8.7 Pages

**Pages Table:**
```typescript
{
  _id: Id<"pages">,
  sessionId: Id<"sessions">,         // Which session this page belongs to
  pageId: string,                     // The page-id (unique within session)
  updatedAt: string,                  // ISO8601 timestamp
  doc: Record<string, any>            // Mutable page document (JSON)
}
```
* **Index:** `sessionId_pageId` (composite index: `sessionId`, `pageId`) for fast lookups
* Mutable: `doc` and `updatedAt` are updated in place
* Query pattern: Filter by `sessionId` and `pageId`

### 3.8.8 Component Registry

**ComponentRegistry Table:**
```typescript
{
  _id: Id<"componentRegistry">,
  componentKey: string,               // Format: "component-id@version" (e.g., "WelcomeMessage@1.0.0")
  componentId: string,
  version: string,
  nodeTypes: Array<"display" | "input" | "ai" | "page" | "branch">,
  propsSchema: Record<string, any>,   // JSON Schema
  inputDataSchema?: Record<string, any>, // JSON Schema (optional)
  capabilities?: {
    usesAI?: {
      model?: string,
      parameters?: Record<string, any>,
      promptTemplate?: string,
      outputSchema?: Record<string, any>
    },
    editsPage?: {
      allowedOperations: Array<"set" | "upsert" | "patch" | "delete">,
      allowedPaths?: Array<string>,
      schema?: Record<string, any>
    }
  },
  createdAt: number,
  updatedAt: number
}
```
* **Index:** `componentKey` (unique index for component lookups)
* **Index:** `componentId_version` (composite index: `componentId`, `version`)
* Read-only from application perspective (components are versioned, no updates)
* Components are loaded from codebase and stored here for runtime resolution
* When session is created, referenced components are resolved from this table (or codebase if not yet loaded)

**Note:** Components can also be queried directly from codebase, but storing them in Convex allows for:
* Faster runtime resolution
* Version tracking
* Audit trail of which components were used in which sessions

### 3.8.9 Complete Convex Schema Definition

```typescript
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
```

### 3.8.10 Query Patterns

**Home Page (Lightweight Session List):**
```typescript
// Query: Get all sessions for current user with only metadata
const sessions = await ctx.db
  .query('sessions')
  .withIndex('userId_status', (q) => 
    q.eq('userId', currentUserId).eq('status', 'running')
  )
  .collect();

// Only returns: _id, userId, nodeMapId, status, startedAt, completedAt, metadata
// Does NOT fetch executionState, dataKV, blockHistory, actionHistory, pages
```

**Open Session (Full Session Data):**
```typescript
// Query: Get full execution state for a specific session
const executionState = await ctx.db
  .query('executionStates')
  .withIndex('sessionId', (q) => q.eq('sessionId', sessionId))
  .first();

// Query: Get all Data KV for session
const dataKV = await ctx.db
  .query('dataKV')
  .withIndex('sessionId_dataId', (q) => q.eq('sessionId', sessionId))
  .collect();

// Query: Get block history
const blockHistory = await ctx.db
  .query('blockHistory')
  .withIndex('sessionId', (q) => q.eq('sessionId', sessionId))
  .first();

// Query: Get action history
const actionHistory = await ctx.db
  .query('actionHistory')
  .withIndex('sessionId', (q) => q.eq('sessionId', sessionId))
  .first();

// Query: Get all pages for session
const pages = await ctx.db
  .query('pages')
  .withIndex('sessionId_pageId', (q) => q.eq('sessionId', sessionId))
  .collect();
```

**Session Creation (Snapshot Process):**
1. User selects a template (node-map) from codebase
2. Load node-map JSON from codebase
3. Resolve all referenced components (check `componentRegistry` table, or load from codebase if not found)
4. Create session record in `sessions` table with lightweight metadata
5. Create `executionState` record with full `nodeMapSnapshot` (copied node-map)
6. Session is now ready to run with immutable snapshot

---

## 4. Action Schemas

### 4.1 AI Action

```json
{
  "type": "ai",
  "timestamp": "iso8601",
  "request": {
    "user-prompt": "string",
    "system-prompt-template": "process | branch | etc",
    "vars": {},
    "model": "string"
  },
  "response?": { "rawText?": "string", "json?": {} },
  "write-data-id?": "string"
}
```

### 4.2 Page Action

```json
{
  "type": "page",
  "timestamp": "iso8601",
  "page-id": "string",
  "ops": [
    {
      "op": "set | upsert | patch | delete",
      "path": "json-pointer",
      "value?": {}
    }
  ]
}
```

### 4.3 Branch Action

```json
{
  "type": "branch",
  "timestamp": "iso8601",
  "condition": {
    "op": "and | or",
    "args": [
      { "left": { "var": "path" }, "cmp": "==|!=|>|>=|<|<=", "right": { "const|var": any } },
      { "op": "and|or", "args": [ /* nested */ ] }
    ]
  },
  "evaluated?": {
    "result": true | false,
    "evaluated": {
      "op?": "and | or",
      "args?": [ /* recursive evaluated args */ ],
      "left?": "resolved value",
      "cmp?": "==|!=|>|>=|<|<=",
      "right?": "resolved value"
    }
  },
  "next-node-id?": "node-id",
  "route?": { "when": { /* AST */ }, "to": "node-id" }
}
```

The `evaluated` field captures the resolved values used during condition evaluation for debugging and auditing purposes. For comparison conditions, it shows the resolved left/right values and the operator used. For logical operations, it recursively contains the evaluated sub-conditions.

---

## 5. Runtime-Only Structures

### 5.1 Active Block

```json
{
  "node-instance-id": "uuid",
  "status": "pending | active",
  "ui": { "component": "component-id@version", "props": {} }
}
```

* **Runtime placeholder** for the currently rendering Display or Input node
* Only one Active Block can exist at a time (blocking execution)
* Distinct from `active-instances` in Execution State, which tracks ALL in-flight nodes (including queued AI/Page nodes)

### 5.2 Queues

#### AI Process Queue

```json
{
  "qid": {
    "node-instance-id": "uuid",
    "status": "pending | processing",
    "queue-order": "integer",
    "action": { /* AI Action */ }
  }
}
```

* Note: To check if a data-id is pending/processing, extract read data-ids from the node schema props (interpolation) when enqueueing and query the queue accordingly.
* Per-resource serialization: AI actions are serialized per `write-data-id` (FIFO by `queue-order`) to avoid concurrent writes changing `.last` semantics.

#### Page Process Queue

```json
{
  "qid": {
    "node-instance-id": "uuid",
    "status": "pending | processing",
    "queue-order": "integer",
    "action": { /* Page Action */ }
  }
}
```

* Per-resource serialization: Page actions are serialized per `page-id` (FIFO by `queue-order`) to avoid path-level conflicts.
---

## 6. Interpolation

* Interpolation reads data from Data KV only.

* **Interpolation Design Principle:**
  * Interpolation happens **ONLY ONCE** per processor execution, **AFTER** checking that all required data is ready
  * Processors first extract data-ids from interpolation patterns (using `extractDataIds` helper)
  * Processors check if any required data-ids are pending/processing in AI/Page queues
  * Processors **wait** (poll) until all dependencies are ready
  * Only then do processors call `resolveAllInterpolations` to convert all `${data-id}` patterns to actual values
  * The resolved props/data are then stored in history and passed to components/renderer
  * **No interpolation should occur in Renderer** - all props are already fully resolved by processors

* Syntax (zero-based indexing):
  * `${data-id}` → entire array
  * `${data-id[0]}` → first element (index 0)
  * `${data-id[1..3]}` → index range from 1 to 3 (inclusive, zero-based)
  * `${data-id.last.feeling}` → property of last element (if object)
  * `${data-id.first.field}` → property of first element (if object)
  * Can use `.last` or `.first` to access first/last array elements
  * Authored variable paths use dot-path within the payload; at resolution time these are converted to absolute indices and JSON Pointers into the payload

* Pending references block execution until resolved.

* There should be helper function that turns relative interpolation to absolute. 
    * This function provides an absolute path/index/range from the relative data-id in the node-map authored version (which doesn't specify which specific index, like `.last` or entire array).
    * The processors that receive it override the authored data-id with the absolute path.
    * This ensures consistency if more instances are added later - the conversion uses the absolute index/range that existed at the moment of execution.
    * `.last` should be turned into absolute index at that moment.
    * Entire array should turn into index range at that moment.

---

## 7. Branch Conditions

```json
{
  "op": "and | or",
  "args": [
    { "left": { "var": "path" }, "cmp": "==|!=|>|>=|<|<=", "right": { "const|var": any } },
    { "op": "and|or", "args": [ /* nested */ ] }
  ]
}
```

* No side effects; output determines next node.
* Routes defined as:

```json
{
  "routes": [
    { "when": { /* AST */ }, "to": "node-id" }
  ]
}
```

* If no route matches, use `next-node` from the node schema.

---

## 8. System Components & Responsibilities

### 8.0 ExecutionEngine

**Responsibilities:**
* Orchestrates execution flow (picks first-node or resumes from latest-node-id)
* Uses `NodeMapStore` to load node maps for execution
* Maintains execution session state (Execution State store)
* Provides centralized state management API for other components
* Persists Execution State to Convex after each successful node completion for crash recovery
* Manages session lifecycle (start, resume, end)
* Provides authoritative source for all node instances in the current execution
* Centralizes next-node scheduling: processors return `next-node-id`, ExecutionEngine invokes NodeFunnel after persistence completes
* **Initial empty session:** Automatically schedules the first node when starting a new session

**State Management API:**
* **Add active instance:** Called by NodeFunnel when starting a new node
* **Remove active instance:** Called by processors when completing a node
* **Update latest-node-id:** Called by processors when completing a node
* **Schedule next node:** Called by processors with `next-node-id`; ExecutionEngine persists state then invokes NodeFunnel
* **Persist state:** Called automatically after state changes

**Execution State:**
```json
{
  "session-id": "uuid",
  "node-map-id": "uuid",
  "started-at": "iso8601",
  "latest-node-id": "node-id",
  "status": "running | completed | paused | error",
  "completed-nodes": ["node-instance-id"],
  "active-instances": ["node-instance-id"],
  "error?": "string"
}
```

**State Persistence:**
* State changes are applied atomically when called through the API
* Persistence is automatic after state changes
* **Only after persistence completes:** ExecutionEngine invokes NodeFunnel for the next node
* On crash recovery:
  * Load execution state from Convex
  * Use `ActionHistoryStore` to reconstruct queue state from Action History
  * Resume from `latest-node-id`

### 8.1 NodeFunnel
* Receives `node-id` and `node-map` (invoked by ExecutionEngine)
* Generates `node-instance-id`
* **Calls ExecutionEngine:** adds `node-instance-id` to `active-instances`
* Routes to appropriate processor based on node-type (processors handle all queue management, Action History logging, and next-node scheduling)

### 8.2 ActiveBlockProcessor
* Handles Display and Input nodes
* Resolves data dependencies
* Manages component rendering lifecycle
* Pre-validates input data for UX feedback (DataWriter is authoritative validator)
* Calls `DataWriter` for Input nodes (authoritative validation and write)
* **Calls ExecutionEngine:** removes `node-instance-id` from `active-instances`, updates `latest-node-id`, schedules next node

### 8.3 AIProcessor
* Manages AI Queue (enqueuing, queue-order assignment, per-resource FIFO serialization by `write-data-id`)
* Logs Action History entries (`enqueued`, `processing`, `success`/`error`)
* Calls Convex AI action to execute AI requests (runs on backend for security and API key management)
* Validates AI outputs against schema (DataWriter is authoritative validator)
* Calls `DataWriter` for AI nodes
* **Calls ExecutionEngine:** removes `node-instance-id` from `active-instances`, updates `latest-node-id`, schedules next node (if present)

### 8.4 PageProcessor
* Manages Page Queue (enqueuing, queue-order assignment, per-resource FIFO serialization by `page-id`)
* Logs Action History entries (`enqueued`, `processing`, `success`/`error`)
* Executes page operations
* Updates mutable page documents
* Derives `page-id` from the Page component's props (validated by the component `propsSchema`)
* **Calls ExecutionEngine:** removes `node-instance-id` from `active-instances`, updates `latest-node-id`, schedules next node (if present)

### 8.5 BranchProcessor
* Evaluates branch conditions
* Determines next node based on routes
* **Calls ExecutionEngine:** removes `node-instance-id` from `active-instances`, updates `latest-node-id`, schedules next node

### 8.6 Renderer
* Full-viewport container (fills vw/vh) with no outer gap. Components own padding and bespoke animations.
* Composes the timeline from two sources in chronological order, top → bottom (old → new):
  * Source A: `BlockHistoryStore` (completed blocks) → renders as `snapshot` variant with fully resolved props
  * Source B: `ActiveBlockProcessor` (exactly one current block) → renders as `active` variant or `pending` placeholder with fully resolved props
  * New blocks always append to the bottom
* Conflict resolution & deduping across sources (same `node-instance-id`):
  * If an entry appears in both sources, prefer the `ActiveBlockProcessor` representation while it is not snapshotted
  * Once the processor completes and the history entry exists, render only the `snapshot` from history
  * Guarantee exactly one `active` at any time (enforced by `ActiveBlockProcessor`)
* Derived status model (v1):
  * `active` | `snapshotted`
  * Status is not persisted; it is derived by the renderer from the source:
    * From `BlockHistoryStore` → implicitly `snapshotted`
    * From `ActiveBlockProcessor` → always `active` (processor waits for data dependencies internally before emitting)
* Note: Processors handle pending data dependencies internally via polling; renderer never sees pending blocks
* Animation policy (v1):
  * Renderer decides `shouldAnimate`; components implement the animation
  * Newly mounted active blocks: `shouldAnimate = true`
  * Restored history and restored sessions: `shouldAnimate = false` (no animation on restore)
  * Reduced-motion preferences are out of scope in v1
* Opacity policy:
  * Active block: 100% opacity
  * History blocks: 40% opacity with 0.3s fade transition
  * When the user scrolls up and the active block’s center is below the viewport center, set all blocks to 100% opacity
  * Apply hysteresis to avoid flicker (e.g., enter at 50% of viewport height, exit at 40%)
  * If there is no active block, render all at 100% opacity
  * Implementation option: wrap all history blocks in a single container and toggle that container’s opacity; render the active block separately. On `continue()`, remove the active, insert its `snapshot` into the history container
* Scrolling and focus:
  * On `continue()`, remove the active component and insert its `snapshot` counterpart (visually identical for display blocks), then smoothly center the new active block once it actually mounts (not while pending)
  * Ensure the new active input receives focus; debounce auto-scroll if the user is actively scrolling
* Inputs and triggers:
  * Display blocks: `Enter` triggers `continue()`
  * Input blocks:
    * Typing inputs: `Cmd+Enter` (macOS) / `Ctrl+Enter` (Windows/Linux) submits
    * Single-click inputs: click submits
    * Multi-click inputs: select via clicks, then `Cmd/Ctrl+Enter`; components may expose a visible "Continue" button
  * While active, text inputs use Draft.js (or bespoke UIs). On submit, convert Draft.js content to simple Markdown via a helper and persist Markdown in Data KV
* Data and props contract:
  * Processors use `InterpolationHelper` to resolve data dependencies before passing props to Renderer
  * Renderer receives fully resolved props (no interpolation needed) and passes them directly to components
  * Components do not read from storage; no `dataKey`/`dataId` is provided in props
  * Block History stores the same fully resolved props that were rendered during the active phase, ensuring snapshots are visually identical
  * Standard props include: `variant: 'active' | 'snapshot'`, `shouldAnimate: boolean`, `nodeInstanceId: string`, `indexInTimeline: number`, optional `resumeFocus: boolean`
* Responsibilities (summary):
  * Instantiates UI components and handles user interactions
  * May perform pre-validation for UX feedback (non-authoritative; `DataWriter` performs final validation)
  * Calls `continue()` on `ActiveBlockProcessor`
* Edge cases:
  <!-- * Initial empty session: `ExecutionEngine` automatically schedules the first node -->
  * Blocks cannot be canceled in v1
  * Data arrival ordering: before rendering an active block, interpolation waits if required data-ids are pending/processing in AI/Page queues (see Active Block flow)

### 8.7 DataWriter
* **Authoritative validator:** Validates data against `schemaRef` (no other component should claim data is "already validated")
* Uses `DataKVStore` to append to Data KV (immutable)
* Returns absolute path/index for relative `write-data-id`
* Converts relative to absolute indices

### 8.8 InterpolationHelper
* Resolves `${data-id}` references to absolute paths
* Converts `.last`, `.first`, and array references to concrete indices
* Uses `DataKVStore` to read Data KV and take snapshot at resolution time

### 8.9 AIActionStore
* Manages AI action calls to Convex backend
* Calls Convex `ai.ts` action with AI request parameters
* Returns AI response data to AIProcessor
* Handles Open Router API integration via Vercel AI SDK (server-side)
* Secure API key management (keys stored in Convex environment variables)
* Used by `AIProcessor` to execute external AI API calls

### 8.10 DataKVStore
* Manages Data KV persistence in Convex
* Provides append-only write operations for data instances
* Provides read operations for data retrieval
* Used by `DataWriter` for writing validated data
* Used by `InterpolationHelper` for reading data during interpolation

### 8.11 BlockHistoryStore
* Manages Block History persistence in Convex
* Provides append-only write operations for block history entries
* Used by `ActiveBlockProcessor` to record display/input node executions

### 8.12 ActionHistoryStore
* Manages Action History persistence in Convex
* Provides append-only write operations for action entries
* Provides read operations for crash recovery and queue reconstruction
* Used by processors to record AI/Page/Branch action executions
* Used by `ExecutionEngine` for recovering queue state on restart

### 8.13 PageStore
* Manages Pages persistence in Convex
* Provides read/write operations for mutable page documents
* Handles page operations (set, upsert, patch, delete)
* Used by `PageProcessor` to update page documents

### 8.14 ComponentRegistryStore
* Manages Component Registry persistence in Convex
* Provides read-only operations for resolving components
* Resolves components by `component-id@version`
* Used by processors and renderer to load component schemas and capabilities

### 8.15 NodeMapStore
* Manages Node Map persistence in Convex
* Provides read-only operations for loading node maps
* Loads node maps by `node-map-id`
* Used by `ExecutionEngine` to load node maps for execution

### Component Responsibility Summary

| Component | Primary Responsibility | Key Operations |
|-----------|------------------------|----------------|
| **ExecutionEngine** | Centralized state management & persistence | Store Execution State, provide API for add/remove/update operations, handle persistence atomically, centralize next-node scheduling |
| **NodeFunnel** | Node routing & instance generation | Generate `node-instance-id`, add to `active-instances`, dispatch to appropriate processor (invoked by ExecutionEngine) |
| **ActiveBlockProcessor** | Display/Input node execution | Handle rendering lifecycle, pre-validate inputs for UX, remove from `active-instances` on completion, schedule next node |
| **AIProcessor** | AI node execution | Manage AI Queue (enqueuing, queue-order, per-resource FIFO), log Action History, call AIActionStore for AI requests, schedule next node (non-blocking), remove from `active-instances` on completion |
| **PageProcessor** | Page node execution | Manage Page Queue (enqueuing, queue-order, per-resource FIFO), log Action History, execute page operations, schedule next node (non-blocking), remove from `active-instances` on completion |
| **BranchProcessor** | Branch node execution | Evaluate conditions, determine next node, remove from `active-instances` on completion, schedule next node |
| **Renderer** | UI rendering & interaction | Instantiate components, handle user interactions, pre-validate for UX (non-authoritative), call `continue()` on ActiveBlockProcessor |
| **DataWriter** | Data validation & storage | **Authoritative validator:** Validate against schemas (no other component claims "already validated"), append to Data KV |
| **InterpolationHelper** | Data reference resolution | Convert relative to absolute paths |
| **AIActionStore** | AI API calls | Server-side AI requests via Convex actions, secure API key management |
| **DataKVStore** | Data KV persistence | Append-only writes, read operations for Data KV (stored in Convex) |
| **BlockHistoryStore** | Block History persistence | Append-only writes for block history entries (stored in Convex) |
| **ActionHistoryStore** | Action History persistence | Append-only writes, read operations for action history (stored in Convex) |
| **PageStore** | Pages persistence | Read/write operations for mutable page documents (stored in Convex) |
| **ComponentRegistryStore** | Component Registry persistence | Read-only operations for component resolution (stored in Convex) |
| **NodeMapStore** | Node Map persistence | Read-only operations for loading node maps (stored in Convex) |

---

## 9. Runtime Execution Flow (NodeFunnel)

1. ExecutionEngine picks the first-node (or if resuming, reads from latest-node-id) and passes to NodeFunnel

NodeFunnel
0. Receive `node-id` within `node-map` (invoked by ExecutionEngine after persistence completes)
1. Generate `node-instance-id`.
2. **Call ExecutionEngine:** Add `node-instance-id` to `active-instances`
3. Dispatch to appropriate processor:
   * **Display/Input:** Pass to ActiveBlockProcessor (blocks execution)
   * **AI:** Pass to AIProcessor (non-blocking; processor handles enqueuing, Action History, and next-node scheduling)
   * **Page:** Pass to PageProcessor (non-blocking; processor handles enqueuing, Action History, and next-node scheduling)
   * **Branch:** Pass to BranchProcessor (blocks execution)

Active Block
0. Receive node schema of Display or Input
1. Check the `props` and see if there's any data interpolation (read). 
2. If so, check if AI Process Queue has that data-id pending or processing. If so, WAIT until they are gone from queue.
3. Use `InterpolationHelper` to convert the relative data to absolute (For what it's about to read). The helper function provides the absolute path, and the processor overrides the authored data-id with it for consistency.
4. Use `InterpolationHelper` to resolve all interpolation references in props, producing fully resolved props.
5. Hold the block schema for the component and its resolved props. (The actual rendering and creation of component are done by Renderer.)
6. Wait for the component to call continue()
7. If it was Input block
     a. Renderer may pre-validate for UX feedback (optional, not authoritative).
    b. Using DataWriter, pass along write-data-id and the data object. DataWriter performs authoritative validation against `inputDataSchema`.
    c. DataWriter will convert the relative write-data-id to an absolute path and return it. Overwrite the write-data-id with the absolute. (For what it has inputted/written).
8. Use `BlockHistoryStore` to add the block with fully resolved props to the block-history (no interpolation strings remain)
9. **Call ExecutionEngine:** Update `latest-node-id`, remove `node-instance-id` from `active-instances`, schedule next node (atomic update, then ExecutionEngine invokes NodeFunnel after persistence)

AI Queue (handled by AIProcessor)
0. Receive node schema of AI.
1. Check the `props` and see if there's any data interpolation (read for prompt).
2. Extract all referenced data-ids from interpolation.
3. For each referenced data-id:
   * Check if AI Process Queue has that same data-id pending or processing.
   * If same data-id found: Queue this request with `pending` status, assign queue-order integer, and reactively wait until the blocking request completes.
   * If different data-id: Allow parallel processing (no blocking).
4. Serialize by `write-data-id`: ensure FIFO processing for the same `write-data-id` to avoid concurrent writes to the same Data KV key.
5. Enqueue to AI Queue with `pending` status, assign `queue-order`, append `enqueued` entry to Action History.
6. If next-node exists, **Call ExecutionEngine:** schedule next node (ExecutionEngine persists then invokes NodeFunnel; execution continues non-blocking).
7. Once all blocking data-ids are ready, use `InterpolationHelper` to convert the relative data to absolute (For what it's about to read). The helper function provides the absolute path, and the processor overrides the authored data-id with it for consistency.
8. Use `InterpolationHelper` to resolve all interpolation references in props, producing fully resolved props for the AI request.
9. Mark the node as `processing` and append a `processing` entry to Action History (append-only).
10. Call AIActionStore to send AI request via Convex action (server-side secure API call to Open Router).
11. Wait for response from AIActionStore. When received response, validate the AI output against `capabilities.usesAI.outputSchema` using DataWriter (authoritative validation).
12. Using DataWriter, pass along write-data-id and the validated data object.
13. DataWriter will convert the relative write-data-id to an absolute path and return it. Overwrite the write-data-id with the absolute.
14. Use `ActionHistoryStore` to add a `success` entry with the fully resolved action object into the action-history (no interpolation strings remain).
15. Remove the action from the queue.
16. **Call ExecutionEngine:** Update `latest-node-id`, remove `node-instance-id` from `active-instances` (atomic, no next-node scheduling at completion since it was already scheduled at enqueue)

Branch
0. Receive node schema of Branch
1. Extract data-ids from `branch-condition` (variable references like `{ var: "data-id" }`) using `extractDataIds` helper
2. Check if AI Process Queue has any of those data-ids pending or processing. If so, WAIT (poll) until they are gone from queue
3. Get data map and evaluate the branch condition directly using data values (no prop interpolation needed for branch conditions)
4. Use `ActionHistoryStore` to add the fully resolved action with condition evaluation results to action-history
5. **Call ExecutionEngine:** Update `latest-node-id`, remove `node-instance-id` from `active-instances`, schedule next node (atomic update, then ExecutionEngine invokes NodeFunnel after persistence)

Page (handled by PageProcessor)
0. Receive node schema of Page.
1. Check the `props` and see if there's any data interpolation (read).
2. Extract target `page-id` from component props (e.g., `props.pageId`) and include it in the Page Action.
3. Extract all referenced data-ids from interpolation.
4. For each referenced data-id:
   * Check if AI Process Queue has that same data-id pending or processing.
   * If same data-id found: Queue this request with `pending` status, assign queue-order integer, and reactively wait until the blocking request completes.
   * If different data-id: Allow parallel processing (no blocking).
5. Serialize by `page-id`: ensure FIFO processing for the same `page-id` to avoid conflicting page writes.
6. Enqueue to Page Queue with `pending` status, assign `queue-order`, append `enqueued` entry to Action History.
7. If next-node exists, **Call ExecutionEngine:** schedule next node (ExecutionEngine persists then invokes NodeFunnel; execution continues non-blocking).
8. Once all blocking data-ids are ready, use `InterpolationHelper` to convert the relative data to absolute (For what it's about to read). The helper function provides the absolute path, and the processor overrides the authored data-id with it for consistency.
9. Use `InterpolationHelper` to resolve all interpolation references in props and page operation values, producing fully resolved data for page operations.
10. Mark the node as `processing` and append a `processing` entry to Action History (append-only).
11. Execute page operations and use `PageStore` to update the page document.
12. Use `ActionHistoryStore` to add a `success` entry with the fully resolved action object (including all resolved page operation values) into the action-history (no interpolation strings remain).
13. Remove the action from the queue.
14. **Call ExecutionEngine:** Update `latest-node-id`, remove `node-instance-id` from `active-instances` (atomic, no next-node scheduling at completion since it was already scheduled at enqueue)


---

## 10. Data Rules

* Only Pages are mutable.
* All other entities are append-only.
* Each runtime execution creates a new `node-instance-id`.
* Branch nodes perform no write or side effect.

---

## 11. Validation Rules

* **Author-time:** JSON Schema validation for nodes and data.
* **Runtime:**
  * **Input submission:** DataWriter validates against component's `inputDataSchema` (authoritative). Renderer/ActiveBlockProcessor may pre-validate for UX feedback (non-authoritative).
  * **AI output:** DataWriter validates against component's `capabilities.usesAI.outputSchema` (authoritative)
  * **Branch conditions:** Validate condition structures
  * **Page operations:** Validate against component's `propsSchema` and `capabilities.editsPage.allowedOperations`/`allowedPaths`

**Authority:** DataWriter is the sole authoritative validator for data writes. No other component should claim data is "already validated" before DataWriter processes it.

---

## 12. Example: Simple Flow

Display → Input → AI → Branch → Page

```json
{
  "flow": [
    { "node-type": "display", "next": "input-1" },
    { "node-type": "input", "write-data-id": "journal-entry" },
    { "node-type": "ai", "write-data-id": "journal-summary" },
    { "node-type": "branch" },
    { "node-type": "page" }
  ]
}
```

---

## 13. Error Handling & Failure Recovery

### 13.1 Error States

**Block/Input Errors:**
* If component fails to render or user submission fails validation:
  * Mark `node-instance-id` in execution state with error status
  * Use `BlockHistoryStore` to record the error state (if applicable) or update Execution State error field
  * Stop execution (no automatic retry)

**AI Action Errors:**
* If AI request fails or validation fails:
  * Mark entry in AI Queue with error status
  * Use `ActionHistoryStore` to add to Action History with `status: "error"` and `error: "message"`
  * Remove from queue
  * Continue to `next-node` if present (fail gracefully)

**Page Action Errors:**
* If page operation fails:
  * Mark entry in Page Queue with error status
  * Use `ActionHistoryStore` to add to Action History with `status: "error"`
  * Remove from queue
  * Continue to `next-node` if present

**Branch Errors:**
* If condition evaluation fails:
  * Mark `node-instance-id` in execution state with error status
  * Use `ActionHistoryStore` to add to Action History with `status: "error"`
  * Stop execution

### 13.2 Failure Recovery

**Crash Recovery:**
* Execution State is persisted atomically after each node completion
* On restart:
  1. Load Execution State from persistence
  2. Check `status` field
  3. If `status: "running"`: resume from `latest-node-id`
  4. Use `ActionHistoryStore` to reconstruct queues from Action History
  5. Resume processing

**Queue Recovery:**
* AI Queue and Page Queue are runtime-only
* On restart, use `ActionHistoryStore` to reconstruct from Action History:
  * Find all `status: "enqueued"` entries
  * Find all `status: "processing"` entries (may need retry logic)
  * Re-enqueue based on `timestamp` and `queue-order`

**Instance Tracking Recovery:**
* Use `ActionHistoryStore` and `BlockHistoryStore` to check for all `node-instance-id`s
* Reconstruct `active-instances` and `completed-nodes`
* Resume execution with valid state

---

## 14. Invariants

* Pages: mutable.
* All others: append-only.
* Interpolation is deterministic.
* Node execution IDs are globally unique (UUIDs).
* Action History is an append-only event log with `enqueued → processing → success|error` transitions.

---

## 15. Operational Notes

* Retries and queue backoff.
* Observability via `node-instance-id` and `qid`.
* Schema versioning and migration by component-version.
* Idempotency: use `node-instance-id` as the idempotency key across Data KV, Action History, and Execution State updates.
* Per-resource FIFO ordering: serialize AI by `write-data-id` and Page by `page-id`.
* Page writes: apply optimistic concurrency (`updatedAt`/version) with retry on conflict; enforce `allowedOperations` and `allowedPaths` at runtime.

---

## 16. Development Tools

### 16.1 Observability Tool

**Activation:**
- Press `1` key during active session to toggle the observability tool
- Only available in development mode

**Display Panels:**
- **Node Map View:**
  - Visual representation of the full node-map for the current session
  - Highlights the current position (`latest-node-id`)
  - Shows node relationships and flow connections
  - Displays node types, component IDs, and metadata

- **Block History:**
  - Timeline view of all completed blocks (Display/Input nodes)
  - Shows `node-instance-id`, timestamp, component, and props
  - Sorted chronologically (oldest → newest)

- **Action History:**
  - Event log of all actions (AI, Page, Branch nodes)
  - Shows status transitions: `enqueued → processing → success|error`
  - Displays `node-instance-id`, `qid`, `queue-order`, and action details
  - Filterable by status and action type

- **Data KV:**
  - Key-value view of all data instances in the session
  - Organized by `data-id`
  - Shows all instances with timestamps and `node-instance-id`
  - Expandable/collapsible per data-id for browsing nested data

**Implementation Notes:**
- Real-time updates using Convex reactive queries
- Overlay/modal UI that doesn't block session interaction
- Keyboard shortcut handling via global event listener
- Accessible only in development environment (environment variable check)

### 16.2 Node Map Editor (`/editor`)

**Purpose:**
- Visual editing interface for session templates (node maps)
- Load, edit, and save node map JSON files

**Features:**
- **ReactFlow Integration:**
  - Visual node-based editor with drag-and-drop nodes
  - Connection lines between nodes representing flow (`next-node` relationships)
  - Node visualization showing node-type, component, and metadata

- **Template Loading:**
  - Load session template JSON from `src/templates/*.json`
  - Display full node-map structure in ReactFlow canvas
  - Parse and render nodes with their connections

- **Node Editing:**
  - Edit node properties inline (component, props, write-data-id, etc.)
  - Add/remove nodes
  - Connect/disconnect nodes (update `next-node` references)
  - Configure branch conditions and routes
  - Edit node metadata (labels, notes)

- **Save Functionality:**
  - Export edited node-map as JSON
  - Save to template file in `src/templates/`
  - Validate node-map structure before saving

**Implementation Notes:**
- Development-only route (not accessible in production)
- Uses ReactFlow for visual editing capabilities
- JSON Schema validation for node-map structure
- File system write operations for saving templates (dev environment only)
