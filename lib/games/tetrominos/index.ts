// Engine de TETROMINÓS (SPEC 08). Port de game.js sin globals: todo el estado vive en el closure.

import type { GameEngine, GameEngineFactory, GameStats } from "../types";
import {
  BASE_DROP_INTERVAL,
  BLOCK,
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  COLORS,
  COLS,
  DROP_STEP,
  GAME_OVER_DELAY,
  GHOST_ALPHA,
  GLOW,
  H,
  HARD_DROP_POINTS,
  LINE_SCORES,
  LINES_PER_LEVEL,
  MAX_DT,
  MAX_SCORE,
  MIN_DROP_INTERVAL,
  NEXT_CELLS,
  PANEL_X,
  ROWS,
  SOFT_DROP_POINTS,
  W,
} from "./constants";
import {
  type Board,
  type Piece,
  clearLines,
  collide,
  createBoard,
  drawBlock,
  ghostY,
  merge,
  randomPiece,
  tryRotate,
} from "./entities";

type Phase = "ready" | "playing" | "paused" | "gameover";

export const createTetrominosGame: GameEngineFactory = (canvas, callbacks) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  let board: Board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropInterval = BASE_DROP_INTERVAL;
  let dropAccum = 0; // ms
  let phase: Phase = "ready";
  let gameOverTimer = 0;
  let gameOverNotified = false;
  // La pulsación de Espacio que inicia la partida no debe soltar la pieza
  let spaceArmed = false;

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
  const stats = (): GameStats => ({ score, level, lines });
  const emitStats = () => {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.level === level &&
      lastStats.lines === lines
    )
      return;
    lastStats = stats();
    callbacks.onStats(lastStats);
  };

  // ── Lógica de partida ──────────────────────────────────────────────────────
  const addScore = (n: number) => {
    score = Math.min(score + n, MAX_SCORE);
  };

  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(board, current.shape, current.x, current.y)) {
      phase = "gameover";
      gameOverTimer = GAME_OVER_DELAY;
    }
  }

  function lockPiece() {
    merge(board, current);
    const cleared = clearLines(board);
    if (cleared) {
      addScore((LINE_SCORES[cleared] ?? 0) * level); // nivel antes de recalcular
      lines += cleared;
      level = Math.floor(lines / LINES_PER_LEVEL) + 1;
      dropInterval = Math.max(
        MIN_DROP_INTERVAL,
        BASE_DROP_INTERVAL - (level - 1) * DROP_STEP,
      );
    }
    spawn();
  }

  function softDrop() {
    if (!collide(board, current.shape, current.x, current.y + 1)) {
      current.y++;
      addScore(SOFT_DROP_POINTS);
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    const gy = ghostY(board, current);
    addScore((gy - current.y) * HARD_DROP_POINTS);
    current.y = gy;
    lockPiece();
  }

  function move(dx: number) {
    if (!collide(board, current.shape, current.x + dx, current.y))
      current.x += dx;
  }

  function initGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = BASE_DROP_INTERVAL;
    dropAccum = 0;
    gameOverTimer = 0;
    gameOverNotified = false;
    next = randomPiece();
    spawn();
  }

  function update(dt: number) {
    if (phase === "ready" || phase === "paused") return;

    if (phase === "gameover") {
      if (!gameOverNotified) {
        gameOverTimer -= dt;
        if (gameOverTimer <= 0) {
          gameOverNotified = true;
          callbacks.onGameOver(stats());
        }
      }
      return;
    }

    // Caída automática por acumulador
    dropAccum += dt * 1000;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(board, current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
    }
  }

  // ── Input (listeners solo entre start y destroy) ───────────────────────────
  // Cada keydown (incluida la autorrepetición del SO) mueve 1 celda.
  const onKeyDown = (e: KeyboardEvent) => {
    if (phase !== "playing") return;
    switch (e.code) {
      case "ArrowLeft":
        move(-1);
        break;
      case "ArrowRight":
        move(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate(board, current);
        break;
      case "Space":
        if (spaceArmed) hardDrop();
        break;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "Space") spaceArmed = true;
  };
  // Al perder el foco se pierde el keyup: se dan por soltadas las teclas
  const releaseKeys = () => {
    spaceArmed = true;
  };

  const addListeners = () => {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseKeys);
    listening = true;
  };
  const removeListeners = () => {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", releaseKeys);
    listening = false;
  };

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  const cellX = (c: number) => BOARD_X + c * BLOCK;
  const cellY = (r: number) => BOARD_Y + r * BLOCK;

  function drawGrid(c: CanvasRenderingContext2D) {
    c.strokeStyle = COLORS.grid;
    c.lineWidth = 0.5;
    c.beginPath();
    for (let col = 1; col < COLS; col++) {
      c.moveTo(cellX(col), BOARD_Y);
      c.lineTo(cellX(col), BOARD_Y + BOARD_H);
    }
    for (let row = 1; row < ROWS; row++) {
      c.moveTo(BOARD_X, cellY(row));
      c.lineTo(BOARD_X + BOARD_W, cellY(row));
    }
    c.stroke();
  }

  function drawBorder(c: CanvasRenderingContext2D) {
    c.save();
    c.strokeStyle = COLORS.border;
    c.shadowColor = COLORS.border;
    c.shadowBlur = GLOW;
    c.lineWidth = 2;
    c.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);
    c.restore();
  }

  function drawShape(
    c: CanvasRenderingContext2D,
    shape: number[][],
    x: number,
    y: number,
    opts: { alpha?: number; glow?: number } = {},
  ) {
    for (let r = 0; r < shape.length; r++)
      for (let col = 0; col < shape[r].length; col++)
        if (shape[r][col] && y + r >= 0)
          drawBlock(c, cellX(x + col), cellY(y + r), shape[r][col], opts);
  }

  function drawPanel(c: CanvasRenderingContext2D) {
    c.save();
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const rows: [string, number, number][] = [
      ["SCORE", score, 70],
      ["LINES", lines, 150],
      ["LEVEL", level, 230],
    ];
    for (const [label, value, y] of rows) {
      c.font = `10px ${pixelFont}`;
      c.fillStyle = COLORS.hudLabel;
      c.shadowBlur = 0;
      c.fillText(label, PANEL_X, y);
      c.font = `18px ${pixelFont}`;
      c.fillStyle = COLORS.hud;
      c.shadowColor = COLORS.hudAccent;
      c.shadowBlur = GLOW / 2;
      c.fillText(String(value), PANEL_X, y + 30);
    }

    // NEXT: preview 4×4 (pieza centrada en la caja), mismo borde izquierdo que los stats
    const box = NEXT_CELLS * BLOCK;
    const boxX = PANEL_X;
    const boxY = 340;
    c.font = `10px ${pixelFont}`;
    c.fillStyle = COLORS.hudLabel;
    c.shadowBlur = 0;
    c.fillText("NEXT", PANEL_X, boxY - 18);
    c.strokeStyle = COLORS.grid;
    c.lineWidth = 1;
    c.strokeRect(boxX - 0.5, boxY - 0.5, box + 1, box + 1);
    c.restore();

    const shape = next.shape;
    const offX = Math.floor((NEXT_CELLS - shape[0].length) / 2);
    const offY = Math.floor((NEXT_CELLS - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let col = 0; col < shape[r].length; col++)
        drawBlock(
          c,
          boxX + (offX + col) * BLOCK,
          boxY + (offY + r) * BLOCK,
          shape[r][col],
        );
  }

  function drawGameOver(c: CanvasRenderingContext2D) {
    c.save();
    c.fillStyle = "rgba(0, 0, 0, 0.6)";
    c.fillRect(0, 0, W, H);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = COLORS.gameOver;
    c.shadowColor = COLORS.gameOver;
    c.shadowBlur = GLOW * 2;
    c.font = `36px ${pixelFont}`;
    c.fillText("GAME OVER", W / 2, H / 2 - 12);
    c.fillStyle = COLORS.hud;
    c.shadowColor = COLORS.hudAccent;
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

    drawGrid(c);

    // Bloques fijados: sin blur
    for (let r = 0; r < ROWS; r++)
      for (let col = 0; col < COLS; col++)
        drawBlock(c, cellX(col), cellY(r), board[r][col]);

    if (phase !== "gameover") {
      drawShape(c, current.shape, current.x, ghostY(board, current), {
        alpha: GHOST_ALPHA,
      });
      drawShape(c, current.shape, current.x, current.y, { glow: GLOW });
    }

    drawBorder(c);
    drawPanel(c);
    if (phase === "gameover") drawGameOver(c);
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

  // Escena inicial (fase "ready"): tablero vacío y primera pieza detrás del overlay
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  // ── API ────────────────────────────────────────────────────────────────────
  const engine: GameEngine = {
    start() {
      if (destroyed || phase !== "ready") return;
      spaceArmed = false;
      dropAccum = 0;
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
      if (phase !== "gameover") {
        phase = "gameover";
        gameOverNotified = true; // FIN: React abre el modal; no se emite onGameOver
      }
      return stats();
    },
    restart() {
      if (destroyed) return;
      initGame();
      phase = "ready";
      spaceArmed = false;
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
