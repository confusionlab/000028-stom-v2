# Stom v2 - Node-Based Execution System

A sophisticated node-based execution system built with Next.js, Convex, and Clerk.

## Architecture

This project implements a complex runtime system for executing node-based workflows with:
- **Authentication**: Clerk integration with Convex
- **Backend**: Convex for real-time data and reactive queries
- **Execution Engine**: Runtime engine for processing node workflows
- **Data Management**: Append-only data KV, mutable pages, immutable history
- **AI Integration**: AI SDK with OpenAI support

## Project Structure

### Convex Backend (`/convex`)
- `schema.ts` - Database schema definition
- `auth.config.ts` - Clerk authentication configuration
- `users.ts` - User management functions
- `sessions.ts` - Session CRUD operations
- `executionStates.ts` - Execution state management
- `dataKV.ts` - Data KV append-only storage
- `blockHistory.ts` - Block execution history
- `actionHistory.ts` - Action event log
- `pages.ts` - Mutable page documents
- `componentRegistry.ts` - Component definitions
- `ai.ts` - AI processing actions

### Frontend (`/src/lib`)
- `types.ts` - Core TypeScript type definitions
- `engine/` - Execution engine and processors
  - `executionEngine.ts` - Core execution orchestrator
  - `nodeFunnel.ts` - Node routing and instance generation
  - `processors/` - Node type processors (ActiveBlock, AI, Page, Branch)
- `stores/` - Convex reactive stores (all stores implemented)
- `data/` - Data handling utilities
  - `dataWriter.ts` - Data validation and storage (partial)
  - `interpolationHelper.ts` - Interpolation resolution (complete)
- `components/` - UI components
  - `ComponentMapper.tsx` - Component routing
  - `ui/` - Base UI components (TextSimple, TextHeading, TextInput, CardsSingleSelect)
  - `registry/` - Component registry JSON definitions

### Next.js App (`/app`)
- `layout.tsx` - Root layout with auth providers
- `page.tsx` - Home page with session list
- `sessions/[id]/page.tsx` - Session page (basic implementation)

### Templates (`/src/templates`)
- `simple-flow.json` - Simple flow template
- `journal-flow.json` - Journal flow template
- `branch-example.json` - Branch example template

## Current Status

### ✅ Fully Implemented
1. **Backend Infrastructure**
   - Convex database schema (all tables)
   - Convex backend functions (users, sessions, executionStates, dataKV, blockHistory, actionHistory, pages, componentRegistry, ai)
   - Clerk authentication integration

2. **Core Engine Architecture**
   - ExecutionEngine class structure
   - NodeFunnel routing logic
   - All 4 processor classes (ActiveBlockProcessor, AIProcessor, PageProcessor, BranchProcessor)
   - Processor type interfaces

3. **Data Layer**
   - All Convex stores implemented (9 stores)
   - InterpolationHelper (complete with relative/absolute path conversion)
   - DataWriter class structure (missing schema validation)

4. **UI Components (Basic)**
   - TextSimple, TextHeading, TextInput, CardsSingleSelect components
   - ComponentMapper for component routing
   - Component registry JSON files (8 components)

5. **Templates**
   - 3 template JSON files with node-map definitions

6. **Pages**
   - Home page with session list
   - Session page basic structure (displays history)

### 🚧 Partially Implemented
1. **Processors** - Basic structure exists but missing:
   - Full queue management (AI Queue, Page Queue)
   - Reactive waiting for data dependencies
   - Per-resource FIFO serialization
   - Complete queue order handling
   - Data dependency resolution

2. **ExecutionEngine Integration**
   - ExecutionEngine exists but not connected to session page
   - State persistence callbacks incomplete
   - Crash recovery not implemented

3. **ActiveBlockProcessor**
   - Missing `continue()` mechanism
   - No active block state tracking
   - Data writing flow incomplete

4. **DataWriter**
   - Missing schema validation (ajv integration)
   - Relative to absolute path conversion incomplete

5. **Session Page**
   - Displays block history but doesn't run ExecutionEngine
   - No active block rendering
   - No execution flow integration

6. **Components**
   - Missing CardsMultiSelect component
   - Components don't integrate with processor continue() flow

### ❌ Not Implemented
1. **Renderer** (Spec 8.6)
   - No Renderer component
   - Missing timeline composition (BlockHistory + ActiveBlock)
   - No pending/active/snapshot state management
   - No scrolling, focus, animation policies
   - No opacity transitions
   - No keyboard shortcuts (Enter, Cmd/Ctrl+Enter)

2. **Execution Flow Integration**
   - ExecutionEngine not wired to session page
   - No active block state management
   - Processors don't fully connect to stores
   - Missing queue reactive waiting

3. **Crash Recovery**
   - Queue reconstruction from Action History
   - State recovery on session resume

4. **Development Tools**
   - Observability tool (keyboard shortcut, panels for node map, history, data KV)
   - Node Map Editor (`/editor` route with ReactFlow)

5. **Advanced Features**
   - Draft.js integration for rich text input
   - Schema validation with ajv
   - Component registry runtime resolution
   - Node map snapshot on session creation

## Getting Started

### Prerequisites
- Node.js 18+
- pnpm
- Convex account
- Clerk account

### Setup
1. Install dependencies:
```bash
pnpm install
```

2. Configure Convex:
```bash
npx convex dev
```

3. Set up environment variables:
- `NEXT_PUBLIC_CONVEX_URL` - Your Convex deployment URL
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - Clerk publishable key
- `CLERK_JWT_ISSUER_DOMAIN` - Clerk JWT issuer domain

4. Run development server:
```bash
pnpm dev
```

## Key Concepts

### Node Types
- **Display/Input**: Blocking UI nodes
- **AI**: Non-blocking AI processing
- **Page**: Non-blocking page mutations
- **Branch**: Conditional routing

### Data Model
- **Immutable**: Block history, action history, data KV
- **Mutable**: Pages, execution state
- **Runtime-only**: Queues, active blocks

### Execution Flow
1. ExecutionEngine schedules nodes
2. NodeFunnel routes to processors
3. Processors handle execution logic
4. State persists to Convex
5. Renderer displays UI

## Documentation

For detailed specifications, see:
- `/spec.md` - Complete technical specification
- `/pipeline-demo.md` - Pipeline demo documentation

## License

Private project
