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
  - `executionEngine.ts` - Core execution orchestrator with state management
  - `nodeFunnel.ts` - Node routing and instance generation
  - `sessionExecutionManager.ts` - Coordinates engine, processors, and active block state
  - `useSessionExecution.ts` - React hook for session execution management
  - `processors/` - Node type processors (ActiveBlock, AI, Page, Branch)
- `stores/` - Convex reactive stores (all 9 stores implemented)
- `data/` - Data handling utilities
  - `dataWriter.ts` - Data validation (ajv) and storage with relative/absolute path conversion
  - `interpolationHelper.ts` - Interpolation resolution (complete)
- `renderer/` - UI rendering
  - `renderer.tsx` - Timeline composition, pending/active/snapshot states, scrolling, opacity
- `components/` - UI components
  - `ComponentMapper.tsx` - Component routing
  - `ui/` - Base UI components (TextSimple, TextHeading, TextInput, CardsSingleSelect, CardsMultiSelect)
  - `registry/` - Component registry JSON definitions

### Next.js App (`/app`)
- `layout.tsx` - Root layout with auth providers
- `page.tsx` - Home page with template selector and session list
- `sessions/[id]/page.tsx` - Session page with full execution integration
- `editor/page.tsx` - Node Map Editor (development only)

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
   - ExecutionEngine with full state management and persistence
   - NodeFunnel routing logic
   - All 4 processor classes (ActiveBlockProcessor, AIProcessor, PageProcessor, BranchProcessor)
   - SessionExecutionManager coordinating execution flow
   - useSessionExecution React hook for session management

3. **Data Layer**
   - All Convex stores implemented (9 stores)
   - InterpolationHelper (complete with relative/absolute path conversion)
   - DataWriter with ajv schema validation and relative/absolute path conversion
   - Component registry access for schema resolution

4. **UI Components**
   - TextSimple, TextHeading, TextInput, CardsSingleSelect, CardsMultiSelect components
   - ComponentMapper for component routing
   - All components integrated with continue() flow
   - Keyboard shortcuts (Enter, Cmd/Ctrl+Enter)
   - Component registry JSON files (8 components)

5. **Renderer** (Spec 8.6)
   - Full Renderer component with timeline composition
   - Pending/active/snapshot state management
   - Scrolling, focus, and animation policies
   - Opacity transitions with hysteresis
   - Keyboard shortcuts support

6. **Execution Flow Integration**
   - ExecutionEngine fully wired to session page
   - Active block state management via callbacks
   - Processors connected to stores with data access
   - State persistence to Convex
   - Session resume from execution state snapshot
   - Reactive queue waiting for data dependencies (AI/Page processors)
   - Cross-processor dependency checking (AI ↔ Page)
   - Queue reconstruction from Action History on resume

7. **Templates & Sessions**
   - 3 template JSON files with node-map definitions
   - Node map snapshot on session creation (immutable)
   - Proper template loading vs snapshot restoration

8. **Pages**
   - Home page with template selector and session list
   - Session page with full execution integration

9. **Development Tools**
   - Observability tool with keyboard shortcut (`1` key)
   - Node Map, Block History, Action History, and Data KV panels
   - Real-time reactive updates from Convex
   - Development-mode only (disabled in production)
   - Node Map Editor (`/editor` route with ReactFlow)
     - Visual node-based editor with drag-and-drop
     - Template loading from `src/templates/`
     - Connection management for flow relationships
     - JSON export functionality
     - Development-only route (production disabled)

### 🚧 Partially Implemented
1. **Error Handling**
   - Basic error logging implemented
   - Full error recovery and user feedback not complete
   - Error states in execution state tracked but UI feedback limited
   - Queue reconstruction on crash recovery implemented (basic)

2. **Schema Validation**
   - ajv integration complete in DataWriter
   - Component registry schema resolution implemented
   - Schema validation is optional (gracefully handles missing schemas)

### ✅ Development Tools
1. **Observability Tool**
   - Keyboard shortcut (`1` key) to toggle tool (dev only)
   - Four panels: Node Map, Block History, Action History, Data KV
   - Real-time updates using Convex reactive queries
   - Modal overlay UI with tabbed interface
   - Highlights current node position in Node Map view
   - Filterable and expandable views for detailed inspection

### ❌ Not Implemented
1. **Advanced Features**
   - Draft.js integration for rich text input (components use basic textarea)
   - Advanced error recovery UI
   - Enhanced queue resume logic (basic reconstruction works, advanced scenarios need refinement)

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
- `OPENROUTER_API_KEY` - OpenRouter API key (set in Convex Dashboard)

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
