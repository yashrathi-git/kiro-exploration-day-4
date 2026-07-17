import { describe, it, expect } from 'vitest';
import { reducer, initialState } from '../../src/state/reducer';
import { getRemainingSeconds, getActiveTask, getBreakDuration } from '../../src/state/selectors';
import { formatTime, formatTimestamp, calculateRemaining } from '../../src/utils/time';
import type { AppState } from '../../src/state/types';

// --- Smoke: core modules are importable and functional ---

describe('initialState', () => {
  it('has idle timer status', () => {
    expect(initialState.timer.status).toBe('idle');
  });

  it('starts with empty tasks and log', () => {
    expect(initialState.tasks).toHaveLength(0);
    expect(initialState.log).toHaveLength(0);
  });

  it('has 25-minute default duration', () => {
    expect(initialState.timer.durationSeconds).toBe(1500);
  });
});

// --- Reducer: ADD_TASK ---

describe('reducer ADD_TASK', () => {
  it('adds a valid task', () => {
    const state = reducer(initialState, { type: 'ADD_TASK', name: 'Write report' });
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0].name).toBe('Write report');
    expect(state.validationError).toBeNull();
  });

  it('trims whitespace from task names', () => {
    const state = reducer(initialState, { type: 'ADD_TASK', name: '  Trimmed  ' });
    expect(state.tasks[0].name).toBe('Trimmed');
  });

  it('rejects a blank task name', () => {
    const state = reducer(initialState, { type: 'ADD_TASK', name: '   ' });
    expect(state.tasks).toHaveLength(0);
    expect(state.validationError).not.toBeNull();
  });

  it('rejects a task name over 100 characters', () => {
    const state = reducer(initialState, { type: 'ADD_TASK', name: 'a'.repeat(101) });
    expect(state.tasks).toHaveLength(0);
    expect(state.validationError).not.toBeNull();
  });

  it('rejects when 100 tasks already exist', () => {
    let state: AppState = initialState;
    for (let i = 0; i < 100; i++) {
      state = reducer(state, { type: 'ADD_TASK', name: `Task ${i}` });
    }
    expect(state.tasks).toHaveLength(100);
    const capped = reducer(state, { type: 'ADD_TASK', name: 'One more' });
    expect(capped.tasks).toHaveLength(100);
    expect(capped.validationError).not.toBeNull();
  });
});

// --- Reducer: START_POMODORO ---

describe('reducer START_POMODORO', () => {
  it('starts a pomodoro for an existing task', () => {
    const withTask = reducer(initialState, { type: 'ADD_TASK', name: 'Focus session' });
    const taskId = withTask.tasks[0].id;
    const started = reducer(withTask, { type: 'START_POMODORO', taskId });
    expect(started.timer.status).toBe('pomodoro_running');
    expect(started.timer.activeTaskId).toBe(taskId);
    expect(started.timer.durationSeconds).toBe(1500);
    expect(started.timer.startTimestamp).toBeTypeOf('number');
  });

  it('sets timerError when no task id given', () => {
    const state = reducer(initialState, { type: 'START_POMODORO', taskId: '' });
    expect(state.timer.status).toBe('idle');
    expect(state.timerError).not.toBeNull();
  });
});

// --- Reducer: STOP_TIMER ---

describe('reducer STOP_TIMER', () => {
  it('returns to idle without adding a log entry', () => {
    const withTask = reducer(initialState, { type: 'ADD_TASK', name: 'Work' });
    const taskId = withTask.tasks[0].id;
    const running = reducer(withTask, { type: 'START_POMODORO', taskId });
    const stopped = reducer(running, { type: 'STOP_TIMER' });
    expect(stopped.timer.status).toBe('idle');
    expect(stopped.log).toHaveLength(0);
  });
});

// --- Reducer: TICK / pomodoro completion ---

