"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { GameCanvas, type GameCanvasHandle } from "@/components/game-canvas";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import { getEngine } from "@/lib/games/registry";
import type { GameEngineFactory, GameStats } from "@/lib/games/types";

interface Run {
  score: number;
  lives: number;
  level: number;
}

const INITIAL_RUN: Run = { score: 0, lives: 3, level: 1 };

// Sin teclado: pantalla estrecha (mismo corte que el nav) o puntero táctil
const NO_KEYBOARD_QUERY = "(max-width: 839px), (pointer: coarse)";
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);

function subscribeNoKeyboard(cb: () => void) {
  const mq = window.matchMedia(NO_KEYBOARD_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** true si el dispositivo no tiene teclado utilizable. En SSR, false. */
function useNoKeyboard() {
  return useSyncExternalStore(
    subscribeNoKeyboard,
    () => window.matchMedia(NO_KEYBOARD_QUERY).matches,
    () => false,
  );
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);

/** Reproductor: juego real si hay engine registrado (SPEC 05); si no, arena falsa (SPEC 01). */
export function GamePlayer({ game }: { game: Game }) {
  const factory = getEngine(game.id);
  return factory ? (
    <RealPlayer game={game} factory={factory} />
  ) : (
    <MockPlayer game={game} />
  );
}

// ── Juego real ────────────────────────────────────────────────────────────────

function RealPlayer({
  game,
  factory,
}: {
  game: Game;
  factory: GameEngineFactory;
}) {
  const { user, saveScore } = useUser();
  const canvasRef = useRef<GameCanvasHandle>(null);
  const lastStatsRef = useRef<GameStats | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [customName, setCustomName] = useState<string | null>(null);
  const name = customName ?? user?.name ?? "INVITADO";
  const noKeyboard = useNoKeyboard();

  const onStats = useCallback((s: GameStats) => {
    lastStatsRef.current = s;
  }, []);

  const onGameOver = useCallback((s: GameStats) => {
    setFinalScore(s.score);
    setPaused(false);
    setOver(true);
  }, []);

  const start = useCallback(() => {
    canvasRef.current?.start();
    setStarted(true);
  }, []);

  const togglePause = useCallback(() => {
    if (!started || over) return;
    if (paused) canvasRef.current?.resume();
    else canvasRef.current?.pause();
    setPaused(!paused);
  }, [started, over, paused]);

  // Teclado de plataforma: Espacio arranca, P/Esc pausan, flechas/Espacio sin scroll
  useEffect(() => {
    if (noKeyboard) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space" && !started && !over) start();
      else if (e.code === "KeyP" || e.code === "Escape") togglePause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noKeyboard, started, over, start, togglePause]);

  // Pestaña oculta → pausa automática
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && started && !over && !paused) togglePause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [started, over, paused, togglePause]);

  const end = () => {
    const s = canvasRef.current?.end();
    setFinalScore(s?.score ?? lastStatsRef.current?.score ?? 0);
    setPaused(false);
    setOver(true);
  };

  const restart = () => {
    canvasRef.current?.restart();
    setStarted(false);
    setPaused(false);
    setOver(false);
    setSaved(false);
  };

  const onSave = () => {
    saveScore({ game: game.id, score: finalScore, name });
    setSaved(true);
  };

  return (
    <div className="av-player fade-in">
      <PlayerHud
        name={name}
        paused={paused}
        onTogglePause={togglePause}
        onEnd={end}
        gameId={game.id}
      />

      <CrtFrame title={game.title}>
        <GameCanvas
          ref={canvasRef}
          factory={factory}
          onStats={onStats}
          onGameOver={onGameOver}
        />
        {noKeyboard && !over && (
          <div className="crt-content z-[5] bg-black/70">
            <div className="px-6">
              <div className="pixel neon-magenta text-[16px] leading-relaxed">
                REQUIERE TECLADO
              </div>
              <div className="mono mt-4 text-[11px] tracking-[0.16em] text-ink-dim">
                JUEGA DESDE UN ORDENADOR CON TECLADO
              </div>
            </div>
          </div>
        )}
        {!noKeyboard && !started && !over && (
          <button
            type="button"
            onClick={start}
            className="crt-content z-[5] cursor-pointer bg-black/50 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-cyan"
            aria-label="Empezar partida"
          >
            <div>
              <div className="pixel neon-cyan text-[18px] leading-relaxed">
                PULSA ESPACIO PARA EMPEZAR
              </div>
              <div className="mono mt-4 text-[11px] tracking-[0.16em] text-ink-dim">
                ← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR
              </div>
            </div>
          </button>
        )}
        {paused && (
          <PauseOverlay hint="PULSA P, ESC O REANUDAR PARA CONTINUAR" />
        )}
      </CrtFrame>

      {over && (
        <GameOverModal
          score={finalScore}
          name={name}
          saved={saved}
          onNameChange={setCustomName}
          onSave={onSave}
          onRestart={restart}
        />
      )}
    </div>
  );
}

