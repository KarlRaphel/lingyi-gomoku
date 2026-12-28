<div align="center">

<img src="./docs/images/banner.webp" alt="灵弈 LingYi — 国风肉鸽策略五子棋 PWA" width="100%" />

<br />

**把经典五子棋变成一场「灵气 · 技能子 · 秘宝构筑 · 指数连击」的策略肉鸽对决**

纯离线 · 无广告 · 无内购 · 打开即玩 · 支持添加到手机主屏幕

<p>
  <a href="https://game.599600.xyz/gomoku/">
    <img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-game.599600.xyz%2Fgomoku-cfa956?style=for-the-badge&labelColor=0d1f19" alt="在线试玩" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-2f9e6f?style=for-the-badge&labelColor=0d1f19" alt="AGPL-3.0" />
  </a>
  <img src="https://img.shields.io/badge/Version-v1.15.0-3b82c4?style=for-the-badge&labelColor=0d1f19" alt="Version v1.15.0" />
  <img src="https://img.shields.io/badge/PWA-100%25%20Offline-9b4dca?style=for-the-badge&labelColor=0d1f19" alt="Offline PWA" />
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white&labelColor=162721" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=162721" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white&labelColor=162721" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=162721" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vitest-24%2F24%20Passed-6E9F18?style=flat-square&logo=vitest&logoColor=white&labelColor=162721" alt="Vitest" />
</p>

<p>
  <a href="#-实机画廊">实机画廊</a> •
  <a href="#-三大模式">三大模式</a> •
  <a href="#-棋子图鉴10-种">棋子图鉴</a> •
  <a href="#-秘宝一览12-种">秘宝一览</a> •
  <a href="#-本地开发">本地开发</a> •
  <a href="#-开源协议">开源协议</a>
</p>

</div>

---

## 🖼️ 实机画廊

> 全部为真实游戏运行截图（已压缩为 WebP，单张仅 ~45 KiB）。

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/images/poster-01-hero.webp" alt="灵弈 主界面与纯离线 PWA 体验" width="100%" />
      <br /><sub><b>墨玉 / 宣纸双主题大厅 · 纯离线 PWA 即装即玩</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/images/poster-02-combo.webp" alt="特殊棋子技能与多连指数爆发" width="100%" />
      <br /><sub><b>技能棋子连锁反应 · 多连指数爆发结算</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/images/poster-03-relics.webp" alt="无尽闯关与秘宝三选一构筑" width="100%" />
      <br /><sub><b>八关征途 + 无尽劫境 · 秘宝三选一构筑流派</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/images/poster-04-themes.webp" alt="多模式多终端适配与本地战报卡" width="100%" />
      <br /><sub><b>竖屏 / 横屏 / 桌面自适应 · 纯本地 Canvas 战报卡</b></sub>
    </td>
  </tr>
</table>
</div>

---

## 🎮 三大模式

| 模式 | 玩法简介 | 特色细节 |
| :--- | :--- | :--- |
| **单机人机** | 新兵 / 谋士 / 宗师三档 AI 难度，自由选择**黑先**或**白后（+4 护盾）** | 新兵与谋士难度支持**悔棋**；随时开局或续局 |
| **无尽闯关** | **八关征途**斩破第 8 关「太虚劫主」即可通关，之后可继续深入**无尽劫境** | 12 秘宝全开，记录历史最高关卡与最高一击伤害 |
| **本地双人** | 单机同屏热座 PvP，自定义双方昵称，零联网依赖 | 支持「**明牌直下**」与「**防窥交接**」两种换手模式 |

- 棋盘规模自由切换：**11 路 / 13 路 / 15 路**
- 视觉主题一键切换：**墨玉（暗色）/ 宣纸（亮色）**

---

## ⚡ 核心循环

```text
落子布阵  ──▶  触发技能子（爆裂 / 冰冻 / 策反 / 连星）
   ▲                        │
   │                        ▼
三选一秘宝  ◀──  连线消融结算（倍击 / 穿甲 / 汲血 / 多连指数爆发）
```

