# Pipeline Demo: Step-by-Step Execution Walkthrough

This document demonstrates the complete execution pipeline using a simple example node-map.

---

## Example Node Map: Journal Summary Flow

Our example flow:
1. Display a welcome message
2. User inputs a journal entry
3. AI analyzes and summarizes the entry
4. Branch based on sentiment
5. Update the summary page with results

### Node Map

```json
{
  "node-map-id": "journal-map-001",
  "first-node": "node-display-welcome",
  "nodes": {
    "node-display-welcome": {
      "node-id": "node-display-welcome",
      "node-type": "display",
      "component": "WelcomeMessage",
      "component-version": "1.0.0",
      "props": {
        "title": "Welcome to Journal AI",
        "description": "Share your thoughts and get instant analysis"
      },
      "next-node": "node-input-journal"
    },
    "node-input-journal": {
      "node-id": "node-input-journal",
      "node-type": "input",
      "component": "JournalInput",
      "component-version": "1.0.0",
      "props": {
        "placeholder": "Write your journal entry here...",
        "maxLength": 1000
      },
      "write-data-id": "journal-entry",
      "next-node": "node-ai-analyze"
    },
    "node-ai-analyze": {
      "node-id": "node-ai-analyze",
      "node-type": "ai",
      "component": "SentimentAnalysis",
      "component-version": "1.0.0",
      "props": {
        "prompt": "Analyze the sentiment and key themes: ${journal-entry.last.value}"
      },
      "write-data-id": "journal-analysis",
      "next-node": "node-branch-sentiment"
    },
    "node-branch-sentiment": {
      "node-id": "node-branch-sentiment",
      "node-type": "branch",
      "component": "ConditionalRouter",
      "component-version": "1.0.0",
      "props": {},
      "branch-condition": {
        "op": "and",
        "args": [
          {
            "left": { "var": "journal-analysis.last.sentiment" },
            "cmp": "==",
            "right": { "const": "positive" }
          }
        ]
      },
      "next-node": "node-page-summary-positive"
    },
    "node-page-summary-positive": {
      "node-id": "node-page-summary-positive",
      "node-type": "page",
      "component": "PageUpdater",
      "component-version": "1.0.0",
      "props": {
        "pageId": "summary-page-001",
        "ops": [
          {
            "op": "set",
            "path": "/summary",
            "value": {
              "sentiment": "${journal-analysis.last.sentiment}",
              "themes": "${journal-analysis.last.themes}"
            }
          }
        ]
      },
      "next-node": null
    }
  },
  "metadata": {
    "title": "Journal Summary Flow",
    "version": "1.0.0",
    "createdAt": "2024-01-15T10:00:00Z"
  }
}
```

### Component Registry

```json
{
  "WelcomeMessage@1.0.0": {
    "component-id": "WelcomeMessage",
    "version": "1.0.0",
    "node-types": ["display"],
    "propsSchema": {
      "type": "object",
      "properties": {
        "title": { "type": "string" },
        "description": { "type": "string" }
      },
      "required": ["title"]
    }
  },
  "JournalInput@1.0.0": {
    "component-id": "JournalInput",
    "version": "1.0.0",
    "node-types": ["input"],
    "propsSchema": {
      "type": "object",
      "properties": {
        "placeholder": { "type": "string" },
        "maxLength": { "type": "number" }
      },
      "required": []
    },
    "inputDataSchema": {
      "type": "object",
      "properties": {
        "value": { "type": "string" }
      },
      "required": ["value"]
    }
  },
  "SentimentAnalysis@1.0.0": {
    "component-id": "SentimentAnalysis",
    "version": "1.0.0",
    "node-types": ["ai"],
    "propsSchema": {
      "type": "object",
      "properties": {
        "prompt": { "type": "string" }
      },
      "required": ["prompt"]
    },
    "capabilities": {
      "usesAI": {
        "model": "gpt-4",
        "outputSchema": {
          "type": "object",
          "properties": {
            "sentiment": { "type": "string", "enum": ["positive", "negative", "neutral"] },
            "themes": { 
              "type": "array",
              "items": { "type": "string" }
            },
            "confidence": { "type": "number", "minimum": 0, "maximum": 1 }
          },
          "required": ["sentiment", "themes"]
        }
      }
    }
  },
  "ConditionalRouter@1.0.0": {
    "component-id": "ConditionalRouter",
    "version": "1.0.0",
    "node-types": ["branch"]
  },
  "PageUpdater@1.0.0": {
    "component-id": "PageUpdater",
    "version": "1.0.0",
    "node-types": ["page"],
    "propsSchema": {
      "type": "object",
      "properties": {
        "pageId": { "type": "string" },
        "ops": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
                "op": { "type": "string", "enum": ["set", "upsert", "patch", "delete"] },
              "path": { "type": "string" },
              "value": {}
            },
            "required": ["op", "path"]
          }
        }
      },
      "required": ["pageId", "ops"]
    }
  }
}
```

