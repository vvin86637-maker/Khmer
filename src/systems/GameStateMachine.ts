export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover' | 'exited';

export interface GameStateSnapshot {
  screen: GameScreenState;
  settingsOpen: boolean;
  flashlightOn: boolean;
  zoneLabel: string;
}

export function transitionGameState(
  current: GameScreenState,
  action:
    | 'NEW_GAME'
    | 'PAUSE'
    | 'RESUME'
    | 'GAME_OVER'
    | 'RETRY'
    | 'EXIT_TO_TITLE'
    | 'EXIT_APP'
    | 'RETURN_FROM_EXIT',
): GameScreenState {
  switch (action) {
    case 'NEW_GAME':
      return 'playing';
    case 'PAUSE':
      return current === 'playing' ? 'paused' : current;
    case 'RESUME':
      return current === 'paused' ? 'playing' : current;
    case 'GAME_OVER':
      return current === 'playing' ? 'gameover' : current;
    case 'RETRY':
      return current === 'gameover' || current === 'paused' ? 'playing' : current;
    case 'EXIT_TO_TITLE':
      return 'title';
    case 'EXIT_APP':
      return 'exited';
    case 'RETURN_FROM_EXIT':
      return 'title';
    default:
      return current;
  }
}

export function syncDocumentBodyState(state: GameScreenState): void {
  if (typeof document === 'undefined') return;
  document.body.dataset.state = state;
}

export function shouldAutostartFromUrl(searchString: string): boolean {
  try {
    const params = new URLSearchParams(searchString);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}
