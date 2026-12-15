import React from 'react';
import { Clock, Target, Cpu, User } from 'lucide-react';
import type { GameMeta, PlayPerspective } from '../types/chess';

export type OpponentSource = 'danya' | 'opp' | 'stockfish';

interface PlayerBarProps {
  side: 'white' | 'black';
  activeGame: GameMeta | null;
  currentIndex: number;
  currentTurn: 'w' | 'b';
  perspective: PlayPerspective;
  opponentSource: OpponentSource;
}

function formatClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  side,
  activeGame,
  currentIndex,
  currentTurn,
  perspective,
  opponentSource,
}) => {
  const sideChar = side === 'white' ? 'w' : 'b';
  const isTurn = currentTurn === sideChar;

  if (!activeGame) {
    const isUserSide =
      (perspective === 'white' && side === 'white') ||
      (perspective === 'black' && side === 'black');
    const isOpponentSide =
      (perspective === 'white' && side === 'black') ||
      (perspective === 'black' && side === 'white');

    return (
      <div className="h-8 px-2.5 rounded bg-[#1f1d1a] border border-[#2f2d28] flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {isUserSide ? (
            <>
              <span className="w-5 h-5 rounded-sm bg-[#4b8be6]/25 text-[#7cb0f5] border border-[#4b8be6]/40 flex items-center justify-center shrink-0">
                <User className="w-3 h-3" />
              </span>
              <span className="font-semibold text-white truncate">
                我 ({side === 'white' ? '执白' : '执黑'})
              </span>
            </>
          ) : isOpponentSide ? (
            opponentSource === 'danya' ? (
              <>
                <span className="w-5 h-5 rounded-sm bg-emerald-600/25 text-emerald-300 border border-emerald-500/40 flex items-center justify-center text-[11px] font-bold shrink-0">
                  D
                </span>
                <span className="font-semibold text-neutral-100 truncate">
                  GM Daniel Naroditsky (Danya)
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Danya 实战
                </span>
              </>
            ) : opponentSource === 'opp' ? (
              <>
                <span className="w-5 h-5 rounded-sm bg-amber-600/25 text-amber-300 border border-amber-500/40 flex items-center justify-center text-[11px] font-bold shrink-0">
                  O
                </span>
                <span className="font-semibold text-neutral-200 truncate">实战对手库</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                  对手招法
                </span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-sm bg-sky-600/25 text-sky-300 border border-sky-500/40 flex items-center justify-center shrink-0">
                  <Cpu className="w-3 h-3" />
                </span>
                <span className="font-semibold text-neutral-100 truncate">Stockfish 17.1</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
                  引擎接管
                </span>
              </>
            )
          ) : (
            <>
              <span
                className={`w-3.5 h-3.5 rounded-sm border ${
                  side === 'white'
                    ? 'bg-[#f0f1f0] border-neutral-400'
                    : 'bg-[#2a2824] border-neutral-600'
                }`}
              />
              <span className="font-medium text-neutral-200">
                {side === 'white' ? '白方 (White)' : '黑方 (Black)'}
              </span>
            </>
          )}

          {isTurn && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0 ml-auto">
              当前走棋
            </span>
          )}
        </div>
      </div>
    );
  }

  const isDanya = activeGame.dc === sideChar;
  const name = isDanya ? 'GM Daniel Naroditsky' : activeGame.opp;
  const elo = isDanya ? activeGame.de : activeGame.oe;
  const accuracy = isDanya ? activeGame.da : activeGame.oa;

  let clockSec: number | null = null;
  if (activeGame.clks && activeGame.clks.length > 0) {
    for (let ply = Math.min(currentIndex, activeGame.clks.length) - 1; ply >= 0; ply--) {
      const plySide = ply % 2 === 0 ? 'w' : 'b';
      if (plySide === sideChar && activeGame.clks[ply] !== null) {
        clockSec = activeGame.clks[ply];
        break;
      }
    }
  }

  return (
    <div className="h-8 px-2.5 rounded bg-[#1f1d1a] border border-[#2f2d28] flex items-center justify-between gap-2 text-xs shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-5 h-5 rounded-sm flex items-center justify-center text-[11px] font-bold shrink-0 ${
            isDanya
              ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#2f2d28] text-neutral-300 border border-[#45423b]'
          }`}
        >
          {isDanya ? 'D' : name.charAt(0).toUpperCase()}
        </span>
        <span className="font-semibold text-neutral-100 truncate">{name}</span>
        {elo > 0 && <span className="text-neutral-400 tabular-nums shrink-0">({elo})</span>}
        {accuracy !== undefined && (
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[#2a2824] text-sky-300 border border-[#3a3832] shrink-0"
            title="Chess.com 对局精确度"
          >
            <Target className="w-2.5 h-2.5" />
            {accuracy}%
          </span>
        )}
      </div>

      <div
        className={`flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-xs tabular-nums shrink-0 ${
          isTurn
            ? 'bg-[#35322d] text-white font-bold border border-[#4a463f]'
            : 'bg-[#171614] text-neutral-400 border border-[#2c2a25]'
        }`}
      >
        <Clock className="w-3 h-3 opacity-70" />
        {formatClock(clockSec)}
      </div>
    </div>
  );
};
