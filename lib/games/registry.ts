// Registro de engines de juegos reales (SPEC 05). Juego sin entrada → arena falsa de SPEC 01.

import { createAsteroidsGame } from "./asteroids";
import type { GameEngineFactory } from "./types";

export const GAME_ENGINES: Partial<Record<string, GameEngineFactory>> = {
  asteroids: createAsteroidsGame,
};

export function getEngine(id: string): GameEngineFactory | undefined {
  return GAME_ENGINES[id];
}
