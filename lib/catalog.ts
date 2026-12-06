// Catálogo de juegos (solo servidor): lee la tabla `games` de Supabase con caché
// y cae a datos estáticos si Supabase no está configurado o falla.
import { cacheLife, cacheTag } from "next/cache";
import { FALLBACK_GAMES, type AccentColor, type Category, type Game } from "@/lib/games";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

const CATEGORIES: readonly Category[] = [
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
  "VERSUS",
];
const COLORS: readonly AccentColor[] = ["cyan", "magenta", "yellow", "green"];

function isCategory(v: string): v is Category {
  return (CATEGORIES as readonly string[]).includes(v);
}

function isColor(v: string): v is AccentColor {
  return (COLORS as readonly string[]).includes(v);
}

function toGame(row: Tables<"games">): Game | null {
  if (!isCategory(row.cat) || !isColor(row.color)) {
    console.error(
      `[catalog] fila inválida en games: ${row.id} (cat=${row.cat}, color=${row.color})`,
    );
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat,
    cover: row.cover,
    color: row.color,
  };
}

export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");

  const supabase = createPublicClient();
  if (!supabase) {
    cacheLife("minutes");
    return FALLBACK_GAMES;
  }

  const { data, error } = await supabase
    .from("games")
    .select("*")
    .order("sort_order");
  const games = (data ?? [])
    .map(toGame)
    .filter((g): g is Game => g !== null);

  if (error || games.length === 0) {
    console.error(
      "[catalog] no se pudo leer games; usando catálogo estático",
      error?.message ?? "0 filas",
    );
    cacheLife("minutes");
    return FALLBACK_GAMES;
  }

  cacheLife("hours");
  return games;
}

export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((g) => g.id === id);
}
