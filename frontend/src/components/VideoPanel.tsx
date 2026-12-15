import React, { useMemo, useState } from 'react';
import { Play, ExternalLink, X } from 'lucide-react';
import type { GameMeta, PositionEntry } from '../types/chess';

interface VideoPanelProps {
  position: PositionEntry | undefined;
  games: GameMeta[];
  onLoadGame: (game: GameMeta, targetTs?: number) => void;
}

function formatTs(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VideoPanel: React.FC<VideoPanelProps> = ({ position, games, onLoadGame }) => {
  const [seriesFilter, setSeriesFilter] = useState<string>('ALL');
  const [eloFilter, setEloFilter] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(15);
  const [embeddedVideo, setEmbeddedVideo] = useState<{ vid: string; ts: number; title: string } | null>(
    null
  );

  const matchedItems = useMemo(() => {
    if (!position || !games.length) return [];
    const list: { game: GameMeta; ts: number }[] = [];
    for (const [gid, ts] of position.v) {
      const g = games[gid];
      if (!g) continue;
      if (seriesFilter !== 'ALL' && g.series !== seriesFilter) continue;
      if (eloFilter === 'U1000' && g.oe >= 1000) continue;
      if (eloFilter === '1000-1500' && (g.oe < 1000 || g.oe >= 1500)) continue;
      if (eloFilter === '1500-2000' && (g.oe < 1500 || g.oe >= 2000)) continue;
      if (eloFilter === '2000+' && g.oe < 2000) continue;
      list.push({ game: g, ts });
    }
    return list;
  }, [position, games, seriesFilter, eloFilter]);

  const seriesOptions = useMemo(() => {
    const s = new Set<string>();
    games.forEach((g) => s.add(g.series));
    return Array.from(s).sort();
  }, [games]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Filters */}
      <div className="px-3 py-1.5 bg-[#201e1b] border-b border-[#32302a] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] text-neutral-400">共 {matchedItems.length} 局视频</span>
        <div className="flex items-center gap-1.5">
          <select
            value={seriesFilter}
            onChange={(e) => {
              setSeriesFilter(e.target.value);
              setVisibleCount(15);
            }}
            className="bg-[#2a2824] border border-[#3d3a34] rounded px-1.5 py-0.5 text-[11px] text-neutral-300 outline-none"
          >
            <option value="ALL">全部系列</option>
            {seriesOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={eloFilter}
            onChange={(e) => {
              setEloFilter(e.target.value);
              setVisibleCount(15);
            }}
            className="bg-[#2a2824] border border-[#3d3a34] rounded px-1.5 py-0.5 text-[11px] text-neutral-300 outline-none"
          >
            <option value="ALL">全部分段</option>
            <option value="U1000">&lt;1000 分</option>
            <option value="1000-1500">1000-1500 分</option>
            <option value="1500-2000">1500-2000 分</option>
            <option value="2000+">2000+ 分</option>
          </select>
        </div>
      </div>

      {/* Inline YouTube IFrame Player */}
      {embeddedVideo && (
        <div className="relative bg-black border-b border-[#34322c] shrink-0">
          <div className="flex items-center justify-between px-3 py-1 bg-[#171614] text-[11px] text-neutral-300">
            <span className="truncate pr-2">{embeddedVideo.title}</span>
            <button
              onClick={() => setEmbeddedVideo(null)}
              className="p-0.5 hover:text-white cursor-pointer shrink-0"
              title="关闭播放器"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="aspect-video w-full max-h-48">
            <iframe
              key={`${embeddedVideo.vid}-${embeddedVideo.ts}`}
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${embeddedVideo.vid}?start=${embeddedVideo.ts}&autoplay=1`}
              title={embeddedVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Video list */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#2e2c27]">
        {matchedItems.length === 0 ? (
          <div className="h-full flex items-center justify-center px-4 text-center text-xs text-neutral-500">
            当前筛选条件下暂无对应视频
          </div>
        ) : (
          <>
            {matchedItems.slice(0, visibleCount).map(({ game, ts }, idx) => (
              <div
                key={`${game.id}-${idx}`}
                className="px-3 py-2 hover:bg-[#2f2c27] transition-colors flex flex-col gap-1.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-neutral-200 line-clamp-1">
                    {game.title}
                  </div>
                  <div className="text-[11px] text-neutral-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <span className="text-emerald-400/90">{game.series}</span>
                    <span>
                      Danya ({game.dc === 'w' ? '白' : '黑'} {game.de}) vs {game.opp} ({game.oe})
                    </span>
                    <span className="text-neutral-300 font-mono">⏱ {formatTs(ts)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setEmbeddedVideo({ vid: game.vid, ts, title: game.title })
                    }
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600/20 text-rose-300 border border-rose-500/30 hover:bg-rose-600/30 text-[11px] font-medium cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    页内播放 ({formatTs(ts)})
                  </button>
                  <button
                    onClick={() => onLoadGame(game, ts)}
                    className="px-2 py-0.5 rounded bg-[#33302b] text-neutral-200 border border-[#45423b] hover:bg-[#3f3b35] text-[11px] cursor-pointer"
                  >
                    载入整局 ({game.moves.length}步)
                  </button>
                  <a
                    href={`https://youtu.be/${game.vid}?t=${ts}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-neutral-400 hover:text-neutral-200 p-0.5"
                    title="在 YouTube 打开"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}

            {visibleCount < matchedItems.length && (
              <button
                onClick={() => setVisibleCount((c) => c + 20)}
                className="w-full py-2 text-xs text-sky-400 hover:bg-[#302d28] cursor-pointer"
              >
                加载更多（还有 {matchedItems.length - visibleCount} 条）
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
