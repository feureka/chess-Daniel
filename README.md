# Danya Chess Analyzer (Daniel Naroditsky 实战分析与视频对照)

**简体中文** | [English](./README.en.md)

> 基于 **Daniel Naroditsky (Danya)** YouTube Speedrun 系列的国际象棋实战分析台：支持 **Chessground SVG 箭头提示、Stockfish 17.1 WASM 本地引擎评分、开局库胜率统计、整局 PGN 复盘与 YouTube 视频精确时间戳页内同步播放**。

---

## 🙏 原作致谢 (Acknowledgments)

本项目重构并升级自开源项目 [**chess-memory**](https://github.com/micshafes/chess-memory)（原作者：`micshafes`，原站点：[chess-memory.com](https://chess-memory.com)）。

感谢原作者整理并开源了 Daniel Naroditsky 六大经典 Speedrun 系列（*Back to 3000*、*Beginner to Master*、*Develop Your Instincts*、*Master Class*、*Sensei Speedrun*、*Top Theory*）的棋谱、Chess.com 对局与 YouTube 时间戳对照数据，为国际象棋学习者留下了宝贵的教学资料库。

---

## ✨ 升级特性 (v2.0)

- **极速秒开架构**：告别旧版首屏加载 12.6 MB 冗余 JSON 与 50 张背景大图的卡顿问题。通过 Python 离线编译器将数据归一化瘦身，首屏仅加载 **77.8 KB** 热开局包即可立即交互，全量 **604 局 / 29,982 个局面**在后台异步加载。
- **Chessground SVG 多色箭头系统**：
  - 🟢 **绿色箭头**：Danya 在该局面的实战走法（带对局频次标注）
  - 🟡 **黄色箭头**：各分段对手的常见应对招法
  - 🔵 **蓝色箭头**：Stockfish 引擎当前最佳推荐招法（支持右键自行画箭头标注）
- **视角与自动应子模式**：支持 **`我执白 (看黑方箭头)`**、**`我执黑 (看白方箭头)`**、**`自由分析`** 三种模式；开启 **`自动应子`** 后，你走一步棋，系统会自动按实战最高频招法回应。
- **Stockfish 17.1 WASM 本地引擎**：独立 Web Worker 线程实时计算，提供棋盘左侧 **Eval Bar 胜率评估条** 与右侧前 3 条主变评分（可随时一键开关）。
- **专业右侧分析工作台**：
  - 标准双列 PGN 棋谱记录（支持键盘 `←` / `→` / `Home` / `End` 翻谱）
  - 实战走法库（对局数 + Danya 胜/和/负比例条）
  - YouTube 教学视频按系列 / 对手 Elo 分段筛选、**页内小窗精确秒数播放**，以及**一键载入整局棋谱**复盘。

---

## 🛠️ 技术栈

- **前端**：Vite + React 19 + TypeScript + Tailwind CSS v4 + `chessground` + `chess.js` + `stockfish` (WASM)
- **离线数据编译**：Python 3 + `python-chess`

---

## 🚀 快速开始

### 1. 启动前端分析台

```bash
cd frontend
npm install
cd ..
npm run dev
```

浏览器打开终端输出的地址（默认 `http://localhost:5173/`）即可使用。

### 2. 生产构建

```bash
npm run build
```

构建产物输出至 `frontend/dist/`，可直接部署到 Netlify、Vercel 或任意静态托管平台。

### 3. 重新编译棋库数据（可选）

如果更新了 `data/json/*_game_data.json` 或 `data/sqlite/chess_positions.db`：

```bash
pip install -r backend/scripts/requirements.txt
npm run build:data
```

脚本会自动将最新的 `openings_boot.json`、`games_meta.json`、`positions_index.json` 编译输出到 `frontend/public/data/`。

---

## 📁 项目结构

```text
chess-Daniel/
├── package.json                          # 根目录统一命令 (dev / build / build:data)
├── backend/
│   └── scripts/
│       └── build_frontend_data.py        # 统一离线数据编译器
├── data/
│   ├── csv/                              # 原始对局与视频列表
│   └── json/                             # 604 局完整 PGN 与时间戳原始数据
└── frontend/
    ├── public/
    │   ├── data/                         # 编译后的紧凑前端数据
    │   └── stockfish/                    # Stockfish 17.1 WASM 引擎文件
    └── src/
        ├── components/                   # ChessBoardPanel, EvalBar, EnginePanel, MoveListPanel, OpeningExplorerPanel, VideoPanel
        ├── hooks/                        # useChessDatabase, useStockfish
        └── types/                        # TypeScript 数据契约
```

---

## 📜 License

本项目仅供学习与教育交流使用。对局数据来源于 Chess.com 公开接口，教学视频版权归 Daniel Naroditsky 所有，原项目代码遵循开源协议。
