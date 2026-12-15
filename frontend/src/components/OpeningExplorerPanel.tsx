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

  const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="px-3 py-1.5 bg-[#201e1b] border-b border-[#32302a] flex items-center justify-between text-[11px] text-neutral-400 shrink-0">
        <span>着法 · 角色 · 局数 / 占比</span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Danya
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            对手
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-4 text-center text-xs text-neutral-500">
          {fullReady
            ? '当前局面未出现在已收录的 604 局实战中（可结合上方 Stockfish 引擎推演）'
            : '正在后台载入完整局面库...'}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-[#2e2c27]">
          {rows.slice(0, 25).map((row, idx) => {
            const sharePct = grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0;
            const winPct = row.total > 0 ? Math.round((row.w / row.total) * 100) : 0;
            const barWidth = Math.max(4, sharePct);

            return (
              <div
                key={`${row.role}-${row.san}-${idx}`}
                onMouseEnter={() => onHoverUci(row.uci)}
                onMouseLeave={() => onHoverUci(null)}
                onClick={() => onPlayMove(row.san)}
                className="grid grid-cols-[3.5rem_3.4rem_4.8rem_1fr_3.4rem] items-center gap-2 px-3 py-1.5 hover:bg-[#302d28] cursor-pointer transition-colors text-xs"
              >
                <span className="font-mono font-bold text-neutral-100">{row.san}</span>

                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded w-fit ${
                    row.role === 'danya'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {row.role === 'danya' ? 'Danya' : '对手'}
                </span>

                <span className="text-neutral-300 tabular-nums text-[11px]">
                  {row.total}局 <span className="text-neutral-500">{sharePct}%</span>
                </span>

                {/* Selection share bar */}
                <div className="h-2 w-full rounded-sm overflow-hidden bg-[#1a1917] border border-[#38352f]">
                  <div
                    className={`h-full transition-all ${
                      row.role === 'danya' ? 'bg-emerald-500/85' : 'bg-amber-500/85'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <span
                  className="text-[11px] text-neutral-400 text-right tabular-nums"
                  title={`Danya 胜 ${row.w} / 和 ${row.d} / 负 ${row.l}`}
                >
                  胜 {winPct}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
