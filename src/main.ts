import { reducer, initialState } from './state/reducer';
import { AppState, Action } from './state/types';
import { isStorageAvailable, saveState, loadState } from './storage/storage';
import { startTicker } from './timer/ticker';
import { render } from './ui/render';
import { bindEvents } from './ui/events';

let currentState: AppState = initialState;
let storageEnabled = true;

function dispatch(action: Action): void {
  currentState = reducer(currentState, action);
  if (storageEnabled) {
    saveState(currentState);
  }
  render(currentState, Date.now());
}

// Boot sequence

// Check storage availability; if unavailable, dispatch to set storageAvailable = false
if (!isStorageAvailable()) {
  storageEnabled = false;
  dispatch({ type: 'STORAGE_UNAVAILABLE' });
}

// Hydrate from persisted state if available
const persisted = loadState();
if (persisted !== null) {
  dispatch({ type: 'HYDRATE', state: persisted });
}

// Start the ticker — dispatches TICK every ~500ms
startTicker(dispatch);

// Bind all DOM event listeners
bindEvents(dispatch);

// Initial render
render(currentState, Date.now());
