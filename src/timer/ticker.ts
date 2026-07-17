import { Action } from '../state/types';

export function startTicker(dispatch: (action: Action) => void): () => void {
  const intervalId = setInterval(() => {
    dispatch({ type: 'TICK', now: Date.now() });
  }, 500);

  return () => clearInterval(intervalId);
}
