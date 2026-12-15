# Danya Chess Analyzer (Daniel Naroditsky Game & Video Explorer)

[简体中文](./README.md) | **English**

> An interactive chess analysis board for **Daniel Naroditsky's (Danya)** YouTube Speedrun games — featuring **Chessground SVG move arrows, local Stockfish 17.1 WASM engine evaluation, opening win-rate statistics, full PGN replay, and synced in-page YouTube video timestamps**.

🌐 **Live Demo**: [https://feureka.github.io/chess-Daniel/](https://feureka.github.io/chess-Daniel/)

---

## 🙏 Acknowledgments

This project is a ground-up frontend & data-pipeline upgrade of the open-source project [**chess-memory**](https://github.com/micshafes/chess-memory) by `micshafes` ([chess-memory.com](https://chess-memory.com)).

Special thanks to the original author for curating and open-sourcing the Chess.com games and YouTube timestamps across Danya's six classic speedrun series (*Back to 3000*, *Beginner to Master*, *Develop Your Instincts*, *Master Class*, *Sensei Speedrun*, and *Top Theory*).

---

## ✨ What's New in v2.0

- **Instant Startup Architecture**: Eliminates the original 12.6 MB blocking JSON download and 50 background images. An offline Python compiler normalizes the dataset into a **77.8 KB** boot opening book (`openings_boot.json`) for 0ms first-paint interaction, while the full **604 games / 29,982 positions** load asynchronously in the background.
- **Chessground SVG Arrow System**:
  - 🟢 **Green arrows**: Moves Danya played in this position (with game frequency badges)
  - 🟡 **Yellow arrows**: Common opponent replies
  - 🔵 **Blue arrows**: Stockfish's top engine recommendation (plus right-click drawing for your own analysis)
- **Perspective & Auto-Reply Modes**: Switch between **`Play White (Show Black Arrows)`**, **`Play Black (Show White Arrows)`**, and **`Free Analysis`**, with an optional **Auto-Reply** toggle that automatically plays the most frequent practical response.
- **Local Stockfish 17.1 WASM Engine**: Runs inside a dedicated Web Worker (zero UI lag), powering the left **Eval Bar** and top-3 MultiPV engine lines with toggleable on/off control.
- **Professional Analysis Workspace**:
  - Standard two-column PGN move list with keyboard navigation (`←` / `→` / `Home` / `End`)
  - Opening Explorer showing game counts and Danya's Win/Draw/Loss bar
  - Filterable YouTube video list (by speedrun series & opponent Elo) with **in-page embedded playback** at the exact timestamp and **one-click full-game PGN loading**.

---

## 🛠️ Tech Stack

- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS v4 + `chessground` + `chess.js` + `stockfish` (WASM)
- **Offline Data Compiler**: Python 3 + `python-chess`

---

## 🚀 Quick Start

### 1. Run Locally

```bash
cd frontend
npm install
cd ..
npm run dev
```

Open the local URL printed in your terminal (default `http://localhost:5173/`).

### 2. Production Build

```bash
npm run build
```

Outputs static assets to `frontend/dist/`, ready for GitHub Pages, Netlify, Vercel, or any static host.

### 3. Rebuild Position Data (Optional)

If you update `data/json/*_game_data.json` or `data/sqlite/chess_positions.db`:

```bash
pip install -r backend/scripts/requirements.txt
npm run build:data
```

This recompiles `openings_boot.json`, `games_meta.json`, and `positions_index.json` into `frontend/public/data/`.

---

## 📁 Project Structure

```text
chess-Daniel/
├── package.json                          # Unified root scripts (dev / build / build:data)
├── backend/
│   └── scripts/
│       └── build_frontend_data.py        # Unified offline data compiler
├── data/
│   ├── csv/                              # Original game & video lists
│   └── json/                             # Raw PGN & timestamp data for 604 games
└── frontend/
    ├── public/
    │   ├── data/                         # Compiled compact frontend datasets
    │   └── stockfish/                    # Stockfish 17.1 WASM worker (auto-copied on npm install)
    └── src/
        ├── components/                   # ChessBoardPanel, EvalBar, EnginePanel, MoveListPanel, OpeningExplorerPanel, VideoPanel
        ├── hooks/                        # useChessDatabase, useStockfish
        └── types/                        # Shared TypeScript interfaces
```

---

## 📜 License

For educational and personal use. Game data is sourced from the Chess.com public API, and YouTube content belongs to Daniel Naroditsky.
