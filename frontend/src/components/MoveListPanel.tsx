import React, { useEffect, useRef } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
  X,
} from 'lucide-react';
import type { GameMeta, HistoryNode } from '../types/chess';

interface MoveListPanelProps {
  history: HistoryNode[];
  currentIndex: number;
  activeGame: GameMeta | null;
  onJumpTo: (index: number) => void;
  onReset: () => void;
  onFlip: () => void;
  onClearActiveGame: () => void;
}

export const MoveListPanel: React.FC<MoveListPanelProps> = ({
  history,
  currentIndex,
  activeGame,
  onJumpTo,
  onReset,
  onFlip,
  onClearActiveGame,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentIndex]);

  // Group history (skip index 0 which is starting position) into pairs: [whiteNode, blackNode?]
  const pairs: { moveNumber: number; white: HistoryNode; black?: HistoryNode; wIdx: number; bIdx?: number }[] = [];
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
    <div className="bg-[#262421] border border-[#3a3832] rounded-md flex flex-col overflow-hidden">
      {/* Active loaded game header */}
      {activeGame && (
        <div className="px-3 py-2 bg-[#2d382d] border-b border-[#3d4d3d] flex items-center justify-between gap-2">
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

      {/* Move pairs table */}
      <div className="h-36 sm:h-40 overflow-y-auto px-2 py-1.5 font-mono text-xs">
        {pairs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-neutral-500 text-xs font-sans">
            在左侧棋盘走子，或点击下方候选招法开始分析
          </div>
        ) : (
          <div className="grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5 items-center">
            {pairs.map((p) => (
              <React.Fragment key={p.wIdx}>
                <span className="text-neutral-500 text-right pr-2 select-none">{p.moveNumber}.</span>
                <button
                  ref={currentIndex === p.wIdx ? activeRef : null}
                  onClick={() => onJumpTo(p.wIdx)}
                  className={`text-left px-2 py-0.5 rounded transition-colors cursor-pointer ${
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
                    className={`text-left px-2 py-0.5 rounded transition-colors cursor-pointer ${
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
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Board Navigation Controls */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-[#1f1d1a] border-t border-[#34322c]">
        <div className="flex items-center gap-1">
          <button
            onClick={() => onJumpTo(0)}
            disabled={currentIndex <= 0}
            className="p-1.5 rounded text-neutral-300 hover:bg-[#33302b] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="回到开局 (Home)"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            onClick={() => onJumpTo(Math.max(0, currentIndex - 1))}
            disabled={currentIndex <= 0}
            className="p-1.5 rounded text-neutral-300 hover:bg-[#33302b] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="上一步 (←)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => onJumpTo(Math.min(history.length - 1, currentIndex + 1))}
            disabled={currentIndex >= history.length - 1}
            className="p-1.5 rounded text-neutral-300 hover:bg-[#33302b] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="下一步 (→)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onJumpTo(history.length - 1)}
            disabled={currentIndex >= history.length - 1}
            className="p-1.5 rounded text-neutral-300 hover:bg-[#33302b] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="跳到最后 (End)"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onFlip}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-neutral-300 hover:bg-[#33302b] cursor-pointer"
            title="翻转棋盘"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            翻转
          </button>
          <button
            onClick={onReset}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-neutral-300 hover:bg-[#33302b] cursor-pointer"
            title="重置棋盘"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置
          </button>
        </div>
      </div>
    </div>
  );
};
