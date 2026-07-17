import { AppState, BreakType, Task, TimerState } from './types';
import { calculateRemaining } from '../utils/time';

export function getRemainingSeconds(timer: TimerState, now: number): number {
  if (timer.startTimestamp === null) {
    return timer.durationSeconds;
  }
  return calculateRemaining(timer.startTimestamp, timer.durationSeconds, now);
}

export function getActiveTask(state: AppState): Task | null {
  if (state.timer.activeTaskId === null) return null;
  return state.tasks.find(t => t.id === state.timer.activeTaskId) ?? null;
}

export function getNextBreakType(cycleCount: number): BreakType {
  return cycleCount >= 4 ? 'long' : 'short';
}

export function getBreakDuration(breakType: BreakType): number {
  return breakType === 'long' ? 900 : 300;
}
