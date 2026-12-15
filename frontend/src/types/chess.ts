export interface GameMeta {
  id: number;
  vid: string;
  title: string;
  series: string;
  dc: 'w' | 'b'; // Danya's color
  de: number; // Danya Elo
  opp: string; // Opponent username
  oe: number; // Opponent Elo
  res: string; // '1-0' | '0-1' | '1/2-1/2'
  dr: 'w' | 'd' | 'l'; // Danya's result
  eco: string;
  open: string;
  ts: number; // Video start timestamp (seconds)
  moves: string[]; // Full SAN move list
  mts: number[]; // Estimated video timestamp per ply
  clks?: (number | null)[]; // Remaining clock seconds per ply
  da?: number; // Danya accuracy %
  oa?: number; // Opponent accuracy %
}

// [san, uci, wins, draws, losses]
export type MoveStatTuple = [string, string, number, number, number];

export interface PositionEntry {
  d: MoveStatTuple[]; // Moves played by Danya
  o: MoveStatTuple[]; // Moves played by Opponents
  v: [number, number][]; // [game_id, timestamp_sec]
}

export type PositionsMap = Record<string, PositionEntry>;

export interface EngineLine {
  multipv: number;
  depth: number;
  scoreType: 'cp' | 'mate';
  score: number; // centipawns (positive = White advantage) or mate-in-N
  pv: string[]; // UCI moves
  pvSan: string[]; // SAN moves
}

export type PlayPerspective = 'free' | 'white' | 'black';

export interface HistoryNode {
  fen: string; // Full FEN
  san: string | null;
  uci: string | null;
  ply: number;
  moveNumber: number;
  color: 'w' | 'b' | null;
}
