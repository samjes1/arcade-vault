// Constantes de TETROMINÓS, portadas de references/templates/started-games/03-tetris/game.js

// Resolución lógica del canvas
export const W = 800;
export const H = 600;

// Tablero
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 27; // px por celda → tablero 270×540

// Layout (coordenadas lógicas)
export const BOARD_X = 265; // (800 − 270) / 2
export const BOARD_Y = 30; // (600 − 540) / 2
export const BOARD_W = COLS * BLOCK;
export const BOARD_H = ROWS * BLOCK;
export const PANEL_X = 575; // panel derecho ≈ 575–760
export const PANEL_W = 185;
export const NEXT_CELLS = 4; // preview 4×4 con celda BLOCK

// Piezas: índice = tipo = color (0 vacío). N = "tuerca" (anillo 3×3 con hueco)
export const PIECES: readonly (readonly (readonly number[])[] | null)[] = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (tuerca)
];
export const PIECE_TYPES = 8;

// Rotación horaria: desplazamientos horizontales probados en orden
export const KICKS = [0, -1, 1, -2, 2] as const;

// Puntuación y velocidad
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
export const SOFT_DROP_POINTS = 1; // por fila
export const HARD_DROP_POINTS = 2; // por celda recorrida
export const MAX_SCORE = 9_999_999; // = CHECK de public.scores
export const LINES_PER_LEVEL = 10;
export const BASE_DROP_INTERVAL = 1000; // ms
export const DROP_STEP = 90; // ms menos por nivel
export const MIN_DROP_INTERVAL = 100; // ms

// Partida
export const MAX_DT = 0.05; // s
export const GAME_OVER_DELAY = 1; // s antes de onGameOver
export const GHOST_ALPHA = 0.2;

// Paleta neón por pieza (valores de app/globals.css)
export const PIECE_COLORS: readonly (string | null)[] = [
  null,
  "#00f5ff", // I --cyan
  "#f5ff00", // O --yellow
  "#ff006e", // T --magenta
  "#00ff88", // S --green
  "#ff3355", // Z
  "#3d7bff", // J
  "#ff7700", // L naranja de .cover-tetro
  "#c7d0e0", // N tuerca --silver
];

export const COLORS = {
  grid: "rgba(74, 79, 112, 0.35)", // --ink-faint con alpha
  border: "#00f5ff", // --cyan
  hud: "#e6e9ff", // --ink
  hudLabel: "#8a8fb5", // --ink-dim
  hudAccent: "#00f5ff", // --cyan
  gameOver: "#ff006e", // --magenta
} as const;

export const GLOW = 10; // shadowBlur de pieza actual y borde