---

## Step-by-Step Execution

### Initial State

**Execution Engine State:**
```json
{
  "session-id": "session-abc123",
  "node-map-id": "journal-map-001",
  "started-at": "2024-01-15T10:05:00Z",
  "latest-node-id": null,
  "status": "running",
  "completed-nodes": [],
  "active-instances": []
}
```

**Data KV (Empty):**
```json
{}
```

**Block History (Empty):**
```json
{
  "history": []
}
```

**Action History (Empty):**
```json
{
  "history": []
}
```

**Pages (Empty):**
```json
{}
```

---

## Step 1: Start Execution → Display Node

### 1.1 Engine → Node Funnel

**Engine Action:**
- Picks `first-node: "node-display-welcome"`
- Passes to Node Funnel

**Node Funnel:**
- Receives `node-id: "node-display-welcome"` and node-map
- Generates `node-instance-id: "inst-001"`
- Node type is `display` → routes to **ActiveBlockProcessor**
- Adds instance to Execution Engine: `active-instances: ["inst-001"]`

### 1.2 ActiveBlockProcessor

**Step 0:** Receive node schema of Display

**Step 1:** Check props for data interpolation
- Props: `{ "title": "...", "description": "..." }`
- No `${data-id}` references → no data dependencies

**Step 2:** Check AI Process Queue
- No blocking data-ids

**Step 3:** Convert relative to absolute
- No data reads → skip

**Step 4:** Hold block schema
- Component: `WelcomeMessage@1.0.0`
- Props: `{ "title": "Welcome to Journal AI", "description": "Share your thoughts and get instant analysis" }`

### 1.3 Renderer

**Renderer Action:**
- Instantiates `WelcomeMessage` component
- Renders with props
- User sees welcome screen

### 1.4 User Interaction

**User Action:**
- Views welcome screen
- Clicks "Continue" button
- Renderer calls `ActiveBlockProcessor.continue()`

### 1.5 ActiveBlockProcessor (Completion)

**Step 5-6:** Not an Input block → skip

**Step 7:** Add to Block History
```json
{
  "history": [
    {
      "node-instance-id": "inst-001",
      "timestamp": "2024-01-15T10:05:01Z",
      "type": "display",
      "component": "WelcomeMessage@1.0.0",
      "props": {
        "title": "Welcome to Journal AI",
        "description": "Share your thoughts and get instant analysis"
      }
    }
  ]
}
```

**Step 8:** Update execution state atomically
- Update Execution Engine: `latest-node-id: "node-display-welcome"`
- Remove `inst-001` from `active-instances`
- Persist execution state

**Step 9:** Call next node
- `next-node: "node-input-journal"`
- Pass to Node Funnel

---

## Step 2: Input Node

### 2.1 Node Funnel

**Node Funnel:**
- Receives `node-id: "node-input-journal"`
- Generates `node-instance-id: "inst-002"`
- Node type is `input` → routes to **ActiveBlockProcessor**
- Adds instance: `active-instances: ["inst-002"]`

### 2.2 ActiveBlockProcessor

**Step 0:** Receive node schema

**Step 1:** Check props for interpolation
- Props: `{ "placeholder": "...", "maxLength": 1000 }`
- No `${data-id}` references

**Step 2-3:** No data dependencies

**Step 4:** Hold block schema
- Component: `JournalInput@1.0.0`
- Props: `{ "placeholder": "Write your journal entry here...", "maxLength": 1000 }`

### 2.3 Renderer

**Renderer Action:**
- Instantiates `JournalInput` component
- Renders textarea with placeholder
- User can type

### 2.4 User Input

**User Action:**
- Types: "Today was amazing! I finished my project and felt really proud. The team was supportive."
- Clicks "Submit"
- Renderer collects value: `{ "value": "Today was amazing!..." }`
- Validates against `propsSchema` ✓
 - Validates against `inputDataSchema` ✓
