// Engine de BLOQUE BUSTER (SPEC 09). Port de game.js sin globals: todo el estado vive en el closure.

import type { GameEngine, GameEngineFactory, GameStats } from "../types";
import {
  BLOCK_POINTS,
  COLORS,
  EXPLOSION_DURATION,
  GAME_OVER_DELAY,
  GLOW,
  H,
  HUD_MARGIN,
  HUD_Y,
  LIFE_GAP,
  LIFE_SIZE,
  MAX_DT,
  PADDLE_CATCH,
  PADDLE_SPEED,
  SOUNDS,
  START_LIVES,
  W,
} from "./constants";
import {
  type Ball,
  type Block,
  type Explosion,
  type Paddle,
  bounceOffBlock,
  createBall,
  createPaddle,
  drawBall,
  drawBlock,
  drawExplosion,
  drawPaddle,
  initBall,
  loadLevel,
  overlapArea,
} from "./entities";
import { LEVELS } from "./levels";

type Phase = "ready" | "playing" | "paused" | "gameover" | "win";

export const createBloqueBusterGame: GameEngineFactory = (
  canvas,
  callbacks,
) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  const paddle: Paddle = createPaddle();
  const ball: Ball = createBall();
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = START_LIVES;
  let currentLevel = 1; // 1-indexado sobre LEVELS
  let phase: Phase = "ready";
  let gameOverTimer = 0;
  let gameOverNotified = false;
  const keys = { ArrowLeft: false, ArrowRight: false };

  // Audio: se crea en start() (gesto de usuario), nunca a nivel de módulo
  let bounceSound: HTMLAudioElement | null = null;
  let breakSound: HTMLAudioElement | null = null;

  let rafId: number | null = null;
  let lastTime: number | null = null;
  let listening = false;
  let destroyed = false;
  let lastStats: GameStats | null = null;

  // Fuente pixel de la plataforma (variable CSS resuelta); fallback monospace
  const pixelFont =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--pixel")
      .trim() || "monospace";

  // ── Stats → React ──────────────────────────────────────────────────────────
  const stats = (): GameStats => ({ score, lives, level: currentLevel });
  const emitStats = () => {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === currentLevel
    )
      return;
    lastStats = stats();
    callbacks.onStats(lastStats);
  };

  // ── Sonido ─────────────────────────────────────────────────────────────────
  const play = (sound: HTMLAudioElement | null) => {
    if (!sound || phase !== "playing") return;
    const s = sound.cloneNode() as HTMLAudioElement;
    s.play().catch(() => {});
  };

  // ── Lógica de partida ──────────────────────────────────────────────────────
  function startLevel(n: number) {
    currentLevel = n;
    const level = LEVELS[n - 1];
    blocks = loadLevel(level);
    explosions = [];
    initBall(ball, paddle, level.speed);
  }

  function initGame() {
    score = 0;
    lives = START_LIVES;
    gameOverTimer = 0;
    gameOverNotified = false;
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
    paddle.x = (W - paddle.w) / 2;
    startLevel(1);
  }

  function finish(next: "gameover" | "win") {
    phase = next;
    gameOverTimer = GAME_OVER_DELAY;
  }

  function update(dt: number) {
    if (phase === "ready" || phase === "paused") return;

    if (phase === "gameover" || phase === "win") {
      if (!gameOverNotified) {
        gameOverTimer -= dt;
        if (gameOverTimer <= 0) {
          gameOverNotified = true;
          callbacks.onGameOver(stats());
        }
      }
      return;
    }

    // Paddle con flechas
    if (keys.ArrowLeft) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
    if (keys.ArrowRight)
      paddle.x = Math.min(W - paddle.w, paddle.x + PADDLE_SPEED * dt);

    // Movimiento de la pelota
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes izquierda, derecha y techo
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      play(bounceSound);
    }

    // Paddle
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + PADDLE_CATCH
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
      play(bounceSound);
    }

    // Bloques: máximo uno por frame, el de mayor solape (evita romper el vecino en juntas)
    let hit: Block | null = null;
    let hitArea = 0;
    for (const block of blocks) {
      if (!block.alive) continue;
      const area = overlapArea(ball, block);
      if (area > hitArea) {
        hit = block;
        hitArea = area;
      }
    }
    if (hit) {
      const block = hit;
      block.alive = false;
      explosions.push({
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        color: block.color,
        elapsed: 0,
      });
      score += BLOCK_POINTS;
      bounceOffBlock(ball, block);
      play(breakSound);
      if (blocks.every((b) => !b.alive)) {
        if (currentLevel < LEVELS.length) startLevel(currentLevel + 1);
        else finish("win");
      }
    }

    // Explosiones
    for (const e of explosions) e.elapsed += dt * 1000;
    explosions = explosions.filter((e) => e.elapsed < EXPLOSION_DURATION);

    // Pelota perdida
    if (ball.y > H) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        finish("gameover");
      } else {
        initBall(ball, paddle, LEVELS[currentLevel - 1].speed);
      }
    }
  }

  // ── Input (listeners solo entre start y destroy) ───────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (phase !== "playing") return;
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") keys[e.code] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") keys[e.code] = false;
  };
  // Al perder el foco se pierde el keyup: se dan por soltadas las teclas
  const releaseKeys = () => {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  };
  const onMouseMove = (e: MouseEvent) => {
    if (phase !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mouseX = (e.clientX - rect.left) * (W / rect.width);
    paddle.x = Math.max(0, Math.min(W - paddle.w, mouseX - paddle.w / 2));
  };

  const addListeners = () => {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseKeys);
    canvas.addEventListener("mousemove", onMouseMove);
    listening = true;
  };
  const removeListeners = () => {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", releaseKeys);
    canvas.removeEventListener("mousemove", onMouseMove);
    listening = false;
  };

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  function drawHud(c: CanvasRenderingContext2D) {
    c.save();
    c.font = `14px ${pixelFont}`;
    c.textBaseline = "top";
    c.fillStyle = COLORS.hud;
    c.textAlign = "left";
    c.fillText(`SCORE ${score}`, HUD_MARGIN, HUD_Y);
    c.textAlign = "center";
    c.fillText(`NIVEL ${currentLevel}`, W / 2, HUD_Y);
    c.restore();
    // Vidas: pelotitas a la derecha, sin glow
    for (let i = 0; i < lives; i++) {
      const x = W - HUD_MARGIN - (lives - i) * (LIFE_SIZE + LIFE_GAP);
      drawBall(c, x, HUD_Y, LIFE_SIZE, false);
    }
  }

  function drawEndOverlay(c: CanvasRenderingContext2D) {
    const won = phase === "win";
    const color = won ? COLORS.win : COLORS.gameOver;
    c.save();
    c.fillStyle = COLORS.overlay;
    c.fillRect(0, 0, W, H);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = GLOW * 2;
    c.font = `36px ${pixelFont}`;
    c.fillText(won ? "¡COMPLETADO!" : "GAME OVER", W / 2, H / 2 - 12);
    c.fillStyle = COLORS.hud;
    c.shadowColor = COLORS.paddle;
    c.shadowBlur = GLOW / 2;
    c.font = `14px ${pixelFont}`;
    c.fillText(`PUNTAJE: ${score}`, W / 2, H / 2 + 30);
    c.restore();
  }

  function draw(c: CanvasRenderingContext2D) {
    // Escala lógica 800×600 → backing store (CSS + DPR los fija GameCanvas).
    // Fondo transparente: se ven scanlines y viñeta de .crt-screen.
    const sx = canvas.width / W;
    const sy = canvas.height / H;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(sx, 0, 0, sy, 0, 0);

    for (const b of blocks) if (b.alive) drawBlock(c, b);
    for (const e of explosions) drawExplosion(c, e);
    drawPaddle(c, paddle);
    drawBall(c, ball.x, ball.y, ball.w);
    drawHud(c);
    if (phase === "gameover" || phase === "win") drawEndOverlay(c);
  }

  // ── Loop ───────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed || !ctx) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    emitStats();
    draw(ctx);
    rafId = requestAnimationFrame(loop);
  }

  // Escena inicial (fase "ready"): nivel 1 detrás del overlay de inicio
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  // ── API ────────────────────────────────────────────────────────────────────
  const engine: GameEngine = {
    start() {
      if (destroyed || phase !== "ready") return;
      if (!bounceSound) bounceSound = new Audio(SOUNDS.bounce);
      if (!breakSound) breakSound = new Audio(SOUNDS.break);
      lastTime = null;
      addListeners();
      phase = "playing";
    },
    pause() {
      if (phase !== "playing") return;
      phase = "paused";
    },
    resume() {
      if (phase !== "paused") return;
      lastTime = null;
      phase = "playing";
    },
    end() {
      if (phase !== "gameover" && phase !== "win") {
        phase = "gameover";
        gameOverNotified = true; // FIN: React abre el modal; no se emite onGameOver
      }
      return stats();
    },
    restart() {
      if (destroyed) return;
      initGame();
      phase = "ready";
      lastStats = null;
      emitStats();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      removeListeners();
      bounceSound?.pause();
      breakSound?.pause();
      bounceSound = null;
      breakSound = null;
    },
  };

  return engine;
};
