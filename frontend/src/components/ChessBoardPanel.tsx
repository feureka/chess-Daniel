import React, { useEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import type { DrawShape } from 'chessground/draw';
import { Chess } from 'chess.js';

export interface BoardArrow {
  from: Key;
  to: Key;
  brush: 'green' | 'blue' | 'yellow' | 'red';
  label?: string;
}

interface ChessBoardPanelProps {
  fen: string;
  orientation: 'white' | 'black';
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
          green: { key: 'g', color: '#15781B', opacity: 0.85, lineWidth: 10 },
          red: { key: 'r', color: '#882020', opacity: 0.85, lineWidth: 10 },
          blue: { key: 'b', color: '#003088', opacity: 0.85, lineWidth: 10 },
          yellow: { key: 'y', color: '#e68f00', opacity: 0.85, lineWidth: 9 },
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
      ...(a.label ? { label: { text: a.label } } : {}),
    }));
    api.setAutoShapes(shapes);
  }, [fen, orientation, lastMove, arrows]);

  return (
    <div className="relative w-full aspect-square max-w-[600px] shadow-2xl rounded-sm overflow-hidden border border-[#2f2d28]">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