- Calls `ActiveBlockProcessor.continue(data)`

### 2.5 ActiveBlockProcessor (Input Completion)

**Step 6:** This is an Input block

**Step 6a:** Data validated already ✓

**Step 6b:** Call Data-Writer
- `write-data-id: "journal-entry"` (relative)
- Data: `{ "value": "Today was amazing!..." }`

**Data-Writer:**
- Validates against `JournalInput@1.0.0.inputDataSchema` ✓
- Creates/updates Data KV:
```json
{
  "journal-entry": {
    "data-id": "journal-entry",
    "schemaRef": "JournalInput@1.0.0",
    "instances": [
      {
        "timestamp": "2024-01-15T10:05:30Z",
        "node-instance-id": "inst-002",
        "data": {
          "value": "Today was amazing! I finished my project and felt really proud. The team was supportive."
        }
      }
    ]
  }
}
```
- Returns absolute path: `journal-entry[0]`

**Step 6c:** Absolute path applied

**Step 7:** Add to Block History
```json
{
  "history": [
    { /* previous display entry */ },
    {
      "node-instance-id": "inst-002",
      "timestamp": "2024-01-15T10:05:30Z",
      "type": "input",
      "component": "JournalInput@1.0.0",
      "props": {
        "placeholder": "Write your journal entry here...",
        "maxLength": 1000,
        "value": "Today was amazing! I finished my project and felt really proud. The team was supportive."
      }
    }
  ]
}
```

**Step 8:** Update execution state atomically
- Update: `latest-node-id: "node-input-journal"`
- Remove `inst-002` from active instances
- Persist execution state

**Step 9:** Call next node
- `next-node: "node-ai-analyze"`
- Pass to Node Funnel

---

## Step 3: AI Node

### 3.1 Node Funnel

**Node Funnel:**
- Receives `node-id: "node-ai-analyze"`
- Generates `node-instance-id: "inst-003"`
- Node type is `ai` → enqueue to **AI Queue** and call next node immediately (non-blocking)
- Adds instance: `active-instances: ["inst-003"]`

### 3.2 AI Processor (Enqueue)

**Step 0:** Receive node schema

**Step 1:** Check props for interpolation
- Props: `{ "prompt": "Analyze...: ${journal-entry.last.text}" }`
- **Has interpolation:** `${journal-entry.last.text}`

**Step 2:** Extract data-ids
- `data-id: "journal-entry"`
- Field: `.last.text`

**Step 3:** Check AI Process Queue for dependencies
- Queue is empty
- No pending/processing entries for `journal-entry`
- No blocking needed

**Step 4:** Convert relative to absolute
- Interpolation Helper resolves `${journal-entry.last.text}`
- Current state: `journal-entry` has 1 instance (index 0)
- Resolves to: `${journal-entry[0].text}` (absolute)
- Props updated: `{ "prompt": "Analyze...: ${journal-entry[0].text}" }`

**Step 5:** Send AI request
- Full prompt: "Analyze the sentiment and key themes: Today was amazing! I finished my project and felt really proud. The team was supportive."
- Model: `gpt-4`

**Step 6:** Mark as processing
- AI Queue:
```json
{
  "inst-003": {
    "node-instance-id": "inst-003",
    "status": "processing",
    "queue-order": 1,
    "action": {
      "type": "ai",
      "timestamp": "2024-01-15T10:05:31Z",
      "request": {
        "user-prompt": "Analyze the sentiment and key themes: Today was amazing! I finished my project and felt really proud. The team was supportive.",
        "system-prompt-template": "process",
        "vars": {},
        "model": "gpt-4"
      },
      "write-data-id": "journal-analysis"
    }
  }
}
```

**Action History (enqueue and processing events):**
```json
{
  "history": [
    {
      "node-instance-id": "inst-003",
      "timestamp": "2024-01-15T10:05:31Z",
      "status": "enqueued",
      "qid": "inst-003",
      "queue-order": 1,
      "action": {
        "type": "ai",
        "timestamp": "2024-01-15T10:05:31Z",
        "request": {
          "user-prompt": "Analyze the sentiment and key themes: Today was amazing! I finished my project and felt really proud. The team was supportive.",
          "model": "gpt-4"
        },
        "write-data-id": "journal-analysis"
      }
    },
    {
      "node-instance-id": "inst-003",
      "timestamp": "2024-01-15T10:05:31Z",
      "status": "processing",
      "qid": "inst-003",
      "queue-order": 1,
      "action": {
        "type": "ai",
        "timestamp": "2024-01-15T10:05:31Z",
        "request": {
          "user-prompt": "Analyze the sentiment and key themes: Today was amazing! I finished my project and felt really proud. The team was supportive.",
          "model": "gpt-4"
        },
        "write-data-id": "journal-analysis"
      }
    }
  ]
}
```

