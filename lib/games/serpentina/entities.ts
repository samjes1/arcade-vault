// Lógica de rejilla y dibujo de SERPENTINA (SPEC 10). Todo puro: el estado vive en index.ts.

import {
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  CELL_INSET,
  COLORS,
  COLS,
  FRUIT_COLORS,
  FRUIT_TYPES,
  GLOW,
  ROWS,
  type FruitType,
} from "./constants";

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  col: number;
  row: number;
}

export interface Fruit extends Cell {
  type: FruitType;
}

export type StepResult = "moved" | "ate" | "dead";

const DIR_VEC: Record<Dir, Cell> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function isOpposite(a: Dir, b: Dir): boolean {
  return OPPOSITE[a] === b;
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}

/**
 * Avanza un paso. Muta `snake` (cabeza en [0]).
 * La celda de la cola cuenta como libre si la cola avanza (no hay crecimiento).
 */
export function stepSnake(
  snake: Cell[],
  dir: Dir,
  fruit: Fruit | null,
): StepResult {
  const v = DIR_VEC[dir];
  const head = { col: snake[0].col + v.col, row: snake[0].row + v.row };

  if (head.col < 0 || head.col >= COLS || head.row < 0 || head.row >= ROWS) {
    return "dead";
  }

  const grows = fruit !== null && sameCell(head, fruit);
  const blocking = grows ? snake.length : snake.length - 1;
  for (let i = 0; i < blocking; i++) {
    if (sameCell(snake[i], head)) return "dead";
  }

  snake.unshift(head);
  if (!grows) snake.pop();
  return grows ? "ate" : "moved";
}

/** Fruta en una celda libre aleatoria uniforme; `null` si el tablero está lleno. */
export function spawnFruit(snake: Cell[]): Fruit | null {
  const occupied = new Set(snake.map((c) => c.row * COLS + c.col));
  const free: number[] = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    if (!occupied.has(i)) free.push(i);
  }
  if (free.length === 0) return null;
  const idx = free[Math.floor(Math.random() * free.length)];
  const type = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
  return { col: idx % COLS, row: Math.floor(idx / COLS), type };
}

// ── Dibujo ──────────────────────────────────────────────────────────────

function cellX(col: number): number {
  return BOARD_X + col * CELL;
}

function cellY(row: number): number {
  return BOARD_Y + row * CELL;
}

export function drawBoard(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    const x = cellX(c) + 0.5;
    ctx.moveTo(x, BOARD_Y);
    ctx.lineTo(x, BOARD_Y + BOARD_H);
  }
  for (let r = 1; r < ROWS; r++) {
    const y = cellY(r) + 0.5;
    ctx.moveTo(BOARD_X, y);
    ctx.lineTo(BOARD_X + BOARD_W, y);
  }
  ctx.stroke();

  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);
}

export function drawSnake(
  ctx: CanvasRenderingContext2D,
  snake: Cell[],
  dir: Dir,
  dead: boolean,
): void {
  const size = CELL - CELL_INSET * 2;

  // Cuerpo sin glow
  ctx.fillStyle = dead ? COLORS.dead : COLORS.snake;
  for (let i = snake.length - 1; i >= 1; i--) {
    const s = snake[i];
    ctx.fillRect(
      cellX(s.col) + CELL_INSET,
      cellY(s.row) + CELL_INSET,
      size,
      size,
    );
  }

  // Cabeza con glow
  const h = snake[0];
  const hx = cellX(h.col);
  const hy = cellY(h.row);
  ctx.fillStyle = dead ? COLORS.dead : COLORS.head;
  if (!dead) {
    ctx.shadowColor = COLORS.snake;
    ctx.shadowBlur = GLOW;
  }
  ctx.fillRect(hx + CELL_INSET, hy + CELL_INSET, size, size);
  ctx.shadowBlur = 0;

  // Ojos orientados a la dirección
  const v = DIR_VEC[dir];
  const cx = hx + CELL / 2 + v.col * 4;
  const cy = hy + CELL / 2 + v.row * 4;
  const ox = v.row !== 0 ? 5 : 0; // separación perpendicular
  const oy = v.col !== 0 ? 5 : 0;
  ctx.fillStyle = COLORS.eye;
  ctx.fillRect(cx - ox - 2, cy - oy - 2, 4, 4);
  ctx.fillRect(cx + ox - 2, cy + oy - 2, 4, 4);
}

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFruit(ctx: CanvasRenderingContext2D, fruit: Fruit): void {
  const cx = cellX(fruit.col) + CELL / 2;
  const cy = cellY(fruit.row) + CELL / 2;
  const color = FRUIT_COLORS[fruit.type];

  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = GLOW;

  switch (fruit.type) {
    case "apple":
      circle(ctx, cx, cy + 1, 8);
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.leaf;
      ctx.fillRect(cx, cy - 10, 5, 3);
      break;
    case "cherry":
      circle(ctx, cx - 4, cy + 4, 5);
      circle(ctx, cx + 4, cy + 4, 5);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.leaf;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(cx, cy - 9);
      ctx.lineTo(cx + 4, cy);
      ctx.stroke();
      break;
    case "lemon":
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "orange":
      circle(ctx, cx, cy, 9);
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.leaf;
      ctx.fillRect(cx - 1, cy - 10, 3, 3);
      break;
    case "grape":
      circle(ctx, cx - 4, cy - 4, 4);
      circle(ctx, cx + 4, cy - 4, 4);
      circle(ctx, cx, cy + 1, 4);
      circle(ctx, cx - 4, cy + 5, 3);
      circle(ctx, cx + 4, cy + 5, 3);
      break;
    case "blueberry":
      circle(ctx, cx, cy, 7);
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.eye;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      break;
  }

  ctx.shadowBlur = 0;
}
