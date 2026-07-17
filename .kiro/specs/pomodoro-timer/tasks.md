# Implementation Plan: Pomodoro Timer

## Overview

Implement a vanilla TypeScript, single-page Pomodoro timer application following the unidirectional data-flow architecture defined in the design. Tasks proceed from core types and pure logic, through storage and the ticker, to DOM rendering and wiring — ensuring every layer is testable before the next layer depends on it.

---

## Tasks

- [x] 1. Project setup and core types
  - [x] 1.1 Initialise project structure, tooling, and type definitions
    - Create `package.json` with TypeScript, Vitest, fast-check, and nanoid dependencies (pinned exact versions)
    - Create `tsconfig.json` targeting ES2020 modules
    - Create `vite.config.ts` (or `vitest.config.ts`) configuring Vitest with jsdom environment
    - Scaffold the directory tree: `src/state/`, `src/storage/`, `src/ui/`, `src/timer/`, `src/utils/`, `tests/unit/`, `tests/property/`, `tests/integration/`
    - Create `src/state/types.ts` with all exported types: `TimerStatus`, `BreakType`, `Task`, `LogEntry`, `TimerState`, `AppState`, `Action`, and `PersistedState`
    - _Requirements: 1.1, 2.1, 3.1, 5.1_

- [x] 2. Time utility functions
  - [x] 2.1 Implement `src/utils/time.ts`
    - Implement `calculateRemaining(startTimestamp, durationSeconds, now): number` using wall-clock arithmetic
    - Implement `formatTime(totalSeconds): string` returning `MM:SS`
    - Implement `formatTimestamp(ms): string` returning `HH:MM` (24-hour)
    - _Requirements: 2.2, 2.7, 4.1, 6.2, 6.4_

  - [ ]* 2.2 Write property tests for time utilities (`tests/property/time.property.ts`)
    - **Property 6: `formatTime` always returns valid MM:SS for any non-negative integer in [0, 1500]**
    - **Validates: Requirements 2.2, 6.2**
    - **Property 9: `calculateRemaining` returns `Math.max(0, durationSeconds - Math.floor(e/1000))` for all valid inputs**
    - **Validates: Requirements 2.7, 6.4**
    - **Property 12: `formatTimestamp` always returns a string matching `/^\d{2}:\d{2}$/` with valid hour [00–23] and minute [00–59] ranges**
    - **Validates: Requirements 4.1**
    - Tag each test with `// Feature: pomodoro-timer, Property N: <text>` and set `numRuns: 100`

  - [ ]* 2.3 Write unit tests for time utilities (`tests/unit/time.test.ts`)
    - Test `calculateRemaining` at boundaries (elapsed = 0, elapsed = durationSeconds, elapsed > durationSeconds)
    - Test `formatTime` for known values: 0 → `"00:00"`, 90 → `"01:30"`, 1500 → `"25:00"`
    - Test `formatTimestamp` for midnight, noon, and end-of-day timestamps
    - _Requirements: 2.2, 6.2, 4.1_

- [x] 3. Pure reducer — task management
  - [x] 3.1 Implement `ADD_TASK` handler in `src/state/reducer.ts`
    - Create `initialState: AppState` constant
    - Implement reducer skeleton that returns state unchanged for unrecognised actions
    - Handle `ADD_TASK`: trim name, validate length (1–100 chars, at least 1 non-whitespace), enforce 100-task cap, append `Task` with `crypto.randomUUID()` id and `Date.now()` timestamp, clear `validationError` on success or set descriptive error on failure
    - Handle `HYDRATE`: merge incoming `Partial<AppState>` onto initial state
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [ ]* 3.2 Write property tests for task management (`tests/property/reducer.property.ts` — task section)
    - **Property 1: Valid task names (1–100 chars, ≥1 non-whitespace) always increase `tasks.length` by 1 when under the cap**
    - **Validates: Requirements 1.2**
    - **Property 2: Whitespace-only or >100-char names leave `tasks.length` unchanged and set non-null `validationError`**
    - **Validates: Requirements 1.3, 1.4**
    - **Property 3: Valid submission produces `validationError === null`**
    - **Validates: Requirements 1.5**
    - **Property 4: `tasks.length === 100` — `ADD_TASK` with valid name leaves length at 100**
    - **Validates: Requirements 1.6**

  - [ ]* 3.3 Write unit tests for `ADD_TASK` (`tests/unit/reducer.test.ts` — task section)
    - Happy path: adds task, clears input, generates unique ID
    - Empty string rejected with validation error
    - Whitespace-only string rejected
    - 100-character name accepted; 101-character name rejected
    - 100th task accepted; 101st task rejected
    - _Requirements: 1.1–1.6_

