import type { Action } from '../state/types';

/**
 * Binds all DOM event listeners and wires them to the dispatch function.
 * All handlers are side-effect free from this module's perspective —
 * state updates and re-renders are handled by the calling code.
 */
export function bindEvents(dispatch: (action: Action) => void): void {
  // Task form submit — add a new task
  const taskForm = document.getElementById('task-form') as HTMLFormElement | null;
  const taskInput = document.getElementById('task-input') as HTMLInputElement | null;

  if (taskForm && taskInput) {
    taskForm.addEventListener('submit', (e: Event) => {
      e.preventDefault();
      const name = taskInput.value.trim();
      dispatch({ type: 'ADD_TASK', name });
      // Clear optimistically — render cycle will show any validation error
      taskInput.value = '';
    });
  }

  // Task list click — start a pomodoro for the clicked task (event delegation)
  const taskList = document.getElementById('task-list') as HTMLUListElement | null;

  if (taskList) {
    taskList.addEventListener('click', (e: Event) => {
      const target = e.target as HTMLElement;
      const taskEl = target.closest('[data-id]') as HTMLElement | null;
      if (taskEl) {
        const taskId = taskEl.dataset.id;
        if (taskId) {
          dispatch({ type: 'START_POMODORO', taskId });
        }
      }
    });
  }

  // Stop timer button
  const btnStop = document.getElementById('btn-stop-timer') as HTMLButtonElement | null;

  if (btnStop) {
    btnStop.addEventListener('click', () => {
      dispatch({ type: 'STOP_TIMER' });
    });
  }

  // Accept break button
  const btnAcceptBreak = document.getElementById('btn-accept-break') as HTMLButtonElement | null;

  if (btnAcceptBreak) {
    btnAcceptBreak.addEventListener('click', () => {
      dispatch({ type: 'ACCEPT_BREAK' });
    });
  }

  // Decline break button
  const btnDeclineBreak = document.getElementById('btn-decline-break') as HTMLButtonElement | null;

  if (btnDeclineBreak) {
    btnDeclineBreak.addEventListener('click', () => {
      dispatch({ type: 'DECLINE_BREAK' });
    });
  }

  // Dismiss break complete button
  const btnDismiss = document.getElementById('btn-dismiss-break-complete') as HTMLButtonElement | null;

  if (btnDismiss) {
    btnDismiss.addEventListener('click', () => {
      dispatch({ type: 'DISMISS_BREAK_COMPLETE' });
    });
  }
}
