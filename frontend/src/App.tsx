import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { Key } from 'chessground/types';
import {
  Copy,
  Check,
  Compass,
  Bot,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
  BookOpen,
  ListOrdered,
  ListVideo,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessBoardPanel, type BoardArrow } from './components/ChessBoardPanel';
import { EvalBar } from './components/EvalBar';
import { EnginePanel } from './components/EnginePanel';
import { MoveListPanel } from './components/MoveListPanel';
import { OpeningExplorerPanel } from './components/OpeningExplorerPanel';
import { VideoPanel } from './components/VideoPanel';
import { PlayerBar, type OpponentSource } from './components/PlayerBar';
import { LeftInfoColumn } from './components/LeftInfoColumn';
import { normalizeFen, useChessDatabase } from './hooks/useChessDatabase';
import { useStockfish } from './hooks/useStockfish';
import { playChessSound } from './utils/chessSounds';
import type { GameMeta, HistoryNode, PlayPerspective } from './types/chess';

const START_FEN = new Chess().fen();

const INITIAL_HISTORY: HistoryNode[] = [
  {
    fen: START_FEN,
    san: null,
    uci: null,
    ply: 0,
    moveNumber: 0,
    color: null,
  },
];

type RightTab = 'moves' | 'explorer' | 'videos';

function uciToKeys(uci: string): [Key, Key] | null {
  if (!uci || uci.length < 4) return null;
  return [uci.slice(0, 2) as Key, uci.slice(2, 4) as Key];
}

