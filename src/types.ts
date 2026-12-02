export interface GameApi {
  /** Call when a round is finished. Celebrates and sometimes gives a sticker. */
  reward(x?: number, y?: number): void;
}

export interface Game {
  id: string;
  icon: string; // emoji shown on the home tile
  color: string; // tile color
  start(stage: HTMLElement, api: GameApi): () => void; // returns cleanup
}
