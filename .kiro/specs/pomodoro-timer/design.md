# Design Document: Pomodoro Timer

## Overview

The Pomodoro Timer is a single-page browser application built with vanilla HTML, CSS, and TypeScript (compiled to JavaScript). It requires no backend, no authentication, and no persistent database. All state lives in `sessionStorage` and is cleared automatically when the user closes the tab.

The application implements the Pomodoro Technique:
- 25-minute focused work intervals (Pomodoros) tied to a named task
- 5-minute short breaks after each of the first 3 Pomodoros in a cycle
- 15-minute long breaks after the 4th Pomodoro in a cycle
- A completed log showing every finished Pomodoro with task name and HH:MM timestamp

The core design philosophy is **pure-function state management**: every state transition is expressed as a pure function `(AppState, Action) → AppState`, making the logic independently testable without a DOM or real timers.

---

## Architecture

The application follows a unidirectional data-flow pattern inspired by the Elm Architecture / Redux:

```
User Interaction / Timer Tick
         │
         ▼
   ┌─────────────┐
   │   dispatch  │  Action object describing intent
   └──────┬──────┘
          │
          ▼
   ┌─────────────┐
   │   reducer   │  Pure function: (AppState, Action) → AppState
   └──────┬──────┘
          │
          ▼
   ┌─────────────┐
   │   AppState  │  Immutable snapshot of all application state
   └──────┬──────┘
          │
       persist
          │
          ▼
   ┌───────────────┐
   │ sessionStorage│  Serialized JSON snapshot
   └───────────────┘
          │
       render
          ▼
   ┌─────────────┐
   │     DOM     │  Derived view, never owns state
   └─────────────┘
```

**Key architectural decisions:**

| Decision | Rationale |
|---|---|
| Pure reducer for state transitions | Enables property-based testing without DOM or timer mocks |
| Wall-clock timestamps, not accumulated ticks | `Date.now()` is background-tab-accurate; `setInterval` drifts |
| sessionStorage for persistence | Requirement mandates session-scoped storage; clears on tab close |
| Vanilla TS, no framework | No build complexity; straightforward DOM diffing sufficient for this scale |

---

## Components and Interfaces

### Module Structure

```
src/
  state/
    types.ts          # All TypeScript types and enums
    reducer.ts        # Pure reducer function
    selectors.ts      # Derived state calculations (remaining time, break type)
  storage/
    storage.ts        # sessionStorage read/write with error handling
  ui/
    render.ts         # DOM rendering (reads AppState, updates DOM)
    events.ts         # DOM event listeners that dispatch actions
  timer/
    ticker.ts         # setInterval wrapper; dispatches TICK actions
  utils/
    time.ts           # formatTime, formatTimestamp, calculateRemaining
  main.ts             # Entry point: boot, load, subscribe
```

### Core Types (`types.ts`)

```typescript
export type TimerStatus =
  | 'idle'
  | 'pomodoro_running'
  | 'pomodoro_complete'   // waiting for user to accept/decline break
  | 'break_running'
  | 'break_complete';     // waiting for user to start next pomodoro

export type BreakType = 'short' | 'long';

export interface Task {
  id: string;           // nanoid or crypto.randomUUID()
  name: string;         // 1–100 chars, trimmed
  createdAt: number;    // Date.now()
}

export interface LogEntry {
  taskName: string;
  completedAt: number;  // Date.now() — used for HH:MM display
}

export interface TimerState {
  status: TimerStatus;
  activeTaskId: string | null;
  startTimestamp: number | null;   // wall-clock ms when interval started
  durationSeconds: number;         // 1500, 300, or 900
  cycleCount: number;              // 0–4; resets after long break
  pendingBreakType: BreakType | null;
}

export interface AppState {
  tasks: Task[];
  log: LogEntry[];
  timer: TimerState;
  storageAvailable: boolean;
  validationError: string | null;
  timerError: string | null;
}
```

### Actions

```typescript
export type Action =
  | { type: 'ADD_TASK'; name: string }
  | { type: 'START_POMODORO'; taskId: string }
  | { type: 'STOP_TIMER' }
  | { type: 'TICK'; now: number }                    // dispatched by ticker every ~1s
  | { type: 'ACCEPT_BREAK' }
  | { type: 'DECLINE_BREAK' }
  | { type: 'DISMISS_BREAK_COMPLETE' }
  | { type: 'STORAGE_UNAVAILABLE' }
  | { type: 'HYDRATE'; state: Partial<AppState> };   // restore from sessionStorage
```

