// Engine de SERPENTINA (SPEC 10). Implementación propia sin globals: todo el estado vive en el closure.

import type { GameEngine, GameEngineFactory, GameStats } from "../types";
import {
  BASE_SPEED,
  COLORS,
  FRUIT_POINTS,
  FRUITS_PER_LEVEL,
  GAME_OVER_DELAY,
  GLOW,
  H,
  HUD_MARGIN,
  HUD_Y,
  MAX_DT,
  MAX_SPEED,
  MAX_TURN_QUEUE,
  START_SNAKE,
  W,
} from "./constants";
import {
  type Cell,
  type Dir,
  type Fruit,
  drawBoard,
  drawFruit,
  drawSnake,
  isOpposite,
  spawnFruit,
  stepSnake,
} from "./entities";

type Phase = "ready" | "playing" | "paused" | "gameover" | "win";

const KEY_DIRS: Partial<Record<string, Dir>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

export const createSerpentinaGame: GameEngineFactory = (canvas, callbacks) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  let snake: Cell[] = [];
  let dir: Dir = "right";
  let turnQueue: Dir[] = [];
  let fruit: Fruit | null = null;
  let fruitsEaten = 0;
  let score = 0;
  let level = 1;
  let stepAcc = 0; // s acumulados hacia el siguiente paso
  let phase: Phase = "ready";
  let gameOverTimer = 0;
  let gameOverNotified = false;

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
  const stats = (): GameStats => ({ score, level });
  const emitStats = () => {
    if (lastStats && lastStats.score === score && lastStats.level === level)
      return;
    lastStats = stats();
    callbacks.onStats(lastStats);
  };

  // ── Lógica de partida ──────────────────────────────────────────────────────
  const speed = () => Math.min(BASE_SPEED + level - 1, MAX_SPEED); // pasos/s

  function initGame() {
    snake = START_SNAKE.map((c) => ({ ...c }));
    dir = "right";
    turnQueue = [];
    fruitsEaten = 0;
    score = 0;
    level = 1;
    stepAcc = 0;
    gameOverTimer = 0;
    gameOverNotified = false;
    fruit = spawnFruit(snake);
  }

  function finish(next: "gameover" | "win") {
    phase = next;
    gameOverTimer = GAME_OVER_DELAY;
  }

  function step() {
    const turn = turnQueue.shift();
    if (turn) dir = turn;

    const result = stepSnake(snake, dir, fruit);
    if (result === "dead") {
      finish("gameover");
      return;
    }
    if (result === "ate") {
      fruitsEaten++;
      score += FRUIT_POINTS;
      level = 1 + Math.floor(fruitsEaten / FRUITS_PER_LEVEL);
      fruit = spawnFruit(snake);
      if (!fruit) finish("win");
    }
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

    // Pasos fijos: tantos como quepan en el tiempo acumulado
    stepAcc += dt;
    let interval = 1 / speed();
    while (phase === "playing" && stepAcc >= interval) {
      stepAcc -= interval;
      step();
      interval = 1 / speed();
    }
  }

  // ── Input (listeners solo entre start y destroy) ───────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (phase !== "playing" || e.repeat) return;
    const next = KEY_DIRS[e.code];
    if (!next) return;
    // Se valida contra el último giro encolado, no contra la dirección actual
    const last = turnQueue.length > 0 ? turnQueue[turnQueue.length - 1] : dir;
    if (next === last || isOpposite(next, last)) return;
    if (turnQueue.length >= MAX_TURN_QUEUE) return;
    turnQueue.push(next);
  };
  // Al perder el foco se descartan los giros pendientes
  const clearTurns = () => {
    turnQueue = [];
  };

  const addListeners = () => {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", clearTurns);
    listening = true;
  };
  const removeListeners = () => {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("blur", clearTurns);
    listening = false;
  };

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  function drawHud(c: CanvasRenderingContext2D) {
    c.save();
    c.font = `14px ${pixelFont}`;
    c.textBaseline = "middle";
    c.fillStyle = COLORS.hud;
    c.textAlign = "left";
    c.fillText(`SCORE ${score}`, HUD_MARGIN, HUD_Y);
    c.textAlign = "right";
    c.fillText(`NIVEL ${level}`, W - HUD_MARGIN, HUD_Y);
    c.restore();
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
    c.shadowColor = COLORS.snake;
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

    drawBoard(c);
    if (fruit) drawFruit(c, fruit);
    drawSnake(c, snake, dir, phase === "gameover");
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

  // Escena inicial (fase "ready"): serpiente quieta detrás del overlay de inicio
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  // ── API ────────────────────────────────────────────────────────────────────
  const engine: GameEngine = {
    start() {
      if (destroyed || phase !== "ready") return;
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
    },
  };

  return engine;
};
