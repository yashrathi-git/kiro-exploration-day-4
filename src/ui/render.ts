import { AppState } from '../state/types';
import { getRemainingSeconds, getActiveTask, getBreakDuration } from '../state/selectors';
import { formatTime, formatTimestamp } from '../utils/time';

// Module-scope reference caches for list diffing
let prevTasks: AppState['tasks'] | null = null;
let prevLog: AppState['log'] | null = null;

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} not found`);
  return element as T;
}

function show(element: HTMLElement): void {
  element.style.display = '';
}

function hide(element: HTMLElement): void {
  element.style.display = 'none';
}

function rebuildTaskList(state: AppState): void {
  const list = el<HTMLUListElement>('task-list');
  list.innerHTML = '';

  for (const task of state.tasks) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.id = task.id;
    btn.textContent = task.name;
    li.appendChild(btn);
    list.appendChild(li);
  }
}

function rebuildCompletedLog(state: AppState): void {
  const list = el<HTMLUListElement>('completed-log');
  list.innerHTML = '';

  // log is already in reverse-chronological order per reducer (newest first)
  for (const entry of state.log) {
    const li = document.createElement('li');
    li.textContent = `${formatTimestamp(entry.completedAt)} — ${entry.taskName}`;
    list.appendChild(li);
  }
}

export function render(state: AppState, now: number): void {
  // --- Timer display ---
  const remainingSeconds = getRemainingSeconds(state.timer, now);
  el('timer-display').textContent = formatTime(remainingSeconds);

  // --- Active task name ---
  const activeTask = getActiveTask(state);
  const activeTaskEl = el('active-task-name');
  if (activeTask) {
    activeTaskEl.textContent = activeTask.name;
  } else {
    activeTaskEl.textContent = '';
  }

  // --- Task list (only rebuild on reference change) ---
  if (state.tasks !== prevTasks) {
    rebuildTaskList(state);
    prevTasks = state.tasks;
  }

  // --- Completed log (only rebuild on reference change) ---
  if (state.log !== prevLog) {
    rebuildCompletedLog(state);
    prevLog = state.log;
  }

  // --- Completed count badge ---
  el('completed-count').textContent = String(state.log.length);

  // --- Start Pomodoro button (disabled when not idle) ---
  const startBtn = el<HTMLButtonElement>('btn-start-pomodoro');
  startBtn.disabled = state.timer.status !== 'idle';

  // --- Stop timer button (visible only when a timer is running) ---
  const stopBtn = el('btn-stop-timer');
  const isRunning =
    state.timer.status === 'pomodoro_running' || state.timer.status === 'break_running';
  if (isRunning) {
    show(stopBtn);
  } else {
    hide(stopBtn);
  }

  // --- Break prompt (visible when pomodoro_complete) ---
  const breakPrompt = el('break-prompt');
  if (state.timer.status === 'pomodoro_complete') {
    // Set break duration text on the accept button or a label within the section
    const breakType = state.timer.pendingBreakType ?? 'short';
    const breakDurationSeconds = getBreakDuration(breakType);
    const breakLabel = breakType === 'long' ? 'Long Break' : 'Short Break';
    const breakDurationText = formatTime(breakDurationSeconds);

    // Update or create a break duration paragraph in the prompt
    let breakDurationEl = document.getElementById('break-duration-text');
    if (!breakDurationEl) {
      breakDurationEl = document.createElement('p');
      breakDurationEl.id = 'break-duration-text';
      // Insert before the first button in the break prompt
      const firstBtn = breakPrompt.querySelector('button');
      if (firstBtn) {
        breakPrompt.insertBefore(breakDurationEl, firstBtn);
      } else {
        breakPrompt.appendChild(breakDurationEl);
      }
    }
    breakDurationEl.textContent = `${breakLabel}: ${breakDurationText}`;

    show(breakPrompt);
  } else {
    hide(breakPrompt);
  }

  // --- Break complete notice ---
  const breakCompleteNotice = el('break-complete-notice');
  if (state.timer.status === 'break_complete') {
    show(breakCompleteNotice);
  } else {
    hide(breakCompleteNotice);
  }

  // --- Validation error ---
  const validationErrorEl = el('validation-error');
  if (state.validationError) {
    validationErrorEl.textContent = state.validationError;
  } else {
    validationErrorEl.textContent = '';
  }

  // --- Timer error ---
  const timerErrorEl = el('timer-error');
  if (state.timerError) {
    timerErrorEl.textContent = state.timerError;
  } else {
    timerErrorEl.textContent = '';
  }

  // --- Storage unavailable banner ---
  const storageBanner = el('storage-unavailable-banner');
  if (!state.storageAvailable) {
    show(storageBanner);
  } else {
    hide(storageBanner);
  }
}