- **攒灵气防卡手**：凡子未触发连线时会积攒 +1 灵气，满 5 点自动迸发 **+2 护盾与 +1 免费重抽**。
- **多连指数爆发**：一子同时达成多条连线时，伤害按指数放大（搭配「连环阵」秘宝可从 `1.5×` 升至 `1.8×`），一击打出 70+ 爆发伤害。
- **无痛上手**：内置**首次对局 3 步轻引导**、**棋子连线检视器**（点盘面棋子即可看连线与状态）以及完整**图鉴弹窗**。

---

## 🀄 棋子图鉴（10 种）

| 棋子 | 简称 | 稀有度 | 触发时机 | 核心效果 |
| :---: | :---: | :---: | :---: | :--- |
| 素玉·凡子 | 凡子 | 普通 | 被动 | 未连线积 +1 灵气，满 5 灵气获 +2 护盾与 +1 重抽 |
| 震雷·爆裂子 | 爆裂 | 稀有 | 落子 | 立即清空周围一格（3×3）内所有敌我棋子（磐石子褪为凡子） |
| 青囊·汲血子 | 汲血 | 稀有 | 连线 | 回复 5 HP（多连每多 1 线再 +2），溢出 50% 转护盾 |
| 无双·倍击子 | 倍击 | 稀有 | 连线 | 该线伤害 ×2（同线第 2 颗起每颗再 +0.5×） |
| 金钟·玄盾子 | 玄盾 | 稀有 | 落子+连线 | 落子 +2 护盾；形成连线再 +6 护盾 |
| 破军·穿甲子 | 穿甲 | 史诗 | 连线 | 该线完全无视敌方护盾，并附加 +3 点穿透伤害 |
| 玄冰·霜冻子 | 霜冻 | 史诗 | 落子 | 冻结十字相邻敌子 2 回合（冻结期间无法连线） |
| 镇岳·磐石子 | 磐石 | 史诗 | 落子+连线 | 免疫爆裂与策反；连线消融后原地留存为凡子 |
| 噬魂·贪狼子 | 贪狼 | 传说 | 落子 | 策反十字相邻 1 颗非磐石敌子为己方凡子 |
| 神行·连星子 | 连星 | 传说 | 落子 | 本回合立即再落 1 子（额外落子伤害 ×0.75，不可连续触发） |

---

## 💎 秘宝一览（12 种）

<details>
<summary><b>点击展开查看全部 12 种秘宝词条与流派定位</b></summary>

<br />

| 秘宝 | 徽记 | 流派 | 效果 |
| :---: | :---: | :---: | :--- |
| **连环阵** | `阵` | 多连爆发 | 多线连击指数底数由 `1.5` 升至 `1.8`（双连 1.8×、三连 3.24×） |
| **震雷余烬** | `烬` | 爆裂流 | 爆裂子每清除 1 颗敌方棋子，直接对敌方造成 1 点震荡伤害 |
| **长生玉简** | `寿` | 续航流 | 立即提升生命上限 +6 并回复 6 HP；之后所有回血效果额外 +2 |
| **无双印玺** | `玺` | 暴击流 | 倍击子抽取权重翻倍，且含倍击子的连线基础伤害额外 +2 |
| **不动明王** | `御` | 护盾流 | 护盾上限 +8；每回合开始若护盾低于 4，自动回复 1 点护盾 |
| **破釜沉舟** | `绝` | 绝境反杀 | 当己方生命 ≤ 40%（至少 12 HP）时，所有连线最终伤害提升 +35% |
| **奇门遁甲** | `筹` | 战术扩充 | 手牌棋子槽由 2 格扩充至 3 格，立即补抽 1 颗棋子 |
| **霜华漫天** | `霜` | 冰控流 | 霜冻子冻结范围扩至 3×3（8 格），敌子解冻时每颗造成 1 点寒伤 |
| **聚石成山** | `岳` | 铺场流 | 每次连线消融后，本手落下的那颗位置原地保留为 1 颗凡子 |
| **嗜血狂潮** | `噬` | 吸血进攻 | 每次造成连线生命伤害后，回复实伤 20% 的生命（上限 35% 最大生命） |
| **灵机一动** | `机` | 运转滤牌 | 重抽冷却由 4 回合缩至 2 回合，且每次重抽额外获得 +2 护盾 |
| **绝命穿心** | `锋` | 破甲流 | 穿甲子额外 +4 穿透伤害，且所有连线有 30% 伤害无视护盾 |