**Note:** Since AI nodes are non-blocking, Node Funnel will immediately call the next node (`node-branch-sentiment`) before waiting for the AI response. That branch execution is shown later in Step 4.

### 3.3 AI Response (Simulated)

**AI Model Response:**
```json
{
  "sentiment": "positive",
  "themes": ["achievement", "team support", "pride"],
  "confidence": 0.95
}
```

### 3.4 AI Processor (Complete)

**Step 7:** Response received
- Validate against `outputSchema` ✓
- Valid object with required fields

**Step 8:** Call Data-Writer
- `write-data-id: "journal-analysis"` (relative)
- Data: `{ "sentiment": "positive", "themes": [...], "confidence": 0.95 }`

**Data-Writer:**
- Validates against `SentimentAnalysis@1.0.0.capabilities.usesAI.outputSchema` ✓
- Appends to Data KV:
```json
{
  "journal-entry": { /* existing */ },
  "journal-analysis": {
    "data-id": "journal-analysis",
    "schemaRef": "SentimentAnalysis@1.0.0",
    "instances": [
      {
        "timestamp": "2024-01-15T10:05:32Z",
        "node-instance-id": "inst-003",
        "data": {
          "sentiment": "positive",
          "themes": ["achievement", "team support", "pride"],
          "confidence": 0.95
        }
      }
    ]
  }
}
```
- Returns absolute path: `journal-analysis[0]`

**Step 9:** Absolute path applied

**Step 10:** Add to Action History
```json
{
  "history": [
    {
      "node-instance-id": "inst-003",
      "timestamp": "2024-01-15T10:05:32Z",
      "status": "success",
      "action": {
        "type": "ai",
        "timestamp": "2024-01-15T10:05:31Z",
        "request": {
          "user-prompt": "Analyze the sentiment...",
          "model": "gpt-4"
        },
        "response": {
          "rawText": "{\"sentiment\":\"positive\",\"themes\":[\"achievement\",\"team support\",\"pride\"],\"confidence\":0.95}",
          "json": { "sentiment": "positive", "themes": ["achievement", "team support", "pride"], "confidence": 0.95 }
        },
        "write-data-id": "journal-analysis"
      }
    }
  ]
}
```

**Step 11:** Remove from queue
- AI Queue becomes empty

**Step 12:** Update execution state atomically
- Update: `latest-node-id: "node-ai-analyze"`
- Remove `inst-003` from active instances
- Persist execution state

**Note:** The AI node does not call the next node here because it already called `node-branch-sentiment` immediately after enqueueing (as mentioned earlier). The AI completion just cleans up state.

---

## Step 4: Branch Node

### 4.1 Node Funnel

**Node Funnel:**
- Receives `node-id: "node-branch-sentiment"` (AI node called it implicitly)
- Generates `node-instance-id: "inst-004"`
- Node type is `branch` → routes to **BranchProcessor**
- Adds instance: `active-instances: ["inst-004"]`

### 4.2 BranchProcessor

**Step 0:** Receive node schema

**Step 1:** Check props for interpolation
- Props: `{}` (empty)
- Condition: `${journal-analysis.last.sentiment == "positive"}`
- **Has interpolation:** `.last.sentiment`

**Step 2:** Check AI Process Queue
- Found `inst-003` with status "processing" writing to `journal-analysis`
- Must WAIT until AI request completes before proceeding

**Step 3:** Convert relative to absolute
- Interpolation Helper resolves `journal-analysis.last.sentiment`
- Current state: `journal-analysis` has 1 instance (index 0)
- Resolves to: `journal-analysis[0].sentiment`
- Condition updated: `journal-analysis[0].sentiment == "positive"`

**Step 4:** Evaluate condition
- Data read: `journal-analysis[0].sentiment = "positive"`
- Condition: `"positive" == "positive"` → **TRUE**
- Branch condition satisfied
- Determine route: Next node based on condition result