- [x] 4. Pure reducer — timer and break logic
  - [x] 4.1 Implement timer actions in `src/state/reducer.ts`
    - Handle `START_POMODORO`: validate task exists, set `status = 'pomodoro_running'`, `durationSeconds = 1500`, `startTimestamp = Date.now()`, clear `timerError`; set `timerError` if no task selected or task ID not found
    - Handle `STOP_TIMER`: reset timer to idle, preserve `cycleCount`, no log entry
    - Handle `TICK`: call `calculateRemaining`; if > 0 no-op display update; if ≤ 0 transition to `pomodoro_complete` or `break_complete`, append `LogEntry` (on pomodoro completion), increment `cycleCount`, set `pendingBreakType`
    - Handle `ACCEPT_BREAK`: transition to `break_running` with `durationSeconds` = 300 or 900, record new `startTimestamp`
    - Handle `DECLINE_BREAK`: transition to `idle`; reset `cycleCount = 0` only when declining long break
    - Handle `DISMISS_BREAK_COMPLETE`: transition to `idle`
    - Handle `STORAGE_UNAVAILABLE`: set `storageAvailable = false`
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.5, 3.6, 3.7_

  - [ ]* 4.2 Write property tests for timer logic (`tests/property/reducer.property.ts` — timer section)
    - **Property 5: `START_POMODORO` with a valid task ID produces `status === 'pomodoro_running'`, `durationSeconds === 1500`, non-null `startTimestamp`, correct `activeTaskId`**
    - **Validates: Requirements 2.1**
    - **Property 7: `STOP_TIMER` on any running state returns `status === 'idle'` with unchanged `log.length`**
    - **Validates: Requirements 2.4**
    - **Property 8: `TICK` that reduces remaining to ≤ 0 during a pomodoro adds exactly one `LogEntry` with correct `taskName`**
    - **Validates: Requirements 2.5, 4.3**
    - **Property 10: Break type from `TICK` completing a pomodoro is `'short'` for `cycleCount` ∈ [1,2,3] and `'long'` for `cycleCount === 4`**
    - **Validates: Requirements 3.1, 3.2, 3.3**
    - **Property 11: `DECLINE_BREAK` with `pendingBreakType === 'short'` returns `idle` with unchanged `cycleCount`; with `'long'` resets to 0**
    - **Validates: Requirements 3.5, 3.7**
    - **Property 13: After any sequence of pomodoro completions `log[i].completedAt >= log[i+1].completedAt` for all adjacent pairs**
    - **Validates: Requirements 4.2**
    - **Property 14: `log.length` always equals the displayed completed-pomodoro count**
    - **Validates: Requirements 4.4**

  - [ ]* 4.3 Write unit tests for timer actions (`tests/unit/reducer.test.ts` — timer section)
    - `START_POMODORO` without task selected sets `timerError`
    - `START_POMODORO` with invalid task ID sets `timerError`
    - `STOP_TIMER` during running pomodoro → idle, no log entry
    - `TICK` with remaining > 0 → no state transition
    - `TICK` at exactly zero → `pomodoro_complete`, one new log entry
    - Full 4-pomodoro cycle: short breaks × 3, then `pendingBreakType === 'long'` on 4th
    - `ACCEPT_BREAK` with `'short'` → `break_running`, `durationSeconds === 300`
    - `ACCEPT_BREAK` with `'long'` → `break_running`, `durationSeconds === 900`
    - Long-break completion → `cycleCount` resets to 0
    - `DECLINE_BREAK` with `'long'` → `cycleCount === 0`
    - `TICK` on non-running status → no-op
    - _Requirements: 2.1–2.6, 3.1–3.7_

