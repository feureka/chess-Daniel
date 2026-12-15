#!/usr/bin/env python3
"""
Unified Frontend Data Compiler
==============================

Reads all raw speedrun game JSONs (`data/json/*_game_data.json`) and enriched
YouTube titles from `data/sqlite/chess_positions.db`, then compiles compact,
normalized, frontend-ready JSON files into `frontend/public/data/`:

1. `games_meta.json`:
   Compact list of all 605 games with metadata (id, video_id, title, series,
   danya_color, danya_elo, opp_name, opp_elo, result, danya_result, eco,
   opening, start_ts, san_moves, move_ts_offsets).
   Includes full SAN move list so users can load any complete game into the
   analysis board!

2. `positions_index.json`:
   Compact dictionary keyed by 4-part FEN:
   {
     "<fen>": {
       "d": [["e4", "e2e4", w, d, l, [[game_id, ts], ...]], ...],  // Danya's moves
       "o": [["c5", "c7c5", w, d, l, [[game_id, ts], ...]], ...],  // Opponent moves
       "v": [[game_id, ts], ...]                                    // Games reaching this FEN
     }
   }
   Wait: to keep `positions_index.json` ultra-small, each move entry stores:
   `[san, uci, wins, draws, losses, games_count]` (or top game refs), and `v`
   stores `[game_id, ts]` pairs for reaching this position!

3. `openings_boot.json`:
   Subset of `positions_index.json` containing positions within the first
   6 plies (3 full moves) that have >= 2 games, embedded/loaded immediately on
   first paint for 0ms startup!
"""

import glob
import io
import json
import os
import re
import sqlite3
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import chess
import chess.pgn

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_JSON_DIR = ROOT_DIR / "data" / "json"
SQLITE_DB_PATH = ROOT_DIR / "data" / "sqlite" / "chess_positions.db"
OUT_DIR = ROOT_DIR / "frontend" / "public" / "data"

DANYA_USERNAMES = {
    "senseidanya",
    "hebeccararis",
    "ohmylands",
    "frankfurtairport",
    "danielnaroditsky",
}

SERIES_LABELS = {
    "back_to_3000": "Back to 3000",
    "beginner_to_master": "Beginner to Master",
    "develop_your_instincts": "Develop Your Instincts",
    "master_class": "Master Class",
    "sensei_speedrun": "Sensei Speedrun",
    "top_theory": "Top Theory",
}

CLK_RE = re.compile(r"\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]")


def normalize_fen(fen: str) -> str:
    """Return 4-part FEN (board, turn, castling, en-passant)."""
    return " ".join(fen.split(" ")[:4])


def extract_video_id(url: str) -> str:
    if not url:
        return ""
    m = re.search(r"(?:youtu\.be/|v=)([A-Za-z0-9_-]{6,})", url)
    return m.group(1) if m else ""


def extract_timestamp(url: str) -> int:
    if not url:
        return 0
    m = re.search(r"[?&]t=(\d+)", url)
    return int(m.group(1)) if m else 0


def parse_clk_seconds(comment: str) -> Optional[float]:
    if not comment:
        return None
    m = CLK_RE.search(comment)
    if not m:
        return None
    h, mn, s = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return h * 3600 + mn * 60 + s


def parse_time_control(tc: str) -> Tuple[int, int]:
    """Return (base_seconds, increment_seconds)."""
    if not tc:
        return (180, 0)
    parts = tc.split("+")
    try:
        base = int(parts[0])
        inc = int(parts[1]) if len(parts) > 1 else 0
        return (base, inc)
    except ValueError:
        return (180, 0)


def load_youtube_titles() -> Dict[str, str]:
    """Extract video_id -> title map from existing SQLite video_metadata."""
    titles: Dict[str, str] = {}
    if not SQLITE_DB_PATH.exists():
        return titles
    conn = sqlite3.connect(str(SQLITE_DB_PATH))
    try:
        cur = conn.cursor()
        cur.execute("SELECT video_metadata FROM positions WHERE video_metadata IS NOT NULL")
        for (meta_json,) in cur:
            try:
                items = json.loads(meta_json)
                for item in items:
                    vid = item.get("video_id")
                    title = item.get("title")
                    if vid and title and vid not in titles:
                        titles[vid] = title
            except Exception:
                continue
    finally:
        conn.close()
    return titles


