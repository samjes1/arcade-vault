// Constantes de BLOQUE BUSTER, portadas de references/templates/started-games/04-arkanoid/game.js

// Resolución lógica del canvas (ya 4:3)
export const W = 800;
export const H = 600;

// Paddle
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const PADDLE_SPEED = 400; // px/s con flechas

// Pelota
export const BALL_SIZE = 16;
export const BASE_BALL_VX = 200; // px/s, × LEVELS[n].speed
export const BASE_BALL_VY = -300; // px/s, × LEVELS[n].speed
export const PADDLE_CATCH = 8; // px de tolerancia bajo el paddle para el rebote

// Bloques
export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = (W - BLOCK_COLS * BLOCK_W) / 2; // 80
export const BLOCKS_ORIGIN_Y = 80;
export const BLOCK_POINTS = 10;

// Partida
export const START_LIVES = 3;
export const MAX_DT = 0.05; // s
export const GAME_OVER_DELAY = 1; // s antes de onGameOver
export const EXPLOSION_DURATION = 150; // ms
export const EXPLOSION_FRAMES = 4;

// HUD
export const HUD_Y = 10;
export const HUD_MARGIN = 10;
export const LIFE_SIZE = 16;
export const LIFE_GAP = 4;

// Sonidos (Paso 0: public/games/<id>/)
export const SOUNDS = {
  bounce: "/games/bloque-buster/sounds/ball-bounce.mp3",
  break: "/games/bloque-buster/sounds/break-sound.mp3",
} as const;

// Paleta neón (valores de app/globals.css)
export type BlockColor =
  "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";

export const BLOCK_COLORS: Record<BlockColor, string> = {
  red: "#ff3355",
  yellow: "#f5ff00", // --yellow
  cyan: "#00f5ff", // --cyan
  magenta: "#ff006e", // --magenta
  hotpink: "#ff6ec7",
  green: "#00ff88", // --green
  gray: "#c7d0e0", // --silver
};

export const COLORS = {
  paddle: "#00f5ff", // --cyan
  ball: "#e6e9ff", // --ink
  blockEdge: "rgba(0, 0, 0, 0.45)", // borde interior oscuro
  hud: "#e6e9ff", // --ink
  hudLabel: "#8a8fb5", // --ink-dim
  overlay: "rgba(0, 0, 0, 0.6)",
  gameOver: "#ff006e", // --magenta
  win: "#00ff88", // --green
} as const;

export const GLOW = 12; // shadowBlur de paddle y pelota
