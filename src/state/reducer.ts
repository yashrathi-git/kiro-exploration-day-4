import { AppState, Action } from './types';
import { calculateRemaining } from '../utils/time';

export const initialState: AppState = {
  tasks: [],
  log: [],
  timer: {
    status: 'idle',
    activeTaskId: null,
    startTimestamp: null,
    durationSeconds: 1500,
    cycleCount: 0,
    pendingBreakType: null,
  },
  storageAvailable: true,
  validationError: null,
  timerError: null,
};

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'ADD_TASK': {
      const trimmedName = action.name.trim();

      if (trimmedName.length === 0) {
        return { ...state, validationError: 'Task name cannot be blank' };
      }

      if (trimmedName.length > 100) {
        return {
          ...state,
          validationError: 'Task name must be 100 characters or fewer',
        };
      }

      if (state.tasks.length >= 100) {
        return {
          ...state,
          validationError: 'Maximum of 100 tasks reached',
        };
      }

      const newTask = {
        id: crypto.randomUUID(),
        name: trimmedName,
        createdAt: Date.now(),
      };

      return {
        ...state,
        tasks: [...state.tasks, newTask],
        validationError: null,
      };
    }

    case 'HYDRATE': {
      return {
        ...initialState,
        ...action.state,
        timer: {
          ...initialState.timer,
          ...(action.state.timer ?? {}),
        },
      };
    }

    case 'START_POMODORO': {
      if (!action.taskId) {
        return { ...state, timerError: 'Please select a task to start a Pomodoro' };
      }
      const task = state.tasks.find((t) => t.id === action.taskId);
      if (!task) {
        return { ...state, timerError: 'Please select a task to start a Pomodoro' };
      }
      return {
        ...state,
        timerError: null,
        timer: {
          ...state.timer,
          status: 'pomodoro_running',
          activeTaskId: action.taskId,
          startTimestamp: Date.now(),
          durationSeconds: 1500,
        },
      };
    }

    case 'STOP_TIMER': {
      return {
        ...state,
        timer: {
          ...state.timer,
          status: 'idle',
          activeTaskId: null,
          startTimestamp: null,
          pendingBreakType: null,
          // cycleCount is preserved intentionally
        },
      };
    }

    case 'TICK': {
      const { status, startTimestamp, durationSeconds, cycleCount, activeTaskId, pendingBreakType } = state.timer;

      if (status !== 'pomodoro_running' && status !== 'break_running') {
        return state;
      }
      if (startTimestamp === null) {
        return state;
      }

      const remaining = calculateRemaining(startTimestamp, durationSeconds, action.now);

      if (remaining > 0) {
        return state;
      }

      // Timer expired
      if (status === 'pomodoro_running') {
        const activeTask = state.tasks.find((t) => t.id === activeTaskId);
        const newCycleCount = cycleCount + 1;
        const newPendingBreakType = newCycleCount % 4 === 0 ? 'long' : 'short';
        const newLogEntry = {
          taskName: activeTask ? activeTask.name : '',
          completedAt: action.now,
        };
        return {
          ...state,
          log: [newLogEntry, ...state.log],
          timer: {
            ...state.timer,
            status: 'pomodoro_complete',
            cycleCount: newCycleCount,
            pendingBreakType: newPendingBreakType,
          },
        };
      }

      // status === 'break_running'
      const resetCycle = pendingBreakType === 'long';
      return {
        ...state,
        timer: {
          ...state.timer,
          status: 'break_complete',
          cycleCount: resetCycle ? 0 : cycleCount,
        },
      };
    }

    case 'ACCEPT_BREAK': {
      const breakDuration = state.timer.pendingBreakType === 'long' ? 900 : 300;
      return {
        ...state,
        timer: {
          ...state.timer,
          status: 'break_running',
          durationSeconds: breakDuration,
          startTimestamp: Date.now(),
        },
      };
    }

    case 'DECLINE_BREAK': {
      const resetCycle = state.timer.pendingBreakType === 'long';
      return {
        ...state,
        timer: {
          ...state.timer,
          status: 'idle',
          cycleCount: resetCycle ? 0 : state.timer.cycleCount,
          pendingBreakType: null,
        },
      };
    }

    case 'DISMISS_BREAK_COMPLETE': {
      return {
        ...state,
        timer: {
          ...state.timer,
          status: 'idle',
        },
      };
    }

    case 'STORAGE_UNAVAILABLE': {
      return { ...state, storageAvailable: false };
    }

    default:
      return state;
  }
}