export function App() {
  const { positions, games, fullReady } = useChessDatabase();

  const [history, setHistory] = useState<HistoryNode[]>(INITIAL_HISTORY);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [perspective, setPerspective] = useState<PlayPerspective>('white');
  const [autoReply, setAutoReply] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<RightTab>('explorer');

  const [engineEnabled, setEngineEnabled] = useState(true);
  const [showDanyaArrows, setShowDanyaArrows] = useState(true);
  const [showOppArrows, setShowOppArrows] = useState(true);
  const [showEngineArrow, setShowEngineArrow] = useState(true);
  const [hoveredUci, setHoveredUci] = useState<string | null>(null);

  const [activeGame, setActiveGame] = useState<GameMeta | null>(null);
  const [lastReplySource, setLastReplySource] = useState<OpponentSource | null>(null);
  const [copiedFen, setCopiedFen] = useState(false);

  const currentNode = history[currentIndex] || history[0];
  const currentFen = currentNode.fen;
  const currentTurn: 'w' | 'b' = currentFen.split(' ')[1] === 'b' ? 'b' : 'w';
  const normalizedFen = useMemo(() => normalizeFen(currentFen), [currentFen]);
  const positionData = positions[normalizedFen];

  const { lines, depth, isReady, isAnalyzing } = useStockfish(currentFen, engineEnabled);

  const lastMove = useMemo<[Key, Key] | undefined>(() => {
    if (!currentNode.uci) return undefined;
    return uciToKeys(currentNode.uci) ?? undefined;
  }, [currentNode]);

  const makeMove = useCallback(
    (moveInput: string | { from: string; to: string; promotion?: string }) => {
      try {
        const chess = new Chess(currentFen);
        const result =
          typeof moveInput === 'string'
            ? chess.move(moveInput)
            : chess.move({
                from: moveInput.from,
                to: moveInput.to,
                promotion: moveInput.promotion || 'q',
              });
        if (!result) return false;

        const nextNode: HistoryNode = {
          fen: chess.fen(),
          san: result.san,
          uci: `${result.from}${result.to}${result.promotion ?? ''}`,
          ply: currentNode.ply + 1,
          moveNumber: Math.ceil((currentNode.ply + 1) / 2),
          color: result.color,
        };

        setHistory((prev) => {
          const sliced = prev.slice(0, currentIndex + 1);
          return [...sliced, nextNode];
        });
        setCurrentIndex((idx) => idx + 1);
        setHoveredUci(null);

        if (chess.inCheck()) {
          playChessSound('check', soundEnabled);
        } else if (result.captured) {
          playChessSound('capture', soundEnabled);
        } else if (result.san === 'O-O' || result.san === 'O-O-O') {
          playChessSound('castle', soundEnabled);
        } else {
          playChessSound('move', soundEnabled);
        }
        return true;
      } catch {
        return false;
      }
    },
    [currentFen, currentIndex, currentNode.ply, soundEnabled]
  );

  const handleBoardMove = useCallback(
    (from: Key, to: Key) => {
      makeMove({ from, to, promotion: 'q' });
    },
    [makeMove]
  );

  const handlePlayUci = useCallback(
    (uci: string) => {
      if (uci.length < 4) return;
      makeMove({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : 'q',
      });
    },
    [makeMove]
  );

  const handlePlayOpeningLine = useCallback((moves: string[]) => {
    const chess = new Chess();
    const nodes: HistoryNode[] = [
      {
        fen: chess.fen(),
        san: null,
        uci: null,
        ply: 0,
        moveNumber: 0,
        color: null,
      },
    ];
    for (let i = 0; i < moves.length; i++) {
      const m = chess.move(moves[i]);
      if (!m) break;
      nodes.push({
        fen: chess.fen(),
        san: m.san,
        uci: `${m.from}${m.to}${m.promotion ?? ''}`,
        ply: i + 1,
        moveNumber: Math.ceil((i + 1) / 2),
        color: m.color,
      });
    }
    setActiveGame(null);
    setHistory(nodes);
    setCurrentIndex(nodes.length - 1);
    setHoveredUci(null);
  }, []);

  const handleReset = useCallback(() => {
    setHistory(INITIAL_HISTORY);
    setCurrentIndex(0);
    setActiveGame(null);
    setLastReplySource(null);
    setHoveredUci(null);
  }, []);

  const handlePerspectiveChange = useCallback((mode: PlayPerspective) => {
    setPerspective(mode);
    if (mode === 'white') setOrientation('white');
    if (mode === 'black') setOrientation('black');
  }, []);

  const handleLoadGame = useCallback((game: GameMeta, targetTs?: number) => {
    const chess = new Chess();
    const nodes: HistoryNode[] = [
      {
        fen: chess.fen(),
        san: null,
        uci: null,
        ply: 0,
        moveNumber: 0,
        color: null,
      },
    ];
    let targetPly = 0;
    for (let i = 0; i < game.moves.length; i++) {
      const m = chess.move(game.moves[i]);
      if (!m) break;
      nodes.push({
        fen: chess.fen(),
        san: m.san,
        uci: `${m.from}${m.to}${m.promotion ?? ''}`,
        ply: i + 1,
        moveNumber: Math.ceil((i + 1) / 2),
        color: m.color,
      });
      if (targetTs !== undefined && game.mts[i] !== undefined && game.mts[i] <= targetTs) {
        targetPly = i + 1;
      }
    }
    setActiveGame(game);
    setHistory(nodes);
    setCurrentIndex(targetTs !== undefined ? targetPly : 0);
    setOrientation(game.dc === 'w' ? 'white' : 'black');
    setActiveTab('moves');
  }, []);

  // Auto-reply in Play White / Play Black mode (Danya > Opponent > Stockfish)
  useEffect(() => {
    if (!autoReply || perspective === 'free' || activeGame) return;
    const isOpponentTurn =
      (perspective === 'white' && currentTurn === 'b') ||
      (perspective === 'black' && currentTurn === 'w');
    if (!isOpponentTurn) return;

    const topDanya = positionData?.d[0];
    const topOpp = positionData?.o[0];
    const topEngineUci = engineEnabled && lines[0]?.pv[0] ? lines[0].pv[0] : null;

    if (topDanya) {
      const timer = setTimeout(() => {
        setLastReplySource('danya');
        makeMove(topDanya[0]);
      }, 300);
      return () => clearTimeout(timer);
    }

    if (topOpp) {
      const timer = setTimeout(() => {
        setLastReplySource('opp');
        makeMove(topOpp[0]);
      }, 300);
      return () => clearTimeout(timer);
    }

    if (topEngineUci && topEngineUci.length >= 4) {
      const timer = setTimeout(() => {
        setLastReplySource('stockfish');
        handlePlayUci(topEngineUci);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [autoReply, perspective, currentTurn, positionData, activeGame, engineEnabled, lines, makeMove, handlePlayUci]);

  const currentOpponentSource: OpponentSource = useMemo(() => {
    const isOpponentTurn =
      (perspective === 'white' && currentTurn === 'b') ||
      (perspective === 'black' && currentTurn === 'w');
    if (!isOpponentTurn && lastReplySource) return lastReplySource;
    if (positionData?.d.length) return 'danya';
    if (positionData?.o.length) return 'opp';
    return 'stockfish';
  }, [perspective, currentTurn, lastReplySource, positionData]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(history.length - 1, i + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCurrentIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setCurrentIndex(history.length - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [history.length]);

  // Clean SVG arrows without numbers (thickness reflects frequency)
  const arrows = useMemo<BoardArrow[]>(() => {
    const list: BoardArrow[] = [];
    const seen = new Set<string>();

    if (hoveredUci) {
      const keys = uciToKeys(hoveredUci);
      if (keys) {
        list.push({ from: keys[0], to: keys[1], brush: 'blue' });
        seen.add(hoveredUci.slice(0, 4));
      }
    }

    if (engineEnabled && showEngineArrow && lines[0]?.pv[0]) {
      const uci = lines[0].pv[0];
      const keys = uciToKeys(uci);
      if (keys && !seen.has(uci.slice(0, 4))) {
        list.push({ from: keys[0], to: keys[1], brush: 'blue' });
        seen.add(uci.slice(0, 4));
      }
    }

    const danyaMoves = positionData?.d || [];
    const oppMoves = positionData?.o || [];
    const maxCount = Math.max(
      1,
      ...danyaMoves.map((m) => m[2] + m[3] + m[4]),
      ...oppMoves.map((m) => m[2] + m[3] + m[4])
    );

    if (showDanyaArrows && danyaMoves.length > 0) {
      for (const [, uci, w, d, l] of danyaMoves.slice(0, 2)) {
        const keys = uciToKeys(uci);
        if (keys && !seen.has(uci.slice(0, 4))) {
          const ratio = (w + d + l) / maxCount;
          const brush =
            ratio >= 0.5 ? 'greenStrong' : ratio >= 0.2 ? 'greenMid' : 'greenLight';
          list.push({ from: keys[0], to: keys[1], brush });
          seen.add(uci.slice(0, 4));
        }
      }
    }

    if (showOppArrows && oppMoves.length > 0) {
      for (const [, uci, w, d, l] of oppMoves.slice(0, 1)) {
        const keys = uciToKeys(uci);
        if (keys && !seen.has(uci.slice(0, 4))) {
          const ratio = (w + d + l) / maxCount;
          const brush = ratio >= 0.4 ? 'yellowStrong' : 'yellowLight';
          list.push({ from: keys[0], to: keys[1], brush });
          seen.add(uci.slice(0, 4));
        }
      }
    }

    return list;
  }, [
    hoveredUci,
    engineEnabled,
    showEngineArrow,
    lines,
    showDanyaArrows,
    showOppArrows,
    positionData,
  ]);

  const handleCopyFen = () => {
    navigator.clipboard.writeText(currentFen);
    setCopiedFen(true);
    setTimeout(() => setCopiedFen(false), 1500);
  };

  // Deduplicated move count for Explorer tab badge
  const explorerCount = useMemo(() => {
    if (!positionData) return 0;
    const set = new Set<string>();
    positionData.d.forEach((m) => set.add(m[0]));
    positionData.o.forEach((m) => set.add(m[0]));
    return set.size;
  }, [positionData]);

  const videoCount = positionData?.v.length ?? 0;

  const topPlayerSide = orientation === 'white' ? 'black' : 'white';
  const bottomPlayerSide = orientation === 'white' ? 'white' : 'black';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#161512] text-[#cfcfcf] flex flex-col">
      {/* Slim Top Header */}
      <header className="shrink-0 border-b border-[#2c2a25] bg-[#1b1a17] px-3 sm:px-5 h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={`${import.meta.env.BASE_URL}img/danya-icon.jpg`}
            alt="Danya Chess Analyzer"
            className="w-7 h-7 rounded object-cover border border-amber-500/40 shrink-0"
          />
          <h1 className="text-sm font-bold text-white tracking-tight truncate">
            Danya Chess Analyzer
          </h1>
          <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-[#262421] text-neutral-400 border border-[#3a3832]">
            {fullReady ? `${games.length} 局就绪` : '开局库秒开 · 同步中...'}
          </span>
        </div>

        {/* Sound Toggle & Prominent Reset Button */}
        <div className="flex items-center gap-2 text-xs shrink-0">
          <button
            onClick={() => setSoundEnabled((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer transition-colors ${
              soundEnabled
                ? 'bg-[#262421] text-neutral-200 border-[#3a3832] hover:bg-[#302d28]'
                : 'bg-[#1f1d1a] text-neutral-500 border-[#2f2d28] hover:text-neutral-300'
            }`}
            title={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-sky-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? '音效' : '静音'}</span>
          </button>

          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#4b8be6]/20 hover:bg-[#4b8be6]/30 text-[#7cb0f5] border border-[#4b8be6]/40 font-medium cursor-pointer transition-colors"
            title="重置棋盘与分析状态"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置分析</span>
          </button>
        </div>
      </header>

      {/* 3-Column Single-Screen Workspace */}
      <main className="flex-1 min-h-0 w-full max-w-[1520px] mx-auto p-2.5 sm:p-3.5 flex flex-col lg:flex-row items-center justify-center gap-3">
        {/* Left Column (Video Sync + Position Card, visible on xl+) */}
        <div className="hidden xl:block h-[min(calc(100vh-74px),680px)] shrink-0">
          <LeftInfoColumn
            position={positionData}
            games={games}
            activeGame={activeGame}
            currentIndex={currentIndex}
            ply={currentNode.ply}
            onLoadGame={handleLoadGame}
            onPlayOpeningLine={handlePlayOpeningLine}
          />
        </div>

        {/* Center: Eval Bar + [Top PlayerBar | Board | Bottom PlayerBar] */}
        <div className="flex items-stretch justify-center gap-1.5 sm:gap-2 w-full max-w-[600px] lg:w-auto lg:max-w-none shrink-0">
          <EvalBar topLine={lines[0]} orientation={orientation} enabled={engineEnabled} />

          <div className="flex-1 lg:flex-none flex flex-col gap-1.5 min-w-0 lg:w-[min(calc(100vh-150px),604px)] xl:w-[min(calc(100vh-150px),calc(100vw-790px),604px)]">
            <PlayerBar
              side={topPlayerSide}
              activeGame={activeGame}
              currentIndex={currentIndex}
              currentTurn={currentTurn}
              perspective={perspective}
              opponentSource={currentOpponentSource}
            />
            <div className="w-full aspect-square lg:w-[min(calc(100vh-150px),604px)] lg:h-[min(calc(100vh-150px),604px)] xl:w-[min(calc(100vh-150px),calc(100vw-790px),604px)] xl:h-[min(calc(100vh-150px),calc(100vw-790px),604px)] shrink-0">
              <ChessBoardPanel
                fen={currentFen}
                orientation={orientation}
                lastMove={lastMove}
                arrows={arrows}
                onMove={handleBoardMove}
              />
            </div>
            <PlayerBar
              side={bottomPlayerSide}
              activeGame={activeGame}
              currentIndex={currentIndex}
              currentTurn={currentTurn}
              perspective={perspective}
              opponentSource={currentOpponentSource}
            />
          </div>
        </div>

        {/* Right: Fixed-Height Unified Analysis Panel */}
        <div className="w-full max-w-[600px] lg:w-[400px] 2xl:w-[430px] h-[540px] lg:h-[min(calc(100vh-74px),680px)] bg-[#262421] border border-[#3a3832] rounded-md flex flex-col overflow-hidden shrink-0">
          {/* Perspective & Arrow Controls */}
          <div className="px-2.5 py-1.5 bg-[#1f1d1a] border-b border-[#32302a] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center bg-[#2a2824] p-0.5 rounded border border-[#3a3832] text-[11px]">
              <button
                onClick={() => handlePerspectiveChange('white')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  perspective === 'white'
                    ? 'bg-[#e8e6e1] text-[#161512] font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                我执白
              </button>
              <button
                onClick={() => handlePerspectiveChange('black')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  perspective === 'black'
                    ? 'bg-[#3b3933] text-white font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                我执黑
              </button>
              <button
                onClick={() => handlePerspectiveChange('free')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1 ${
                  perspective === 'free'
                    ? 'bg-sky-600/30 text-sky-200 font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Compass className="w-3 h-3" />
                自由
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              {perspective !== 'free' && (
                <button
                  onClick={() => setAutoReply((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                    autoReply
                      ? 'bg-emerald-600/25 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#2a2824] text-neutral-400 border-[#3a3832] hover:text-neutral-200'
                  }`}
                  title="走完一步后自动按实战最高频走法应子"
                >
                  <Bot className="w-3 h-3" />
                  自动应子
                </button>
              )}

              <label className="flex items-center gap-1 cursor-pointer select-none text-emerald-400">
                <input
                  type="checkbox"
                  checked={showDanyaArrows}
                  onChange={(e) => setShowDanyaArrows(e.target.checked)}
                  className="accent-emerald-500"
                />
                Danya
              </label>
              <label className="flex items-center gap-1 cursor-pointer select-none text-amber-400">
                <input
                  type="checkbox"
                  checked={showOppArrows}
                  onChange={(e) => setShowOppArrows(e.target.checked)}
                  className="accent-amber-500"
                />
                对手
              </label>
              <label className="flex items-center gap-1 cursor-pointer select-none text-sky-400">
                <input
                  type="checkbox"
                  checked={showEngineArrow}
                  onChange={(e) => setShowEngineArrow(e.target.checked)}
                  className="accent-sky-500"
                />
                引擎
              </label>
            </div>
          </div>

          {/* Stockfish Top 3 Lines */}
          <EnginePanel
            enabled={engineEnabled}
            onToggle={() => setEngineEnabled((v) => !v)}
            lines={lines}
            depth={depth}
            isReady={isReady}
            isAnalyzing={isAnalyzing}
            onPlayUci={handlePlayUci}
            onHoverUci={setHoveredUci}
          />

          {/* Tabs: Moves / Explorer / Videos */}
          <div className="grid grid-cols-3 bg-[#1d1b18] border-b border-[#34322c] shrink-0 text-xs">
            <button
              onClick={() => setActiveTab('moves')}
              className={`flex items-center justify-center gap-1.5 py-2 border-b-2 cursor-pointer transition-colors ${
                activeTab === 'moves'
                  ? 'border-[#4b8be6] text-white font-semibold bg-[#262421]'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              棋谱 {history.length > 1 ? `(${history.length - 1})` : ''}
            </button>
            <button
              onClick={() => setActiveTab('explorer')}
              className={`flex items-center justify-center gap-1.5 py-2 border-b-2 cursor-pointer transition-colors ${
                activeTab === 'explorer'
                  ? 'border-emerald-500 text-white font-semibold bg-[#262421]'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              实战库 ({explorerCount})
            </button>
            <button
              onClick={() => setActiveTab('videos')}
              className={`flex items-center justify-center gap-1.5 py-2 border-b-2 cursor-pointer transition-colors ${
                activeTab === 'videos'
                  ? 'border-rose-500 text-white font-semibold bg-[#262421]'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <ListVideo className="w-3.5 h-3.5" />
              视频 ({videoCount})
            </button>
          </div>

          {/* Scrollable Tab Content */}
          <div className="flex-1 min-h-0 overflow-hidden bg-[#262421]">
            {activeTab === 'moves' && (
              <MoveListPanel
                history={history}
                currentIndex={currentIndex}
                activeGame={activeGame}
                onJumpTo={setCurrentIndex}
                onClearActiveGame={() => setActiveGame(null)}
              />
            )}
            {activeTab === 'explorer' && (
              <OpeningExplorerPanel
                position={positionData}
                fullReady={fullReady}
                onPlayMove={(san) => makeMove(san)}
                onHoverUci={setHoveredUci}
              />
            )}
            {activeTab === 'videos' && (
              <VideoPanel position={positionData} games={games} onLoadGame={handleLoadGame} />
            )}
          </div>

          {/* Bottom Chess.com-style Transport Bar */}
          <div className="shrink-0 bg-[#1f1d1a] border-t border-[#34322c] px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-1">
              <button
                onClick={() => setCurrentIndex(0)}
                disabled={currentIndex <= 0}
                className="flex-1 py-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-200 flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                title="回到开局 (Home)"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
                disabled={currentIndex <= 0}
                className="flex-1 py-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-200 flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                title="上一步 (←)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentIndex(Math.min(history.length - 1, currentIndex + 1))}
                disabled={currentIndex >= history.length - 1}
                className="flex-1 py-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-200 flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                title="下一步 (→)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentIndex(history.length - 1)}
                disabled={currentIndex >= history.length - 1}
                className="flex-1 py-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-200 flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                title="跳到最后 (End)"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                className="p-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-300 cursor-pointer"
                title="翻转棋盘"
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
              <button
                onClick={handleReset}
                className="flex items-center gap-1 px-2 py-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-200 text-[11px] cursor-pointer"
                title="重置棋盘"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置</span>
              </button>
              <button
                onClick={handleCopyFen}
                className="p-1.5 rounded bg-[#2a2824] hover:bg-[#35322d] text-neutral-300 cursor-pointer"
                title={`复制 FEN: ${currentFen}`}
              >
                {copiedFen ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
