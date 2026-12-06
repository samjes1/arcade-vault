// Contrato engine ↔ React para juegos reales (SPEC 05)

export interface GameStats {
  score: number;
  lives?: number;
  level?: number;
  lines?: number;
}

export interface GameCallbacks {
  /** Solo cuando cambia algún valor (no por frame). */
  onStats: (s: GameStats) => void;
  /** Fin de partida, ~1 s después de dibujar GAME OVER en el canvas. */
  onGameOver: (s: GameStats) => void;
}

export interface GameEngine {
  /** Sale de la pantalla de inicio y arranca el loop. */
  start(): void;
  pause(): void;
  resume(): void;
  /** Botón FIN: detiene y devuelve stats finales. */
  end(): GameStats;
  /** Reinicia estado; queda esperando start(). */
  restart(): void;
  /** Cancela rAF y quita listeners. Idempotente. */
  destroy(): void;
}

export type GameEngineFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