### Reducer (`reducer.ts`)

The reducer is the single source of truth for state transitions:

```typescript
export function reducer(state: AppState, action: Action): AppState
```

Notable transition logic:

- **`ADD_TASK`**: validates name (trim, length check), appends to `tasks` (up to 100), clears `validationError` on success or sets it on failure.
- **`START_POMODORO`**: validates task is selected and exists, sets `status = 'pomodoro_running'`, records `startTimestamp = Date.now()`, `durationSeconds = 1500`.
- **`TICK`**: computes `remainingSeconds = calculateRemaining(startTimestamp, durationSeconds, now)`. If ≤ 0, transitions to `pomodoro_complete` or `break_complete`, appends log entry if pomodoro completed, increments `cycleCount`, determines `pendingBreakType`.
- **`ACCEPT_BREAK`**: transitions to `break_running` with correct duration (300 or 900).
- **`DECLINE_BREAK`**: transitions to `idle`; resets `cycleCount` to 0 only if declining a long break.
- **`STOP_TIMER`**: transitions to `idle` with no log entry.

### Selector (`selectors.ts`)

```typescript
export function getRemainingSeconds(timer: TimerState, now: number): number
export function getActiveTask(state: AppState): Task | null
export function getNextBreakType(cycleCount: number): BreakType
export function getBreakDuration(breakType: BreakType): number  // 300 or 900
```

### Storage (`storage.ts`)

```typescript
export function saveState(state: AppState): void
export function loadState(): Partial<AppState> | null
export function isStorageAvailable(): boolean
```

`isStorageAvailable()` performs a write/read/delete probe. If any operation throws, it returns `false` and the app dispatches `STORAGE_UNAVAILABLE`, then operates purely in memory.

### Timer Ticker (`ticker.ts`)

```typescript
export function startTicker(dispatch: (action: Action) => void): () => void
// Returns a stop function
```

Uses `setInterval` at 500ms intervals (faster than display rate to reduce perceptible lag). Each tick calls `dispatch({ type: 'TICK', now: Date.now() })`. The reducer uses the `now` timestamp — not a counter — for all time calculations, ensuring background-tab accuracy.

### Renderer (`render.ts`)

A single `render(state: AppState): void` function that performs targeted DOM updates:

- Updates the timer display (MM:SS, active task name)
- Rebuilds the task list (only if `tasks` array reference changed)
- Rebuilds the log (only if `log` array reference changed)
- Shows/hides break prompt, error messages, and completion notification
- Enables/disables the start button based on `timer.status`

### Time Utilities (`time.ts`)

```typescript
// Returns remaining seconds for a running interval
export function calculateRemaining(
  startTimestamp: number,
  durationSeconds: number,
  now: number
): number {
  const elapsed = Math.floor((now - startTimestamp) / 1000);
  return Math.max(0, durationSeconds - elapsed);
}

// Formats seconds as "MM:SS"
export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Formats a Date.now() timestamp as "HH:MM" (24-hour)
export function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
```

---

## Data Models

### AppState Persistence Schema

Only a subset of `AppState` is persisted to `sessionStorage`. Runtime-only fields (`storageAvailable`, `validationError`, `timerError`) are excluded.

```typescript
interface PersistedState {
  tasks: Task[];
  log: LogEntry[];
  timer: {
    status: TimerStatus;
    activeTaskId: string | null;
    startTimestamp: number | null;   // preserved for wall-clock resume
    durationSeconds: number;
    cycleCount: number;
    pendingBreakType: BreakType | null;
  };
}
```

Stored under the key `"pomodoro_state"` as JSON.

### State Constraints

| Field | Constraint |
|---|---|
| `tasks.length` | 0–100 |
| `task.name` | 1–100 chars after trim |
| `timer.durationSeconds` | 1500, 300, or 900 |
| `timer.cycleCount` | 0–4 |
| `log` entries | Reverse-chronological (newest first) |
| `startTimestamp` | Non-null when status is `pomodoro_running` or `break_running` |

### Session Storage Layout

```
sessionStorage["pomodoro_state"] = JSON.stringify(PersistedState)
```

On page load, `main.ts`:
1. Calls `isStorageAvailable()`.
2. If available, calls `loadState()`, dispatches `HYDRATE` with the recovered state.
3. If the recovered timer has `status === 'pomodoro_running'` or `'break_running'`, the ticker resumes immediately using the stored `startTimestamp` — the wall-clock arithmetic in `calculateRemaining` naturally accounts for time elapsed while the tab was closed or refreshed.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid task names are always accepted

