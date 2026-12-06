// Engine de ASTEROIDS (SPEC 05). Port de game.js sin globals: todo el estado vive en el closure.

import type { GameEngine, GameEngineFactory, GameStats } from "../types";
import {
  COLORS,
  GAME_OVER_DELAY,
  GLOW,
  H,
  MAX_DT,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  SAFE_DIST,
  SHIP_HIT_FUDGE,
  START_ASTEROIDS,
  START_LIVES,
  W,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Particle,
  PowerUp,
  Ship,
  dist,
  rand,
} from "./entities";

type Phase = "ready" | "playing" | "dead" | "paused" | "gameover";

const DEAD_TIME = 2; // s entre vidas (original)

export const createAsteroidsGame: GameEngineFactory = (canvas, callbacks) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let phase: Phase = "ready";
  let pausedFrom: Phase = "playing";
  let deadTimer = 0;
  let gameOverTimer = 0;
  let gameOverNotified = false;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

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

  // ── Input (listeners solo entre start y destroy) ───────────────────────────
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};

  const onKeyDown = (e: KeyboardEvent) => {
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };
  const clearKeys = () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    for (const k of Object.keys(justPressed)) justPressed[k] = false;
  };
  const pressed = (code: string) => {
    const val = justPressed[code];
    justPressed[code] = false;
    return !!val;
  };

  const addListeners = () => {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    listening = true;
  };
  const removeListeners = () => {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", clearKeys);
    listening = false;
  };

  // ── Stats → React ──────────────────────────────────────────────────────────
  const stats = (): GameStats => ({ score, lives, level });
  const emitStats = () => {
    const s = stats();
    if (
      lastStats &&
      lastStats.score === s.score &&
      lastStats.lives === s.lives &&
      lastStats.level === s.level
    )
      return;
    lastStats = s;
    callbacks.onStats(s);
  };

  // ── Lógica de partida ──────────────────────────────────────────────────────
  function spawnAsteroids(count: number) {
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = START_LIVES;
    level = 1;
    deadTimer = 0;
    gameOverTimer = 0;
    gameOverNotified = false;
    spawnAsteroids(START_ASTEROIDS);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, color: string, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
  }

  function killShip() {
    explode(ship.x, ship.y, COLORS.ship, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      phase = "gameover";
      gameOverTimer = GAME_OVER_DELAY;
    } else {
      phase = "dead";
      deadTimer = DEAD_TIME;
    }
  }

  const updateParticles = (dt: number) => {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  };

  function update(dt: number) {
    if (phase === "ready" || phase === "paused") return;

    if (phase === "gameover") {
      updateParticles(dt);
      if (!gameOverNotified) {
        gameOverTimer -= dt;
        if (gameOverTimer <= 0) {
          gameOverNotified = true;
          callbacks.onGameOver(stats());
        }
      }
      return;
    }

    if (phase === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        phase = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) bullets.push(...ship.tryShoot());

    ship.update(dt, {
      left: !!keys.ArrowLeft,
      right: !!keys.ArrowRight,
      thrust: !!keys.ArrowUp,
    });
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    // Nave vs power-up
    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, COLORS.asteroid, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * SHIP_HIT_FUDGE) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (phase === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  function drawLifeIcon(c: CanvasRenderingContext2D, x: number, y: number) {
    c.save();
    c.translate(x, y);
    c.rotate(-Math.PI / 2);
    c.strokeStyle = COLORS.ship;
    c.shadowColor = COLORS.ship;
    c.shadowBlur = GLOW / 2;
    c.lineWidth = 1.2;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(9, 0);
    c.lineTo(-6, -5);
    c.lineTo(-3, 0);
    c.lineTo(-6, 5);
    c.closePath();
    c.stroke();
    c.restore();
  }

  function drawHUD(c: CanvasRenderingContext2D) {
    c.save();
    c.font = `12px ${pixelFont}`;
    c.textBaseline = "alphabetic";
    c.fillStyle = COLORS.hud;
    c.shadowColor = COLORS.hudAccent;
    c.shadowBlur = GLOW / 2;

    c.textAlign = "left";
    c.fillText(`SCORE  ${score}`, 14, 28);

    c.textAlign = "center";
    c.fillText(`NIVEL ${level}`, W / 2, 28);

    for (let i = 0; i < lives; i++) drawLifeIcon(c, W - 16 - i * 22, 22);

    if (ship.tripleShot > 0) {
      c.textAlign = "left";
      c.fillStyle = COLORS.powerUp;
      c.shadowColor = COLORS.powerUp;
      c.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 50);
    }
    c.restore();
  }

  function drawGameOver(c: CanvasRenderingContext2D) {
    c.save();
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
    // Escala lógica 800×600 → backing store (CSS + DPR los fija GameCanvas)
    const sx = canvas.width / W;
    const sy = canvas.height / H;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(sx, 0, 0, sy, 0, 0);

    const now = performance.now();
    particles.forEach((p) => p.draw(c));
    asteroids.forEach((a) => a.draw(c));
    powerUps.forEach((p) => p.draw(c, now));
    bullets.forEach((b) => b.draw(c));
    if (phase !== "gameover") ship.draw(c);

    drawHUD(c);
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

  // Escena inicial (fase "ready"): asteroides quietos detrás del overlay de inicio
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  // ── API ────────────────────────────────────────────────────────────────────
  const engine: GameEngine = {
    start() {
      if (destroyed || phase !== "ready") return;
      clearKeys();
      addListeners();
      phase = "playing";
    },
    pause() {
      if (phase !== "playing" && phase !== "dead") return;
      pausedFrom = phase;
      phase = "paused";
      clearKeys();
    },
    resume() {
      if (phase !== "paused") return;
      clearKeys();
      lastTime = null;
      phase = pausedFrom;
    },
    end() {
      if (phase !== "gameover") {
        phase = "gameover";
        gameOverNotified = true; // FIN: React abre el modal; no se emite onGameOver
      }
      clearKeys();
      return stats();
    },
    restart() {
      if (destroyed) return;
      initGame();
      clearKeys();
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