def clean_opening_name(eco_url: str, eco_code: str) -> str:
    if eco_url and "/openings/" in eco_url:
        slug = eco_url.split("/openings/")[-1].split("?")[0]
        return slug.replace("-", " ")
    return eco_code or "Unknown Opening"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    yt_titles = load_youtube_titles()
    print(f"[INFO] Loaded {len(yt_titles)} cached YouTube titles from SQLite")

    game_files = sorted(glob.glob(str(DATA_JSON_DIR / "*_game_data.json")))
    print(f"[INFO] Found {len(game_files)} game data files")

    games_meta: List[Dict[str, Any]] = []
    # fen -> {"d": {san: [uci, w, d, l]}, "o": {san: [uci, w, d, l]}, "v": [[gid, ts], ...]}
    pos_map: Dict[str, Dict[str, Any]] = {}
    pos_min_ply: Dict[str, int] = {}

    seen_game_keys = set()
    gid = 0

    for gf in game_files:
        stem = Path(gf).stem.replace("_game_data", "")
        series_name = SERIES_LABELS.get(stem, stem)

        with open(gf, "r", encoding="utf-8") as f:
            raw_games = json.load(f)

        for entry in raw_games:
            api_game = entry.get("api_game")
            if not api_game or not api_game.get("pgn"):
                continue

            yt_url = entry.get("youtube_url") or entry.get("csv_game", {}).get("youtube_url", "")
            video_id = extract_video_id(yt_url)
            start_ts = entry.get("youtube_timestamp")
            if start_ts is None:
                start_ts = extract_timestamp(yt_url)
            start_ts = int(start_ts or 0)

            pgn_text = api_game["pgn"]
            game_obj = chess.pgn.read_game(io.StringIO(pgn_text))
            if game_obj is None:
                continue

            white_info = api_game.get("white", {})
            black_info = api_game.get("black", {})
            white_user = (white_info.get("username") or game_obj.headers.get("White", "")).strip()
            black_user = (black_info.get("username") or game_obj.headers.get("Black", "")).strip()

            if white_user.lower() in DANYA_USERNAMES:
                danya_color = "w"
                danya_elo = int(white_info.get("rating") or 0)
                opp_name = black_user
                opp_elo = int(black_info.get("rating") or 0)
            elif black_user.lower() in DANYA_USERNAMES:
                danya_color = "b"
                danya_elo = int(black_info.get("rating") or 0)
                opp_name = white_user
                opp_elo = int(white_info.get("rating") or 0)
            else:
                # Fallback: assume white if unknown
                danya_color = "w"
                danya_elo = int(white_info.get("rating") or 0)
                opp_name = black_user
                opp_elo = int(black_info.get("rating") or 0)

            result_str = game_obj.headers.get("Result", "*")
            if result_str == "1-0":
                danya_res = "w" if danya_color == "w" else "l"
            elif result_str == "0-1":
                danya_res = "w" if danya_color == "b" else "l"
            elif result_str == "1/2-1/2":
                danya_res = "d"
            else:
                danya_res = "d"

            game_uuid = api_game.get("uuid") or f"{video_id}_{start_ts}_{white_user}_{black_user}"
            if game_uuid in seen_game_keys:
                continue
            seen_game_keys.add(game_uuid)

            base_sec, inc_sec = parse_time_control(api_game.get("time_control", "180+0"))
            eco_code = game_obj.headers.get("ECO", "")
            eco_url = api_game.get("eco") or game_obj.headers.get("ECOUrl", "")
            opening_name = clean_opening_name(eco_url, eco_code)

            board = game_obj.board()
            san_moves: List[str] = []
            ts_offsets: List[int] = []
            clks: List[Optional[int]] = []

            prev_white_clk = float(base_sec)
            prev_black_clk = float(base_sec)
            elapsed_total = 0.0

            # Walk mainline
            node = game_obj
            ply = 0
            # Track games per FEN within this game to avoid duplicates
            fens_visited_in_game = set()

            while node.variations:
                next_node = node.variation(0)
                move = next_node.move
                san = board.san(move)
                uci = move.uci()
                turn_color = "w" if board.turn == chess.WHITE else "b"
                fen_key = normalize_fen(board.fen())

                # Estimate elapsed seconds from clock comment
                clk = parse_clk_seconds(next_node.comment)
                if clk is not None:
                    if turn_color == "w":
                        spent = max(0.0, prev_white_clk + inc_sec - clk)
                        # Cap unreasonable first-move or lag spikes
                        if ply < 2 and spent > 30:
                            spent = 1.0
                        prev_white_clk = clk
                    else:
                        spent = max(0.0, prev_black_clk + inc_sec - clk)
                        if ply < 2 and spent > 30:
                            spent = 1.0
                        prev_black_clk = clk
                    elapsed_total += min(spent, 120.0)
                else:
                    elapsed_total += 2.0

                move_ts = start_ts + int(round(elapsed_total))

                # Ensure position entry exists
                if fen_key not in pos_map:
                    pos_map[fen_key] = {"d": {}, "o": {}, "v": []}
                    pos_min_ply[fen_key] = ply
                else:
                    if ply < pos_min_ply[fen_key]:
                        pos_min_ply[fen_key] = ply

                pos_entry = pos_map[fen_key]
                bucket_key = "d" if turn_color == danya_color else "o"
                bucket = pos_entry[bucket_key]
                if san not in bucket:
                    bucket[san] = [uci, 0, 0, 0]
                if danya_res == "w":
                    bucket[san][1] += 1
                elif danya_res == "d":
                    bucket[san][2] += 1
                else:
                    bucket[san][3] += 1

                if fen_key not in fens_visited_in_game:
                    pos_entry["v"].append([gid, move_ts])
                    fens_visited_in_game.add(fen_key)

                san_moves.append(san)
                ts_offsets.append(move_ts)
                clks.append(int(round(clk)) if clk is not None else None)

                board.push(move)
                node = next_node
                ply += 1

            # Record final position as well (for video lookup)
            final_fen = normalize_fen(board.fen())
            if final_fen not in pos_map:
                pos_map[final_fen] = {"d": {}, "o": {}, "v": []}
                pos_min_ply[final_fen] = ply
            if final_fen not in fens_visited_in_game:
                pos_map[final_fen]["v"].append([gid, start_ts + int(round(elapsed_total))])

            accuracies = api_game.get("accuracies") or {}
            white_acc = accuracies.get("white")
            black_acc = accuracies.get("black")
            danya_acc = white_acc if danya_color == "w" else black_acc
            opp_acc = black_acc if danya_color == "w" else white_acc

            game_record: Dict[str, Any] = {
                "id": gid,
                "vid": video_id,
                "title": yt_titles.get(video_id, f"{series_name} - {opening_name}"),
                "series": series_name,
                "dc": danya_color,
                "de": danya_elo,
                "opp": opp_name,
                "oe": opp_elo,
                "res": result_str,
                "dr": danya_res,
                "eco": eco_code,
                "open": opening_name,
                "ts": start_ts,
                "moves": san_moves,
                "mts": ts_offsets,
                "clks": clks,
            }
            if danya_acc is not None:
                game_record["da"] = round(float(danya_acc), 1)
            if opp_acc is not None:
                game_record["oa"] = round(float(opp_acc), 1)
            games_meta.append(game_record)
            gid += 1

    # Convert pos_map buckets from dict to sorted lists:
    # [san, uci, w, d, l] sorted by total count desc
    compact_positions: Dict[str, Any] = {}
    boot_positions: Dict[str, Any] = {}

    for fen_key, data in pos_map.items():
        d_list = sorted(
            ([san, vals[0], vals[1], vals[2], vals[3]] for san, vals in data["d"].items()),
            key=lambda x: x[2] + x[3] + x[4],
            reverse=True,
        )
        o_list = sorted(
            ([san, vals[0], vals[1], vals[2], vals[3]] for san, vals in data["o"].items()),
            key=lambda x: x[2] + x[3] + x[4],
            reverse=True,
        )
        entry_out = {
            "d": d_list,
            "o": o_list,
            "v": data["v"],
        }
        compact_positions[fen_key] = entry_out

        if pos_min_ply.get(fen_key, 99) <= 6 and len(data["v"]) >= 2:
            boot_positions[fen_key] = entry_out

    games_path = OUT_DIR / "games_meta.json"
    pos_path = OUT_DIR / "positions_index.json"
    boot_path = OUT_DIR / "openings_boot.json"

    with open(games_path, "w", encoding="utf-8") as f:
        json.dump(games_meta, f, separators=(",", ":"), ensure_ascii=False)

    with open(pos_path, "w", encoding="utf-8") as f:
        json.dump(compact_positions, f, separators=(",", ":"), ensure_ascii=False)

    with open(boot_path, "w", encoding="utf-8") as f:
        json.dump(boot_positions, f, separators=(",", ":"), ensure_ascii=False)

    print(f"[OK] Compiled {len(games_meta)} games, {len(compact_positions)} positions ({len(boot_positions)} boot positions)")
    print(f"     games_meta.json:      {games_path.stat().st_size / 1024:.1f} KB")
    print(f"     positions_index.json: {pos_path.stat().st_size / 1024:.1f} KB")
    print(f"     openings_boot.json:   {boot_path.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
