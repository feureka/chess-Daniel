import { useEffect, useState } from 'react';
import type { GameMeta, PositionsMap } from '../types/chess';

export interface ChessDatabaseState {
  positions: PositionsMap;
  games: GameMeta[];
  bootReady: boolean;
  fullReady: boolean;
  error: string | null;
}

export function normalizeFen(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

export function useChessDatabase(): ChessDatabaseState {
  const [positions, setPositions] = useState<PositionsMap>({});
  const [games, setGames] = useState<GameMeta[]>([]);
  const [bootReady, setBootReady] = useState(false);
  const [fullReady, setFullReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        // Phase 1: Instant boot openings (~78KB) so board & arrows work immediately
        const bootRes = await fetch(`${import.meta.env.BASE_URL}data/openings_boot.json`);
        if (bootRes.ok) {
          const bootData: PositionsMap = await bootRes.json();
          if (!cancelled) {
            setPositions((prev) => ({ ...bootData, ...prev }));
            setBootReady(true);
          }
        }

        // Phase 2: Load full positions index & games metadata in parallel
        const [posRes, gamesRes] = await Promise.all([
          fetch(`${import.meta.env.BASE_URL}data/positions_index.json`),
          fetch(`${import.meta.env.BASE_URL}data/games_meta.json`),
        ]);

        if (!posRes.ok || !gamesRes.ok) {
          throw new Error('Failed to load full chess database');
        }

        const [fullPos, gamesData]: [PositionsMap, GameMeta[]] = await Promise.all([
          posRes.json(),
          gamesRes.json(),
        ]);

        if (!cancelled) {
          setPositions(fullPos);
          setGames(gamesData);
          setBootReady(true);
          setFullReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unknown loading error');
          setBootReady(true);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { positions, games, bootReady, fullReady, error };
}
