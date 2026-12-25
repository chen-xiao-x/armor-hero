# Progress Snapshot

## Done
- **Earlier 4 Features** (completed & syntax-checked):
  - Progressive stage unlock & Pokebonk-style `#map-select-overlay` (`src/game.js`).
  - Floating Five-Element Light-Shadow Stones in lobby hero preview + compact `.ls-altar-bar` & 3-branch `.st-split-v2` skill tree (`src/game.js`, `src/css/features.css`).
  - 3-phase ERP satellite orbital beam `#henshin-overlay` cutscene (`src/game.js`, `index.html`, `src/css/features.css`).
  - Punchy layered WebAudio SFX (`src/audio.js`).
- **Playtest Feedback Fixes** (all 5 directives completed):
  1. **Combat / CD / Ultimate Rebalance** (`src/base.js`, `src/armor-roster.js`, `src/armor-extra.js`, `src/armor-emperor.js`, `src/combat-system.js`, `src/game.js`).
  2. **Dynamic Situational BGM** (`src/audio.js`, `src/game.js`).
  3. **UI Declutter & Smart Tooltips** (`index.html`, `src/ui-shell.js`, `src/css/hud.css`, `src/game.js`).
  4. **Authentic Armor Hero Naming** (`src/base.js`, `src/armor-roster.js`, `src/armor-extra.js`, `src/armor-emperor.js`, `src/upgrades.js`, `src/ui-shell.js`, `index.html`, `src/game.js`).
- **Lobby Sequential Flow & Base Modal Fix** (completed & verified):
  - **2-Step Hero → Map Flow** (`index.html`, `src/css/screens.css`, `src/css/responsive.css`, `src/css/features.css`, `src/ui.css`, `src/game.js`): removed parallel map nav tab and 3rd deploy summary column; Step 1 is a spacious 2-column hero selector with `下一步：选择战场 →`, and Step 2 is the full-screen `#map-select-overlay` showing the chosen hero badge (`#map-selected-hero-pill`), `← 重选铠甲`, mode/difficulty pills, and direct launch (`合体出击 →`).
  - **Base Modal Single-Panel Fix** (`src/css/features.css`, `src/game.js`): fixed `#base-panel-talents.skill-tree-panel` CSS specificity override (`:not([hidden])` + explicit `[hidden] { display: none !important; }`) that caused `铠甲` and `图鉴`/`试炼` panels to stack with double scrollbars; expanded modal height (`94vh`) so the selected tab fills the full panel cleanly.
- **Mobile Color Fidelity, Zero-Scroll Polish & Combo HUD Fix** (completed & verified):
  - **Mobile Armor Color Fix** (`index.html`, `src/css/base.css`, `src/game.js`, `src/css/screens.css`): declared `<meta name="color-scheme" content="dark">` + `forced-color-adjust: none` to stop mobile Force-Dark / night-mode bleaching; switched 3D billboard hero/enemy sprites in `createBillboardRig` to opaque alpha-cutout with `toneMapped: false, fog: false`, gated `flashMesh.visible` off when idle, separated `rimMesh` depth behind sprite, and softened `.hero-pick.is-locked` so locked heroes keep true colors.
  - **Zero-Scroll Lobby & Modals** (`src/css/screens.css`, `src/css/features.css`, `src/css/responsive.css`, `src/ui-shell.js`): switched `#hero-select-grid` to a flexible 3×2 grid fitting 100% in 1 screen on desktop, tablet, mobile landscape, and mobile portrait with `overflow: hidden`; removed unnecessary vertical scrolling from `#start-overlay`, `#map-select-overlay` (2×2 on mobile portrait), `#upgrade-overlay`, and `#settings-drawer`, keeping scroll only where truly needed (`#base-overlay`, `#pause-overlay` build list, expanded result details).
  - **Mobile Base Full-Screen Scroll** (`src/css/features.css`): unified mobile `#base-overlay .base-modal` as a single `overflow-y: auto` + `touch-action: pan-x pan-y` scroll container with compact header/tabs and `overflow: visible` inner panels so swiping anywhere (upper or lower screen) scrolls smoothly.
  - **Mobile Combo Badge Repositioning** (`src/css/hud.css`): reset legacy `left: 50%; transform: translateX(-50%)` conflict and tucked `.combo-badge` into the top-right bar next to `☰` (landscape) / far top-right edge under `☰` (portrait) so center vision is completely unobstructed.
- Verified all `src/*.js` files pass `node --check` and all 17 unit tests in `tests/*.test.cjs` pass.

## Next Step
- Ready for user verification (push to GitHub Pages if testing on phone via live URL).


## 2026-12-25 卡牌系统重做 + 体验修复（已本地验证，待推送）

### 卡牌系统（三线：武装 / 五行 / 支援）
- 废弃「同品类三选一」：首轮为流派定型（4 选 3），之后每轮固定 武装 + 五行 + 支援 各一张，1/2/3 对应三条线。
- 卡池：6 英雄 × 4 流派 × 4 张武装卡（定型 1 / 进阶 2 / 终极 1）= 96；五行 5 张（各 3 阶）；支援 6 张（补给 1 / 机制 3 / 契约 2）。删除旧公用进化 6 张、战术 18 张、救急 6 张、共鸣卡 5 张。
- 规则：卡牌禁止写纯乘区字段（BANNED_BUILD_FIELDS，测试动态校验）；候选池唯一入口 getAvailableCards()，空线显示「本线已满」，不跨线回填；applyCardChoice 强制 maxRank；五行共鸣改为两行相生自动觉醒；生命 <35% 支援线只出「只回血不加属性」的补给。
- 新机制钩子：bladeWide / dashCleave / trailFire / multiShot / qStance / lanceWave / hitVuln / guardReset / auraBlast；五行 wxFireBurst / wxFirePyre / woodKillBlink；支援 crystalEnergy / qBreakHeal / qBreakEnergy / qBlast。

### 体验与 bug 修复
- 风鹰瞬踢、黑犀盾反现在同样遵守「红光霸体不可打断」。
- 切窗口 / 标签页隐藏自动暂停；HUD「重来」需二次确认。
- Boss 结界改为以玩家当前位置为圆心（夹在战场内），不再把外圈玩家拽回地图中心。
- timeThreat 上限由 2.15 降到 1.6；普通/困难/噩梦敌伤倍率 1.48/1.95/2.65 → 1.30/1.75/2.35；首领血量 19000/28000/40000 → 16000/23000/31000（抵消去掉乘区卡后的输出下降）。

### 验证
- `node --check` 全量通过；tests/roguelite-cards.test.cjs 重写为 13 项三线卡牌测试（含「每张卡必须真的改变构筑」「禁止写乘区字段」），tests/qiankun-system.test.cjs 同步更新，tests/bloodline-save.test.cjs 未受影响，3 个测试文件全部通过。
