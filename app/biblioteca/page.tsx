import { Suspense } from "react";
import { Library } from "@/components/library";
import { getGames } from "@/lib/catalog";
import type { Game } from "@/lib/games";
import { getGameStats } from "@/lib/scores";

export default async function BibliotecaPage() {
  const games = await getGames();
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>
      {/* Si Supabase falla, stats `null` se cachea pocos segundos (fuera del prerender) */}
      <Suspense fallback={<Library games={games} stats={null} />}>
        <LibraryWithStats games={games} />
      </Suspense>
    </div>
  );
}

async function LibraryWithStats({ games }: { games: Game[] }) {
  const stats = await getGameStats();
  return <Library games={games} stats={stats} />;
}
