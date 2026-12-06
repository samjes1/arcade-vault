import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getGame, getGames } from "@/lib/catalog";
import { getGameStat, getLeaderboard } from "@/lib/scores";

// Navegación bloqueante permitida (como en /jugar): `notFound()` fuera de <Suspense>
// mantiene el 404 real para ids inexistentes.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

const TOP_CLASS = ["top1", "top2", "top3"];

export default async function GameDetailPage({
  params,
}: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover} />
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <Suspense fallback={<StatValues plays="—" best="—" />}>
              <GameStatValues id={game.id} />
            </Suspense>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/biblioteca" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          <Suspense fallback={<LeaderboardMessage text="CARGANDO…" />}>
            <LeaderboardRows id={game.id} />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}

// ── Datos de puntajes (SPEC 07) ───────────────────────────────────────────────
// Si Supabase falla, lib/scores cachea `null` pocos segundos: esa caché corta queda
// fuera del prerender, de ahí los <Suspense>.

async function GameStatValues({ id }: { id: string }) {
  const s = await getGameStat(id);
  if (s === null) return <StatValues plays="—" best="—" />;
  return (
    <StatValues
      plays={(s?.plays ?? 0).toLocaleString("es-ES")}
      best={s ? s.best.toLocaleString("es-ES") : "—"}
    />
  );
}

function StatValues({ plays, best }: { plays: string; best: string }) {
  return (
    <>
      <div>
        <div className="l">Partidas</div>
        <div className="v">{plays}</div>
      </div>
      <div>
        <div className="l">Mejor global</div>
        <div className="v text-magenta [text-shadow:0_0_6px_rgba(255,0,110,0.5)]">
          {best}
        </div>
      </div>
    </>
  );
}

async function LeaderboardRows({ id }: { id: string }) {
  const rows = await getLeaderboard(id, 10);
  if (!rows) return <LeaderboardMessage text="RANKING NO DISPONIBLE" />;
  if (rows.length === 0)
    return <LeaderboardMessage text="SIN PUNTAJES TODAVÍA" />;
  return rows.map((r, i) => (
    <div key={r.name} className={"lb-row " + (TOP_CLASS[i] ?? "")}>
      <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
      <div className="pl">
        {r.name}
        <div className="text-[10px] tracking-[0.1em] text-ink-faint">
          {r.date}
        </div>
      </div>
      <div className="sc">{r.score.toLocaleString("es-ES")}</div>
    </div>
  ));
}

function LeaderboardMessage({ text }: { text: string }) {
  return (
    <div className="mono py-8 text-center text-[11px] tracking-[0.16em] text-ink-dim">
      ▸ {text}
    </div>
  );
}
