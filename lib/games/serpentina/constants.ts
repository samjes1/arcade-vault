// Constantes de SERPENTINA (SPEC 10). Implementación propia, sin template.

// Resolución lógica del canvas (ya 4:3)
export const W = 800;
export const H = 600;

// Rejilla
export const COLS = 32;
export const ROWS = 22;
export const CELL = 24; // px
export const BOARD_X = 16; // origen del tablero en el lienzo lógico
export const BOARD_Y = 56; // bajo la franja HUD
export const BOARD_W = COLS * CELL; // 768
export const BOARD_H = ROWS * CELL; // 528
export const CELL_INSET = 2; // margen interior de cada segmento

// Serpiente inicial (cabeza primero), mirando a la derecha
export const START_SNAKE = [
  { col: 14, row: 11 },
  { col: 13, row: 11 },
  { col: 12, row: 11 },
] as const;

// Velocidad (pasos/s): min(BASE + nivel − 1, MAX)
export const BASE_SPEED = 8;
export const MAX_SPEED = 20;
export const FRUITS_PER_LEVEL = 5;
export const MAX_TURN_QUEUE = 2;

// Puntuación
export const FRUIT_POINTS = 10;

// Partida
export const MAX_DT = 0.05; // s
export const GAME_OVER_DELAY = 1; // s antes de onGameOver

// HUD
export const HUD_Y = 28; // línea media de la franja de 56 px
export const HUD_MARGIN = 16;

// Frutas (solo visual; todas valen FRUIT_POINTS)
export type FruitType =
  "apple" | "cherry" | "lemon" | "orange" | "grape" | "blueberry";

export const FRUIT_TYPES: readonly FruitType[] = [
  "apple",
  "cherry",
  "lemon",
  "orange",
  "grape",
  "blueberry",
];

export const FRUIT_COLORS: Record<FruitType, string> = {
  apple: "#ff3355",
  cherry: "#ff006e", // --magenta
  lemon: "#f5ff00", // --yellow
  orange: "#d97a3a", // --bronze
  grape: "#ff6ec7",
  blueberry: "#00f5ff", // --cyan
};

// Paleta neón (valores de app/globals.css)
export const COLORS = {
  snake: "#00ff88", // --green
  head: "#9dffd0", // --green aclarado
  eye: "#0a0a0f", // --bg
  dead: "#4a4f70", // --ink-faint
  leaf: "#00ff88", // --green
  border: "#00ff88", // --green
  grid: "rgba(255, 255, 255, 0.06)", // --line-2
  hud: "#e6e9ff", // --ink
  hudLabel: "#8a8fb5", // --ink-dim
  overlay: "rgba(0, 0, 0, 0.6)",
  gameOver: "#ff006e", // --magenta
  win: "#00ff88", // --green
} as const;

export const GLOW = 12; // shadowBlur de cabeza y fruta
