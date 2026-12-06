"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import type { Game } from "@/lib/games";

const BTN_COLOR: Record<Game["color"], string> = {
  cyan: "",
  green: "",
  magenta: "magenta",
  yellow: "yellow",
};

/** `best`: mejor marca real del juego (SPEC 07); `undefined` → `—`. */
export function GameCard({ game, best }: { game: Game; best?: number }) {
  const router = useRouter();
  const tiltRef = useRef<HTMLDivElement>(null);
  const href = `/juegos/${game.id}`;

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };

  const onLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  return (
    <div
      ref={tiltRef}
      className="card"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onMouseEnter={() => router.prefetch(href)}
      onClick={() => router.push(href)}
    >
      <div className="cover">
        <div className={"cover-bg " + game.cover} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{best !== undefined ? best.toLocaleString("es-ES") : "—"}</b>
          </div>
          <button
            className={"btn " + BTN_COLOR[game.color]}
            onClick={(e) => {
              e.stopPropagation();
              router.push(href);
            }}
          >
            JUGAR
          </button>
        </div>
      </div>
    </div>
  );
}