**Step 5:** Add to Action History
```json
{
  "history": [
    { /* previous AI entry */ },
    {
      "node-instance-id": "inst-004",
      "timestamp": "2024-01-15T10:05:33Z",
      "status": "success",
      "action": {
        "type": "branch",
        "timestamp": "2024-01-15T10:05:33Z",
        "condition": {
          "op": "and",
          "args": [
            {
              "left": { "var": "journal-analysis.last.sentiment" },
              "cmp": "==",
              "right": { "const": "positive" }
            }
          ]
        },
        "route": {
          "when": { "result": true },
          "to": "node-page-summary-positive"
        }
      }
    }
  ]
}
```

**Step 6:** Update execution state atomically
- Update: `latest-node-id: "node-branch-sentiment"`
- Remove `inst-004` from active instances
- Persist execution state

**Step 7:** Call next node
- Route selected: `node-page-summary-positive`
- Pass to Node Funnel

---

## Step 5: Page Node

### 5.1 Node Funnel

**Node Funnel:**
- Receives `node-id: "node-page-summary-positive"`
- Generates `node-instance-id: "inst-005"`
- Node type is `page` → enqueue to **Page Queue** and call next node immediately (non-blocking)
- Adds instance: `active-instances: ["inst-005"]`

### 5.2 PageProcessor

**Step 0:** Receive node schema

**Step 1:** Check props for interpolation
- Props has operations with interpolation:
  ```json
  {
    "ops": [
      {
        "op": "set",
        "path": "/summary",
        "value": {
          "sentiment": "${journal-analysis.last.sentiment}",
          "themes": "${journal-analysis.last.themes}"
        }
      }
    ]
  }
  ```
- **Has interpolation:** `${journal-analysis.last.sentiment}` and `${journal-analysis.last.themes}`

**Step 2:** Extract data-ids
- Both reference `journal-analysis`
- Fields: `.last.sentiment`, `.last.themes`

**Step 3:** Check AI Process Queue
- Empty
- No blocking

**Step 4:** Convert relative to absolute
- Interpolation Helper resolves both:
  - `${journal-analysis.last.sentiment}` → `${journal-analysis[0].sentiment}`
  - `${journal-analysis.last.themes}` → `${journal-analysis[0].themes}`
- Operations updated:
  ```json
  {
    "ops": [
      {
        "op": "set",
        "path": "/summary",
        "value": {
          "sentiment": "${journal-analysis[0].sentiment}",
          "themes": "${journal-analysis[0].themes}"
        }
      }
    ]
  }
  ```

**Step 5:** Process page operations
- Current Pages state: `{}` (empty)
- Need to create/update a page

**Step 6:** Mark as processing
- Page Queue:
```json
{
  "inst-005": {
    "node-instance-id": "inst-005",
    "status": "processing",
    "queue-order": 1,
    "action": {
      "type": "page",
      "timestamp": "2024-01-15T10:05:34Z",
      "page-id": "summary-page-001",
      "ops": [
        {
          "op": "set",
          "path": "/summary",
          "value": {
            "sentiment": "positive",
            "themes": ["achievement", "team support", "pride"]
          }
        }
      ]
    }
  }
}
```

**Step 7:** Execute operations
- Create/update page: `summary-page-001`
- Apply `set` operation at `/summary`
- Pages:
```json
{
  "summary-page-001": {
    "page-id": "summary-page-001",
    "updatedAt": "2024-01-15T10:05:35Z",
    "doc": {
      "summary": {
        "sentiment": "positive",
        "themes": ["achievement", "team support", "pride"]
      }
    }
  }
}
```

**Step 8:** Add to Action History
```json
{
  "history": [
    { /* previous entries */ },
    {
      "node-instance-id": "inst-005",
      "timestamp": "2024-01-15T10:05:35Z",
      "status": "success",
      "action": {
        "type": "page",
        "timestamp": "2024-01-15T10:05:34Z",
        "ops": [
          {
            "op": "set",
            "path": "/summary",
            "value": {
              "sentiment": "positive",
              "themes": ["achievement", "team support", "pride"]
            }
          }
        ]
      }
    }
  ]
}
```

**Step 9:** Remove from queue
- Page Queue becomes empty

**Step 10:** Update execution state atomically
- Update: `latest-node-id: "node-page-summary-positive"`
- Remove `inst-005` from active instances
- Mark execution status: `completed`
- Persist execution state

