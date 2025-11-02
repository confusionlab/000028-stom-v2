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
- `stores/` - Convex reactive stores
- `data/` - Data handling utilities
- `components/` - UI components (to be implemented)

### Next.js App (`/app`)
- `layout.tsx` - Root layout with auth providers
- `page.tsx` - Home page

## Current Status

### ✅ Completed
1. Project structure and dependencies
2. Convex schema and backend functions
3. Clerk authentication configuration
4. Convex stores for data persistence
5. Execution engine architecture
6. Type definitions
7. Interpolation helper utilities

### 🚧 In Progress
- Renderer and UI components
- Session pages
- Templates and component registry

### 📋 To Do
- Development tools (observability, editor)
- Component implementations
- Template definitions
- Full execution flow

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
