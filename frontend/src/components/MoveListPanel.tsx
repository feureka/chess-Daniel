import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { GameMeta, HistoryNode } from '../types/chess';

interface MoveListPanelProps {
  history: HistoryNode[];
  currentIndex: number;
  activeGame: GameMeta | null;
  onJumpTo: (index: number) => void;
  onClearActiveGame: () => void;
}

export const MoveListPanel: React.FC<MoveListPanelProps> = ({
  history,
  currentIndex,
  activeGame,
  onJumpTo,
  onClearActiveGame,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentIndex]);

  const pairs: {
    moveNumber: number;
    white: HistoryNode;
    black?: HistoryNode;
    wIdx: number;
    bIdx?: number;
  }[] = [];

  for (let i = 1; i < history.length; i++) {
    const node = history[i];
    if (node.color === 'w') {
      pairs.push({
        moveNumber: node.moveNumber,
        white: node,
        wIdx: i,
      });
    } else {
      const last = pairs[pairs.length - 1];
      if (last && !last.black) {
        last.black = node;
        last.bIdx = i;
      } else {
        pairs.push({
          moveNumber: node.moveNumber,
          white: node,
          wIdx: i,
        });
      }
    }
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {activeGame && (
        <div className="px-3 py-1.5 bg-[#253125] border-b border-[#364736] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-emerald-300 truncate">
              {activeGame.dc === 'w'
                ? `Danya (${activeGame.de}) vs ${activeGame.opp} (${activeGame.oe})`
                : `${activeGame.opp} (${activeGame.oe}) vs Danya (${activeGame.de})`}
              <span className="ml-2 text-neutral-300">{activeGame.res}</span>
            </div>
            <div className="text-[11px] text-neutral-400 truncate">
              {activeGame.series} · {activeGame.open}
            </div>
          </div>
          <button
            onClick={onClearActiveGame}
            className="p-1 text-neutral-400 hover:text-white rounded hover:bg-black/20 cursor-pointer shrink-0"
            title="退出整局复盘"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-1.5 font-mono text-xs">
        {pairs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-neutral-500 text-xs font-sans text-center px-4">
            在左侧棋盘走子，或切换到「实战库」点击着法开始分析
          </div>
        ) : (
          <div className="flex flex-col">
            {pairs.map((p, rowIdx) => (
              <div
                key={p.wIdx}
                className={`grid grid-cols-[2.4rem_5.5rem_1fr] items-center rounded-sm px-1 py-0.5 ${
                  rowIdx % 2 === 1 ? 'bg-[#22201d]' : ''
                }`}
              >
                <span className="text-neutral-500 text-right pr-2.5 select-none tabular-nums">
                  {p.moveNumber}.
                </span>
                <button
                  ref={currentIndex === p.wIdx ? activeRef : null}
                  onClick={() => onJumpTo(p.wIdx)}
                  className={`text-left px-2 py-0.5 rounded-sm w-fit min-w-[3.5rem] transition-colors cursor-pointer ${
                    currentIndex === p.wIdx
                      ? 'bg-[#3b5998] text-white font-bold'
                      : 'text-neutral-200 hover:bg-[#33302b]'
                  }`}
                >
                  {p.white.san}
                </button>
                {p.black && p.bIdx !== undefined ? (
                  <button
                    ref={currentIndex === p.bIdx ? activeRef : null}
                    onClick={() => onJumpTo(p.bIdx!)}
                    className={`text-left px-2 py-0.5 rounded-sm w-fit min-w-[3.5rem] transition-colors cursor-pointer ${
                      currentIndex === p.bIdx
                        ? 'bg-[#3b5998] text-white font-bold'
                        : 'text-neutral-200 hover:bg-[#33302b]'
                    }`}
                  >
                    {p.black.san}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
