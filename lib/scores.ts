// Puntajes y leaderboard (solo servidor, SPEC 07): lee las vistas de Supabase con caché
// etiquetada por juego (`scores:<id>`). `null` = ranking no disponible; `[]` = sin puntajes.
import { cacheLife, cacheTag } from "next/cache";
import { getGames } from "@/lib/catalog";
import { formatScoreDate, type ScoreRow } from "@/lib/games";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

export interface GameStat {
  best: number;
  plays: number;
}

export const scoresTag = (gameId: string) => `scores:${gameId}`;

type BestRow = Tables<"leaderboard_best">;

function toScoreRow(row: BestRow): ScoreRow | null {
  if (
    row.rank === null ||
    row.name === null ||
    row.score === null ||
    row.created_at === null
  )
    return null;
  return {
    rank: row.rank,
    name: row.name,
    score: row.score,
    date: formatScoreDate(row.created_at),
  };
}

/** Sin env → null sin log; error → null con log. Ambos se reintentan pronto. */
function unavailable(scope: string, message?: string): null {
  if (message) console.error(`[scores] ${scope}:`, message);
  cacheLife("seconds");
  return null;
}

export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[] | null> {
  "use cache";
  cacheTag(scoresTag(gameId));

  const supabase = createPublicClient();
  if (!supabase) return unavailable("getLeaderboard");

  const { data, error } = await supabase
    .from("leaderboard_best")
    .select("*")
    .eq("game_id", gameId)
    .lte("rank", limit)
    .order("rank");
  if (error) return unavailable("getLeaderboard", error.message);

  cacheLife("minutes");
  return data.map(toScoreRow).filter((r): r is ScoreRow => r !== null);
}

export async function getAllLeaderboards(
  gameIds: string[],
  limit: number,
): Promise<Record<string, ScoreRow[]> | null> {
  "use cache";
  cacheTag(...gameIds.map(scoresTag));

  const supabase = createPublicClient();
  if (!supabase) return unavailable("getAllLeaderboards");

  const { data, error } = await supabase
    .from("leaderboard_best")
    .select("*")
    .in("game_id", gameIds)
    .lte("rank", limit)
    .order("game_id")
    .order("rank");
  if (error) return unavailable("getAllLeaderboards", error.message);

  const boards: Record<string, ScoreRow[]> = Object.fromEntries(
    gameIds.map((id) => [id, []]),
  );
  for (const row of data) {
    const r = toScoreRow(row);
    if (r && row.game_id && boards[row.game_id]) boards[row.game_id].push(r);
  }

  cacheLife("minutes");
  return boards;
}

/**
 * Stats de un juego para Detalle. `undefined` = sin puntajes; `null` = no disponible.
 * Clave por juego: una caché corta (rama `null`) compartida por las 8 páginas
 * `/juegos/[id]` provocaba "Unexpected cache miss" al prerenderizar.
 */
export async function getGameStat(
  gameId: string,
): Promise<GameStat | undefined | null> {
  "use cache";
  cacheTag(scoresTag(gameId));

  const supabase = createPublicClient();
  if (!supabase) return unavailable("getGameStat");

  const { data, error } = await supabase
    .from("game_stats")
    .select("*")
    .eq("game_id", gameId)
    .maybeSingle();
  if (error) return unavailable("getGameStat", error.message);

  cacheLife("minutes");
  return data && data.best !== null && data.plays !== null
    ? { best: data.best, plays: data.plays }
    : undefined;
}

export async function getGameStats(): Promise<Record<string, GameStat> | null> {
  "use cache";
  const games = await getGames();
  cacheTag(...games.map((g) => scoresTag(g.id)));

  const supabase = createPublicClient();
  if (!supabase) return unavailable("getGameStats");

  const { data, error } = await supabase.from("game_stats").select("*");
  if (error) return unavailable("getGameStats", error.message);

  const stats: Record<string, GameStat> = {};
  for (const row of data) {
    if (row.game_id && row.best !== null && row.plays !== null)
      stats[row.game_id] = { best: row.best, plays: row.plays };
  }

  cacheLife("minutes");
  return stats;
}