*For any* string of 1–100 characters containing at least one non-whitespace character, calling `ADD_TASK` on any state with fewer than 100 tasks should increase the task list length by exactly 1 and include the new task.

**Validates: Requirements 1.2**

---

### Property 2: Invalid task names are always rejected

*For any* string that is either whitespace-only or longer than 100 characters, calling `ADD_TASK` should leave the task list unchanged and set a non-null `validationError`.

**Validates: Requirements 1.3, 1.4**

---

### Property 3: Input field cleared after successful task addition

*For any* valid task name submitted when the task list has fewer than 100 entries, the reducer should produce a state where `validationError` is null and the conceptual "input" is consumed (state is clean for re-entry).

**Validates: Requirements 1.5**

---

### Property 4: Task list cap enforced at 100

*For any* app state where `tasks.length === 100`, dispatching `ADD_TASK` with a valid name should leave `tasks.length` unchanged at 100.

**Validates: Requirements 1.6**

---

### Property 5: Starting a Pomodoro initializes state correctly

*For any* task in the task list, dispatching `START_POMODORO` with that task's ID should produce a timer state where `status === 'pomodoro_running'`, `durationSeconds === 1500`, `activeTaskId` equals the task ID, and `startTimestamp` is a positive integer.

**Validates: Requirements 2.1**

---

### Property 6: `formatTime` always returns valid MM:SS for any non-negative integer seconds

*For any* integer `s` in the range [0, 1500], `formatTime(s)` should return a string matching the pattern `^\d{2}:\d{2}$` where the minutes part equals `Math.floor(s/60)` and the seconds part equals `s % 60`.

**Validates: Requirements 2.2, 6.2**

---

### Property 7: Stopping a running timer returns idle with no new log entry

*For any* running timer state (pomodoro or break) with any elapsed time and any log contents, dispatching `STOP_TIMER` should produce a state where `timer.status === 'idle'` and `log.length` is unchanged.

**Validates: Requirements 2.4**

---

### Property 8: Pomodoro completion adds exactly one correct log entry

*For any* running pomodoro with any active task, when a `TICK` action causes `remainingSeconds` to reach 0, the resulting state should have exactly one more log entry than before, with `taskName` equal to the active task's name and `completedAt` being a valid timestamp.

**Validates: Requirements 2.5, 4.3**

---

### Property 9: Wall-clock remaining time calculation accuracy

*For any* `startTimestamp`, `durationSeconds` in {300, 900, 1500}, and elapsed time `e` in [0, durationSeconds * 1000] milliseconds, `calculateRemaining(startTimestamp, durationSeconds, startTimestamp + e)` should equal `Math.max(0, durationSeconds - Math.floor(e / 1000))`.

**Validates: Requirements 2.7, 6.4**

---

### Property 10: Break duration selection based on cycle count

*For any* cycle count `c` in [1, 2, 3], completing a pomodoro (via `TICK` reaching zero) should result in `pendingBreakType === 'short'` and `getBreakDuration('short') === 300`. For `c === 4`, it should result in `pendingBreakType === 'long'` and `getBreakDuration('long') === 900`.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 11: Declining any break returns idle with cycle count preserved (except long break)

*For any* app state in `pomodoro_complete` with `pendingBreakType === 'short'` and any `cycleCount` in [1, 2, 3], dispatching `DECLINE_BREAK` should produce `status === 'idle'` with `cycleCount` unchanged. For `pendingBreakType === 'long'`, `cycleCount` should be reset to 0.

**Validates: Requirements 3.5, 3.7**

---

### Property 12: Log entries always contain task name and valid HH:MM timestamp

*For any* `LogEntry` with any `taskName` string and any `completedAt` timestamp, `formatTimestamp(completedAt)` should return a string matching `/^\d{2}:\d{2}$/` where hours are in [00, 23] and minutes are in [00, 59].

**Validates: Requirements 4.1**

---

### Property 13: Log is always in reverse-chronological order

*For any* sequence of pomodoro completions, the `log` array in the resulting state should satisfy: for all adjacent indices `i`, `log[i].completedAt >= log[i+1].completedAt`.

**Validates: Requirements 4.2**

---

### Property 14: Completed Pomodoro count equals log length

*For any* app state, the total count of completed Pomodoros displayed to the user should equal `state.log.length`.

**Validates: Requirements 4.4**

---

### Property 15: App state serialization round-trip

*For any* valid `AppState`, serializing to JSON and deserializing should produce an equivalent state (same tasks, log, and timer fields) with no data loss.

**Validates: Requirements 5.1, 5.2**

