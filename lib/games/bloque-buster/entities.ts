// Entidades de BLOQUE BUSTER: funciones portadas de game.js + dibujo vectorial neón.

import {
  BALL_SIZE,
  BASE_BALL_VX,
  BASE_BALL_VY,
  BLOCK_COLORS,
  BLOCK_H,
  BLOCK_W,
  BLOCKS_ORIGIN_X,
  BLOCKS_ORIGIN_Y,
  COLORS,
  EXPLOSION_DURATION,
  EXPLOSION_FRAMES,
  GLOW,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  W,
  type BlockColor,
} from "./constants";
import type { Level } from "./levels";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Paddle = Rect;

export interface Ball extends Rect {
  vx: number;
  vy: number;
}

export interface Block extends Rect {
  color: BlockColor;
  alive: boolean;
}

export interface Explosion extends Rect {
  color: BlockColor;
  /** ms transcurridos. */
  elapsed: number;
}

export function createPaddle(): Paddle {
  return { x: (W - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
}

export function createBall(): Ball {
  return { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };
}

/** Recoloca la pelota sobre el centro del paddle con la velocidad del nivel. */
export function initBall(ball: Ball, paddle: Paddle, speed: number): void {
  ball.x = paddle.x + (paddle.w - ball.w) / 2;
  ball.y = paddle.y - ball.h;
  ball.vx = BASE_BALL_VX * speed;
  ball.vy = BASE_BALL_VY * speed;
}

/** Bloques vivos del nivel en coordenadas lógicas. */
export function loadLevel(level: Level): Block[] {
  return level.blocks.map((b) => ({
    x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
    y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
    w: BLOCK_W,
    h: BLOCK_H,
    color: b.color,
    alive: true,
  }));
}

export function collideAABB(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

// --- Dibujo -------------------------------------------------------------

const EDGE = 3; // grosor del borde interior oscuro

export function drawBlock(ctx: CanvasRenderingContext2D, b: Block): void {
  ctx.fillStyle = BLOCK_COLORS[b.color];
  ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
  ctx.strokeStyle = COLORS.blockEdge;
  ctx.lineWidth = EDGE;
  ctx.strokeRect(
    b.x + 1 + EDGE / 2,
    b.y + 1 + EDGE / 2,
    b.w - 2 - EDGE,
    b.h - 2 - EDGE,
  );
}

/** 4 frames: rectángulo que se expande y se desvanece. */
export function drawExplosion(
  ctx: CanvasRenderingContext2D,
  e: Explosion,
): void {
  const frame = Math.min(
    Math.floor((e.elapsed / EXPLOSION_DURATION) * EXPLOSION_FRAMES),
    EXPLOSION_FRAMES - 1,
  );
  const t = (frame + 1) / EXPLOSION_FRAMES;
  const grow = 1 + t * 0.6;
  const w = e.w * grow;
  const h = e.h * grow;
  ctx.globalAlpha = 1 - t * 0.85;
  ctx.fillStyle = BLOCK_COLORS[e.color];
  ctx.fillRect(e.x + (e.w - w) / 2, e.y + (e.h - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

export function drawPaddle(ctx: CanvasRenderingContext2D, p: Paddle): void {
  ctx.shadowColor = COLORS.paddle;
  ctx.shadowBlur = GLOW;
  ctx.fillStyle = COLORS.paddle;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, p.h / 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

export function drawBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  glow = true,
): void {
  if (glow) {
    ctx.shadowColor = COLORS.ball;
    ctx.shadowBlur = GLOW;
  }
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}
