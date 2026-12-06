import { Suspense } from "react";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/catalog";
import { getAllLeaderboards } from "@/lib/scores";

// Top 12 de todos los juegos precargado en servidor; los tabs cambian en cliente (SPEC 07).
export default async function SalonPage() {
  const games = await getGames();
  return (
    // Si Supabase falla, el `null` se cachea pocos segundos y queda fuera del prerender
    <Suspense fallback={<HallOfFame games={games} boards={undefined} />}>
      <SalonWithScores games={games} />
    </Suspense>
  );
}

async function SalonWithScores({
  games,
}: {
  games: Awaited<ReturnType<typeof getGames>>;
}) {
  const boards = await getAllLeaderboards(
    games.map((g) => g.id),
    12,
  );
  return <HallOfFame games={games} boards={boards} />;
}