</details>

---

## ✨ 技术亮点

- **纯前端零后端**：全部规则判定、AI 博弈、无尽数值与本地存档均在浏览器完成，断网也能正常开局。
- **纯 Web Audio 合成音效**：落子、清屏、连击、霜冻等音效全部代码实时合成，零外部音频资源体积。
- **确定性引擎 + 单测覆盖**：核心棋局逻辑与 UI 完全解耦，使用 Seeded RNG，Vitest **24/24** 单元测试与 AI 对战冒烟测试全通过。
- **本地战报分享卡**：纯 Canvas 绘制 750×1040 战报 PNG（含终局缩略棋盘、关键数据与秘宝徽章），隐私安全不上传。
- **极致移动端打磨**：针对 iOS Standalone PWA 安全区、横竖屏布局与触控手感深度适配；内嵌 Noto Serif SC 子集字体（仅 ~390 KiB）。

---

## 🛠️ 本地开发

```bash
git clone https://github.com/KarlRaphel/lingyi-gomoku.git
cd lingyi-gomoku
npm install
npm run dev
```

### 常用命令

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 启动本地开发服务器 |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm run test` | 运行 Vitest 单元测试与 AI 冒烟测试 |
| `npm run build` | 构建生产包（输出到 `dist/`） |
| `npm run preview` | 本地预览构建产物 |

### 可选：开启赞赏入口

开源仓库默认关闭赞赏按钮，避免缺少个人收款码图片导致裂图。如需在自己的部署中开启，请在 `.env.local` 中添加：

```env
VITE_SHOW_TIP=1
```

并自行提供 `public/tip-wechat.png` 与 `public/tip-alipay.png`。

---

## 📁 目录结构

```text
src/
  engine/       # 纯逻辑棋局引擎、AI、无尽模式、棋子与秘宝数据及单元测试
  store/        # Zustand 状态管理与本地存档
  ui/           # 大厅、棋盘舞台、弹窗、战报图生成等界面组件
  audio/        # 纯 Web Audio 实时合成音效
  pwa/          # Service Worker 注册、版本号与手动检查更新
scripts/        # 字体子集生成、图标生成与 E2E 验证脚本
public/         # PWA 图标与 Noto Serif SC 字体子集（OFL 协议）
docs/images/    # README 展示用压缩 WebP 截图
```

---

## 🤝 参与贡献

欢迎通过 Issue 或 PR 参与改进！不管是：
- 提出新的 **技能棋子 / 秘宝** 创意
- 调优 **AI 决策权重** 与 **无尽模式数值**
- 优化 **动画反馈 / 主题视觉 / 交互体验**

都可以直接 Fork 本仓库提交 PR。

---

## 📜 开源协议

- 本项目源码以 **[GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE)** 发布。你可以自由学习、修改、自部署和贡献 PR；若基于本项目对外提供在线服务或二次分发，请遵守 AGPL-3.0 协议并公开修改后的完整源码。
- 项目使用的 Noto Serif SC 字体子集遵循 **SIL Open Font License (OFL)**。

---

## ☕ 赞赏支持

纯离线开源小游，无广告无内购。如果《灵弈》陪你度过了一段愉快的对局时光，欢迎点亮右上角的 ⭐ Star，或请作者喝杯茶：

<div align="center">
<table>
  <tr>
    <td align="center" width="240">
      <img src="./docs/images/tip-wechat.webp" alt="微信赞赏码" width="180" />
      <br /><sub><b>微信赞赏</b></sub>
    </td>
    <td align="center" width="240">
      <img src="./docs/images/tip-alipay.webp" alt="支付宝赞赏码" width="180" />
      <br /><sub><b>支付宝</b></sub>
    </td>
  </tr>
</table>
</div>
