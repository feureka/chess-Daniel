import React from 'react';
import { Cpu, Power } from 'lucide-react';
import type { EngineLine } from '../types/chess';
import { formatScore } from './EvalBar';

interface EnginePanelProps {
  enabled: boolean;
  onToggle: () => void;
  lines: EngineLine[];
  depth: number;
  isReady: boolean;
  isAnalyzing: boolean;
  onPlayUci: (uci: string) => void;
  onHoverUci: (uci: string | null) => void;
}

export const EnginePanel: React.FC<EnginePanelProps> = ({
  enabled,
  onToggle,
  lines,
  depth,
  isReady,
  isAnalyzing,
  onPlayUci,
  onHoverUci,
}) => {
  return (
    <div className="bg-[#262421] border border-[#3a3832] rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#1f1d1a] border-b border-[#34322c]">
        <div className="flex items-center gap-2">
          <Cpu className={`w-4 h-4 ${enabled ? 'text-sky-400' : 'text-neutral-500'}`} />
          <span className="text-xs font-semibold tracking-wide text-neutral-200">
            Stockfish 17.1 引擎分析
          </span>
          {enabled && (
            <span className="text-[11px] text-neutral-400">
              {!isReady ? '加载中...' : isAnalyzing ? `深度 ${depth}...` : `深度 ${depth}`}
            </span>
          )}
        </div>
        <button
          onClick={onToggle}
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            enabled
              ? 'bg-sky-600/25 text-sky-300 border border-sky-500/40 hover:bg-sky-600/35'
              : 'bg-[#33302b] text-neutral-400 border border-[#45423b] hover:text-neutral-200'
          }`}
        >
          <Power className="w-3 h-3" />
          {enabled ? '已开启' : '已关闭'}
        </button>
      </div>

      {enabled && (
        <div className="divide-y divide-[#302e29]">
          {lines.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-neutral-500">
              {isReady ? '正在计算最佳着法...' : '正在初始化 WASM 引擎...'}
            </div>
          ) : (
            lines.map((line) => {
              const scoreStr = formatScore(line);
              const isWhiteAdv = line.score >= 0;
              const firstUci = line.pv[0];
              return (
                <div
                  key={line.multipv}
                  onMouseEnter={() => firstUci && onHoverUci(firstUci)}
                  onMouseLeave={() => onHoverUci(null)}
                  onClick={() => firstUci && onPlayUci(firstUci)}
                  className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-[#302d28] cursor-pointer transition-colors"
                >
                  <span
                    className={`w-12 shrink-0 text-center text-xs font-bold py-0.5 rounded ${
                      isWhiteAdv
                        ? 'bg-[#e8e6e1] text-[#1a1917]'
                        : 'bg-[#171614] text-[#e8e6e1] border border-[#3d3a34]'
                    }`}
                  >
                    {scoreStr}
                  </span>
                  <div className="text-xs text-neutral-300 truncate font-mono">
                    {line.pvSan.length > 0 ? (
                      <>
                        <span className="text-sky-300 font-semibold mr-1.5">{line.pvSan[0]}</span>
                        <span className="text-neutral-400">{line.pvSan.slice(1).join(' ')}</span>
                      </>
                    ) : (
                      line.pv.slice(0, 6).join(' ')
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