**Step 11:** Call next node
- `next-node: null` → **Execution complete**

---

## Final State

### Execution Engine State

```json
{
  "session-id": "session-abc123",
  "node-map-id": "journal-map-001",
  "started-at": "2024-01-15T10:05:00Z",
  "latest-node-id": "node-page-summary-positive",
  "status": "completed",
  "completed-nodes": ["inst-001", "inst-002", "inst-003", "inst-004", "inst-005"],
  "active-instances": []
}
```

### Data KV

```json
{
  "journal-entry": {
    "data-id": "journal-entry",
    "schemaRef": "JournalInput@1.0.0",
    "instances": [
      {
        "timestamp": "2024-01-15T10:05:30Z",
        "node-instance-id": "inst-002",
        "data": {
          "value": "Today was amazing! I finished my project and felt really proud. The team was supportive."
        }
      }
    ]
  },
  "journal-analysis": {
    "data-id": "journal-analysis",
    "schemaRef": "SentimentAnalysis@1.0.0",
    "instances": [
      {
        "timestamp": "2024-01-15T10:05:32Z",
        "node-instance-id": "inst-003",
        "data": {
          "sentiment": "positive",
          "themes": ["achievement", "team support", "pride"],
          "confidence": 0.95
        }
      }
    ]
  }
}
```

### Block History

```json
{
  "history": [
    {
      "node-instance-id": "inst-001",
      "timestamp": "2024-01-15T10:05:01Z",
      "type": "display",
      "component": "WelcomeMessage@1.0.0",
      "props": { "title": "Welcome to Journal AI", "description": "..." }
    },
    {
      "node-instance-id": "inst-002",
      "timestamp": "2024-01-15T10:05:30Z",
      "type": "input",
      "component": "JournalInput@1.0.0",
      "props": { "placeholder": "...", "maxLength": 1000, "value": "Today was amazing!..." }
    }
  ]
}
```

### Action History

```json
{
  "history": [
    {
      "node-instance-id": "inst-003",
      "timestamp": "2024-01-15T10:05:32Z",
      "status": "success",
      "action": { "type": "ai", "request": {...}, "response": {...} }
    },
    {
      "node-instance-id": "inst-004",
      "timestamp": "2024-01-15T10:05:33Z",
      "status": "success",
      "action": { "type": "branch", "condition": {...}, "route": {...} }
    },
    {
      "node-instance-id": "inst-005",
      "timestamp": "2024-01-15T10:05:35Z",
      "status": "success",
      "action": { "type": "page", "ops": [...] }
    }
  ]
}
```

### Pages

```json
{
  "summary-page-001": {
    "page-id": "summary-page-001",
    "updatedAt": "2024-01-15T10:05:35Z",
    "doc": {
      "summary": {
        "sentiment": "positive",
        "themes": ["achievement", "team support", "pride"]
      }
    }
  }
}
```

---

## Key Takeaways

1. **Each node gets a unique `node-instance-id`** generated by Node Funnel
2. **Execution Engine tracks all instances** to ensure nothing is dropped
3. **Relative interpolation** (`.last`, `.first`) is converted to **absolute indices** at read time
4. **AI and Page nodes are non-blocking** - they enqueue and continue
5. **Data KV is append-only** - all inputs and AI outputs preserved
6. **Action History logs all actions** for recovery and observability
7. **Pages are mutable** - updated in place by Page nodes
8. **Branch nodes block** - waiting for data dependencies before routing
9. **All data writes** use Data-Writer which validates against component schemas
10. **Execution can resume** from `latest-node-id` if crashed

---

## Interpolation Resolution Example

**Authored (relative):**
```
"prompt": "Analyze: ${journal-entry.last.text}"
```

**Runtime (absolute, captured at execution time):**
```
"prompt": "Analyze: ${journal-entry[0].text}"
```

This ensures if another entry is added later, the AI still sees what existed when it was enqueued.

---

## Data Dependency Chain

```
Display (no deps)
  ↓
Input (no deps)
  → writes to journal-entry[0]
    ↓
AI (depends on journal-entry[0])
  → waits for journal-entry if pending
  → writes to journal-analysis[0]
    ↓
Branch (depends on journal-analysis[0])
  → waits for journal-analysis if pending
    ↓
Page (depends on journal-analysis[0])
  → waits for journal-analysis if pending
  → updates summary-page-001
```

This demonstrates the complete data flow and dependency resolution pipeline!