---

### Property 16: Timer state restore produces correct remaining time

*For any* persisted timer state with `status === 'pomodoro_running'`, `startTimestamp` set at time `t0`, and any page reload time `t1 > t0`, restoring the state and immediately calling `getRemainingSeconds(timer, t1)` should equal `Math.max(0, durationSeconds - Math.floor((t1 - t0) / 1000))`.

**Validates: Requirements 6.3**

---

## Error Handling

| Scenario | Detection | Response |
|---|---|---|
| `sessionStorage` unavailable | `isStorageAvailable()` probe on boot | Dispatch `STORAGE_UNAVAILABLE`, show persistent banner, run fully in-memory |
| `sessionStorage` write fails at runtime | try/catch around `saveState()` | Log warning to console; continue in-memory (no UI crash) |
| Corrupted persisted JSON | try/catch around `JSON.parse` in `loadState()` | Return `null`; start fresh; no error shown to user |
| Task name empty or whitespace | Reducer validation in `ADD_TASK` | Set `validationError`, block addition |
| Task name over 100 chars | Reducer validation in `ADD_TASK` | Set `validationError`, block addition |
| Task list at 100-task cap | Reducer check in `ADD_TASK` | Set `validationError`, block addition |
| Start Pomodoro with no task selected | Reducer check in `START_POMODORO` | Set `timerError`, block start |
| Start Pomodoro with invalid task ID | Reducer check in `START_POMODORO` | Set `timerError`, block start |
| `TICK` fires after interval already complete | Guard in reducer: if `status !== 'running'`, ignore tick | No-op |

All errors are surfaced through the `AppState` fields (`validationError`, `timerError`, `storageAvailable`) and rendered by `render.ts`. No error triggers an uncaught exception or application crash.

---

## Testing Strategy

### Approach

The pure-function reducer and utility functions form the core test surface. Since all business logic is isolated from the DOM, timers, and storage, tests run without browser globals.

**Dual Testing Approach:**
- **Unit / example tests**: Specific scenarios, integration points, error conditions
- **Property-based tests**: Universal properties across randomized inputs (see Correctness Properties above)

### Test Framework

- **Test runner**: [Vitest](https://vitest.dev/) — zero-config, TypeScript-native, compatible with jsdom for DOM tests
- **Property-based testing library**: [fast-check](https://github.com/dubzzz/fast-check) — mature, TypeScript-native PBT library
- Minimum **100 iterations** per property test (fast-check default is 100; configure with `numRuns: 100`)
- Each property test is tagged with a comment: `// Feature: pomodoro-timer, Property N: <property text>`

### Test Files

```
tests/
  unit/
    reducer.test.ts         # State transition examples and edge cases
    time.test.ts            # formatTime, formatTimestamp, calculateRemaining
    storage.test.ts         # saveState / loadState with mocked sessionStorage
  property/
    reducer.property.ts     # Properties 1–11 (pure reducer)
    time.property.ts        # Properties 6, 9, 12 (pure utility functions)
    storage.property.ts     # Properties 15–16 (serialization round-trip)
  integration/
    timer-flow.test.ts      # Full tick-to-completion flow, break cycle, refresh restore
    storage-fallback.test.ts # sessionStorage unavailable scenario
```

### Property Test Configuration

```typescript
import fc from 'fast-check';

// Feature: pomodoro-timer, Property 6: formatTime returns valid MM:SS for any seconds in [0,1500]
test('Property 6: formatTime produces valid MM:SS', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 1500 }), (seconds) => {
      const result = formatTime(seconds);
      expect(result).toMatch(/^\d{2}:\d{2}$/);
      const [m, s] = result.split(':').map(Number);
      expect(m).toBe(Math.floor(seconds / 60));
      expect(s).toBe(seconds % 60);
    }),
    { numRuns: 100 }
  );
});
```

### Unit Test Coverage Targets

- All reducer action types: at least one happy-path and one error-path test each
- All state transitions (idle → running → complete → break → idle)
- Break cycle completion (4 pomodoros → long break → cycle reset)
- Storage unavailable fallback
- Page Visibility / background tab: verify tick uses `Date.now()` not interval counter

### Integration Tests

- Full Pomodoro cycle: add task → start → tick to zero → accept short break → tick to zero → repeat × 4 → long break → cycle reset
- Refresh during active Pomodoro: serialize state, reload (via `HYDRATE`), verify remaining time calculated correctly
- Storage unavailable: mock `sessionStorage` to throw, verify banner shown, verify state changes continue in-memory