// ── Arena falsa (SPEC 01, sin cambios de comportamiento) ──────────────────────

function MockPlayer({ game }: { game: Game }) {
  const { user, saveScore } = useUser();
  const [run, setRun] = useState<Run>(INITIAL_RUN);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  // null = el jugador no editó sus iniciales → usar el usuario (hidratado tras montar) o INVITADO
  const [customName, setCustomName] = useState<string | null>(null);
  const name = customName ?? user?.name ?? "INVITADO";

  // ticker de puntuación falsa (solo en cliente)
  useEffect(() => {
    if (over || paused) return;
    const t = setInterval(() => {
      setRun((r) => {
        const score = r.score + Math.floor(10 + Math.random() * 90);
        const level = score % 2500 < 100 ? r.level + 1 : r.level;
        return { ...r, score, level };
      });
    }, 220);
    return () => clearInterval(t);
  }, [over, paused]);

  const restart = () => {
    setRun(INITIAL_RUN);
    setPaused(false);
    setOver(false);
    setSaved(false);
  };

  const onSave = () => {
    saveScore({ game: game.id, score: run.score, name });
    setSaved(true);
  };

  return (
    <div className="av-player fade-in">
      <PlayerHud
        name={name}
        run={run}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onEnd={() => setOver(true)}
        gameId={game.id}
      />

      <CrtFrame title={game.title}>
        <div className="game-arena">
          <div className="grid-floor" />
          <div className="enemy e1" />
          <div className="enemy e2" />
          <div className="enemy e3" />
          <div className="player-ship" />
        </div>
        {paused && <PauseOverlay />}
      </CrtFrame>

      {over && (
        <GameOverModal
          score={run.score}
          name={name}
          saved={saved}
          onNameChange={setCustomName}
          onSave={onSave}
          onRestart={restart}
        />
      )}
    </div>
  );
}

// ── Piezas compartidas ────────────────────────────────────────────────────────

function PlayerHud({
  name,
  run,
  paused,
  onTogglePause,
  onEnd,
  gameId,
}: {
  name: string;
  /** Sin `run` (juego real) solo se muestra Jugador: el HUD lo dibuja el canvas. */
  run?: Run;
  paused: boolean;
  onTogglePause: () => void;
  onEnd: () => void;
  gameId: string;
}) {
  return (
    <div className="player-hud">
      <div className="flex flex-wrap gap-6">
        <div className="hud-stat">
          <div className="l">Jugador</div>
          <div className="v text-ink!">{name}</div>
        </div>
        {run && (
          <>
            <div className="hud-stat">
              <div className="l">Puntuación</div>
              <div className="v">{run.score.toLocaleString("es-ES")}</div>
            </div>
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(run.lives).trim() || "—"}</div>
            </div>
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">{String(run.level).padStart(2, "0")}</div>
            </div>
          </>
        )}
      </div>
      <div className="hud-actions">
        <button className="btn yellow" onClick={onTogglePause}>
          {paused ? "REANUDAR" : "PAUSA"}
        </button>
        <button className="btn magenta" onClick={onEnd}>
          FIN
        </button>
        <Link href={`/juegos/${gameId}`} className="btn ghost">
          SALIR
        </Link>
      </div>
    </div>
  );
}

function CrtFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="crt">
      <div className="crt-screen">{children}</div>
      <div className="crt-bottom">
        <span className="led">SEÑAL OK</span>
        <span>{title} · CRT-83 · 60 HZ</span>
        <span>CARGA · 1MB</span>
      </div>
    </div>
  );
}

function PauseOverlay({
  hint = "PULSA REANUDAR PARA CONTINUAR",
}: {
  hint?: string;
}) {
  return (
    <div className="crt-content z-[5] bg-black/60">
      <div>
        <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
        <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
          {hint}
        </div>
      </div>
    </div>
  );
}

function GameOverModal({
  score,
  name,
  saved,
  onNameChange,
  onSave,
  onRestart,
}: {
  score: number;
  name: string;
  saved: boolean;
  onNameChange: (n: string) => void;
  onSave: () => void;
  onRestart: () => void;
}) {
  return (
    <div className="modal-bd">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
      >
        <h2 id="game-over-title">FIN DEL JUEGO</h2>
        <div className="final-label">PUNTUACIÓN FINAL</div>
        <div className="final">{score.toLocaleString("es-ES")}</div>
        {!saved ? (
          <div className="input-row">
            <input
              value={name}
              onChange={(e) =>
                onNameChange(e.target.value.toUpperCase().slice(0, 10))
              }
              placeholder="TUS INICIALES"
              aria-label="Tus iniciales"
            />
            <button className="btn yellow" onClick={onSave}>
              GUARDAR PUNTUACIÓN
            </button>
          </div>
        ) : (
          <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
        )}
        <div className="actions">
          <button className="btn" onClick={onRestart}>
            JUGAR DE NUEVO
          </button>
          <Link href="/biblioteca" className="btn magenta">
            VOLVER AL VAULT
          </Link>
        </div>
      </div>
    </div>
  );
}
