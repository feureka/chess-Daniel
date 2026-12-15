import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { Key } from 'chessground/types';
import { Copy, Check, Sparkles, Compass, Bot } from 'lucide-react';
import { ChessBoardPanel, type BoardArrow } from './components/ChessBoardPanel';
import { EvalBar } from './components/EvalBar';
import { EnginePanel } from './components/EnginePanel';
import { MoveListPanel } from './components/MoveListPanel';
import { OpeningExplorerPanel } from './components/OpeningExplorerPanel';
import { VideoPanel } from './components/VideoPanel';
import { normalizeFen, useChessDatabase } from './hooks/useChessDatabase';
import { useStockfish } from './hooks/useStockfish';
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
  const [autoReply, setAutoReply] = useState(false);

  const [engineEnabled, setEngineEnabled] = useState(true);
  const [showDanyaArrows, setShowDanyaArrows] = useState(true);
  const [showOppArrows, setShowOppArrows] = useState(true);
  const [showEngineArrow, setShowEngineArrow] = useState(true);
  const [hoveredUci, setHoveredUci] = useState<string | null>(null);

  const [activeGame, setActiveGame] = useState<GameMeta | null>(null);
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

  // Execute a move from current position (either SAN or {from, to})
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
        return true;
      } catch {
        return false;
      }
    },
    [currentFen, currentIndex, currentNode.ply]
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

  const handleReset = useCallback(() => {
    setHistory(INITIAL_HISTORY);
    setCurrentIndex(0);
    setActiveGame(null);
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
  }, []);

  // Optional auto-reply when user is in "我执白" or "我执黑" mode
  useEffect(() => {
    if (!autoReply || perspective === 'free' || activeGame) return;
    const isOpponentTurn =
      (perspective === 'white' && currentTurn === 'b') ||
      (perspective === 'black' && currentTurn === 'w');
    if (!isOpponentTurn) return;

    // Pick most frequent move from database (preferring Danya's repertoire if available, else opponent's)
    const topDanya = positionData?.d[0];
    const topOpp = positionData?.o[0];
    let chosenSan: string | null = null;
    if (topDanya && topOpp) {
      const dCount = topDanya[2] + topDanya[3] + topDanya[4];
      const oCount = topOpp[2] + topOpp[3] + topOpp[4];
      chosenSan = dCount >= oCount ? topDanya[0] : topOpp[0];
    } else if (topDanya) {
      chosenSan = topDanya[0];
    } else if (topOpp) {
      chosenSan = topOpp[0];
    }

    if (!chosenSan) return;
    const timer = setTimeout(() => {
      makeMove(chosenSan!);
    }, 320);
    return () => clearTimeout(timer);
  }, [autoReply, perspective, currentTurn, positionData, activeGame, makeMove]);

  // Keyboard navigation (Left/Right/Home/End)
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

  // Build SVG Arrows for Chessground
  const arrows = useMemo<BoardArrow[]>(() => {
    const list: BoardArrow[] = [];
    const seen = new Set<string>();

    // Determine whether to emphasize opponent's response arrows based on perspective
    const isUsersTurn =
      (perspective === 'white' && currentTurn === 'w') ||
      (perspective === 'black' && currentTurn === 'b');

    // 1. Hovered move arrow takes highest visual priority
    if (hoveredUci) {
      const keys = uciToKeys(hoveredUci);
      if (keys) {
        list.push({ from: keys[0], to: keys[1], brush: 'blue' });
        seen.add(hoveredUci.slice(0, 4));
      }
    }

    // 2. Engine top move arrow (Blue)
    if (engineEnabled && showEngineArrow && lines[0]?.pv[0]) {
      const uci = lines[0].pv[0];
      const keys = uciToKeys(uci);
      if (keys && !seen.has(uci.slice(0, 4))) {
        list.push({ from: keys[0], to: keys[1], brush: 'blue' });
        seen.add(uci.slice(0, 4));
      }
    }

    // 3. Danya's repertoire arrows (Green)
    if (showDanyaArrows && positionData?.d) {
      const limit = perspective !== 'free' && !isUsersTurn ? 4 : 3;
      for (const [, uci, w, d, l] of positionData.d.slice(0, limit)) {
        const keys = uciToKeys(uci);
        if (keys && !seen.has(uci.slice(0, 4))) {
          const total = w + d + l;
          list.push({
            from: keys[0],
            to: keys[1],
            brush: 'green',
            label: total > 1 ? `${total}` : undefined,
          });
          seen.add(uci.slice(0, 4));
        }
      }
    }

    // 4. Opponents' moves arrows (Yellow)
    if (showOppArrows && positionData?.o) {
      const limit = perspective !== 'free' && !isUsersTurn ? 3 : 2;
      for (const [, uci, w, d, l] of positionData.o.slice(0, limit)) {
        const keys = uciToKeys(uci);
        if (keys && !seen.has(uci.slice(0, 4))) {
          const total = w + d + l;
          list.push({
            from: keys[0],
            to: keys[1],
            brush: 'yellow',
            label: total > 1 ? `${total}` : undefined,
          });
          seen.add(uci.slice(0, 4));
        }
      }
    }

    return list;
  }, [
    perspective,
    currentTurn,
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

  return (
    <div className="min-h-screen bg-[#161512] text-[#cfcfcf] flex flex-col">
      {/* Compact Header */}
      <header className="border-b border-[#2c2a25] bg-[#1b1a17] px-4 py-2.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-lg">
              ♞
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
                Danya Chess Analyzer
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-[#2a2824] text-neutral-300 border border-[#3a3832]">
                  {fullReady ? `${games.length} 局实战库就绪` : '开局库秒开 · 完整库后台同步中...'}
                </span>
              </h1>
            </div>
          </div>

          {/* Perspective & Arrow Mode Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-[#262421] p-0.5 rounded-md border border-[#3a3832] text-xs">
              <button
                onClick={() => handlePerspectiveChange('white')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  perspective === 'white'
                    ? 'bg-[#e8e6e1] text-[#161512] font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                我执白 (看黑方箭头)
              </button>
              <button
                onClick={() => handlePerspectiveChange('black')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  perspective === 'black'
                    ? 'bg-[#3b3933] text-white font-semibold border border-[#524f47]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                我执黑 (看白方箭头)
              </button>
              <button
                onClick={() => handlePerspectiveChange('free')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors flex items-center gap-1 ${
                  perspective === 'free'
                    ? 'bg-sky-600/30 text-sky-200 font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                自由分析
              </button>
            </div>

            {perspective !== 'free' && (
              <button
                onClick={() => setAutoReply((v) => !v)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs border cursor-pointer transition-colors ${
                  autoReply
                    ? 'bg-emerald-600/25 text-emerald-300 border-emerald-500/40'
                    : 'bg-[#262421] text-neutral-400 border-[#3a3832] hover:text-neutral-200'
                }`}
                title="开启后，你走完一步棋，对手会自动按实战最高频走法回应"
              >
                <Bot className="w-3.5 h-3.5" />
                {autoReply ? '自动应子: 开' : '自动应子: 关'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Analysis Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[minmax(320px,640px)_1fr] gap-4 items-start">
        {/* Left Column: Eval Bar + Chessground Board + Arrow Toggles */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-stretch gap-2 w-full">
            <div className="h-auto">
              <EvalBar topLine={lines[0]} orientation={orientation} enabled={engineEnabled} />
            </div>
            <div className="flex-1 min-w-0">
              <ChessBoardPanel
                fen={currentFen}
                orientation={orientation}
                lastMove={lastMove}
                arrows={arrows}
                onMove={handleBoardMove}
              />
            </div>
          </div>

          {/* Arrow Legend & Toggles + FEN bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#262421] border border-[#3a3832] rounded-md px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-neutral-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-neutral-400" />
                箭头:
              </span>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showDanyaArrows}
                  onChange={(e) => setShowDanyaArrows(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span className="text-emerald-400">Danya 实战</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOppArrows}
                  onChange={(e) => setShowOppArrows(e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-amber-400">对手应对</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEngineArrow}
                  onChange={(e) => setShowEngineArrow(e.target.checked)}
                  className="accent-sky-500"
                />
                <span className="text-sky-400">引擎推荐</span>
              </label>
            </div>

            <button
              onClick={handleCopyFen}
              className="flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white cursor-pointer"
              title={currentFen}
            >
              {copiedFen ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedFen ? '已复制 FEN' : '复制 FEN'}
            </button>
          </div>
        </div>

        {/* Right Column: Engine + Move List + Opening Explorer + Video Player */}
        <div className="flex flex-col gap-3 min-w-0">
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

          <MoveListPanel
            history={history}
            currentIndex={currentIndex}
            activeGame={activeGame}
            onJumpTo={setCurrentIndex}
            onReset={handleReset}
            onFlip={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            onClearActiveGame={() => setActiveGame(null)}
          />

          <OpeningExplorerPanel
            position={positionData}
            fullReady={fullReady}
            onPlayMove={(san) => makeMove(san)}
            onHoverUci={setHoveredUci}
          />

          <VideoPanel position={positionData} games={games} onLoadGame={handleLoadGame} />
        </div>
      </main>
    </div>
  );
}

export default App;
