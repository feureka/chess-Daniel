import React, { useEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import type { DrawShape } from 'chessground/draw';
import { Chess } from 'chess.js';

export type BoardTheme = 'blue' | 'green' | 'wood';

export type ArrowBrush =
  | 'greenStrong'
  | 'greenMid'
  | 'greenLight'
  | 'yellowStrong'
  | 'yellowLight'
  | 'blue';

export interface BoardArrow {
  from: Key;
  to: Key;
  brush: ArrowBrush;
}

interface ChessBoardPanelProps {
  fen: string;
  orientation: 'white' | 'black';
  theme: BoardTheme;
  lastMove?: [Key, Key];
  arrows: BoardArrow[];
  onMove: (from: Key, to: Key) => void;
}

function getLegalDests(fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    for (const m of moves) {
      const from = m.from as Key;
      const to = m.to as Key;
      const existing = dests.get(from);
      if (existing) {
        existing.push(to);
      } else {
        dests.set(from, [to]);
      }
    }
  } catch {
    // ignore invalid fen
  }
  return dests;
}

export const ChessBoardPanel: React.FC<ChessBoardPanelProps> = ({
  fen,
  orientation,
  theme,
  lastMove,
  arrows,
  onMove,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<Api | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!containerRef.current) return;

    const chess = new Chess(fen);
    const turnColor = chess.turn() === 'w' ? 'white' : 'black';

    const api = Chessground(containerRef.current, {
      fen,
      orientation,
      turnColor,
      lastMove,
      movable: {
        free: false,
        color: turnColor,
        dests: getLegalDests(fen),
        showDests: true,
        events: {
          after: (orig, dest) => {
            onMoveRef.current(orig, dest);
          },
        },
      },
      draggable: {
        enabled: true,
        showGhost: true,
      },
      selectable: {
        enabled: true,
      },
      highlight: {
        lastMove: true,
        check: true,
      },
      drawable: {
        enabled: true,
        visible: true,
        defaultSnapToValidMove: true,
        eraseOnClick: true,
        brushes: {
          greenStrong: { key: 'gs', color: '#16a34a', opacity: 0.9, lineWidth: 12 },
          greenMid: { key: 'gm', color: '#16a34a', opacity: 0.72, lineWidth: 8 },
          greenLight: { key: 'gl', color: '#16a34a', opacity: 0.52, lineWidth: 5 },
          yellowStrong: { key: 'ys', color: '#f59e0b', opacity: 0.85, lineWidth: 10 },
          yellowLight: { key: 'yl', color: '#f59e0b', opacity: 0.6, lineWidth: 6 },
          blue: { key: 'b', color: '#2563eb', opacity: 0.88, lineWidth: 10 },
          green: { key: 'g', color: '#16a34a', opacity: 0.85, lineWidth: 10 },
          red: { key: 'r', color: '#dc2626', opacity: 0.85, lineWidth: 10 },
          yellow: { key: 'y', color: '#f59e0b', opacity: 0.85, lineWidth: 9 },
        },
      },
      animation: {
        enabled: true,
        duration: 180,
      },
    });

    apiRef.current = api;

    return () => {
      api.destroy();
      apiRef.current = null;
    };
  }, []);

  // Update board state when fen, orientation, lastMove, or arrows change
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;

    const chess = new Chess(fen);
    const turnColor = chess.turn() === 'w' ? 'white' : 'black';

    api.set({
      fen,
      orientation,
      turnColor,
      check: chess.inCheck(),
      lastMove,
      movable: {
        free: false,
        color: turnColor,
        dests: getLegalDests(fen),
      },
    });

    const shapes: DrawShape[] = arrows.map((a) => ({
      orig: a.from,
      dest: a.to,
      brush: a.brush,
    }));
    api.setAutoShapes(shapes);
  }, [fen, orientation, lastMove, arrows]);

  const themeClass =
    theme === 'blue' ? 'board-theme-blue' : theme === 'green' ? 'board-theme-green' : '';

  return (
    <div
      className={`relative w-full h-full aspect-square shadow-2xl rounded-sm overflow-hidden border border-[#2f2d28] ${themeClass}`}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
