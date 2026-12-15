import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Tv, Link2, BookMarked, BarChart3, Sparkles } from 'lucide-react';
import type { GameMeta, PositionEntry } from '../types/chess';

interface LeftInfoColumnProps {
  position: PositionEntry | undefined;
  games: GameMeta[];
  activeGame: GameMeta | null;
  currentIndex: number;
  ply: number;
  onLoadGame: (game: GameMeta, targetTs?: number) => void;
  onPlayOpeningLine: (moves: string[]) => void;
}

const POPULAR_OPENINGS: { label: string; eco: string; moves: string[] }[] = [
  { label: '西西里防御 (Sicilian)', eco: 'B20', moves: ['e4', 'c5'] },
  { label: '苏格兰开局 (Scotch)', eco: 'C45', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  { label: '阿拉宾西西里 (Alapin)', eco: 'B22', moves: ['e4', 'c5', 'c3'] },
  { label: '法兰西防御 (French)', eco: 'C00', moves: ['e4', 'e6', 'd4', 'd5'] },
  { label: '卡罗-卡恩 (Caro-Kann)', eco: 'B12', moves: ['e4', 'c6', 'd4', 'd5'] },
  { label: '后翼弃兵 (Queen’s Gambit)', eco: 'D06', moves: ['d4', 'd5', 'c4'] },
];

function formatTs(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const LeftInfoColumn: React.FC<LeftInfoColumnProps> = ({
  position,
  games,
  activeGame,
  currentIndex,
  ply,
  onLoadGame,
  onPlayOpeningLine,
}) => {
  const [followMoves, setFollowMoves] = useState(true);
  const [playingVid, setPlayingVid] = useState<{ vid: string; startTs: number; title: string } | null>(
    null
  );
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Sync iframe video source when activeGame changes
  useEffect(() => {
    if (activeGame) {
      const ts =
        currentIndex > 0 && activeGame.mts[currentIndex - 1] !== undefined
          ? activeGame.mts[currentIndex - 1]
          : activeGame.ts;
      setPlayingVid((prev) => {
        if (prev && prev.vid === activeGame.vid) return prev;
        return { vid: activeGame.vid, startTs: ts, title: activeGame.title };
      });
    }
  }, [activeGame]);

  // Smoothly seek YouTube player via postMessage when stepping through activeGame
  useEffect(() => {
    if (!followMoves || !activeGame || !playingVid || playingVid.vid !== activeGame.vid) return;
    const targetSec =
      currentIndex > 0 && activeGame.mts[currentIndex - 1] !== undefined
        ? activeGame.mts[currentIndex - 1]
        : activeGame.ts;

    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'seekTo',
          args: [targetSec, true],
        }),
        '*'
      );
    }
  }, [currentIndex, followMoves, activeGame, playingVid]);

  // Compute rich statistics for current position
  const posStats = useMemo(() => {
    if (!position || !games.length || position.v.length === 0) return null;

    let wins = 0;
    let draws = 0;
    let losses = 0;
    let whiteCount = 0;
    let blackCount = 0;
    let eloSum = 0;
    let eloCount = 0;
    const openingCounts = new Map<string, { name: string; eco: string; count: number }>();
    const seriesCounts = new Map<string, number>();

    let sampleGame: GameMeta | null = null;
    let sampleTs = 0;

    for (const [gid, ts] of position.v) {
      const g = games[gid];
      if (!g) continue;
      if (!sampleGame) {
        sampleGame = g;
        sampleTs = ts;
      }
      if (g.dr === 'w') wins++;
      else if (g.dr === 'd') draws++;
      else losses++;

      if (g.dc === 'w') whiteCount++;
      else blackCount++;

      if (g.oe > 0) {
        eloSum += g.oe;
        eloCount++;
      }

      const openKey = `${g.eco}|${g.open}`;
      const prevOpen = openingCounts.get(openKey);
      if (prevOpen) prevOpen.count++;
      else openingCounts.set(openKey, { name: g.open, eco: g.eco, count: 1 });

      seriesCounts.set(g.series, (seriesCounts.get(g.series) || 0) + 1);
    }

    const topOpening = Array.from(openingCounts.values()).sort((a, b) => b.count - a.count)[0];
    const seriesList = Array.from(seriesCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const total = wins + draws + losses;
    const scorePct = total > 0 ? Math.round(((wins + draws * 0.5) / total) * 100) : 0;
    const avgElo = eloCount > 0 ? Math.round(eloSum / eloCount) : 0;

    return {
      total,
      wins,
      draws,
      losses,
      scorePct,
      avgElo,
      whiteCount,
      blackCount,
      topOpening,
      seriesList,
      sampleGame,
      sampleTs,
    };
  }, [position, games]);

  const currentMoveTs =
    activeGame && currentIndex > 0 && activeGame.mts[currentIndex - 1] !== undefined
      ? activeGame.mts[currentIndex - 1]
      : activeGame?.ts ?? 0;

  return (
    <aside className="hidden xl:flex flex-col gap-3 w-[300px] 2xl:w-[340px] h-full overflow-hidden shrink-0">
      {/* Top: Synced Video Player Card */}
      <div className="bg-[#262421] border border-[#3a3832] rounded-md overflow-hidden flex flex-col shrink-0">
        <div className="px-3 py-1.5 bg-[#1f1d1a] border-b border-[#32302a] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5 text-rose-400" />
            <span className="text-xs font-semibold text-neutral-200">视频同步讲解</span>
          </div>
          {activeGame && (
            <button
              onClick={() => setFollowMoves((v) => !v)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                followMoves
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#2a2824] text-neutral-400 border-[#3a3832]'
              }`}
              title="开启后，按左右方向键切步时视频自动跳转到对应秒数"
            >
              <Link2 className="w-3 h-3" />
              {followMoves ? '跟随棋步: 开' : '跟随棋步: 关'}
            </button>
          )}
        </div>

        {playingVid ? (
          <div>
            <div className="aspect-video w-full bg-black">
              <iframe
                ref={iframeRef}
                key={`${playingVid.vid}-${playingVid.startTs}`}
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${playingVid.vid}?start=${playingVid.startTs}&autoplay=1&enablejsapi=1`}
                title={playingVid.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="px-3 py-1.5 bg-[#1b1a17] flex items-center justify-between gap-2 text-[11px]">
              <span className="text-neutral-300 truncate">{playingVid.title}</span>
              {activeGame && (
                <span className="text-rose-300 font-mono shrink-0">
                  {formatTs(currentMoveTs)}
                </span>
              )}
            </div>
          </div>
        ) : posStats?.sampleGame ? (
          <div className="p-3 flex flex-col gap-2.5">
            <div className="text-xs text-neutral-200 font-medium line-clamp-2">
              {posStats.sampleGame.title}
            </div>
            <div className="text-[11px] text-neutral-400 flex items-center justify-between">
              <span className="text-emerald-400">{posStats.sampleGame.series}</span>
              <span>
                Danya ({posStats.sampleGame.de}) vs {posStats.sampleGame.opp} (
                {posStats.sampleGame.oe})
              </span>
            </div>
            <button
              onClick={() => {
                onLoadGame(posStats.sampleGame!, posStats.sampleTs);
                setPlayingVid({
                  vid: posStats.sampleGame!.vid,
                  startTs: posStats.sampleTs,
                  title: posStats.sampleGame!.title,
                });
              }}
              className="w-full py-1.5 rounded bg-rose-600/25 hover:bg-rose-600/35 text-rose-200 border border-rose-500/40 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              播放讲解视频并载入整局 ({formatTs(posStats.sampleTs)})
            </button>
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-neutral-500">
            在右侧「视频」标签页点击任意对局即可在此同步播放
          </div>
        )}
      </div>

      {/* Bottom: Position Info Card + Opening Quick-Start */}
      <div className="flex-1 min-h-0 bg-[#262421] border border-[#3a3832] rounded-md overflow-hidden flex flex-col">
        <div className="px-3 py-1.5 bg-[#1f1d1a] border-b border-[#32302a] flex items-center gap-1.5 shrink-0">
          <BookMarked className="w-3.5 h-3.5 text-[#4b8be6]" />
          <span className="text-xs font-semibold text-neutral-200">局面档案与统计</span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
          {posStats ? (
            <>
              {/* Opening Name & ECO */}
              <div>
                <div className="flex items-start gap-1.5 mb-1">
                  {posStats.topOpening?.eco && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#4b8be6]/20 text-[#7cb0f5] border border-[#4b8be6]/30 shrink-0 mt-0.5">
                      {posStats.topOpening.eco}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-white leading-snug">
                    {ply === 0 ? '初始局面 (Starting Position)' : posStats.topOpening?.name}
                  </span>
                </div>
              </div>

              {/* 4-cell compact stats grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#1f1d1a] border border-[#32302a] rounded p-2">
                  <div className="text-[10px] text-neutral-400">收录对局</div>
                  <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                    {posStats.total} 局
                  </div>
                </div>
                <div className="bg-[#1f1d1a] border border-[#32302a] rounded p-2">
                  <div className="text-[10px] text-neutral-400">Danya 得分率</div>
                  <div className="text-sm font-bold text-emerald-400 tabular-nums mt-0.5">
                    {posStats.scorePct}%{' '}
                    <span className="text-[10px] font-normal text-neutral-400">
                      ({posStats.wins}胜{posStats.draws}和{posStats.losses}负)
                    </span>
                  </div>
                </div>
                <div className="bg-[#1f1d1a] border border-[#32302a] rounded p-2">
                  <div className="text-[10px] text-neutral-400">对手平均 Elo</div>
                  <div className="text-sm font-bold text-neutral-200 tabular-nums mt-0.5">
                    {posStats.avgElo || '--'}
                  </div>
                </div>
                <div className="bg-[#1f1d1a] border border-[#32302a] rounded p-2">
                  <div className="text-[10px] text-neutral-400">Danya 执棋分布</div>
                  <div className="text-xs font-semibold text-neutral-200 tabular-nums mt-1">
                    白 {posStats.whiteCount} / 黑 {posStats.blackCount}
                  </div>
                </div>
              </div>

              {/* Series distribution */}
              <div>
                <div className="flex items-center gap-1 text-[11px] text-neutral-400 mb-1.5">
                  <BarChart3 className="w-3 h-3" />
                  Speedrun 系列分布
                </div>
                <div className="flex flex-col gap-1.5">
                  {posStats.seriesList.map(([series, count]) => {
                    const pct = Math.round((count / posStats.total) * 100);
                    return (
                      <div key={series} className="flex items-center gap-2 text-[11px]">
                        <span className="text-neutral-300 truncate w-28 shrink-0">{series}</span>
                        <div className="flex-1 h-1.5 rounded-full bg-[#1a1917] overflow-hidden">
                          <div
                            className="h-full bg-[#4b8be6]"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                        <span className="text-neutral-400 tabular-nums w-9 text-right shrink-0">
                          {count}局
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-neutral-500">当前局面未收录于实战库中</div>
          )}

          {/* Popular Openings Quick-Start when at start position */}
          {ply <= 1 && (
            <div className="pt-2 border-t border-[#32302a]">
              <div className="flex items-center gap-1 text-[11px] text-neutral-400 mb-2">
                <Sparkles className="w-3 h-3 text-amber-400" />
                常见开局一键跳转
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_OPENINGS.map((op) => (
                  <button
                    key={op.label}
                    onClick={() => onPlayOpeningLine(op.moves)}
                    className="px-2 py-1 rounded bg-[#1f1d1a] hover:bg-[#2f2c27] border border-[#38352f] text-[11px] text-neutral-200 cursor-pointer transition-colors"
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
