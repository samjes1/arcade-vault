"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type {
  GameEngine,
  GameEngineFactory,
  GameStats,
} from "@/lib/games/types";

/** Control del engine expuesto al reproductor vía ref. */
export type GameCanvasHandle = Pick<
  GameEngine,
  "start" | "pause" | "resume" | "end" | "restart"
>;

interface GameCanvasProps {
  factory: GameEngineFactory;
  onStats: (s: GameStats) => void;
  onGameOver: (s: GameStats) => void;
  ref?: Ref<GameCanvasHandle>;
}

const FALLBACK_STATS: GameStats = { score: 0, lives: 0, level: 1 };

/**
 * Canvas de juego real (SPEC 05). Ocupa todo `.crt-screen` (4:3); resolución lógica 800×600
 * escalada por el engine según `canvas.width`. Backing store = tamaño CSS × devicePixelRatio.
 */
export function GameCanvas({
  factory,
  onStats,
  onGameOver,
  ref,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Callbacks en refs: cambiar de función no recrea el engine
  const onStatsRef = useRef(onStats);
  const onGameOverRef = useRef(onGameOver);
  useEffect(() => {
    onStatsRef.current = onStats;
    onGameOverRef.current = onGameOver;
  });

  // Tamaño del backing store (nitidez con DPR)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(width * dpr));
      const h = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // Ciclo de vida del engine (idempotente ante el doble montaje de Strict Mode)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = factory(canvas, {
      onStats: (s) => onStatsRef.current(s),
      onGameOver: (s) => onGameOverRef.current(s),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [factory]);

  useImperativeHandle(
    ref,
    () => ({
      start: () => engineRef.current?.start(),
      pause: () => engineRef.current?.pause(),
      resume: () => engineRef.current?.resume(),
      end: () => engineRef.current?.end() ?? FALLBACK_STATS,
      restart: () => engineRef.current?.restart(),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 block h-full w-full"
      aria-label="Pantalla de juego"
    />
  );
}
