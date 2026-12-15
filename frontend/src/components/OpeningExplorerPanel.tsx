import React from 'react';
import type { MoveStatTuple, PositionEntry } from '../types/chess';

interface OpeningExplorerPanelProps {
  position: PositionEntry | undefined;
  fullReady: boolean;
  onPlayMove: (san: string) => void;
  onHoverUci: (uci: string | null) => void;
}

interface MergedMoveRow {
  san: string;
  uci: string;
  role: 'danya' | 'opp';
  w: number;
  d: number;
  l: number;
  total: number;
}

export const OpeningExplorerPanel: React.FC<OpeningExplorerPanelProps> = ({
  position,
  fullReady,
  onPlayMove,
  onHoverUci,
}) => {
  const rows: MergedMoveRow[] = [];

  if (position) {
    const pushTuples = (tuples: MoveStatTuple[], role: 'danya' | 'opp') => {
      for (const [san, uci, w, d, l] of tuples) {
        rows.push({ san, uci, role, w, d, l, total: w + d + l });
      }
    };
    pushTuples(position.d, 'danya');
    pushTuples(position.o, 'opp');
    rows.sort((a, b) => b.total - a.total);
  }

  return (
    <div className="bg-[#262421] border border-[#3a3832] rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#1f1d1a] border-b border-[#34322c]">
        <span className="text-xs font-semibold tracking-wide text-neutral-200">
          实战走法库 (Danya vs 对手)
        </span>
        <div className="flex items-center gap-3 text-[11px] text-neutral-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Danya 走法
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            对手走法
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-3 py-4 text-center text-xs text-neutral-500">
          {fullReady
            ? '当前局面未出现在已收录的 604 局实战中（可继续结合 Stockfish 引擎推演）'
            : '正在后台载入完整局面库...'}
        </div>
      ) : (
        <div className="max-h-56 overflow-y-auto divide-y divide-[#302e29]">
          {rows.slice(0, 20).map((row, idx) => {
            const wPct = (row.w / row.total) * 100;
            const dPct = (row.d / row.total) * 100;
            const lPct = (row.l / row.total) * 100;

            return (
              <div
                key={`${row.role}-${row.san}-${idx}`}
                onMouseEnter={() => onHoverUci(row.uci)}
                onMouseLeave={() => onHoverUci(null)}
                onClick={() => onPlayMove(row.san)}
                className="grid grid-cols-[4.5rem_4.5rem_3.2rem_1fr] items-center gap-2 px-3 py-1.5 hover:bg-[#302d28] cursor-pointer transition-colors text-xs"
              >
                <span className="font-mono font-bold text-neutral-100">{row.san}</span>
                <span
                  className={`text-[11px] font-medium px-1.5 py-0.5 rounded w-fit ${
                    row.role === 'danya'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {row.role === 'danya' ? 'Danya' : '对手'}
                </span>
                <span className="text-neutral-400 text-right tabular-nums">{row.total}局</span>
                <div className="flex flex-col gap-0.5">
                  <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-[#1a1917] border border-[#3d3a34]">
                    {wPct > 0 && (
                      <div
                        className="bg-emerald-500 h-full"
                        style={{ width: `${wPct}%` }}
                        title={`Danya 胜: ${row.w}`}
                      />
                    )}
                    {dPct > 0 && (
                      <div
                        className="bg-neutral-400 h-full"
                        style={{ width: `${dPct}%` }}
                        title={`和棋: ${row.d}`}
                      />
                    )}
                    {lPct > 0 && (
                      <div
                        className="bg-rose-500 h-full"
                        style={{ width: `${lPct}%` }}
                        title={`Danya 负: ${row.l}`}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