- [x] 5. Checkpoint — reducer and utilities complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Selectors
  - [x] 6.1 Implement `src/state/selectors.ts`
    - `getRemainingSeconds(timer, now): number` — delegates to `calculateRemaining`
    - `getActiveTask(state): Task | null` — looks up `activeTaskId` in `state.tasks`
    - `getNextBreakType(cycleCount): BreakType` — returns `'long'` if `cycleCount >= 4`, else `'short'`
    - `getBreakDuration(breakType): number` — returns 900 or 300
    - _Requirements: 2.2, 3.1, 3.2_

- [x] 7. Session storage
  - [x] 7.1 Implement `src/storage/storage.ts`
    - `isStorageAvailable(): boolean` — write/read/delete probe wrapped in try/catch
    - `saveState(state: AppState): void` — serialise only `PersistedState` fields to `sessionStorage["pomodoro_state"]`; catch write errors silently with `console.warn`
    - `loadState(): Partial<AppState> | null` — parse JSON; return `null` on missing key or parse error
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [ ]* 7.2 Write property tests for storage (`tests/property/storage.property.ts`)
    - **Property 15: For any valid `AppState`, `loadState()` after `saveState()` produces an equivalent `PersistedState` (same tasks, log, timer fields)**
    - **Validates: Requirements 5.1, 5.2**
    - **Property 16: For any persisted timer with `status === 'pomodoro_running'`, `startTimestamp = t0`, reloading at `t1 > t0` and calling `getRemainingSeconds(timer, t1)` equals `Math.max(0, durationSeconds - Math.floor((t1-t0)/1000))`**
    - **Validates: Requirements 6.3**

  - [ ]* 7.3 Write unit tests for storage (`tests/unit/storage.test.ts`)
    - `saveState` / `loadState` round-trip with valid state
    - `loadState` returns `null` on missing key
    - `loadState` returns `null` on corrupted JSON
    - `isStorageAvailable` returns `false` when `sessionStorage.setItem` throws
    - Runtime write failure in `saveState` is caught silently (no thrown exception)
    - _Requirements: 5.1, 5.2, 5.4, 5.5_

- [x] 8. Timer ticker
  - [x] 8.1 Implement `src/timer/ticker.ts`
    - Export `startTicker(dispatch): () => void`
    - Use `setInterval` at 500ms; each tick calls `dispatch({ type: 'TICK', now: Date.now() })`
    - Return a cleanup function that calls `clearInterval`
    - _Requirements: 2.7, 6.1, 6.4_

- [x] 9. DOM rendering
  - [x] 9.1 Create `index.html` with all required DOM landmarks
    - Task name input field, submit button, task list container (`<ul>`)
    - Timer display (MM:SS), active task name label
    - Start / Stop Pomodoro buttons
    - Break prompt section (accept / decline buttons, hidden by default)
    - Completed log container with total count badge
    - Validation error container, timer error container, storage unavailable banner
    - _Requirements: 1.1, 2.2, 2.3, 4.1, 4.4_

  - [x] 9.2 Implement `src/ui/render.ts`
    - Export `render(state: AppState, now: number): void`
    - Update MM:SS timer display using `formatTime(getRemainingSeconds(state.timer, now))`
    - Show / hide active task name using `getActiveTask(state)`
    - Rebuild task list when `state.tasks` reference changes (add `data-id` attributes)
    - Rebuild completed log when `state.log` reference changes (reverse-chronological, `formatTimestamp`)
    - Update total completed count badge
    - Toggle break prompt visibility and set correct break duration text
    - Show / clear `validationError` and `timerError` messages
    - Show / hide storage unavailable banner based on `storageAvailable`
    - Enable / disable Start Pomodoro button when `status !== 'idle'`
    - _Requirements: 1.2, 1.3, 2.2, 2.3, 2.5, 2.6, 3.3, 4.1, 4.2, 4.4, 5.5_

