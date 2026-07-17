export type TimerStatus =
  | 'idle'
  | 'pomodoro_running'
  | 'pomodoro_complete'
  | 'break_running'
  | 'break_complete';

export type BreakType = 'short' | 'long';

export interface Task {
  id: string;
  name: string;
  createdAt: number;
}

export interface LogEntry {
  taskName: string;
  completedAt: number;
}

export interface TimerState {
  status: TimerStatus;
  activeTaskId: string | null;
  startTimestamp: number | null;
  durationSeconds: number;
  cycleCount: number;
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

export type Action =
  | { type: 'ADD_TASK'; name: string }
  | { type: 'START_POMODORO'; taskId: string }
  | { type: 'STOP_TIMER' }
  | { type: 'TICK'; now: number }
  | { type: 'ACCEPT_BREAK' }
  | { type: 'DECLINE_BREAK' }
  | { type: 'DISMISS_BREAK_COMPLETE' }
  | { type: 'STORAGE_UNAVAILABLE' }
  | { type: 'HYDRATE'; state: Partial<AppState> };

export interface PersistedState {
  tasks: Task[];
  log: LogEntry[];
  timer: {
    status: TimerStatus;
    activeTaskId: string | null;
    startTimestamp: number | null;
    durationSeconds: number;
    cycleCount: number;
    pendingBreakType: BreakType | null;
  };
}
