// Registro de engines de juegos reales (SPEC 05/08). Juego sin entrada → arena falsa de SPEC 01.

import { createAsteroidsGame } from "./asteroids";
import { createTetrominosGame } from "./tetrominos";
import type { GameEngineFactory } from "./types";

export interface GameEntry {
  factory: GameEngineFactory;
  /** Texto de controles del overlay de inicio. */
  controls: string;
}

export const GAME_ENGINES: Partial<Record<string, GameEntry>> = {
  asteroids: {
    factory: createAsteroidsGame,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR",
  },
  tetrominos: {
    factory: createTetrominosGame,
    controls: "← → MOVER · ↑/X ROTAR · ↓ BAJAR · ESPACIO SOLTAR",
  },
};

export function getEngine(id: string): GameEntry | undefined {
  return GAME_ENGINES[id];
}
