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
