export interface GameApi {
  /** Call when a round is finished. Celebrates and sometimes gives a sticker. */
  reward(x?: number, y?: number): void;
  /** Jump straight to another game (for example from the garage to the race). */
  open(id: string): void;
}

export interface Game {
  id: string;
  icon: string; // emoji shown on the home tile
  name: string; // for the grown-ups guide
  guide: string; // how to play and what it teaches, for the grown-ups guide
  color: string; // tile color
  start(stage: HTMLElement, api: GameApi): () => void; // returns cleanup
}
