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

## 2026-12-25 移动端适配 + 闪电特效重做 + 卡池扩展 + 地图丰富化

### 手机端适配（不改玩法）
- 触控目标下限：触屏模式下 HUD 按钮 / 菜单触发器 / 弹窗按钮 / 页签 / 选卡卡片统一 ≥44px。
- 顶栏减负：窄屏（有效宽度 ≤900）隐藏「全屏 / 横屏」快捷钮（设置与暂停面板里仍有入口）；≤600 再隐藏「菜单」快捷钮，只留 ☰ 与「暂停」，时钟与首领血条不再被挤掉。
- 摇杆区上沿改为跟随顶栏实际高度（--touch-zone-top，ResizeObserver 实时同步），不再吞掉血条/时钟区域的点击；宽度封顶 460px。
- 技能盘按屏高缩放（--deck-scale，0.8~1.15），矮屏收紧但按钮仍 ≥46px。
- 弹窗裁切修复：矮屏 / 竖屏下 .rc-modal 内部可滚动、.rc-card 取消 286px 最小高度、.modal-box 允许纵向滚动。
- 防误触：战斗区禁用长按菜单、文本选中与浏览器平移缩放；整页 overscroll-behavior: none。
- 流畅度：新增自适应分辨率（连续 2 秒低于 48fps 降一档像素比，连续 12 秒流畅再升回，最低 0.7）。

### 闪电特效重做
- 三层结构：宽柔光 + 元素色主体 + 白色内芯；主干低抖动更干净，按长度生成 1~2 条短分叉。
- 外沿按英雄五行取色（炎龙橙 / 风鹰青 / 黑犀蓝 / 地虎土黄 / 雪獒金 / 帝皇白金），白芯统一。
- 命中反馈：落点冲击环 + 白色火花；连锁闪电按跳跃数附加镜头震动。

### 卡牌系统扩展（保持三线结构）
- 武装线每流派 4 → 6 张（定型 1 / 进阶 3 / 终极 2），总计 96 → 144 张；支援线 6 → 10 张，新增分技能冷却缩减 E / Q / 闪避 / R。
- 冷却缩减：按技能独立计算，合计封顶 35%，卡面直接显示「现在 → 下一档」秒数。
- 「选几次后只剩两张」根因修复：某条线耗尽时由其他线补位，offer 永远给 3 张互不重复的真卡，不再出现占位卡。
- 卡池总数 107 → 159 张。

### 地图丰富化（纯表现层，不改刷怪节奏与碰撞）
- ~~贴地区域名 / 四象限色斑 / 四角高碑矮台~~ —— 这套方案观感差，已在同日的 `8531b83` 中移除，最终形态见下一节。

### 验证
- node --check 全量通过；3 个测试文件全部通过（卡牌 14 项 / 乾坤 4 项 / 血脉 5 项）。
- 用真实 three.js 在 Node 中跑通 4 个主题的 buildWorld：无异常、障碍物数量不变、getZoneAt 判定正确。
- 未做实机验证：手机真机触控手感、自适应分辨率的实际帧率曲线、四个主题的最终观感。

## 2026-12-25 修复手机结算页点不到 + 地图去掉文字重做场景

### 手机端：死亡后结算页按不到按钮
- 根因：`src/css/screens.css` 对 `#result-overlay .modal-box.result-report` 写了 `overflow: hidden !important`，而横屏手机（data-bp=tablet）没有对应的可滚动规则，矮屏下内容被裁掉，底部的「再战一局 / 返回大厅 / 更多」直接点不到。
- 修复（responsive.css 第 5 节）：触屏/紧凑模式下结算弹窗强制 `overflow-y:auto` + `max-height: calc(100dvh - 14px)`，底部操作区 `position: sticky` 常驻可见；弹窗内所有按钮统一 44px 以上（覆盖内联 min-height）；窄屏允许按钮换行。
- 选卡弹窗改为只滚卡片区，头部与底部不再被卷走。
- 已用无头 Chrome 在 844x390 与 390x844 下截图确认按钮可见可点。

### 地图：去掉所有贴地文字，改成真实场景
- 删除：地面区域名文字、小地图区域文字、四象限径向色斑（看起来像污渍）。
- 保留：核心圆盘、四条对角步道、环道、边缘方位色带；步道改成柔边宽步道，不再像贴上去的白线。
- 新增场内小体量道具（8 处/图，位于既有掩体之间的空档，注册为可环绕的小掩体）：广场花钵、港口货箱堆、虚拟室全息终端、暗影界晶簇。
- 新增四角/侧翼地标（都在可行动区域之外、位于镜头前方）：广场有六角凉亭 / 三层喷泉 / 花架长廊 / 树阵长椅；港口有集装箱堆场 / 灯塔光束 / 储油罐 / 仓库卷帘门；虚拟室有全息数据屏阵 / 能量拱门 / 能量塔+悬浮环 / 机柜阵列；暗影界有紫晶簇 / 祭坛 / 骨柱群 / 碎石与悬浮碎晶。
- 新增中景与远景：路灯、花带、绿篱（广场）；高杆灯、系缆桩、防撞栏、水面浮标（港口）；能量柱与悬浮光环（虚拟室）；锯齿岩墙与漂浮碎晶（暗影界）；广场加一圈地平线低多边形山脊。
- 障碍物数量：6/6/5/6 → 14/14/13/14（新道具都是 1.7~2.0m 的小体量，刷怪/宝箱/精英/Boss 时间点未改）。
- 已用无头 Chrome 截四个主题俯视图确认观感。

### 验证
- node --check 全量通过；3 个测试文件全部通过。
- Node 中用真实 three.js 跑通四主题 buildWorld：无异常、文字绘制调用为 0。

## 2026-12-25 修复铠甲打一会儿变模糊 + 结算页左列空白/需要滑动

- 铠甲变模糊：上一轮加的「自适应分辨率」在帧率低于 48 时持续下调 renderer 像素比（最低 0.7），越打越糊。已整段移除，像素比只由初始设置决定（触屏 1.5 / 桌面 2 上限）。
- 结算页：触屏/紧凑模式下改成单栏扁平布局 —— 标题与「展开详细战报」压成一行，三项战绩横排，「构筑时间线」限高 76px 内部滚动；去掉原来那个撑满整行的空白左列。844×390 下整页不再需要滚动，三个按钮常在底部。