- [x] 10. DOM event wiring
  - [x] 10.1 Implement `src/ui/events.ts`
    - Export `bindEvents(dispatch: (action: Action) => void): void`
    - Task form submit: prevent default, read and dispatch `ADD_TASK`, clear input on success (detect via returned state or optimistically)
    - Task list click (event delegation): dispatch `START_POMODORO` with `taskId` from `data-id`
    - Stop button click: dispatch `STOP_TIMER`
    - Accept-break button click: dispatch `ACCEPT_BREAK`
    - Decline-break button click: dispatch `DECLINE_BREAK`
    - Break-complete dismiss: dispatch `DISMISS_BREAK_COMPLETE`
    - _Requirements: 1.2, 1.5, 2.1, 2.3, 2.4, 3.3, 3.5, 3.7_

- [x] 11. Application entry point and integration
  - [x] 11.1 Implement `src/main.ts`
    - Check `isStorageAvailable()`; if `false` dispatch `STORAGE_UNAVAILABLE`
    - Call `loadState()` and dispatch `HYDRATE` with recovered data if available
    - Subscribe pattern: after each dispatch, call `saveState(currentState)` and `render(currentState, Date.now())`
    - Start ticker via `startTicker(dispatch)`; store stop function for cleanup
    - Call `bindEvents(dispatch)`
    - Perform initial `render(currentState, Date.now())`
    - _Requirements: 5.1, 5.2, 5.5, 6.1, 6.3_

- [ ] 12. Integration tests
  - [ ]* 12.1 Write integration tests for full timer flow (`tests/integration/timer-flow.test.ts`)
    - Full 4-pomodoro cycle: add task → start → tick to zero → accept short break × 3 → accept long break → verify `cycleCount === 0`
    - Decline short break: verify `cycleCount` unchanged
    - Decline long break: verify `cycleCount === 0`
    - Refresh-restore: serialise state mid-pomodoro, dispatch `HYDRATE`, verify remaining time is correct
    - _Requirements: 2.1, 2.5, 3.1–3.7, 6.3_

  - [ ]* 12.2 Write storage-fallback integration tests (`tests/integration/storage-fallback.test.ts`)
    - Mock `sessionStorage` to throw on `setItem`
    - Verify `STORAGE_UNAVAILABLE` action is dispatched and `storageAvailable === false`
    - Verify state transitions continue correctly in-memory after storage failure
    - _Requirements: 5.5_

- [x] 13. Final checkpoint — all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; all non-starred tasks must be implemented.
- Each task references specific requirements for traceability.
- The reducer and utility functions have no DOM or timer dependencies, so their tests run fast and without special mocks.
- Property tests use fast-check with `numRuns: 100` and must be tagged with `// Feature: pomodoro-timer, Property N: <text>`.
- The ticker fires at 500ms to minimise perceptible display lag while the reducer uses wall-clock `Date.now()` for accuracy.
- sessionStorage mocking in tests should use a simple in-memory shim (no browser globals needed in Vitest with jsdom).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.2", "3.3", "4.1", "6.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "7.1"] },
    { "id": 4, "tasks": ["7.2", "7.3", "8.1"] },
    { "id": 5, "tasks": ["9.1"] },
    { "id": 6, "tasks": ["9.2", "10.1"] },
    { "id": 7, "tasks": ["11.1"] },
    { "id": 8, "tasks": ["12.1", "12.2"] }
  ]
}
```
