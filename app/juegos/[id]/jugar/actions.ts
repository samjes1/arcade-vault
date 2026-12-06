"use server";

import { updateTag } from "next/cache";
import { getEngine } from "@/lib/games/registry";
import { scoresTag } from "@/lib/scores";
import { createPublicClient } from "@/lib/supabase/public";

export type SaveScoreResult =
  | { ok: true }
  | {
      ok: false;
      error: "invalid" | "not_playable" | "not_configured" | "db_error";
    };

// Igual que el CHECK de public.scores
const NAME_RE = /^[A-Z0-9 _-]{1,12}$/;
const MAX_SCORE = 9_999_999;

/** Guarda un puntaje de un juego con engine (SPEC 07) e invalida su ranking. */
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult> {
  const gameId = typeof input?.gameId === "string" ? input.gameId : "";
  const name =
    typeof input?.name === "string" ? input.name.trim().toUpperCase() : "";
  const score = input?.score;

  if (
    !NAME_RE.test(name) ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  )
    return { ok: false, error: "invalid" };

  if (!getEngine(gameId)) return { ok: false, error: "not_playable" };

  const supabase = createPublicClient();
  if (!supabase) return { ok: false, error: "not_configured" };

  const { error } = await supabase
    .from("scores")
    .insert({ game_id: gameId, name, score });
  if (error) {
    console.error("[scores] no se pudo guardar el puntaje:", error.message);
    return { ok: false, error: "db_error" };
  }

  updateTag(scoresTag(gameId));
  return { ok: true };
}
