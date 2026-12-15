import React from 'react';
import type { EngineLine } from '../types/chess';

interface EvalBarProps {
  topLine: EngineLine | undefined;
  orientation: 'white' | 'black';
  enabled: boolean;
}

export function formatScore(line: EngineLine | undefined): string {
  if (!line) return '0.0';
  if (line.scoreType === 'mate') {
    const absM = Math.abs(line.score);
    return line.score > 0 ? `+M${absM}` : `-M${absM}`;
  }
  const pawns = line.score / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

function getWhitePercent(line: EngineLine | undefined): number {
  if (!line) return 50;
  if (line.scoreType === 'mate') {
    return line.score > 0 ? 100 : 0;
  }
  const pawns = line.score / 100;
  const winProb = 1 / (1 + Math.exp(-0.45 * pawns));
  return Math.max(4, Math.min(96, winProb * 100));
}

export const EvalBar: React.FC<EvalBarProps> = ({ topLine, orientation, enabled }) => {
  const whitePct = enabled ? getWhitePercent(topLine) : 50;
  const scoreText = enabled ? formatScore(topLine) : 'OFF';
  const isWhiteWinning = !topLine || topLine.score >= 0;

  return (
    <div
      className="relative flex flex-col self-stretch w-6 sm:w-8 rounded overflow-hidden border border-[#3a3832] bg-[#24221e] select-none shrink-0"
      title={enabled ? `引擎评估: ${scoreText}` : '引擎已关闭'}
    >
      {orientation === 'white' ? (
        <>
          <div
            className="w-full bg-[#2a2824] transition-all duration-300 ease-out"
            style={{ flexGrow: 100 - whitePct, flexBasis: 0 }}
          />
          <div
            className="w-full bg-[#e8e6e1] transition-all duration-300 ease-out"
            style={{ flexGrow: whitePct, flexBasis: 0 }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#e8e6e1] transition-all duration-300 ease-out"
            style={{ flexGrow: whitePct, flexBasis: 0 }}
          />
          <div
            className="w-full bg-[#2a2824] transition-all duration-300 ease-out"
            style={{ flexGrow: 100 - whitePct, flexBasis: 0 }}
          />
        </>
      )}

      <span
        className={`absolute left-0 right-0 text-center text-[9px] sm:text-[10px] font-bold tracking-tight px-0.5 pointer-events-none ${
          orientation === 'white'
            ? isWhiteWinning
              ? 'bottom-1 text-[#1b1a17]'
              : 'top-1 text-[#e8e6e1]'
            : isWhiteWinning
              ? 'top-1 text-[#1b1a17]'
              : 'bottom-1 text-[#e8e6e1]'
        }`}
      >
        {scoreText}
      </span>
    </div>
  );
};
