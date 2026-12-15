import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { EngineLine } from '../types/chess';

interface UseStockfishResult {
  lines: EngineLine[];
  depth: number;
  isReady: boolean;
  isAnalyzing: boolean;
}

function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  const result: string[] = [];
  try {
    const temp = new Chess(fen);
    for (const uci of uciMoves.slice(0, 8)) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const move = temp.move({ from, to, promotion });
      if (!move) break;
      result.push(move.san);
    }
  } catch {
    // ignore invalid move sequences
  }
  return result;
}

export function useStockfish(fen: string, enabled: boolean): UseStockfishResult {
  const workerRef = useRef<Worker | null>(null);
  const currentFenRef = useRef<string>(fen);
  const [isReady, setIsReady] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [depth, setDepth] = useState(0);
  const linesMapRef = useRef<Record<number, EngineLine>>({});

  // Initialize worker once when enabled
  useEffect(() => {
    if (!enabled) {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      setIsReady(false);
      setIsAnalyzing(false);
      setLines([]);
      setDepth(0);
      return;
    }

    const worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-17.1-lite-single-03e3232.js`);
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<string>) => {
      const msg = typeof e.data === 'string' ? e.data : String(e.data);

      if (msg === 'uciok') {
        worker.postMessage('setoption name MultiPV value 3');
        worker.postMessage('isready');
      } else if (msg === 'readyok') {
        setIsReady(true);
      } else if (msg.startsWith('info ') && msg.includes(' pv ')) {
        const depthMatch = msg.match(/\bdepth (\d+)/);
        const multipvMatch = msg.match(/\bmultipv (\d+)/);
        const cpMatch = msg.match(/\bscore cp (-?\d+)/);
        const mateMatch = msg.match(/\bscore mate (-?\d+)/);
        const pvMatch = msg.match(/\bpv (.+)$/);

        if (!pvMatch) return;
        const d = depthMatch ? parseInt(depthMatch[1], 10) : 0;
        const mpv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
        const pvUci = pvMatch[1].trim().split(/\s+/);

        const activeFen = currentFenRef.current;
        const isBlackTurn = activeFen.split(' ')[1] === 'b';
        const sign = isBlackTurn ? -1 : 1;

        let scoreType: 'cp' | 'mate' = 'cp';
        let score = 0;

        if (mateMatch) {
          scoreType = 'mate';
          score = parseInt(mateMatch[1], 10) * sign;
        } else if (cpMatch) {
          scoreType = 'cp';
          score = parseInt(cpMatch[1], 10) * sign;
        } else {
          return;
        }

        const pvSan = uciLineToSan(activeFen, pvUci);

        linesMapRef.current[mpv] = {
          multipv: mpv,
          depth: d,
          scoreType,
          score,
          pv: pvUci,
          pvSan,
        };

        const sorted = Object.values(linesMapRef.current).sort((a, b) => a.multipv - b.multipv);
        setLines(sorted);
        setDepth(d);
      } else if (msg.startsWith('bestmove ')) {
        setIsAnalyzing(false);
      }
    };

    worker.postMessage('uci');

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [enabled]);

  // Trigger analysis when FEN changes
  useEffect(() => {
    currentFenRef.current = fen;
    linesMapRef.current = {};
    setLines([]);
    setDepth(0);

    if (!enabled || !isReady || !workerRef.current) return;

    const worker = workerRef.current;
    // Check if game is over (no legal moves)
    try {
      const checkGame = new Chess(fen);
      if (checkGame.isGameOver()) {
        setIsAnalyzing(false);
        return;
      }
    } catch {
      return;
    }

    const timer = setTimeout(() => {
      worker.postMessage('stop');
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage('go depth 14');
      setIsAnalyzing(true);
    }, 60);

    return () => {
      clearTimeout(timer);
    };
  }, [fen, enabled, isReady]);

  return { lines, depth, isReady, isAnalyzing };
}
