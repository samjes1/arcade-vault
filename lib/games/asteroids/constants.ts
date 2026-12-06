// Constantes de ASTEROIDS, portadas de references/templates/started-games/02-asteroids/game.js

// Resolución lógica del canvas
export const W = 800;
export const H = 600;

// Asteroides — índice = tamaño (1 pequeño, 2 mediano, 3 grande)
export const RADII = [0, 16, 30, 50] as const;
export const SPEEDS = [0, 85, 55, 32] as const;
export const POINTS = [0, 100, 50, 20] as const;

// Power-up triple disparo
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5; // s
export const POWERUP_TTL = 12; // s
export const TRIPLE_SPREAD = 0.18; // rad

// Nave
export const SHIP_RADIUS = 12;
export const SHIP_ROT = 3.5; // rad/s
export const SHIP_THRUST = 260; // px/s²
export const SHIP_DRAG = 0.987;
export const SHIP_INVINCIBLE = 3; // s
export const SHIP_NOSE = 21;
export const SHOOT_COOLDOWN = 0.2; // s
export const SHIP_HIT_FUDGE = 0.82;

// Balas
export const BULLET_SPEED = 520; // px/s
export const BULLET_TTL = 1.1; // s

// Partida
export const START_LIVES = 3;
export const START_ASTEROIDS = 4; // nivel N genera 3 + N
export const SAFE_DIST = 130; // zona segura al centro
export const MAX_DT = 0.05; // s
export const GAME_OVER_DELAY = 1; // s antes de onGameOver

// Paleta neón (valores de app/globals.css)
export const COLORS = {
  ship: "#00f5ff", // --cyan
  asteroid: "#ff006e", // --magenta
  bullet: "#f5ff00", // --yellow
  powerUp: "#f5ff00", // --yellow
  flame: "rgba(255, 130, 0, 0.85)",
  hud: "#e6e9ff", // --ink
  hudAccent: "#00f5ff", // --cyan
  gameOver: "#ff006e", // --magenta
} as const;

export const GLOW = 10; // shadowBlur de trazos principales
