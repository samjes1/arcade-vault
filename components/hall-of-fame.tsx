"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useUser } from "@/components/user-provider";
import { formatScoreDate, type Game, type ScoreRow } from "@/lib/games";
import { createClient } from "@/lib/supabase/client";

const TOP_CLASS = ["top1", "top2", "top3"];
const fmt = (n: number) => n.toLocaleString("es-ES");

/** `undefined` = cargando; `null` = ranking no disponible; `[]` = sin puntajes. */
type Boards = Record<string, ScoreRow[]> | null | undefined;

interface PlayerBest {
  key: string; // `${gameId}|${name}`: descarta resultados de otro tab/usuario
  row: ScoreRow | null;
}

function PodiumSlot({
  row,
  place,
}: {
  row?: ScoreRow;
  place: "gold" | "silver" | "bronze";
}) {
  const champion = place === "gold";
  return (
    <div className={"podium-slot " + place}>
      {champion && (
        <div className="pixel text-[9px] tracking-[0.18em] text-gold">
          CAMPEÓN
        </div>
      )}
      <div className={"rank-num" + (champion ? " mt-1 text-[36px]!" : "")}>
        {row ? String(row.rank).padStart(2, "0") : "—"}
      </div>
      <div className="name">{row?.name ?? "—"}</div>
      <div className={"score" + (champion ? " text-[20px]!" : "")}>
        {row ? fmt(row.score) : "—"}
      </div>
      <div className="date">{row?.date ?? "—"}</div>
    </div>
  );
}

/** "TU MEJOR MARCA": RPC `player_best` desde el navegador (SPEC 07). */
function usePlayerBest(gameId: string, name: string | undefined) {
  const [best, setBest] = useState<PlayerBest | null>(null);
  const key = name ? `${gameId}|${name}` : null;

  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    const k = `${gameId}|${name}`;
    (async () => {
      let row: ScoreRow | null = null;
      try {
        const { data, error } = await createClient().rpc("player_best", {
          p_game_id: gameId,
          p_name: name,
        });
        const r = !error ? data?.[0] : undefined;
        if (r)
          row = {
            rank: r.rank,
            name,
            score: r.score,
            date: formatScoreDate(r.created_at),
          };
      } catch {
        // Sin env vars o red caída → fila oculta
      }
      if (!cancelled) setBest({ key: k, row });
    })();
    return () => {
      cancelled = true;
    };
  }, [gameId, name]);

  return best && best.key === key ? best.row : null;
}

export function HallOfFame({
  games,
  boards,
}: {
  games: Game[];
  boards: Boards;
}) {
  const { user } = useUser();
  const [tab, setTab] = useState(games[0].id);
  const game = games.find((g) => g.id === tab)!;
  const rows = boards?.[tab] ?? [];
  const mine = usePlayerBest(tab, user?.name);

  const message =
    boards === undefined
      ? "CARGANDO…"
      : boards === null
        ? "RANKING NO DISPONIBLE"
        : rows.length === 0
          ? "SIN PUNTAJES TODAVÍA"
          : null;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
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
        {message && (
          <div className="mono py-8 text-center text-[11px] tracking-[0.16em] text-ink-dim">
            ▸ {message}
          </div>
        )}
        {rows.map((r, i) => (
          <div
            key={r.name}
            className={"tr " + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {mine && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow!">
                #{String(mine.rank).padStart(2, "0")}
              </div>
              <div className="pl text-yellow!">{mine.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">
                {fmt(mine.score)}
              </div>
              <div className="dt">{mine.date}</div>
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
