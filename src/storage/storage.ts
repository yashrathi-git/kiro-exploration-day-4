import { AppState, PersistedState } from '../state/types';

const STORAGE_KEY = 'pomodoro_state';

export function isStorageAvailable(): boolean {
  try {
    const testKey = '__pomodoro_test__';
    sessionStorage.setItem(testKey, '1');
    sessionStorage.getItem(testKey);
    sessionStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function saveState(state: AppState): void {
  try {
    const persisted: PersistedState = {
      tasks: state.tasks,
      log: state.log,
      timer: {
        status: state.timer.status,
        activeTaskId: state.timer.activeTaskId,
        startTimestamp: state.timer.startTimestamp,
        durationSeconds: state.timer.durationSeconds,
        cycleCount: state.timer.cycleCount,
        pendingBreakType: state.timer.pendingBreakType,
      },
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch (err) {
    console.warn('Failed to save state to sessionStorage:', err);
  }
}

export function loadState(): Partial<AppState> | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    return JSON.parse(raw) as Partial<AppState>;
  } catch {
    return null;
  }
}
