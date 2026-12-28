# 灵弈（Roguelike Gomoku）

一款纯离线、无广告、无内购的肉鸽策略五子棋 PWA 网页小游戏。把经典连珠与**特殊棋子技能、秘宝构筑、指数连击伤害**结合在一起，支持手机竖屏、横屏和桌面端即开即玩。

- **在线试玩**：<https://game.599600.xyz/gomoku/>
- **开源仓库**：<https://github.com/KarlRaphel/lingyi-gomoku>
- **许可协议**：[GNU AGPL-3.0](./LICENSE)

## 玩法特色

- **三种模式**
  - **单机人机**：新兵 / 谋士 / 宗师三档难度，可选黑先或白后（+4 护盾）；低/中难度支持悔棋。
  - **无尽闯关**：八关征途 + 无尽劫境，挑战不断飙升的强敌并刷新最高一击记录。
  - **本地双人**：同屏热座 PvP，支持「明牌直下」与「防窥交接」两种换手模式。
- **技能棋子与秘宝构筑**
  - 内置 10 种棋子（凡子 + 爆裂、汲血、倍击、玄盾、穿甲、霜冻、磐石、贪狼、连星 9 种特殊棋子）。
  - 12 种秘宝词条，在关键节点三选一叠加构筑流派。
- **棋盘与体验**
  - 支持 11 / 13 / 15 路棋盘切换，深浅两套国风宣纸/墨玉主题。
  - 内置图鉴、首次对局 3 步轻引导、纯本地 Canvas 战报分享图生成。
  - 纯 Web Audio 合成音效，无外部音频资源依赖。
  - 支持 PWA 安装到主屏幕与完全离线游玩。

## 技术栈

- React 19 + TypeScript（Strict）
- Vite 7 + `vite-plugin-pwa`
- Tailwind CSS v4
- Zustand 5
- Motion（`motion/react`）
- Vitest

## 本地开发

```bash
git clone https://github.com/KarlRaphel/lingyi-gomoku.git
cd lingyi-gomoku
npm install
npm run dev
```

### 常用命令

```bash
npm run typecheck   # TypeScript 类型检查
npm run test        # 运行 Vitest 单元测试
npm run build       # 构建生产包（输出到 dist/）
npm run preview     # 本地预览构建产物
```

### 可选环境变量

仓库默认关闭赞赏码入口，避免开源克隆后缺少私人收款码图片导致裂图。如需在自己的部署中开启，请在本地 `.env.local` 中配置：

```env
VITE_SHOW_TIP=1
```

并自行提供 `public/tip-wechat.png` 与 `public/tip-alipay.png`。

## 目录结构

```text
src/
  engine/       # 纯逻辑棋局引擎、AI、无尽模式、棋子与秘宝数据及单元测试
  store/        # Zustand 状态管理与本地存档
  ui/           # 大厅、棋盘舞台、弹窗、战报图生成等界面组件
  audio/        # 纯 Web Audio 合成音效
  pwa/          # Service Worker 注册、版本号与手动检查更新
scripts/        # 字体子集生成、图标生成与 E2E 验证脚本
public/         # 图标、字体子集（Noto Serif SC，OFL 协议）
```

## 开源协议与说明

- 本项目源码以 **[GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE)** 发布。你可以自由学习、修改、自部署和贡献 PR；如基于本项目对外提供在线服务或二次分发，请遵守 AGPL-3.0 协议并公开修改后的完整源码。
- 项目使用的 Noto Serif SC 字体子集遵循 SIL Open Font License (OFL)。
- 欢迎通过 Issue / PR 讨论新棋子、新秘宝、AI 调优或界面改进。
