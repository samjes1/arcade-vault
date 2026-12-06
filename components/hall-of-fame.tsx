"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useUser } from "@/components/user-provider";
import { seededScores, type Game, type ScoreRow } from "@/lib/games";

const TOP_CLASS = ["top1", "top2", "top3"];
const fmt = (n: number) => n.toLocaleString("es-ES");

function PodiumSlot({ row, place }: { row: ScoreRow; place: "gold" | "silver" | "bronze" }) {
  const champion = place === "gold";
  return (
    <div className={"podium-slot " + place}>
      {champion && <div className="pixel text-[9px] tracking-[0.18em] text-gold">CAMPEÓN</div>}
      <div className={"rank-num" + (champion ? " mt-1 text-[36px]!" : "")}>
        {String(row.rank).padStart(2, "0")}
      </div>
      <div className="name">{row.name}</div>
      <div className={"score" + (champion ? " text-[20px]!" : "")}>{fmt(row.score)}</div>
      <div className="date">{row.date}</div>
    </div>
  );
}

export function HallOfFame({ games }: { games: Game[] }) {
  const { user } = useUser();
  const [tab, setTab] = useState(games[0].id);
  const rows = useMemo(() => seededScores(tab.length * 23 + 7, 12), [tab]);
  const game = games.find((g) => g.id === tab)!;
  const youRank = Math.floor(8 + (tab.length % 4));
  const youScore = (rows[5]?.score ?? 12399) - 2400;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button key={g.id} className={"chip" + (tab === g.id ? " active" : "")} onClick={() => setTab(g.id)}>
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={rows[1]} place="silver" />
        <PodiumSlot row={rows[0]} place="gold" />
        <PodiumSlot row={rows[2]} place="bronze" />
      </div>

      {/* key={tab}: remonta la tabla para repetir la animación rise al cambiar de juego */}
      <div className="hall-table" key={tab}>
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div key={r.name + i} className={"tr " + (TOP_CLASS[i] ?? "")} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              <div className="rk text-yellow!">#{String(youRank).padStart(2, "0")}</div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">{fmt(youScore)}</div>
              <div className="dt">11/05/2026</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