describe('reducer TICK', () => {
  it('ignores tick when idle', () => {
    const state = reducer(initialState, { type: 'TICK', now: Date.now() });
    expect(state).toBe(initialState);
  });

  it('completes pomodoro when time expires', () => {
    const withTask = reducer(initialState, { type: 'ADD_TASK', name: 'Deep work' });
    const taskId = withTask.tasks[0].id;
    const running = reducer(withTask, { type: 'START_POMODORO', taskId });
    const startTs = running.timer.startTimestamp!;
    // Simulate tick 1500 seconds later
    const expired = reducer(running, { type: 'TICK', now: startTs + 1500 * 1000 });
    expect(expired.timer.status).toBe('pomodoro_complete');
    expect(expired.log).toHaveLength(1);
    expect(expired.log[0].taskName).toBe('Deep work');
  });

  it('sets pendingBreakType to short after first pomodoro', () => {
    const withTask = reducer(initialState, { type: 'ADD_TASK', name: 'T' });
    const taskId = withTask.tasks[0].id;
    const running = reducer(withTask, { type: 'START_POMODORO', taskId });
    const startTs = running.timer.startTimestamp!;
    const done = reducer(running, { type: 'TICK', now: startTs + 1500 * 1000 });
    expect(done.timer.pendingBreakType).toBe('short');
  });

  it('sets pendingBreakType to long after 4th pomodoro', () => {
    let state: AppState = initialState;
    state = reducer(state, { type: 'ADD_TASK', name: 'T' });
    const taskId = state.tasks[0].id;

    // Complete 4 pomodoros, declining breaks in between
    for (let i = 0; i < 4; i++) {
      state = reducer(state, { type: 'START_POMODORO', taskId });
      const ts = state.timer.startTimestamp!;
      state = reducer(state, { type: 'TICK', now: ts + 1500 * 1000 });
      if (i < 3) {
        state = reducer(state, { type: 'DECLINE_BREAK' });
      }
    }
    expect(state.timer.pendingBreakType).toBe('long');
  });
});

// --- Reducer: ACCEPT_BREAK / DECLINE_BREAK ---

describe('reducer break actions', () => {
  function completedPomodoro(): AppState {
    let state = reducer(initialState, { type: 'ADD_TASK', name: 'X' });
    const taskId = state.tasks[0].id;
    state = reducer(state, { type: 'START_POMODORO', taskId });
    const ts = state.timer.startTimestamp!;
    return reducer(state, { type: 'TICK', now: ts + 1500 * 1000 });
  }

  it('ACCEPT_BREAK starts a short break (5 min)', () => {
    const state = reducer(completedPomodoro(), { type: 'ACCEPT_BREAK' });
    expect(state.timer.status).toBe('break_running');
    expect(state.timer.durationSeconds).toBe(300);
  });

  it('DECLINE_BREAK returns to idle without resetting cycle count (short break)', () => {
    const before = completedPomodoro();
    const cycleCount = before.timer.cycleCount;
    const state = reducer(before, { type: 'DECLINE_BREAK' });
    expect(state.timer.status).toBe('idle');
    expect(state.timer.cycleCount).toBe(cycleCount);
  });
});

// --- Selectors ---

describe('selectors', () => {
  it('getRemainingSeconds returns durationSeconds when not running', () => {
    const secs = getRemainingSeconds(initialState.timer, Date.now());
    expect(secs).toBe(1500);
  });

  it('getActiveTask returns null when no active task', () => {
    expect(getActiveTask(initialState)).toBeNull();
  });

  it('getBreakDuration returns 300 for short, 900 for long', () => {
    expect(getBreakDuration('short')).toBe(300);
    expect(getBreakDuration('long')).toBe(900);
  });
});

// --- Time utilities ---

describe('formatTime', () => {
  it('formats 1500 as 25:00', () => {
    expect(formatTime(1500)).toBe('25:00');
  });

  it('formats 90 as 01:30', () => {
    expect(formatTime(90)).toBe('01:30');
  });

  it('formats 0 as 00:00', () => {
    expect(formatTime(0)).toBe('00:00');
  });

  it('always returns MM:SS pattern', () => {
    for (const s of [0, 59, 60, 300, 900, 1500]) {
      expect(formatTime(s)).toMatch(/^\d{2}:\d{2}$/);
    }
  });
});

describe('formatTimestamp', () => {
  it('returns a HH:MM string', () => {
    expect(formatTimestamp(Date.now())).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe('calculateRemaining', () => {
  it('returns durationSeconds when no time has elapsed', () => {
    expect(calculateRemaining(1000, 1500, 1000)).toBe(1500);
  });

  it('clamps to 0 when expired', () => {
    expect(calculateRemaining(0, 300, 999_999_999)).toBe(0);
  });

  it('accounts for elapsed seconds correctly', () => {
    const start = 0;
    const duration = 1500;
    const now = 60_000; // 60 seconds elapsed
    expect(calculateRemaining(start, duration, now)).toBe(1440);
  });
});
